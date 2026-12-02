import { afterEach, describe, expect, it, vi } from 'vitest';
import { recordAuction } from './price-check';
import { setDiscord, setItemNames } from './settings';
import { handleInteraction, tooltipText } from './slash-commands';

const GUILD = '222222222222222222';
const base = { id: '1', token: 'tok', application_id: '111111111111111111', guild_id: GUILD };

function discord() {
	const sent: { url: string; body: Record<string, unknown> }[] = [];
	vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
		sent.push({ url, body: JSON.parse(String(init.body ?? '{}')) });
		return new Response(null, { status: 204 });
	});
	return sent;
}

const wowhead = (async (url: string) => {
	if (url.includes('/search/suggestions-template'))
		return Response.json({
			results: [
				{ type: 3, id: 4306, name: 'Seidenstoff', typeName: 'Gegenstand', icon: 'inv_fabric_silk_01', quality: 1 },
				{ type: 3, id: 4305, name: 'Seidenstoffballen', typeName: 'Gegenstand', icon: 'inv_fabric_silk_03', quality: 1 },
				{ type: 13, id: 1, name: 'Nicht unterstützt' }
			]
		});
	if (url.includes('nether.wowhead.com/tooltip/item/4306'))
		return Response.json({ quality: 1, icon: 'inv_fabric_silk_01', tooltip: '<table><tr><td><b>Seidenstoff</b><br>Handwerkswaren<br>Max. Stapel: 20</td></tr></table>' });
	return new Response('', { status: 404 });
}) as unknown as typeof fetch;

describe('Slash-Befehle', () => {
	afterEach(() => vi.unstubAllGlobals());

	it('macht aus dem Tooltip-HTML Zeilen', () => {
		expect(tooltipText('<table><tr><td><b>Seidenstoff</b><br>Max. Stapel: 20</td><th>&nbsp;Stoff</th></tr></table>')).toBe('Seidenstoff\nMax. Stapel: 20 Stoff');
	});

	it('/wowhead: Tooltip des besten Treffers, weitere Treffer verlinkt', async () => {
		setDiscord({ clientId: '111111111111111111', clientSecret: 'secret-secret-123', guildId: GUILD, botToken: 'b' });
		const sent = discord();
		await handleInteraction({ ...base, type: 2, data: { name: 'wowhead', options: [{ name: 'suche', value: 'seidenstoff' }] } }, wowhead);
		expect(sent[0]).toMatchObject({ url: expect.stringContaining('/interactions/1/tok/callback'), body: { type: 5 } });
		const embed = (sent[1].body.embeds as Record<string, unknown>[])[0];
		expect(sent[1].url).toContain('/webhooks/111111111111111111/tok/messages/@original');
		expect(embed).toMatchObject({ title: 'Seidenstoff', description: 'Handwerkswaren\nMax. Stapel: 20', url: expect.stringContaining('/item=4306'), thumbnail: { url: expect.stringContaining('inv_fabric_silk_01') } });
		expect((embed.fields as { value: string }[])[0].value).toContain('Seidenstoffballen');
		expect((embed.fields as { value: string }[])[0].value).not.toContain('Nicht unterstützt');
	});

	it('/preis: Autovervollständigung und Antwort; fremde Server werden ignoriert', async () => {
		setDiscord({ clientId: '111111111111111111', clientSecret: 'secret-secret-123', guildId: GUILD, botToken: 'b' });
		setItemNames({ 765: 'Silberblatt', 2447: 'Friedensblume' });
		recordAuction([{ item: { id: 765 }, quantity: 20, unit_price: 10 }, { item: { id: 2447 }, quantity: 5, unit_price: 30 }], Date.now(), null);
		const sent = discord();
		await handleInteraction({ ...base, type: 4, data: { name: 'preis', options: [{ name: 'gegenstand', value: 'silb', focused: true }] } });
		expect(sent[0].body).toEqual({ type: 8, data: { choices: [{ name: 'Silberblatt', value: 'Silberblatt' }] } });
		await handleInteraction({ ...base, type: 2, data: { name: 'preis', options: [{ name: 'gegenstand', value: 'Silberblatt' }] } });
		expect(sent[1].body).toMatchObject({ type: 4, data: { embeds: [{ title: 'Silberblatt' }] } });
		expect(await handleInteraction({ ...base, guild_id: '999999999999999999', type: 2, data: { name: 'hilfe' } })).toBeNull();
	});

	it('/suche ist die Kurzform von /wowhead', async () => {
		setDiscord({ clientId: '111111111111111111', clientSecret: 'secret-secret-123', guildId: GUILD, botToken: 'b' });
		const sent = discord();
		expect(await handleInteraction({ ...base, type: 2, data: { name: 'suche', options: [{ name: 'begriff', value: 'seidenstoff' }] } }, wowhead)).toBe('wowhead');
		expect((sent[1].body.embeds as Record<string, unknown>[])[0]).toMatchObject({ title: 'Seidenstoff' });
	});
});
