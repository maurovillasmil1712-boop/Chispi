import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireDevice } from '#lib/server/auth';

/** Disconnect this device from the account. The account keeps its favourites and alerts. */
export const POST: RequestHandler = async (event) => {
	const { db, device } = await requireDevice(event);
	await db.prepare('UPDATE devices SET account_id = NULL WHERE id = ?1').bind(device.id).run();
	return json({ ok: true });
};
