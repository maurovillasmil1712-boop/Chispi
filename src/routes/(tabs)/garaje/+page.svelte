<script lang="ts">
	import CarCharacter, { type CarMood } from '#lib/cars/CarCharacter.svelte';
	import CarPicker from '#lib/components/CarPicker.svelte';
	import BatteryLiquid from '#lib/components/BatteryLiquid.svelte';
	import Chispi from '#lib/chispi/Chispi.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { garage, currentModel, currentVariant, chooseModel } from '#lib/stores/garage.svelte';
	import { minutesToCharge, rangeKm, modelName, eqFace } from '#lib/cars';
	import { t, i18n } from '#lib/i18n/index.svelte';

	const model = $derived(currentModel());
	const variant = $derived(currentVariant());
	let mood = $state<CarMood>('idle');
	const moods: CarMood[] = ['idle', 'happy', 'driving', 'plugged', 'sleeping'];
	const POWERS = [7, 11, 22, 50, 150, 350];

	const range = $derived(rangeKm(variant, garage.battery));
	const mins = $derived(minutesToCharge(variant, garage.chargerKw, garage.battery));
	const effectiveKw = $derived(garage.chargerKw > 22 ? Math.min(garage.chargerKw, variant.dcKw || 0) : Math.min(garage.chargerKw, variant.acKwOptional && garage.chargerKw >= 22 ? variant.acKwOptional : variant.acKw));
	const dcUnavailable = $derived(garage.chargerKw > 22 && !variant.dcKw);

	function fmtMins(m: number) {
		if (!Number.isFinite(m)) return '—';
		if (m < 60) return t('garage.minutes', { n: m });
		return t('garage.hours', { h: Math.floor(m / 60), m: m % 60 });
	}

	let picker: HTMLDialogElement | undefined = $state();
</script>

<header class="flex items-center justify-between pt-3 pb-4">
	<h1 class="text-[38px]">{t('garage.title')}</h1>
	<button class="squish min-h-11 rounded-full bg-surface-2 px-4 font-semibold" onclick={() => picker?.showModal()}>{t('garage.changeCar')}</button>
</header>

<!-- The car -->
<section class="stage relative overflow-hidden rounded-[32px] bg-surface-2 px-4 pt-8 pb-5">
	<div class="grid place-items-center">
		<CarCharacter body={model.body} color={garage.color} {mood} width={320} label={modelName(model, i18n.locale)} glowGrille={eqFace(model, variant)} />
	</div>
	<div class="mt-4">
		<h2 class="text-[28px]">{modelName(model, i18n.locale)}</h2>
		<p class="text-[15px] text-ink-2">{variant.name}</p>
		<div class="mt-3 flex gap-2">
			{#each model.colors as col (col)}
				<button class="squish h-9 w-9 rounded-full" style="background:{col}; box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--ink) 16%, transparent); {garage.color === col ? 'outline: 3px solid var(--ink); outline-offset: 3px;' : ''}" aria-label={col} aria-pressed={garage.color === col} onclick={() => (garage.color = col)}></button>
			{/each}
		</div>
	</div>
	<div class="moods mt-4 flex gap-2 overflow-x-auto" role="radiogroup" aria-label={t('garage.mood')}>
		{#each moods as m (m)}
			<button role="radio" aria-checked={mood === m} class="squish min-h-10 shrink-0 rounded-full px-4 text-[14px] font-semibold {mood === m ? 'bg-ink text-ground' : 'bg-surface text-ink'}" onclick={() => (mood = m)}>{t(`car.${m}`)}</button>
		{/each}
	</div>
</section>

<!-- Battery -->
<section class="mt-4 rounded-[32px] bg-surface-2 p-5">
	<h2 class="text-[26px]">{t('garage.battery')}</h2>
	<div class="mt-2 flex items-center gap-5">
		<div class="relative shrink-0 pt-16">
			<div class="absolute -top-2 left-1/2 -translate-x-1/2"><Chispi mood="charging" level={garage.battery} size={92} /></div>
			<BatteryLiquid pct={garage.battery} width={132} label="{t('garage.battery')} {garage.battery}%" />
		</div>
		<div class="flex min-w-0 flex-1 flex-col gap-4">
			<div>
				<p class="text-[14px] font-semibold text-ink-2">{t('garage.range')}</p>
				<p class="font-display text-[44px] leading-none font-bold tabular">{range ?? (variant.wltpNote ? '—' : '—')}<span class="text-[20px] font-semibold"> km</span></p>
				<p class="text-[13px] text-ink-3">{variant.wltpKm ? t('garage.rangeNote') : variant.wltpNote}</p>
			</div>
			<div>
				<p class="text-[14px] font-semibold text-ink-2">{t('garage.to80')}</p>
				<p class="font-display text-[34px] leading-none font-bold tabular">{garage.battery >= 80 ? '✓' : dcUnavailable ? '—' : fmtMins(mins)}</p>
				<p class="text-[13px] text-ink-3">
					{#if garage.battery >= 80}{t('garage.done80')}{:else}{t('garage.at')} {garage.chargerKw} kW → {effectiveKw} kW{/if}
				</p>
			</div>
		</div>
	</div>

	<label class="mt-6 block">
		<span class="text-[15px] font-semibold">{t('garage.slider')}</span>
		<input type="range" min="0" max="100" step="1" bind:value={garage.battery} class="slider mt-3 w-full" style="--p:{garage.battery}%" />
	</label>

	<p class="mt-5 text-[15px] font-semibold">{t('garage.chargerPower')}</p>
	<div class="mt-2 grid grid-cols-6 gap-1.5">
		{#each POWERS as kw (kw)}
			<button class="squish min-h-11 rounded-2xl text-[15px] font-semibold tabular {garage.chargerKw === kw ? 'bg-ink text-ground' : 'bg-surface'}" aria-pressed={garage.chargerKw === kw} onclick={() => (garage.chargerKw = kw)}>{kw}</button>
		{/each}
	</div>
	<p class="mt-3 text-[13px] text-ink-3">{t('garage.estimate')}</p>
</section>

<!-- Specs -->
<section class="mt-4 rounded-[32px] bg-surface-2 p-5">
	<h2 class="text-[26px]">{t('garage.specs')}</h2>
	<dl class="mt-3 grid grid-cols-2 gap-2">
		<div class="rounded-2xl bg-surface p-3"><dt class="text-[13px] text-ink-2">{t('garage.usable')}</dt><dd class="font-display text-[22px] font-bold tabular">{variant.usableKwh} kWh</dd></div>
		<div class="rounded-2xl bg-surface p-3"><dt class="text-[13px] text-ink-2">{t('garage.wltp')}</dt><dd class="font-display text-[22px] font-bold tabular">{variant.wltpKm ? `${variant.wltpKm} km` : variant.wltpNote}</dd></div>
		<div class="rounded-2xl bg-surface p-3"><dt class="text-[13px] text-ink-2">{t('garage.dc')}</dt><dd class="font-display text-[22px] font-bold tabular">{variant.dcKw ? `${variant.dcKw} kW` : '—'}</dd></div>
		<div class="rounded-2xl bg-surface p-3"><dt class="text-[13px] text-ink-2">{t('garage.ac')}</dt><dd class="font-display text-[22px] font-bold tabular">{variant.acKw}{variant.acKwOptional ? `/${variant.acKwOptional}` : ''} kW</dd></div>
		<div class="col-span-2 rounded-2xl bg-surface p-3"><dt class="text-[13px] text-ink-2">{t('garage.ports')}</dt><dd class="font-semibold">{variant.connectors.map((c) => t(`connectors.${c}`)).join(' · ')}</dd></div>
	</dl>
	{#if variant.notes}<p class="mt-3 text-[13px] text-ink-2">{variant.notes}</p>{/if}
	{#if variant.source}
		<a class="mt-2 inline-flex items-center gap-1 text-[14px] font-semibold underline" href={variant.source} target="_blank" rel="noopener">{t('garage.source')}: {new URL(variant.source).hostname}</a>
	{:else}
		<p class="mt-2 text-[14px] font-semibold text-ink-2">{t('garage.typicalValues')}</p>
	{/if}
</section>

<dialog bind:this={picker} class="picker m-0 mt-auto w-full max-w-none bg-transparent p-0 sm:mx-auto sm:max-w-xl" aria-label={t('garage.changeCar')}>
	<div class="safe-bottom max-h-[86vh] overflow-y-auto rounded-t-[var(--radius-sheet)] bg-surface p-5 text-ink">
		<div class="mb-4 flex items-center justify-between">
			<h2 class="text-[28px]">{t('onboarding.pickCar')}</h2>
			<button class="squish grid h-11 w-11 place-items-center rounded-full bg-surface-2" aria-label={t('detail.close')} onclick={() => picker?.close()}><Icon name="close" /></button>
		</div>
		<CarPicker selected={garage.modelId} onpick={(id) => { chooseModel(id); }} />
		{#if model.variants.length > 1}
			<div class="mt-4 flex flex-col gap-2">
				{#each model.variants as v (v.id)}
					<button class="squish flex min-h-14 items-center justify-between rounded-2xl px-4 text-left {garage.variantId === v.id ? 'bg-spark/30 ring-[3px] ring-spark-deep' : 'bg-surface-2'}" onclick={() => (garage.variantId = v.id)} aria-pressed={garage.variantId === v.id}>
						<span class="font-semibold">{v.name}</span>
						<span class="text-[13px] text-ink-2">{v.kind === 'bev' ? t('onboarding.bev') : t('onboarding.phev')}</span>
					</button>
				{/each}
			</div>
		{/if}
		<button class="squish mt-5 min-h-14 w-full rounded-full bg-ink font-semibold text-ground" onclick={() => picker?.close()}>{t('garage.doneBtn')}</button>
	</div>
</dialog>

<style>
	.moods {
		scrollbar-width: none;
	}
	.picker::backdrop {
		background: var(--scrim);
	}
	.slider {
		appearance: none;
		height: 14px;
		border-radius: 999px;
		background: linear-gradient(to right, var(--spark-deep) var(--p), var(--surface-3) var(--p));
	}
	.slider::-webkit-slider-thumb {
		appearance: none;
		width: 34px;
		height: 34px;
		border-radius: 999px;
		background: var(--surface);
		border: 4px solid var(--ink);
		cursor: grab;
	}
	.slider::-moz-range-thumb {
		width: 28px;
		height: 28px;
		border-radius: 999px;
		background: var(--surface);
		border: 4px solid var(--ink);
	}
</style>
