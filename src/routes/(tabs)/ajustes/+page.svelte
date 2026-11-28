<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import Segmented from '#lib/components/Segmented.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Chispi from '#lib/chispi/Chispi.svelte';
	import { CHISPI_STATES, setChispiState, chispi } from '#lib/chispi/state.svelte';
	import { settings, env } from '#lib/stores/settings.svelte';
	import { data, loadChargers } from '#lib/stores/chargers.svelte';
	import { carsCheckedAt } from '#lib/cars';
	import { t, formatDate } from '#lib/i18n/index.svelte';

	let installEvent = $state<(Event & { prompt: () => Promise<void> }) | null>(null);
	onMount(() => {
		loadChargers();
		setChispiState('idle');
		const w = window as unknown as { __chispiInstall?: typeof installEvent };
		if (w.__chispiInstall) installEvent = w.__chispiInstall;
		const h = (e: Event) => {
			e.preventDefault();
			installEvent = e as typeof installEvent;
		};
		window.addEventListener('beforeinstallprompt', h);
		return () => window.removeEventListener('beforeinstallprompt', h);
	});

	async function install() {
		if (!installEvent) return;
		await installEvent.prompt();
		installEvent = null;
	}

	const ocm = $derived(data.sources.find((s) => s.id === 'ocm'));
</script>

<header class="pt-3 pb-4">
	<h1 class="text-[38px]">{t('settings.title')}</h1>
</header>

<div class="flex flex-col gap-4">
	<section class="rounded-[32px] bg-surface-2 p-5">
		<h2 class="mb-3 text-[20px]">{t('settings.language')}</h2>
		<Segmented label={t('settings.language')} options={[{ value: 'es', label: 'Español' }, { value: 'en', label: 'English' }]} bind:value={settings.locale} />
		<h2 class="mt-5 mb-3 text-[20px]">{t('settings.theme')}</h2>
		<Segmented
			label={t('settings.theme')}
			options={[
				{ value: 'system', label: t('settings.themeSystem') },
				{ value: 'light', label: t('settings.themeLight') },
				{ value: 'dark', label: t('settings.themeDark') }
			]}
			bind:value={settings.theme}
		/>
		<h2 class="mt-5 mb-3 text-[20px]">{t('settings.motion')}</h2>
		<Segmented
			label={t('settings.motion')}
			options={[
				{ value: 'system', label: t('settings.motionSystem') },
				{ value: 'full', label: t('settings.motionFull') },
				{ value: 'reduced', label: t('settings.motionReduced') }
			]}
			bind:value={settings.motion}
		/>
	</section>

	<section class="rounded-[32px] bg-surface-2 p-5">
		<div class="flex items-center gap-3">
			<span class="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-spark text-spark-ink"><Icon name="download" /></span>
			<div class="flex-1">
				<h2 class="text-[20px]">{env.standalone ? t('settings.installed') : t('settings.install')}</h2>
				<p class="text-[14px] text-ink-2">{env.ios && !env.standalone ? t('settings.installIos') : t('settings.installBody')}</p>
			</div>
		</div>
		{#if installEvent && !env.standalone}
			<button class="squish mt-4 min-h-12 w-full rounded-full bg-ink font-semibold text-ground" onclick={install}>{t('settings.install')}</button>
		{/if}
	</section>

	<section class="rounded-[32px] bg-surface-2 p-5">
		<h2 class="text-[20px]">{t('settings.playground')}</h2>
		<p class="text-[14px] text-ink-2">{t('settings.playgroundBody')}</p>
		<div class="mt-2 grid place-items-center py-2"><Chispi size={150} level={85} /></div>
		<div class="grid grid-cols-4 gap-2">
			{#each CHISPI_STATES as s (s)}
				<button class="squish min-h-11 rounded-2xl px-2 text-[14px] font-semibold {chispi.state === s ? 'bg-ink text-ground' : 'bg-surface'}" aria-pressed={chispi.state === s} onclick={() => setChispiState(s)}>{t(`chispi.${s}`)}</button>
			{/each}
		</div>
	</section>

	<section class="rounded-[32px] bg-surface-2 p-5">
		<h2 class="text-[20px]">{t('settings.sources')}</h2>
		<p class="mt-1 text-[14px] text-ink-2">{t('settings.sourcesBody')}</p>
		<ul class="mt-3 flex flex-col gap-2 text-[15px]">
			<li class="rounded-2xl bg-surface p-3">
				<a class="font-semibold underline" href="https://openchargemap.org" target="_blank" rel="noopener">Open Charge Map</a>
				<p class="text-ink-2">{t('settings.ocm', { n: (ocm?.count ?? 0).toLocaleString(settings.locale), date: formatDate(ocm?.exportedAt) })}</p>
			</li>
			<li class="rounded-2xl bg-surface p-3">
				<a class="font-semibold underline" href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> ·
				<a class="font-semibold underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>
				<p class="text-ink-2">{t('settings.osm')}</p>
			</li>
			<li class="rounded-2xl bg-surface p-3">
				<a class="font-semibold underline" href="https://nap.dgt.es/dataset/puntos-de-recarga-electrica-para-vehiculos" target="_blank" rel="noopener">DGT NAP</a>
				<p class="text-ink-2">{t('settings.nap')}</p>
			</li>
			<li class="rounded-2xl bg-surface p-3">
				<p class="text-ink-2">{t('settings.cars', { date: formatDate(carsCheckedAt) })}</p>
			</li>
		</ul>
	</section>

	<section class="flex flex-col items-center gap-3 pt-2 pb-4 text-center text-[14px] text-ink-3">
		<p>{t('settings.privacy')}</p>
		<button
			class="squish min-h-11 rounded-full bg-surface-2 px-5 font-semibold text-ink"
			onclick={() => {
				settings.onboarded = false;
				goto('/bienvenida');
			}}>{t('settings.reset')}</button
		>
		<p>{t('settings.version', { v: '0.1.0' })} · chispiapp.com</p>
	</section>
</div>
