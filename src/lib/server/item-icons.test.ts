import { beforeEach, describe, expect, it } from 'vitest';
import { resetBattlenetToken } from './battlenet';
import { itemIcon } from './item-icons';
import { setBattlenet, setGuildBank } from './settings';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

function fake(icon = 'https://render.worldofwarcraft.com/forever-eu/icons/56/1.jpg', image: Buffer = JPEG) {
	const calls: string[] = [];
	const fetchFn = (async (input: string | URL) => {
		const url = new URL(String(input));
		if (url.hostname === 'oauth.battle.net') return json({ access_token: 'jeton', expires_in: 86399 });
		calls.push(url.hostname);
		if (url.hostname === 'eu.api.blizzard.com') {
			expect(url.searchParams.get('namespace')).toBe('static-forever-eu');
			return json({ assets: [{ key: 'icon', value: icon }] });
		}
		return new Response(new Uint8Array(image));
	}) as typeof fetch;
	return { calls, fetchFn };
}

beforeEach(() => {
	resetBattlenetToken();
	setBattlenet({ region: 'eu', clientId: 'c'.repeat(32), clientSecret: 's'.repeat(32), guildSlug: 'les-essais' });
	const items = Array.from({ length: 20 }, (_, i) => ({ id: i + 1, name: `Objet ${i + 1}`, count: 1 }));
	setGuildBank({ at: 1, by: null, money: null, nextTabCost: null, tabs: [{ name: 'A', items }] });
});

describe('icônes des objets de la banque', () => {
	it('téléchargée une seule fois, même demandée en même temps', async () => {
		const { calls, fetchFn } = fake();
		expect(await Promise.all([itemIcon(1, fetchFn), itemIcon(1, fetchFn)])).toEqual(['objet-1.jpg', 'objet-1.jpg']);
		expect(await itemIcon(1, fetchFn)).toBe('objet-1.jpg');
		expect(calls).toEqual(['eu.api.blizzard.com', 'render.worldofwarcraft.com']);
	});

	it('toute une page d’icônes d’un coup', async () => {
		const { fetchFn } = fake();
		const ids = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
		expect(await Promise.all(ids.map((id) => itemIcon(id, fetchFn)))).toEqual(ids.map((id) => `objet-${id}.jpg`));
	});

	it('un objet absent de la banque n’est jamais demandé à Blizzard', async () => {
		const { calls, fetchFn } = fake();
		expect(await itemIcon(999, fetchFn)).toBeNull();
		expect(calls).toEqual([]);
	});

	it('refuse une autre adresse que celle de Blizzard, ou un fichier qui n’est pas une image', async () => {
		const other = fake('https://exemple.fr/1.jpg');
		expect(await itemIcon(2, other.fetchFn)).toBeNull();
		expect(other.calls).toEqual(['eu.api.blizzard.com']);
		expect(await itemIcon(3, fake(undefined, Buffer.from('<html>pas une image</html>')).fetchFn)).toBeNull();
	});

	it('après un échec, pas de nouvel essai à chaque affichage', async () => {
		const down = (async () => json({}, 500)) as unknown as typeof fetch;
		expect(await itemIcon(4, down)).toBeNull();
		const { calls, fetchFn } = fake();
		expect(await itemIcon(4, fetchFn)).toBeNull();
		expect(calls).toEqual([]);
	});
});
