import { json } from '@sveltejs/kit';
import { AuctionatorError, importAuctionator, unpackUpload } from '$lib/server/auctionator';
import { logAction } from '$lib/server/bot';
import { fillAuctionNames } from '$lib/server/price-check';
import { authenticate, SyncError } from '$lib/server/sync';
import type { RequestHandler } from './$types';

// Adresse der App InnkeeperSync für die Datei Auctionator.lua (Auktionspreise des Addons
// Auctionator), gzip-gepackt oder roh (application/octet-stream). Jede gültige Sync-Taste darf
// senden: Es sind nur Preise.

const failure = (e: unknown) => {
	if (e instanceof SyncError) return json({ error: e.message }, { status: e.status });
	if (e instanceof AuctionatorError) return json({ error: e.message }, { status: 400 });
	throw e;
};

export const POST: RequestHandler = async ({ request }) => {
	try {
		const who = await authenticate(request.headers.get('authorization'));
		const result = importAuctionator(unpackUpload(new Uint8Array(await request.arrayBuffer())), who.user.displayName);
		if (!result.unchanged) {
			logAction(`💰 Auctionator-Preise von ${who.user.displayName}: ${result.realms.map((r) => `${r.name} (${r.updated} aktualisiert)`).join(', ')}`);
			void fillAuctionNames(fetch, 2000).catch(() => {});
		}
		return json(result);
	} catch (e) {
		return failure(e);
	}
};
