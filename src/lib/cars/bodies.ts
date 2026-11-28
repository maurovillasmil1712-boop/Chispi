// Hand-drawn silhouettes for the car cast. Every car faces right, in a 3/4 view,
// so both headlights read as eyes on the front fascia. No badges, no logos:
// each car is recognisable by proportion and silhouette only.
import type { BodyId } from './index';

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
	brow?: 'smug' | 'sharp' | 'soft' | 'calm';
	mouth: string; // grille or mouth path
	mouthFill?: boolean;
	lightbar?: string; // path between the headlights
	port: { x: number; y: number }; // charge port, where the cable plugs in
	groundY: number;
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
		lightbar: 'M224,90 L223,90',
		port: { x: 26, y: 86 },
		groundY: 141
	}
};
