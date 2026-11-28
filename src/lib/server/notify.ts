// Who hears about a freed charger, and how the alert gets to them.
// 1. Find watchers: people watching this charger, plus area rules that cover it.
// 2. Drop anyone paused, inside their quiet hours, over their hourly cap, or already told.
// 3. Queue the rest in the outbox. A few go out at once; the cron drains the remainder.
import type { D1Database } from '@cloudflare/workers-types';
import { type Env, vapidOf, nowIso } from './env';
import { stopKey, type DeviceRow } from './auth';
import { sendWebPush } from './webpush';
import { parseServiceAccount, sendFcm } from './fcm';

export interface ChargerInfo {
	id: string;
	name: string;
	lat: number;
	lng: number;
	maxKw: number | null;
	mask: number;
}

interface RuleRow {
	owner: string;
	lat: number;
	lng: number;
	radius_km: number;
	min_kw: number;
	connector_mask: number;
}

interface SubRow {
	endpoint: string;
	device_id: string;
	kind: 'webpush' | 'fcm';
	p256dh: string | null;
	auth: string | null;
}

interface OutboxRow {
	id: number;
	device_id: string;
	charger_id: string;
	kind: 'freed' | 'test';
	data: string;
	attempts: number;
}

const DEDUPE_MIN = 20;
const SEND_INLINE = 6;

export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number) {
	const R = 6371;
	const dLat = ((bLat - aLat) * Math.PI) / 180;
	const dLng = ((bLng - aLng) * Math.PI) / 180;
	const s = Math.sin(dLat / 2) ** 2 + Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
	return 2 * R * Math.asin(Math.sqrt(s));
}

/** Minutes after local midnight in the device's time zone. */
export function localMinutes(tz: string, at = new Date()): number {
	const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(at);
	const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
	const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
	return h * 60 + m;
}

export function inQuietHours(start: number | null, end: number | null, minutes: number): boolean {
	if (start == null || end == null || start === end) return false;
	return start < end ? minutes >= start && minutes < end : minutes >= start || minutes < end;
}

export function ruleMatches(r: RuleRow, c: ChargerInfo): boolean {
	if (distanceKm(r.lat, r.lng, c.lat, c.lng) > r.radius_km) return false;
	if (r.min_kw > 0 && (c.maxKw ?? 0) < r.min_kw) return false;
	if (r.connector_mask && !(r.connector_mask & c.mask)) return false;
	return true;
}

async function deviceIdsFor(db: D1Database, owners: string[]): Promise<string[]> {
	const ids = new Set<string>();
	const accounts: string[] = [];
	for (const o of owners) {
		if (o.startsWith('d:')) ids.add(o.slice(2));
		else if (o.startsWith('a:')) accounts.push(o.slice(2));
	}
	if (accounts.length) {
		const ph = accounts.map((_, i) => `?${i + 1}`).join(',');
		const { results } = await db.prepare(`SELECT id FROM devices WHERE account_id IN (${ph})`).bind(...accounts).all<{ id: string }>();
		for (const r of results) ids.add(r.id);
	}
	return [...ids];
}

/** Queue "charger freed" alerts. Returns how many devices will be told. */
export async function queueFreed(
	env: Env,
	db: D1Database,
	c: ChargerInfo,
	meta: { source: string; reportedAt: string; reporter?: string }
): Promise<number> {
	const owners = new Set<string>();
	const { results: watchers } = await db.prepare('SELECT owner FROM watches WHERE charger_id = ?1').bind(c.id).all<{ owner: string }>();
	for (const w of watchers) owners.add(w.owner);

	// Rules near the charger: a coarse box first (≤ 50 km), then the exact test.
	const { results: rules } = await db
		.prepare('SELECT owner, lat, lng, radius_km, min_kw, connector_mask FROM rules WHERE enabled = 1 AND lat BETWEEN ?1 AND ?2 AND lng BETWEEN ?3 AND ?4')
		.bind(c.lat - 0.46, c.lat + 0.46, c.lng - 0.6, c.lng + 0.6)
		.all<RuleRow>();
	for (const r of rules) if (ruleMatches(r, c)) owners.add(r.owner);
	if (!owners.size) return 0;

	const ids = await deviceIdsFor(db, [...owners]);
	if (!ids.length) return 0;
	const ph = ids.map((_, i) => `?${i + 1}`).join(',');
	const { results: devices } = await db.prepare(`SELECT * FROM devices WHERE id IN (${ph})`).bind(...ids).all<DeviceRow>();

	const now = Date.now();
	const hourAgo = new Date(now - 3600_000).toISOString();
	const dedupeSince = new Date(now - DEDUPE_MIN * 60_000).toISOString();
	const { results: recent } = await db
		.prepare(`SELECT device_id, charger_id, sent_at FROM sent_log WHERE sent_at > ?${ids.length + 1} AND device_id IN (${ph})`)
		.bind(...ids, hourAgo)
		.all<{ device_id: string; charger_id: string; sent_at: string }>();

	const stmts = [];
	const at = nowIso();
	for (const d of devices) {
		if (d.id === meta.reporter) continue; // the driver who just left doesn't need telling
		if (d.paused_until && Date.parse(d.paused_until) > now) continue;
		if (inQuietHours(d.quiet_start, d.quiet_end, localMinutes(d.tz))) continue;
		const mine = recent.filter((r) => r.device_id === d.id);
		if (mine.length >= d.max_per_hour) continue;
		if (mine.some((r) => r.charger_id === c.id && r.sent_at > dedupeSince)) continue;
		stmts.push(db.prepare('INSERT INTO sent_log (device_id, charger_id, sent_at) VALUES (?1, ?2, ?3)').bind(d.id, c.id, at));
		stmts.push(
			db
				.prepare('INSERT INTO outbox (device_id, charger_id, kind, data, created_at) VALUES (?1, ?2, ?3, ?4, ?5)')
				.bind(d.id, c.id, 'freed', JSON.stringify({ name: c.name, source: meta.source, reportedAt: meta.reportedAt }), at)
		);
	}
	if (stmts.length) await db.batch(stmts);
	return stmts.length / 2;
}

const COPY = {
	es: {
		freedTitle: '¡Cargador libre!',
		freedBody: (name: string) => `${name}: un conductor acaba de avisar de que se ha ido.`,
		testTitle: 'Chispi al habla',
		testBody: 'Así te avisaré cuando se libere un cargador que vigilas.',
		stop: 'Dejar de vigilar',
		open: 'Ver cargador'
	},
	en: {
		freedTitle: 'Charger free!',
		freedBody: (name: string) => `${name}: a driver just reported leaving.`,
		testTitle: 'Chispi here',
		testBody: "This is how I'll tell you when a charger you watch frees up.",
		stop: 'Stop watching',
		open: 'Open charger'
	}
};

async function payloadFor(row: OutboxRow, d: DeviceRow) {
	const t = COPY[d.locale === 'en' ? 'en' : 'es'];
	const data = JSON.parse(row.data) as { name?: string; source?: string; reportedAt?: string };
	if (row.kind === 'test') {
		return { title: t.testTitle, body: t.testBody, tag: 'chispi-test', url: '/alertas', kind: 'test' };
	}
	return {
		title: t.freedTitle,
		body: t.freedBody(data.name ?? ''),
		tag: `charger-${row.charger_id}`,
		url: `/cargador/${encodeURIComponent(row.charger_id)}`,
		kind: 'freed',
		chargerId: row.charger_id,
		source: data.source,
		reportedAt: data.reportedAt,
		actions: [
			{ action: 'open', title: t.open },
			{ action: 'stop', title: t.stop }
		],
		stop: `/api/watches/${encodeURIComponent(row.charger_id)}/stop?d=${d.id}&k=${await stopKey(d, row.charger_id)}`
	};
}

/** Send up to `limit` queued alerts. Safe to call from a request (waitUntil) or the cron. */
export async function drainOutbox(env: Env, db: D1Database, limit = SEND_INLINE): Promise<{ sent: number; failed: number }> {
	const { results: rows } = await db.prepare('SELECT * FROM outbox ORDER BY id LIMIT ?1').bind(limit).all<OutboxRow>();
	if (!rows.length) return { sent: 0, failed: 0 };
	const vapid = vapidOf(env);
	const fcm = parseServiceAccount(env.FCM_SERVICE_ACCOUNT);
	let sent = 0;
	let failed = 0;
	for (const row of rows) {
		const d = await db.prepare('SELECT * FROM devices WHERE id = ?1').bind(row.device_id).first<DeviceRow>();
		const { results: subs } = await db.prepare('SELECT endpoint, device_id, kind, p256dh, auth FROM push_subs WHERE device_id = ?1').bind(row.device_id).all<SubRow>();
		if (!d || !subs.length) {
			await db.prepare('DELETE FROM outbox WHERE id = ?1').bind(row.id).run();
			continue;
		}
		const payload = await payloadFor(row, d);
		let anyOk = false;
		let retry = false;
		for (const s of subs) {
			try {
				const res =
					s.kind === 'fcm'
						? fcm
							? await sendFcm(fcm, s.endpoint.slice(4), { title: payload.title, body: payload.body, data: { url: payload.url, chargerId: row.charger_id, kind: payload.kind } })
							: { ok: false as const, gone: false, status: 503 }
						: vapid && s.p256dh && s.auth
							? await sendWebPush({ endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth }, payload, vapid, { topic: payload.tag, urgency: row.kind === 'test' ? 'normal' : 'high' })
							: { ok: false as const, gone: false, status: 503 };
				if (res.ok) {
					anyOk = true;
					await db.prepare('UPDATE push_subs SET last_ok_at = ?1, fail_count = 0 WHERE endpoint = ?2').bind(nowIso(), s.endpoint).run();
				} else if (res.gone) {
					await db.prepare('DELETE FROM push_subs WHERE endpoint = ?1').bind(s.endpoint).run();
				} else {
					retry = retry || res.status >= 500 || res.status === 429;
					await db.prepare('UPDATE push_subs SET fail_count = fail_count + 1 WHERE endpoint = ?1').bind(s.endpoint).run();
				}
			} catch {
				retry = true;
			}
		}
		if (anyOk) sent++;
		else failed++;
		if (!anyOk && retry && row.attempts < 2) {
			await db.prepare('UPDATE outbox SET attempts = attempts + 1 WHERE id = ?1').bind(row.id).run();
		} else {
			await db.prepare('DELETE FROM outbox WHERE id = ?1').bind(row.id).run();
		}
	}
	return { sent, failed };
}

/** Queue and send a test alert to one device. */
export async function sendTest(env: Env, db: D1Database, deviceId: string) {
	await db.prepare('INSERT INTO outbox (device_id, charger_id, kind, data, created_at) VALUES (?1, ?2, ?3, ?4, ?5)').bind(deviceId, '-', 'test', '{}', nowIso()).run();
	return drainOutbox(env, db, 3);
}
