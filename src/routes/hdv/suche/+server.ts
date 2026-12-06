import { error, json } from '@sveltejs/kit';
import { searchItems } from '$lib/server/price-check';
import type { RequestHandler } from './$types';

// Vorschläge der Auktionshaussuche (/hdv) beim Tippen: nur für angemeldete Mitglieder, wie die Seite.
export const GET: RequestHandler = ({ locals, url }) => {
	if (!locals.user && !locals.admin) error(404);
	return json(searchItems(url.searchParams.get('q')?.slice(0, 100) ?? ''));
};
