import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { envOf, requireDb } from '#lib/server/env';
import { drainOutbox } from '#lib/server/notify';
import { FEEDS } from '#lib/server/live';

/**
 * Called every two minutes by the Worker's cron trigger (scripts/add-cron.mjs wires it up).
 * Sends queued alerts, tidies old rows, and polls live feeds for watched chargers once one exists.
 */
export const POST: RequestHandler = async ({ request }) => {
	const env = envOf();
	if (!env.CRON_SECRET || request.headers.get('x-cron-secret') !== env.CRON_SECRET) error(403, 'forbidden');
	const db = requireDb(env);
	const sent = await drainOutbox(env, db, 12);

	// Tidy up once an hour, not on every tick.
	if (new Date().getUTCMinutes() >= 2) return json({ ...sent, feeds: FEEDS.length });
	const day = new Date(Date.now() - 24 * 3600_000).toISOString();
	const week = new Date(Date.now() - 7 * 24 * 3600_000).toISOString();
	await db.batch([
		db.prepare('DELETE FROM live_status WHERE expires_at < ?1').bind(day),
		db.prepare('DELETE FROM sent_log WHERE sent_at < ?1').bind(day),
		db.prepare('DELETE FROM checkins WHERE created_at < ?1').bind(week),
		db.prepare('DELETE FROM magic_links WHERE expires_at < ?1').bind(day),
		db.prepare('DELETE FROM push_subs WHERE fail_count >= 10'),
		db.prepare('DELETE FROM outbox WHERE created_at < ?1').bind(day)
	]);

	// No licensed live feed exists yet, so FEEDS is empty. See src/lib/server/live.ts.
	return json({ ...sent, feeds: FEEDS.length });
};
