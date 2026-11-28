<script lang="ts">
	import { BODIES } from './bodies';
	import type { BodyId } from './index';

	export type CarMood = 'idle' | 'happy' | 'driving' | 'plugged' | 'sleeping';

	interface Props {
		body: BodyId;
		color: string;
		mood?: CarMood;
		width?: number;
		label?: string;
		/** Electric GLC gets the glowing light-bar grille; plug-in hybrids keep a plain grille. */
		glowGrille?: boolean;
		class?: string;
	}
	let { body, color, mood = 'idle', width = 260, label = '', glowGrille = false, class: cls = '' }: Props = $props();

	const b = $derived(BODIES[body]);
	const n = $derived(b.eyeNear);
	const f = $derived(b.eyeFar);
	const uid = Math.random().toString(36).slice(2, 8);
	const belt = $derived(b.beltY ?? 70);
	const dots = $derived(b.grilleDots ?? { x: 226, y: 108 });

	// Light paint (white, silver, yellow) needs a darker window/outline balance.
	function luminance(hex: string) {
		const n = parseInt(hex.slice(1), 16);
		const r = (n >> 16) & 255,
			g = (n >> 8) & 255,
			bl = n & 255;
		return (0.299 * r + 0.587 * g + 0.114 * bl) / 255;
	}
	const light = $derived(luminance(color) > 0.6);
	const dark = $derived(luminance(color) < 0.18);
	const outline = '#151b2e';

	const spokes = [0, 72, 144, 216, 288];
</script>

<svg
	viewBox="-44 0 304 152"
	width={width}
	height={(width * 152) / 304}
	role="img"
	aria-label={label}
	class="car mood-{mood} {cls}"
	style="--paint:{color}"
>
	<defs>
		<clipPath id="clip-{uid}"><path d={b.path} /></clipPath>
		<clipPath id="win-{uid}">
			{#each b.windows as w (w)}<path d={w} />{/each}
		</clipPath>
		<radialGradient id="beam-{uid}">
			<stop offset="0" stop-color="#fff3b0" stop-opacity="0.9" />
			<stop offset="1" stop-color="#fff3b0" stop-opacity="0" />
		</radialGradient>
	</defs>

	<!-- Ground shadow -->
	<ellipse class="shadow" cx="128" cy={b.groundY} rx="118" ry="6" fill="currentColor" opacity="0.14" />

	<!-- Speed lines (driving) -->
	<g class="speed" stroke="currentColor" stroke-width="4" stroke-linecap="round" opacity="0">
		<line class="sl s1" x1="-36" y1="62" x2="-6" y2="62" />
		<line class="sl s2" x1="-42" y1="84" x2="-2" y2="84" />
		<line class="sl s3" x1="-30" y1="104" x2="-4" y2="104" />
	</g>

	<!-- Charging cable (plugged) -->
	<g class="cable" opacity="0">
		<path d="M{b.port.x},{b.port.y} C{b.port.x - 30},{b.port.y + 6} -10,{b.groundY - 2} -40,{b.groundY - 2}" fill="none" stroke={outline} stroke-width="5" stroke-linecap="round" />
		<path d="M{b.port.x},{b.port.y} C{b.port.x - 30},{b.port.y + 6} -10,{b.groundY - 2} -40,{b.groundY - 2}" fill="none" stroke="#34d399" stroke-width="2" stroke-linecap="round" />
		<rect x={b.port.x - 4} y={b.port.y - 6} width="10" height="12" rx="3" fill="#eef2ff" stroke={outline} stroke-width="2.5" />
		<g class="pulse">
			<path d="M-34,{b.groundY - 9} l-5,8 h4 l-2,7 l7,-9 h-4 z" fill="#ffd23f" stroke={outline} stroke-width="1.5" stroke-linejoin="round" />
		</g>
	</g>

	<g class="whole">
		<!-- Wheels -->
		{#each b.wheels as w, i (i)}
			<g class="wheel">
				<circle cx={w.x} cy={w.y} r={w.r} fill="#1f2433" stroke={outline} stroke-width="3.5" />
				<g class="rim" style="transform-origin:{w.x}px {w.y}px">
					<circle cx={w.x} cy={w.y} r={w.r * 0.56} fill="#d5dae3" stroke={outline} stroke-width="2.5" />
					{#each spokes as a (a)}
						<line
							x1={w.x}
							y1={w.y}
							x2={w.x + Math.cos((a * Math.PI) / 180) * w.r * 0.5}
							y2={w.y + Math.sin((a * Math.PI) / 180) * w.r * 0.5}
							stroke="#8a93a6"
							stroke-width="3"
							stroke-linecap="round"
						/>
					{/each}
					<circle cx={w.x} cy={w.y} r={w.r * 0.17} fill="#5d667c" />
				</g>
			</g>
		{/each}

		<!-- Body (bounces on the suspension) -->
		<g class="bodywork">
			<path d={b.path} fill={color} />
			<g clip-path="url(#clip-{uid})">
				<rect x="0" y="0" width="260" height="58" fill="#fff" opacity={light ? 0.35 : 0.18} />
				<rect x="0" y="104" width="260" height="30" fill="#000" opacity={dark ? 0.35 : 0.12} />
				{#if b.accent}<path d={b.accent} fill={b.accentColor} />{/if}
			</g>
			{#each b.windows as w (w)}
				<path d={w} fill={light ? '#26324f' : '#2b3858'} stroke={outline} stroke-width="3" stroke-linejoin="round" />
			{/each}
			<!-- Window shine, kept inside the glass -->
			<g clip-path="url(#win-{uid})" opacity="0.55">
				<path d="M{b.wheels[0].x - 6},{belt} L{b.wheels[0].x + 22},20 L{b.wheels[0].x + 34},20 L{b.wheels[0].x + 6},{belt} Z" fill="#9fb4e0" opacity="0.5" />
				<path d="M{b.wheels[1].x - 50},{belt} L{b.wheels[1].x - 26},20 L{b.wheels[1].x - 20},20 L{b.wheels[1].x - 44},{belt} Z" fill="#9fb4e0" opacity="0.4" />
			</g>
			{#if b.pillar}<path d={b.pillar} fill={b.accentColor} stroke={outline} stroke-width="2.5" stroke-linejoin="round" />{/if}
			<path d={b.path} fill="none" stroke={outline} stroke-width="3.5" stroke-linejoin="round" />

			<!-- Door line and handle -->
			<path d="M{b.wheels[0].x + 46},{b.wheels[0].y - 6} L{b.wheels[0].x + 46},{belt + 2}" stroke={outline} stroke-width="2" opacity="0.35" />
			<rect x={b.wheels[0].x + 54} y={belt + 9} width="14" height="4" rx="2" fill={outline} opacity="0.35" />

			<!-- Face -->
			<g class="face">
				{#if glowGrille}
					<path d={b.mouth} fill="#2b3858" stroke={outline} stroke-width="2.5" stroke-linejoin="round" />
					<g class="grille-dots">
						{#each [0, 1, 2, 3] as i (i)}
							<circle cx={dots.x + i * 4.5} cy={dots.y} r="1.3" fill="#bfe6ff" />
						{/each}
					</g>
				{:else if b.mouthFill}
					<path d={b.mouth} fill="#2b3858" stroke={outline} stroke-width="2.5" stroke-linejoin="round" />
				{:else}
					<path d={b.mouth} fill="none" stroke={outline} stroke-width="3" stroke-linecap="round" />
				{/if}

				{#if b.lightbar}
					<path d={b.lightbar} fill="none" stroke={outline} stroke-width="5.5" stroke-linecap="round" />
					<path class="strip" d={b.lightbar} fill="none" stroke="#fff6c8" stroke-width="2.5" stroke-linecap="round" />
				{/if}

				<!-- Headlight beams (happy) -->
				<g class="beams" opacity="0">
					<circle cx={b.eyeNear.x} cy={b.eyeNear.y} r={b.eyeNear.rx * 2.2} fill="url(#beam-{uid})" />
					<circle cx={b.eyeFar.x} cy={b.eyeFar.y} r={b.eyeFar.ry * 1.8} fill="url(#beam-{uid})" />
				</g>

				{#each [b.eyeNear, b.eyeFar] as e, i (i)}
					<g class="eye" style="transform-origin:{e.x}px {e.y}px">
						{#if b.eyeShape === 'square'}
							<!-- Pixel headlights: the geek's square eyes -->
							<rect x={e.x - e.rx} y={e.y - e.ry} width={e.rx * 2} height={e.ry * 2} rx={e.rx * 0.28} fill="#fffdf2" stroke={outline} stroke-width="2.5" />
							<rect class="pupil" x={e.x - e.rx * 0.28} y={e.y - e.ry * 0.42} width={e.rx * 1} height={e.ry * 1.1} rx={e.rx * 0.12} fill="#1b2440" />
							<rect x={e.x + e.rx * 0.2} y={e.y - e.ry * 0.36} width={Math.max(2, e.rx * 0.3)} height={Math.max(2, e.rx * 0.3)} fill="#fff" />
						{:else}
							<ellipse cx={e.x} cy={e.y} rx={e.rx} ry={e.ry} fill="#fffdf2" stroke={outline} stroke-width="2.5" />
							<ellipse class="pupil" cx={e.x + e.rx * 0.22} cy={e.y + e.ry * 0.12} rx={e.rx * 0.5} ry={e.ry * 0.58} fill="#1b2440" />
							<circle cx={e.x + e.rx * 0.38} cy={e.y - e.ry * 0.22} r={Math.max(1.2, e.rx * 0.2)} fill="#fff" />
						{/if}
					</g>
					<!-- Closed eye (sleeping) -->
					<g class="closed" opacity="0">
						{#if b.eyeShape === 'square'}
							<rect x={e.x - e.rx} y={e.y - e.ry} width={e.rx * 2} height={e.ry * 2} rx={e.rx * 0.28} fill="#e9e3c9" stroke={outline} stroke-width="2.5" />
						{:else}
							<ellipse cx={e.x} cy={e.y} rx={e.rx} ry={e.ry} fill="#e9e3c9" stroke={outline} stroke-width="2.5" />
						{/if}
						<path d="M{e.x - e.rx * 0.75},{e.y} Q{e.x},{e.y + e.ry * 0.6} {e.x + e.rx * 0.75},{e.y}" fill="none" stroke={outline} stroke-width="2.5" stroke-linecap="round" />
					</g>
				{/each}

				<!-- Brows give each car its personality -->
				{#if b.brow === 'smug'}
					<!-- Half-lowered lids: the know-it-all look -->
					<path d="M{n.x - n.rx - 1},{n.y - n.ry - 1} H{n.x + n.rx + 1} V{n.y - n.ry * 0.25} Q{n.x},{n.y + n.ry * 0.05} {n.x - n.rx - 1},{n.y - n.ry * 0.25} Z" fill={color} clip-path="url(#clip-{uid})" />
					<path d="M{n.x - n.rx},{n.y - n.ry * 0.25} Q{n.x},{n.y + n.ry * 0.05} {n.x + n.rx},{n.y - n.ry * 0.25}" fill="none" stroke={outline} stroke-width="2.5" stroke-linecap="round" />
					<path d="M{f.x - f.rx - 1},{f.y - f.ry - 1} H{f.x + f.rx + 1} V{f.y - f.ry * 0.25} Q{f.x},{f.y} {f.x - f.rx - 1},{f.y - f.ry * 0.25} Z" fill={color} clip-path="url(#clip-{uid})" />
					<path d="M{f.x - f.rx},{f.y - f.ry * 0.25} Q{f.x},{f.y} {f.x + f.rx},{f.y - f.ry * 0.25}" fill="none" stroke={outline} stroke-width="2" stroke-linecap="round" />
				{:else if b.brow === 'sharp'}
					<path d="M{n.x - n.rx},{n.y - n.ry - 6} L{n.x + n.rx},{n.y - n.ry + 1}" stroke={outline} stroke-width="4" stroke-linecap="round" />
					<path d="M{f.x - f.rx},{f.y - f.ry - 3} L{f.x + f.rx},{f.y - f.ry + 1}" stroke={outline} stroke-width="3.5" stroke-linecap="round" />
				{:else if b.brow === 'flat'}
					<path d="M{n.x - n.rx * 0.8},{n.y - n.ry - 5} L{n.x + n.rx * 0.8},{n.y - n.ry - 5}" stroke={outline} stroke-width="3.5" stroke-linecap="round" />
					<path d="M{f.x - f.rx * 0.8},{f.y - f.ry - 4} L{f.x + f.rx * 0.8},{f.y - f.ry - 4}" stroke={outline} stroke-width="3" stroke-linecap="round" />
				{:else if b.brow === 'calm'}
					<path d="M{n.x - n.rx * 0.7},{n.y - n.ry - 5} Q{n.x},{n.y - n.ry - 8} {n.x + n.rx * 0.7},{n.y - n.ry - 5}" fill="none" stroke={outline} stroke-width="3" stroke-linecap="round" />
				{:else}
					<path d="M{n.x - n.rx * 0.7},{n.y - n.ry - 4} Q{n.x},{n.y - n.ry - 10} {n.x + n.rx * 0.7},{n.y - n.ry - 4}" fill="none" stroke={outline} stroke-width="3" stroke-linecap="round" />
				{/if}
			</g>
		</g>
	</g>

	<!-- Zzz (sleeping) -->
	<g class="zzz" opacity="0" font-family="Fredoka Variable, sans-serif" font-weight="700" fill="currentColor">
		<text class="z z1" x="236" y="58" font-size="16">z</text>
		<text class="z z2" x="246" y="44" font-size="12">z</text>
	</g>
</svg>

<style>
	.car {
		overflow: visible;
		display: block;
		color: var(--ink);
	}
	.car * {
		transform-box: view-box;
	}
	.speed,
	.cable,
	.beams,
	.zzz,
	.closed {
		transition: opacity 240ms ease;
	}

	/* idle: breathing bounce on the suspension */
	.bodywork {
		animation: breathe 2.6s ease-in-out infinite;
	}
	@keyframes breathe {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(1.8px);
		}
	}
	.eye {
		transition: transform 90ms ease;
	}

	/* happy: wheels hop, headlights blink */
	.mood-happy .whole {
		animation: hop 0.75s cubic-bezier(0.3, 0, 0.3, 1) infinite;
	}
	.mood-happy .bodywork {
		animation: none;
	}
	.mood-happy .eye {
		animation: blink 1.5s infinite;
	}
	.mood-happy .beams {
		opacity: 1;
		animation: flash 1.5s infinite;
	}
	@keyframes hop {
		0%,
		100% {
			transform: translateY(0);
		}
		40% {
			transform: translateY(-14px);
		}
		70% {
			transform: translateY(0);
		}
		80% {
			transform: translateY(-3px);
		}
	}
	@keyframes blink {
		0%,
		12%,
		24%,
		100% {
			transform: scaleY(1);
		}
		6%,
		18% {
			transform: scaleY(0.1);
		}
	}
	@keyframes flash {
		0%,
		30%,
		100% {
			opacity: 1;
		}
		6%,
		18% {
			opacity: 0;
		}
	}

	/* driving: wheels spin, body leans back, speed lines */
	.mood-driving .rim {
		animation: spin 0.45s linear infinite;
		transform-box: view-box;
	}
	.mood-driving .bodywork {
		animation: lean 0.3s ease-in-out infinite alternate;
		transform-origin: 40px 120px;
	}
	.mood-driving .speed {
		opacity: 0.35;
	}
	.mood-driving .sl {
		animation: dash 0.6s linear infinite;
	}
	.mood-driving .s2 {
		animation-delay: 0.2s;
	}
	.mood-driving .s3 {
		animation-delay: 0.4s;
	}
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
	@keyframes lean {
		from {
			transform: rotate(-2deg) translateY(-1px);
		}
		to {
			transform: rotate(-2.6deg) translateY(0);
		}
	}
	@keyframes dash {
		0% {
			transform: translateX(20px);
			opacity: 0;
		}
		30% {
			opacity: 1;
		}
		100% {
			transform: translateX(-30px);
			opacity: 0;
		}
	}

	/* plugged in: cable, lightning pulse travelling along it */
	.mood-plugged .cable {
		opacity: 1;
	}
	.mood-plugged .pulse {
		animation: pulse 1.4s ease-in-out infinite;
	}
	@keyframes pulse {
		0% {
			transform: translate(0, 0) scale(0.7);
			opacity: 0;
		}
		20% {
			opacity: 1;
		}
		60% {
			transform: translate(46px, -10px) scale(1);
			opacity: 1;
		}
		100% {
			transform: translate(62px, -40px) scale(0.6);
			opacity: 0;
		}
	}

	/* sleeping: headlights closed, gentle sway */
	.mood-sleeping .eye {
		opacity: 0;
	}
	.mood-sleeping .closed,
	.mood-sleeping .zzz {
		opacity: 1;
	}
	.mood-sleeping .bodywork {
		animation: sway 3.4s ease-in-out infinite;
		transform-origin: 128px 140px;
	}
	.mood-sleeping .z {
		animation: zfloat 2.6s ease-in infinite;
	}
	.mood-sleeping .z2 {
		animation-delay: 1.3s;
	}
	@keyframes sway {
		0%,
		100% {
			transform: rotate(-1deg);
		}
		50% {
			transform: rotate(1deg);
		}
	}
	@keyframes zfloat {
		0% {
			transform: translate(0, 6px);
			opacity: 0;
		}
		30% {
			opacity: 0.8;
		}
		100% {
			transform: translate(8px, -14px);
			opacity: 0;
		}
	}
</style>
