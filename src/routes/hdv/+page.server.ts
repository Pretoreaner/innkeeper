import { requireViewer } from '$lib/server/guards';
import { hasAuctionPrices, priceDetails } from '$lib/server/price-check';
import type { PageServerLoad } from './$types';

// Auktionshaussuche: Preise aus Battle.net (stapelbare Waren) und hochgeladenen Auctionator-Scans.
export const load: PageServerLoad = ({ locals, url }) => {
	requireViewer(locals);
	const id = Number(url.searchParams.get('item'));
	return {
		available: hasAuctionPrices(),
		item: Number.isSafeInteger(id) && id > 0 ? priceDetails(id) : null,
		asked: url.searchParams.has('item')
	};
};
