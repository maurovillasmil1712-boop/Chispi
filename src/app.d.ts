// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	interface ImportMetaEnv {
		/** Where the API lives. Empty on the web (same origin); https://chispiapp.com in the native app. */
		readonly VITE_API_BASE?: string;
	}
	namespace App {
		interface PageState {
			chargerId?: string;
		}
	}
}

export {};
