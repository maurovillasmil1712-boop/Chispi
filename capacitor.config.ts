import type { CapacitorConfig } from '@capacitor/cli';

// The native app wraps the static build in build-app/ (npm run build:app) and calls the live API.
const config: CapacitorConfig = {
	appId: 'com.chispiapp.app',
	appName: 'Chispi',
	webDir: 'build-app',
	backgroundColor: '#0A1330',
	android: { allowMixedContent: false },
	ios: { contentInset: 'never' },
	plugins: {
		PushNotifications: { presentationOptions: ['badge', 'sound', 'alert'] }
	}
};

export default config;
