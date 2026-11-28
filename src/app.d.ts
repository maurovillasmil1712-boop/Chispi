// See https://svelte.dev/docs/kit/types#app.d.ts
import type { D1Database } from '@cloudflare/workers-types';

declare global {
	namespace App {
		interface Platform {
			env?: {
				DB?: D1Database;
			};
		}
		interface PageState {
			chargerId?: string;
		}
	}
}

export {};
