<script lang="ts">
	import { onMount, mount, unmount } from 'svelte';
	import * as maplibregl from 'maplibre-gl';
	import type { Map as MlMap, Marker } from 'maplibre-gl';
	import 'maplibre-gl/dist/maplibre-gl.css';
	import './markers.css';
	import Supercluster from 'supercluster';
	import type { MapCharger } from '#lib/stores/chargers.svelte';
	import { loadStyle, emptyStyle } from './style';
	import CarCharacter from '#lib/cars/CarCharacter.svelte';
	import type { BodyId } from '#lib/cars';
	import { reducedMotion } from '#lib/stores/settings.svelte';
	import { t } from '#lib/i18n/index.svelte';

	interface Props {
		chargers: MapCharger[];
		selectedId?: string | null;
		user?: { lat: number; lng: number } | null;
		dark: boolean;
		carBody: BodyId;
		carColor: string;
		center: { lat: number; lng: number };
		bottomPadding?: number;
		onselect?: (id: string) => void;
		onview?: (v: { bounds: [number, number, number, number]; center: { lat: number; lng: number }; zoom: number }) => void;
		ontileerror?: () => void;
	}
	let { chargers, selectedId = null, user = null, dark, carBody, carColor, center, bottomPadding = 0, onselect, onview, ontileerror }: Props = $props();

	let el: HTMLDivElement;
	let map: MlMap | undefined;
	let ready = $state(false);
	let index: Supercluster<{ i: number; free: number }, { free: number }> | null = null;
	const markers = new Map<string, { m: Marker; el: HTMLElement }>();
	let userMarker: Marker | null = null;
	let userCar: Record<string, unknown> | null = null;
	let tilesFailed = false;

	const BOLT = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 2.5 5 13.5h6l-1 8 8.5-11h-6l1-8Z"/></svg>';
	const WRENCH =
		'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 3.5a5 5 0 0 0-5.3 6.8l-5.7 5.7a2 2 0 0 0 2.8 2.8l5.7-5.7a5 5 0 0 0 6.8-5.3l-3 3-3.3-.5-.5-3.3 3-3Z"/></svg>';

	onMount(() => {
		maplibregl.setWorkerUrl('/vendor/maplibre-gl-worker.mjs');
		map = new maplibregl.Map({
			container: el,
			style: emptyStyle(dark),
			center: [center.lng, center.lat],
			zoom: 12.5,
			minZoom: 4.5,
			maxZoom: 18,
			attributionControl: false,
			pitchWithRotate: false,
			dragRotate: false,
			fadeDuration: 150
		});
		map.touchZoomRotate.disableRotation();
		map.addControl(
			new maplibregl.AttributionControl({
				compact: true,
				customAttribution:
					'<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a> · <a href="https://openchargemap.org" target="_blank" rel="noopener">Open Charge Map (CC BY 4.0)</a>'
			}),
			'bottom-left'
		);
		map.on('load', () => {
			ready = true;
			applyStyle();
			refresh(true);
			emitView();
		});
		map.on('moveend', () => {
			refresh(false);
			emitView();
		});
		map.on('error', (e) => {
			const msg = String((e as unknown as { error?: { message?: string } }).error?.message ?? '');
			if (!tilesFailed && /tile|style|fetch|Failed/i.test(msg)) {
				tilesFailed = true;
				ontileerror?.();
			}
		});
		return () => {
			for (const { m } of markers.values()) m.remove();
			markers.clear();
			if (userCar) unmount(userCar);
			map?.remove();
		};
	});

	async function applyStyle() {
		if (!map) return;
		try {
			map.setStyle(await loadStyle(dark), { diff: false });
		} catch {
			map.setStyle(emptyStyle(dark));
			if (!tilesFailed) {
				tilesFailed = true;
				ontileerror?.();
			}
		}
	}

	// Repaint the base map when the theme flips.
	let lastDark: boolean | null = null;
	$effect(() => {
		const d = dark;
		if (!ready) return;
		if (lastDark !== null && lastDark !== d) applyStyle();
		lastDark = d;
	});

	// Rebuild the cluster index whenever the filtered set changes.
	$effect(() => {
		const list = chargers;
		// Clusters count the chargers a driver reported free, so a free one never hides inside a bubble.
		index = new Supercluster<{ i: number; free: number }, { free: number }>({
			radius: 70,
			maxZoom: 15,
			minPoints: 3,
			map: (p) => ({ free: p.free }),
			reduce: (acc, p) => {
				acc.free += p.free;
			}
		});
		index.load(
			list.map((c, i) => ({
				type: 'Feature' as const,
				properties: { i, free: c.live === 'free' ? 1 : 0 },
				geometry: { type: 'Point' as const, coordinates: [c.lng, c.lat] }
			}))
		);
		if (ready) refresh(true);
	});

	// Selection ring
	$effect(() => {
		const id = selectedId;
		for (const [key, { el: node }] of markers) node.classList.toggle('sel', key === `p:${id}`);
	});

	// You-are-here: your own car character
	$effect(() => {
		if (!ready || !map) return;
		const u = user;
		const body = carBody;
		const color = carColor;
		if (!u) {
			userMarker?.remove();
			userMarker = null;
			return;
		}
		if (!userMarker) {
			const node = document.createElement('div');
			node.className = 'me';
			node.innerHTML = '<span class="halo"></span><div class="car-slot"></div><span class="dot"></span>';
			userCar = mount(CarCharacter, { target: node.querySelector('.car-slot')!, props: { body, color, width: 64, mood: 'idle' } });
			userMarker = new maplibregl.Marker({ element: node, anchor: 'bottom' }).setLngLat([u.lng, u.lat]).addTo(map);
		} else {
			userMarker.setLngLat([u.lng, u.lat]);
			// Re-mount the little car if you changed it in the garage.
			const slot = userMarker.getElement().querySelector('.car-slot')!;
			if (userCar) unmount(userCar);
			userCar = mount(CarCharacter, { target: slot as HTMLElement, props: { body, color, width: 64, mood: 'idle' } });
		}
	});

	function emitView() {
		if (!map) return;
		const b = map.getBounds();
		const c = map.getCenter();
		onview?.({ bounds: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], center: { lat: c.lat, lng: c.lng }, zoom: map.getZoom() });
	}

	function refresh(rebuild: boolean) {
		if (!map || !index) return;
		const b = map.getBounds();
		const padLng = (b.getEast() - b.getWest()) * 0.15;
		const padLat = (b.getNorth() - b.getSouth()) * 0.15;
		const zoom = Math.floor(map.getZoom());
		const features = index.getClusters([b.getWest() - padLng, b.getSouth() - padLat, b.getEast() + padLng, b.getNorth() + padLat], zoom);

		const seen = new Set<string>();
		let fresh = 0;
		const animate = !reducedMotion();
		for (const f of features) {
			const [lng, lat] = f.geometry.coordinates as [number, number];
			const props = f.properties as { cluster?: boolean; cluster_id?: number; point_count?: number; i?: number; free?: number };
			let key: string;
			if (props.cluster) key = `c:${zoom}:${props.cluster_id}:${props.free ? 'f' : ''}`;
			else key = `p:${chargers[props.i!]?.id}`;
			seen.add(key);
			if (markers.has(key) && !rebuild) continue;
			if (markers.has(key) && rebuild) {
				// keep existing point markers across filter changes, refresh classes
				if (!props.cluster) {
					const c = chargers[props.i!];
					markers.get(key)!.el.className = pointClass(c, key === `p:${selectedId}`);
				}
				continue;
			}
			const node = props.cluster ? clusterNode(props.cluster_id!, props.point_count!, lng, lat, props.free ?? 0) : pointNode(chargers[props.i!]);
			if (animate) {
				node.classList.add('pop');
				node.style.animationDelay = `${Math.min(fresh * 14, 420)}ms`;
				fresh++;
			}
			const wrapper = document.createElement('div');
			wrapper.appendChild(node);
			const m = new maplibregl.Marker({ element: wrapper, anchor: 'center' }).setLngLat([lng, lat]).addTo(map);
			markers.set(key, { m, el: node });
		}
		for (const [key, { m }] of markers) {
			if (!seen.has(key)) {
				m.remove();
				markers.delete(key);
			}
		}
	}

	function clusterNode(id: number, count: number, lng: number, lat: number, free = 0) {
		const b = document.createElement('button');
		b.className = free ? 'cm has-free' : 'cm';
		const s = Math.round(30 + Math.log10(count) * 11);
		b.style.setProperty('--s', `${s}px`);
		b.textContent = count >= 1000 ? `${(count / 1000).toFixed(count >= 10000 ? 0 : 1)}k` : String(count);
		if (free) {
			const dot = document.createElement('span');
			dot.className = 'free-dot';
			dot.textContent = String(free);
			b.appendChild(dot);
		}
		b.setAttribute('aria-label', free ? `${count}, ${t('map.clusterFree', { n: free })}` : `${count}`);
		b.addEventListener('click', (e) => {
			e.stopPropagation();
			const z = index ? Math.min(index.getClusterExpansionZoom(id), 17) : map!.getZoom() + 2;
			map?.easeTo({ center: [lng, lat], zoom: z, duration: reducedMotion() ? 0 : 600 });
		});
		return b;
	}

	function pointClass(c: MapCharger, sel = false) {
		const fast = (c.maxKw ?? 0) >= 50;
		return ['pm', `cond-${c.condition}`, c.live !== 'nodata' ? `live-${c.live}` : '', fast && c.condition !== 'broken' ? 'fast' : '', sel ? 'sel' : '']
			.filter(Boolean)
			.join(' ');
	}

	function pointNode(c: MapCharger) {
		const b = document.createElement('button');
		b.className = pointClass(c, c.id === selectedId);
		b.innerHTML = (c.condition === 'broken' ? WRENCH : BOLT) + (c.maxKw && c.maxKw >= 50 ? `<span class="kw">${Math.round(c.maxKw)}</span>` : '');
		b.setAttribute('aria-label', `${c.name}${c.maxKw ? `, ${c.maxKw} kW` : ''}`);
		b.addEventListener('click', (e) => {
			e.stopPropagation();
			onselect?.(c.id);
		});
		return b;
	}

	export function flyTo(lat: number, lng: number, zoom?: number) {
		map?.flyTo({ center: [lng, lat], zoom: zoom ?? Math.max(map.getZoom(), 14), duration: reducedMotion() ? 0 : 900, padding: { bottom: bottomPadding, top: 0, left: 0, right: 0 } });
	}

	export function project(lat: number, lng: number) {
		return map ? map.project([lng, lat]) : null;
	}

	/** "Charger freed" moment: the marker bursts sparks and turns mint. */
	export function burst(id: string) {
		const entry = markers.get(`p:${id}`);
		if (!entry) return false;
		const c = chargers.find((x) => x.id === id);
		if (c) entry.el.className = pointClass(c, id === selectedId);
		const s = document.createElement('span');
		s.className = 'burst';
		s.innerHTML = Array.from({ length: 10 }, (_, i) => `<i style="--a:${i * 36}deg"></i>`).join('');
		entry.el.appendChild(s);
		setTimeout(() => s.remove(), 1000);
		return true;
	}
</script>

<div class="absolute inset-0" role="region" aria-label="Mapa">
	<div bind:this={el} class="h-full w-full"></div>
</div>
