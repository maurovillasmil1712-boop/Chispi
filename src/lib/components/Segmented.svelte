<script lang="ts" generics="T extends string">
	interface Props {
		options: { value: T; label: string }[];
		value: T;
		label: string;
		onchange?: (v: T) => void;
	}
	let { options, value = $bindable(), label, onchange }: Props = $props();
	const idx = $derived(Math.max(0, options.findIndex((o) => o.value === value)));
</script>

<div class="relative grid rounded-full bg-surface-2 p-1" style="grid-template-columns:repeat({options.length},1fr)" role="radiogroup" aria-label={label}>
	<span
		class="thumb absolute top-1 bottom-1 left-1 rounded-full bg-surface"
		style="width:calc((100% - 8px) / {options.length}); transform:translateX({idx * 100}%)"
		aria-hidden="true"
	></span>
	{#each options as o (o.value)}
		<button
			role="radio"
			aria-checked={o.value === value}
			class="squish relative z-10 min-h-11 rounded-full px-3 text-[15px] font-semibold {o.value === value ? 'text-ink' : 'text-ink-2'}"
			onclick={() => {
				value = o.value;
				onchange?.(o.value);
			}}>{o.label}</button
		>
	{/each}
</div>

<style>
	.thumb {
		transition: transform 420ms var(--ease-spring);
		box-shadow: 0 2px 8px -3px rgba(10, 19, 48, 0.25);
	}
</style>
