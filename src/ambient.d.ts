// The two pieces of the Workers runtime module the server code uses. The adapter provides the
// module in `vite dev` too. Declared here so the browser code's DOM types stay untouched.
declare module 'cloudflare:workers' {
	export const env: Record<string, unknown>;
	export function waitUntil(promise: Promise<unknown>): void;
}
