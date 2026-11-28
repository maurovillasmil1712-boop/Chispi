// Anonymous device identity. Each install gets a random id plus a secret token; the server
// keeps only the token's SHA-256. No names, no emails, no tracking until you opt in to an account.
import { error, type RequestEvent } from '@sveltejs/kit';
import type { D1Database } from '@cloudflare/workers-types';
import { envOf, requireDb, nowIso, later } from './env';

export interface DeviceRow {
	id: string;
	token_hash: string;
	account_id: string | null;
	locale: string;
	tz: string;
	quiet_start: number | null;
	quiet_end: number | null;
	max_per_hour: number;
	paused_until: string | null;
	created_at: string;
	seen_at: string;
}

const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';

export function randomId(len = 20): string {
	const bytes = crypto.getRandomValues(new Uint8Array(len));
	let s = '';
	for (const b of bytes) s += ALPHABET[b % ALPHABET.length];
	return s;
}

export async function sha256(s: string): Promise<string> {
	const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
	return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Constant-time compare for two hex strings of equal length. */
function same(a: string, b: string) {
	if (a.length !== b.length) return false;
	let x = 0;
	for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return x === 0;
}

export async function registerDevice(db: D1Database, locale: string, tz: string) {
	const id = randomId(16);
	const token = randomId(32);
	const now = nowIso();
	await db
		.prepare('INSERT INTO devices (id, token_hash, locale, tz, created_at, seen_at) VALUES (?1, ?2, ?3, ?4, ?5, ?5)')
		.bind(id, await sha256(token), locale === 'en' ? 'en' : 'es', validTz(tz), now)
		.run();
	return { id, token };
}

export function validTz(tz: string | undefined): string {
	if (!tz) return 'Europe/Madrid';
	try {
		new Intl.DateTimeFormat('en', { timeZone: tz });
		return tz;
	} catch {
		return 'Europe/Madrid';
	}
}

/** Reads `Authorization: Bearer <device id>.<token>` and returns the device, or 401. */
export async function requireDevice(event: RequestEvent): Promise<{ db: D1Database; device: DeviceRow }> {
	const db = requireDb(envOf());
	const header = event.request.headers.get('authorization') ?? '';
	const m = /^Bearer ([a-z0-9]{8,40})\.([a-z0-9]{16,64})$/.exec(header);
	if (!m) error(401, 'device token required');
	const device = await db.prepare('SELECT * FROM devices WHERE id = ?1').bind(m[1]).first<DeviceRow>();
	if (!device || !same(device.token_hash, await sha256(m[2]))) error(401, 'unknown device');
	// Touch seen_at at most once an hour, to keep writes low.
	if (Date.now() - Date.parse(device.seen_at) > 3600_000) {
		later(db.prepare('UPDATE devices SET seen_at = ?1 WHERE id = ?2').bind(nowIso(), device.id).run());
	}
	return { db, device };
}

/** Owner key for favourites, watches and rules: the account if signed in, else the device. */
export function ownerOf(d: Pick<DeviceRow, 'id' | 'account_id'>): string {
	return d.account_id ? `a:${d.account_id}` : `d:${d.id}`;
}

/** A per-device, per-charger key for the "stop watching" button inside a notification. */
export async function stopKey(d: Pick<DeviceRow, 'token_hash'>, chargerId: string): Promise<string> {
	return (await sha256(`${d.token_hash}:stop:${chargerId}`)).slice(0, 24);
}
