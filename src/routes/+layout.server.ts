import { publicConfig } from '$lib/server/config';
import { openOrdersFor } from '$lib/server/crafts';
import { unseenDepartures } from '$lib/server/departures';
import { dueReviewCount } from '$lib/server/progression';
import { pendingCount } from '$lib/server/recruitment';
import { hasAuctionPrices } from '$lib/server/price-check';
import { getGameImport, getGuildBank } from '$lib/server/settings';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals, url }) => {
	// Lire le chemin rend ce chargement dépendant de la page : les compteurs du menu sont
	// recalculés à chaque navigation, sinon ils restent figés après une décision.
	void url.pathname;
	const officer = Boolean(locals.admin || locals.user?.permission === 'officer');
	const gameImport = locals.user || locals.admin ? getGameImport() : null;
	return {
		user: locals.user,
		candidate: locals.candidate,
		admin: locals.admin,
		// Admin local ou admin Discord : réglages de l'instance.
		instanceAdmin: Boolean(locals.admin || locals.user?.instanceAdmin),
		config: publicConfig(),
		pendingApplications: officer ? pendingCount() : 0,
		dueReviews: officer ? dueReviewCount() : 0,
		// Départs de la guilde que personne n'a encore vus.
		unseenDepartures: officer ? unseenDepartures() : 0,
		// Commandes de craft ouvertes pour une recette que le joueur connaît.
		craftOrders: locals.user ? openOrdersFor(locals.user.id) : 0,
		hasBank: Boolean((locals.user || locals.admin) && getGuildBank()),
		// Auktionshaussuche (Fork): sobald Preise da sind (Battle.net oder Auctionator).
		hasPrices: Boolean((locals.user || locals.admin) && hasAuctionPrices()),
		// Dernier import du registre de guilde, pour les badges « vu en jeu ».
		gameImportAt: gameImport ? new Date(gameImport.appliedAt * 1000) : null
	};
};
