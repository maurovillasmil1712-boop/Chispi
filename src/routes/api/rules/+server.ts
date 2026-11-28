import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireDevice, ownerOf, randomId } from '#lib/server/auth';
import { nowIso } from '#lib/server/env';
import { readJson } from '#lib/server/http';
import { validRule, type RuleInput } from '#lib/server/rules';

export const POST: RequestHandler = async (event) => {
	const { db, device } = await requireDevice(event);
	const r = validRule(await readJson<Partial<RuleInput>>(event.request));
	const owner = ownerOf(device);
	const n = await db.prepare('SELECT COUNT(*) AS n FROM rules WHERE owner = ?1').bind(owner).first<{ n: number }>();
	if ((n?.n ?? 0) >= 10) error(409, 'too many rules');
	const id = randomId(12);
	await db
		.prepare('INSERT INTO rules (id, owner, label, lat, lng, radius_km, min_kw, connector_mask, enabled, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)')
		.bind(id, owner, r.label ?? null, r.lat, r.lng, r.radiusKm, r.minKw, r.connectorMask, r.enabled ? 1 : 0, nowIso())
		.run();
	return json({ id }, { status: 201 });
};
