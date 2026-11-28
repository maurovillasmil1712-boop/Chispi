<script lang="ts">
	import { goto } from '$app/navigation';
	import Chispi from '#lib/chispi/Chispi.svelte';
	import CarCharacter from '#lib/cars/CarCharacter.svelte';
	import CarPicker from '#lib/components/CarPicker.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { garage, chooseModel, currentModel, currentVariant } from '#lib/stores/garage.svelte';
	import { modelName, eqFace } from '#lib/cars';
	import { settings, env } from '#lib/stores/settings.svelte';
	import { locate, location } from '#lib/stores/location.svelte';
	import { t, i18n } from '#lib/i18n/index.svelte';
	import { enablePush } from '#lib/client/push.svelte';
	import { syncMe } from '#lib/stores/me.svelte';

	type Step = 'hello' | 'car' | 'variant' | 'color' | 'location' | 'notifications';
	let step = $state<Step>('hello');
	let dir = $state(1);
	const model = $derived(currentModel());
	const steps = $derived<Step[]>(model.askVariant ? ['hello', 'car', 'variant', 'color', 'location', 'notifications'] : ['hello', 'car', 'color', 'location', 'notifications']);
	const idx = $derived(steps.indexOf(step));

	function next() {
		dir = 1;
		if (idx < steps.length - 1) step = steps[idx + 1];
		else finish();
	}
	function back() {
		dir = -1;
		if (idx > 0) step = steps[idx - 1];
	}
	function finish() {
		settings.onboarded = true;
		goto('/', { replaceState: true });
	}

	let locMsg = $state('');
	async function askLocation() {
		const ok = await locate();
		locMsg = ok ? t('onboarding.locationOk') : t('onboarding.locationDenied');
		setTimeout(next, ok ? 900 : 1600);
	}

	let notifMsg = $state('');
	let notifBusy = $state(false);
	async function askNotifications() {
		settings.notifications = 'wanted';
		// iPhone only allows push once Chispi is on the home screen: explain, and carry on.
		if (env.ios && !env.standalone) {
			notifMsg = t('onboarding.notificationsIos');
			setTimeout(finish, 2600);
			return;
		}
		notifBusy = true;
		await syncMe();
		const state = await enablePush();
		notifBusy = false;
		if (state === 'on') {
			notifMsg = t('onboarding.notificationsOn');
			setTimeout(finish, 900);
		} else finish();
	}

	const chispiMood = $derived(step === 'hello' ? 'wave' : step === 'location' ? (location.status === 'locating' ? 'searching' : 'idle') : step === 'notifications' ? 'happy' : 'idle');
</script>

<main class="safe-top safe-bottom mx-auto flex min-h-dvh max-w-xl flex-col px-5">
	<!-- Progress -->
	<div class="flex items-center gap-3 pt-2">
		{#if idx > 0}
			<button class="squish grid h-11 w-11 place-items-center rounded-full bg-surface-2" aria-label={t('onboarding.back')} onclick={back}><Icon name="back" /></button>
		{:else}
			<span class="h-11 w-11"></span>
		{/if}
		<div class="flex flex-1 gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={idx + 1} aria-label={t('onboarding.step', { n: idx + 1, total: steps.length })}>
			{#each steps as s, i (s)}
				<span class="h-2 flex-1 rounded-full {i <= idx ? 'bg-spark-deep' : 'bg-surface-3'} transition-colors duration-300"></span>
			{/each}
		</div>
		<span class="h-11 w-11"></span>
	</div>

	{#key step}
		<section class="step flex flex-1 flex-col pt-6 pb-4" style="--dir:{dir}">
			{#if step === 'hello'}
				<div class="flex flex-1 flex-col items-center justify-center text-center">
					<Chispi mood="wave" size={210} />
					<h1 class="mt-6 text-[44px]">{t('onboarding.hello')}</h1>
					<p class="mt-3 max-w-[22rem] text-[19px] text-ink-2">{t('onboarding.helloBody')}</p>
				</div>
				<button class="cta squish" onclick={next}>{t('onboarding.start')}</button>
			{:else if step === 'car'}
				<h1 class="text-[34px]">{t('onboarding.pickCar')}</h1>
				<p class="mt-2 mb-5 text-[17px] text-ink-2">{t('onboarding.pickCarBody')}</p>
				<div class="flex-1"><CarPicker selected={garage.modelId} onpick={chooseModel} /></div>
				<div class="sticky-cta sticky bottom-0 z-10 -mx-5 mt-3 px-5 pt-4 pb-1"><button class="cta squish w-full" onclick={next}>{t('onboarding.next')}</button></div>
			{:else if step === 'variant'}
				<h1 class="text-[34px]">{t('onboarding.variantTitle')}</h1>
				<p class="mt-2 mb-5 text-[17px] text-ink-2">{t('onboarding.variantBody')}</p>
				<div class="flex justify-center py-2"><CarCharacter body={model.body} color={garage.color} mood="plugged" width={280} glowGrille={eqFace(model, currentVariant())} /></div>
				<div class="mt-4 flex flex-1 flex-col gap-2.5" role="radiogroup">
					{#each model.variants as v (v.id)}
						<button
							role="radio"
							aria-checked={garage.variantId === v.id}
							class="squish flex min-h-16 items-center justify-between gap-3 rounded-[var(--radius-card)] px-5 py-3 text-left {garage.variantId === v.id ? 'bg-spark/30 ring-[3px] ring-spark-deep' : 'bg-surface-2'}"
							onclick={() => (garage.variantId = v.id)}
						>
							<span>
								<span class="block font-semibold">{v.name}</span>
								<span class="block text-[14px] text-ink-2">{v.kind === 'bev' ? t('onboarding.bev') : t('onboarding.phev')} · {v.usableKwh} kWh · AC {v.acKw} kW{v.dcKw ? ` · DC ${v.dcKw} kW` : ''}</span>
							</span>
							{#if garage.variantId === v.id}<Icon name="check" class="shrink-0 text-spark-deep" />{/if}
						</button>
					{/each}
				</div>
				<button class="cta squish mt-5" onclick={next}>{t('onboarding.next')}</button>
			{:else if step === 'color'}
				<h1 class="text-[34px]">{t('onboarding.pickColor')}</h1>
				<p class="mt-2 text-[17px] text-ink-2">{t('onboarding.pickColorBody')}</p>
				<div class="flex flex-1 flex-col items-center justify-center">
					<div class="stage grid w-full place-items-center rounded-[32px] bg-surface-2 py-10">
						<CarCharacter body={model.body} color={garage.color} mood="happy" width={300} label={modelName(model, i18n.locale)} glowGrille={eqFace(model, currentVariant())} />
					</div>
					<div class="mt-6 flex flex-wrap justify-center gap-3" role="radiogroup" aria-label={t('onboarding.pickColor')}>
						{#each model.colors as col (col)}
							<button
								role="radio"
								aria-checked={garage.color === col}
								aria-label={col}
								class="swatch squish h-14 w-14 rounded-full" class:sel={garage.color === col}
								style="background:{col}"
								onclick={() => (garage.color = col)}
							></button>
						{/each}
						<label class="swatch squish relative grid h-14 w-14 cursor-pointer place-items-center rounded-full bg-surface-2 text-ink" aria-label="Color">
							<Icon name="plus" />
							<input type="color" class="absolute inset-0 opacity-0" bind:value={garage.color} />
						</label>
					</div>
				</div>
				<button class="cta squish mt-5" onclick={next}>{t('onboarding.next')}</button>
			{:else if step === 'location'}
				<div class="flex flex-1 flex-col items-center justify-center text-center">
					<Chispi mood={chispiMood} size={170} />
					<h1 class="mt-6 text-[34px]">{t('onboarding.location')}</h1>
					<p class="mt-3 max-w-[22rem] text-[17px] text-ink-2">{t('onboarding.locationBody')}</p>
					{#if locMsg}<p class="mt-4 font-semibold" role="status">{locMsg}</p>{/if}
				</div>
				<button class="cta squish" onclick={askLocation} disabled={location.status === 'locating'}><Icon name="locate" />{t('onboarding.allowLocation')}</button>
				<button class="ghost squish mt-2" onclick={next}>{t('onboarding.notNow')}</button>
			{:else if step === 'notifications'}
				<div class="flex flex-1 flex-col items-center justify-center text-center">
					<div class="relative">
						<Chispi mood="happy" size={170} />
					</div>
					<h1 class="mt-6 text-[34px]">{t('onboarding.notifications')}</h1>
					<p class="mt-3 max-w-[22rem] text-[17px] text-ink-2">{t('onboarding.notificationsBody')}</p>
					{#if notifMsg}<p class="mt-4 max-w-[22rem] rounded-2xl bg-surface-2 px-4 py-2 text-[15px] font-semibold" role="status">{notifMsg}</p>{/if}
				</div>
				<button class="cta squish" onclick={askNotifications} disabled={notifBusy}><Icon name="bell" />{t('onboarding.allowNotifications')}</button>
				<button
					class="ghost squish mt-2"
					onclick={() => {
						settings.notifications = 'declined';
						finish();
					}}>{t('onboarding.notNow')}</button
				>
			{/if}
		</section>
	{/key}
</main>

<style>
	.cta {
		display: flex;
		min-height: 60px;
		align-items: center;
		justify-content: center;
		gap: 10px;
		border-radius: 999px;
		background: var(--ink);
		color: var(--ground);
		font-size: 18px;
		font-weight: 700;
	}
	.cta:disabled {
		opacity: 0.6;
	}
	.ghost {
		min-height: 52px;
		border-radius: 999px;
		font-weight: 600;
		color: var(--ink-2);
	}
	.step {
		animation: step-in 460ms var(--ease-out) both;
	}
	@keyframes step-in {
		from {
			opacity: 0;
			transform: translateX(calc(var(--dir) * 40px));
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	.sticky-cta {
		background: linear-gradient(to top, var(--ground) 70%, transparent);
	}
	.swatch {
		box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--ink) 16%, transparent);
	}
	.swatch.sel {
		outline: 3px solid var(--ink);
		outline-offset: 4px;
	}
</style>
