import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireDevice, ownerOf } from '#lib/server/auth';
import { readJson } from '#lib/server/http';
import { validRule, type RuleInput } from '#lib/server/rules';

export const PUT: RequestHandler = async (event) => {
	const { db, device } = await requireDevice(event);
	const r = validRule(await readJson<Partial<RuleInput>>(event.request));
	await db
		.prepare('UPDATE rules SET label = ?1, lat = ?2, lng = ?3, radius_km = ?4, min_kw = ?5, connector_mask = ?6, enabled = ?7 WHERE id = ?8 AND owner = ?9')
		.bind(r.label ?? null, r.lat, r.lng, r.radiusKm, r.minKw, r.connectorMask, r.enabled ? 1 : 0, event.params.id, ownerOf(device))
		.run();
	return json({ ok: true });
};

export const DELETE: RequestHandler = async (event) => {
	const { db, device } = await requireDevice(event);
	await db.prepare('DELETE FROM rules WHERE id = ?1 AND owner = ?2').bind(event.params.id, ownerOf(device)).run();
	return json({ ok: true });
};
