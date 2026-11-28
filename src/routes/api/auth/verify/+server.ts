import { json, redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { envOf, requireDb, nowIso } from '#lib/server/env';
import { randomId, sha256 } from '#lib/server/auth';
import { readJson } from '#lib/server/http';

const TOKEN = /^[a-z0-9]{32}$/;

/**
 * The link in the email lands on a page with a button, so mail scanners that open links
 * on their own can't use up the token. The button POSTs here.
 */
export const GET: RequestHandler = async ({ url }) => {
	const token = url.searchParams.get('t') ?? '';
	redirect(303, TOKEN.test(token) ? `/cuenta?t=${token}` : '/cuenta?r=error');
};

/** Connects the device that asked for the link to the account for that email. */
export const POST: RequestHandler = async ({ request }) => {
	const db = requireDb(envOf());
	const { t: token = '' } = await readJson<{ t?: string }>(request);
	if (!TOKEN.test(token)) return json({ result: 'error' });
	const hash = await sha256(token);
	const link = await db.prepare('SELECT * FROM magic_links WHERE token_hash = ?1').bind(hash).first<{ email: string; device_id: string; expires_at: string; used_at: string | null }>();
	if (!link || link.used_at || Date.parse(link.expires_at) < Date.now()) return json({ result: 'expired' });

	let account = await db.prepare('SELECT id FROM accounts WHERE email = ?1').bind(link.email).first<{ id: string }>();
	if (!account) {
		account = { id: randomId(16) };
		await db.prepare('INSERT INTO accounts (id, email, created_at) VALUES (?1, ?2, ?3)').bind(account.id, link.email, nowIso()).run();
	}
	const a = `a:${account.id}`;
	const d = `d:${link.device_id}`;
	// Move what this device saved on its own into the account, then link the device.
	await db.batch([
		db.prepare('UPDATE magic_links SET used_at = ?1 WHERE token_hash = ?2').bind(nowIso(), hash),
		db.prepare('INSERT OR IGNORE INTO favourites (owner, charger_id, created_at) SELECT ?1, charger_id, created_at FROM favourites WHERE owner = ?2').bind(a, d),
		db.prepare('DELETE FROM favourites WHERE owner = ?1').bind(d),
		db.prepare('INSERT OR IGNORE INTO watches (owner, charger_id, created_at) SELECT ?1, charger_id, created_at FROM watches WHERE owner = ?2').bind(a, d),
		db.prepare('DELETE FROM watches WHERE owner = ?1').bind(d),
		db.prepare('UPDATE rules SET owner = ?1 WHERE owner = ?2').bind(a, d),
		db.prepare('UPDATE devices SET account_id = ?1 WHERE id = ?2').bind(account.id, link.device_id)
	]);
	return json({ result: 'ok', deviceId: link.device_id });
};
