import { getCharger } from './chargers';
import { connectorMask } from '#lib/data/types';
import type { Env } from './env';
import type { ChargerInfo } from './notify';

export async function chargerInfo(env: Env, id: string, fetcher: typeof fetch): Promise<ChargerInfo | null> {
	const c = await getCharger(env, id, fetcher);
	if (!c) return null;
	return { id: c.id, name: c.name, lat: c.lat, lng: c.lng, maxKw: c.maxKw, mask: connectorMask(c.connectors) };
}
