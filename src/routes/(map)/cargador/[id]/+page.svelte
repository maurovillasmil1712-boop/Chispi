<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import Sheet from '#lib/components/Sheet.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import HeartBolt from '#lib/components/HeartBolt.svelte';
	import Chispi from '#lib/chispi/Chispi.svelte';
	import { loadDetail, findMapCharger, data, distanceM } from '#lib/stores/chargers.svelte';
	import { currentVariant, garage } from '#lib/stores/garage.svelte';
	import { location } from '#lib/stores/location.svelte';
	import { isFavourite, toggleFavourite } from '#lib/stores/favourites.svelte';
	import { minutesToCharge } from '#lib/cars';
	import { t, relativeTime, formatDistance, formatDate } from '#lib/i18n/index.svelte';
	import type { Charger } from '#lib/data/types';

	const id = $derived(decodeURIComponent(page.params.id ?? ''));
	let detail = $state<Charger | null>(null);
	let status = $state<'loading' | 'ready' | 'missing'>('loading');
	let snap = $state(0);

	$effect(() => {
		const current = id;
		status = 'loading';
		detail = null;
		loadDetail(current)
			.then((c) => {
				if (current !== id) return;
				detail = c;
				status = c ? 'ready' : 'missing';
			})
			.catch(() => (status = 'missing'));
	});

	const light = $derived(data.status === 'ready' ? findMapCharger(id) : null);
	const vt = $derived(`ch-${id.replace(/[^a-z0-9]/gi, '')}`);
	const variant = $derived(currentVariant());
	const carTypes = $derived(variant.kind === 'phev' ? ['TYPE2', 'CCS2'] : variant.connectors);
	const compatible = $derived(detail ? detail.connectors.some((c) => (carTypes as string[]).includes(c.type)) : null);
	const bestKw = $derived.by(() => {
		if (!detail) return null;
		const fits = detail.connectors.filter((c) => (carTypes as string[]).includes(c.type) && c.kw);
		return fits.length ? Math.max(...fits.map((c) => c.kw!)) : null;
	});
	const mins = $derived(bestKw ? minutesToCharge(variant, bestKw, garage.battery) : null);
	const distance = $derived(detail && location.lat != null ? distanceM(location.lat, location.lng!, detail.lat, detail.lng) : null);
	const ocmId = $derived(detail?.sourceIds.find((s) => s.startsWith('ocm:'))?.slice(4));
	const liveSource = $derived(light?.liveSource);

	function close() {
		goto('/');
	}
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && close()} />

<Sheet snaps={[0.66, 0.92]} bind:snap bottomOffset={0} label={detail?.name ?? t('detail.loading')} vtName="detail-sheet" z={45}>
	{#snippet header()}
		<div class="flex items-start gap-3 px-5 pb-2">
			<div class="min-w-0 flex-1">
				<h1 class="text-[28px] leading-[1.05]" style="view-transition-name:{vt}-title">{detail?.name ?? light?.name ?? t('detail.loading')}</h1>
				<p class="mt-1 text-[15px] text-ink-2">
					{#if distance != null}<span class="font-semibold text-ink">{t('detail.distance', { d: formatDistance(distance) })}</span> · {/if}{detail?.operator ?? light?.operator ?? ''}
				</p>
			</div>
			<button class="squish grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface-2" aria-label={t('detail.close')} onclick={close}><Icon name="close" /></button>
		</div>
	{/snippet}

	{#if status === 'missing'}
		<div class="flex flex-col items-center px-6 py-8 text-center">
			<Chispi mood="sad" size={110} />
			<p class="mt-2 text-[17px] font-semibold">{t('detail.notFound')}</p>
		</div>
	{:else if detail}
		<div class="flex flex-col gap-3 px-4 pb-28">
			{#if detail.address || detail.town}
				<p class="px-1 text-[15px] text-ink-2">{[detail.address, detail.postcode, detail.town].filter(Boolean).join(', ')}</p>
			{/if}

			<!-- Status: always with source and age -->
			<section class="rounded-[var(--radius-card)] bg-surface-2 p-4" aria-label={t('status.nodata')}>
				<div class="flex items-center gap-3">
					{#if light?.live === 'free'}
						<span class="grid h-11 w-11 place-items-center rounded-full bg-free text-[#053d29]"><Icon name="bolt" filled /></span>
						<div>
							<p class="text-[18px] font-semibold">{t('status.free')}</p>
							<p class="text-[14px] text-ink-2">{t('status.source', { source: liveSource ?? '' })} · {relativeTime(light.liveAt)}</p>
						</div>
					{:else}
						<span class="grid h-11 w-11 place-items-center rounded-full bg-surface text-ink-3"><Icon name="clock" /></span>
						<div>
							<p class="text-[18px] font-semibold">{t('status.nodata')}</p>
							<p class="text-[14px] text-ink-2">{t('map.liveSoon')}</p>
						</div>
					{/if}
				</div>
				<div class="mt-3 flex items-center gap-3 rounded-2xl bg-surface p-3">
					<span class="grid h-9 w-9 shrink-0 place-items-center rounded-full {detail.condition === 'operational' ? 'bg-free/20 text-free-ink' : detail.condition === 'broken' ? 'bg-offline text-white' : 'bg-surface-2 text-ink-3'}">
						<Icon name={detail.condition === 'operational' ? 'check' : detail.condition === 'broken' ? 'wrench' : 'info'} size={20} />
					</span>
					<div class="min-w-0">
						<p class="font-semibold">{t(`status.${detail.condition}`)}</p>
						<p class="text-[13px] text-ink-2">
							{t('status.staticNote', { source: 'Open Charge Map' })}
							{t('status.verified', { ago: relativeTime(detail.verifiedAt ?? detail.updatedAt) })}.
						</p>
					</div>
				</div>
			</section>

			<!-- Connectors -->
			<section class="rounded-[var(--radius-card)] bg-surface-2 p-4">
				<div class="flex items-baseline justify-between">
					<h2 class="text-[20px]">{t('detail.connectors')}</h2>
					{#if detail.points}<span class="text-[14px] text-ink-2">{detail.points === 1 ? t('detail.pointsOne') : t('detail.points', { n: detail.points })}</span>{/if}
				</div>
				<ul class="mt-3 flex flex-col gap-2">
					{#each detail.connectors as c, i (i)}
						{@const fits = (carTypes as string[]).includes(c.type)}
						<li class="flex items-center gap-3 rounded-2xl bg-surface p-3">
							<span class="grid h-10 w-10 place-items-center rounded-xl {fits ? 'bg-spark text-spark-ink' : 'bg-surface-2 text-ink-3'}"><Icon name="plug" size={20} /></span>
							<span class="flex-1 font-semibold">{t(`connectors.${c.type}`)} <span class="font-normal text-ink-2">× {c.qty}</span></span>
							<span class="font-display text-[20px] font-bold tabular">{c.kw ?? '–'}<span class="text-[13px] font-semibold text-ink-2"> kW</span></span>
						</li>
					{/each}
				</ul>
				{#if compatible != null}
					<p class="mt-3 flex items-center gap-2 text-[15px] font-semibold {compatible ? 'text-free-ink' : 'text-busy-ink'}">
						<Icon name={compatible ? 'check' : 'info'} size={20} />
						{compatible ? t('detail.compatible') : t('detail.notCompatible')}
						{#if mins != null && compatible}<span class="font-normal text-ink-2">· {t('detail.timeTo80', { min: mins })} {t('detail.fromPct', { pct: garage.battery })}</span>{/if}
					</p>
				{/if}
			</section>

			<!-- Price and access -->
			<section class="grid grid-cols-2 gap-3">
				<div class="rounded-[var(--radius-card)] bg-surface-2 p-4">
					<p class="flex items-center gap-1.5 text-[14px] font-semibold text-ink-2"><Icon name="euro" size={18} />{t('detail.price')}</p>
					<p class="mt-1 font-semibold">{detail.cost ?? t('detail.priceUnknown')}</p>
				</div>
				<div class="rounded-[var(--radius-card)] bg-surface-2 p-4">
					<p class="flex items-center gap-1.5 text-[14px] font-semibold text-ink-2"><Icon name="lock" size={18} />{t('detail.access')}</p>
					<p class="mt-1 font-semibold">{t(`usage.${detail.usage}`)}</p>
				</div>
			</section>

			<!-- Actions -->
			<section class="flex flex-col gap-2">
				<div class="flex gap-2">
					<a class="squish flex min-h-14 flex-1 items-center justify-center gap-2 rounded-full bg-ink font-semibold text-ground" href="https://www.google.com/maps/dir/?api=1&destination={detail.lat},{detail.lng}" target="_blank" rel="noopener">
						<Icon name="route" size={22} />{t('detail.google')}
					</a>
					<a class="squish flex min-h-14 flex-1 items-center justify-center gap-2 rounded-full bg-surface-2 font-semibold" href="https://maps.apple.com/?daddr={detail.lat},{detail.lng}" target="_blank" rel="noopener">
						{t('detail.apple')}
					</a>
					<HeartBolt on={isFavourite(detail.id)} label={isFavourite(detail.id) ? t('detail.unfavourite') : t('detail.favourite')} onclick={() => toggleFavourite(detail!.id)} />
				</div>
				<button class="flex min-h-14 items-center justify-between gap-2 rounded-2xl bg-surface-2 px-4 text-left font-semibold opacity-70" aria-disabled="true">
					<span class="flex items-center gap-2"><Icon name="eye" size={22} />{t('detail.watch')}</span>
					<span class="text-[13px] font-semibold text-ink-2">{t('detail.watchSoon')}</span>
				</button>
				<button class="flex min-h-14 items-center justify-between gap-2 rounded-2xl bg-surface-2 px-4 text-left font-semibold opacity-70" aria-disabled="true">
					<span class="flex items-center gap-2"><Icon name="check" size={22} />{t('detail.checkin')}</span>
					<span class="text-[13px] font-semibold text-ink-2">{t('detail.checkinSoon')}</span>
				</button>
			</section>

			<p class="px-1 pt-1 text-[13px] text-ink-3">
				{#if ocmId}
					<a class="underline" href="https://openchargemap.org/site/poi/details/{ocmId}" target="_blank" rel="noopener">{t('detail.report', { source: 'Open Charge Map', licence: 'CC BY 4.0' })}</a>
				{:else}
					{t('detail.report', { source: 'Open Charge Map', licence: 'CC BY 4.0' })}
				{/if}
				{#if data.sources[0]?.exportedAt} · {formatDate(data.sources[0].exportedAt)}{/if}
			</p>
		</div>
	{:else}
		<div class="flex justify-center py-10"><Chispi mood="searching" size={90} /></div>
	{/if}
</Sheet>
