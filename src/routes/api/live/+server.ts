import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { envOf } from '#lib/server/env';
import { liveInBox, liveFor, toClient } from '#lib/server/live';
import { CHARGER_ID } from '#lib/server/http';

/** Live statuses in a map box (?bbox=w,s,e,n) or for a list of chargers (?ids=a,b). */
export const GET: RequestHandler = async ({ url, setHeaders }) => {
	const db = envOf().DB;
	setHeaders({ 'cache-control': 'public, max-age=20' });
	if (!db) return json({ statuses: [], available: false });
	const ids = url.searchParams.get('ids');
	if (ids) {
		const list = ids.split(',').filter((id) => CHARGER_ID.test(id)).slice(0, 60);
		return json({ statuses: (await liveFor(db, list)).map(toClient), available: true });
	}
	const box = (url.searchParams.get('bbox') ?? '').split(',').map(Number);
	if (box.length !== 4 || box.some((n) => !Number.isFinite(n))) error(400, 'bbox');
	const [w, s, e, n] = box;
	if (e - w > 3 || n - s > 3) return json({ statuses: [], available: true, tooBig: true });
	return json({ statuses: (await liveInBox(db, w, s, e, n)).map(toClient), available: true });
};
