<script lang="ts">
	import { onMount } from 'svelte';
	import CarCharacter, { type CarMood } from '#lib/cars/CarCharacter.svelte';
	import { cars } from '#lib/cars';
	import { i18n } from '#lib/i18n/index.svelte';

	interface Props {
		selected: string;
		onpick: (id: string) => void;
	}
	let { selected, onpick }: Props = $props();

	// Cars drive in one after another, then settle into idle.
	let arrived = $state<Record<string, boolean>>({});
	onMount(() => {
		const timers = cars.map((c, i) => setTimeout(() => (arrived[c.id] = true), 700 + i * 160));
		return () => timers.forEach(clearTimeout);
	});
	const mood = (id: string): CarMood => (!arrived[id] ? 'driving' : id === selected ? 'happy' : 'idle');
</script>

<ul class="grid grid-cols-2 gap-3" role="radiogroup">
	{#each cars as c, i (c.id)}
		<li class="drive-in" style="animation-delay:{i * 160}ms">
			<button
				role="radio"
				aria-checked={selected === c.id}
				class="squish flex w-full flex-col items-center rounded-[var(--radius-card)] px-2 pt-4 pb-3 text-center {selected === c.id ? 'bg-spark/30 ring-[3px] ring-spark-deep' : 'bg-surface-2'}"
				onclick={() => onpick(c.id)}
			>
				<CarCharacter body={c.body} color={c.defaultColor} mood={mood(c.id)} width={150} label={c.name} glowGrille={c.id === 'glc'} />
				<span class="mt-2 font-display text-[18px] leading-tight font-semibold">{c.name}</span>
				<span class="mt-0.5 text-[13px] leading-snug text-ink-2">{c.personality[i18n.locale]}</span>
			</button>
		</li>
	{/each}
</ul>

<style>
	.drive-in {
		animation: drive 760ms var(--ease-out) both;
	}
	@keyframes drive {
		from {
			opacity: 0;
			transform: translateX(-60vw);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
</style>
