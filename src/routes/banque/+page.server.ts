import { requireViewer } from '$lib/server/guards';
import { getGuildBank } from '$lib/server/settings';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	requireViewer(locals);
	const bank = getGuildBank();
	return { bank: bank && { ...bank, at: new Date(bank.at * 1000) } };
};
