<script lang="ts">
	// Create or edit an area rule: where, how far, how fast, which connector.
	import { untrack } from 'svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { createRule, updateRule, deleteRule, type Rule } from '#lib/stores/me.svelte';
	import { currentVariant } from '#lib/stores/garage.svelte';
	import { location, locate } from '#lib/stores/location.svelte';
	import { lastView } from '#lib/stores/view.svelte';
	import { ApiError } from '#lib/client/api';
	import { t } from '#lib/i18n/index.svelte';
	import { RADIUS_STEPS, RULE_KW_STEPS, coverage, maskOf, typesOf } from './rules';

	interface Props {
		open: boolean;
		rule: Rule | null;
		onclose: () => void;
	}
	let { open, rule, onclose }: Props = $props();

	const variant = $derived(currentVariant());
	const carTypes = $derived(variant.kind === 'phev' ? (['TYPE2'] as const) : variant.connectors);
	const carMask = $derived(maskOf([...carTypes]));

	let label = $state('');
	let lat = $state(0);
	let lng = $state(0);
	let from = $state<'saved' | 'me' | 'map'>('map');
	let radiusKm = $state(3);
	let minKw = $state(0);
	let useCar = $state(true);
	let busy = $state(false);
	let msg = $state('');

	// Reset the form each time it opens.
	$effect(() => {
		if (!open) return;
		const r = rule;
		untrack(() => reset(r));
	});

	function reset(r: Rule | null) {
		msg = '';
		if (r) {
			label = r.label ?? '';
			lat = r.lat;
			lng = r.lng;
			from = 'saved';
			radiusKm = r.radiusKm;
			minKw = r.minKw;
			useCar = r.connectorMask !== 0;
		} else {
			label = '';
			radiusKm = 3;
			minKw = variant.kind === 'phev' ? 0 : 50;
			useCar = true;
			pick(location.lat != null ? 'me' : 'map');
		}
	}

	async function pick(where: 'me' | 'map') {
		msg = '';
		if (where === 'me') {
			if (location.lat == null && !(await locate())) {
				msg = t('alerts.noLocation');
				where = 'map';
			}
		}
		from = where;
		if (where === 'me' && location.lat != null) {
			lat = location.lat;
			lng = location.lng!;
		} else {
			lat = lastView.lat;
			lng = lastView.lng;
		}
	}

	const mask = $derived(useCar ? carMask : 0);
	const covers = $derived(coverage({ lat, lng, radiusKm, minKw, connectorMask: mask }));

	async function save() {
		busy = true;
		msg = '';
		const input = { label: label.trim() || null, lat, lng, radiusKm, minKw, connectorMask: mask, enabled: rule?.enabled ?? true };
		try {
			if (rule) await updateRule(rule.id, input);
			else await createRule(input);
			onclose();
		} catch (e) {
			msg = e instanceof ApiError && e.status === 409 ? t('alerts.tooManyRules') : e instanceof ApiError && e.status === 400 ? `${t('alerts.ruleFailed')} (${e.message})` : t('alerts.ruleFailed');
		} finally {
			busy = false;
		}
	}

	async function remove() {
		if (!rule) return;
		busy = true;
		try {
			await deleteRule(rule.id);
			onclose();
		} catch {
			msg = t('alerts.ruleFailed');
		} finally {
			busy = false;
		}
	}

	let dialog: HTMLDialogElement | undefined = $state();
	$effect(() => {
		if (!dialog) return;
		if (open && !dialog.open) dialog.showModal();
		if (!open && dialog.open) dialog.close();
	});
</script>

<dialog bind:this={dialog} class="panel m-0 mt-auto w-full max-w-none bg-transparent p-0 sm:mx-auto sm:max-w-xl" {onclose} aria-labelledby="rule-title">
	<div class="safe-bottom rounded-t-[var(--radius-sheet)] bg-surface px-5 pt-5 text-ink">
		<div class="flex items-center justify-between">
			<h2 id="rule-title" class="text-[28px]">{rule ? t('alerts.editRule') : t('alerts.newRule')}</h2>
			<button class="squish grid h-11 w-11 place-items-center rounded-full bg-surface-2" aria-label={t('detail.close')} onclick={onclose}><Icon name="close" /></button>
		</div>

		<div class="max-h-[64vh] overflow-y-auto pb-2">
			<!-- The answer first: how many chargers this rule would watch -->
			<div class="mt-4 flex items-center gap-3 rounded-2xl bg-spark p-4 text-spark-ink">
				<span class="font-display text-[44px] leading-none font-bold tabular">{covers ?? '…'}</span>
				<p class="text-[15px] leading-snug font-semibold">
					{t('alerts.ruleWithin', { km: radiusKm, place: label.trim() || (from === 'me' ? t('alerts.centreMe').toLowerCase() : t('alerts.thisSpot')) })}<br />
					<span class="font-normal opacity-80">{covers === 1 ? t('alerts.coversOne') : t('alerts.covers', { n: covers ?? '…' })}</span>
				</p>
			</div>

			<label class="mt-5 block">
				<span class="mb-2 block text-[17px] font-semibold">{t('alerts.label')}</span>
				<input bind:value={label} maxlength="40" class="min-h-12 w-full rounded-2xl bg-surface-2 px-4 outline-none placeholder:text-ink-3 focus:ring-2 focus:ring-spark-deep" placeholder={t('alerts.labelPlaceholder')} />
			</label>

			<h3 class="mt-5 mb-2 text-[17px] font-semibold">{t('alerts.centre')}</h3>
			<div class="flex flex-wrap gap-2">
				<button class="squish flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold {from === 'me' ? 'bg-ink text-ground' : 'bg-surface-2'}" aria-pressed={from === 'me'} onclick={() => pick('me')}>
					<Icon name="locate" size={18} />{t('alerts.centreMe')}
				</button>
				<button class="squish flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold {from === 'map' ? 'bg-ink text-ground' : 'bg-surface-2'}" aria-pressed={from === 'map'} onclick={() => pick('map')}>
					<Icon name="map" size={18} />{t('alerts.centreMap')}
				</button>
				{#if rule}
					<button class="squish flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold {from === 'saved' ? 'bg-ink text-ground' : 'bg-surface-2'}" aria-pressed={from === 'saved'} onclick={() => ((from = 'saved'), (lat = rule.lat), (lng = rule.lng))}>
						<Icon name="pin" size={18} />{rule.label ?? t('alerts.thisSpot')}
					</button>
				{/if}
			</div>

			<h3 class="mt-5 mb-2 text-[17px] font-semibold">{t('alerts.radius')}</h3>
			<div class="flex flex-wrap gap-2">
				{#each RADIUS_STEPS as km (km)}
					<button class="squish min-h-11 min-w-14 rounded-full px-3.5 font-semibold tabular {radiusKm === km ? 'bg-ink text-ground' : 'bg-surface-2'}" aria-pressed={radiusKm === km} onclick={() => (radiusKm = km)}>{km} km</button>
				{/each}
			</div>

			<h3 class="mt-5 mb-2 text-[17px] font-semibold">{t('alerts.minKw')}</h3>
			<div class="flex flex-wrap gap-2">
				{#each RULE_KW_STEPS as kw (kw)}
					<button class="squish min-h-11 rounded-full px-4 font-semibold tabular {minKw === kw ? 'bg-ink text-ground' : 'bg-surface-2'}" aria-pressed={minKw === kw} onclick={() => (minKw = kw)}>
						{kw === 0 ? t('filters.any') : t('filters.kwAtLeast', { kw })}
					</button>
				{/each}
			</div>

			<h3 class="mt-5 mb-2 text-[17px] font-semibold">{t('alerts.connectors')}</h3>
			<div class="flex flex-wrap gap-2">
				<button class="squish flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold {useCar ? 'bg-ink text-ground' : 'bg-surface-2'}" aria-pressed={useCar} onclick={() => (useCar = true)}>
					<Icon name="car" size={18} />{t('alerts.myCarConn', { list: typesOf(carMask).map((c) => t(`connectors.${c}`)).join(', ') })}
				</button>
				<button class="squish min-h-11 rounded-full px-4 font-semibold {!useCar ? 'bg-ink text-ground' : 'bg-surface-2'}" aria-pressed={!useCar} onclick={() => (useCar = false)}>{t('alerts.anyConnBtn')}</button>
			</div>

			{#if msg}<p class="mt-4 text-[15px] font-semibold text-busy-ink" role="status">{msg}</p>{/if}
			{#if rule}
				<button class="squish mt-5 flex min-h-11 items-center gap-2 rounded-full px-1 font-semibold text-busy-ink" disabled={busy} onclick={remove}><Icon name="trash" size={20} />{t('alerts.delete')}</button>
			{/if}
		</div>
		<div class="flex gap-3 py-4">
			<button class="squish min-h-14 flex-1 rounded-full bg-surface-2 font-semibold" onclick={onclose}>{t('alerts.cancel')}</button>
			<button class="squish min-h-14 flex-[1.4] rounded-full bg-ink font-semibold text-ground disabled:opacity-50" disabled={busy} onclick={save}>{t('alerts.save')}</button>
		</div>
	</div>
</dialog>

<style>
	.panel::backdrop {
		background: var(--scrim);
	}
	.panel[open] > div {
		animation: up 420ms var(--ease-out);
	}
	@keyframes up {
		from {
			transform: translateY(40px);
			opacity: 0;
		}
		to {
			transform: none;
			opacity: 1;
		}
	}
</style>
