import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireDevice } from '#lib/server/auth';
import { envOf, later } from '#lib/server/env';
import { readJson, checkChargerId } from '#lib/server/http';
import { chargerInfo } from '#lib/server/charger-info';
import { applyCheckin, toClient, RateLimited, type CheckinKind } from '#lib/server/live';
import { queueFreed, drainOutbox } from '#lib/server/notify';

const KINDS: CheckinKind[] = ['plugged', 'left', 'broken'];

/** A driver reports what's happening at a charger. "I just left" alerts the watchers. */
export const POST: RequestHandler = async (event) => {
	const { db, device } = await requireDevice(event);
	const env = envOf();
	const body = await readJson<{ chargerId?: string; kind?: CheckinKind }>(event.request);
	const id = checkChargerId(body.chargerId ?? '');
	if (!body.kind || !KINDS.includes(body.kind)) error(400, 'kind');
	const c = await chargerInfo(env, id, event.fetch);
	if (!c) error(404, 'charger not found');
	try {
		const res = await applyCheckin(db, c, body.kind, device.id);
		let notified = 0;
		if (res.freed) {
			notified = await queueFreed(env, db, c, { source: 'checkin', reportedAt: res.status.reported_at, reporter: device.id });
			if (notified) later(drainOutbox(env, db));
		}
		return json({ status: toClient(res.status), notified });
	} catch (e) {
		if (e instanceof RateLimited) error(429, 'slow down');
		throw e;
	}
};
