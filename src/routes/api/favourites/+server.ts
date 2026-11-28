import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireDevice, ownerOf } from '#lib/server/auth';
import { nowIso } from '#lib/server/env';
import { readJson, CHARGER_ID } from '#lib/server/http';

/** Merge the favourites this device kept offline into the server copy. */
export const POST: RequestHandler = async (event) => {
	const { db, device } = await requireDevice(event);
	const { ids } = await readJson<{ ids?: string[] }>(event.request, 16384);
	const clean = (ids ?? []).filter((id) => typeof id === 'string' && CHARGER_ID.test(id)).slice(0, 200);
	const owner = ownerOf(device);
	const at = nowIso();
	if (clean.length) await db.batch(clean.map((id) => db.prepare('INSERT OR IGNORE INTO favourites (owner, charger_id, created_at) VALUES (?1, ?2, ?3)').bind(owner, id, at)));
	const { results } = await db.prepare('SELECT charger_id FROM favourites WHERE owner = ?1 ORDER BY created_at').bind(owner).all<{ charger_id: string }>();
	return json({ favourites: results.map((r) => r.charger_id) });
};
