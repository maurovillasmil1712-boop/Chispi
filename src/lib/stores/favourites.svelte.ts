import { load, save } from './persist';

const KEY = 'chispi:favourites';
export const favourites = $state<{ ids: string[] }>({ ids: [] });
/** Set by the sync layer, so a tap also reaches the server when it can. */
export const favouriteHooks: { changed: ((id: string, on: boolean) => void) | null } = { changed: null };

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
	const on = !isFavourite(id);
	favourites.ids = on ? [...favourites.ids, id] : favourites.ids.filter((x) => x !== id);
	favouriteHooks.changed?.(id, on);
}
