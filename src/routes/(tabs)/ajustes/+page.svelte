<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { me, syncMe, requestMagicLink, logout } from '#lib/stores/me.svelte';
	import { ApiError } from '#lib/client/api';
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

	// Optional account: a magic link by email. ?cuenta=ok|caducado|error comes back from the link.
	let email = $state('');
	let accountBusy = $state(false);
	let accountMsg = $state<{ ok: boolean; text: string } | null>(null);
	let devLink = $state('');
	onMount(() => {
		syncMe();
	});

	async function sendLink(e: SubmitEvent) {
		e.preventDefault();
		accountMsg = null;
		devLink = '';
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
			accountMsg = { ok: false, text: t('account.badEmail') };
			return;
		}
		accountBusy = true;
		try {
			const r = await requestMagicLink(email.trim());
			accountMsg = { ok: true, text: t('account.sent') };
			if (r.devLink) devLink = r.devLink;
		} catch (err) {
			accountMsg = { ok: false, text: err instanceof ApiError && err.status === 429 ? t('account.tooMany') : err instanceof ApiError && err.status === 400 ? t('account.badEmail') : t('account.failed') };
		} finally {
			accountBusy = false;
		}
	}

	async function signOut() {
		accountBusy = true;
		try {
			await logout();
			accountMsg = null;
		} finally {
			accountBusy = false;
		}
	}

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

	<section class="rounded-[32px] bg-surface-2 p-5" id="cuenta">
		<div class="flex items-start gap-3">
			<span class="grid h-12 w-12 shrink-0 place-items-center rounded-2xl {me.account ? 'bg-free text-[#053d29]' : 'bg-surface text-ink'}"><Icon name="mail" /></span>
			<div class="min-w-0 flex-1">
				{#if me.account}
					<h2 class="text-[20px] break-words">{t('account.signedIn', { email: me.account.email })}</h2>
					<p class="text-[14px] text-ink-2">{t('account.signedInBody')}</p>
				{:else}
					<h2 class="text-[20px]">{t('account.title')}</h2>
					<p class="text-[14px] text-ink-2">{t('account.body')}</p>
				{/if}
			</div>
		</div>
		{#if me.account}
			<button class="squish mt-4 flex min-h-12 items-center gap-2 rounded-full bg-surface px-5 font-semibold disabled:opacity-50" disabled={accountBusy} onclick={signOut}><Icon name="logout" size={20} />{t('account.logout')}</button>
		{:else if me.status === 'ready' && !me.accountsEnabled}
			<p class="mt-3 rounded-2xl bg-surface px-4 py-3 text-[14px] text-ink-2">{t('account.disabled')}</p>
		{:else if me.status === 'offline' || me.status === 'unavailable'}
			<p class="mt-3 rounded-2xl bg-surface px-4 py-3 text-[14px] text-ink-2">{t('push.offlineBody')}</p>
		{:else}
			<form class="mt-4 flex flex-col gap-2 sm:flex-row" onsubmit={sendLink}>
				<label class="flex-1">
					<span class="sr-only">{t('account.email')}</span>
					<input type="email" autocomplete="email" inputmode="email" required bind:value={email} placeholder={t('account.email')} class="min-h-12 w-full rounded-full bg-surface px-5 outline-none placeholder:text-ink-3 focus:ring-2 focus:ring-spark-deep" />
				</label>
				<button class="squish min-h-12 rounded-full bg-ink px-5 font-semibold text-ground disabled:opacity-50" disabled={accountBusy || me.status !== 'ready'}>{t('account.send')}</button>
			</form>
		{/if}
		{#if accountMsg}<p class="mt-3 text-[15px] font-semibold {accountMsg.ok ? 'text-free-ink' : 'text-busy-ink'}" role="status">{accountMsg.text}</p>{/if}
		{#if devLink}<a class="mt-2 inline-block text-[14px] font-semibold text-spark-deep underline" href={devLink}>{t('account.devLink')}</a>{/if}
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
		<p>{t('settings.version', { v: '0.2.0' })} · chispiapp.com</p>
	</section>
</div>
