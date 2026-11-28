<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import TabBar from '#lib/components/TabBar.svelte';
	import { settings } from '#lib/stores/settings.svelte';
	let { children } = $props();
	onMount(() => {
		if (!settings.onboarded) goto('/bienvenida', { replaceState: true });
	});
</script>

<main class="safe-top mx-auto min-h-dvh max-w-xl px-5 pb-32">
	{@render children()}
</main>
<TabBar />
