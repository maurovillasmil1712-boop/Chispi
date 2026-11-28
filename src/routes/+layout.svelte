<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import { onNavigate, goto } from '$app/navigation';
	import { initSettings, reducedMotion } from '#lib/stores/settings.svelte';
	import { initGarage } from '#lib/stores/garage.svelte';
	import { initFilters } from '#lib/stores/filters.svelte';
	import { initFavourites } from '#lib/stores/favourites.svelte';
	import { initMe, me } from '#lib/stores/me.svelte';
	import { initLive, refreshIds } from '#lib/stores/live.svelte';
	import { initView } from '#lib/stores/view.svelte';
	import { initNativePush } from '#lib/client/push.svelte';
	import { setChispiState } from '#lib/chispi/state.svelte';
	import Chispi from '#lib/chispi/Chispi.svelte';
	import { t } from '#lib/i18n/index.svelte';

	let { children } = $props();
	initSettings();
	initGarage();
	initFilters();
	initFavourites();
	initView();
	initLive();
	initMe();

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

		// Messages from the service worker: an alert arrived, or one was tapped.
		const onMessage = (e: MessageEvent) => {
			const m = e.data as { type?: string; url?: string; chargerId?: string; data?: { chargerId?: string } };
			if (m?.type === 'chispi:open' && m.url) goto(m.url);
			if (m?.type === 'chispi:alert' && m.data?.chargerId) refreshIds([m.data.chargerId]);
			if (m?.type === 'chispi:unwatched' && m.chargerId) me.watches = me.watches.filter((id) => id !== m.chargerId);
		};
		navigator.serviceWorker?.addEventListener('message', onMessage);
		initNativePush((url) => goto(url));
		return () => navigator.serviceWorker?.removeEventListener('message', onMessage);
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
