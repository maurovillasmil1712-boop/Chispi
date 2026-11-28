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
	import { me, syncMe, isWatching, setWatch } from '#lib/stores/me.svelte';
	import { live, checkin, refreshIds, minutesLeft, sourceName, type CheckinKind } from '#lib/stores/live.svelte';
	import { push, refreshPush, enablePush } from '#lib/client/push.svelte';
	import { ApiError } from '#lib/client/api';
	import { setChispiState } from '#lib/chispi/state.svelte';
	import { minutesToCharge } from '#lib/cars';
	import { t, relativeTime, formatDistance, formatDate } from '#lib/i18n/index.svelte';
	import type { Charger } from '#lib/data/types';
	import type { IconName } from '#lib/components/Icon.svelte';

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
	const operatorLine = $derived(detail?.operator ?? light?.operator ?? (light ? t(`usage.${light.usage}`) : ''));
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

	// Live status: who said it, how long ago, and when it stops counting.
	const liveNow = $derived(light && light.live !== 'nodata' ? light : null);
	const liveMeta = $derived.by(() => {
		if (!liveNow) return '';
		const left = minutesLeft(liveNow.liveExpires);
		return `${t('live.reportedBy', { who: sourceName(liveNow.liveSource, t), ago: relativeTime(liveNow.liveAt) })} · ${left > 0 ? t('live.expires', { min: left }) : t('live.expiresSoon')}`;
	});
	const LIVE_LOOK: Record<string, { cls: string; icon: IconName; title: string }> = {
		free: { cls: 'bg-free text-[#053d29]', icon: 'bolt', title: 'live.freeTitle' },
		busy: { cls: 'bg-busy text-white', icon: 'plug', title: 'live.busyTitle' },
		broken: { cls: 'bg-offline text-white', icon: 'wrench', title: 'live.brokenTitle' }
	};
	$effect(() => {
		if (id) refreshIds([id]);
	});

	// Check-ins: only when you're plausibly at the charger (if we know where you are).
	const tooFar = $derived(distance != null && distance > 2000);
	let sending = $state<CheckinKind | null>(null);
	let checkinMsg = $state<{ ok: boolean; text: string } | null>(null);
	const KINDS: { kind: CheckinKind; icon: IconName; cls: string }[] = [
		{ kind: 'plugged', icon: 'plug', cls: 'bg-busy/20 text-busy-ink' },
		{ kind: 'left', icon: 'bolt', cls: 'bg-free/25 text-free-ink' },
		{ kind: 'broken', icon: 'wrench', cls: 'bg-offline/25 text-ink' }
	];
	const EXPIRY: Record<Exclude<CheckinKind, 'broken'>, number> = { plugged: 45, left: 20 };

	async function report(kind: CheckinKind) {
		if (!detail || sending) return;
		if (!navigator.onLine) {
			checkinMsg = { ok: false, text: t('checkin.offline') };
			return;
		}
		sending = kind;
		checkinMsg = null;
		try {
			const n = await checkin(detail.id, kind);
			checkinMsg = {
				ok: true,
				text:
					n > 1
						? t('checkin.thanksNotified', { n })
						: n === 1
							? t('checkin.thanksNotifiedOne')
							: kind === 'broken'
								? t('checkin.thanksBroken')
								: t('checkin.thanks', { min: EXPIRY[kind as 'plugged' | 'left'] })
			};
			setChispiState(kind === 'broken' ? 'sad' : 'happy', { for: 1800 });
		} catch (e) {
			checkinMsg = { ok: false, text: e instanceof ApiError && e.status === 429 ? t('checkin.slowDown') : t('checkin.failed') };
		} finally {
			sending = null;
		}
	}

	// Watching: ask for alerts the first time, then remember the charger on the server.
	const watching = $derived(detail ? isWatching(detail.id) : false);
	let watchBusy = $state(false);
	let watchMsg = $state('');
	$effect(() => {
		if (me.status === 'ready') refreshPush();
	});

	async function toggleWatch() {
		if (!detail || watchBusy) return;
		watchBusy = true;
		watchMsg = '';
		try {
			if (me.status !== 'ready') await syncMe();
			if (me.status !== 'ready') {
				watchMsg = t('watch.offline');
				return;
			}
			if (watching) {
				await setWatch(detail.id, false);
				return;
			}
			const state = push.state === 'on' ? 'on' : await enablePush();
			await setWatch(detail.id, true);
			if (state === 'ios-install') watchMsg = t('watch.iosFirst');
			else if (state !== 'on') watchMsg = t('watch.needsPush');
			else setChispiState('happy', { for: 1400 });
		} catch (e) {
			watchMsg = e instanceof ApiError && e.status === 409 ? t('watch.tooMany') : t('watch.failed');
		} finally {
			watchBusy = false;
		}
	}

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
					{#if distance != null}<span class="font-semibold text-ink">{t('detail.distance', { d: formatDistance(distance) })}</span>{#if operatorLine}{' · '}{/if}{/if}{operatorLine}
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
			<section class="rounded-[var(--radius-card)] bg-surface-2 p-4" aria-live="polite">
				<div class="flex items-center gap-3">
					{#if liveNow}
						{@const look = LIVE_LOOK[liveNow.live]}
						<span class="grid h-11 w-11 shrink-0 place-items-center rounded-full {look.cls}"><Icon name={look.icon} filled={liveNow.live === 'free'} /></span>
						<div class="min-w-0">
							<p class="text-[18px] font-semibold">{t(look.title)}</p>
							<p class="text-[14px] text-ink-2">{liveMeta}</p>
							{#if liveNow.liveReports > 1}<p class="text-[13px] font-semibold text-ink-2">{t('live.reports', { n: liveNow.liveReports })}</p>{/if}
						</div>
					{:else}
						<span class="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface text-ink-3"><Icon name="clock" /></span>
						<div>
							<p class="text-[18px] font-semibold">{t('status.nodata')}</p>
							<p class="text-[14px] text-ink-2">{live.available === false ? t('live.unavailable') : t('live.nodataBody')}</p>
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
				<button
					class="squish flex min-h-16 items-center gap-3 rounded-2xl px-4 text-left {watching ? 'bg-ink text-ground' : 'bg-surface-2'}"
					aria-pressed={watching}
					disabled={watchBusy}
					onclick={toggleWatch}
				>
					<span class="grid h-10 w-10 shrink-0 place-items-center rounded-full {watching ? 'bg-spark text-spark-ink' : 'bg-surface text-ink'}"><Icon name="bell" size={20} filled={watching} /></span>
					<span class="min-w-0 flex-1">
						<span class="block font-semibold">{watching ? t('watch.on') : t('watch.off')}</span>
						<span class="block text-[13px] opacity-75">{watching ? t('watch.onBody') : push.state === 'on' || push.state === 'checking' ? t('watch.offBody') : t('watch.needsPush')}</span>
					</span>
				</button>
				{#if watchMsg}<p class="px-1 text-[14px] font-semibold text-busy-ink" role="status">{watchMsg}</p>{/if}
			</section>

			<!-- Check-in: drivers tell each other what's happening -->
			<section class="rounded-[var(--radius-card)] bg-surface-2 p-4">
				<h2 class="text-[20px]">{t('checkin.title')}</h2>
				<p class="mt-0.5 text-[14px] text-ink-2">{t('checkin.body')}</p>
				<div class="mt-3 grid grid-cols-3 gap-2">
					{#each KINDS as k (k.kind)}
						<button
							class="squish flex min-h-[92px] flex-col items-center justify-center gap-1.5 rounded-2xl bg-surface px-1.5 text-center text-[14px] leading-tight font-semibold disabled:opacity-45"
							disabled={!!sending || tooFar}
							aria-busy={sending === k.kind}
							onclick={() => report(k.kind)}
						>
							<span class="grid h-10 w-10 place-items-center rounded-full {k.cls} {sending === k.kind ? 'pulse' : ''}"><Icon name={k.icon} size={20} filled={k.kind === 'left'} /></span>
							{t(`checkin.${k.kind}`)}
						</button>
					{/each}
				</div>
				{#if tooFar && distance != null}<p class="mt-2 text-[13px] text-ink-2">{t('checkin.far', { d: formatDistance(distance) })}</p>{/if}
				{#if checkinMsg}<p class="mt-2 text-[15px] font-semibold {checkinMsg.ok ? 'text-free-ink' : 'text-busy-ink'}" role="status">{checkinMsg.text}</p>{/if}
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

<style>
	.pulse {
		animation: pulse 900ms ease-in-out infinite;
	}
	@keyframes pulse {
		50% {
			transform: scale(0.86);
		}
	}
</style>
