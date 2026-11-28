// CORS for the API, so the Capacitor app (which serves its files from capacitor://localhost
// or https://localhost) can call https://chispiapp.com/api. The web app itself is same-origin.
import type { Handle } from '@sveltejs/kit/hooks';

const APP_ORIGINS = new Set(['capacitor://localhost', 'https://localhost', 'http://localhost']);

export const handle: Handle = async ({ event, resolve }) => {
	const isApi = event.url.pathname.startsWith('/api/');
	const origin = event.request.headers.get('origin');
	const allowed = isApi && origin && APP_ORIGINS.has(origin);
	if (allowed && event.request.method === 'OPTIONS') {
		return new Response(null, {
			status: 204,
			headers: {
				'access-control-allow-origin': origin,
				'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
				'access-control-allow-headers': 'authorization, content-type',
				'access-control-max-age': '86400',
				vary: 'origin'
			}
		});
	}
	const res = await resolve(event);
	if (allowed) {
		res.headers.set('access-control-allow-origin', origin);
		res.headers.append('vary', 'origin');
	}
	if (isApi && !res.headers.has('cache-control')) res.headers.set('cache-control', 'no-store');
	return res;
};
