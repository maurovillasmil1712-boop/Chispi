<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import { onNavigate } from '$app/navigation';
	import { initSettings, reducedMotion } from '#lib/stores/settings.svelte';
	import { initGarage } from '#lib/stores/garage.svelte';
	import { initFilters } from '#lib/stores/filters.svelte';
	import { initFavourites } from '#lib/stores/favourites.svelte';
	import { setChispiState } from '#lib/chispi/state.svelte';
	import Chispi from '#lib/chispi/Chispi.svelte';
	import { t } from '#lib/i18n/index.svelte';

	let { children } = $props();
	initSettings();
	initGarage();
	initFilters();
	initFavourites();

	let offline = $state(false);

	onMount(() => {
		// Keep the install prompt so the Settings screen can offer it later.
		window.addEventListener('beforeinstallprompt', (e) => {
			e.preventDefault();
			(window as unknown as { __chispiInstall?: Event }).__chispiInstall = e;
		});
		const set = () => {
			offline = !navigator.onLine;
			if (offline) setChispiState('sad');
			else setChispiState('happy', { for: 1500 });
		};
		window.addEventListener('online', set);
		window.addEventListener('offline', set);
		if (!navigator.onLine) offline = true;
	});

	// Shared-element transitions between the list card and the detail sheet.
	onNavigate((navigation) => {
		if (!document.startViewTransition || reducedMotion()) return;
		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});
</script>

{@render children()}

{#if offline}
	<div class="safe-top fixed inset-x-0 top-0 z-50 flex justify-center px-4" role="alert">
		<div class="mt-2 flex items-center gap-2 rounded-3xl bg-ink py-2 pr-5 pl-2 text-ground">
			<Chispi mood="sad" size={48} />
			<div>
				<p class="font-semibold">{t('offline.title')}</p>
				<p class="text-[13px] opacity-80">{t('offline.body')}</p>
			</div>
		</div>
	</div>
{/if}
