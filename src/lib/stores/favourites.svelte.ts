import { load, save } from './persist';

const KEY = 'chispi:favourites';
export const favourites = $state<{ ids: string[] }>({ ids: [] });

let started = false;
export function initFavourites() {
	if (started || typeof window === 'undefined') return;
	started = true;
	Object.assign(favourites, load(KEY, { ids: [] as string[] }));
	$effect.root(() => {
		$effect(() => save(KEY, $state.snapshot(favourites)));
	});
}

export function isFavourite(id: string) {
	return favourites.ids.includes(id);
}
export function toggleFavourite(id: string) {
	favourites.ids = isFavourite(id) ? favourites.ids.filter((x) => x !== id) : [...favourites.ids, id];
}
