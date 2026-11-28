import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireDevice } from '#lib/server/auth';
import { nowIso } from '#lib/server/env';
import { readJson } from '#lib/server/http';

/** The native app (Phase 4) registers its FCM token here. */
export const POST: RequestHandler = async (event) => {
	const { db, device } = await requireDevice(event);
	const { token } = await readJson<{ token?: string }>(event.request);
	if (!token || !/^[A-Za-z0-9:_-]{20,4096}$/.test(token)) error(400, 'token');
	await db
		.prepare(
			`INSERT INTO push_subs (endpoint, device_id, kind, created_at) VALUES (?1, ?2, 'fcm', ?3)
			 ON CONFLICT(endpoint) DO UPDATE SET device_id = excluded.device_id, fail_count = 0`
		)
		.bind(`fcm:${token}`, device.id, nowIso())
		.run();
	return json({ ok: true }, { status: 201 });
};
