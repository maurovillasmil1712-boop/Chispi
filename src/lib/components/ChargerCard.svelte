<script lang="ts">
	import type { MapCharger } from '#lib/stores/chargers.svelte';
	import { CONNECTOR_BITS, type ConnectorType } from '#lib/data/types';
	import { t, formatDistance } from '#lib/i18n/index.svelte';
	import Icon from './Icon.svelte';

	interface Props {
		c: MapCharger;
		distance: number | null;
		compatible: boolean | null;
		href: string;
		index?: number;
	}
	let { c, distance, compatible, href, index = 0 }: Props = $props();

	const types = $derived((Object.keys(CONNECTOR_BITS) as ConnectorType[]).filter((k) => k !== 'OTHER' && c.mask & CONNECTOR_BITS[k]));
	const vt = $derived(`ch-${c.id.replace(/[^a-z0-9]/gi, '')}`);
</script>

<a {href} class="card squish flex items-center gap-4 rounded-[var(--radius-card)] bg-surface-2 p-4" style="animation-delay:{Math.min(index, 10) * 40}ms">
	<div
		class="badge grid h-14 w-14 shrink-0 place-items-center rounded-2xl {c.condition === 'broken'
			? 'bg-offline text-white'
			: (c.maxKw ?? 0) >= 50
				? 'bg-spark text-spark-ink'
				: 'bg-surface text-ink'}"
		style="view-transition-name:{vt}-badge"
	>
		{#if c.condition === 'broken'}
			<Icon name="wrench" size={24} />
		{:else}
			<span class="font-display text-[19px] leading-none font-bold tabular">{c.maxKw ? Math.round(c.maxKw) : '–'}</span>
			<span class="-mt-1 text-[11px] font-semibold">kW</span>
		{/if}
	</div>
	<div class="min-w-0 flex-1">
		<h3 class="truncate text-[17px] font-semibold" style="view-transition-name:{vt}-title">{c.name}</h3>
		<p class="truncate text-[14px] text-ink-2">
			{#if distance != null}<span class="font-semibold text-ink">{formatDistance(distance)}</span> · {/if}{c.operator ?? t(`usage.${c.usage}`)}
		</p>
		<div class="mt-1.5 flex flex-wrap items-center gap-1.5 text-[12px] font-semibold">
			{#each types as tp (tp)}
				<span class="rounded-full bg-surface px-2 py-0.5 text-ink-2">{t(`connectors.${tp}`)}</span>
			{/each}
			{#if c.condition !== 'operational'}
				<span class="rounded-full px-2 py-0.5 {c.condition === 'broken' ? 'bg-offline/20 text-ink' : 'bg-surface text-ink-3'}">{t(`status.${c.condition}`)}</span>
			{/if}
			{#if compatible === false}
				<span class="rounded-full bg-busy/15 px-2 py-0.5 text-busy-ink">{t('detail.notCompatible')}</span>
			{/if}
		</div>
	</div>
	<Icon name="chevron" size={20} class="shrink-0 text-ink-3" />
</a>

<style>
	.card {
		animation: card-in 420ms var(--ease-out) both;
	}
	@keyframes card-in {
		from {
			opacity: 0;
			transform: translateY(14px);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
</style>
