/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
// Offline support: the app shell is precached, the charger snapshot is served stale-while-revalidate,
// and map tiles are cached as you browse (capped) so the last area you looked at still works offline.
import { immutable, assets } from '$app/manifest';
import { version } from '$app/environment';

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
