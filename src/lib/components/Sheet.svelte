<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { onMount, type Snippet } from 'svelte';
	import { reducedMotion } from '#lib/stores/settings.svelte';

	interface Props {
		/** Visible heights for each snap point. Numbers ≤ 1 are a fraction of the viewport. */
		snaps: number[];
		snap?: number;
		bottomOffset?: number;
		header?: Snippet;
		children: Snippet;
		label: string;
		vtName?: string;
		onsnap?: (i: number) => void;
		z?: number;
	}
	let { snaps, snap = $bindable(0), bottomOffset = 0, header, children, label, vtName, onsnap, z = 30 }: Props = $props();

	let vh = $state(800);
	const px = $derived(snaps.map((s) => (s <= 1 ? Math.round(s * vh) : s)));
	const maxH = $derived(Math.max(...px));

	// Height currently visible, driven by a spring.
	const h = new Spring(0, { stiffness: 0.16, damping: 0.72 });
	let dragging = $state(false);
	let scroller: HTMLDivElement | undefined = $state();

	onMount(() => {
		const update = () => (vh = window.innerHeight);
		update();
		h.set(px[snap] ?? px[0], { instant: true });
		window.addEventListener('resize', update);
		return () => window.removeEventListener('resize', update);
	});

	$effect(() => {
		const target = px[snap] ?? px[0];
		if (!dragging) h.set(target, { instant: reducedMotion() });
	});

	let startY = 0;
	let startH = 0;
	let lastY = 0;
	let lastT = 0;
	let velocity = 0;
	let fromContent = false;

	function down(e: PointerEvent, content = false) {
		if (content && scroller && scroller.scrollTop > 0) return;
		fromContent = content;
		startY = lastY = e.clientY;
		startH = h.current;
		lastT = performance.now();
		velocity = 0;
		dragging = true;
		(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
	}
	function move(e: PointerEvent) {
		if (!dragging) return;
		const dy = e.clientY - startY;
		// Dragging content upward should scroll the list, not the sheet, once the sheet is full.
		if (fromContent && dy < 0 && snap === px.length - 1) {
			dragging = false;
			return;
		}
		const now = performance.now();
		velocity = (e.clientY - lastY) / Math.max(1, now - lastT);
		lastY = e.clientY;
		lastT = now;
		let next = startH - dy;
		const min = Math.min(...px);
		if (next > maxH) next = maxH + (next - maxH) * 0.25; // rubber band
		if (next < min) next = min - (min - next) * 0.25;
		h.set(next, { instant: true });
		if (Math.abs(dy) > 6) e.preventDefault();
	}
	function up() {
		if (!dragging) return;
		dragging = false;
		// Project where a flick would land, then pick the nearest snap.
		const projected = h.current - velocity * 180;
		let best = 0;
		px.forEach((p, i) => {
			if (Math.abs(p - projected) < Math.abs(px[best] - projected)) best = i;
		});
		snap = best;
		h.set(px[best]);
		onsnap?.(best);
	}

	function toggle() {
		snap = snap === px.length - 1 ? 0 : snap + 1;
		onsnap?.(snap);
	}
</script>

<section
	class="sheet fixed inset-x-0 mx-auto flex max-w-xl flex-col rounded-t-[var(--radius-sheet)] bg-surface"
	style="z-index:{z}; bottom:{bottomOffset}px; height:{maxH}px; transform:translate3d(0,{maxH - h.current}px,0); {vtName ? `view-transition-name:${vtName}` : ''}"
	aria-label={label}
>
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="grab shrink-0 touch-none select-none" onpointerdown={(e) => down(e)} onpointermove={move} onpointerup={up} onpointercancel={up}>
		<button class="mx-auto block px-10 pt-3 pb-2" aria-label={label} onclick={toggle}>
			<span class="block h-1.5 w-11 rounded-full bg-surface-3"></span>
		</button>
		{#if header}{@render header()}{/if}
	</div>
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		bind:this={scroller}
		class="min-h-0 flex-1 overflow-y-auto overscroll-contain"
		style="max-height:{Math.max(0, h.current - 60)}px"
		onpointerdown={(e) => down(e, true)}
		onpointermove={move}
		onpointerup={up}
		onpointercancel={up}
	>
		{@render children()}
	</div>
</section>

<style>
	.sheet {
		will-change: transform;
		box-shadow: 0 -10px 40px -18px rgba(10, 19, 48, 0.35);
	}
</style>
