import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireDevice, ownerOf } from '#lib/server/auth';
import { nowIso } from '#lib/server/env';
import { checkChargerId } from '#lib/server/http';

export const PUT: RequestHandler = async (event) => {
	const { db, device } = await requireDevice(event);
	const id = checkChargerId(event.params.id);
	await db.prepare('INSERT OR IGNORE INTO favourites (owner, charger_id, created_at) VALUES (?1, ?2, ?3)').bind(ownerOf(device), id, nowIso()).run();
	return json({ ok: true });
};

export const DELETE: RequestHandler = async (event) => {
	const { db, device } = await requireDevice(event);
	const id = checkChargerId(event.params.id);
	await db.prepare('DELETE FROM favourites WHERE owner = ?1 AND charger_id = ?2').bind(ownerOf(device), id).run();
	return json({ ok: true });
};
