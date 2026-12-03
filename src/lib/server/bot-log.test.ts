import { afterEach, describe, expect, it, vi } from 'vitest';
import { addRole, flushLog, removeRole } from './bot';
import { setBotLogChannel, setDiscord } from './settings';

describe('Protokollkanal des Bots', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		setBotLogChannel(null);
	});

	it('schreibt Rollenänderungen gesammelt in den Kanal, ohne jemanden zu erwähnen', async () => {
		setDiscord({ clientId: '111111111111111111', clientSecret: 'secret-secret-123', guildId: '222222222222222222', botToken: 'b' });
		setBotLogChannel('333333333333333333');
		const posted: { url: string; body: { content: string; allowed_mentions: unknown } }[] = [];
		vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
			if (init.method === 'POST') posted.push({ url, body: JSON.parse(String(init.body)) });
			return new Response(null, { status: 204 });
		});
		await addRole('700000000000000001', '900000000000000101', 'Gildenrang im Spiel: Offizier (Innkeeper)');
		await removeRole('700000000000000001', '900000000000000102', 'Gildenrang im Spiel: Offizier (Innkeeper)');
		expect(await flushLog()).toBe(1);
		expect(posted).toHaveLength(1);
		expect(posted[0].url).toContain('/channels/333333333333333333/messages');
		expect(posted[0].body.content).toBe(
			'➕ <@700000000000000001> bekommt <@&900000000000000101> · Gildenrang im Spiel: Offizier (Innkeeper)\n➖ <@700000000000000001> verliert <@&900000000000000102> · Gildenrang im Spiel: Offizier (Innkeeper)'
		);
		expect(posted[0].body.allowed_mentions).toEqual({ parse: [] });
	});

	it('ohne Kanal: nichts', async () => {
		setDiscord({ clientId: '111111111111111111', clientSecret: 'secret-secret-123', guildId: '222222222222222222', botToken: 'b' });
		vi.stubGlobal('fetch', async () => new Response(null, { status: 204 }));
		await addRole('700000000000000001', '900000000000000101', 'x');
		expect(await flushLog()).toBe(0);
	});
});
