<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import MapView from '#lib/map/MapView.svelte';
	import Sheet from '#lib/components/Sheet.svelte';
	import Chip from '#lib/components/Chip.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import ChargerCard from '#lib/components/ChargerCard.svelte';
	import FilterPanel from '#lib/components/FilterPanel.svelte';
	import TabBar from '#lib/components/TabBar.svelte';
	import Chispi from '#lib/chispi/Chispi.svelte';
	import CarCharacter from '#lib/cars/CarCharacter.svelte';
	import { chispi, setChispiState } from '#lib/chispi/state.svelte';
	import { data, loadChargers, retryChargers, matchesFilters, distanceM, type MapCharger } from '#lib/stores/chargers.svelte';
	import { filters, activeFilterCount } from '#lib/stores/filters.svelte';
	import { garage, currentModel, currentVariant } from '#lib/stores/garage.svelte';
	import { settings, isDark, firstOpenToday } from '#lib/stores/settings.svelte';
	import { location, locate, MADRID } from '#lib/stores/location.svelte';
	import { live, watchBox, onFreed, applyStatuses } from '#lib/stores/live.svelte';
	import { rememberView } from '#lib/stores/view.svelte';
	import { me } from '#lib/stores/me.svelte';
	import { isFavourite } from '#lib/stores/favourites.svelte';
	import { CONNECTOR_BITS, type ConnectorType } from '#lib/data/types';
	import { t } from '#lib/i18n/index.svelte';

	let { children } = $props();

	let mapView: MapView | undefined = $state();
	let view = $state<{ bounds: [number, number, number, number]; center: { lat: number; lng: number }; zoom: number } | null>(null);
	let snap = $state(0);
	let filtersOpen = $state(false);
	let tilesError = $state(false);
	let bubble = $state('');
	let showBubble = $state(false);
	let simulated = $state(false);
	let driving = $state<{ from: { x: number; y: number }; to: { x: number; y: number }; key: number } | null>(null);

	const TABBAR = 76;
	const selectedId = $derived(page.params.id ? decodeURIComponent(page.params.id) : null);

	onMount(() => {
		if (!settings.onboarded) {
			goto('/bienvenida', { replaceState: true });
			return;
		}
		if (firstOpenToday()) setChispiState('wave', { for: 2600, then: 'searching' });
		else setChispiState('searching');
		loadChargers();
		if (settings.location === 'granted') locate().then((ok) => ok && location.lat && mapView?.flyTo(location.lat, location.lng!, 13.5));
		// A charger on screen goes from in use to free while you look: celebrate it.
		return onFreed((c) => celebrate(c));
	});

	function onView(v: { bounds: [number, number, number, number]; center: { lat: number; lng: number }; zoom: number }) {
		view = v;
		watchBox(v.bounds);
		rememberView(v.center.lat, v.center.lng, v.zoom);
	}

	const variant = $derived(currentVariant());
	const model = $derived(currentModel());
	const carConnectors = $derived<ConnectorType[]>(variant.kind === 'phev' ? ['TYPE2'] : variant.connectors);
	const carMask = $derived(carConnectors.reduce((m, c) => m | CONNECTOR_BITS[c], 0));
	const myCarActive = $derived(filters.connectors.length > 0 && filters.connectors.length === carConnectors.length && carConnectors.every((c) => filters.connectors.includes(c)));

	const filtered = $derived(data.all.filter(matchesFilters));

	const origin = $derived.by(() => {
		if (location.lat != null && location.lng != null && view) {
			const [w, s, e, n] = view.bounds;
			if (location.lng >= w && location.lng <= e && location.lat >= s && location.lat <= n) return { lat: location.lat, lng: location.lng, me: true };
		}
		return view ? { ...view.center, me: false } : null;
	});

	const inView = $derived.by(() => {
		if (!view) return [] as MapCharger[];
		const [w, s, e, n] = view.bounds;
		return filtered.filter((c) => c.lng >= w && c.lng <= e && c.lat >= s && c.lat <= n);
	});

	const list = $derived.by(() => {
		if (!origin) return [];
		return inView
			.map((c) => ({ c, d: distanceM(origin.lat, origin.lng, c.lat, c.lng) }))
			.sort((a, b) => a.d - b.d)
			.slice(0, 40);
	});

	// Chispi reacts to what the map finds.
	let lastCount = -1;
	$effect(() => {
		const status = data.status;
		const n = inView.length;
		if (status === 'error') {
			setChispiState('sad');
			say(t('map.error'));
			return;
		}
		if (status !== 'ready' || !view) return;
		if (n === lastCount) return;
		const first = lastCount === -1;
		lastCount = n;
		if (n === 0) {
			setChispiState('sleepy');
			say(t('map.none'));
		} else {
			if (chispi.state !== 'wave') setChispiState(first ? 'happy' : 'idle', first ? { for: 1800 } : {});
			say(n === 1 ? t('map.countOne') : t('map.count', { n: n.toLocaleString(settings.locale) }));
		}
	});

	let bubbleTimer: ReturnType<typeof setTimeout>;
	function say(msg: string) {
		bubble = msg;
		showBubble = true;
		clearTimeout(bubbleTimer);
		bubbleTimer = setTimeout(() => (showBubble = false), 3600);
	}

	function toggleConnector(c: ConnectorType) {
		filters.connectors = filters.connectors.includes(c) ? filters.connectors.filter((x) => x !== c) : [...filters.connectors, c];
	}
	function toggleMyCar() {
		filters.connectors = myCarActive ? [] : [...carConnectors];
	}
	function cycleKw() {
		const steps = [0, 22, 50, 150];
		filters.minKw = steps[(steps.indexOf(filters.minKw) + 1) % steps.length] ?? 0;
	}

	async function nearMe() {
		setChispiState('searching');
		const ok = await locate();
		if (ok && location.lat != null) {
			mapView?.flyTo(location.lat, location.lng!, 14);
			say(t('onboarding.locationOk'));
		} else {
			setChispiState('idle');
			say(t('onboarding.locationDenied'));
		}
	}

	function select(id: string) {
		goto(`/cargador/${encodeURIComponent(id)}`);
	}

	// Fly to a charger opened from the list or a deep link.
	$effect(() => {
		const id = selectedId;
		if (!id || data.status !== 'ready') return;
		const c = data.all.find((x) => x.id === id);
		if (c) mapView?.flyTo(c.lat, c.lng);
	});

	/** The "charger freed" moment: sparks on the marker, Chispi cheers, your car drives over. */
	function celebrate(target: MapCharger) {
		if (!mapView || !view) return;
		const [w, s, e, n] = view.bounds;
		if (target.lng < w || target.lng > e || target.lat < s || target.lat > n) return;
		mapView.burst(target.id);
		setChispiState('happy', { for: 2600 });
		say(t('live.freedSay', { name: target.name }));
		const to = mapView.project(target.lat, target.lng);
		const from = location.lat != null ? mapView.project(location.lat, location.lng!) : null;
		if (to) driving = { from: from ?? { x: 40, y: window.innerHeight - 260 }, to, key: Date.now() };
	}

	/** Dev only: pretend a driver reported the nearest charger busy, then free. */
	function simulateFreed() {
		const target = list.find((x) => x.c.condition === 'operational')?.c;
		if (!target) return;
		const now = Date.now();
		const status = (s: 'busy' | 'free', ago: number) => ({
			id: target.id,
			status: s,
			source: 'simulation',
			reportedAt: new Date(now - ago).toISOString(),
			expiresAt: new Date(now + 20 * 60_000).toISOString(),
			reports: 1
		});
		applyStatuses([status('busy', 60_000)]);
		simulated = true;
		setTimeout(() => applyStatuses([status('free', 0)]), 80);
	}

	function driveArc(node: HTMLElement, d: { from: { x: number; y: number }; to: { x: number; y: number } }) {
		const steps = 14;
		const cx = (d.from.x + d.to.x) / 2;
		const cy = Math.min(d.from.y, d.to.y) - 120;
		const frames: Keyframe[] = [];
		for (let i = 0; i <= steps; i++) {
			const p = i / steps;
			const x = (1 - p) ** 2 * d.from.x + 2 * (1 - p) * p * cx + p ** 2 * d.to.x - 45;
			const y = (1 - p) ** 2 * d.from.y + 2 * (1 - p) * p * cy + p ** 2 * d.to.y - 70;
			frames.push({ transform: `translate(${x}px, ${y}px) scaleX(${d.to.x < d.from.x ? -1 : 1})`, opacity: i === steps ? 0 : 1 });
		}
		const a = node.animate(frames, { duration: 1400, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'forwards' });
		a.onfinish = () => (driving = null);
	}
</script>

<div class="fixed inset-0 overflow-hidden bg-ground">
	<MapView
		bind:this={mapView}
		chargers={filtered}
		{selectedId}
		user={location.lat != null ? { lat: location.lat, lng: location.lng! } : null}
		dark={isDark()}
		carBody={model.body}
		carColor={garage.color}
		center={MADRID}
		bottomPadding={300}
		onselect={select}
		onview={onView}
		ontileerror={() => (tilesError = true)}
	/>

	<!-- Top: wordmark + filter chips -->
	<header class="safe-top pointer-events-none absolute inset-x-0 top-0 z-20">
		<div class="chips pointer-events-auto flex gap-2 overflow-x-auto px-4 pb-2" role="toolbar" aria-label={t('filters.title')}>
			<Chip active={activeFilterCount() > 0} onclick={() => (filtersOpen = true)} haspopup>
				<Icon name="filter" size={18} />
				{t('filters.title')}{#if activeFilterCount() > 0}<span class="tabular">· {activeFilterCount()}</span>{/if}
			</Chip>
			<Chip active={myCarActive} onclick={toggleMyCar}><Icon name="car" size={18} />{t('filters.myCar')}</Chip>
			<Chip active={filters.connectors.includes('CCS2')} onclick={() => toggleConnector('CCS2')}>CCS2</Chip>
			<Chip active={filters.connectors.includes('TYPE2')} onclick={() => toggleConnector('TYPE2')}>{t('connectors.TYPE2')}</Chip>
			<Chip active={filters.minKw > 0} onclick={cycleKw}><Icon name="bolt" size={18} />{filters.minKw ? t('filters.kwAtLeast', { kw: filters.minKw }) : t('filters.minKw')}</Chip>
			<Chip active={filters.freeOnly} onclick={() => (filters.freeOnly = !filters.freeOnly)} title={t('filters.freeOnlyNote')}><Icon name="bolt" size={18} filled={filters.freeOnly} />{t('filters.freeOnly')}</Chip>
			<Chip active={filters.operators.length > 0} onclick={() => (filtersOpen = true)} haspopup>{t('filters.operator')}</Chip>
		</div>
	</header>

	<!-- Chispi, the guide, in the corner -->
	<div class="chispi-corner pointer-events-none absolute left-2 z-20 flex items-start gap-1" style="top:calc(max(12px, env(safe-area-inset-top)) + 54px)">
		<div class="pointer-events-auto">
			<Chispi size={72} label="Chispi" />
		</div>
		<div class="bubble mt-3 max-w-[220px] rounded-2xl rounded-tl-md bg-surface px-3.5 py-2 text-[15px] font-semibold" class:show={showBubble || data.status === 'loading' || data.status === 'error'} role="status" aria-live="polite">
			{#if data.status === 'loading'}{t('map.searching')}{:else}{bubble}{/if}
			{#if data.status === 'error'}
				<button class="pointer-events-auto mt-1 block font-bold text-spark-deep underline" onclick={() => retryChargers()}>{t('map.retry')}</button>
			{/if}
		</div>
	</div>

	{#if tilesError}
		<p class="absolute inset-x-0 top-1/3 z-10 mx-auto w-fit rounded-full bg-surface px-4 py-2 text-[14px] font-semibold text-ink-2">{t('map.tilesError')}</p>
	{/if}

	<!-- Near me + dev simulation -->
	{#if import.meta.env.DEV}
		<button class="squish absolute left-4 z-20 rounded-full bg-free px-3 py-1.5 text-[12px] font-bold text-[#053d29] opacity-90" style="bottom:{TABBAR + 236}px" onclick={simulateFreed}>{t('dev.simulate')}</button>
	{/if}
	<div class="absolute right-4 z-20 flex flex-col items-end gap-3" style="bottom:{TABBAR + 226}px">
		<button class="fab squish grid h-14 w-14 place-items-center rounded-full bg-surface text-ink" aria-label={t('map.nearMe')} onclick={nearMe}>
			<Icon name="locate" size={26} filled={location.status === 'ok'} />
		</button>
	</div>

	{#if driving}
		{#key driving.key}
			<div class="pointer-events-none absolute top-0 left-0 z-20" use:driveArc={driving}>
				<CarCharacter body={model.body} color={garage.color} mood="driving" width={90} />
			</div>
		{/key}
	{/if}

	<!-- List sheet -->
	<Sheet snaps={[214, 0.5, 0.86]} bind:snap bottomOffset={TABBAR} label={t('map.listTitle')}>
		{#snippet header()}
			<div class="flex items-end justify-between px-5 pb-3">
				<div>
					<h2 class="text-[26px]">{origin?.me ? t('map.listTitle') : t('map.listTitleArea')}</h2>
					<p class="text-[15px] text-ink-2 tabular">
						{#if data.status === 'loading'}{t('map.searching')}{:else if inView.length === 1}{t('map.countOne')}{:else}{t('map.count', { n: inView.length.toLocaleString(settings.locale) })}{/if}
					</p>
				</div>
				{#if simulated}<span class="rounded-full bg-free/20 px-3 py-1 text-[13px] font-bold text-free-ink">{t('dev.simulation')}</span>{/if}
			</div>
		{/snippet}
		<div class="flex flex-col gap-2.5 px-4 pb-6">
			{#if data.status === 'ready' && list.length === 0}
				<div class="flex flex-col items-center py-6 text-center">
					<Chispi mood="sleepy" size={96} />
					{#if filters.freeOnly}
						<p class="mt-2 text-[17px] font-semibold">{t('live.noneFree')}</p>
						<p class="text-ink-2">{t('live.noneFreeHint')}</p>
						<button class="squish mt-3 min-h-11 rounded-full bg-ink px-5 font-semibold text-ground" onclick={() => (filters.freeOnly = false)}>{t('live.showAll')}</button>
					{:else}
						<p class="mt-2 text-[17px] font-semibold">{t('map.none')}</p>
						<p class="text-ink-2">{t('map.noneHint')}</p>
					{/if}
				</div>
			{/if}
			{#each list as { c, d }, i (c.id)}
				<ChargerCard {c} distance={origin?.me ? d : null} compatible={(c.mask & carMask) !== 0} href="/cargador/{encodeURIComponent(c.id)}" index={i} watched={me.watches.includes(c.id) || isFavourite(c.id)} />
			{/each}
			<p class="px-2 pt-2 text-[13px] text-ink-3">{live.available === false ? t('live.unavailable') : t('live.footer')}</p>
		</div>
	</Sheet>

	{@render children()}
</div>

<TabBar />

<FilterPanel open={filtersOpen} count={filtered.length} onclose={() => (filtersOpen = false)} />

<style>
	.chips {
		scrollbar-width: none;
		padding-top: 2px;
	}
	.chips::-webkit-scrollbar {
		display: none;
	}
	.bubble {
		opacity: 0;
		transform: translateY(-6px) scale(0.96);
		transform-origin: 0 0;
		transition:
			opacity 220ms ease,
			transform 380ms var(--ease-spring);
		box-shadow: 0 6px 18px -10px rgba(10, 19, 48, 0.5);
	}
	.bubble.show {
		opacity: 1;
		transform: none;
	}
	.fab {
		box-shadow: 0 8px 22px -10px rgba(10, 19, 48, 0.55);
	}
</style>
