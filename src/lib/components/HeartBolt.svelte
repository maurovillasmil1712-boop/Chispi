<script lang="ts">
	// Favourite button: a heart that pops a small heart-shaped lightning bolt.
	interface Props {
		on: boolean;
		label: string;
		onclick: () => void;
	}
	let { on, label, onclick }: Props = $props();
	let pop = $state(0);
</script>

<button
	class="squish relative grid h-12 w-12 place-items-center rounded-full {on ? 'bg-busy/15 text-busy-ink' : 'bg-surface-2 text-ink'}"
	aria-pressed={on}
	aria-label={label}
	onclick={() => {
		if (!on) pop++;
		onclick();
	}}
>
	<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" class:beat={on && pop}>
		<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z" fill={on ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2.25" stroke-linejoin="round" />
		{#if on}<path d="M12.8 9.5 10 13.5h2.2l-.8 3.2 3-4.2h-2.2l.6-3Z" fill="#ffd23f" />{/if}
	</svg>
	{#key pop}
		{#if pop && on}
			<svg class="fly" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
				<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z" fill="#ff6b6b" />
				<path d="M12.8 9.5 10 13.5h2.2l-.8 3.2 3-4.2h-2.2l.6-3Z" fill="#ffd23f" />
			</svg>
		{/if}
	{/key}
</button>

<style>
	.beat {
		animation: beat 460ms var(--ease-spring);
	}
	@keyframes beat {
		0% {
			transform: scale(0.6);
		}
		100% {
			transform: scale(1);
		}
	}
	.fly {
		position: absolute;
		left: 50%;
		top: 50%;
		margin: -11px 0 0 -11px;
		animation: up 800ms var(--ease-out) forwards;
		pointer-events: none;
	}
	@keyframes up {
		0% {
			opacity: 1;
			transform: translateY(0) scale(0.6) rotate(-10deg);
		}
		100% {
			opacity: 0;
			transform: translateY(-46px) scale(1.25) rotate(12deg);
		}
	}
</style>
