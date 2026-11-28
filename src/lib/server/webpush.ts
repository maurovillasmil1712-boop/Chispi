// Web Push with nothing but WebCrypto, so it runs inside a Cloudflare Worker.
// Payload encryption: RFC 8291 (Message Encryption for Web Push) with the aes128gcm
// content coding from RFC 8188. Sender identity: VAPID, RFC 8292.
//
// Keys live in Wrangler secrets (see README): VAPID_PUBLIC_KEY is the 65-byte uncompressed
// P-256 point, VAPID_PRIVATE_KEY the 32-byte private scalar, both base64url.

export interface PushSubscriptionKeys {
	endpoint: string;
	p256dh: string;
	auth: string;
}

export interface Vapid {
	publicKey: string;
	privateKey: string;
	subject: string; // mailto: or https: contact, required by push services
}

export type PushResult = { ok: true } | { ok: false; gone: boolean; status: number };

const enc = new TextEncoder();

export function b64urlDecode(s: string): Uint8Array {
	const pad = s.length % 4 === 0 ? '' : '='.repeat(4 - (s.length % 4));
	const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad);
	const out = new Uint8Array(bin.length);
	for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
	return out;
}

export function b64urlEncode(bytes: ArrayBuffer | Uint8Array): string {
	const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
	let bin = '';
	for (let i = 0; i < u.length; i++) bin += String.fromCharCode(u[i]);
	return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function concat(...parts: Uint8Array[]): Uint8Array {
	const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
	let o = 0;
	for (const p of parts) {
		out.set(p, o);
		o += p.length;
	}
	return out;
}

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, bytes: number): Promise<Uint8Array> {
	const key = await crypto.subtle.importKey('raw', ikm as BufferSource, 'HKDF', false, ['deriveBits']);
	const bits = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: salt as BufferSource, info: info as BufferSource }, key, bytes * 8);
	return new Uint8Array(bits);
}

/** Encrypt `payload` for one subscription. Returns the full aes128gcm body. */
export async function encryptPayload(sub: PushSubscriptionKeys, payload: Uint8Array, salt = crypto.getRandomValues(new Uint8Array(16))): Promise<Uint8Array> {
	const uaPublic = b64urlDecode(sub.p256dh);
	const authSecret = b64urlDecode(sub.auth);
	if (uaPublic.length !== 65 || authSecret.length < 16) throw new Error('bad subscription keys');

	const as = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair;
	const asPublic = new Uint8Array((await crypto.subtle.exportKey('raw', as.publicKey)) as ArrayBuffer);
	const uaKey = await crypto.subtle.importKey('raw', uaPublic as BufferSource, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
	const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256));

	// RFC 8291 §3.4
	const keyInfo = concat(enc.encode('WebPush: info\0'), uaPublic, asPublic);
	const ikm = await hkdf(authSecret, ecdhSecret, keyInfo, 32);
	const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
	const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);

	// One record: payload, then the 0x02 "last record" delimiter, no extra padding.
	const plain = concat(payload, new Uint8Array([2]));
	const aes = await crypto.subtle.importKey('raw', cek as BufferSource, 'AES-GCM', false, ['encrypt']);
	const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce as BufferSource }, aes, plain as BufferSource));

	// RFC 8188 header: salt(16) | record size(4) | key id length(1) | key id (our public key)
	const header = new Uint8Array(16 + 4 + 1 + 65);
	header.set(salt, 0);
	new DataView(header.buffer).setUint32(16, 4096);
	header[20] = 65;
	header.set(asPublic, 21);
	return concat(header, cipher);
}

const keyCache = new Map<string, CryptoKey>();

async function vapidKey(v: Vapid): Promise<CryptoKey> {
	const hit = keyCache.get(v.privateKey);
	if (hit) return hit;
	const pub = b64urlDecode(v.publicKey);
	const jwk: JsonWebKey = {
		kty: 'EC',
		crv: 'P-256',
		d: v.privateKey,
		x: b64urlEncode(pub.slice(1, 33)),
		y: b64urlEncode(pub.slice(33, 65)),
		ext: false
	};
	const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
	keyCache.set(v.privateKey, key);
	return key;
}

/** VAPID JWT for one push service origin (RFC 8292 §2). */
export async function vapidAuth(endpoint: string, v: Vapid, now = Date.now()): Promise<string> {
	const aud = new URL(endpoint).origin;
	const header = b64urlEncode(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
	const claims = b64urlEncode(enc.encode(JSON.stringify({ aud, exp: Math.floor(now / 1000) + 12 * 3600, sub: v.subject })));
	const input = `${header}.${claims}`;
	// WebCrypto ECDSA returns the raw r||s form that JWS wants.
	const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, await vapidKey(v), enc.encode(input));
	return `vapid t=${input}.${b64urlEncode(sig)}, k=${v.publicKey}`;
}

export async function sendWebPush(sub: PushSubscriptionKeys, data: unknown, v: Vapid, opts: { ttl?: number; urgency?: 'normal' | 'high'; topic?: string } = {}): Promise<PushResult> {
	const body = await encryptPayload(sub, enc.encode(JSON.stringify(data)));
	const headers: Record<string, string> = {
		Authorization: await vapidAuth(sub.endpoint, v),
		'Content-Encoding': 'aes128gcm',
		'Content-Type': 'application/octet-stream',
		TTL: String(opts.ttl ?? 900),
		Urgency: opts.urgency ?? 'high'
	};
	// A topic lets the push service replace an older, undelivered alert for the same charger.
	if (opts.topic) headers.Topic = opts.topic.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32);
	const res = await fetch(sub.endpoint, { method: 'POST', headers, body: body as BodyInit });
	if (res.status >= 200 && res.status < 300) return { ok: true };
	return { ok: false, gone: res.status === 404 || res.status === 410, status: res.status };
}
