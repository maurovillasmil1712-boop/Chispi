import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { envOf, vapidOf } from '#lib/server/env';

/** The VAPID public key the browser needs to subscribe. */
export const GET: RequestHandler = async () => {
	const v = vapidOf(envOf());
	if (!v) return json({ error: 'push_not_configured' }, { status: 503 });
	return json({ publicKey: v.publicKey }, { headers: { 'cache-control': 'public, max-age=86400' } });
};
