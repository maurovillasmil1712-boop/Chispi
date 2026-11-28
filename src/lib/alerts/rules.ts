// Helpers for area rules shared by the Alerts screen and the rule editor.
import { CONNECTOR_BITS, type ConnectorType } from '#lib/data/types';
import { data, distanceM } from '#lib/stores/chargers.svelte';
import type { RuleInput } from '#lib/stores/me.svelte';

export const RADIUS_STEPS = [1, 2, 3, 5, 10, 20, 50];
export const RULE_KW_STEPS = [0, 22, 50, 100, 150];

export function maskOf(types: ConnectorType[]) {
	return types.reduce((m, c) => m | CONNECTOR_BITS[c], 0);
}

export function typesOf(mask: number): ConnectorType[] {
	return (Object.keys(CONNECTOR_BITS) as ConnectorType[]).filter((k) => mask & CONNECTOR_BITS[k]);
}

/** How many known chargers a rule covers today (needs the map data loaded). */
export function coverage(r: Pick<RuleInput, 'lat' | 'lng' | 'radiusKm' | 'minKw' | 'connectorMask'>): number | null {
	if (data.status !== 'ready') return null;
	const m = r.radiusKm * 1000;
	const dLat = r.radiusKm / 111;
	let n = 0;
	for (const c of data.all) {
		if (Math.abs(c.lat - r.lat) > dLat) continue;
		if (r.minKw && (c.maxKw ?? 0) < r.minKw) continue;
		if (r.connectorMask && !(c.mask & r.connectorMask)) continue;
		if (c.condition === 'broken') continue;
		if (distanceM(r.lat, r.lng, c.lat, c.lng) <= m) n++;
	}
	return n;
}
