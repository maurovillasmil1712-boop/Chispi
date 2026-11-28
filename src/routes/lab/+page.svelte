<script lang="ts">
	import CarCharacter from '#lib/cars/CarCharacter.svelte';
	import { cars, eqFace } from '#lib/cars';
	const moods = ['idle', 'happy', 'plugged', 'sleeping'] as const;
	const only = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('only')?.split(',') : null;
	const big = typeof location !== 'undefined' ? Number(new URLSearchParams(location.search).get('w') ?? 240) : 240;
	const list = $derived(only ? cars.filter((c) => only.includes(c.id)) : cars);
</script>

{#if import.meta.env.DEV}
	<main class="grid grid-cols-3 gap-2 p-3">
		{#each list as c (c.id)}
			<div class="rounded-xl bg-surface-2 p-1 text-center text-[11px]">
				<CarCharacter body={c.body} color={c.defaultColor} mood={moods[0]} width={big} glowGrille={eqFace(c, c.variants[0])} />
				{c.name}
			</div>
		{/each}
	</main>
{/if}
