<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { cubicOut } from 'svelte/easing';

	interface Props {
		pct: number;
		width?: number;
		label: string;
	}
	let { pct, width = 180, label }: Props = $props();

	const TOP = 38;
	const H = 274;
	// Liquid level rides a spring so it overshoots and settles like water.
	const level = new Spring(untrack(() => pct), { stiffness: 0.08, damping: 0.35 });
	const shown = new Tween(untrack(() => pct), { duration: 700, easing: cubicOut });
	let slosh = $state(0);
	let last = untrack(() => pct);
	$effect(() => {
		level.target = pct;
		shown.target = pct;
		if (Math.abs(pct - last) >= 3) {
			slosh++;
			last = pct;
		}
	});

	const y = $derived(TOP + (1 - Math.max(0, Math.min(100, level.current)) / 100) * H);
	// Cross-fade red → yellow → green using opacity only.
	const p = $derived(Math.max(0, Math.min(100, level.current)));
	const red = $derived(p < 20 ? 1 : p < 35 ? 1 - (p - 20) / 15 : 0);
	const green = $derived(p > 70 ? 1 : p > 50 ? (p - 50) / 20 : 0);
	const yellow = $derived(Math.max(0, 1 - red - green));

	const uid = Math.random().toString(36).slice(2, 8);
	// Two wave periods wide so translating by one period loops seamlessly.
	const wave = (amp: number, phase = 0) => {
		let d = `M0,${amp} `;
		const period = 144;
		for (let i = 0; i < 4; i++) {
			const x0 = i * (period / 2);
			const dir = i % 2 === 0 ? -1 : 1;
			d += `Q${x0 + period / 4 + phase},${amp + dir * amp * 2} ${x0 + period / 2},${amp} `;
		}
		d += `L288,320 L0,320 Z`;
		return d;
	};
	const bubbles = [
		{ x: 52, r: 5, d: 0, t: 3.2 },
		{ x: 92, r: 3.5, d: 1.1, t: 2.6 },
		{ x: 128, r: 6, d: 0.5, t: 3.8 },
		{ x: 74, r: 2.5, d: 2, t: 2.4 },
		{ x: 146, r: 3, d: 1.6, t: 3 }
	];
	const tiers = $derived([
		{ o: red, front: '#ff6b6b', back: '#ff9a9a' },
		{ o: yellow, front: '#ffc93c', back: '#ffe07a' },
		{ o: green, front: '#34d399', back: '#86efc0' }
	]);
</script>

<svg viewBox="0 0 200 330" width={width} height={(width * 330) / 200} role="img" aria-label={label} class="battery">
	<defs>
		<clipPath id="inner-{uid}"><rect x="28" y="38" width="144" height="274" rx="28" /></clipPath>
	</defs>
	<rect x="70" y="10" width="60" height="26" rx="10" class="shell" />
	<rect x="20" y="30" width="160" height="290" rx="36" class="shell" />
	<rect x="28" y="38" width="144" height="274" rx="28" class="well" />

	<g clip-path="url(#inner-{uid})">
		<g style="transform:translate3d(0,{y - 10}px,0)">
			{#key slosh}
				<g class="slosh">
					{#each tiers as tier, i (i)}
						<g style="opacity:{tier.o}">
							<g class="w back"><path d={wave(7, 10)} fill={tier.back} transform="translate(28 -4)" /></g>
							<g class="w front"><path d={wave(8)} fill={tier.front} transform="translate(28 0)" /></g>
						</g>
					{/each}
				</g>
			{/key}
			{#each bubbles as b, i (i)}
				<circle class="bubble" cx={b.x} cy="300" r={b.r} style="animation-delay:{b.d}s;animation-duration:{b.t}s" />
			{/each}
		</g>
		<!-- Glass shine -->
		<rect x="40" y="52" width="14" height="200" rx="7" fill="#fff" opacity="0.28" />
	</g>

	<text x="100" y="186" text-anchor="middle" class="pct tabular">{Math.round(shown.current)}<tspan class="unit" dx="2">%</tspan></text>
</svg>

<style>
	.battery {
		display: block;
		overflow: visible;
	}
	.shell {
		fill: var(--surface);
		stroke: var(--ink);
		stroke-width: 6;
	}
	.well {
		fill: var(--surface-2);
	}
	.w {
		animation: drift 2.6s linear infinite;
	}
	.w.back {
		animation-duration: 4.1s;
		animation-direction: reverse;
	}
	.slosh {
		transform-box: fill-box;
		transform-origin: 50% 0;
		animation: slosh 1100ms ease-out;
	}
	@keyframes drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(-144px);
		}
	}
	@keyframes slosh {
		0% {
			transform: rotate(0) scaleY(1);
		}
		15% {
			transform: rotate(5deg) scaleY(1.4);
		}
		35% {
			transform: rotate(-4deg) scaleY(1.2);
		}
		55% {
			transform: rotate(2.5deg) scaleY(1.1);
		}
		75% {
			transform: rotate(-1deg);
		}
		100% {
			transform: rotate(0) scaleY(1);
		}
	}
	.bubble {
		fill: #fff;
		opacity: 0;
		animation: rise 3s ease-in infinite;
	}
	@keyframes rise {
		0% {
			transform: translateY(0);
			opacity: 0;
		}
		15% {
			opacity: 0.7;
		}
		90% {
			opacity: 0.4;
		}
		100% {
			transform: translateY(-260px);
			opacity: 0;
		}
	}
	.pct {
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 56px;
		fill: var(--ink);
		paint-order: stroke;
		stroke: var(--surface);
		stroke-width: 8px;
		stroke-linejoin: round;
		letter-spacing: -0.03em;
	}
	.unit {
		font-size: 28px;
	}
</style>
