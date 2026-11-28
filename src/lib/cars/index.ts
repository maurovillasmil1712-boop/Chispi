import data from './cars.json';
import type { ConnectorType } from '#lib/data/types';

export type BodyId =
	| 'glc'
	| 'model3'
	| 'born'
	| 'id3'
	| 'modely'
	| 'id4'
	| 'ioniq5'
	| 'ev6'
	| 'i4'
	| 'ix'
	| 'r5'
	| 'mg4'
	| 'dolphin'
	| 'seal'
	| 'polestar2'
	| 'taycan'
	| 'eqa'
	| 'eqb'
	| 'eqe'
	| 'eqs'
	| 'generic';

export interface CarVariant {
	id: string;
	name: string;
	kind: 'bev' | 'phev';
	usableKwh: number;
	grossKwh?: number;
	wltpKm: number | null;
	wltpNote?: string;
	dcKw: number;
	acKw: number;
	acKwOptional?: number;
	connectors: ConnectorType[];
	source: string;
	notes?: string;
}

export interface CarModel {
	id: string;
	name: string;
	/** Localised display name, for entries that aren't a real model name (e.g. "Other EV"). */
	label?: { es: string; en: string };
	body: BodyId;
	hero?: boolean;
	personality: { es: string; en: string };
	colors: string[];
	defaultColor: string;
	askVariant?: boolean;
	variants: CarVariant[];
}

export const cars = data.models as CarModel[];
export const carsCheckedAt = data.checkedAt;

export function getModel(id: string | null | undefined): CarModel {
	return cars.find((c) => c.id === id) ?? cars[0];
}

export function modelName(m: CarModel, locale: 'es' | 'en'): string {
	return m.label?.[locale] ?? m.name;
}

/** The EQ family (and the electric GLC) get the glowing light-dot grille. */
export function eqFace(m: CarModel, v?: CarVariant): boolean {
	return m.id.startsWith('eq') || (m.id === 'glc' && !!v?.id.includes('-eq'));
}

export function getVariant(model: CarModel, id: string | null | undefined): CarVariant {
	return model.variants.find((v) => v.id === id) ?? model.variants[0];
}

/**
 * Rough minutes from `from`% to `to`% at a charger of `chargerKw`.
 * Uses the car's AC or DC limit, a simple taper above 50% on DC, and 90% charging efficiency on AC.
 * It's an estimate and the UI says so.
 */
export function minutesToCharge(v: CarVariant, chargerKw: number, from: number, to = 80): number {
	if (from >= to) return 0;
	const isDc = chargerKw > 22;
	if (isDc && !v.dcKw) return Infinity;
	const acLimit = v.acKwOptional && chargerKw >= 22 ? v.acKwOptional : v.acKw;
	let minutes = 0;
	for (let p = from; p < to; p++) {
		let kw: number;
		if (isDc) {
			// The car's own curve: full power to ~50%, tapering to ~45% of peak by 80%, averaging ~92% of the peak.
			const car = v.dcKw * (p > 50 ? 1 - ((p - 50) / 30) * 0.55 : 1) * 0.92;
			kw = Math.min(chargerKw * 0.95, car);
		} else {
			kw = Math.min(chargerKw, acLimit) * 0.9; // ~90% AC charging efficiency
		}
		minutes += (v.usableKwh / 100 / kw) * 60;
	}
	return Math.round(minutes);
}

export function rangeKm(v: CarVariant, pct: number): number | null {
	if (!v.wltpKm) return null;
	// WLTP is optimistic; we show ~85% of it as a realistic mixed-use figure.
	return Math.round(v.wltpKm * 0.85 * (pct / 100));
}
