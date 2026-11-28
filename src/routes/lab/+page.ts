import { error } from '@sveltejs/kit';
import { dev } from '$app/env';

// The car lab is a dev tool for checking the cast side by side. Production answers 404.
export const load = () => {
	if (!dev) error(404, 'not found');
};
