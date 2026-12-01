import { afterEach, describe, expect, it, vi } from 'vitest';
import { findItem, handlePriceMessage, priceEmbed, recordAuction, snapshot } from './price-check';
import { setDiscord, setItemNames, setPriceChannel } from './settings';

const lot = (id: number, quantity: number, unit_price: number) => ({ item: { id }, quantity, unit_price });
const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 1, 12);

describe('Preisabfrage im Discord', () => {
	afterEach(() => vi.unstubAllGlobals());

	it('aktuelle Werte: Tiefst-, Markt-, Durchschnitts- und Höchstpreis, Menge', () => {
		// 3 × 8 + 5 × 10 + 12 × 30 = 434 für die 20 günstigsten; alle: 24 + 50 + 3000 + 500 = 3574 für 109 Stück
		expect(snapshot([lot(765, 5, 10), lot(765, 100, 30), lot(765, 3, 8), lot(765, 1, 500)])[765]).toEqual([8, 22, 33, 500, 109]);
	});

	it('Verlauf: Tageswerte zusammengefasst, älter als 7 Tage verworfen', () => {
		let stats = recordAuction([lot(765, 20, 10)], NOW - 8 * 24 * HOUR, null);
		stats = recordAuction([lot(765, 20, 12)], NOW - HOUR, stats);
		stats = recordAuction([lot(765, 20, 20), lot(765, 1, 90)], NOW, stats);
		expect(stats.days).toHaveLength(1);
		expect(stats.days[0].items[765]).toEqual([12, 32, 2, 90]);
		const embed = priceEmbed({ id: 765, name: 'Silberblatt' }, stats, {});
		expect(embed.fields?.map((f) => f.value)).toContain('Ø Marktpreis 16 Kupfer · tiefster 12 Kupfer · höchster 90 Kupfer');
	});

	it('findet Gegenstände nach Namen, mit Klammern aus dem Spielchat und ohne Umlaute', () => {
		const stats = recordAuction([lot(1, 1, 1), lot(2, 1, 1), lot(3, 1, 1), lot(4, 1, 1)], NOW, null);
		const names = { 1: 'Seidenstoff', 2: 'Seidenstoffballen', 3: 'Großer Heiltrank', 4: 'Schwacher Heiltrank' };
		expect(findItem('[Seidenstoff]', stats, names).item?.id).toBe(1);
		expect(findItem('seidenstoffb', stats, names).item?.id).toBe(2);
		expect(findItem('grosser heiltrank', stats, names).item?.id).toBe(3);
		expect(findItem('heiltrank', stats, names)).toEqual({ item: null, suggestions: ['Großer Heiltrank', 'Schwacher Heiltrank'] });
		expect(findItem('Drachenschuppe', stats, names)).toEqual({ item: null, suggestions: [] });
	});

	it('antwortet nur im Preiskanal und nicht auf Bots', async () => {
		setDiscord({ clientId: '111111111111111111', clientSecret: 'secret-secret-123', guildId: '222222222222222222', botToken: 'b' });
		setPriceChannel('333333333333333333');
		setItemNames({ 765: 'Silberblatt' });
		recordAuction([lot(765, 20, 10)], Date.now(), null);
		const posted: { channel: string; body: { embeds?: { title: string }[]; message_reference?: { message_id: string } } }[] = [];
		vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
			posted.push({ channel: url.split('/channels/')[1].split('/')[0], body: JSON.parse(String(init.body)) });
			return Response.json({ id: '9' });
		});
		const author = { id: '444444444444444444' };
		expect(await handlePriceMessage({ id: '1', channel_id: '555555555555555555', content: 'Silberblatt', author })).toBeNull();
		expect(await handlePriceMessage({ id: '2', channel_id: '333333333333333333', content: 'Silberblatt', author: { ...author, bot: true } })).toBeNull();
		expect(await handlePriceMessage({ id: '3', channel_id: '333333333333333333', content: 'silberblatt', author })).toBe('found');
		expect(posted).toHaveLength(1);
		expect(posted[0].body.embeds?.[0].title).toBe('Silberblatt');
		expect(posted[0].body.message_reference?.message_id).toBe('3');
	});
});
