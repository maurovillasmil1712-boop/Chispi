<script lang="ts">
	import { filters, KW_STEPS, clearFilters } from '#lib/stores/filters.svelte';
	import { data } from '#lib/stores/chargers.svelte';
	import type { ConnectorType } from '#lib/data/types';
	import { t } from '#lib/i18n/index.svelte';
	import SparkToggle from './SparkToggle.svelte';
	import Icon from './Icon.svelte';

	interface Props {
		open: boolean;
		count: number;
		onclose: () => void;
	}
	let { open, count, onclose }: Props = $props();
	let query = $state('');
	const conns: ConnectorType[] = ['CCS2', 'TYPE2', 'CHADEMO', 'SCHUKO', 'TESLA'];
	const ops = $derived(
		data.operators.filter((o) => !query || o.name.toLowerCase().includes(query.toLowerCase())).slice(0, query ? 40 : 14)
	);

	function toggleConn(c: ConnectorType) {
		filters.connectors = filters.connectors.includes(c) ? filters.connectors.filter((x) => x !== c) : [...filters.connectors, c];
	}
	function toggleOp(name: string) {
		filters.operators = filters.operators.includes(name) ? filters.operators.filter((x) => x !== name) : [...filters.operators, name];
	}
	let dialog: HTMLDialogElement | undefined = $state();
	$effect(() => {
		if (!dialog) return;
		if (open && !dialog.open) dialog.showModal();
		if (!open && dialog.open) dialog.close();
	});
</script>

<dialog bind:this={dialog} class="panel m-0 mt-auto w-full max-w-none bg-transparent p-0 sm:mx-auto sm:max-w-xl" onclose={onclose} aria-labelledby="filters-title">
	<div class="safe-bottom rounded-t-[var(--radius-sheet)] bg-surface px-5 pt-5 text-ink">
		<div class="flex items-center justify-between">
			<h2 id="filters-title" class="text-[28px]">{t('filters.title')}</h2>
			<button class="squish grid h-11 w-11 place-items-center rounded-full bg-surface-2" aria-label={t('detail.close')} onclick={onclose}>
				<Icon name="close" />
			</button>
		</div>

		<div class="max-h-[62vh] overflow-y-auto pb-4">
			<h3 class="mt-5 mb-2 text-[17px] font-semibold">{t('filters.connector')}</h3>
			<div class="flex flex-wrap gap-2">
				{#each conns as c (c)}
					<button class="squish min-h-11 rounded-full px-4 font-semibold {filters.connectors.includes(c) ? 'bg-ink text-ground' : 'bg-surface-2'}" aria-pressed={filters.connectors.includes(c)} onclick={() => toggleConn(c)}>{t(`connectors.${c}`)}</button>
				{/each}
			</div>

			<h3 class="mt-6 mb-2 text-[17px] font-semibold">{t('filters.minKw')}</h3>
			<div class="flex flex-wrap gap-2">
				{#each KW_STEPS as kw (kw)}
					<button class="squish min-h-11 rounded-full px-4 font-semibold tabular {filters.minKw === kw ? 'bg-ink text-ground' : 'bg-surface-2'}" aria-pressed={filters.minKw === kw} onclick={() => (filters.minKw = kw)}>
						{kw === 0 ? t('filters.any') : t('filters.kwAtLeast', { kw })}
					</button>
				{/each}
			</div>

			<div class="mt-6 flex items-center justify-between gap-4 rounded-2xl bg-surface-2 p-4">
				<span class="font-semibold">{t('filters.publicOnly')}</span>
				<SparkToggle bind:checked={filters.publicOnly} label={t('filters.publicOnly')} />
			</div>
			<div class="mt-2 flex items-center justify-between gap-4 rounded-2xl bg-surface-2 p-4">
				<span>
					<span class="block font-semibold">{t('filters.freeOnly')}</span>
					<span class="block text-[14px] text-ink-2">{t('filters.freeOnlyNote')}</span>
				</span>
				<SparkToggle bind:checked={filters.freeOnly} label={t('filters.freeOnly')} />
			</div>

			<h3 class="mt-6 mb-2 text-[17px] font-semibold">{t('filters.operator')}</h3>
			<label class="flex min-h-12 items-center gap-2 rounded-2xl bg-surface-2 px-4">
				<Icon name="search" size={20} class="text-ink-3" />
				<input bind:value={query} class="w-full bg-transparent py-3 outline-none placeholder:text-ink-3" placeholder={t('filters.searchOperator')} />
			</label>
			<div class="mt-3 flex flex-wrap gap-2">
				{#each ops as o (o.name)}
					<button class="squish min-h-10 rounded-full px-3.5 text-[15px] font-semibold {filters.operators.includes(o.name) ? 'bg-ink text-ground' : 'bg-surface-2'}" aria-pressed={filters.operators.includes(o.name)} onclick={() => toggleOp(o.name)}>
						{o.name} <span class="opacity-60 tabular">{o.count}</span>
					</button>
				{/each}
			</div>
		</div>

		<div class="flex gap-3 py-4">
			<button class="squish min-h-14 flex-1 rounded-full bg-surface-2 font-semibold" onclick={clearFilters}>{t('filters.clear')}</button>
			<button class="squish min-h-14 flex-[1.4] rounded-full bg-ink font-semibold text-ground tabular" onclick={onclose}>{t('filters.apply', { n: count.toLocaleString() })}</button>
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
