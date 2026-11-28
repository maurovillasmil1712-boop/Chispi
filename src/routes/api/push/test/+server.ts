import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireDevice } from '#lib/server/auth';
import { envOf } from '#lib/server/env';
import { sendTest } from '#lib/server/notify';

export const POST: RequestHandler = async (event) => {
	const { db, device } = await requireDevice(event);
	const res = await sendTest(envOf(), db, device.id);
	return json(res);
};
