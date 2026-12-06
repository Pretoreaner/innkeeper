import { describe, expect, it } from 'vitest';
import { GET } from '../../routes/hdv/suche/+server';
import { hasPrice, priceDetails, searchItems } from './price-check';
import { setAuctionStats, setItemNames } from './settings';

const DAY = Math.floor(Date.now() / 86_400_000);
setItemNames({ 765: 'Silberblatt', 2447: 'Friedensblume', 785: 'Maguskönigskraut', 3820: 'Würgetang', 14047: 'Runenstoff', 999: 'Ohne Preis' });
setAuctionStats({
	at: Date.now(),
	current: { 765: [90, 100, 110, 150, 42], 2447: [50, 55, 60, 80, 10], 785: [400, 420, 450, 500, 5], 3820: [300, 310, 320, 330, 7], 14047: [700, 720, 750, 800, 99] },
	days: [{ day: DAY, items: { 765: [80, 200, 2, 160] } }]
});

const get = (q: string, user = true) =>
	GET({ locals: user ? { user: { id: '1' }, admin: null } : { user: null, admin: null }, url: new URL(`http://x/hdv/suche?q=${encodeURIComponent(q)}`) } as never);

describe('Auktionshaussuche', () => {
	it('schlägt Gegenstände mit Preis vor, die den Suchtext enthalten; Anfang zuerst, ohne Umlaute', () => {
		expect(searchItems('b')).toEqual([]);
		expect(searchItems('blatt').map((i) => i.name)).toEqual(['Silberblatt']);
		expect(searchItems('kraut').map((i) => i.name)).toEqual(['Maguskönigskraut']);
		expect(searchItems('konigs').map((i) => i.name)).toEqual(['Maguskönigskraut']);
		expect(searchItems('ur').map((i) => i.name)).toEqual(['Würgetang']);
		expect(searchItems('st').map((i) => i.name)).toEqual(['Runenstoff']);
		expect(searchItems('ohne')).toEqual([]);
	});

	it('zeigt alle Preise eines Gegenstands', () => {
		expect(priceDetails(765)).toMatchObject({
			name: 'Silberblatt',
			battlenet: { min: 90, market: 100, avg: 110, max: 150, quantity: 42, week: { days: 1, market: 100, low: 80, high: 160 } },
			scan: null
		});
		expect(priceDetails(999)).toBeNull();
		expect(hasPrice(765)).toBe(true);
		expect(hasPrice(999)).toBe(false);
	});

	it('Vorschläge nur für angemeldete Mitglieder', async () => {
		expect(() => get('blatt', false)).toThrow(expect.objectContaining({ status: 404 }));
		expect(await (await get('blatt')).json()).toEqual([{ id: 765, name: 'Silberblatt' }]);
	});
});
