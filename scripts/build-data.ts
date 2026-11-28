// Builds Chispi's charger dataset.
//
//   npm run data:build                        # OCM GitHub export (no key), see README
//   OCM_API_KEY=xxx npm run data:build -- --api   # live OCM API (free key)
//   npm run data:build -- --nap               # also merge the DGT NAP feed (experimental)
//
// Writes:
//   static/data/chargers.json        compact snapshot the map loads (a static file: no Worker CPU)
//   static/data/details/<n>.json     full records, sharded by id (fallback for the detail sheet)
//   .data/seed.sql                   rows for D1 (npm run db:seed)
import { readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { execSync } from 'node:child_process';
import { normaliseOcm, type OcmPoi, type OcmReference } from '../src/lib/data/ocm.ts';
import { fetchOcmReference, fetchOcmSpain } from '../src/lib/data/ocm-api.ts';
import { parseNap, NAP_URL } from '../src/lib/data/nap.ts';
import { mergeChargers } from '../src/lib/data/merge.ts';
import { toSnapshot, type Charger, type Snapshot } from '../src/lib/data/types.ts';
import { chargerToSqlValues, SHARDS, shardOf } from '../src/lib/data/sql.ts';

const args = new Set(process.argv.slice(2));
const useApi = args.has('--api');
const useNap = args.has('--nap');

let ref: OcmReference;
let pois: OcmPoi[] = [];
let exportedAt: string | undefined;

if (useApi) {
	const key = process.env.OCM_API_KEY;
	if (!key) throw new Error('Set OCM_API_KEY (free key from openchargemap.org) or drop --api to use the GitHub export.');
	ref = await fetchOcmReference(key);
	pois = await fetchOcmSpain(key);
	exportedAt = new Date().toISOString();
} else {
	const dir = process.env.OCM_EXPORT_DIR ?? '../openchargemap/ocm-export';
	const dataDir = join(dir, 'data');
	ref = JSON.parse(readFileSync(join(dataDir, 'referencedata.json'), 'utf8')) as OcmReference;
	try {
		exportedAt = new Date(execSync('git log -1 --format=%cI', { cwd: dir }).toString().trim()).toISOString();
	} catch {
		exportedAt = statSync(join(dataDir, 'referencedata.json')).mtime.toISOString();
	}
	const esDir = join(dataDir, 'ES');
	for (const f of readdirSync(esDir)) if (f.endsWith('.json')) pois.push(JSON.parse(readFileSync(join(esDir, f), 'utf8')) as OcmPoi);
}

const opCache = new Map<number, string>();
const ocm: Charger[] = [];
let skipped = 0;
for (const poi of pois) {
	const c = normaliseOcm(poi, ref, opCache);
	if (c) ocm.push(c);
	else skipped++;
}
ocm.sort((a, b) => Number(a.id.slice(4)) - Number(b.id.slice(4)));

const lists: Charger[][] = [ocm];
const sources: Snapshot['sources'] = [];
let nap: Charger[] = [];
if (useNap) {
	const res = await fetch(NAP_URL);
	if (!res.ok) throw new Error(`NAP HTTP ${res.status}`);
	nap = parseNap(await res.text());
	console.log(`NAP sites parsed: ${nap.length}`);
	lists.push(nap);
}

const merged = mergeChargers(lists);
console.log(`OCM POIs: ${pois.length}, kept ${ocm.length}, skipped ${skipped} (planned/removed/outside ES)${useNap ? `, NAP ${nap.length}` : ''}, after merge ${merged.length}`);

sources.push({ id: 'ocm', name: 'Open Charge Map', licence: 'CC BY 4.0', url: 'https://openchargemap.org', count: merged.filter((c) => c.sourceIds.some((s) => s.startsWith('ocm:'))).length, exportedAt });
if (useNap) sources.push({ id: 'nap', name: 'DGT NAP (MITERD)', licence: 'CC BY 4.0', url: 'https://nap.dgt.es', count: merged.filter((c) => c.sourceIds.some((s) => s.startsWith('nap:'))).length, exportedAt: new Date().toISOString() });
mkdirSync('static/data', { recursive: true });
writeFileSync('static/data/chargers.json', JSON.stringify(toSnapshot(merged, sources)));

rmSync('static/data/details', { recursive: true, force: true });
mkdirSync('static/data/details', { recursive: true });
const shards: Record<string, Charger>[] = Array.from({ length: SHARDS }, () => ({}));
for (const c of merged) shards[shardOf(c.id)][c.id] = c;
shards.forEach((s, i) => writeFileSync(`static/data/details/${i}.json`, JSON.stringify(s)));

mkdirSync('.data', { recursive: true });
const lines: string[] = ['DELETE FROM chargers;'];
for (let i = 0; i < merged.length; i += 50) {
	const chunk = merged.slice(i, i + 50).map(chargerToSqlValues).join(',\n');
	lines.push(
		`INSERT INTO chargers (id, source, source_ids, lat, lng, name, operator, address, town, province, postcode, connectors, connector_mask, max_kw, points, cost, usage, condition, verified_at, updated_at) VALUES\n${chunk};`
	);
}
lines.push(`INSERT OR REPLACE INTO meta (key, value) VALUES ('sources', '${JSON.stringify(sources).replace(/'/g, "''")}');`);
writeFileSync('.data/seed.sql', lines.join('\n') + '\n');

const size = (p: string) => (statSync(p).size / 1024 / 1024).toFixed(2) + ' MB';
console.log(`static/data/chargers.json ${size('static/data/chargers.json')}`);
console.log(`.data/seed.sql ${size('.data/seed.sql')}`);
