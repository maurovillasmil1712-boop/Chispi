// The last place the map looked at. Area rules can use it as their centre.
import { load, save } from './persist';
import { MADRID } from './location.svelte';

const KEY = 'chispi:view';
export const lastView = $state<{ lat: number; lng: number; zoom: number }>({ lat: MADRID.lat, lng: MADRID.lng, zoom: 12 });

let started = false;
export function initView() {
	if (started || typeof window === 'undefined') return;
	started = true;
	Object.assign(lastView, load(KEY, { ...lastView }));
}

let t: ReturnType<typeof setTimeout> | undefined;
export function rememberView(lat: number, lng: number, zoom: number) {
	lastView.lat = lat;
	lastView.lng = lng;
	lastView.zoom = zoom;
	clearTimeout(t);
	t = setTimeout(() => save(KEY, { ...lastView }), 1000);
}
