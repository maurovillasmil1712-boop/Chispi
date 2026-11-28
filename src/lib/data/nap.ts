// Importer for the DGT National Access Point dataset "Puntos de recarga eléctrica para vehículos"
// (DATEX II v3, EnergyInfrastructureTablePublication, CC BY, refreshed every 24 h):
//   https://nap.dgt.es/datex2/v3/miterd/EnergyInfrastructureTablePublication/electrolineras.xml
//
// EXPERIMENTAL: written against the DATEX II v3 "egi" schema. It has not been run against the live
// file yet (the build machine could not reach nap.dgt.es). Run `npm run data:build -- --nap` once and
// check the counts it prints before enabling it in the scheduled job.
import { XMLParser } from 'fast-xml-parser';
import type { Charger, Connector, ConnectorType } from './types.ts';

export const NAP_URL = 'https://nap.dgt.es/datex2/v3/miterd/EnergyInfrastructureTablePublication/electrolineras.xml';

type Node = Record<string, unknown>;

const CONNECTOR_MAP: Record<string, ConnectorType> = {
	iec62196t2combo: 'CCS2',
	iec62196t2: 'TYPE2',
	iec62196t2cable: 'TYPE2',
	chademo: 'CHADEMO',
	domesticf: 'SCHUKO',
	domesticef: 'SCHUKO',
	tesla: 'TESLA',
	teslaconnector: 'TESLA'
};

function arr<T>(x: T | T[] | undefined): T[] {
	return x == null ? [] : Array.isArray(x) ? x : [x];
}

/** Depth-first search for every node with a given (namespace-free) key. */
function findAll(node: unknown, key: string, out: unknown[] = [], depth = 0): unknown[] {
	if (!node || typeof node !== 'object' || depth > 14) return out;
	for (const [k, v] of Object.entries(node as Node)) {
		if (k === key) out.push(...arr(v));
		if (v && typeof v === 'object') findAll(v, key, out, depth + 1);
	}
	return out;
}
function first(node: unknown, key: string): unknown {
	return findAll(node, key)[0];
}
function text(node: unknown): string | null {
	if (node == null) return null;
	if (typeof node === 'string' || typeof node === 'number') return String(node).trim() || null;
	const v = first(node, 'value');
	if (v != null) return text(typeof v === 'object' ? ((v as Node)['#text'] ?? null) : v);
	const t = (node as Node)['#text'];
	return t != null ? String(t).trim() : null;
}

export function parseNap(xml: string): Charger[] {
	const parser = new XMLParser({ ignoreAttributes: false, removeNSPrefix: true, attributeNamePrefix: '@', parseTagValue: true });
	const doc = parser.parse(xml);
	const sites = findAll(doc, 'energyInfrastructureSite') as Node[];
	const out: Charger[] = [];
	for (const site of sites) {
		const lat = Number(first(site, 'latitude'));
		const lng = Number(first(site, 'longitude'));
		if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
		const id = String(site['@id'] ?? `${lat},${lng}`);
		const operatorNode = first(site, 'operator');
		const connectors = new Map<string, Connector>();
		for (const c of findAll(site, 'connector') as Node[]) {
			const raw = String(first(c, 'connectorType') ?? '').toLowerCase();
			const type = CONNECTOR_MAP[raw] ?? 'OTHER';
			let kw = Number(first(c, 'maxPowerAtSocket') ?? first(c, 'maxPower') ?? NaN);
			if (Number.isFinite(kw) && kw > 1000) kw = kw / 1000; // DATEX gives watts
			const kwv = Number.isFinite(kw) && kw > 0 ? Math.round(kw * 10) / 10 : null;
			const key = `${type}:${kwv}`;
			const prev = connectors.get(key);
			if (prev) prev.qty++;
			else connectors.set(key, { type, kw: kwv, qty: 1 });
		}
		const list = [...connectors.values()].sort((a, b) => (b.kw ?? 0) - (a.kw ?? 0));
		const maxKw = list.length ? Math.max(...list.map((c) => c.kw ?? 0)) || null : null;
		const points = findAll(site, 'refillPoint').length || null;
		out.push({
			id: `nap:${id}`,
			source: 'nap',
			sourceIds: [`nap:${id}`],
			lat,
			lng,
			name: text(first(site, 'name')) ?? 'Punto de recarga',
			operator: operatorNode ? text(first(operatorNode, 'name') ?? operatorNode) : null,
			address: text(first(site, 'addressLine')) ?? text(first(site, 'address')),
			town: text(first(site, 'city')) ?? text(first(site, 'municipality')),
			province: text(first(site, 'province')),
			postcode: text(first(site, 'postcode')),
			connectors: list,
			maxKw,
			points,
			cost: null,
			usage: 'unknown',
			condition: 'unknown',
			verifiedAt: null,
			updatedAt: text(first(site, 'lastUpdated'))
		});
	}
	return out;
}
