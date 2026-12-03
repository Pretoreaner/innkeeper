import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetBattlenetToken } from './battlenet';
import { checkRealmStatus } from './realm-status';
import { battlenetSchema, getRealmStatus, setBattlenet, setDiscord, setRealmWatch } from './settings';

function api(status: () => Record<number, string>) {
	return (async (input: string | URL) => {
		const url = new URL(String(input));
		if (url.hostname === 'oauth.battle.net') return Response.json({ access_token: 'jeton', expires_in: 86399 });
		if (url.pathname === '/data/wow/ruleset/index') return Response.json({ rulesets: [{ id: 2 }, { id: 1 }] });
		const m = url.pathname.match(/^\/data\/wow\/ruleset\/(\d+)$/);
		if (m) return Response.json({ id: Number(m[1]), name: m[1] === '1' ? 'PvP' : 'Normal', status: { type: status()[Number(m[1])], name: status()[Number(m[1])] === 'UP' ? 'Verfügbar' : 'Nicht verfügbar' } });
		return new Response('', { status: 404 });
	}) as typeof fetch;
}

describe('Serverstatus', () => {
	afterEach(() => vi.unstubAllGlobals());

	it('meldet Ausfall und Rückkehr erst nach zwei gleichen Prüfungen, nur für beobachtete Regeltypen', async () => {
		resetBattlenetToken();
		setBattlenet(battlenetSchema.parse({ clientId: 'x'.repeat(32), clientSecret: 'y'.repeat(32), guildSlug: 'le-pacte' }));
		setDiscord({ clientId: '111111111111111111', clientSecret: 'secret-secret-123', guildId: '222222222222222222', botToken: 'b' });
		setRealmWatch({ channelId: '333333333333333333', rulesets: [2] });
		const posted: string[] = [];
		vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
			posted.push(JSON.parse(String(init.body)).embeds[0].title);
			return Response.json({ id: '1' });
		});
		let state: Record<number, string> = { 1: 'UP', 2: 'UP' };
		const fetchFn = api(() => state);
		const T = Date.UTC(2026, 11, 3, 8);
		expect(await checkRealmStatus(fetchFn, T)).toEqual([]); // erste Prüfung: nur merken
		state = { 1: 'DOWN', 2: 'DOWN' };
		expect(await checkRealmStatus(fetchFn, T + 180_000)).toEqual([]); // einmal down: abwarten
		expect((await checkRealmStatus(fetchFn, T + 360_000)).map((r) => r.id)).toEqual([2]); // PvP nicht beobachtet
		state = { 1: 'UP', 2: 'UP' };
		await checkRealmStatus(fetchFn, T + 540_000);
		expect((await checkRealmStatus(fetchFn, T + 720_000)).map((r) => r.up)).toEqual([true]);
		expect(posted).toHaveLength(2);
		expect(posted[0]).toContain('Normal (EU) ist nicht verfügbar');
		expect(posted[1]).toContain('Normal (EU) ist wieder verfügbar');
		expect(getRealmStatus()?.rulesets[2]).toMatchObject({ up: true, pending: null });
	});
});
