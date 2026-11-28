import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireDevice } from '#lib/server/auth';
import { nowIso } from '#lib/server/env';
import { readJson } from '#lib/server/http';

interface Sub {
	endpoint?: string;
	keys?: { p256dh?: string; auth?: string };
}

const B64URL = /^[A-Za-z0-9_-]+$/;

export const POST: RequestHandler = async (event) => {
	const { db, device } = await requireDevice(event);
	const s = await readJson<Sub>(event.request);
	let url: URL;
	try {
		url = new URL(s.endpoint ?? '');
	} catch {
		error(400, 'endpoint');
	}
	if (url.protocol !== 'https:') error(400, 'endpoint must be https');
	const p256dh = s.keys?.p256dh ?? '';
	const auth = s.keys?.auth ?? '';
	if (!B64URL.test(p256dh) || !B64URL.test(auth) || p256dh.length < 80 || auth.length < 16) error(400, 'keys');
	await db
		.prepare(
			`INSERT INTO push_subs (endpoint, device_id, kind, p256dh, auth, created_at) VALUES (?1, ?2, 'webpush', ?3, ?4, ?5)
			 ON CONFLICT(endpoint) DO UPDATE SET device_id = excluded.device_id, p256dh = excluded.p256dh, auth = excluded.auth, fail_count = 0`
		)
		.bind(url.toString(), device.id, p256dh, auth, nowIso())
		.run();
	return json({ ok: true }, { status: 201 });
};

export const DELETE: RequestHandler = async (event) => {
	const { db, device } = await requireDevice(event);
	const { endpoint, kind } = await readJson<{ endpoint?: string; kind?: 'webpush' | 'fcm' }>(event.request);
	if (endpoint) await db.prepare('DELETE FROM push_subs WHERE endpoint = ?1 AND device_id = ?2').bind(endpoint, device.id).run();
	else await db.prepare('DELETE FROM push_subs WHERE device_id = ?1 AND kind = ?2').bind(device.id, kind === 'fcm' ? 'fcm' : 'webpush').run();
	return json({ ok: true });
};
