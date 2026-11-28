// Phase 3: live status. Spain has no reusable live feed yet (see docs/live-data-research.md),
// so the first source is drivers themselves: "I just plugged in", "I just left", "it's broken".
// Every status carries its source and time, and expires. An old report is worse than none.
import type { D1Database } from '@cloudflare/workers-types';
import { nowIso } from './env';
import { randomId } from './auth';

export type CheckinKind = 'plugged' | 'left' | 'broken';
export type LiveStatus = 'free' | 'busy' | 'broken';

/** How long a report stays believable. */
export const EXPIRY_MIN: Record<CheckinKind, number> = {
	plugged: 45, // a typical fast-charge session
	left: 20, // someone else may arrive any minute
	broken: 24 * 60
};

export const STATUS_OF: Record<CheckinKind, LiveStatus> = { plugged: 'busy', left: 'free', broken: 'broken' };

export interface LiveRow {
	charger_id: string;
	status: LiveStatus;
	source: string;
	reported_at: string;
	expires_at: string;
	lat: number;
	lng: number;
	reports: number;
}

export interface CheckinResult {
	status: LiveRow;
	/** busy (or unknown) → free: time to tell the watchers */
	freed: boolean;
}

export class RateLimited extends Error {}

export async function applyCheckin(
	db: D1Database,
	c: { id: string; lat: number; lng: number },
	kind: CheckinKind,
	deviceId: string
): Promise<CheckinResult> {
	const now = Date.now();
	const at = new Date(now).toISOString();

	// Per device: 40 reports a day; at one charger, no repeat of the same report within 3 minutes
	// and at most 3 reports in 10 minutes. A different report is allowed, so a mistaken tap can be fixed.
	const recent = await db
		.prepare('SELECT charger_id, kind, created_at FROM checkins WHERE device_id = ?1 AND created_at > ?2')
		.bind(deviceId, new Date(now - 24 * 3600_000).toISOString())
		.all<{ charger_id: string; kind: CheckinKind; created_at: string }>();
	const here = recent.results.filter((r) => r.charger_id === c.id);
	const threeMin = new Date(now - 3 * 60_000).toISOString();
	const tenMin = new Date(now - 10 * 60_000).toISOString();
	if (
		recent.results.length >= 40 ||
		here.some((r) => r.kind === kind && r.created_at > threeMin) ||
		here.filter((r) => r.created_at > tenMin).length >= 3
	)
		throw new RateLimited();

	const prev = await db.prepare('SELECT * FROM live_status WHERE charger_id = ?1 AND expires_at > ?2').bind(c.id, at).first<LiveRow>();
	const status = STATUS_OF[kind];
	const expires = new Date(now + EXPIRY_MIN[kind] * 60_000).toISOString();
	const reports = prev && prev.status === status ? prev.reports + 1 : 1;

	await db.batch([
		db.prepare('INSERT INTO checkins (id, charger_id, device_id, kind, created_at) VALUES (?1, ?2, ?3, ?4, ?5)').bind(randomId(16), c.id, deviceId, kind, at),
		db
			.prepare(
				`INSERT INTO live_status (charger_id, status, source, reported_at, expires_at, lat, lng, reports)
				 VALUES (?1, ?2, 'checkin', ?3, ?4, ?5, ?6, ?7)
				 ON CONFLICT(charger_id) DO UPDATE SET status = excluded.status, source = excluded.source,
				   reported_at = excluded.reported_at, expires_at = excluded.expires_at, reports = excluded.reports`
			)
			.bind(c.id, status, at, expires, c.lat, c.lng, reports)
	]);

	const row: LiveRow = { charger_id: c.id, status, source: 'checkin', reported_at: at, expires_at: expires, lat: c.lat, lng: c.lng, reports };
	// "I just left" means the charger went from in use to free, whether or not anyone reported the plug-in.
	const freed = status === 'free' && (!prev || prev.status !== 'free');
	return { status: row, freed };
}

export async function liveInBox(db: D1Database, w: number, s: number, e: number, n: number): Promise<LiveRow[]> {
	const { results } = await db
		.prepare('SELECT * FROM live_status WHERE expires_at > ?1 AND lat BETWEEN ?2 AND ?3 AND lng BETWEEN ?4 AND ?5 LIMIT 2000')
		.bind(nowIso(), s, n, w, e)
		.all<LiveRow>();
	return results;
}

export async function liveFor(db: D1Database, ids: string[]): Promise<LiveRow[]> {
	if (!ids.length) return [];
	const ph = ids.map((_, i) => `?${i + 2}`).join(',');
	const { results } = await db
		.prepare(`SELECT * FROM live_status WHERE expires_at > ?1 AND charger_id IN (${ph})`)
		.bind(nowIso(), ...ids)
		.all<LiveRow>();
	return results;
}

/** Shape sent to the app: source and age always travel with the status. */
export function toClient(r: LiveRow) {
	return { id: r.charger_id, status: r.status, source: r.source, reportedAt: r.reported_at, expiresAt: r.expires_at, reports: r.reports };
}

/**
 * A live feed from an operator or the government (none is licensed for reuse today).
 * When one is, implement this and register it in FEEDS: the cron polls it for watched
 * chargers only, writes live_status with source = feed id, and alerts on busy → free.
 */
export interface LiveFeed {
	id: string;
	name: string;
	licence: string;
	fetchStatuses(chargerIds: string[]): Promise<Map<string, { status: LiveStatus; at: string }>>;
}

export const FEEDS: LiveFeed[] = [];
