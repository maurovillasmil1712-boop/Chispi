// Merge chargers from several sources and drop duplicates.
// Two records are the same site when they sit within ~30 m and share an operator
// (or one of them has no operator).
import type { Charger } from './types.ts';

const R = 6371000;
export function distanceM(aLat: number, aLng: number, bLat: number, bLng: number): number {
	const toRad = Math.PI / 180;
	const dLat = (bLat - aLat) * toRad;
	const dLng = (bLng - aLng) * toRad;
	const s = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * toRad) * Math.cos(bLat * toRad) * Math.sin(dLng / 2) ** 2;
	return 2 * R * Math.asin(Math.sqrt(s));
}

function opKey(op: string | null): string | null {
	if (!op) return null;
	return op
		.toLowerCase()
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/[^a-z0-9]/g, '')
		.slice(0, 8);
}

function sameOperator(a: Charger, b: Charger): boolean {
	const ka = opKey(a.operator);
	const kb = opKey(b.operator);
	return !ka || !kb || ka === kb || ka.startsWith(kb) || kb.startsWith(ka);
}

/** Prefer the record with richer, fresher data; fold the other into it. */
function fold(keep: Charger, drop: Charger): Charger {
	const fresher = (keep.verifiedAt ?? '') >= (drop.verifiedAt ?? '') ? keep : drop;
	const connectors = keep.connectors.length >= drop.connectors.length ? keep.connectors : drop.connectors;
	return {
		...keep,
		sourceIds: [...new Set([...keep.sourceIds, ...drop.sourceIds])],
		operator: keep.operator ?? drop.operator,
		address: keep.address ?? drop.address,
		town: keep.town ?? drop.town,
		province: keep.province ?? drop.province,
		postcode: keep.postcode ?? drop.postcode,
		cost: keep.cost ?? drop.cost,
		connectors,
		maxKw: Math.max(keep.maxKw ?? 0, drop.maxKw ?? 0) || null,
		points: Math.max(keep.points ?? 0, drop.points ?? 0) || null,
		condition: fresher.condition,
		verifiedAt: fresher.verifiedAt,
		updatedAt: fresher.updatedAt
	};
}

/**
 * Grid-bucketed dedupe: O(n). Cells are ~0.0005 deg (~45 m lat), we check the 3x3 neighbourhood.
 * Order of `lists` sets priority: earlier sources win ties.
 */
export function mergeChargers(lists: Charger[][], radiusM = 30): Charger[] {
	const cell = 0.0005;
	const grid = new Map<string, Charger[]>();
	const out: Charger[] = [];
	const pos = new Map<Charger, number>();
	const key = (lat: number, lng: number) => `${Math.floor(lat / cell)}:${Math.floor(lng / cell)}`;

	for (const list of lists) {
		for (const c of list) {
			const cy = Math.floor(c.lat / cell);
			const cx = Math.floor(c.lng / cell);
			let match: { bucket: Charger[]; i: number } | null = null;
			search: for (let dy = -1; dy <= 1; dy++) {
				for (let dx = -1; dx <= 1; dx++) {
					const bucket = grid.get(`${cy + dy}:${cx + dx}`);
					if (!bucket) continue;
					for (let i = 0; i < bucket.length; i++) {
						const o = bucket[i];
						if (distanceM(c.lat, c.lng, o.lat, o.lng) <= radiusM && sameOperator(c, o)) {
							match = { bucket, i };
							break search;
						}
					}
				}
			}
			if (match) {
				const merged = fold(match.bucket[match.i], c);
				const idx = pos.get(match.bucket[match.i])!;
				pos.delete(match.bucket[match.i]);
				match.bucket[match.i] = merged;
				out[idx] = merged;
				pos.set(merged, idx);
			} else {
				const k = key(c.lat, c.lng);
				const bucket = grid.get(k) ?? [];
				bucket.push(c);
				grid.set(k, bucket);
				pos.set(c, out.push(c) - 1);
			}
		}
	}
	return out;
}
