/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
// Offline support: the app shell is precached, the charger snapshot is served stale-while-revalidate,
// and map tiles are cached as you browse (capped) so the last area you looked at still works offline.
// Alerts: shows "charger free" pushes, and handles their "Open" and "Stop watching" buttons.
import { immutable, assets } from '$app/manifest';
import { version } from '$app/env';

const abs = (p: string) => (p.startsWith('/') ? p : `/${p}`);
const build = immutable.map((f) => abs(f.path));
const files = assets.map((f) => abs(f.path));

const sw = self as unknown as ServiceWorkerGlobalScope;
const SHELL = `shell-${version}`;
const DATA = 'data-v1';
const TILES = 'tiles-v1';
const MAX_TILES = 1500;

const precache = [...build, ...files.filter((f: string) => !f.startsWith('/data/details/') && f !== '/data/chargers.json')];

sw.addEventListener('install', (event) => {
	event.waitUntil(caches.open(SHELL).then((c) => c.addAll(precache)).then(() => sw.skipWaiting()));
});

sw.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) => Promise.all(keys.filter((k) => k.startsWith('shell-') && k !== SHELL).map((k) => caches.delete(k))))
			.then(() => sw.clients.claim())
	);
});

async function trimTiles() {
	const cache = await caches.open(TILES);
	const keys = await cache.keys();
	for (let i = 0; i < keys.length - MAX_TILES; i++) await cache.delete(keys[i]);
}

sw.addEventListener('fetch', (event) => {
	const req = event.request;
	if (req.method !== 'GET') return;
	const url = new URL(req.url);

	// Map tiles, styles, fonts and sprites from OpenFreeMap
	if (url.hostname.endsWith('openfreemap.org')) {
		event.respondWith(
			caches.open(TILES).then(async (cache) => {
				const hit = await cache.match(req);
				if (hit) return hit;
				const res = await fetch(req);
				if (res.ok) {
					cache.put(req, res.clone());
					if (Math.random() < 0.05) trimTiles();
				}
				return res;
			})
		);
		return;
	}

	if (url.origin !== sw.location.origin) return;

	// Charger data: answer from cache at once, refresh in the background.
	if (url.pathname.startsWith('/api/chargers/') || url.pathname.startsWith('/data/')) {
		event.respondWith(
			caches.open(DATA).then(async (cache) => {
				const hit = await cache.match(req);
				const network = fetch(req)
					.then((res) => {
						if (res.ok) cache.put(req, res.clone());
						return res;
					})
					.catch(() => hit ?? Response.error());
				return hit ?? network;
			})
		);
		return;
	}

	// App shell: cache first for build assets, network first for pages.
	if (precache.includes(url.pathname)) {
		event.respondWith(caches.match(req).then((hit) => hit ?? fetch(req)));
		return;
	}
	if (req.mode === 'navigate') {
		event.respondWith(
			fetch(req)
				.then((res) => {
					if (res.ok) caches.open(SHELL).then((c) => c.put('/', res.clone()));
					return res;
				})
				.catch(async () => (await caches.match('/')) ?? Response.error())
		);
	}
});

// ---- Alerts ---------------------------------------------------------------------------------

interface AlertData {
	title?: string;
	body?: string;
	tag?: string;
	url?: string;
	kind?: 'freed' | 'test';
	chargerId?: string;
	source?: string;
	reportedAt?: string;
	actions?: { action: string; title: string }[];
	stop?: string;
}

async function tellClients(message: unknown) {
	const list = await sw.clients.matchAll({ type: 'window', includeUncontrolled: true });
	for (const c of list) c.postMessage(message);
}

sw.addEventListener('push', (event) => {
	let d: AlertData = {};
	try {
		d = (event.data?.json() as AlertData) ?? {};
	} catch {
		d = { title: 'Chispi', body: event.data?.text() };
	}
	const options: NotificationOptions & { actions?: AlertData['actions']; renotify?: boolean; timestamp?: number } = {
		body: d.body,
		tag: d.tag,
		icon: '/icons/icon-192.png',
		badge: '/icons/badge-96.png',
		data: d,
		actions: d.actions,
		renotify: !!d.tag,
		timestamp: d.reportedAt ? Date.parse(d.reportedAt) : Date.now()
	};
	event.waitUntil(Promise.all([sw.registration.showNotification(d.title ?? 'Chispi', options), tellClients({ type: 'chispi:alert', data: d })]));
});

sw.addEventListener('notificationclick', (event) => {
	const d = (event.notification.data ?? {}) as AlertData;
	event.notification.close();
	if (event.action === 'stop' && d.stop) {
		event.waitUntil(
			fetch(d.stop, { method: 'POST' })
				.then(() => tellClients({ type: 'chispi:unwatched', chargerId: d.chargerId }))
				.catch(() => undefined)
		);
		return;
	}
	const url = new URL(d.url ?? '/', sw.location.origin).href;
	event.waitUntil(
		sw.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (list) => {
			const open = list.find((c) => new URL(c.url).origin === sw.location.origin) as WindowClient | undefined;
			if (open) {
				await open.focus();
				open.postMessage({ type: 'chispi:open', url: d.url ?? '/', data: d });
				return;
			}
			await sw.clients.openWindow(url);
		})
	);
});
