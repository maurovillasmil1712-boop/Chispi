// Turning alerts on and off on this device.
// Web: Web Push with the site's VAPID key. Native app (Capacitor): Firebase Cloud Messaging.
// iPhone and iPad only allow web push for a PWA opened from the home screen (iOS 16.4+).
import { api, publicApi } from './api';
import { env } from '#lib/stores/settings.svelte';
import { me } from '#lib/stores/me.svelte';

export type PushState =
	| 'checking'
	| 'unsupported' // this browser can't receive push
	| 'ios-install' // iPhone/iPad in Safari: add to home screen first
	| 'unconfigured' // the server has no push keys yet
	| 'ask' // never asked
	| 'denied' // blocked in browser settings
	| 'off' // allowed but not subscribed
	| 'on';

export const push = $state<{ state: PushState; busy: boolean; error: string }>({ state: 'checking', busy: false, error: '' });

interface CapacitorGlobal {
	isNativePlatform?: () => boolean;
}
export function isNative(): boolean {
	return !!(globalThis as { Capacitor?: CapacitorGlobal }).Capacitor?.isNativePlatform?.();
}

function webSupported() {
	return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

function keyBytes(b64: string): Uint8Array<ArrayBuffer> {
	const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64.length % 4)) % 4));
	const out = new Uint8Array(new ArrayBuffer(s.length));
	for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
	return out;
}

async function registration() {
	return navigator.serviceWorker.getRegistration().then((r) => r ?? navigator.serviceWorker.ready);
}

/** Work out where this device stands. Cheap; call it when a screen opens. */
export async function refreshPush(): Promise<PushState> {
	if (isNative()) {
		const { PushNotifications } = await import('@capacitor/push-notifications');
		const p = await PushNotifications.checkPermissions();
		push.state = p.receive === 'granted' ? (me.pushSubs > 0 ? 'on' : 'off') : p.receive === 'denied' ? 'denied' : 'ask';
		return push.state;
	}
	if (env.ios && !env.standalone) return (push.state = 'ios-install');
	if (!webSupported()) return (push.state = 'unsupported');
	if (me.status === 'ready' && !me.pushConfigured) return (push.state = 'unconfigured');
	if (Notification.permission === 'denied') return (push.state = 'denied');
	if (Notification.permission === 'default') return (push.state = 'ask');
	try {
		const sub = await (await registration()).pushManager.getSubscription();
		push.state = sub ? 'on' : 'off';
	} catch {
		push.state = 'off';
	}
	return push.state;
}

async function enableNative() {
	const { PushNotifications } = await import('@capacitor/push-notifications');
	let p = await PushNotifications.checkPermissions();
	if (p.receive === 'prompt' || p.receive === 'prompt-with-rationale') p = await PushNotifications.requestPermissions();
	if (p.receive !== 'granted') return (push.state = 'denied');
	await PushNotifications.createChannel?.({ id: 'chargers', name: 'Cargadores libres', importance: 4, vibration: true }).catch(() => undefined);
	const token = await new Promise<string>((resolve, reject) => {
		PushNotifications.addListener('registration', (t) => resolve(t.value));
		PushNotifications.addListener('registrationError', (e) => reject(new Error(e.error)));
		PushNotifications.register();
	});
	// Without the Firebase step in the iOS project (README, "Phase 4"), iOS hands over a raw APNs
	// token, which Firebase can't deliver to. Don't store it; say alerts aren't set up yet.
	if (/^[0-9a-f]{64}$/i.test(token)) return (push.state = 'unconfigured');
	await api('/api/push/fcm', { method: 'POST', body: { token } });
	me.pushSubs = Math.max(1, me.pushSubs);
	return (push.state = 'on');
}

/** Ask for permission (if needed) and subscribe this device. */
export async function enablePush(): Promise<PushState> {
	push.busy = true;
	push.error = '';
	try {
		if (isNative()) return await enableNative();
		if (env.ios && !env.standalone) return (push.state = 'ios-install');
		if (!webSupported()) return (push.state = 'unsupported');
		const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
		if (permission !== 'granted') return (push.state = permission === 'denied' ? 'denied' : 'ask');
		const { publicKey } = await publicApi<{ publicKey: string }>('/api/push/key').catch(() => ({ publicKey: '' }));
		if (!publicKey) return (push.state = 'unconfigured');
		const reg = await registration();
		let sub = await reg.pushManager.getSubscription();
		// A subscription made with an old key can't receive our pushes: start over.
		const current = sub?.options.applicationServerKey ? new Uint8Array(sub.options.applicationServerKey) : null;
		const wanted = keyBytes(publicKey);
		if (sub && current && current.join() !== wanted.join()) {
			await sub.unsubscribe();
			sub = null;
		}
		sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: wanted });
		await api('/api/push/subscribe', { method: 'POST', body: sub.toJSON() });
		me.pushSubs = Math.max(1, me.pushSubs);
		return (push.state = 'on');
	} catch (e) {
		push.error = e instanceof Error ? e.message : String(e);
		return push.state;
	} finally {
		push.busy = false;
	}
}

export async function disablePush(): Promise<void> {
	push.busy = true;
	try {
		if (isNative()) {
			const { PushNotifications } = await import('@capacitor/push-notifications');
			await PushNotifications.unregister();
			await api('/api/push/subscribe', { method: 'DELETE', body: { kind: 'fcm' } }).catch(() => undefined);
		} else {
			const sub = await (await registration()).pushManager.getSubscription();
			if (sub) {
				await api('/api/push/subscribe', { method: 'DELETE', body: { endpoint: sub.endpoint } }).catch(() => undefined);
				await sub.unsubscribe();
			}
		}
		me.pushSubs = 0;
		push.state = 'off';
	} finally {
		push.busy = false;
	}
}

export async function sendTestPush() {
	return api<{ sent: number; failed: number }>('/api/push/test', { method: 'POST' });
}

/** Native app: open the right screen when an alert is tapped. No-op on the web. */
export async function initNativePush(open: (url: string) => void) {
	if (!isNative()) return;
	const { PushNotifications } = await import('@capacitor/push-notifications');
	PushNotifications.addListener('pushNotificationActionPerformed', (a) => {
		const url = (a.notification.data as { url?: string } | undefined)?.url;
		if (url) open(url);
	});
}
