<script lang="ts">
	// A switch that throws a little spark when it turns on.
	interface Props {
		checked: boolean;
		label: string;
		disabled?: boolean;
		onchange?: (v: boolean) => void;
	}
	let { checked = $bindable(), label, disabled = false, onchange }: Props = $props();
	let burst = $state(0);
</script>

<button
	role="switch"
	aria-checked={checked}
	aria-label={label}
	{disabled}
	class="toggle squish relative h-8 w-14 shrink-0 rounded-full {checked ? 'bg-free' : 'bg-surface-3'} disabled:opacity-50"
	onclick={() => {
		checked = !checked;
		if (checked) burst++;
		onchange?.(checked);
	}}
>
	<span class="knob absolute top-1 left-1 grid h-6 w-6 place-items-center rounded-full bg-white" style="transform:translateX({checked ? 24 : 0}px)">
		{#key burst}
			{#if checked && burst}
				<span class="spark" aria-hidden="true">
					{#each [0, 60, 120, 180, 240, 300] as a (a)}
						<i style="--a:{a}deg"></i>
					{/each}
				</span>
			{/if}
		{/key}
	</span>
</button>

<style>
	.knob {
		transition: transform 380ms var(--ease-spring);
		box-shadow: 0 2px 6px rgba(10, 19, 48, 0.25);
	}
	.spark i {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 4px;
		height: 8px;
		margin: -4px 0 0 -2px;
		border-radius: 2px;
		background: var(--spark);
		transform: rotate(var(--a)) translateY(0);
		animation: fly 520ms var(--ease-out) forwards;
		opacity: 0;
	}
	@keyframes fly {
		0% {
			opacity: 1;
			transform: rotate(var(--a)) translateY(-4px) scale(0.6);
		}
		100% {
			opacity: 0;
			transform: rotate(var(--a)) translateY(-20px) scale(1);
		}
	}
</style>
