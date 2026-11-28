import { settings } from './settings.svelte';

export const location = $state<{ lat: number | null; lng: number | null; accuracy: number | null; status: 'idle' | 'locating' | 'ok' | 'denied' | 'error' }>({
	lat: null,
	lng: null,
	accuracy: null,
	status: 'idle'
});

// Puerta del Sol, Madrid: where the map starts before we know where you are.
export const MADRID = { lat: 40.4169, lng: -3.7035 };

export function locate(): Promise<boolean> {
	if (typeof navigator === 'undefined' || !navigator.geolocation) {
		location.status = 'error';
		return Promise.resolve(false);
	}
	location.status = 'locating';
	return new Promise((resolve) => {
		navigator.geolocation.getCurrentPosition(
			(pos) => {
				location.lat = pos.coords.latitude;
				location.lng = pos.coords.longitude;
				location.accuracy = pos.coords.accuracy;
				location.status = 'ok';
				settings.location = 'granted';
				resolve(true);
			},
			(err) => {
				location.status = err.code === err.PERMISSION_DENIED ? 'denied' : 'error';
				if (err.code === err.PERMISSION_DENIED) settings.location = 'denied';
				resolve(false);
			},
			{ enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
		);
	});
}
