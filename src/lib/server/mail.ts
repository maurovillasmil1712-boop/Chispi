// Magic-link emails for optional accounts. Uses Resend's HTTP API (free tier: 3,000 emails a month)
// when RESEND_API_KEY is set. Without it, accounts stay switched off and the app says so.
import type { Env } from './env';

export function mailConfigured(env: Env) {
	return !!env.RESEND_API_KEY && !!env.MAIL_FROM;
}

export async function sendMagicLink(env: Env, to: string, link: string, locale: 'es' | 'en') {
	const es = locale !== 'en';
	const subject = es ? 'Tu enlace para entrar en Chispi' : 'Your Chispi sign-in link';
	const text = es
		? `¡Hola! Pulsa este enlace para conectar este dispositivo a tu cuenta de Chispi:\n\n${link}\n\nCaduca en 20 minutos. Si no lo pediste tú, ignora este correo.`
		: `Hi! Tap this link to connect this device to your Chispi account:\n\n${link}\n\nIt expires in 20 minutes. If you didn't ask for it, ignore this email.`;
	const res = await fetch('https://api.resend.com/emails', {
		method: 'POST',
		headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
		body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text })
	});
	if (!res.ok) throw new Error(`mail failed: ${res.status}`);
}
