import { fail } from '@sveltejs/kit';
import { compareHouses, listAuctionHouses, pricedItems, refreshPrices, type AuctionHouseChoice } from '$lib/server/auction';
import { housesForGuild } from '$lib/auction-houses';
import { audit, diff } from '$lib/server/audit';
import { BattlenetError, isConfigured } from '$lib/server/battlenet';
import { BotError, botReady, textChannels } from '$lib/server/bot';
import { requireOfficer } from '$lib/server/guards';
import { refreshGateway } from '$lib/server/gateway';
import { craftSchema, getAuctionatorRealm, getAuctionStatus, getCrafts, getGuild, getPriceChannel, setAuctionatorRealm, setCrafts, setPriceChannel } from '$lib/server/settings';
import { auctionatorOverview } from '$lib/server/auctionator';
import { SERVER_TYPE_INFO } from '$lib/game/forever';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requireOfficer(locals);
	let channels: { id: string; name: string }[] = [];
	let channelsError: string | null = null;
	if (botReady()) {
		try {
			channels = (await textChannels()).map((c) => ({ id: c.id, name: c.name }));
		} catch (e) {
			channelsError = e instanceof BotError ? e.message : 'Discord antwortet nicht.';
		}
	} else channelsError = 'Der Bot ist nicht konfiguriert (Admin → Discord-Verbindung): Die Aufträge bleiben auf der Seite.';

	// Hôtels des ventes : seulement avec Battle.net connecté.
	const battlenet = isConfigured();
	let houses: AuctionHouseChoice[] = [];
	let housesError: string | null = null;
	if (battlenet) {
		try {
			houses = await listAuctionHouses();
		} catch (e) {
			housesError = e instanceof BattlenetError ? e.message : 'Battle.net antwortet nicht: Liste der Auktionshäuser nicht verfügbar.';
		}
	}
	const settings = getCrafts();
	return {
		channelId: settings.channelId,
		auction: settings.auctionRuleset && settings.auctionHouse ? `${settings.auctionRuleset}:${settings.auctionHouse}` : '',
		channels,
		channelsError,
		battlenet,
		houses,
		housesError,
		auctionStatus: getAuctionStatus(),
		// Vorauswahl der Auktionshäuser nach dem Gildenprofil.
		guildFilter: (() => {
			const g = getGuild();
			return { serverType: g?.serverType ?? null, serverLabel: g?.serverType ? SERVER_TYPE_INFO[g.serverType].label : null, faction: g?.faction ?? null };
		})(),
		priceChannel: getPriceChannel() ?? '',
		pricedItems: pricedItems(),
		auctionator: auctionatorOverview(),
		auctionatorRealm: getAuctionatorRealm() ?? ''
	};
};

// Actions nommées seulement : SvelteKit refuse « default » à côté d'une action nommée (erreur 500).
export const actions: Actions = {
	save: async ({ locals, request }) => {
		requireOfficer(locals);
		const form = await request.formData();
		const [ruleset, house] = String(form.get('auction') ?? '').split(':');
		const parsed = craftSchema.safeParse({ channelId: form.get('channelId') ?? '', auctionRuleset: ruleset || null, auctionHouse: house || null });
		if (!parsed.success) return fail(400, { error: parsed.error.issues[0].message });
		const current = getCrafts();
		setCrafts(parsed.data);
		audit(locals, 'crafts.update', { label: 'Handwerksaufträge', url: '/admin/commandes' }, diff(current, parsed.data, ['channelId', 'auctionRuleset', 'auctionHouse']));
		// Nouvel HV : ses prix tout de suite, sans attendre l'heure suivante.
		const changed = parsed.data.auctionHouse && (parsed.data.auctionHouse !== current.auctionHouse || parsed.data.auctionRuleset !== current.auctionRuleset);
		return { saved: true, prices: changed ? await refreshPrices() : null };
	},
	priceChannel: async ({ locals, request }) => {
		requireOfficer(locals);
		const value = String((await request.formData()).get('priceChannel') ?? '');
		if (value && !/^\d{17,20}$/.test(value)) return fail(400, { error: 'Ungültiger Kanal' });
		const before = getPriceChannel();
		setPriceChannel(value || null);
		if (before !== (value || null)) audit(locals, 'crafts.update', { label: 'Preisabfrage', url: '/admin/commandes' }, { preiskanal: `${before ?? '—'} → ${value || '—'}` });
		// Nachrichten empfangen (oder nicht mehr): Gateway mit passenden Intents neu verbinden.
		refreshGateway();
		return { priceChannelSaved: true };
	},
	// Welcher Realm aus den Auctionator-Dateien gilt (leer: automatisch nach Gildenprofil).
	auctionatorRealm: async ({ locals, request }) => {
		requireOfficer(locals);
		const value = String((await request.formData()).get('realm') ?? '').slice(0, 100);
		const before = getAuctionatorRealm();
		setAuctionatorRealm(value || null);
		if (before !== (value || null)) audit(locals, 'crafts.update', { label: 'Auctionator', url: '/admin/commandes' }, { realm: `${before ?? 'automatisch'} → ${value || 'automatisch'}` });
		return { auctionatorSaved: true };
	},
	compare: async ({ locals }) => {
		requireOfficer(locals);
		try {
			const all = await listAuctionHouses();
			const suitable = housesForGuild(all, getGuild());
			// Höchstens 8 Häuser: jede Abfrage liest das ganze Angebot eines Hauses.
			const candidates = (suitable.length ? suitable : all).slice(0, 8);
			if (candidates.length < 2) return fail(400, { error: 'Es gibt nur ein passendes Auktionshaus: Ein Vergleich ist nicht nötig.' });
			const { items, read } = await compareHouses(candidates);
			if (!items.length) return fail(400, { error: `Kein geeigneter Gegenstand gefunden (${read} Häuser gelesen). Später noch einmal versuchen.` });
			return { comparison: { houses: candidates.map((h) => ({ key: `${h.ruleset}:${h.house}`, name: h.name, rulesetName: h.rulesetName })), items } };
		} catch (e) {
			return fail(400, { error: e instanceof BattlenetError ? e.message : 'Battle.net antwortet nicht.' });
		}
	},
	prices: async ({ locals }) => {
		requireOfficer(locals);
		return { prices: await refreshPrices() };
	}
};
