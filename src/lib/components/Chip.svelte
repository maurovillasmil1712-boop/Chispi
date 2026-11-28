<script lang="ts">
	import type { Snippet } from 'svelte';
	interface Props {
		active?: boolean;
		disabled?: boolean;
		onclick?: () => void;
		children: Snippet;
		title?: string;
		haspopup?: boolean;
	}
	let { active = false, disabled = false, onclick, children, title, haspopup = false }: Props = $props();
</script>

<button
	class="chip squish inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold whitespace-nowrap
	{active ? 'bg-ink text-ground' : 'bg-surface text-ink'} {disabled ? 'opacity-50' : ''}"
	aria-pressed={haspopup ? undefined : active}
	aria-haspopup={haspopup ? 'dialog' : undefined}
	aria-disabled={disabled}
	{title}
	onclick={() => !disabled && onclick?.()}
>
	{@render children()}
</button>

<style>
	.chip {
		box-shadow: 0 4px 14px -8px rgba(10, 19, 48, 0.45);
	}
</style>
