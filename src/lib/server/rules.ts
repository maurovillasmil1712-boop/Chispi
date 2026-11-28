// Area rules: "tell me when any charger within X km, with at least Y kW and my connector, frees up".
import { error } from '@sveltejs/kit';

export interface RuleInput {
	label?: string;
	lat: number;
	lng: number;
	radiusKm: number;
	minKw?: number;
	connectorMask?: number;
	enabled?: boolean;
}

export function validRule(r: Partial<RuleInput>): RuleInput {
	const lat = Number(r.lat);
	const lng = Number(r.lng);
	// Spain incl. Canaries, Balearics, Ceuta and Melilla, with margin.
	if (!(lat > 26 && lat < 45 && lng > -19.5 && lng < 5.5)) error(400, 'location outside Spain');
	const radiusKm = Number(r.radiusKm);
	if (!(radiusKm >= 0.5 && radiusKm <= 50)) error(400, 'radius');
	const minKw = Math.max(0, Math.min(400, Number(r.minKw ?? 0) || 0));
	const connectorMask = Math.max(0, Math.min(63, Math.round(Number(r.connectorMask ?? 0) || 0)));
	const label = typeof r.label === 'string' ? r.label.slice(0, 60) : undefined;
	return { label, lat, lng, radiusKm, minKw, connectorMask, enabled: r.enabled !== false };
}
