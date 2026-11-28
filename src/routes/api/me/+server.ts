import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireDevice, ownerOf, validTz } from '#lib/server/auth';
import { envOf, vapidOf } from '#lib/server/env';
import { mailConfigured } from '#lib/server/mail';
import { readJson } from '#lib/server/http';

/** Everything the app needs about this device: settings, account, favourites, watches, rules. */
export const GET: RequestHandler = async (event) => {
	const { db, device } = await requireDevice(event);
	const env = envOf();
	const owner = ownerOf(device);
	const [fav, watch, rules, subs, account] = await Promise.all([
		db.prepare('SELECT charger_id FROM favourites WHERE owner = ?1 ORDER BY created_at').bind(owner).all<{ charger_id: string }>(),
		db.prepare('SELECT charger_id FROM watches WHERE owner = ?1 ORDER BY created_at').bind(owner).all<{ charger_id: string }>(),
		db.prepare('SELECT id, label, lat, lng, radius_km, min_kw, connector_mask, enabled FROM rules WHERE owner = ?1 ORDER BY created_at').bind(owner).all(),
		db.prepare('SELECT COUNT(*) AS n FROM push_subs WHERE device_id = ?1').bind(device.id).first<{ n: number }>(),
		device.account_id ? db.prepare('SELECT email FROM accounts WHERE id = ?1').bind(device.account_id).first<{ email: string }>() : null
	]);
	return json({
		device: {
			id: device.id,
			locale: device.locale,
			tz: device.tz,
			quietStart: device.quiet_start,
			quietEnd: device.quiet_end,
			maxPerHour: device.max_per_hour,
			pausedUntil: device.paused_until
		},
		account: account ? { email: account.email } : null,
		favourites: fav.results.map((r) => r.charger_id),
		watches: watch.results.map((r) => r.charger_id),
		rules: rules.results,
		push: { configured: !!vapidOf(env), subscriptions: subs?.n ?? 0 },
		accounts: { enabled: mailConfigured(env) || import.meta.env.DEV }
	});
};

interface Patch {
	locale?: 'es' | 'en';
	tz?: string;
	quietStart?: number | null;
	quietEnd?: number | null;
	maxPerHour?: number;
	pausedUntil?: string | null;
}

const minutes = (v: unknown) => (v === null ? null : Number.isInteger(v) && (v as number) >= 0 && (v as number) < 1440 ? (v as number) : undefined);

export const PATCH: RequestHandler = async (event) => {
	const { db, device } = await requireDevice(event);
	const p = await readJson<Patch>(event.request);
	const sets: string[] = [];
	const vals: unknown[] = [];
	const set = (col: string, v: unknown) => {
		sets.push(`${col} = ?${vals.length + 1}`);
		vals.push(v);
	};
	if (p.locale) set('locale', p.locale === 'en' ? 'en' : 'es');
	if (p.tz) set('tz', validTz(p.tz));
	if ('quietStart' in p) {
		const v = minutes(p.quietStart);
		if (v === undefined) error(400, 'quietStart');
		set('quiet_start', v);
	}
	if ('quietEnd' in p) {
		const v = minutes(p.quietEnd);
		if (v === undefined) error(400, 'quietEnd');
		set('quiet_end', v);
	}
	if (p.maxPerHour !== undefined) set('max_per_hour', Math.min(20, Math.max(1, Math.round(p.maxPerHour))));
	if ('pausedUntil' in p) set('paused_until', p.pausedUntil && !Number.isNaN(Date.parse(p.pausedUntil)) ? new Date(p.pausedUntil).toISOString() : null);
	if (sets.length) await db.prepare(`UPDATE devices SET ${sets.join(', ')} WHERE id = ?${vals.length + 1}`).bind(...vals, device.id).run();
	return json({ ok: true });
};
