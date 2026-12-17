import { afterEach, describe, expect, it, vi } from 'vitest';
import { BotError, guildMember } from './bot';
import { upcomingOutings } from './outings';
import { setDiscord } from './settings';

setDiscord({ clientId: '111111111111111111', clientSecret: 'secret-secret-123', guildId: '222222222222222222', botToken: 'b' });
const limited = (retryAfter: number) => Response.json({ message: 'You are being rate limited.', retry_after: retryAfter, global: false }, { status: 429 });

describe('limite d’appels de Discord', () => {
	afterEach(() => vi.unstubAllGlobals());

	it('attente courte demandée : le bot patiente puis réessaie', async () => {
		const fetch = vi.fn().mockResolvedValueOnce(limited(0.01)).mockResolvedValueOnce(Response.json({ nick: null, roles: ['1'] }));
		vi.stubGlobal('fetch', fetch);
		expect(await guildMember('333333333333333333')).toEqual({ nick: null, roles: ['1'] });
		expect(fetch).toHaveBeenCalledTimes(2);
	});

	it('attente longue : erreur claire plutôt qu’une page bloquée', async () => {
		const fetch = vi.fn(async () => limited(30));
		vi.stubGlobal('fetch', fetch);
		await expect(guildMember('333333333333333333')).rejects.toThrow(BotError);
		expect(fetch).toHaveBeenCalledTimes(1);
	});

	it('repérage des sorties : les salons sont lus quelques-uns à la fois', async () => {
		let reading = 0;
		let most = 0;
		vi.stubGlobal('fetch', async (url: string) => {
			if (url.endsWith('/channels')) return Response.json(Array.from({ length: 12 }, (_, i) => ({ id: String(i + 1), name: `s${i}`, type: 0, position: i })));
			if (url.includes('/messages')) {
				most = Math.max(most, ++reading);
				await new Promise((r) => setTimeout(r, 5));
				reading--;
				return Response.json([]);
			}
			return new Response(null, { status: 404 });
		});
		await upcomingOutings();
		expect(most).toBeLessThanOrEqual(5);
	});
});

describe('annonce @everyone d’une sortie', () => {
	afterEach(() => vi.unstubAllGlobals());

	it('répond sous l’événement, avec @everyone autorisé, la date, les horaires et le lien', async () => {
		const { announceOuting } = await import('./outings');
		const sent: { url: string; body: Record<string, unknown> }[] = [];
		vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
			sent.push({ url, body: JSON.parse(String(init.body)) });
			return Response.json({ id: '9' });
		});
		// Jeudi 10 décembre 2026, 21:00 à Paris, 3 heures.
		const problem = await announceOuting({ eventId: '1578709498246209547', channelId: '555', title: 'Profondeurs des Saisons', startTime: 1796932800, duration: 180, kind: 'official', origin: 'https://guilde.test', timeZone: 'Europe/Paris' });
		expect(problem).toBeNull();
		expect(sent[0].url).toContain('/channels/555/messages');
		expect(sent[0].body).toMatchObject({
			content: '@everyone Neuer Termin: **Profondeurs des Saisons**, Donnerstag, 10. Dezember von 21:00 bis 00:00. Anmeldung oben oder auf https://guilde.test/sorties/1578709498246209547',
			message_reference: { message_id: '1578709498246209547' },
			allowed_mentions: { parse: ['roles', 'everyone'] }
		});
	});

	it('les autres messages du bot ne notifient jamais @everyone', async () => {
		const { postMessage } = await import('./bot');
		let body: Record<string, unknown> = {};
		vi.stubGlobal('fetch', async (_url: string, init: RequestInit = {}) => {
			body = JSON.parse(String(init.body));
			return Response.json({ id: '9' });
		});
		await postMessage('555', { content: 'Nouvelle candidature' });
		expect(body.allowed_mentions).toMatchObject({ parse: ['roles'] });
	});
});
