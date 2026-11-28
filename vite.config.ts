import adapterCloudflare from '@sveltejs/adapter-cloudflare';
import adapterStatic from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';

// Two builds from one codebase:
//   npm run build      → the website and API on Cloudflare Workers (adapter-cloudflare)
//   npm run build:app  → static files for the Capacitor app in build-app/ (no server inside;
//                         it talks to https://chispiapp.com, see .env.app)
export default defineConfig(({ mode }) => {
	const app = mode === 'app';

	// The app build has no Workers runtime. Server files still get analysed, so give them a stub.
	const workersStub: Plugin = {
		name: 'chispi-workers-stub',
		resolveId: (id) => (id === 'cloudflare:workers' ? '\0cloudflare-workers-stub' : undefined),
		load: (id) => (id === '\0cloudflare-workers-stub' ? 'export const env = {}; export function waitUntil() {}' : undefined)
	};

	return {
		plugins: [
			tailwindcss(),
			app && workersStub,
			sveltekit({
				compilerOptions: {
					runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
				},
				adapter: app ? adapterStatic({ pages: 'build-app', assets: 'build-app', fallback: 'index.html', strict: false }) : adapterCloudflare(),
				// Native apps don't use the service worker; native push replaces it.
				serviceWorker: { register: !app }
			})
		],
		server: { host: true }
	};
});
