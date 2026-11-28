// Server-side charger lookup for the detail sheet.
// D1 is the source of truth in production; a single-row read costs well under a millisecond of CPU.
// Locally (or before D1 is seeded) it falls back to the static detail shards in /data/details.
import type { D1Database } from '@cloudflare/workers-types';
import { rowToCharger, shardOf, type ChargerRow } from '#lib/data/sql';
import type { Charger } from '#lib/data/types';

interface Env {
	DB?: D1Database;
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
	const res = await fetcher(`/data/details/${shardOf(id)}.json`);
	if (!res.ok) return null;
	const shard = (await res.json()) as Record<string, Charger>;
	return shard[id] ?? null;
}
