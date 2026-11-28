<script lang="ts">
	import Chispi from '#lib/chispi/Chispi.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import SparkToggle from '#lib/components/SparkToggle.svelte';
	import { currentVariant } from '#lib/stores/garage.svelte';
	import { env } from '#lib/stores/settings.svelte';
	import { t } from '#lib/i18n/index.svelte';

	const variant = $derived(currentVariant());
	const conn = $derived(variant.kind === 'phev' ? t('connectors.TYPE2') : t('connectors.CCS2'));
</script>

<header class="flex items-center justify-between pt-3 pb-4">
	<h1 class="text-[38px]">{t('alerts.title')}</h1>
	<span class="rounded-full bg-spark px-3 py-1 text-[13px] font-bold text-spark-ink">{t('alerts.soon')}</span>
</header>

<section class="flex flex-col items-center rounded-[32px] bg-surface-2 px-6 pt-8 pb-7 text-center">
	<Chispi mood="sleepy" size={150} />
	<h2 class="mt-4 text-[26px]">{t('alerts.empty')}</h2>
	<p class="mt-2 max-w-[24rem] text-[16px] text-ink-2">{t('alerts.emptyBody')}</p>
</section>

<section class="mt-4 rounded-[32px] bg-surface-2 p-5">
	<h2 class="text-[22px]">{t('alerts.previewRule')}</h2>
	<div class="mt-3 flex items-center gap-3 rounded-2xl bg-surface p-4 opacity-80">
		<span class="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-free/25 text-free-ink"><Icon name="bell" /></span>
		<p class="flex-1 font-semibold">{t('alerts.ruleSample', { km: 2, kw: variant.kind === 'phev' ? 11 : 50, conn })}</p>
		<SparkToggle checked={true} disabled label={t('alerts.previewRule')} />
	</div>
	<div class="mt-2 flex items-center gap-3 rounded-2xl bg-surface p-4 opacity-80">
		<span class="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-surface-2 text-ink-2"><Icon name="moon" /></span>
		<div class="flex-1">
			<p class="font-semibold">{t('alerts.quiet')}</p>
			<p class="text-[14px] text-ink-2">{t('alerts.quietSample')} · {t('alerts.maxPerHour', { n: 3 })}</p>
		</div>
		<SparkToggle checked={true} disabled label={t('alerts.quiet')} />
	</div>
</section>

<section class="mt-4 rounded-[32px] bg-ink p-5 text-ground {env.ios && env.standalone ? 'hidden' : ''}">
	<div class="flex items-start gap-3">
		<div class="shrink-0"><Chispi mood="idle" size={70} /></div>
		<div>
			<h2 class="text-[22px]">{t('alerts.iosTitle')}</h2>
			<p class="mt-1 text-[15px] opacity-80">{t('alerts.iosBody')}</p>
		</div>
	</div>
	<ol class="mt-4 flex flex-col gap-2">
		<li class="flex items-center gap-3 rounded-2xl bg-ground/10 p-3"><span class="grid h-10 w-10 place-items-center rounded-full bg-spark text-spark-ink"><Icon name="share" size={20} /></span>{t('alerts.ios1')}</li>
		<li class="flex items-center gap-3 rounded-2xl bg-ground/10 p-3"><span class="grid h-10 w-10 place-items-center rounded-full bg-spark text-spark-ink"><Icon name="plus" size={20} /></span>{t('alerts.ios2')}</li>
		<li class="flex items-center gap-3 rounded-2xl bg-ground/10 p-3"><span class="grid h-10 w-10 place-items-center rounded-full bg-spark text-spark-ink"><Icon name="bolt" size={20} filled /></span>{t('alerts.ios3')}</li>
	</ol>
</section>
