import { CONDITION_CODES, CONNECTOR_BITS, USAGE_CODES, type Charger, type Condition, type Live, type Snapshot, type Usage } from '#lib/data/types';
import { filters } from './filters.svelte';

/** Light charger record used by the map and list. Full details load on demand. */
export interface MapCharger {
	id: string;
	lat: number;
	lng: number;
	maxKw: number | null;
	mask: number;
	condition: Condition;
	live: Live;
	liveAt: string | null;
	liveSource: string | null;
	operator: string | null;
	points: number | null;
	usage: Usage;
	name: string;
}

export const data = $state<{
	status: 'idle' | 'loading' | 'ready' | 'error';
	all: MapCharger[];
	operators: { name: string; count: number }[];
	sources: Snapshot['sources'];
	generatedAt: string | null;
}>({ status: 'idle', all: [], operators: [], sources: [], generatedAt: null });

export async function loadChargers(fetcher: typeof fetch = fetch) {
	if (data.status === 'loading' || data.status === 'ready') return;
	data.status = 'loading';
	try {
		// A static file served straight from Cloudflare's edge: no Worker runs for it.
		const res = await fetcher('/data/chargers.json');
		if (!res.ok) throw new Error(`HTTP ${res.status}`);
		const snap = (await res.json()) as Snapshot;
		const counts = new Map<string, number>();
		const all: MapCharger[] = snap.rows.map((r) => {
			const operator = r[6] >= 0 ? snap.operators[r[6]] : null;
			if (operator) counts.set(operator, (counts.get(operator) ?? 0) + 1);
			return {
				id: r[0],
				lat: r[1],
				lng: r[2],
				maxKw: r[3] || null,
				mask: r[4],
				condition: CONDITION_CODES[r[5]] ?? 'unknown',
				live: 'nodata',
				liveAt: null,
				liveSource: null,
				operator,
				points: r[7] || null,
				usage: USAGE_CODES[r[8]] ?? 'unknown',
				name: r[9]
			};
		});
		data.operators = [...counts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
		data.sources = snap.sources;
		data.generatedAt = snap.generatedAt;
		data.all = all;
		data.status = 'ready';
	} catch (e) {
		console.error('[chispi] chargers failed to load', e);
		data.status = 'error';
	}
}

export function retryChargers() {
	data.status = 'idle';
	return loadChargers();
}

export function matchesFilters(c: MapCharger): boolean {
	if (filters.connectors.length) {
		const want = filters.connectors.reduce((m, t) => m | CONNECTOR_BITS[t], 0);
		if ((c.mask & want) === 0) return false;
	}
	if (filters.minKw && (c.maxKw ?? 0) < filters.minKw) return false;
	if (filters.publicOnly && (c.usage === 'customers' || c.usage === 'restricted')) return false;
	if (filters.operators.length && (!c.operator || !filters.operators.includes(c.operator))) return false;
	if (filters.freeOnly && c.live !== 'free') return false;
	return true;
}

const cache = new Map<string, Charger>();
export async function loadDetail(id: string, fetcher: typeof fetch = fetch): Promise<Charger | null> {
	if (cache.has(id)) return cache.get(id)!;
	const res = await fetcher(`/api/chargers/${encodeURIComponent(id)}`);
	if (!res.ok) return null;
	const c = (await res.json()) as Charger;
	cache.set(id, c);
	return c;
}

export function findMapCharger(id: string) {
	return data.all.find((c) => c.id === id) ?? null;
}

export function distanceM(aLat: number, aLng: number, bLat: number, bLng: number) {
	const toRad = Math.PI / 180;
	const dLat = (bLat - aLat) * toRad;
	const dLng = (bLng - aLng) * toRad;
	const s = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * toRad) * Math.cos(bLat * toRad) * Math.sin(dLng / 2) ** 2;
	return 2 * 6371000 * Math.asin(Math.sqrt(s));
}
