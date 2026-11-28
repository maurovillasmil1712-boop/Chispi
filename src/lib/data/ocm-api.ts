// Fetch every Spanish POI from the Open Charge Map API (needs a free key).
// https://openchargemap.org/site/develop/api
import type { OcmPoi, OcmReference } from './ocm.ts';

const BASE = 'https://api.openchargemap.io/v3';

export async function fetchOcmReference(key: string): Promise<OcmReference> {
	const res = await fetch(`${BASE}/referencedata/?key=${encodeURIComponent(key)}`, { headers: { 'User-Agent': 'Chispi/0.1 (chispiapp.com)' } });
	if (!res.ok) throw new Error(`OCM referencedata HTTP ${res.status}`);
	return (await res.json()) as OcmReference;
}

export async function fetchOcmSpain(key: string, pageSize = 5000, log = console.log): Promise<OcmPoi[]> {
	const all: OcmPoi[] = [];
	let greaterThan = 0;
	for (let page = 0; page < 20; page++) {
		const url = `${BASE}/poi/?key=${encodeURIComponent(key)}&countrycode=ES&maxresults=${pageSize}&compact=true&verbose=false&sortby=id_asc&greaterthanid=${greaterThan}`;
		const res = await fetch(url, { headers: { 'User-Agent': 'Chispi/0.1 (chispiapp.com)' } });
		if (!res.ok) throw new Error(`OCM poi HTTP ${res.status}`);
		const batch = (await res.json()) as OcmPoi[];
		all.push(...batch);
		log(`OCM page ${page + 1}: ${batch.length} POIs`);
		if (batch.length < pageSize) break;
		greaterThan = batch[batch.length - 1].ID;
	}
	return all;
}
