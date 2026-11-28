import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getCharger } from '#lib/server/chargers';
import { envOf } from '#lib/server/env';

export const GET: RequestHandler = async ({ params, fetch, setHeaders }) => {
	const c = await getCharger(envOf(), params.id, fetch);
	if (!c) error(404, 'Charger not found');
	setHeaders({ 'cache-control': 'public, max-age=3600' });
	return json(c);
};
