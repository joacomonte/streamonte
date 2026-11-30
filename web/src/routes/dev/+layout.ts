import { dev } from '$app/env';
import { error } from '@sveltejs/kit';
import type { LayoutLoad } from './$types';

// Todo `/dev/*` (galerías de variantes y sus frames) existe solo en desarrollo: en producción es 404.
export const ssr = false;
export const prerender = false;

export const load: LayoutLoad = () => {
	if (!dev) error(404, 'Not found');
};
