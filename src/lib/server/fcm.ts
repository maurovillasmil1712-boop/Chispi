// Native push for the Capacitor app (Phase 4), through Firebase Cloud Messaging HTTP v1.
// FCM also delivers to iOS once an APNs key is uploaded to the Firebase project.
// Needs the FCM_SERVICE_ACCOUNT secret: the service-account JSON from Firebase, as one line.
import { b64urlEncode } from './webpush';

interface ServiceAccount {
	project_id: string;
	client_email: string;
	private_key: string; // PEM, PKCS#8
}

let cached: { token: string; exp: number; email: string } | null = null;

function pemToDer(pem: string): ArrayBuffer {
	const b64 = pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
	const bin = atob(b64);
	const out = new Uint8Array(bin.length);
	for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
	return out.buffer;
}

async function accessToken(sa: ServiceAccount): Promise<string> {
	const now = Math.floor(Date.now() / 1000);
	if (cached && cached.email === sa.client_email && cached.exp - 60 > now) return cached.token;
	const enc = new TextEncoder();
	const header = b64urlEncode(enc.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' })));
	const claims = b64urlEncode(
		enc.encode(
			JSON.stringify({
				iss: sa.client_email,
				scope: 'https://www.googleapis.com/auth/firebase.messaging',
				aud: 'https://oauth2.googleapis.com/token',
				iat: now,
				exp: now + 3600
			})
		)
	);
	const key = await crypto.subtle.importKey('pkcs8', pemToDer(sa.private_key), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
	const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(`${header}.${claims}`));
	const res = await fetch('https://oauth2.googleapis.com/token', {
		method: 'POST',
		headers: { 'content-type': 'application/x-www-form-urlencoded' },
		body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${header}.${claims}.${b64urlEncode(sig)}` })
	});
	if (!res.ok) throw new Error(`FCM auth failed: ${res.status}`);
	const json = (await res.json()) as { access_token: string; expires_in: number };
	cached = { token: json.access_token, exp: now + json.expires_in, email: sa.client_email };
	return json.access_token;
}

export function parseServiceAccount(raw: string | undefined): ServiceAccount | null {
	if (!raw) return null;
	try {
		const sa = JSON.parse(raw) as ServiceAccount;
		return sa.project_id && sa.client_email && sa.private_key ? sa : null;
	} catch {
		return null;
	}
}

export async function sendFcm(
	sa: ServiceAccount,
	token: string,
	msg: { title: string; body: string; data: Record<string, string> }
): Promise<{ ok: true } | { ok: false; gone: boolean; status: number }> {
	const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
		method: 'POST',
		headers: { authorization: `Bearer ${await accessToken(sa)}`, 'content-type': 'application/json' },
		body: JSON.stringify({
			message: {
				token,
				notification: { title: msg.title, body: msg.body },
				data: msg.data,
				android: { priority: 'high', notification: { channel_id: 'chargers', color: '#FF9F1C' } },
				apns: { payload: { aps: { sound: 'default' } } }
			}
		})
	});
	if (res.ok) return { ok: true };
	// 404 UNREGISTERED / 400 INVALID_ARGUMENT for a dead token
	return { ok: false, gone: res.status === 404 || res.status === 400, status: res.status };
}
