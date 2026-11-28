import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { envOf, requireDb } from '#lib/server/env';
import { ownerOf, stopKey, type DeviceRow } from '#lib/server/auth';
import { checkChargerId } from '#lib/server/http';

/**
 * One-tap "stop watching" from inside a notification. The service worker has no access to the
 * app's token, so the alert carries a key that only works for this device and this charger.
 */
export const POST: RequestHandler = async ({ params, url }) => {
	const db = requireDb(envOf());
	const id = checkChargerId(params.id);
	const d = await db.prepare('SELECT * FROM devices WHERE id = ?1').bind(url.searchParams.get('d') ?? '').first<DeviceRow>();
	if (!d || url.searchParams.get('k') !== (await stopKey(d, id))) error(403, 'bad key');
	await db.prepare('DELETE FROM watches WHERE owner = ?1 AND charger_id = ?2').bind(ownerOf(d), id).run();
	return json({ ok: true });
};
