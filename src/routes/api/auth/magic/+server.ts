import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireDevice, randomId, sha256 } from '#lib/server/auth';
import { envOf } from '#lib/server/env';
import { mailConfigured, sendMagicLink } from '#lib/server/mail';
import { readJson } from '#lib/server/http';

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;

/** Email a one-time link that connects this device to an account. */
export const POST: RequestHandler = async (event) => {
	const { db, device } = await requireDevice(event);
	const env = envOf();
	const { email: raw } = await readJson<{ email?: string }>(event.request);
	const email = (raw ?? '').trim().toLowerCase();
	if (!EMAIL.test(email)) error(400, 'email');
	const dev = import.meta.env.DEV;
	if (!mailConfigured(env) && !dev) return json({ error: 'mail_not_configured' }, { status: 503 });

	const hourAgo = new Date(Date.now() - 3600_000).toISOString();
	const recent = await db.prepare('SELECT COUNT(*) AS n FROM magic_links WHERE device_id = ?1 AND expires_at > ?2').bind(device.id, hourAgo).first<{ n: number }>();
	if ((recent?.n ?? 0) >= 4) error(429, 'too many links');

	const token = randomId(32);
	await db
		.prepare('INSERT INTO magic_links (token_hash, email, device_id, expires_at) VALUES (?1, ?2, ?3, ?4)')
		.bind(await sha256(token), email, device.id, new Date(Date.now() + 20 * 60_000).toISOString())
		.run();
	const origin = env.PUBLIC_ORIGIN || event.url.origin;
	const link = `${origin}/cuenta?t=${token}`;
	if (mailConfigured(env)) {
		await sendMagicLink(env, email, link, device.locale === 'en' ? 'en' : 'es');
		return json({ sent: true });
	}
	// Local development only: no mail provider, so hand the link back to the app.
	return json({ sent: false, devLink: link });
};
