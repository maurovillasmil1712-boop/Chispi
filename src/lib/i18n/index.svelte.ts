import es from './es.json';
import en from './en.json';

export type Locale = 'es' | 'en';
const dicts: Record<Locale, unknown> = { es, en };

export const i18n = $state<{ locale: Locale }>({ locale: 'es' });

function lookup(locale: Locale, key: string): string | undefined {
	let node: unknown = dicts[locale];
	for (const part of key.split('.')) {
		if (node && typeof node === 'object' && part in node) node = (node as Record<string, unknown>)[part];
		else return undefined;
	}
	return typeof node === 'string' ? node : undefined;
}

/** Translate a key. Reactive: reading i18n.locale ties the caller to locale changes. */
export function t(key: string, params?: Record<string, string | number>): string {
	const s = lookup(i18n.locale, key) ?? lookup('es', key) ?? key;
	if (!params) return s;
	return s.replace(/\{(\w+)\}/g, (_, k) => (k in params ? String(params[k]) : `{${k}}`));
}

export function relativeTime(iso: string | null | undefined): string {
	if (!iso) return t('time.never');
	const diff = (Date.now() - new Date(iso).getTime()) / 1000;
	if (diff < 60) return t('time.justNow');
	if (diff < 3600) return t('time.minutes', { n: Math.round(diff / 60) });
	if (diff < 86400) return t('time.hours', { n: Math.round(diff / 3600) });
	if (diff < 86400 * 45) return t('time.days', { n: Math.round(diff / 86400) });
	if (diff < 86400 * 365) return t('time.months', { n: Math.round(diff / (86400 * 30)) });
	return t('time.years', { n: Math.round(diff / (86400 * 365)) });
}

export function formatDistance(m: number): string {
	const loc = i18n.locale === 'es' ? 'es-ES' : 'en-GB';
	if (m < 1000) return `${Math.round(m / 10) * 10} m`;
	return `${(m / 1000).toLocaleString(loc, { maximumFractionDigits: m < 10000 ? 1 : 0 })} km`;
}

export function formatDate(iso: string | null | undefined): string {
	if (!iso) return '';
	return new Date(iso).toLocaleDateString(i18n.locale === 'es' ? 'es-ES' : 'en-GB', {
		day: 'numeric',
		month: 'long',
		year: 'numeric'
	});
}
