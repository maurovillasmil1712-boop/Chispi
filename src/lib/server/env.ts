// What the Worker gets from Cloudflare: bindings from wrangler.jsonc and secrets.
// Secrets go in .dev.vars locally and `wrangler secret put` in production, never in code.
// SvelteKit 3 no longer passes `platform`; bindings come from the `cloudflare:workers` module,
// which the adapter also provides in `vite dev` (local D1 and .dev.vars through Miniflare).
import { error } from '@sveltejs/kit';
import { env as workerEnv, waitUntil } from 'cloudflare:workers';
import type { D1Database, Fetcher } from '@cloudflare/workers-types';
import type { Vapid } from './webpush';

export interface Env {
	DB?: D1Database;
	ASSETS?: Fetcher;
	VAPID_PUBLIC_KEY?: string;
	VAPID_PRIVATE_KEY?: string;
	VAPID_SUBJECT?: string;
	RESEND_API_KEY?: string;
	MAIL_FROM?: string;
	CRON_SECRET?: string;
	FCM_SERVICE_ACCOUNT?: string;
	PUBLIC_ORIGIN?: string;
}

/** The Worker's bindings and secrets. The argument is ignored and kept for older call sites. */
export function envOf(_platform?: unknown): Env {
	return workerEnv as unknown as Env;
}

/** Keep the Worker alive for background work after the response is sent. */
export function later(p: Promise<unknown>) {
	const safe = p.catch((e) => console.error('[chispi] background task failed', e));
	try {
		waitUntil(safe);
	} catch {
		/* outside a request (tests): the promise still runs */
	}
}

export function requireDb(env: Env): D1Database {
	if (!env.DB) error(503, 'database not configured');
	return env.DB;
}

export function vapidOf(env: Env): Vapid | null {
	if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return null;
	return { publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY, subject: env.VAPID_SUBJECT || 'mailto:hola@chispiapp.com' };
}

export const nowIso = () => new Date().toISOString();
