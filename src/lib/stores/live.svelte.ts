// Live status on the map. Drivers report it ("I just plugged in", "I just left", "it's broken"),
// each report expires on its own, and the app always shows who said it and how long ago.
import { api, publicApi } from '#lib/client/api';
import type { Live } from '#lib/data/types';
import { data, findMapCharger, type MapCharger } from './chargers.svelte';

export type CheckinKind = 'plugged' | 'left' | 'broken';

export interface LiveStatus {
	id: string;
	status: Exclude<Live, 'nodata'>;
	source: string;
	reportedAt: string;
	expiresAt: string;
	reports: number;
}

export const live = $state<{ available: boolean | null; checkedAt: number | null }>({ available: null, checkedAt: null });

type Box = [number, number, number, number];
const freedListeners = new Set<(c: MapCharger) => void>();
const withStatus = new Set<string>();

/** Run fn when a charger on screen goes from busy to free while the app is open. */
export function onFreed(fn: (c: MapCharger) => void) {
	freedListeners.add(fn);
	return () => freedListeners.delete(fn);
}

function reset(c: MapCharger) {
	c.live = 'nodata';
	c.liveAt = c.liveSource = c.liveExpires = null;
	c.liveReports = 0;
	withStatus.delete(c.id);
}

const inside = (c: MapCharger, [w, s, e, n]: Box) => c.lng >= w && c.lng <= e && c.lat >= s && c.lat <= n;

/**
 * Apply statuses from the server. `scope` says what the answer covered (a box or a list of ids),
 * so chargers in that scope with no status any more go back to "no live data".
 */
export function applyStatuses(statuses: LiveStatus[], scope?: { box?: Box; ids?: string[] }) {
	const now = Date.now();
	const seen = new Set<string>();
	const freed: MapCharger[] = [];
	let changed = false;
	for (const s of statuses) {
		const c = findMapCharger(s.id);
		if (!c || Date.parse(s.expiresAt) <= now) continue;
		seen.add(s.id);
		// A cached answer can be older than what we already show (your own report, say).
		if (c.liveAt && Date.parse(s.reportedAt) < Date.parse(c.liveAt)) continue;
		if (c.live === s.status && c.liveAt === s.reportedAt && c.liveReports === s.reports) continue;
		if (c.live === 'busy' && s.status === 'free') freed.push(c);
		c.live = s.status;
		c.liveAt = s.reportedAt;
		c.liveSource = s.source;
		c.liveExpires = s.expiresAt;
		c.liveReports = s.reports;
		withStatus.add(c.id);
		changed = true;
	}
	if (scope) {
		for (const id of [...withStatus]) {
			if (seen.has(id)) continue;
			const c = findMapCharger(id);
			if (!c) continue;
			// Answers may sit in a cache for up to 20 s: keep anything newer than that.
			if (c.liveAt && now - Date.parse(c.liveAt) < 30_000) continue;
			if ((scope.box && inside(c, scope.box)) || scope.ids?.includes(id)) {
				reset(c);
				changed = true;
			}
		}
	}
	if (changed) data.all = [...data.all];
	for (const c of freed) for (const fn of freedListeners) fn(c);
}

/** Drop statuses whose time is up, even if the server hasn't been asked again. */
function expire() {
	const now = Date.now();
	let changed = false;
	for (const id of [...withStatus]) {
		const c = findMapCharger(id);
		if (c && c.liveExpires && Date.parse(c.liveExpires) <= now) {
			reset(c);
			changed = true;
		}
	}
	if (changed) data.all = [...data.all];
}

// Map polling: snap the box outwards to a 0.05° grid so nearby views share the edge cache.
let box: Box | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let inflight = false;
const snap = ([w, s, e, n]: Box): Box => {
	const f = (v: number, up: boolean) => Math.round((up ? Math.ceil(v * 20) : Math.floor(v * 20)) * 5) / 100;
	return [f(w, false), f(s, false), f(e, true), f(n, true)];
};

async function poll() {
	clearTimeout(timer);
	timer = setTimeout(poll, 60_000);
	if (!box || inflight || document.hidden || data.status !== 'ready') return;
	const b = snap(box);
	if (b[2] - b[0] > 3 || b[3] - b[1] > 3) return; // zoomed too far out to be useful
	inflight = true;
	try {
		const res = await publicApi<{ statuses: LiveStatus[]; available: boolean }>(`/api/live?bbox=${b.join(',')}`);
		live.available = res.available;
		live.checkedAt = Date.now();
		applyStatuses(res.statuses, { box: b });
	} catch {
		live.available = live.available ?? false;
	} finally {
		inflight = false;
	}
}

/** Tell the live layer what the map shows. Polls after the map settles, then every minute. */
export function watchBox(bounds: Box) {
	box = bounds;
	clearTimeout(timer);
	timer = setTimeout(poll, 700);
}

/** Fetch statuses for specific chargers (your watched list). */
export async function refreshIds(ids: string[]) {
	if (!ids.length) return;
	try {
		const res = await publicApi<{ statuses: LiveStatus[]; available: boolean }>(`/api/live?ids=${ids.slice(0, 60).map(encodeURIComponent).join(',')}`);
		live.available = res.available;
		applyStatuses(res.statuses, { ids });
	} catch {
		/* offline: keep what we have until it expires */
	}
}

/** Report what's happening at a charger. Returns how many drivers were alerted. */
export async function checkin(id: string, kind: CheckinKind): Promise<number> {
	const res = await api<{ status: LiveStatus; notified: number }>('/api/checkins', { method: 'POST', body: { chargerId: id, kind } });
	applyStatuses([res.status]);
	return res.notified;
}

let started = false;
export function initLive() {
	if (started || typeof window === 'undefined') return;
	started = true;
	setInterval(expire, 30_000);
	document.addEventListener('visibilitychange', () => {
		if (!document.hidden && live.checkedAt && Date.now() - live.checkedAt > 30_000) poll();
	});
}

/** Minutes left before a status expires (never negative). */
export function minutesLeft(iso: string | null): number {
	if (!iso) return 0;
	return Math.max(0, Math.round((Date.parse(iso) - Date.now()) / 60_000));
}

/** Who a status came from, in words. Feeds (when licensed) will have their own names. */
export function sourceName(source: string | null, t: (k: string) => string): string {
	if (!source || source === 'checkin') return t('live.byDriver');
	if (source === 'simulation') return t('dev.simulation');
	return source;
}
