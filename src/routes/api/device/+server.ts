import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { envOf, requireDb } from '#lib/server/env';
import { registerDevice } from '#lib/server/auth';
import { readJson } from '#lib/server/http';

/** Register this install. Returns an id and a secret the app keeps in local storage. */
export const POST: RequestHandler = async ({ request }) => {
	const db = requireDb(envOf());
	const body = await readJson<{ locale?: string; tz?: string }>(request);
	const d = await registerDevice(db, body.locale ?? 'es', body.tz ?? 'Europe/Madrid');
	return json(d, { status: 201 });
};
