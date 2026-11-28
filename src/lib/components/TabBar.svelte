<script lang="ts">
	import { page } from '$app/state';
	import Icon, { type IconName } from './Icon.svelte';
	import { t } from '#lib/i18n/index.svelte';

	const tabs: { href: string; key: string; icon: IconName; match: (p: string) => boolean }[] = [
		{ href: '/', key: 'nav.map', icon: 'map', match: (p) => p === '/' || p.startsWith('/cargador') },
		{ href: '/garaje', key: 'nav.garage', icon: 'garage', match: (p) => p.startsWith('/garaje') },
		{ href: '/alertas', key: 'nav.alerts', icon: 'bell', match: (p) => p.startsWith('/alertas') },
		{ href: '/ajustes', key: 'nav.settings', icon: 'gear', match: (p) => p.startsWith('/ajustes') }
	];
	const active = $derived(tabs.findIndex((tb) => tb.match(page.url.pathname)));
</script>

<nav class="tabbar safe-bottom fixed inset-x-0 bottom-0 z-40 bg-surface" aria-label="Chispi">
	<ul class="relative mx-auto grid max-w-xl grid-cols-4 px-2 pt-1.5">
		{#if active >= 0}
			<span class="dot absolute top-0 h-1 w-8 rounded-full bg-spark-deep" style="left:calc({active} * 25% + 12.5% - 16px)" aria-hidden="true"></span>
		{/if}
		{#each tabs as tab, i (tab.href)}
			<li>
				<a
					href={tab.href}
					class="squish flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-[12px] font-semibold {i === active ? 'text-ink' : 'text-ink-3'}"
					aria-current={i === active ? 'page' : undefined}
				>
					<Icon name={tab.icon} size={26} />
					{t(tab.key)}
				</a>
			</li>
		{/each}
	</ul>
</nav>

<style>
	.tabbar {
		box-shadow: 0 -1px 0 0 var(--surface-2);
	}
	.dot {
		transition: left 420ms var(--ease-spring);
	}
</style>
