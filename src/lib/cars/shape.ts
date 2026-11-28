// A small shape kit for the rest of the cast. The four original cars are drawn by hand
// in bodies.ts; the others come from these parameters, so every car shares the same
// line weight, wheel arches, glasshouse and face rules and reads as one family.
// Everything faces right in the same 3/4 view, eyes in the headlights.
import type { BodyDef, Eye } from './bodies';

type Pt = [number, number];

export interface ShapeParams {
	/** x of the rear bumper (default 14) */
	tail?: number;
	/** x of the front bumper */
	nose: number;
	/** y of the body's bottom edge, which is also the wheel centre line */
	base: number;
	wheelR: number;
	/** x of the rear and front wheel centres */
	wheels: [number, number];
	/** y of the front edge of the bonnet */
	hoodY: number;
	/** where the bonnet meets the windscreen */
	cowl: Pt;
	/** top of the windscreen */
	roofFront: Pt;
	/** where the roof starts dropping at the back */
	roofBack: Pt;
	/** top of the tailgate or boot */
	tailTop: Pt;
	/** belt line: bottom edge of the side windows */
	belt: number;
	/** x of the B pillar between the two side windows */
	bPillar: number;
	eyeScale?: number;
	/** ry / rx of the near headlight */
	eyeAspect?: number;
	eyeShape?: 'round' | 'square';
	brow?: BodyDef['brow'];
	mouth?: 'smile' | 'grin' | 'grille' | 'flat';
	lightbar?: boolean;
	pillarColor?: string;
	/** a stripe along the sill, in accent colour */
	sill?: string;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const P = (x: number, y: number) => `${r1(x)},${r1(y)}`;

function lerp(a: Pt, b: Pt, t: number): Pt {
	return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** x on the segment a→b at height y (clamped to the segment). */
function xAt(a: Pt, b: Pt, y: number): number {
	if (a[1] === b[1]) return a[0];
	const t = Math.min(1, Math.max(0, (y - a[1]) / (b[1] - a[1])));
	return a[0] + (b[0] - a[0]) * t;
}

/** y of the roof line at x, between roofBack and roofFront. */
function roofAt(p: ShapeParams, x: number): number {
	const [bx, by] = p.roofBack;
	const [fx, fy] = p.roofFront;
	if (x <= bx) return by;
	if (x >= fx) return fy;
	return by + ((x - bx) / (fx - bx)) * (fy - by);
}

export function makeBody(p: ShapeParams): BodyDef {
	const tail = p.tail ?? 14;
	const { nose, base, wheelR, hoodY, cowl, roofFront: rf, roofBack: rb, tailTop: tt } = p;
	const arch = wheelR + 5;
	const [wr, wf] = p.wheels;

	// Windscreen: from cowl up to just before the roof, rounded over the top.
	const wsTop = lerp(cowl, rf, 0.82);
	// Rear: from the end of the roof down to the tailgate.
	const rearTop: Pt = [rb[0] - 8, rb[1] + (tt[1] - rb[1]) * 0.12 + 2];

	const path = [
		`M${P(tail + 10, base)}`,
		`L${P(wr - arch, base)}`,
		`A${arch},${arch} 0 0 1 ${P(wr + arch, base)}`,
		`L${P(wf - arch, base)}`,
		`A${arch},${arch} 0 0 1 ${P(wf + arch, base)}`,
		`L${P(nose - 12, base)}`,
		`Q${P(nose, base)} ${P(nose, base - 13)}`,
		`L${P(nose - 1, hoodY + 12)}`,
		`Q${P(nose - 2, hoodY)} ${P(nose - 16, hoodY - 2)}`,
		`L${P(cowl[0], cowl[1])}`,
		`L${P(wsTop[0], wsTop[1])}`,
		`Q${P(rf[0], rf[1])} ${P(rf[0] - 14, rf[1])}`,
		`L${P(rb[0] + 10, rb[1])}`,
		`Q${P(rb[0], rb[1])} ${P(rearTop[0], rearTop[1])}`,
		`L${P(tt[0], tt[1])}`,
		`Q${P(tail, tt[1] + 2)} ${P(tail, tt[1] + 14)}`,
		`L${P(tail, base - 9)}`,
		`Q${P(tail, base)} ${P(tail + 10, base)}`,
		'Z'
	].join(' ');

	// Side windows sit inside the glasshouse, inset from the pillars.
	const top = (x: number) => roofAt(p, x) + 7;
	const frontEdge = (y: number) => xAt(cowl, rf, y) - 8;
	// Rear pillar line runs from the end of the roof to the tailgate top, then a fixed C-pillar.
	const rearEdge = (y: number) => {
		const x = y <= tt[1] ? xAt(rb, tt, y) : tt[0];
		return Math.max(x, tail + 8) + 14;
	};
	const fx = frontEdge(p.belt);
	const fTopY = top(p.bPillar + 10) + 0;
	const fTopX = frontEdge(fTopY);
	const bf = p.bPillar + 4;
	const br = p.bPillar - 4;
	const rTopY = top(br);
	const rTopX = rearEdge(rTopY);
	const rBotX = rearEdge(p.belt);
	const windows = [
		`M${P(bf, p.belt)} L${P(bf, top(bf))} L${P(fTopX - 4, fTopY)} Q${P(fTopX + 2, fTopY)} ${P(fTopX + 3, fTopY + 4)} L${P(fx, p.belt)} Z`,
		`M${P(rBotX, p.belt)} L${P(rTopX + 4, rTopY)} Q${P(rTopX + 6, top(rTopX + 6))} ${P(rTopX + 12, top(rTopX + 12))} L${P(br, top(br))} L${P(br, p.belt)} Z`
	];

	const s = p.eyeScale ?? 1;
	const aspect = p.eyeAspect ?? 1;
	const eyeY = hoodY + 12 * s;
	const eyeNear: Eye = { x: nose - 25 * Math.min(1.1, s), y: eyeY, rx: 13.5 * s, ry: 13.5 * s * aspect };
	const eyeFar: Eye = { x: nose - 6, y: eyeY - 1, rx: 6.5 * s, ry: 12.5 * s * aspect };

	const my = Math.min(eyeY + eyeNear.ry + 7, base - 7);
	const mouths = {
		smile: `M${P(nose - 22, my - 1)} Q${P(nose - 12, my + 8)} ${P(nose - 2, my - 2)}`,
		flat: `M${P(nose - 20, my + 1)} Q${P(nose - 11, my + 3)} ${P(nose - 3, my + 1)}`,
		grin: `M${P(nose - 23, my - 3)} Q${P(nose - 12, my - 4)} ${P(nose - 1, my - 3)} Q${P(nose - 4, my + 9)} ${P(nose - 12, my + 9)} Q${P(nose - 21, my + 9)} ${P(nose - 23, my - 3)} Z`,
		grille: `M${P(nose - 24, my - 4)} Q${P(nose - 12, my - 5)} ${P(nose - 1, my - 4)} Q${P(nose - 2, my + 7)} ${P(nose - 12, my + 7)} Q${P(nose - 23, my + 7)} ${P(nose - 24, my - 4)} Z`
	};
	const mouthKind = p.mouth ?? 'smile';

	const accentParts: string[] = [];
	if (p.sill) accentParts.push(`M${P(wr + arch + 4, base - 8)} L${P(wf - arch - 4, base - 8)} L${P(wf - arch - 4, base - 4)} L${P(wr + arch + 4, base - 4)} Z`);

	return {
		path,
		windows,
		pillar: p.pillarColor ? `M${P(br, p.belt)} L${P(br, top(br))} L${P(bf, top(bf))} L${P(bf, p.belt)} Z` : undefined,
		accent: accentParts.length ? accentParts.join(' ') : undefined,
		accentColor: p.pillarColor ?? p.sill,
		wheels: [
			{ x: wr, y: base, r: wheelR },
			{ x: wf, y: base, r: wheelR }
		],
		eyeNear,
		eyeFar,
		eyeShape: p.eyeShape,
		brow: p.brow ?? 'soft',
		mouth: mouths[mouthKind],
		mouthFill: mouthKind === 'grin' || mouthKind === 'grille',
		// The EQ / ID light strip runs under both headlights, like a glowing lower lash.
		lightbar: p.lightbar
			? `M${P(eyeNear.x - eyeNear.rx * 0.5, eyeY + eyeNear.ry + 3)} Q${P((eyeNear.x + eyeFar.x) / 2, eyeY + eyeNear.ry + 5)} ${P(eyeFar.x + eyeFar.rx * 0.4, eyeFar.y + eyeFar.ry + 2.5)}`
			: undefined,
		grilleDots: { x: nose - 18, y: my + 1 },
		port: { x: tail + 12, y: p.belt + 14 },
		groundY: base + wheelR,
		beltY: p.belt
	};
}
