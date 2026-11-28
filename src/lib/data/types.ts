// Shared charger types. Used by the app, the Pages API, the cron Worker and the import scripts.

export type ConnectorType = 'CCS2' | 'TYPE2' | 'CHADEMO' | 'SCHUKO' | 'TESLA' | 'OTHER';

/** Physical condition reported by the static source. This is NOT live availability. */
export type Condition = 'operational' | 'broken' | 'unknown';

/**
 * Live availability. Today it comes from driver check-ins, which expire on their own;
 * a licensed operator feed can be added later (see src/lib/server/live.ts). 'nodata' is the honest default.
 */
export type Live = 'free' | 'busy' | 'broken' | 'nodata';

export type Usage = 'public' | 'membership' | 'payatlocation' | 'customers' | 'restricted' | 'unknown';

export interface Connector {
	type: ConnectorType;
	kw: number | null;
	qty: number;
}

export interface Charger {
	id: string; // "ocm:12345" or "nap:ABC"
	source: 'ocm' | 'nap';
	sourceIds: string[]; // every record merged into this one
	lat: number;
	lng: number;
	name: string;
	operator: string | null;
	address: string | null;
	town: string | null;
	province: string | null;
	postcode: string | null;
	connectors: Connector[];
	maxKw: number | null;
	points: number | null;
	cost: string | null;
	usage: Usage;
	condition: Condition;
	verifiedAt: string | null; // ISO date the source last verified it
	updatedAt: string | null; // ISO date the source last changed it
}

/** Bit flags for connectors, so the map snapshot stays small. */
export const CONNECTOR_BITS: Record<ConnectorType, number> = {
	CCS2: 1,
	TYPE2: 2,
	CHADEMO: 4,
	SCHUKO: 8,
	TESLA: 16,
	OTHER: 32
};

export const CONDITION_CODES: Condition[] = ['operational', 'broken', 'unknown'];
export const USAGE_CODES: Usage[] = ['public', 'membership', 'payatlocation', 'customers', 'restricted', 'unknown'];

/**
 * Compact row used by the map. Index meaning:
 * 0 id, 1 lat, 2 lng, 3 maxKw (0 = unknown), 4 connector bitmask,
 * 5 condition code, 6 operator index (-1 = none), 7 points (0 = unknown), 8 usage code, 9 name
 */
export type SnapshotRow = [string, number, number, number, number, number, number, number, number, string];

export interface Snapshot {
	version: 1;
	generatedAt: string;
	sources: { id: string; name: string; licence: string; url: string; count: number; exportedAt?: string }[];
	operators: string[];
	rows: SnapshotRow[];
}

export function connectorMask(connectors: Connector[]): number {
	return connectors.reduce((m, c) => m | CONNECTOR_BITS[c.type], 0);
}

export function toSnapshot(chargers: Charger[], sources: Snapshot['sources']): Snapshot {
	const operators: string[] = [];
	const opIndex = new Map<string, number>();
	const rows: SnapshotRow[] = chargers.map((c) => {
		let oi = -1;
		if (c.operator) {
			oi = opIndex.get(c.operator) ?? -1;
			if (oi === -1) {
				oi = operators.push(c.operator) - 1;
				opIndex.set(c.operator, oi);
			}
		}
		return [
			c.id,
			Math.round(c.lat * 1e5) / 1e5,
			Math.round(c.lng * 1e5) / 1e5,
			c.maxKw ?? 0,
			connectorMask(c.connectors),
			CONDITION_CODES.indexOf(c.condition),
			oi,
			c.points ?? 0,
			USAGE_CODES.indexOf(c.usage),
			c.name
		];
	});
	return { version: 1, generatedAt: new Date().toISOString(), sources, operators, rows };
}
