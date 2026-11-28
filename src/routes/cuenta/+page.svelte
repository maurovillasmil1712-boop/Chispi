<script lang="ts">
	// Where the email link lands. One tap connects the phone that asked for the link.
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import Chispi from '#lib/chispi/Chispi.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { apiUrl, deviceId } from '#lib/client/api';
	import { syncMe } from '#lib/stores/me.svelte';
	import { settings } from '#lib/stores/settings.svelte';
	import { t } from '#lib/i18n/index.svelte';

	const token = $derived(page.url.searchParams.get('t') ?? '');
	let result = $state<'idle' | 'busy' | 'ok' | 'expired' | 'error'>(page.url.searchParams.get('r') === 'error' ? 'error' : 'idle');
	let here = $state(false);

	async function connect() {
		result = 'busy';
		try {
			const res = await fetch(apiUrl('/api/auth/verify'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ t: token }) });
			const r = (await res.json()) as { result: 'ok' | 'expired' | 'error'; deviceId?: string };
			result = r.result;
			here = !!r.deviceId && r.deviceId === deviceId();
			if (r.result === 'ok' && here) await syncMe();
		} catch {
			result = 'error';
		}
	}
</script>

<main class="safe-top mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
	<Chispi mood={result === 'ok' ? 'happy' : result === 'expired' || result === 'error' ? 'sad' : result === 'busy' ? 'searching' : 'wave'} size={160} />
	{#if result === 'ok'}
		<h1 class="mt-5 text-[32px]">{t('account.ok')}</h1>
		<p class="mt-2 text-[17px] text-ink-2">{here ? t('account.signedInBody') : t('account.otherDevice')}</p>
		{#if settings.onboarded}
			<button class="squish mt-6 flex min-h-14 items-center gap-2 rounded-full bg-ink px-7 font-semibold text-ground" onclick={() => goto('/ajustes')}><Icon name="gear" size={20} />{t('nav.settings')}</button>
		{/if}
	{:else if result === 'expired' || result === 'error'}
		<h1 class="mt-5 text-[30px]">{t(result === 'expired' ? 'account.expired' : 'account.error')}</h1>
		<a class="squish mt-6 flex min-h-14 items-center gap-2 rounded-full bg-ink px-7 font-semibold text-ground" href="/ajustes#cuenta">{t('account.send')}</a>
	{:else}
		<h1 class="mt-5 text-[32px]">{t('account.confirmTitle')}</h1>
		<p class="mt-2 text-[17px] text-ink-2">{t('account.confirmBody')}</p>
		<button class="squish mt-6 flex min-h-14 items-center gap-2 rounded-full bg-spark px-8 font-semibold text-spark-ink disabled:opacity-60" disabled={result === 'busy' || !token} onclick={connect}>
			<Icon name="bolt" size={20} filled />{t('account.confirm')}
		</button>
	{/if}
</main>
