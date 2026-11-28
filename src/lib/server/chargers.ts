// Server-side charger lookup for the detail sheet.
// D1 is the source of truth in production; a single-row read costs well under a millisecond of CPU.
// Locally (or before D1 is seeded) it falls back to the static detail shards in /data/details.
import type { D1Database, Fetcher } from '@cloudflare/workers-types';
import { rowToCharger, shardOf, type ChargerRow } from '#lib/data/sql';
import type { Charger } from '#lib/data/types';

interface Env {
	DB?: D1Database;
	ASSETS?: Fetcher;
}

export async function getCharger(env: Env | undefined, id: string, fetcher: typeof fetch): Promise<Charger | null> {
	if (env?.DB) {
		try {
			const row = await env.DB.prepare('SELECT * FROM chargers WHERE id = ?1').bind(id).first<ChargerRow>();
			if (row) return rowToCharger(row);
		} catch {
			/* table missing locally: fall through */
		}
	}
	// In the Worker, read the static file through the assets binding (a fetch to our own
	// hostname would leave and come back). In `vite dev` there is no binding, so use fetch.
	const path = `/data/details/${shardOf(id)}.json`;
	const res = env?.ASSETS ? ((await env.ASSETS.fetch(`https://assets.local${path}`)) as unknown as Response) : await fetcher(path);
	if (!res.ok) return null;
	const shard = (await res.json()) as Record<string, Charger>;
	return shard[id] ?? null;
}
