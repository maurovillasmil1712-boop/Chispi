// Hand-drawn silhouettes for the car cast. Every car faces right, in a 3/4 view,
// so both headlights read as eyes on the front fascia. No badges, no logos:
// each car is recognisable by proportion and silhouette only.
import type { BodyId } from './index';
import { makeBody } from './shape';

export interface Eye {
	x: number;
	y: number;
	rx: number;
	ry: number;
}

export interface BodyDef {
	path: string;
	windows: string[];
	pillar?: string; // decorative pillar/accent drawn in accent colour
	accent?: string; // second accent shape (sill stripe etc.)
	accentColor?: string;
	wheels: { x: number; y: number; r: number }[];
	eyeNear: Eye;
	eyeFar: Eye;
	eyeShape?: 'round' | 'square';
	brow?: 'smug' | 'sharp' | 'soft' | 'calm' | 'flat';
	mouth: string; // grille or mouth path
	mouthFill?: boolean;
	lightbar?: string; // path between the headlights
	grilleDots?: { x: number; y: number }; // where the EQ light dots sit on the grille
	port: { x: number; y: number }; // charge port, where the cable plugs in
	groundY: number;
	beltY?: number; // bottom edge of the side windows
}

export const BODIES: Record<BodyId, BodyDef> = {
	// Mercedes GLC: upright mid-size SUV, long bonnet, gently sloping roof, square tail.
	glc: {
		path: 'M24,117 L36,117 A28,28 0 0 1 92,117 L162,117 A28,28 0 0 1 218,117 L230,117 Q244,117 244,103 L243,88 Q242,74 228,72 L192,66 Q178,42 160,35 L58,33 Q42,34 32,50 L20,74 Q14,84 14,98 L14,110 Q14,117 24,117 Z',
		windows: ['M36,68 L46,46 Q50,40 58,40 L104,40 L104,68 Z', 'M112,68 L112,40 L156,41 Q166,43 172,50 L184,68 Z'],
		wheels: [
			{ x: 64, y: 117, r: 23 },
			{ x: 190, y: 117, r: 23 }
		],
		eyeNear: { x: 219, y: 86, rx: 14.5, ry: 15 },
		eyeFar: { x: 240, y: 85, rx: 7, ry: 13.5 },
		brow: 'calm',
		mouth: 'M222,104 Q232,103 243,104 Q241,114 232,114 Q223,114 222,104 Z',
		mouthFill: true,
		
		port: { x: 26, y: 82 },
		groundY: 140
	},
	// Tesla Model 3: low fastback saloon, smooth nose with no grille, glass roof.
	model3: {
		path: 'M22,120 L40,120 A26,26 0 0 1 92,120 L164,120 A26,26 0 0 1 216,120 L232,120 Q246,120 246,108 L245,98 Q244,88 230,86 L198,80 Q172,50 142,46 L102,46 Q74,48 52,68 L26,84 Q14,92 14,106 L14,114 Q14,120 22,120 Z',
		windows: ['M58,76 Q76,57 102,53 L118,53 L118,77 Z', 'M124,77 L124,53 L140,53 Q163,55 185,79 Z'],
		wheels: [
			{ x: 66, y: 120, r: 21 },
			{ x: 190, y: 120, r: 21 }
		],
		eyeNear: { x: 220, y: 96, rx: 13, ry: 11 },
		eyeFar: { x: 238.5, y: 95.5, rx: 6, ry: 10 },
		brow: 'smug',
		mouth: 'M228,112 Q235,115 243,110',
		port: { x: 30, y: 92 },
		groundY: 141
	},
	// Cupra Born: sporty compact hatch, shark-fin C-pillar, copper details.
	born: {
		path: 'M22,119 L35,119 A27,27 0 0 1 89,119 L157,119 A27,27 0 0 1 211,119 L224,119 Q238,119 238,105 L237,94 Q236,82 222,80 L194,74 Q176,46 152,40 L66,38 Q46,39 36,56 L22,80 Q14,90 14,104 L14,112 Q14,119 22,119 Z',
		windows: ['M40,72 L52,50 Q56,45 64,45 L102,45 L90,72 Z', 'M102,72 L116,45 L150,46 Q162,48 180,73 Z'],
		pillar: 'M90,72 L102,45 L116,45 L102,72 Z',
		accent: 'M92,111 L154,111 Q156,111 156,113 L156,115 L92,115 Q90,115 90,113 Z',
		accentColor: '#b4703f',
		wheels: [
			{ x: 62, y: 119, r: 22 },
			{ x: 184, y: 119, r: 22 }
		],
		eyeNear: { x: 211, y: 90, rx: 13.5, ry: 12 },
		eyeFar: { x: 230.5, y: 89.5, rx: 6.5, ry: 11 },
		brow: 'sharp',
		mouth: 'M218,106 L236,105 L233,114 L222,114 Z',
		mouthFill: true,
		port: { x: 26, y: 86 },
		groundY: 141
	},
	// VW ID.3: tall compact hatch, almost no bonnet, light strip joining the headlights.
	id3: {
		path: 'M22,119 L35,119 A27,27 0 0 1 89,119 L153,119 A27,27 0 0 1 207,119 L220,119 Q234,119 234,105 L233,92 Q232,82 220,80 L202,76 Q190,44 168,36 L60,34 Q42,36 34,52 L22,78 Q14,90 14,104 L14,112 Q14,119 22,119 Z',
		windows: ['M40,68 L50,46 Q54,41 62,41 L112,41 L112,68 Z', 'M120,68 L120,41 L164,42 Q176,44 188,70 Z'],
		pillar: 'M24,76 L36,50 Q38,46 42,46 L44,46 L34,70 Z',
		accentColor: '#30343b',
		wheels: [
			{ x: 62, y: 119, r: 22 },
			{ x: 180, y: 119, r: 22 }
		],
		eyeNear: { x: 210, y: 90, rx: 14, ry: 14 },
		eyeFar: { x: 230, y: 89, rx: 7, ry: 13 },
		brow: 'soft',
		mouth: 'M214,109 Q223,118 232,108',
		lightbar: 'M203,107 Q220,109 232.8,104.5',
		port: { x: 26, y: 86 },
		groundY: 141
	},

	// ---- The rest of the cast, built from the shape kit (shape.ts) ----

	// Tesla Model Y: the family planner. Tall smooth crossover, roof sloping all the way back.
	modely: makeBody({ nose: 244, base: 118, wheelR: 23, wheels: [64, 192], hoodY: 82, cowl: [186, 73], roofFront: [150, 37], roofBack: [96, 39], tailTop: [22, 70], belt: 72, bPillar: 122, eyeAspect: 0.8, brow: 'soft', mouth: 'smile' }),
	// VW ID.4: the big-brother SUV. Upright, long roof, light strip across the face.
	id4: makeBody({ nose: 240, base: 118, wheelR: 24, wheels: [64, 186], hoodY: 76, cowl: [196, 70], roofFront: [164, 35], roofBack: [44, 36], tailTop: [20, 52], belt: 68, bPillar: 116, lightbar: true, brow: 'soft', mouth: 'smile' }),
	// Hyundai Ioniq 5: the retro-pixel geek. Boxy hatch, square pixel headlights.
	ioniq5: makeBody({ nose: 238, base: 119, wheelR: 23, wheels: [60, 190], hoodY: 80, cowl: [198, 74], roofFront: [172, 38], roofBack: [36, 38], tailTop: [17, 54], belt: 70, bPillar: 118, eyeShape: 'square', eyeScale: 0.86, brow: 'flat', mouth: 'flat' }),
	// Kia EV6: the sporty sprinter. Low crossover with a fast rear.
	ev6: makeBody({ nose: 244, base: 118, wheelR: 23, wheels: [62, 190], hoodY: 84, cowl: [192, 76], roofFront: [152, 44], roofBack: [86, 46], tailTop: [20, 66], belt: 76, bPillar: 120, eyeAspect: 0.78, brow: 'sharp', mouth: 'grin' }),
	// BMW i4: the smooth cruiser. Long four-door coupe.
	i4: makeBody({ nose: 246, base: 120, wheelR: 21, wheels: [64, 192], hoodY: 86, cowl: [196, 80], roofFront: [158, 48], roofBack: [104, 48], tailTop: [18, 78], belt: 80, bPillar: 126, eyeAspect: 0.82, brow: 'calm', mouth: 'smile' }),
	// BMW iX: the tall, serious one. Big upright SUV, straight brows, big grille.
	ix: makeBody({ nose: 244, base: 116, wheelR: 25, wheels: [66, 192], hoodY: 70, cowl: [202, 65], roofFront: [174, 31], roofBack: [38, 31], tailTop: [16, 46], belt: 64, bPillar: 120, eyeAspect: 0.72, brow: 'flat', mouth: 'grille' }),
	// Renault 5: the tiny retro star. Short and tall, big round eyes.
	r5: makeBody({ tail: 28, nose: 222, base: 119, wheelR: 22, wheels: [68, 180], hoodY: 80, cowl: [194, 74], roofFront: [170, 40], roofBack: [52, 40], tailTop: [30, 56], belt: 72, bPillar: 122, eyeScale: 1.08, eyeAspect: 1.05, brow: 'soft', mouth: 'smile' }),
	// MG4: the budget hero. Sporty low hatch, a cheeky sharp brow.
	mg4: makeBody({ nose: 238, base: 119, wheelR: 22, wheels: [62, 184], hoodY: 82, cowl: [190, 74], roofFront: [160, 40], roofBack: [60, 42], tailTop: [18, 60], belt: 74, bPillar: 118, eyeAspect: 0.8, brow: 'sharp', mouth: 'smile' }),
	// BYD Dolphin: the bubbly one. Round tall hatch, big eyes, big grin.
	dolphin: makeBody({ tail: 18, nose: 232, base: 119, wheelR: 22, wheels: [62, 182], hoodY: 80, cowl: [190, 74], roofFront: [164, 37], roofBack: [52, 37], tailTop: [20, 58], belt: 72, bPillar: 118, eyeScale: 1.06, brow: 'soft', mouth: 'grin' }),
	// BYD Seal: the sleek swimmer. Low fastback saloon.
	seal: makeBody({ nose: 246, base: 120, wheelR: 21, wheels: [64, 192], hoodY: 88, cowl: [194, 82], roofFront: [156, 49], roofBack: [106, 49], tailTop: [18, 80], belt: 82, bPillar: 126, eyeAspect: 0.75, brow: 'sharp', mouth: 'smile' }),
	// Polestar 2: the minimalist. Raised fastback, flat brows, flat mouth.
	polestar2: makeBody({ nose: 242, base: 119, wheelR: 22, wheels: [62, 188], hoodY: 84, cowl: [194, 78], roofFront: [158, 42], roofBack: [94, 44], tailTop: [18, 72], belt: 76, bPillar: 120, eyeAspect: 0.85, brow: 'flat', mouth: 'flat' }),
	// Porsche Taycan: the show-off. Very low, very long, smug lids.
	taycan: makeBody({ nose: 248, base: 121, wheelR: 22, wheels: [62, 196], hoodY: 89, cowl: [190, 85], roofFront: [152, 55], roofBack: [108, 55], tailTop: [16, 84], belt: 87, bPillar: 128, eyeScale: 0.8, eyeAspect: 0.82, brow: 'smug', mouth: 'grin' }),
	// Mercedes EQA: GLC's little cousin. Compact SUV with the EQ light strip.
	eqa: makeBody({ nose: 238, base: 118, wheelR: 22, wheels: [62, 184], hoodY: 76, cowl: [194, 70], roofFront: [164, 37], roofBack: [50, 39], tailTop: [18, 58], belt: 70, bPillar: 116, lightbar: true, brow: 'calm', mouth: 'grille' }),
	// Mercedes EQB: the boxy cousin with seven seats.
	eqb: makeBody({ nose: 240, base: 117, wheelR: 23, wheels: [64, 188], hoodY: 74, cowl: [198, 68], roofFront: [168, 33], roofBack: [28, 33], tailTop: [16, 44], belt: 66, bPillar: 116, lightbar: true, brow: 'calm', mouth: 'grille' }),
	// Mercedes EQE: the cab-forward cousin. Short bonnet, one long arc.
	eqe: makeBody({ nose: 244, base: 120, wheelR: 21, wheels: [62, 194], hoodY: 86, cowl: [206, 80], roofFront: [166, 46], roofBack: [98, 46], tailTop: [18, 80], belt: 80, bPillar: 128, lightbar: true, eyeAspect: 0.8, brow: 'calm', mouth: 'smile' }),
	// Mercedes EQS: the eldest cousin. The longest arc of the family.
	eqs: makeBody({ tail: 10, nose: 248, base: 120, wheelR: 22, wheels: [60, 198], hoodY: 86, cowl: [210, 80], roofFront: [170, 45], roofBack: [94, 45], tailTop: [14, 82], belt: 80, bPillar: 128, lightbar: true, eyeAspect: 0.8, brow: 'calm', mouth: 'grille' }),
	// Any other EV: a blank-slate cute hatchback.
	generic: makeBody({ tail: 24, nose: 226, base: 119, wheelR: 22, wheels: [64, 184], hoodY: 80, cowl: [192, 74], roofFront: [166, 38], roofBack: [50, 38], tailTop: [26, 56], belt: 72, bPillar: 120, brow: 'soft', mouth: 'smile' })
};
