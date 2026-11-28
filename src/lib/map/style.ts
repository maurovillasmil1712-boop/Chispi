// Takes the OpenFreeMap "positron" style and repaints it in Chispi's palette,
// so the map looks like part of the app in both light and dark mode.
import type { StyleSpecification, LayerSpecification } from 'maplibre-gl';

export const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';

interface Palette {
	bg: string;
	land: string;
	park: string;
	water: string;
	waterLabel: string;
	building: string;
	roadMajor: string;
	roadMinor: string;
	roadCase: string;
	rail: string;
	boundary: string;
	label: string;
	labelHalo: string;
	labelMinor: string;
}

const LIGHT: Palette = {
	bg: '#f2f4ee',
	land: '#eceee6',
	park: '#d9efdf',
	water: '#bfe0f2',
	waterLabel: '#4a7d9c',
	building: '#e3e6dd',
	roadMajor: '#ffffff',
	roadMinor: '#fbfbf8',
	roadCase: '#dfe2d8',
	rail: '#d3d7cc',
	boundary: '#b8bfcc',
	label: '#3d4762',
	labelHalo: '#f6f7f2',
	labelMinor: '#76809a'
};

const DARK: Palette = {
	bg: '#0c1636',
	land: '#0e1a3e',
	park: '#10304a',
	water: '#071029',
	waterLabel: '#5b77b0',
	building: '#15234d',
	roadMajor: '#26386e',
	roadMinor: '#1b2a57',
	roadCase: '#0c1636',
	rail: '#1f2d5a',
	boundary: '#3a4c80',
	label: '#c6d0ee',
	labelHalo: '#0a1330',
	labelMinor: '#8090b8'
};

type AnyLayer = LayerSpecification & { 'source-layer'?: string; paint?: Record<string, unknown>; layout?: Record<string, unknown> };

export function paintStyle(style: StyleSpecification, dark: boolean): StyleSpecification {
	const p = dark ? DARK : LIGHT;
	const layers: LayerSpecification[] = [];
	for (const raw of style.layers as AnyLayer[]) {
		const l = { ...raw, paint: { ...(raw.paint ?? {}) }, layout: { ...(raw.layout ?? {}) } } as AnyLayer;
		const sl = l['source-layer'];
		const id = l.id.toLowerCase();

		// Drop clutter: POI icons, house numbers, aeroway labels.
		if (sl === 'poi' || sl === 'housenumber' || sl === 'aerodrome_label' || sl === 'mountain_peak') continue;

		if (l.type === 'background') l.paint!['background-color'] = p.bg;
		else if (l.type === 'fill') {
			if (sl === 'water') l.paint!['fill-color'] = p.water;
			else if (sl === 'park' || id.includes('park') || id.includes('wood') || id.includes('grass')) l.paint!['fill-color'] = p.park;
			else if (sl === 'building') {
				l.paint!['fill-color'] = p.building;
				delete l.paint!['fill-outline-color'];
			} else if (sl === 'landcover' || sl === 'landuse') l.paint!['fill-color'] = p.land;
			else if (sl === 'aeroway') l.paint!['fill-color'] = p.roadMinor;
		} else if (l.type === 'line') {
			if (sl === 'waterway') l.paint!['line-color'] = p.water;
			else if (sl === 'boundary') l.paint!['line-color'] = p.boundary;
			else if (sl === 'transportation') {
				if (id.includes('rail') || id.includes('transit')) l.paint!['line-color'] = p.rail;
				else if (id.includes('casing') || id.includes('case')) l.paint!['line-color'] = p.roadCase;
				else if (id.includes('motorway') || id.includes('trunk') || id.includes('primary') || id.includes('major')) l.paint!['line-color'] = p.roadMajor;
				else l.paint!['line-color'] = p.roadMinor;
			} else if (sl === 'aeroway') l.paint!['line-color'] = p.roadMinor;
		} else if (l.type === 'symbol') {
			if (sl === 'water_name') {
				l.paint!['text-color'] = p.waterLabel;
				l.paint!['text-halo-color'] = p.labelHalo;
			} else if (sl === 'place') {
				// Big city names sit right under the you-are-here car at street zoom; keep them for the overview only.
				if (/city|capital/.test(id)) l.maxzoom = 11;
				l.paint!['text-color'] = p.label;
				l.paint!['text-halo-color'] = p.labelHalo;
				l.paint!['text-halo-width'] = 1.6;
			} else {
				l.paint!['text-color'] = p.labelMinor;
				l.paint!['text-halo-color'] = p.labelHalo;
			}
		}
		layers.push(l);
	}
	return { ...style, layers };
}

let cached: StyleSpecification | null = null;
export async function loadStyle(dark: boolean): Promise<StyleSpecification> {
	if (!cached) {
		const res = await fetch(STYLE_URL);
		if (!res.ok) throw new Error(`style ${res.status}`);
		cached = (await res.json()) as StyleSpecification;
	}
	return paintStyle(cached, dark);
}

/** Used when the tile server can't be reached: a plain ground so the markers still work. */
export function emptyStyle(dark: boolean): StyleSpecification {
	return {
		version: 8,
		sources: {},
		layers: [{ id: 'bg', type: 'background', paint: { 'background-color': dark ? DARK.bg : LIGHT.bg } }]
	};
}
