<script lang="ts">
	// One rounded icon family drawn for Chispi: 24px grid, 2.25 stroke, round caps.
	export type IconName =
		| 'map'
		| 'garage'
		| 'bell'
		| 'gear'
		| 'locate'
		| 'filter'
		| 'close'
		| 'bolt'
		| 'plug'
		| 'route'
		| 'heart'
		| 'eye'
		| 'check'
		| 'wrench'
		| 'chevron'
		| 'back'
		| 'clock'
		| 'euro'
		| 'lock'
		| 'share'
		| 'plus'
		| 'download'
		| 'moon'
		| 'sun'
		| 'info'
		| 'search'
		| 'car'
		| 'trash'
		| 'pause'
		| 'minus'
		| 'mail'
		| 'pin'
		| 'logout';
	interface Props {
		name: IconName;
		size?: number;
		class?: string;
		filled?: boolean;
	}
	let { name, size = 24, class: cls = '', filled = false }: Props = $props();
</script>

<svg
	viewBox="0 0 24 24"
	width={size}
	height={size}
	fill="none"
	stroke="currentColor"
	stroke-width="2.25"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
	class={cls}
>
	{#if name === 'map'}
		<path d="M9 4.5 3.8 6.6a1 1 0 0 0-.6.9v11.6a.6.6 0 0 0 .8.6L9 17.5l6 2 5.2-2.1a1 1 0 0 0 .6-.9V4.9a.6.6 0 0 0-.8-.6L15 6.5l-6-2Z" /><path d="M9 4.5v13M15 6.5v13" />
	{:else if name === 'garage'}
		<path d="M3 10.5 12 4l9 6.5V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-8.5Z" /><path d="M7 20v-4.5a1.5 1.5 0 0 1 1.5-1.5h7a1.5 1.5 0 0 1 1.5 1.5V20" /><circle cx="9" cy="17.5" r=".6" fill="currentColor" /><circle cx="15" cy="17.5" r=".6" fill="currentColor" />
	{:else if name === 'bell'}
		<path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2h-15l1.5-2Z" fill={filled ? 'currentColor' : 'none'} /><path d="M10 21h4" />
	{:else if name === 'gear'}
		<circle cx="12" cy="12" r="3" /><path d="M12 2.8v2.4M12 18.8v2.4M4.2 7.5l2 1.2M17.8 15.3l2 1.2M4.2 16.5l2-1.2M17.8 8.7l2-1.2" /><circle cx="12" cy="12" r="7" />
	{:else if name === 'locate'}
		<circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2.5" fill={filled ? 'currentColor' : 'none'} /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
	{:else if name === 'filter'}
		<path d="M4 6h16M7 12h10M10 18h4" />
	{:else if name === 'close'}
		<path d="M6 6l12 12M18 6 6 18" />
	{:else if name === 'bolt'}
		<path d="M13.5 2.5 5 13.5h6l-1 8 8.5-11h-6l1-8Z" fill={filled ? 'currentColor' : 'none'} />
	{:else if name === 'plug'}
		<path d="M9 3v4M15 3v4M6.5 7h11v3.5a5.5 5.5 0 0 1-11 0V7Z" /><path d="M12 16v5" />
	{:else if name === 'route'}
		<circle cx="6" cy="18" r="2.5" /><circle cx="18" cy="6" r="2.5" /><path d="M8.5 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5" />
	{:else if name === 'heart'}
		<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z" fill={filled ? 'currentColor' : 'none'} />
	{:else if name === 'eye'}
		<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="2.8" />
	{:else if name === 'check'}
		<path d="m5 12.5 4.5 4.5L19 7.5" />
	{:else if name === 'wrench'}
		<path d="M14.5 3.5a5 5 0 0 0-5.3 6.8l-5.7 5.7a2 2 0 0 0 2.8 2.8l5.7-5.7a5 5 0 0 0 6.8-5.3l-3 3-3.3-.5-.5-3.3 3-3Z" />
	{:else if name === 'chevron'}
		<path d="m9 5 7 7-7 7" />
	{:else if name === 'back'}
		<path d="m15 5-7 7 7 7" />
	{:else if name === 'clock'}
		<circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" />
	{:else if name === 'euro'}
		<path d="M17.5 6.5A6.5 6.5 0 0 0 7 12a6.5 6.5 0 0 0 10.5 5.5M4.5 10.5h8M4.5 13.5h8" />
	{:else if name === 'lock'}
		<rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
	{:else if name === 'share'}
		<path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" /><path d="M5 12v7a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-7" />
	{:else if name === 'plus'}
		<rect x="3.5" y="3.5" width="17" height="17" rx="4" /><path d="M12 8v8M8 12h8" />
	{:else if name === 'download'}
		<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" />
	{:else if name === 'moon'}
		<path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10Z" />
	{:else if name === 'sun'}
		<circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
	{:else if name === 'info'}
		<circle cx="12" cy="12" r="8.5" /><path d="M12 11v5.5" /><circle cx="12" cy="7.8" r=".6" fill="currentColor" />
	{:else if name === 'search'}
		<circle cx="10.5" cy="10.5" r="6" /><path d="m15 15 5 5" />
	{:else if name === 'car'}
		<path d="M4 15.5v-3l2-5a2 2 0 0 1 1.9-1.3h8.2A2 2 0 0 1 18 7.5l2 5v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1Z" /><path d="M4.5 12.5h15" /><circle cx="7.5" cy="16.5" r="1.8" /><circle cx="16.5" cy="16.5" r="1.8" />
	{:else if name === 'trash'}
		<path d="M4 7h16M9.5 7V4.8a.8.8 0 0 1 .8-.8h3.4a.8.8 0 0 1 .8.8V7" /><path d="M6 7l.9 12.1a1 1 0 0 0 1 .9h8.2a1 1 0 0 0 1-.9L18 7" /><path d="M10 11v5.5M14 11v5.5" />
	{:else if name === 'pause'}
		<rect x="6.5" y="5" width="3.5" height="14" rx="1.2" fill={filled ? 'currentColor' : 'none'} /><rect x="14" y="5" width="3.5" height="14" rx="1.2" fill={filled ? 'currentColor' : 'none'} />
	{:else if name === 'minus'}
		<path d="M5 12h14" />
	{:else if name === 'mail'}
		<rect x="3" y="5.5" width="18" height="13" rx="2.5" /><path d="m4 7.5 8 6 8-6" />
	{:else if name === 'pin'}
		<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 1 1 13 0c0 5.4-6.5 11-6.5 11Z" fill={filled ? 'currentColor' : 'none'} /><circle cx="12" cy="10" r="2.3" />
	{:else if name === 'logout'}
		<path d="M14 4h4a1.5 1.5 0 0 1 1.5 1.5v13A1.5 1.5 0 0 1 18 20h-4" /><path d="M10 8l-4 4 4 4M6 12h9" />
	{/if}
</svg>
