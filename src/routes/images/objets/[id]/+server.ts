import { error } from '@sveltejs/kit';
import { serveUpload } from '$lib/server/guild-form';
import { itemIcon } from '$lib/server/item-icons';
import type { RequestHandler } from './$types';

// Réservé aux membres, comme la page Banque.
export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user && !locals.admin) error(404);
	return serveUpload(/^\d{1,9}$/.test(params.id) ? await itemIcon(Number(params.id)) : null);
};
