// Talking to Chispi's API. Each install has an anonymous device id and secret (no name, no email),
// created on first use and kept in local storage. The native app sets VITE_API_BASE to the live site.
import { load, save } from '#lib/stores/persist';

export const API_BASE = (import.meta.env.VITE_API_BASE ?? '').replace(/\/$/, '');
export const apiUrl = (path: string) => `${API_BASE}${path}`;

const KEY = 'chispi:device';
interface Device {
	id: string;
	token: string;
}

export class ApiError extends Error {
	constructor(
		public status: number,
		message: string
	) {
		super(message);
	}
}

let device: Device | null = null;
let registering: Promise<Device> | null = null;

function stored(): Device | null {
	const d = load(KEY, { id: '', token: '' });
	return d.id && d.token ? d : null;
}

async function register(): Promise<Device> {
	const res = await fetch(apiUrl('/api/device'), {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({
			locale: document.documentElement.lang === 'en' ? 'en' : 'es',
			tz: Intl.DateTimeFormat().resolvedOptions().timeZone
		})
	});
	if (!res.ok) throw new ApiError(res.status, await res.text());
	const d = (await res.json()) as Device;
	save(KEY, d);
	return d;
}

/** The device identity, registering it the first time. */
export async function ensureDevice(): Promise<Device> {
	device ??= stored();
	if (device) return device;
	registering ??= register().finally(() => (registering = null));
	device = await registering;
	return device;
}

export function deviceId(): string | null {
	device ??= stored();
	return device?.id ?? null;
}

/** Call the API as this device. Throws ApiError on a non-2xx answer. */
export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
	const send = async (d: Device) =>
		fetch(apiUrl(path), {
			method: init.method ?? 'GET',
			headers: {
				authorization: `Bearer ${d.id}.${d.token}`,
				...(init.body !== undefined ? { 'content-type': 'application/json' } : {})
			},
			body: init.body !== undefined ? JSON.stringify(init.body) : undefined
		});
	let res = await send(await ensureDevice());
	if (res.status === 401) {
		// The server lost this device (fresh database, cleared data): start again.
		save(KEY, { id: '', token: '' });
		device = null;
		res = await send(await ensureDevice());
	}
	if (!res.ok) {
		let msg = res.statusText;
		try {
			msg = ((await res.json()) as { message?: string; error?: string }).message ?? msg;
		} catch {
			/* not JSON */
		}
		throw new ApiError(res.status, msg);
	}
	return (await res.json()) as T;
}

/** Same as api(), without auth, for public endpoints. */
export async function publicApi<T = unknown>(path: string): Promise<T> {
	const res = await fetch(apiUrl(path));
	if (!res.ok) throw new ApiError(res.status, res.statusText);
	return (await res.json()) as T;
}
