import { fail } from '@sveltejs/kit';
import { audit } from '$lib/server/audit';
import { requireUser } from '$lib/server/guards';
import { ImportError } from '$lib/server/game-import';
import { AuctionatorError, importAuctionator, MAX_AUCTIONATOR_BYTES, unpackUpload } from '$lib/server/auctionator';
import { logAction } from '$lib/server/bot';
import { fillAuctionNames } from '$lib/server/price-check';
import { createSyncToken, importForUser, listSyncTokens, MAX_TOKENS, revokeSyncToken, SyncError } from '$lib/server/sync';
import type { Actions, PageServerLoad } from './$types';
import { LOCALE } from '$lib/lang';

export const load: PageServerLoad = ({ locals, url }) => {
	const user = requireUser(locals);
	return { tokens: listSyncTokens(user.id), maxTokens: MAX_TOKENS, officer: user.permission === 'officer', origin: url.origin };
};

// Größte Datei, die von Hand hochgeladen wird (eine große Gilde mit Rezepten bleibt deutlich darunter).
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export const actions: Actions = {
	// Ohne App: die Datei InnkeeperSync.lua aus SavedVariables von Hand hochladen.
	upload: async ({ locals, request }) => {
		const user = requireUser(locals);
		const file = (await request.formData()).get('file');
		if (!(file instanceof File) || !file.size) return fail(400, { uploadError: 'Wähle die Datei InnkeeperSync.lua aus.' });
		if (file.size > MAX_UPLOAD_BYTES) return fail(400, { uploadError: 'Datei zu groß: Ist das wirklich InnkeeperSync.lua?' });
		try {
			const result = importForUser(user, await file.text(), 'manual');
			return { uploaded: result };
		} catch (e) {
			if (e instanceof ImportError) return fail(400, { uploadError: e.message });
			throw e;
		}
	},
	// Auktionspreise des Addons Auctionator (Auctionator.lua), vom Browser gzip-gepackt.
	auctionator: async ({ locals, request }) => {
		const user = requireUser(locals);
		const file = (await request.formData()).get('file');
		if (!(file instanceof File) || !file.size) return fail(400, { auctionError: 'Wähle die Datei Auctionator.lua aus.' });
		if (file.size > MAX_AUCTIONATOR_BYTES) return fail(400, { auctionError: 'Datei zu groß: Ist das wirklich Auctionator.lua?' });
		try {
			const result = importAuctionator(unpackUpload(new Uint8Array(await file.arrayBuffer())), user.displayName);
			if (!result.unchanged) {
				logAction(`💰 Auctionator-Preise von ${user.displayName}: ${result.realms.map((r) => `${r.name} (${r.updated} aktualisiert)`).join(', ')}`);
				void fillAuctionNames(fetch, 2000).catch(() => {});
			}
			return { auction: result };
		} catch (e) {
			if (e instanceof AuctionatorError) return fail(400, { auctionError: e.message });
			throw e;
		}
	},
	create: async ({ locals, request }) => {
		const user = requireUser(locals);
		const label = String((await request.formData()).get('label') ?? '');
		try {
			const token = createSyncToken(user.id, label);
			audit(locals, 'sync-token.create', { label: label.trim() || 'Mein PC', url: '/persos/synchro' });
			return { token };
		} catch (e) {
			if (e instanceof SyncError) return fail(400, { error: e.message });
			throw e;
		}
	},
	// Bouton « Connecter InnkeeperSync » : la clé part directement dans l'application par un lien
	// innkeeper://, qui demande confirmation avant de l'utiliser.
	connect: async ({ locals, url }) => {
		const user = requireUser(locals);
		const label = `InnkeeperSync vom ${new Date().toLocaleDateString(LOCALE.bcp47)}`;
		try {
			const token = createSyncToken(user.id, label);
			audit(locals, 'sync-token.create', { label, url: '/persos/synchro' });
			return { token, link: `innkeeper://connect?site=${encodeURIComponent(url.origin)}&token=${token}` };
		} catch (e) {
			if (e instanceof SyncError) return fail(400, { error: e.message });
			throw e;
		}
	},
	revoke: async ({ locals, request }) => {
		const user = requireUser(locals);
		const form = await request.formData();
		if (revokeSyncToken(user.id, Number(form.get('id')))) audit(locals, 'sync-token.revoke', { label: String(form.get('label') ?? ''), url: '/persos/synchro' });
	}
};
