import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { POST } from '../../routes/api/sync/auctionator/+server';
import { createUser } from '../../test/helpers';
import { recordSeenRoles, updateRole } from './permissions';
import { activeRealm, auctionatorDayToMs, auctionatorPrice, importAuctionator, readAuctionator, unpackUpload } from './auctionator';
import { decodeCbor } from './cbor';
import { priceAnswer } from './price-check';
import { getAuctionator, setAccess, setAuctionatorRealm, setItemNames } from './settings';
import { createSyncToken } from './sync';

// Kleiner CBOR-Encoder für die Tests (ganze Zahlen, Zeichenketten, Maps).
type Enc = number | string | Map<Enc, Enc> | { [k: string]: Enc };
function head(major: number, n: number): number[] {
	if (n < 24) return [(major << 5) | n];
	if (n < 256) return [(major << 5) | 24, n];
	if (n < 65536) return [(major << 5) | 25, n >> 8, n & 255];
	return [(major << 5) | 26, (n >>> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function cbor(v: Enc): number[] {
	if (typeof v === 'number') return head(0, v);
	if (typeof v === 'string') {
		const b = [...Buffer.from(v, 'utf8')];
		return [...head(3, b.length), ...b];
	}
	const list = v instanceof Map ? [...v] : Object.entries(v);
	return [...head(5, list.length), ...list.flatMap(([k, x]) => [...cbor(k), ...cbor(x)])];
}

/** Lua-Zeichenkette, wie WoW sie schreibt: Steuerzeichen maskiert, alle anderen Bytes roh. */
function luaString(bytes: number[]): number[] {
	const out = [34];
	for (const b of bytes) {
		if (b === 0) out.push(...Buffer.from('\\000'));
		else if (b === 10) out.push(92, 110);
		else if (b === 13) out.push(92, 114);
		else if (b === 92 || b === 34) out.push(92, b);
		else out.push(b);
	}
	out.push(34);
	return out;
}
const file = (...parts: (string | number[])[]) => Uint8Array.from(parts.flatMap((p) => (typeof p === 'string' ? [...Buffer.from(p, 'utf8')] : p)));

const DAY = Math.round((Date.UTC(2026, 11, 1) - Date.UTC(2020, 0, 1)) / 86_400_000);

// Silberblatt: drei Tage, am letzten Tag tiefster 90, höchster 120; Schwert (nur als Ausrüstung).
const items = new Map<Enc, Enc>([
	['765', { m: 95, h: { [DAY - 10]: 300, [DAY - 2]: 100, [DAY]: 120 }, l: { [DAY]: 90 }, a: { [DAY]: 42 } }],
	['g:2000:30', { m: 25_000, h: { [DAY - 1]: 25_000 }, a: { [DAY - 1]: 1 } }],
	['p:39', { m: 500, h: { [DAY]: 500 } }]
]);
const cborFile = (realm = 'PvE Horde', data = items) => file('AUCTIONATOR_PRICE_DATABASE = {\n\t["__dbversion"] = 8,\n\t["', realm, '"] = ', luaString(cbor(data)), ',\n}\n');

describe('Auctionator', () => {
	it('liest den CBOR-Realm: Tiefstpreis, 7-Tage-Werte, Angebote; Ausrüstung über „g:“, Haustiere nicht', () => {
		const { realms } = readAuctionator(cborFile());
		expect(realms).toHaveLength(1);
		expect(realms[0].name).toBe('PvE Horde');
		expect(realms[0].scanDay).toBe(DAY);
		// Tag −10 liegt außerhalb der 7 Tage: Tiefstwerte 100 und 90, Ø 95, höchster 120.
		expect(realms[0].items[765]).toEqual([95, DAY, 90, 120, 95, 42, 2]);
		expect(realms[0].items[2000]).toEqual([25_000, DAY - 1, 25_000, 25_000, 25_000, 1, 1]);
		expect(Object.keys(realms[0].items)).toEqual(['765', '2000']);
	});

	it('Bytes bleiben erhalten: Steuerzeichen, Anführungszeichen, Bytes über 127', () => {
		const tricky = new Map<Enc, Enc>([['34', { m: 92, h: { [DAY]: 10 }, l: { [DAY]: 0 } }], ['3000', { m: 200_000, h: { [DAY]: 13 } }]]);
		const { realms } = readAuctionator(cborFile('PvE Allianz', tricky));
		expect(realms[0].items[3000][0]).toBe(200_000);
		expect(realms[0].items[34]).toEqual([92, DAY, 0, 10, 0, 0, 1]);
		expect(decodeCbor(Uint8Array.from(cbor({ a: 300 })))).toEqual(new Map([['a', 300]]));
	});

	it('liest auch aufgeteilte CBOR-Zeichenketten und einfache Lua-Tabellen', () => {
		const first = luaString(cbor(new Map([['765', { m: 95, h: { [DAY]: 95 } }]])));
		const second = luaString(cbor(new Map([['766', { m: 7, h: { [DAY]: 7 } }]])));
		const chunked = file('AUCTIONATOR_PRICE_DATABASE = {\r\n["PvP Horde"] = {\r\n', first, ',\r\n', second, ',\r\n["serialized"] = true,\r\n},\r\n["__dbversion"] = 8,\r\n}\r\n');
		expect(Object.keys(readAuctionator(chunked).realms[0].items)).toEqual(['765', '766']);

		const plain = file(`AUCTIONATOR_PRICE_DATABASE = { ["__dbversion"] = 8, ["PvE Horde"] = { ["765"] = { ["m"] = 95, ["h"] = { ["${DAY}"] = 95 }, ["a"] = { ["${DAY}"] = 3 } } } }`);
		expect(readAuctionator(plain).realms[0].items[765]).toEqual([95, DAY, 95, 95, 95, 3, 1]);
	});

	it('erkennt eine als Text umgewandelte Datei (Bytes durch U+FFFD ersetzt)', () => {
		const bytes = cbor(items);
		const damaged = Buffer.from(Buffer.from(bytes).toString('utf8'), 'utf8');
		const text = file('AUCTIONATOR_PRICE_DATABASE = {\n["PvE Horde"] = {\n', luaString([...damaged]), ',\n["serialized"] = true,\n},\n}\n');
		expect(() => importAuctionator(text, 'x', 0, { realms: {} })).toThrow(/beschädigt/);
	});

	it('übernimmt neuere Preise, eine ältere Datei überschreibt nichts; dieselbe Datei nur einmal', () => {
		const first = importAuctionator(cborFile(), 'Drektar', 1000, { realms: {} });
		expect(first.realms).toEqual([{ name: 'PvE Horde', items: 2, updated: 2, scanDay: DAY }]);
		expect(importAuctionator(cborFile(), 'Drektar', 2000).unchanged).toBe(true);

		const older = new Map<Enc, Enc>([['765', { m: 999, h: { [DAY - 3]: 999 } }], ['800', { m: 5, h: { [DAY - 3]: 5 } }]]);
		const second = importAuctionator(cborFile('PvE Horde', older), 'Krenna', 3000);
		expect(second.realms[0]).toMatchObject({ items: 3, updated: 1 });
		const data = getAuctionator();
		expect(data.realms['PvE Horde'].items[765][0]).toBe(95);
		// Der ältere Scan ändert nicht, von wem und wann die Preise des Realms stammen.
		expect(data.realms['PvE Horde']).toMatchObject({ by: 'Drektar', at: 1000 });
	});

	it('wählt den Realm passend zum Gildenprofil, sonst den neuesten, oder den gewählten', () => {
		const realm = (scanDay: number) => ({ at: 0, by: 'x', scanDay, items: {} });
		const data = { realms: { 'PvE Horde': realm(DAY - 5), 'PvP Allianz': realm(DAY), 'PvE Allianz': realm(DAY - 1) } };
		expect(activeRealm(data, null, null)).toBe('PvP Allianz');
		expect(activeRealm(data, null, { serverType: 'pve', faction: 'horde' } as never)).toBe('PvE Horde');
		expect(activeRealm(data, null, { serverType: 'pve', faction: 'both' } as never)).toBe('PvE Allianz');
		expect(activeRealm(data, 'PvE Horde', { serverType: 'pvp', faction: 'alliance' } as never)).toBe('PvE Horde');
		expect(activeRealm(data, 'Verschwunden', null)).toBe('PvP Allianz');
	});

	it('/preis kennt Ausrüstung aus Auctionator', () => {
		importAuctionator(cborFile(), 'Drektar', Date.now(), { realms: {} });
		setAuctionatorRealm(null);
		setItemNames({ 2000: 'Klinge des Wächters', 765: 'Silberblatt' });
		expect(auctionatorPrice(2000)?.seenAt).toBe(auctionatorDayToMs(DAY - 1));
		const answer = priceAnswer('klinge des wächters');
		expect(answer.kind).toBe('found');
		const embed = answer.message.embeds![0];
		expect(embed.fields?.[0]).toMatchObject({ name: 'Tiefstpreis', value: '2 Gold 50 Silber' });
		expect(embed.footer?.text).toBe('Auctionator-Scan (PvE Horde), hochgeladen von Drektar');
	});

	it('nimmt gzip-gepackte Dateien an (Seite und App) und lehnt Unsinn ab', () => {
		const raw = cborFile();
		expect(unpackUpload(gzipSync(raw))).toEqual(Buffer.from(raw));
		expect(unpackUpload(raw)).toBe(raw);
		expect(() => importAuctionator(file('INNKEEPER = {}'), 'x', 0, { realms: {} })).toThrow(/Keine Preise/);
		expect(() => unpackUpload(Uint8Array.from([0x1f, 0x8b, 1, 2]))).toThrow(/beschädigt/);
	});

	it('API: mit Sync-Schlüssel, gzip-gepackt', async () => {
		const MEMBRE = '900000000000000004';
		setAccess({ mode: 'mapped-roles' });
		recordSeenRoles([MEMBRE]);
		updateRole(MEMBRE, { label: 'Mitglied', permission: 'member' });
		createUser('drektar', [MEMBRE]);
		const token = createSyncToken('drektar', 'PC');
		const send = (auth: string | null) =>
			POST({
				request: new Request('http://localhost/api/sync/auctionator', {
					method: 'POST',
					headers: { ...(auth ? { authorization: auth } : {}), 'content-type': 'application/octet-stream' },
					body: gzipSync(cborFile('PvE Horde', new Map([['1234', { m: 1, h: { [DAY]: 1 } }]])))
				})
			} as never);
		expect((await send(null)).status).toBe(401);
		const res = await send(`Bearer ${token}`);
		expect(res.status).toBe(200);
		expect(await res.json()).toMatchObject({ unchanged: false, realms: [{ name: 'PvE Horde', updated: 1 }] });
		expect((await (await send(`Bearer ${token}`)).json()).unchanged).toBe(true);
	});
});
