import type { Platform } from './platform';

// Appels au site de la guilde (adresse /api/sync), avec la clé personnelle.

export class ApiError extends Error {
	constructor(
		message: string,
		/** 0 : pas de réponse (réseau). */
		readonly status: number
	) {
		super(message);
	}
	/** Clé refusée ou accès retiré : inutile de réessayer sans reconnecter. */
	get fatal() {
		return this.status === 401 || this.status === 403;
	}
	/** Fichier refusé tel quel : on attend la prochaine écriture du jeu. */
	get rejected() {
		return this.status === 400 || this.status === 413;
	}
}

export interface Whoami {
	guild: string | null;
	player: string;
	scope: 'guild' | 'own';
}
/** Antwort auf Auctionator.lua (Auktionspreise des Addons Auctionator). */
export interface AuctionResult {
	unchanged: boolean;
	realms: { name: string; updated: number }[];
}
export interface SyncResult {
	scope: 'guild' | 'own';
	unchanged: boolean;
	changed: number;
	synced: number;
}

// Au-delà, la requête est abandonnée : un site muet bloquerait sinon le moteur, qui
// n'enchaîne pas de nouveau relevé tant qu'un envoi est en cours. Large pour un fichier de
// quelques Mo sur une connexion lente.
const TIMEOUT_MS = 60_000;

async function request<T>(p: Platform, siteUrl: string, token: string, init: RequestInit = {}, path = '/api/sync'): Promise<T> {
	let res: Response;
	try {
		res = await p.fetch(`${siteUrl}${path}`, {
			...init,
			headers: { authorization: `Bearer ${token}`, ...init.headers },
			signal: AbortSignal.timeout(TIMEOUT_MS)
		});
	} catch (e) {
		throw new ApiError(`Seite nicht erreichbar (${e instanceof Error ? e.message : e}).`, 0);
	}
	const body = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
	if (!res.ok || !body) throw new ApiError(body?.error ?? `Die Seite antwortete ${res.status}.`, res.status);
	return body;
}

export const whoami = (p: Platform, siteUrl: string, token: string) => request<Whoami>(p, siteUrl, token);

export const sendExport = (p: Platform, siteUrl: string, token: string, file: Uint8Array) =>
	request<SyncResult>(p, siteUrl, token, { method: 'POST', body: file as RequestInit['body'], headers: { 'content-type': 'application/octet-stream' } });

/** Auctionator.lua: groß (mehrere MB), daher gzip-gepackt; der Server entpackt. */
export async function sendAuctionator(p: Platform, siteUrl: string, token: string, file: Uint8Array) {
	const packed = new Uint8Array(await new Response(new Blob([file as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
	try {
		return await request<AuctionResult>(p, siteUrl, token, { method: 'POST', body: packed as RequestInit['body'], headers: { 'content-type': 'application/octet-stream' } }, '/api/sync/auctionator');
	} catch (e) {
		// Ältere Seite ohne diese Adresse: wie eine abgelehnte Datei behandeln, nicht immer wieder senden.
		if (e instanceof ApiError && (e.status === 404 || e.status === 405)) throw new ApiError('Diese Seite nimmt (noch) keine Auctionator-Preise an.', 400);
		throw e;
	}
}
