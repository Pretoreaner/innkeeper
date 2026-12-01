import { describe, expect, it } from 'vitest';
import { compareHouses } from './auction';
import { resetBattlenetToken } from './battlenet';
import { battlenetSchema, setBattlenet, setItemNames } from './settings';

const lot = (id: number, quantity: number, unit_price: number) => ({ item: { id }, quantity, unit_price });

function api(routes: Record<string, unknown>) {
	return (async (input: string | URL) => {
		const url = new URL(String(input));
		if (url.hostname === 'oauth.battle.net') return Response.json({ access_token: 'jeton', expires_in: 86399 });
		const body = routes[url.pathname];
		return body === undefined ? new Response('', { status: 404 }) : Response.json(body);
	}) as typeof fetch;
}

describe('Vergleich der Auktionshäuser', () => {
	it('schlägt seltene Gegenstände mit unterschiedlichen Preisen je Haus vor', async () => {
		resetBattlenetToken();
		setBattlenet(battlenetSchema.parse({ clientId: 'x'.repeat(32), clientSecret: 'y'.repeat(32), guildSlug: 'le-pacte' }));
		setItemNames({ 7910: 'Sternrubin' });
		const fetchFn = api({
			// 2589 (Leinenstoff): überall viel, nicht geeignet. 7910: selten, überall ein anderer Preis.
			// 3577: gleicher Preis in zwei Häusern, nicht eindeutig.
			'/data/wow/ruleset/2/auctions/1/commodities': { auctions: [lot(2589, 500, 10), lot(7910, 2, 5000), lot(3577, 1, 900)] },
			'/data/wow/ruleset/2/auctions/2/commodities': { auctions: [lot(2589, 400, 12), lot(7910, 1, 6200), lot(7910, 3, 7000), lot(3577, 2, 900)] },
			'/data/wow/ruleset/2/auctions/3/commodities': { auctions: [lot(2589, 300, 9), lot(7910, 4, 4800)] }
		});
		const { items, read } = await compareHouses(
			[
				{ ruleset: 2, house: 1 },
				{ ruleset: 2, house: 2 },
				{ ruleset: 2, house: 3 }
			],
			fetchFn
		);
		expect(read).toBe(3);
		expect(items).toEqual([
			{ id: 7910, name: 'Sternrubin', prices: { '2:1': { min: 5000, quantity: 2 }, '2:2': { min: 6200, quantity: 4 }, '2:3': { min: 4800, quantity: 4 } } }
		]);
	});
});
