import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireDevice, ownerOf } from '#lib/server/auth';
import { nowIso } from '#lib/server/env';
import { checkChargerId } from '#lib/server/http';

const MAX_WATCHES = 30;

export const PUT: RequestHandler = async (event) => {
	const { db, device } = await requireDevice(event);
	const id = checkChargerId(event.params.id);
	const owner = ownerOf(device);
	const n = await db.prepare('SELECT COUNT(*) AS n FROM watches WHERE owner = ?1').bind(owner).first<{ n: number }>();
	if ((n?.n ?? 0) >= MAX_WATCHES) error(409, 'too many watches');
	await db.prepare('INSERT OR IGNORE INTO watches (owner, charger_id, created_at) VALUES (?1, ?2, ?3)').bind(owner, id, nowIso()).run();
	return json({ ok: true });
};

export const DELETE: RequestHandler = async (event) => {
	const { db, device } = await requireDevice(event);
	const id = checkChargerId(event.params.id);
	await db.prepare('DELETE FROM watches WHERE owner = ?1 AND charger_id = ?2').bind(ownerOf(device), id).run();
	return json({ ok: true });
};
