<script lang="ts">
	import { onMount } from 'svelte';
	import { chispi, type ChispiState } from './state.svelte';

	interface Props {
		/** Leave empty to follow the app-wide state set by setChispiState(). */
		mood?: ChispiState;
		size?: number;
		/** 0–100, only used in the charging state: cheeks glow brighter as it rises. */
		level?: number;
		label?: string;
		class?: string;
	}
	let { mood, size = 160, level = 50, label = 'Chispi', class: cls = '' }: Props = $props();

	const current = $derived(mood ?? chispi.state);
	const seq = $derived(chispi.seq);

	// Blink every 3–5 s while awake.
	let blinking = $state(false);
	onMount(() => {
		let t: ReturnType<typeof setTimeout>;
		const loop = () => {
			t = setTimeout(
				() => {
					blinking = true;
					setTimeout(() => (blinking = false), 140);
					loop();
				},
				3000 + Math.random() * 2000
			);
		};
		loop();
		return () => clearTimeout(t);
	});

	const uid = Math.random().toString(36).slice(2, 8);
	const cheekOpacity = $derived(current === 'charging' ? 0.35 + Math.min(1, Math.max(0, level / 100)) * 0.65 : 0.55);

	const confetti = [
		{ x: -70, y: -60, r: 20, c: '#34d399' },
		{ x: 72, y: -70, r: -30, c: '#ff6b6b' },
		{ x: -86, y: 6, r: 60, c: '#ffd23f' },
		{ x: 88, y: -6, r: -50, c: '#5aa9ff' },
		{ x: -40, y: -92, r: 10, c: '#ff9f1c' },
		{ x: 44, y: -96, r: -15, c: '#34d399' },
		{ x: 0, y: -108, r: 40, c: '#ff6b6b' }
	];
</script>

<svg
	viewBox="0 0 200 220"
	width={size}
	height={size * 1.1}
	role="img"
	aria-label={label}
	class="chispi st-{current} {cls}"
	class:blink={blinking && current !== 'sleepy'}
	style="--cheek:{cheekOpacity}"
>
	<defs>
		<radialGradient id="body-{uid}" cx="38%" cy="32%" r="75%">
			<stop offset="0" stop-color="#fff6b8" />
			<stop offset="0.45" stop-color="#ffd23f" />
			<stop offset="1" stop-color="#ff9a1a" />
		</radialGradient>
		<radialGradient id="glow-{uid}">
			<stop offset="0" stop-color="#ffd23f" stop-opacity="0.55" />
			<stop offset="0.6" stop-color="#ffb52e" stop-opacity="0.18" />
			<stop offset="1" stop-color="#ff9f1c" stop-opacity="0" />
		</radialGradient>
	</defs>

	<!-- Glow -->
	<circle class="glow" cx="100" cy="112" r="96" fill="url(#glow-{uid})" />

	<!-- Orbiting sparkles (searching) -->
	<g class="orbit" aria-hidden="true">
		{#each [0, 120, 240] as a (a)}
			<g transform="rotate({a} 100 112) translate(100 26)">
				<path d="M0,-7 Q1.5,-1.5 7,0 Q1.5,1.5 0,7 Q-1.5,1.5 -7,0 Q-1.5,-1.5 0,-7Z" fill="#ffd23f" stroke="#d9770b" stroke-width="1.5" />
			</g>
		{/each}
	</g>

	<!-- Raincloud (sad) -->
	<g class="cloud" aria-hidden="true">
		<path d="M64,22 a14,14 0 0 1 22,-12 a18,18 0 0 1 32,4 a12,12 0 0 1 10,22 h-58 a10,10 0 0 1 -6,-14z" fill="#b8c2d6" stroke="#7c879e" stroke-width="2.5" />
		<g class="drops">
			<path class="drop d1" d="M82,44 q-3,6 0,8 q3,-2 0,-8z" fill="#5aa9ff" />
			<path class="drop d2" d="M100,46 q-3,6 0,8 q3,-2 0,-8z" fill="#5aa9ff" />
			<path class="drop d3" d="M118,44 q-3,6 0,8 q3,-2 0,-8z" fill="#5aa9ff" />
		</g>
	</g>

	<!-- Zzz (sleepy) -->
	<g class="zzz" aria-hidden="true" font-family="Fredoka Variable, sans-serif" font-weight="700" fill="#8090b8">
		<text class="z z1" x="150" y="54" font-size="18">z</text>
		<text class="z z2" x="162" y="40" font-size="14">z</text>
		<text class="z z3" x="172" y="28" font-size="11">z</text>
	</g>

	<g class="figure">
		<g class="squash">
			<!-- Plug legs -->
			<g class="legs">
				<g class="leg leg-l">
					<rect x="70" y="160" width="22" height="22" rx="7" fill="#4a5578" stroke="#2a3150" stroke-width="3" />
					<rect x="74" y="181" width="4" height="10" rx="2" fill="#c9cfdb" stroke="#2a3150" stroke-width="2" />
					<rect x="84" y="181" width="4" height="10" rx="2" fill="#c9cfdb" stroke="#2a3150" stroke-width="2" />
				</g>
				<g class="leg leg-r">
					<rect x="108" y="160" width="22" height="22" rx="7" fill="#4a5578" stroke="#2a3150" stroke-width="3" />
					<rect x="112" y="181" width="4" height="10" rx="2" fill="#c9cfdb" stroke="#2a3150" stroke-width="2" />
					<rect x="122" y="181" width="4" height="10" rx="2" fill="#c9cfdb" stroke="#2a3150" stroke-width="2" />
				</g>
			</g>

			<!-- Arms behind body -->
			<g class="arm arm-l">
				<path d="M52,122 Q38,132 34,148" fill="none" stroke="#d9770b" stroke-width="10" stroke-linecap="round" />
				<path d="M52,122 Q38,132 34,148" fill="none" stroke="#ffb52e" stroke-width="5" stroke-linecap="round" />
			</g>
			<g class="arm arm-r">
				<path d="M148,122 Q162,132 166,148" fill="none" stroke="#d9770b" stroke-width="10" stroke-linecap="round" />
				<path d="M148,122 Q162,132 166,148" fill="none" stroke="#ffb52e" stroke-width="5" stroke-linecap="round" />
				<!-- Magnifying glass (searching) -->
				<g class="magnifier">
					<line x1="166" y1="150" x2="176" y2="164" stroke="#2a3150" stroke-width="6" stroke-linecap="round" />
					<circle cx="160" cy="140" r="13" fill="#d6ecff" fill-opacity="0.7" stroke="#2a3150" stroke-width="4" />
					<path d="M153,135 q4,-5 10,-4" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" />
				</g>
			</g>

			<!-- Body -->
			<path
				class="body"
				d="M44,112 A56,56 0 0 0 156,112 C156,88 150,72 137,63 Q142,55 145,43 Q133,49 122,53 Q112,42 104,24 Q96,40 85,53 Q72,49 58,45 Q61,56 64,63 C50,72 44,90 44,112Z"
				fill="url(#body-{uid})"
				stroke="#d9770b"
				stroke-width="3.5"
				stroke-linejoin="round"
			/>
			<!-- Shine -->
			<path d="M66,92 Q70,76 84,70" fill="none" stroke="#fffbe0" stroke-width="6" stroke-linecap="round" opacity="0.85" />

			<!-- Face -->
			<g class="face">
				<ellipse class="cheek" cx="64" cy="128" rx="10" ry="6.5" fill="#ff6f4f" />
				<ellipse class="cheek" cx="136" cy="128" rx="10" ry="6.5" fill="#ff6f4f" />

				<g class="eye eye-l">
					<ellipse cx="80" cy="106" rx="15" ry="18" fill="#fff" stroke="#2a3150" stroke-width="3" />
					<ellipse class="pupil" cx="83" cy="109" rx="9" ry="11" fill="#1b2440" />
					<circle cx="86" cy="104" r="3.6" fill="#fff" />
					<circle cx="80" cy="113" r="1.6" fill="#fff" />
				</g>
				<g class="eye eye-r">
					<ellipse cx="120" cy="106" rx="15" ry="18" fill="#fff" stroke="#2a3150" stroke-width="3" />
					<ellipse class="pupil" cx="117" cy="109" rx="9" ry="11" fill="#1b2440" />
					<circle cx="120" cy="104" r="3.6" fill="#fff" />
					<circle cx="114" cy="113" r="1.6" fill="#fff" />
				</g>
				<!-- Sleepy lids -->
				<g class="lids">
					<path d="M64,104 Q80,84 96,104 Z" fill="#ffc433" stroke="#2a3150" stroke-width="3" stroke-linejoin="round" />
					<path d="M104,104 Q120,84 136,104 Z" fill="#ffc433" stroke="#2a3150" stroke-width="3" stroke-linejoin="round" />
				</g>

				<path class="mouth smile" d="M90,130 Q100,140 110,130" fill="none" stroke="#2a3150" stroke-width="3.5" stroke-linecap="round" />
				<path class="mouth open" d="M88,128 Q100,128 112,128 Q110,144 100,144 Q90,144 88,128Z" fill="#7a2330" stroke="#2a3150" stroke-width="3" stroke-linejoin="round" />
				<path class="mouth frown" d="M91,138 Q100,129 109,138" fill="none" stroke="#2a3150" stroke-width="3.5" stroke-linecap="round" />
				<ellipse class="mouth o" cx="100" cy="135" rx="5" ry="4" fill="#7a2330" stroke="#2a3150" stroke-width="2.5" />
			</g>

			<!-- Hugged plug (charging) -->
			<g class="hug">
				<path d="M100,170 C100,196 70,200 52,212" fill="none" stroke="#2a3150" stroke-width="5" stroke-linecap="round" />
				<rect x="80" y="140" width="40" height="34" rx="11" fill="#eef2ff" stroke="#2a3150" stroke-width="3.5" />
				<rect x="88" y="132" width="6" height="12" rx="2.5" fill="#c9cfdb" stroke="#2a3150" stroke-width="2.5" />
				<rect x="106" y="132" width="6" height="12" rx="2.5" fill="#c9cfdb" stroke="#2a3150" stroke-width="2.5" />
				<path class="bolt" d="M103,146 L94,159 L100,159 L97,169 L107,155 L101,155Z" fill="#ffd23f" stroke="#d9770b" stroke-width="1.8" stroke-linejoin="round" />
				<!-- Hugging hands -->
				<circle cx="80" cy="160" r="7" fill="#ffb52e" stroke="#d9770b" stroke-width="3" />
				<circle cx="120" cy="160" r="7" fill="#ffb52e" stroke="#d9770b" stroke-width="3" />
			</g>
		</g>
	</g>

	<!-- Confetti sparks (happy), replay on every setChispiState call -->
	{#key seq}
		<g class="confetti" aria-hidden="true">
			{#each confetti as p, i (i)}
				<g style="--x:{p.x}px;--y:{p.y}px;--r:{p.r}deg;--d:{i * 30}ms" class="bit">
					<path d="M100,105 l4,-9 l4,9 l-4,3z" fill={p.c} />
				</g>
			{/each}
		</g>
	{/key}
</svg>

<style>
	.chispi {
		overflow: visible;
		display: block;
	}
	.chispi * {
		transform-box: fill-box;
	}

	/* Hidden props by default */
	.orbit,
	.cloud,
	.zzz,
	.magnifier,
	.hug,
	.lids,
	.mouth.open,
	.mouth.frown,
	.mouth.o,
	.confetti {
		opacity: 0;
		transition: opacity 240ms ease;
	}

	/* ---------- idle: float + glow pulse ---------- */
	.figure {
		transform-origin: 50% 100%;
		animation: float 3.2s ease-in-out infinite;
	}
	.glow {
		transform-origin: center;
		animation: glow 3.2s ease-in-out infinite;
	}
	.cheek {
		opacity: var(--cheek);
		transition: opacity 400ms ease;
	}
	.eye {
		transform-origin: center;
		transition: transform 90ms ease;
	}
	.blink .eye {
		transform: scaleY(0.08);
	}
	.arm-l {
		transform-origin: 90% 10%;
		transition: transform 400ms var(--ease-spring, ease);
	}
	.arm-r {
		transform-origin: 10% 10%;
		transition: transform 400ms var(--ease-spring, ease);
	}
	.squash {
		transform-origin: 50% 100%;
	}

	@keyframes float {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-6px);
		}
	}
	@keyframes glow {
		0%,
		100% {
			opacity: 0.75;
			transform: scale(0.96);
		}
		50% {
			opacity: 1;
			transform: scale(1.04);
		}
	}

	/* ---------- wave ---------- */
	.st-wave .figure {
		animation: hop 1.4s var(--ease-out, ease) infinite;
	}
	.st-wave .arm-r {
		animation: wave 0.7s ease-in-out infinite alternate;
	}
	@keyframes hop {
		0%,
		60%,
		100% {
			transform: translateY(0);
		}
		25% {
			transform: translateY(-16px);
		}
	}
	@keyframes wave {
		from {
			transform: rotate(-150deg);
		}
		to {
			transform: rotate(-110deg);
		}
	}

	/* ---------- searching ---------- */
	.st-searching .orbit,
	.st-searching .magnifier,
	.st-searching .mouth.o {
		opacity: 1;
	}
	.st-searching .mouth.smile {
		opacity: 0;
	}
	.st-searching .orbit {
		transform-box: view-box;
		transform-origin: 100px 112px;
		animation: spin 2.4s linear infinite;
	}
	.st-searching .arm-r {
		transform: rotate(-35deg);
	}
	.st-searching .magnifier {
		transform-origin: 20% 20%;
		animation: scan 1.2s ease-in-out infinite alternate;
	}
	.st-searching .pupil {
		animation: look 1.2s ease-in-out infinite alternate;
	}
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
	@keyframes scan {
		from {
			transform: rotate(-18deg);
		}
		to {
			transform: rotate(18deg);
		}
	}
	@keyframes look {
		from {
			transform: translateX(-3px);
		}
		to {
			transform: translateX(4px);
		}
	}

	/* ---------- happy: jump with squash and stretch ---------- */
	.st-happy .figure {
		animation: none;
	}
	.st-happy .squash {
		animation: jump 0.9s cubic-bezier(0.3, 0, 0.3, 1) infinite;
	}
	.st-happy .mouth.open {
		opacity: 1;
	}
	.st-happy .mouth.smile {
		opacity: 0;
	}
	.st-happy .arm-l {
		transform: rotate(120deg);
	}
	.st-happy .arm-r {
		transform: rotate(-120deg);
	}
	.st-happy .confetti {
		opacity: 1;
	}
	.st-happy .bit {
		animation: burst 900ms var(--ease-out, ease-out) both;
		animation-delay: var(--d);
	}
	@keyframes jump {
		0% {
			transform: translateY(0) scale(1.12, 0.86);
		}
		18% {
			transform: translateY(-4px) scale(0.9, 1.12);
		}
		45% {
			transform: translateY(-34px) scale(0.96, 1.04);
		}
		75% {
			transform: translateY(0) scale(1.1, 0.88);
		}
		88% {
			transform: translateY(0) scale(0.97, 1.03);
		}
		100% {
			transform: translateY(0) scale(1.12, 0.86);
		}
	}
	@keyframes burst {
		0% {
			transform: translate(0, 0) rotate(0) scale(0.4);
			opacity: 1;
		}
		80% {
			opacity: 1;
		}
		100% {
			transform: translate(var(--x), var(--y)) rotate(var(--r)) scale(1.1);
			opacity: 0;
		}
	}

	/* ---------- sleepy ---------- */
	.st-sleepy .lids,
	.st-sleepy .zzz {
		opacity: 1;
	}
	.st-sleepy .glow {
		animation: dim 4s ease-in-out infinite;
	}
	.st-sleepy .figure {
		animation-duration: 5s;
	}
	.st-sleepy .pupil {
		transform: translateY(4px);
	}
	.st-sleepy .z {
		animation: zfloat 2.8s ease-in infinite;
	}
	.st-sleepy .z2 {
		animation-delay: 0.9s;
	}
	.st-sleepy .z3 {
		animation-delay: 1.8s;
	}
	@keyframes dim {
		0%,
		100% {
			opacity: 0.25;
		}
		50% {
			opacity: 0.4;
		}
	}
	@keyframes zfloat {
		0% {
			transform: translate(0, 8px);
			opacity: 0;
		}
		30% {
			opacity: 1;
		}
		100% {
			transform: translate(10px, -16px);
			opacity: 0;
		}
	}

	/* ---------- charging: hugs a plug ---------- */
	.st-charging .hug {
		opacity: 1;
	}
	.st-charging .arm-l {
		transform: rotate(-48deg);
	}
	.st-charging .arm-r {
		transform: rotate(48deg);
	}
	.st-charging .bolt {
		transform-origin: center;
		animation: zap 1.1s ease-in-out infinite;
	}
	.st-charging .glow {
		animation-duration: 1.6s;
	}
	@keyframes zap {
		0%,
		100% {
			opacity: 0.7;
			transform: scale(0.92);
		}
		50% {
			opacity: 1;
			transform: scale(1.12);
		}
	}

	/* ---------- sad: droop under a raincloud ---------- */
	.st-sad .cloud,
	.st-sad .mouth.frown {
		opacity: 1;
	}
	.st-sad .mouth.smile {
		opacity: 0;
	}
	.st-sad .figure {
		animation: droop 3s ease-in-out infinite;
	}
	.st-sad .glow {
		animation: dim 4s ease-in-out infinite;
	}
	.st-sad .pupil {
		transform: translateY(5px);
	}
	.st-sad .arm-l {
		transform: rotate(14deg);
	}
	.st-sad .arm-r {
		transform: rotate(-14deg);
	}
	.st-sad .cloud {
		animation: bob 3s ease-in-out infinite;
	}
	.st-sad .drop {
		animation: rain 1s linear infinite;
	}
	.st-sad .d2 {
		animation-delay: 0.33s;
	}
	.st-sad .d3 {
		animation-delay: 0.66s;
	}
	@keyframes droop {
		0%,
		100% {
			transform: translateY(8px) scale(1.02, 0.95);
		}
		50% {
			transform: translateY(10px) scale(1.03, 0.94);
		}
	}
	@keyframes bob {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-3px);
		}
	}
	@keyframes rain {
		0% {
			transform: translateY(0);
			opacity: 0;
		}
		20% {
			opacity: 1;
		}
		100% {
			transform: translateY(22px);
			opacity: 0;
		}
	}
</style>
