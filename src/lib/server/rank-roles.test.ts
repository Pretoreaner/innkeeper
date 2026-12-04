import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { asAdmin, createUser } from '../../test/helpers';
import { createCharacter } from './characters';
import { planImport } from './game-import';
import { applyRankOverrides, backfillJoinRole, handleMemberJoin, OVERRIDE_DAYS, setDiscordRank, syncRankRoles } from './rank-roles';
import { getDiscordRanks, getRankOverrides, getRankRolesStatus, setDiscord, setGuestRole, setJoinRole, setRankOverrides, setRankRoles } from './settings';

const OFFIZIER = '900000000000000101';
const MITGLIED = '900000000000000102';
const ANDERE = '900000000000000199';

const sheet = (userId: string, name: string, isMain = true) =>
	createCharacter(userId, {
		name,
		surname: 'Rang',
		race: 'troll',
		class: 'shaman',
		spec: 'restoration',
		role: 'healer',
		spec2: null,
		role2: null,
		level: 1,
		professions: [],
		recipes: null,
		pve: null,
		pvp: null,
		notes: null,
		isMain
	});

/** Discord simuliert: Mitgliederliste und Rollenänderungen. */
function fakeDiscord(members: Record<string, string[]>) {
	const calls: string[] = [];
	vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
		const method = init.method ?? 'GET';
		if (method === 'GET' && url.includes('/members?'))
			return Response.json(Object.entries(members).map(([id, roles]) => ({ user: { id, username: id }, nick: null, roles, joined_at: '2026-01-01' })));
		const m = url.match(/members\/(\d+)\/roles\/(\d+)$/);
		if (m) {
			calls.push(`${method} ${m[1]} ${m[2]}`);
			return new Response(null, { status: 204 });
		}
		return new Response('{}', { status: 404 });
	});
	return calls;
}

const roster = (entries: [string, number][]) =>
	planImport({ format: 1, exportedAt: 1793600000, roster: entries.map(([name, rankIndex]) => ({ name, level: 10, class: 'SHAMAN', rank: `Rang ${rankIndex}`, rankIndex })) });

describe('Discord-Rollen nach Gildenrang', () => {
	beforeEach(() => {
		setDiscord({ clientId: '111111111111111111', clientSecret: 'secret-secret-123', guildId: '222222222222222222', botToken: 'b' });
		setRankRoles({ '1': OFFIZIER, '3': MITGLIED });
	});
	afterEach(() => vi.unstubAllGlobals());

	it('befördert: neue Rangrolle dazu, alte Rangrolle weg, andere Rollen bleiben', async () => {
		createUser('700000000000000001');
		sheet('700000000000000001', 'Befoerdert');
		const calls = fakeDiscord({ '700000000000000001': [MITGLIED, ANDERE] });
		const result = await syncRankRoles(roster([['Befoerdert Rang', 1]]));
		expect(calls).toEqual([`PUT 700000000000000001 ${OFFIZIER}`, `DELETE 700000000000000001 ${MITGLIED}`]);
		expect(result?.changed).toHaveLength(1);
		expect(getRankRolesStatus()).toMatchObject({ ok: true });
	});

	it('nichts zu tun, wenn die Rolle schon passt; Rang ohne Zuordnung entfernt die Rangrollen', async () => {
		createUser('700000000000000002');
		sheet('700000000000000002', 'Passend');
		createUser('700000000000000003');
		sheet('700000000000000003', 'Ohnerolle');
		const calls = fakeDiscord({ '700000000000000002': [MITGLIED], '700000000000000003': [OFFIZIER, ANDERE] });
		await syncRankRoles(roster([['Passend Rang', 3], ['Ohnerolle Rang', 5]]));
		expect(calls).toEqual([`DELETE 700000000000000003 ${OFFIZIER}`]);
	});

	it('Rang von Hand: gilt, solange das Spiel den alten Rang meldet, und fällt weg, sobald es aufholt', async () => {
		createUser('700000000000000020');
		const charId = sheet('700000000000000020', 'Handrang').id;
		setRankOverrides({ [String(charId)]: { rank: 1, from: 3, at: Date.now(), by: 'Admin' } });
		// Spiel meldet noch den alten Rang 3: der Rang von Hand (1, Offizier) gilt.
		let calls = fakeDiscord({ '700000000000000020': [MITGLIED] });
		await syncRankRoles(roster([['Handrang Rang', 3]]));
		expect(calls).toEqual([`PUT 700000000000000020 ${OFFIZIER}`, `DELETE 700000000000000020 ${MITGLIED}`]);
		expect(getRankOverrides()[String(charId)]).toBeDefined();
		// Spiel meldet den neuen Rang: Eintrag überflüssig, Rolle passt schon.
		calls = fakeDiscord({ '700000000000000020': [OFFIZIER] });
		await syncRankRoles(roster([['Handrang Rang', 1]]));
		expect(calls).toEqual([]);
		expect(getRankOverrides()).toEqual({});
	});

	it('Rang von Hand: verfällt nach einiger Zeit oder wenn das Spiel einen anderen Rang meldet', () => {
		const now = Date.now();
		setRankOverrides({ '1': { rank: 1, from: 3, at: now - (OVERRIDE_DAYS + 1) * 86_400_000, by: 'A' }, '2': { rank: 1, from: 3, at: now, by: 'A' }, '3': { rank: 1, from: 3, at: now, by: 'A' } });
		const result = applyRankOverrides(
			[
				{ characterId: 1, rankIndex: 3 },
				{ characterId: 2, rankIndex: 5 },
				{ characterId: 3, rankIndex: 3 }
			],
			now
		);
		expect(result.map((u) => u.rankIndex)).toEqual([3, 5, 1]);
		expect(Object.keys(getRankOverrides())).toEqual(['3']);
	});

	it('Rang dauerhaft für Discord-Mitglieder ohne Konto: sofort vergeben und bei jedem Abgleich behalten', async () => {
		createUser('700000000000000030');
		sheet('700000000000000030', 'Mitkonto');
		const admin = asAdmin();
		let calls = fakeDiscord({ '700000000000000031': [MITGLIED, ANDERE] });
		await setDiscordRank('700000000000000031', 1, admin);
		expect(calls).toEqual([`DELETE 700000000000000031 ${MITGLIED}`, `PUT 700000000000000031 ${OFFIZIER}`]);
		expect(getDiscordRanks()['700000000000000031']).toMatchObject({ rank: 1 });
		// Konto auf der Seite: abgelehnt.
		await expect(setDiscordRank('700000000000000030', 1, admin)).rejects.toThrow(/Konto auf der Seite/);
		// Abgleich nach einem Import: Jemand hat die Rolle in Discord entfernt, der Bot gibt sie zurück.
		calls = fakeDiscord({ '700000000000000031': [ANDERE], '700000000000000030': [MITGLIED] });
		await syncRankRoles(roster([['Mitkonto Rang', 3]]));
		expect(calls).toEqual([`PUT 700000000000000031 ${OFFIZIER}`]);
		// Aufheben: Rang-Rollen weg, Eintrag weg.
		calls = fakeDiscord({ '700000000000000031': [OFFIZIER, ANDERE] });
		await setDiscordRank('700000000000000031', null, admin);
		expect(calls).toEqual([`DELETE 700000000000000031 ${OFFIZIER}`]);
		expect(getDiscordRanks()).toEqual({});
	});

	it('der Rang des Mains zählt vor dem eines Twinks', async () => {
		createUser('700000000000000004');
		sheet('700000000000000004', 'Hauptchar');
		sheet('700000000000000004', 'Twink', false);
		const calls = fakeDiscord({ '700000000000000004': [] });
		await syncRankRoles(roster([['Hauptchar Rang', 3], ['Twink Rang', 1]]));
		expect(calls).toEqual([`PUT 700000000000000004 ${MITGLIED}`]);
	});

	it('ohne Zuordnung oder ohne Bot: kein Aufruf an Discord', async () => {
		createUser('700000000000000005');
		sheet('700000000000000005', 'Ruhig');
		const fetch = vi.fn();
		vi.stubGlobal('fetch', fetch);
		setRankRoles({});
		expect(await syncRankRoles(roster([['Ruhig Rang', 1]]))).toBeNull();
		setRankRoles({ '1': OFFIZIER });
		setDiscord({ clientId: '111111111111111111', clientSecret: 'secret-secret-123', guildId: '222222222222222222', botToken: null });
		expect(await syncRankRoles(roster([['Ruhig Rang', 1]]))).toBeNull();
		expect(fetch).not.toHaveBeenCalled();
	});

	it('Gastrolle: für verknüpfte Konten ohne Charakter in der Gilde, entfernt bei Rückkehr', async () => {
		const GAST = '900000000000000150';
		setRankRoles({});
		setGuestRole(GAST);
		createUser('700000000000000006');
		sheet('700000000000000006', 'Drinnen');
		createUser('700000000000000007');
		sheet('700000000000000007', 'Draussen');
		createUser('700000000000000008');
		const calls = fakeDiscord({ '700000000000000006': [GAST], '700000000000000007': [], '700000000000000008': [] });
		await syncRankRoles(roster([['Drinnen Rang', 3]]));
		expect(calls.sort()).toEqual([`DELETE 700000000000000006 ${GAST}`, `PUT 700000000000000007 ${GAST}`, `PUT 700000000000000008 ${GAST}`]);
		setGuestRole(null);
	});

	it('Beitrittsrolle: jedes neue Mitglied des Servers, keine Bots, nur dieser Server', async () => {
		const NEU = '900000000000000160';
		const calls = fakeDiscord({});
		expect(await handleMemberJoin({ guild_id: '222222222222222222', user: { id: '700000000000000009' } })).toBe(false);
		setJoinRole(NEU);
		expect(await handleMemberJoin({ guild_id: '222222222222222222', user: { id: '700000000000000009' } })).toBe(true);
		expect(await handleMemberJoin({ guild_id: '222222222222222222', user: { id: '700000000000000010', bot: true } })).toBe(false);
		expect(await handleMemberJoin({ guild_id: '999999999999999999', user: { id: '700000000000000011' } })).toBe(false);
		expect(calls).toEqual([`PUT 700000000000000009 ${NEU}`]);
		setJoinRole(null);
	});

	it('Beitrittsrolle nachträglich: nur Mitglieder ohne Rolle, oder alle', async () => {
		const NEU = '900000000000000170';
		setJoinRole(NEU);
		let calls = fakeDiscord({ '700000000000000012': [], '700000000000000013': [MITGLIED], '700000000000000014': [NEU] });
		expect(await backfillJoinRole('unroled', 0)).toEqual({ added: 1, errors: [], remaining: 0 });
		expect(calls).toEqual([`PUT 700000000000000012 ${NEU}`]);
		calls = fakeDiscord({ '700000000000000012': [], '700000000000000013': [MITGLIED], '700000000000000014': [NEU] });
		expect(await backfillJoinRole('all', 0)).toMatchObject({ added: 2 });
		expect(calls).toEqual([`PUT 700000000000000012 ${NEU}`, `PUT 700000000000000013 ${NEU}`]);
		setJoinRole(null);
	});
});
