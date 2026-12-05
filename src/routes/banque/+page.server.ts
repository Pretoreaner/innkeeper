import { isConfigured } from '$lib/server/battlenet';
import { requireViewer } from '$lib/server/guards';
import { getGuildBank } from '$lib/server/settings';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	requireViewer(locals);
	const bank = getGuildBank();
	// Les icônes viennent de l'API Battle.net : sans elle, la page reste une liste de noms.
	return { bank: bank && { ...bank, at: new Date(bank.at * 1000) }, icons: isConfigured() };
};
