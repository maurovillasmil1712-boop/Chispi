// Helpers shared by the seed script and the cron Worker to write chargers into D1.
import { connectorMask, type Charger } from './types.ts';

export const SHARDS = 64;

/** Deterministic shard for the dev detail files. */
export function shardOf(id: string): number {
	let h = 0;
	for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
	return h % SHARDS;
}

function q(v: string | null): string {
	return v == null ? 'NULL' : `'${v.replace(/'/g, "''")}'`;
}
function n(v: number | null): string {
	return v == null || !Number.isFinite(v) ? 'NULL' : String(v);
}

export function chargerToSqlValues(c: Charger): string {
	return `(${[
		q(c.id),
		q(c.source),
		q(JSON.stringify(c.sourceIds)),
		n(c.lat),
		n(c.lng),
		q(c.name),
		q(c.operator),
		q(c.address),
		q(c.town),
		q(c.province),
		q(c.postcode),
		q(JSON.stringify(c.connectors)),
		n(connectorMask(c.connectors)),
		n(c.maxKw),
		n(c.points),
		q(c.cost),
		q(c.usage),
		q(c.condition),
		q(c.verifiedAt),
		q(c.updatedAt)
	].join(', ')})`;
}

/** Parameter list in the same column order, for prepared statements in the Worker. */
export function chargerToParams(c: Charger): (string | number | null)[] {
	return [
		c.id,
		c.source,
		JSON.stringify(c.sourceIds),
		c.lat,
		c.lng,
		c.name,
		c.operator,
		c.address,
		c.town,
		c.province,
		c.postcode,
		JSON.stringify(c.connectors),
		connectorMask(c.connectors),
		c.maxKw,
		c.points,
		c.cost,
		c.usage,
		c.condition,
		c.verifiedAt,
		c.updatedAt
	];
}

export const UPSERT_SQL = `INSERT INTO chargers (id, source, source_ids, lat, lng, name, operator, address, town, province, postcode, connectors, connector_mask, max_kw, points, cost, usage, condition, verified_at, updated_at)
VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20)
ON CONFLICT(id) DO UPDATE SET source=excluded.source, source_ids=excluded.source_ids, lat=excluded.lat, lng=excluded.lng, name=excluded.name,
operator=excluded.operator, address=excluded.address, town=excluded.town, province=excluded.province, postcode=excluded.postcode,
connectors=excluded.connectors, connector_mask=excluded.connector_mask, max_kw=excluded.max_kw, points=excluded.points, cost=excluded.cost,
usage=excluded.usage, condition=excluded.condition, verified_at=excluded.verified_at, updated_at=excluded.updated_at, seen_at=CURRENT_TIMESTAMP`;

export interface ChargerRow {
	id: string;
	source: 'ocm' | 'nap';
	source_ids: string;
	lat: number;
	lng: number;
	name: string;
	operator: string | null;
	address: string | null;
	town: string | null;
	province: string | null;
	postcode: string | null;
	connectors: string;
	max_kw: number | null;
	points: number | null;
	cost: string | null;
	usage: Charger['usage'];
	condition: Charger['condition'];
	verified_at: string | null;
	updated_at: string | null;
}

export function rowToCharger(r: ChargerRow): Charger {
	return {
		id: r.id,
		source: r.source,
		sourceIds: JSON.parse(r.source_ids),
		lat: r.lat,
		lng: r.lng,
		name: r.name,
		operator: r.operator,
		address: r.address,
		town: r.town,
		province: r.province,
		postcode: r.postcode,
		connectors: JSON.parse(r.connectors),
		maxKw: r.max_kw,
		points: r.points,
		cost: r.cost,
		usage: r.usage,
		condition: r.condition,
		verifiedAt: r.verified_at,
		updatedAt: r.updated_at
	};
}
