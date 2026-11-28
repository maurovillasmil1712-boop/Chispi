import { error } from '@sveltejs/kit';

/** Parse a small JSON body or fail with 400. */
export async function readJson<T>(request: Request, maxBytes = 8192): Promise<T> {
	const text = await request.text();
	if (text.length > maxBytes) error(413, 'body too large');
	try {
		return JSON.parse(text || '{}') as T;
	} catch {
		error(400, 'invalid JSON');
	}
}

export const CHARGER_ID = /^(ocm|nap):[A-Za-z0-9._-]{1,64}$/;

export function checkChargerId(id: string) {
	if (!CHARGER_ID.test(id)) error(400, 'bad charger id');
	return id;
}
