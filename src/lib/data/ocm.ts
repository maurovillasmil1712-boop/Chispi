// Normalise Open Charge Map POIs (API compact output or the ocm-export GitHub files) into Chargers.
import type { Charger, Condition, Connector, ConnectorType, Usage } from './types.ts';

export interface OcmReference {
	Operators: { ID: number; Title: string }[];
	UsageTypes?: { ID: number; Title: string }[];
}

interface OcmConnection {
	ConnectionTypeID?: number | null;
	PowerKW?: number | null;
	Quantity?: number | null;
	StatusTypeID?: number | null;
}

export interface OcmPoi {
	ID: number;
	OperatorID?: number | null;
	UsageTypeID?: number | null;
	UsageCost?: string | null;
	StatusTypeID?: number | null;
	SubmissionStatusTypeID?: number | null;
	NumberOfPoints?: number | null;
	DateLastVerified?: string | null;
	DateLastStatusUpdate?: string | null;
	AddressInfo: {
		Title?: string | null;
		AddressLine1?: string | null;
		Town?: string | null;
		StateOrProvince?: string | null;
		Postcode?: string | null;
		Latitude: number;
		Longitude: number;
	};
	Connections?: OcmConnection[] | null;
}

const CONNECTION_MAP: Record<number, ConnectorType> = {
	33: 'CCS2',
	25: 'TYPE2',
	1036: 'TYPE2',
	2: 'CHADEMO',
	28: 'SCHUKO',
	27: 'TESLA',
	30: 'TESLA'
};

// OCM operator placeholders that carry no information.
const NO_OPERATOR = new Set([1, 45]); // "(Unknown Operator)", "(Business Owner at Location)"

function usageOf(id: number | null | undefined): Usage {
	switch (id) {
		case 1:
			return 'public';
		case 4:
			return 'membership';
		case 5:
			return 'payatlocation';
		case 6:
			return 'customers';
		case 2:
		case 3:
		case 7:
			return 'restricted';
		default:
			return 'unknown';
	}
}

function conditionOf(id: number | null | undefined): Condition | 'skip' {
	if (id === 150 || id === 200 || id === 210) return 'skip'; // planned or removed
	if (id === 30 || id === 100) return 'broken';
	if (id === 50 || id === 75 || id === 10 || id === 20) return 'operational';
	return 'unknown';
}

/** Turns "Iberdrola | BP Pulse (ES)" into "Iberdrola | BP Pulse". */
export function cleanOperator(title: string): string {
	return title.replace(/\s*\((ES|Es|es|Spain|DE|PT)\)\s*$/, '').trim();
}

function clean(s: string | null | undefined): string | null {
	if (!s) return null;
	const t = s.replace(/\s+/g, ' ').trim();
	return t.length ? t : null;
}

export function normaliseOcm(poi: OcmPoi, ref: OcmReference, opCache = new Map<number, string>()): Charger | null {
	if (poi.SubmissionStatusTypeID != null && poi.SubmissionStatusTypeID !== 200 && poi.SubmissionStatusTypeID !== 100) return null;
	const condition = conditionOf(poi.StatusTypeID);
	if (condition === 'skip') return null;
	const a = poi.AddressInfo;
	if (!a || !Number.isFinite(a.Latitude) || !Number.isFinite(a.Longitude)) return null;
	// Spain incl. Canary Islands, Ceuta and Melilla
	if (a.Latitude < 27 || a.Latitude > 44.5 || a.Longitude < -18.5 || a.Longitude > 4.6) return null;

	let operator: string | null = null;
	if (poi.OperatorID && !NO_OPERATOR.has(poi.OperatorID)) {
		operator = opCache.get(poi.OperatorID) ?? null;
		if (!operator) {
			const o = ref.Operators.find((x) => x.ID === poi.OperatorID);
			if (o) {
				operator = cleanOperator(o.Title);
				opCache.set(poi.OperatorID, operator);
			}
		}
	}

	const byKey = new Map<string, Connector>();
	for (const c of poi.Connections ?? []) {
		const type = CONNECTION_MAP[c.ConnectionTypeID ?? 0] ?? 'OTHER';
		const kw = c.PowerKW && c.PowerKW > 0 ? Math.round(c.PowerKW * 10) / 10 : null;
		const key = `${type}:${kw}`;
		const prev = byKey.get(key);
		const qty = Math.max(1, c.Quantity ?? 1);
		if (prev) prev.qty += qty;
		else byKey.set(key, { type, kw, qty });
	}
	const connectors = [...byKey.values()].sort((x, y) => (y.kw ?? 0) - (x.kw ?? 0));
	const kws = connectors.map((c) => c.kw ?? 0);
	const maxKw = kws.length && Math.max(...kws) > 0 ? Math.max(...kws) : null;

	const name = clean(a.Title) ?? clean(a.AddressLine1) ?? 'Punto de recarga';
	return {
		id: `ocm:${poi.ID}`,
		source: 'ocm',
		sourceIds: [`ocm:${poi.ID}`],
		lat: a.Latitude,
		lng: a.Longitude,
		name,
		operator,
		address: clean(a.AddressLine1),
		town: clean(a.Town),
		province: clean(a.StateOrProvince),
		postcode: clean(a.Postcode),
		connectors,
		maxKw,
		points: poi.NumberOfPoints && poi.NumberOfPoints > 0 ? poi.NumberOfPoints : null,
		cost: clean(poi.UsageCost),
		usage: usageOf(poi.UsageTypeID),
		condition,
		verifiedAt: poi.DateLastVerified ?? null,
		updatedAt: poi.DateLastStatusUpdate ?? null
	};
}
