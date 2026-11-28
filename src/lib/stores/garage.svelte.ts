import { getModel, getVariant } from '#lib/cars';
import { load, save } from './persist';

interface Garage {
	modelId: string;
	variantId: string;
	color: string;
	battery: number;
	chargerKw: number;
}

const KEY = 'chispi:garage';
const glc = getModel('glc');
const defaults: Garage = { modelId: 'glc', variantId: glc.variants[0].id, color: glc.defaultColor, battery: 42, chargerKw: 50 };

export const garage = $state<Garage>({ ...defaults });

export function currentModel() {
	return getModel(garage.modelId);
}
export function currentVariant() {
	return getVariant(currentModel(), garage.variantId);
}

export function chooseModel(id: string) {
	const m = getModel(id);
	garage.modelId = m.id;
	garage.variantId = m.variants[0].id;
	garage.color = m.defaultColor;
}

let started = false;
export function initGarage() {
	if (started || typeof window === 'undefined') return;
	started = true;
	Object.assign(garage, load(KEY, defaults));
	$effect.root(() => {
		$effect(() => save(KEY, { ...garage }));
	});
}
