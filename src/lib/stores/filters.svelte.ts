import type { ConnectorType } from '#lib/data/types';
import { load, save } from './persist';

interface Filters {
	connectors: ConnectorType[]; // empty = any
	minKw: number; // 0 = any
	publicOnly: boolean;
	operators: string[]; // empty = all
	freeOnly: boolean; // only chargers a driver recently reported free
}

const KEY = 'chispi:filters';
const defaults: Filters = { connectors: [], minKw: 0, publicOnly: false, operators: [], freeOnly: false };

export const filters = $state<Filters>({ ...defaults, connectors: [], operators: [] });

export const KW_STEPS = [0, 7, 22, 50, 100, 150];

export function activeFilterCount() {
	return (filters.connectors.length ? 1 : 0) + (filters.minKw ? 1 : 0) + (filters.publicOnly ? 1 : 0) + (filters.operators.length ? 1 : 0) + (filters.freeOnly ? 1 : 0);
}

export function clearFilters() {
	filters.connectors = [];
	filters.minKw = 0;
	filters.publicOnly = false;
	filters.operators = [];
	filters.freeOnly = false;
}

let started = false;
export function initFilters() {
	if (started || typeof window === 'undefined') return;
	started = true;
	Object.assign(filters, load(KEY, defaults));
	$effect.root(() => {
		$effect(() => save(KEY, $state.snapshot(filters)));
	});
}
