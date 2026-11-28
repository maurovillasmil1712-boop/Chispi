<script lang="ts">
	import { onMount } from 'svelte';
	import Chispi from '#lib/chispi/Chispi.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import SparkToggle from '#lib/components/SparkToggle.svelte';
	import RuleEditor from '#lib/alerts/RuleEditor.svelte';
	import { coverage, typesOf } from '#lib/alerts/rules';
	import { me, syncMe, setWatch, patchDevice, updateRule, pausedNow, type Rule } from '#lib/stores/me.svelte';
	import { favourites } from '#lib/stores/favourites.svelte';
	import { data, loadChargers, findMapCharger } from '#lib/stores/chargers.svelte';
	import { refreshIds } from '#lib/stores/live.svelte';
	import { env, settings } from '#lib/stores/settings.svelte';
	import { push, refreshPush, enablePush, disablePush, sendTestPush } from '#lib/client/push.svelte';
	import { setChispiState } from '#lib/chispi/state.svelte';
	import { ApiError } from '#lib/client/api';
	import { t, relativeTime } from '#lib/i18n/index.svelte';

	onMount(async () => {
		loadChargers();
		setChispiState('idle');
		await syncMe();
		await refreshPush();
		refreshIds(mine);
	});

	// Your chargers: everything you favourited or watch, watched ones first.
	const mine = $derived([...new Set([...me.watches, ...favourites.ids])]);
	const rows = $derived(
		mine
			.map((id) => ({ id, c: data.status === 'ready' ? findMapCharger(id) : null, on: me.watches.includes(id) }))
			.sort((a, b) => Number(b.on) - Number(a.on))
	);
	const ready = $derived(me.status === 'ready');
	const paused = $derived(pausedNow());
	const overall = $derived(push.state !== 'on' ? 'off' : paused ? 'paused' : 'on');

	let toast = $state<{ ok: boolean; text: string } | null>(null);
	let toastTimer: ReturnType<typeof setTimeout>;
	function say(ok: boolean, text: string) {
		toast = { ok, text };
		clearTimeout(toastTimer);
		toastTimer = setTimeout(() => (toast = null), 4200);
	}

	async function turnOn() {
		const s = await enablePush();
		if (s === 'on') {
			setChispiState('happy', { for: 1800 });
			say(true, t('onboarding.notificationsOn'));
		} else if (push.error) say(false, t('push.failed', { msg: push.error }));
	}

	async function test() {
		try {
			const r = await sendTestPush();
			say(r.sent > 0, r.sent > 0 ? t('push.testSent') : t('push.testFailed'));
		} catch {
			say(false, t('push.testFailed'));
		}
	}

	async function toggleWatch(id: string, on: boolean) {
		try {
			await setWatch(id, on);
			if (on && push.state !== 'on') turnOn();
		} catch (e) {
			say(false, e instanceof ApiError && e.status === 409 ? t('watch.tooMany') : t('watch.failed'));
		}
	}

	// Area rules
	let editorOpen = $state(false);
	let editing = $state<Rule | null>(null);
	function openRule(r: Rule | null) {
		editing = r;
		editorOpen = true;
	}
	function ruleText(r: Rule) {
		const parts = [t('alerts.ruleWithin', { km: r.radiusKm, place: r.label ?? t('alerts.thisSpot') })];
		parts.push(r.minKw ? t('filters.kwAtLeast', { kw: r.minKw }) : t('alerts.anyKw'));
		parts.push(r.connectorMask ? typesOf(r.connectorMask).map((c) => t(`connectors.${c}`)).join(', ') : t('alerts.anyConn'));
		return parts;
	}
	async function toggleRule(r: Rule, enabled: boolean) {
		try {
			await updateRule(r.id, { ...r, enabled });
		} catch {
			say(false, t('alerts.ruleFailed'));
		}
	}

	// Quiet hours, hourly cap, snooze
	const hhmm = (m: number | null) => (m == null ? '' : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
	const toMin = (v: string) => {
		const [h, m] = v.split(':').map(Number);
		return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
	};
	const quietOn = $derived(me.quietStart != null && me.quietEnd != null);
	function save(p: Parameters<typeof patchDevice>[0]) {
		patchDevice(p).catch(() => say(false, t('watch.failed')));
	}
	let capTimer: ReturnType<typeof setTimeout>;
	function bumpCap(d: number) {
		me.maxPerHour = Math.min(10, Math.max(1, me.maxPerHour + d));
		clearTimeout(capTimer);
		capTimer = setTimeout(() => save({ maxPerHour: me.maxPerHour }), 600);
	}
	function pauseFor(hours: number | 'tomorrow') {
		let until: Date;
		if (hours === 'tomorrow') {
			until = new Date();
			until.setDate(until.getDate() + 1);
			until.setHours(8, 0, 0, 0);
		} else until = new Date(Date.now() + hours * 3600_000);
		save({ pausedUntil: until.toISOString() });
	}
	const locale = $derived(settings.locale === 'en' ? 'en-GB' : 'es-ES');
	const pausedText = $derived.by(() => {
		if (!me.pausedUntil) return '';
		const d = new Date(me.pausedUntil);
		const time = d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
		return d.toDateString() === new Date().toDateString() ? t('alerts.pausedUntil', { time }) : t('alerts.pausedUntilTomorrow', { time });
	});
</script>

<header class="flex items-center justify-between pt-3 pb-4">
	<h1 class="text-[38px]">{t('alerts.title')}</h1>
	{#if ready}
		<span class="flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-bold {overall === 'on' ? 'bg-free text-[#053d29]' : overall === 'paused' ? 'bg-spark text-spark-ink' : 'bg-surface-2 text-ink-2'}">
			<Icon name={overall === 'paused' ? 'pause' : 'bell'} size={14} filled />{t(`alerts.${overall}`)}
		</span>
	{/if}
</header>

<div class="flex flex-col gap-4">
	<!-- 1. Can this device receive alerts? -->
	{#if me.status === 'offline' || me.status === 'unavailable'}
		<section class="flex items-start gap-3 rounded-[32px] bg-surface-2 p-5">
			<div class="shrink-0"><Chispi mood="sad" size={64} /></div>
			<div>
				<h2 class="text-[22px]">{t('push.offlineTitle')}</h2>
				<p class="mt-1 text-[15px] text-ink-2">{t('push.offlineBody')}</p>
				<button class="squish mt-3 min-h-11 rounded-full bg-ink px-5 font-semibold text-ground" onclick={() => syncMe().then(refreshPush)}>{t('map.retry')}</button>
			</div>
		</section>
	{:else if push.state === 'ios-install'}
		<section class="rounded-[32px] bg-ink p-5 text-ground">
			<div class="flex items-start gap-3">
				<div class="shrink-0"><Chispi mood="idle" size={70} /></div>
				<div>
					<h2 class="text-[22px]">{t('alerts.iosTitle')}</h2>
					<p class="mt-1 text-[15px] opacity-80">{t('alerts.iosBody')}</p>
				</div>
			</div>
			<ol class="mt-4 flex flex-col gap-2">
				<li class="flex items-center gap-3 rounded-2xl bg-ground/10 p-3"><span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-spark text-spark-ink"><Icon name="share" size={20} /></span>{t('alerts.ios1')}</li>
				<li class="flex items-center gap-3 rounded-2xl bg-ground/10 p-3"><span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-spark text-spark-ink"><Icon name="plus" size={20} /></span>{t('alerts.ios2')}</li>
				<li class="flex items-center gap-3 rounded-2xl bg-ground/10 p-3"><span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-spark text-spark-ink"><Icon name="bolt" size={20} filled /></span>{t('alerts.ios3')}</li>
			</ol>
		</section>
	{:else if push.state === 'on'}
		<section class="rounded-[32px] bg-surface-2 p-5">
			<div class="flex items-center gap-3">
				<span class="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-free text-[#053d29]"><Icon name="bell" filled /></span>
				<div class="flex-1">
					<h2 class="text-[22px]">{t('push.onTitle')}</h2>
					<p class="text-[14px] text-ink-2">{t('push.onBody')}</p>
				</div>
			</div>
			<div class="mt-4 flex flex-wrap items-center gap-2">
				<button class="squish min-h-11 rounded-full bg-ink px-5 font-semibold text-ground" onclick={test}>{t('push.test')}</button>
				<button class="squish min-h-11 rounded-full px-3 text-[15px] font-semibold text-ink-2 underline" disabled={push.busy} onclick={disablePush}>{t('push.disable')}</button>
			</div>
		</section>
	{:else if push.state === 'ask' || push.state === 'off'}
		<section class="flex flex-col items-center rounded-[32px] bg-spark px-6 pt-6 pb-6 text-center text-spark-ink">
			<Chispi mood="wave" size={120} />
			<h2 class="mt-2 text-[26px]">{t('push.askTitle')}</h2>
			<p class="mt-1 max-w-[24rem] text-[16px] opacity-85">{t('push.askBody')}</p>
			<button class="squish mt-4 flex min-h-14 items-center gap-2 rounded-full bg-ink px-7 font-semibold text-ground disabled:opacity-60" disabled={push.busy} onclick={turnOn}>
				<Icon name="bell" size={20} />{t('push.enable')}
			</button>
		</section>
	{:else if push.state === 'denied' || push.state === 'unsupported' || push.state === 'unconfigured'}
		{@const key = push.state}
		<section class="flex items-start gap-3 rounded-[32px] bg-surface-2 p-5">
			<span class="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-surface text-ink-2"><Icon name="info" /></span>
			<div>
				<h2 class="text-[22px]">{t(`push.${key}Title`)}</h2>
				<p class="mt-1 text-[15px] text-ink-2">{t(`push.${key}Body`)}</p>
			</div>
		</section>
	{:else}
		<section class="h-[132px] animate-pulse rounded-[32px] bg-surface-2" aria-busy="true"></section>
	{/if}

	<!-- 2. Specific chargers -->
	<section class="rounded-[32px] bg-surface-2 p-5">
		<h2 class="text-[22px]">{t('alerts.yourChargers')}</h2>
		{#if rows.length}
			<p class="text-[14px] text-ink-2">{t('alerts.yourChargersBody')}</p>
			<ul class="mt-3 flex flex-col gap-2">
				{#each rows as { id, c, on } (id)}
					<li class="flex items-center gap-3 rounded-2xl bg-surface p-3">
						<a class="flex min-w-0 flex-1 items-center gap-3" href="/cargador/{encodeURIComponent(id)}">
							<span class="grid h-12 w-12 shrink-0 place-items-center rounded-2xl {c?.live === 'free' ? 'bg-free text-[#053d29]' : c?.live === 'busy' ? 'bg-busy text-white' : (c?.maxKw ?? 0) >= 50 ? 'bg-spark text-spark-ink' : 'bg-surface-2'}">
								<span class="font-display text-[17px] leading-none font-bold tabular">{c?.maxKw ? Math.round(c.maxKw) : '–'}</span>
							</span>
							<span class="min-w-0">
								<span class="block truncate font-semibold">{c?.name ?? id}</span>
								<span class="block truncate text-[13px] text-ink-2">
									{#if c && c.live !== 'nodata'}{t(`live.${c.live}Short`, { ago: relativeTime(c.liveAt) })}{:else}{c?.operator ?? t('status.nodata')}{/if}
								</span>
							</span>
						</a>
						<SparkToggle checked={on} disabled={!ready} label={t('alerts.watchToggle', { name: c?.name ?? id })} onchange={(v) => toggleWatch(id, v)} />
					</li>
				{/each}
			</ul>
		{:else}
			<div class="flex flex-col items-center px-2 pt-2 text-center">
				<Chispi mood="sleepy" size={110} />
				<p class="mt-2 text-[18px] font-semibold">{t('alerts.empty')}</p>
				<p class="mt-1 max-w-[24rem] text-[15px] text-ink-2">{t('alerts.emptyBody')}</p>
				<a class="squish mt-3 flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 font-semibold text-ground" href="/"><Icon name="map" size={18} />{t('nav.map')}</a>
			</div>
		{/if}
	</section>

	<!-- 3. Area rules -->
	<section class="rounded-[32px] bg-surface-2 p-5">
		<div class="flex items-start justify-between gap-3">
			<div>
				<h2 class="text-[22px]">{t('alerts.rules')}</h2>
				<p class="text-[14px] text-ink-2">{t('alerts.rulesBody')}</p>
			</div>
			<button class="squish flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 font-semibold text-ground disabled:opacity-50" disabled={!ready || me.rules.length >= 10} onclick={() => openRule(null)}>
				<Icon name="plus" size={18} />{t('alerts.newRule')}
			</button>
		</div>
		{#if me.rules.length}
			<ul class="mt-3 flex flex-col gap-2">
				{#each me.rules as r (r.id)}
					{@const n = coverage(r)}
					{@const [where, kw, conn] = ruleText(r)}
					<li class="flex items-center gap-3 rounded-2xl bg-surface p-3">
						<button class="flex min-w-0 flex-1 items-center gap-3 text-left" onclick={() => openRule(r)}>
							<span class="grid h-12 w-12 shrink-0 place-items-center rounded-2xl {r.enabled ? 'bg-free/25 text-free-ink' : 'bg-surface-2 text-ink-3'}"><Icon name="pin" filled={r.enabled} /></span>
							<span class="min-w-0">
								<span class="block font-semibold">{where}</span>
								<span class="block text-[13px] text-ink-2">{kw} · {conn}{#if n != null} · {n === 1 ? t('alerts.coversOne') : t('alerts.covers', { n })}{/if}</span>
							</span>
						</button>
						<SparkToggle checked={r.enabled} label={t('alerts.ruleToggle')} onchange={(v) => toggleRule(r, v)} />
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<!-- 4. When -->
	<section class="rounded-[32px] bg-surface-2 p-5">
		<h2 class="text-[22px]">{t('alerts.when')}</h2>

		<div class="mt-3 rounded-2xl bg-surface p-4">
			<div class="flex items-center gap-3">
				<span class="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-surface-2 text-ink-2"><Icon name="moon" /></span>
				<div class="flex-1">
					<p class="font-semibold">{t('alerts.quiet')}</p>
					<p class="text-[13px] text-ink-2">{t('alerts.quietBody')}</p>
				</div>
				<SparkToggle checked={quietOn} disabled={!ready} label={t('alerts.quiet')} onchange={(v) => save(v ? { quietStart: 23 * 60, quietEnd: 8 * 60 } : { quietStart: null, quietEnd: null })} />
			</div>
			{#if quietOn}
				<div class="mt-3 grid grid-cols-2 gap-2">
					<label class="rounded-2xl bg-surface-2 px-3 py-2">
						<span class="block text-[12px] font-semibold text-ink-2">{t('alerts.from')}</span>
						<input type="time" class="w-full bg-transparent font-display text-[19px] font-bold tabular outline-none" value={hhmm(me.quietStart)} onchange={(e) => save({ quietStart: toMin(e.currentTarget.value) ?? me.quietStart })} />
					</label>
					<label class="rounded-2xl bg-surface-2 px-3 py-2">
						<span class="block text-[12px] font-semibold text-ink-2">{t('alerts.to')}</span>
						<input type="time" class="w-full bg-transparent font-display text-[19px] font-bold tabular outline-none" value={hhmm(me.quietEnd)} onchange={(e) => save({ quietEnd: toMin(e.currentTarget.value) ?? me.quietEnd })} />
					</label>
				</div>
			{/if}
		</div>

		<div class="mt-2 flex items-center gap-3 rounded-2xl bg-surface p-4">
			<span class="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-surface-2 text-ink-2"><Icon name="bell" /></span>
			<p class="flex-1 leading-tight font-semibold">{t('alerts.maxLabel')}</p>
			<div class="flex items-center gap-1 rounded-full bg-surface-2 p-1">
				<button class="squish grid h-10 w-10 place-items-center rounded-full bg-surface disabled:opacity-40" aria-label={t('alerts.less')} disabled={!ready || me.maxPerHour <= 1} onclick={() => bumpCap(-1)}><Icon name="minus" size={18} /></button>
				<span class="w-8 text-center font-display text-[22px] font-bold tabular" aria-live="polite">{me.maxPerHour}</span>
				<button class="squish grid h-10 w-10 place-items-center rounded-full bg-surface disabled:opacity-40" aria-label={t('alerts.more')} disabled={!ready || me.maxPerHour >= 10} onclick={() => bumpCap(1)}><Icon name="plus" size={18} /></button>
			</div>
		</div>

		<div class="mt-2 rounded-2xl bg-surface p-4">
			<div class="flex items-center gap-3">
				<span class="grid h-11 w-11 shrink-0 place-items-center rounded-2xl {paused ? 'bg-spark text-spark-ink' : 'bg-surface-2 text-ink-2'}"><Icon name="pause" filled={paused} /></span>
				<p class="flex-1 font-semibold">{paused ? pausedText : t('alerts.pause')}</p>
				{#if paused}
					<button class="squish min-h-11 rounded-full bg-ink px-4 font-semibold text-ground" onclick={() => save({ pausedUntil: null })}>{t('alerts.resume')}</button>
				{/if}
			</div>
			{#if !paused}
				<div class="mt-3 grid grid-cols-3 gap-2">
					<button class="squish min-h-11 rounded-full bg-surface-2 text-[15px] font-semibold disabled:opacity-50" disabled={!ready} onclick={() => pauseFor(1)}>{t('alerts.pause1h')}</button>
					<button class="squish min-h-11 rounded-full bg-surface-2 text-[15px] font-semibold disabled:opacity-50" disabled={!ready} onclick={() => pauseFor(3)}>{t('alerts.pause3h')}</button>
					<button class="squish min-h-11 rounded-full bg-surface-2 text-[15px] font-semibold disabled:opacity-50" disabled={!ready} onclick={() => pauseFor('tomorrow')}>{t('alerts.pauseTomorrow')}</button>
				</div>
			{/if}
		</div>
	</section>

	{#if env.ios && !env.standalone && push.state !== 'ios-install'}
		<p class="px-2 text-center text-[13px] text-ink-3">{t('alerts.iosBody')}</p>
	{/if}
</div>

{#if toast}
	<div class="toast fixed inset-x-0 bottom-28 z-40 flex justify-center px-4" role="status">
		<p class="rounded-full px-5 py-3 font-semibold shadow-lg {toast.ok ? 'bg-ink text-ground' : 'bg-busy text-white'}">{toast.text}</p>
	</div>
{/if}

<RuleEditor open={editorOpen} rule={editing} onclose={() => (editorOpen = false)} />

<style>
	.toast p {
		animation: toast-in 360ms var(--ease-spring);
	}
	@keyframes toast-in {
		from {
			transform: translateY(16px) scale(0.96);
			opacity: 0;
		}
	}
	input[type='time']::-webkit-calendar-picker-indicator {
		opacity: 0.5;
	}
</style>
