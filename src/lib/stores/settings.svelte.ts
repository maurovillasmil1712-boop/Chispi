import { i18n, type Locale } from '#lib/i18n/index.svelte';
import { load, save } from './persist';

export type ThemePref = 'system' | 'light' | 'dark';
export type MotionPref = 'system' | 'full' | 'reduced';

interface Settings {
	theme: ThemePref;
	locale: Locale;
	motion: MotionPref;
	onboarded: boolean;
	notifications: 'unset' | 'wanted' | 'declined';
	location: 'unset' | 'granted' | 'denied';
	lastWaveDay: string;
}

const KEY = 'chispi:settings';
const defaults: Settings = {
	theme: 'system',
	locale: 'es',
	motion: 'system',
	onboarded: false,
	notifications: 'unset',
	location: 'unset',
	lastWaveDay: ''
};

export const settings = $state<Settings>({ ...defaults });

/** Live view of the OS and resolved preferences. */
export const env = $state({ systemDark: false, systemReduced: false, standalone: false, ios: false });

export function isDark() {
	return settings.theme === 'dark' || (settings.theme === 'system' && env.systemDark);
}
export function reducedMotion() {
	return settings.motion === 'reduced' || (settings.motion === 'system' && env.systemReduced);
}

let started = false;
export function initSettings() {
	if (started || typeof window === 'undefined') return;
	started = true;
	Object.assign(settings, load(KEY, defaults));
	i18n.locale = settings.locale;

	const dark = matchMedia('(prefers-color-scheme: dark)');
	const motion = matchMedia('(prefers-reduced-motion: reduce)');
	env.systemDark = dark.matches;
	env.systemReduced = motion.matches;
	env.standalone = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
	env.ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
	dark.addEventListener('change', (e) => (env.systemDark = e.matches));
	motion.addEventListener('change', (e) => (env.systemReduced = e.matches));

	$effect.root(() => {
		$effect(() => {
			save(KEY, { ...settings });
		});
		$effect(() => {
			i18n.locale = settings.locale;
			document.documentElement.lang = settings.locale;
		});
		$effect(() => {
			const d = isDark();
			document.documentElement.dataset.theme = d ? 'dark' : 'light';
			document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', d ? '#0A1330' : '#F6F7F2'));
		});
		$effect(() => {
			const m = settings.motion;
			if (m === 'system') delete document.documentElement.dataset.motion;
			else document.documentElement.dataset.motion = m;
		});
	});
}

/** True the first time the app opens on a given day (Chispi waves). */
export function firstOpenToday(): boolean {
	const today = new Date().toISOString().slice(0, 10);
	if (settings.lastWaveDay === today) return false;
	settings.lastWaveDay = today;
	return true;
}
