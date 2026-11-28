// Server-side settings for this device: watches, area rules, quiet hours, the optional account.
// Everything still works offline from local storage; this layer syncs when the API is reachable.
import { api, ApiError, deviceId } from '#lib/client/api';
import { favourites, favouriteHooks } from './favourites.svelte';
import { settings } from './settings.svelte';

export interface Rule {
	id: string;
	label: string | null;
	lat: number;
	lng: number;
	radiusKm: number;
	minKw: number;
	connectorMask: number;
	enabled: boolean;
}
export type RuleInput = Omit<Rule, 'id'>;

interface MeResponse {
	device: { id: string; locale: string; tz: string; quietStart: number | null; quietEnd: number | null; maxPerHour: number; pausedUntil: string | null };
	account: { email: string } | null;
	favourites: string[];
	watches: string[];
	rules: { id: string; label: string | null; lat: number; lng: number; radius_km: number; min_kw: number; connector_mask: number; enabled: number }[];
	push: { configured: boolean; subscriptions: number };
	accounts: { enabled: boolean };
}

export const me = $state({
	/** idle → loading → ready; 'offline' when the API can't be reached, 'unavailable' when it has no database. */
	status: 'idle' as 'idle' | 'loading' | 'ready' | 'offline' | 'unavailable',
	quietStart: null as number | null,
	quietEnd: null as number | null,
	maxPerHour: 3,
	pausedUntil: null as string | null,
	account: null as { email: string } | null,
	watches: [] as string[],
	rules: [] as Rule[],
	pushConfigured: false,
	pushSubs: 0,
	accountsEnabled: false,
	locale: '' as string
});

let mergedFavourites = false;
let lastSync = 0;
let syncing: Promise<void> | null = null;

export function syncMe(): Promise<void> {
	syncing ??= doSync().finally(() => (syncing = null));
	return syncing;
}

async function doSync() {
	if (me.status !== 'ready') me.status = 'loading';
	try {
		const r = await api<MeResponse>('/api/me');
		me.quietStart = r.device.quietStart;
		me.quietEnd = r.device.quietEnd;
		me.maxPerHour = r.device.maxPerHour;
		me.pausedUntil = r.device.pausedUntil;
		me.locale = r.device.locale;
		me.account = r.account;
		me.watches = r.watches;
		me.rules = r.rules.map((x) => ({ id: x.id, label: x.label, lat: x.lat, lng: x.lng, radiusKm: x.radius_km, minKw: x.min_kw, connectorMask: x.connector_mask, enabled: !!x.enabled }));
		me.pushConfigured = r.push.configured;
		me.pushSubs = r.push.subscriptions;
		me.accountsEnabled = r.accounts.enabled;
		me.status = 'ready';
		lastSync = Date.now();
		// Favourites: the first sync merges this device's offline list into the server copy.
		if (!mergedFavourites) {
			mergedFavourites = true;
			const local = favourites.ids.filter((id) => !r.favourites.includes(id));
			const merged = local.length ? (await api<{ favourites: string[] }>('/api/favourites', { method: 'POST', body: { ids: local } })).favourites : r.favourites;
			favourites.ids = [...new Set([...favourites.ids, ...merged])];
		} else {
			// After that the server copy wins (it already holds this device's taps, or the account's list).
			favourites.ids = r.favourites;
		}
		if (settings.locale !== me.locale) patchDevice({ locale: settings.locale });
	} catch (e) {
		me.status = e instanceof ApiError && e.status === 503 ? 'unavailable' : 'offline';
	}
}

export async function patchDevice(p: Partial<{ locale: string; quietStart: number | null; quietEnd: number | null; maxPerHour: number; pausedUntil: string | null }>) {
	if ('quietStart' in p) me.quietStart = p.quietStart ?? null;
	if ('quietEnd' in p) me.quietEnd = p.quietEnd ?? null;
	if (p.maxPerHour !== undefined) me.maxPerHour = p.maxPerHour;
	if ('pausedUntil' in p) me.pausedUntil = p.pausedUntil ?? null;
	if (p.locale) me.locale = p.locale;
	await api('/api/me', { method: 'PATCH', body: p });
}

export function isWatching(id: string) {
	return me.watches.includes(id);
}

/** Start or stop watching one charger. Throws ApiError (409 = too many). */
export async function setWatch(id: string, on: boolean) {
	const before = me.watches;
	me.watches = on ? [...new Set([...before, id])] : before.filter((x) => x !== id);
	try {
		await api(`/api/watches/${encodeURIComponent(id)}`, { method: on ? 'PUT' : 'DELETE' });
	} catch (e) {
		me.watches = before;
		throw e;
	}
}

export async function createRule(input: RuleInput) {
	const { id } = await api<{ id: string }>('/api/rules', { method: 'POST', body: input });
	me.rules = [...me.rules, { ...input, id }];
}

export async function updateRule(id: string, input: RuleInput) {
	const before = me.rules;
	me.rules = before.map((r) => (r.id === id ? { ...input, id } : r));
	try {
		await api(`/api/rules/${id}`, { method: 'PUT', body: input });
	} catch (e) {
		me.rules = before;
		throw e;
	}
}

export async function deleteRule(id: string) {
	const before = me.rules;
	me.rules = before.filter((r) => r.id !== id);
	try {
		await api(`/api/rules/${id}`, { method: 'DELETE' });
	} catch (e) {
		me.rules = before;
		throw e;
	}
}

/** Favourites follow the account when there is one; locally they always work. */
export function pushFavourite(id: string, on: boolean) {
	if (me.status !== 'ready') return;
	api(`/api/favourites/${encodeURIComponent(id)}`, { method: on ? 'PUT' : 'DELETE' }).catch(() => undefined);
}

export async function requestMagicLink(email: string) {
	return api<{ sent: boolean; devLink?: string }>('/api/auth/magic', { method: 'POST', body: { email } });
}

export async function logout() {
	await api('/api/auth/logout', { method: 'POST' });
	me.account = null;
	await syncMe();
}

export function pausedNow() {
	return !!me.pausedUntil && Date.parse(me.pausedUntil) > Date.now();
}

let started = false;
export function initMe() {
	if (started || typeof window === 'undefined') return;
	started = true;
	favouriteHooks.changed = pushFavourite;
	// A device only exists on the server once you use alerts, check-ins or an account.
	// Until then nothing is sent; the screens that need it call syncMe() themselves.
	if (deviceId()) syncMe();
	// Coming back to the app (for example after tapping the email link): refresh.
	document.addEventListener('visibilitychange', () => {
		if (!document.hidden && deviceId() && Date.now() - lastSync > 30_000) syncMe();
	});
	$effect.root(() => {
		$effect(() => {
			const l = settings.locale;
			if (me.status === 'ready' && me.locale && l !== me.locale) patchDevice({ locale: l }).catch(() => undefined);
		});
	});
}
