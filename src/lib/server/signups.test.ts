import { afterEach, describe, expect, it, vi } from 'vitest';
import { toRaidHelper } from '$lib/game/forever';
import { createUser, horde } from '../../test/helpers';
import { createCharacter } from './characters';
import { recordOuting } from './outings';
import type { RaidHelperEvent } from './raidhelper';
import { cancelSignup, currentMoves, movePayload, moveSignup, recordMove, saveSignup, signupPayload, updateMoveReason } from './signups';

horde();

describe('correspondance avec le modèle wowforever', () => {
	it('retrouve catégorie et spé, homonymes compris', () => {
		expect(toRaidHelper('shaman', 'restoration', 'healer')).toEqual({ className: 'Healer', specName: 'Restoration1' });
		expect(toRaidHelper('druid', 'restoration', 'healer')).toEqual({ className: 'Healer', specName: 'Restoration' });
		expect(toRaidHelper('paladin', 'protection', 'tank')).toEqual({ className: 'Tank', specName: 'Protection1' });
		expect(toRaidHelper('warrior', 'protection', 'tank')).toEqual({ className: 'Tank', specName: 'Protection' });
		expect(toRaidHelper('hunter', 'beast-mastery', 'ranged')).toEqual({ className: 'Ranged', specName: 'Beastmastery' });
	});

	it('druide farouche : Guardian en tank, Feral en mêlée', () => {
		expect(toRaidHelper('druid', 'feral', 'tank').specName).toBe('Guardian');
		expect(toRaidHelper('druid', 'feral', 'melee').specName).toBe('Feral');
	});

	it('sans spé renseignée : première spé de la classe pour ce rôle', () => {
		expect(toRaidHelper('warrior', null, 'tank').specName).toBe('Protection');
	});
});

describe('inscription depuis le site', () => {
	const shaman = { name: 'Drektar', class: 'shaman', spec: 'restoration', role: 'healer', spec2: 'enhancement', role2: 'melee' } as const;

	it('présent : rôle et spé du perso, au nom du perso', () => {
		expect(signupPayload(shaman, 'main', 'present')).toEqual({ className: 'Healer', specName: 'Restoration1', name: 'Drektar' });
		expect(signupPayload(shaman, 'second', 'present')).toEqual({ className: 'Melee', specName: 'Enhancement', name: 'Drektar' });
	});

	it('remplaçant : catégorie Bench, avec la spé choisie', () => {
		expect(signupPayload(shaman, 'second', 'Bench')).toEqual({ className: 'Bench', specName: 'Enhancement', name: 'Drektar' });
	});

	it('groupe complet : Raid-Helper met l’inscrit sur le banc, ce n’est pas une erreur', async () => {
		createUser('s9');
		const c = createCharacter('s9', { name: 'Tard', surname: 'Haal', race: 'orc', class: 'warrior', spec: 'protection', role: 'tank', spec2: null, role2: null, level: 60, professions: [], recipes: null, pve: null, pvp: null, notes: null, isMain: true });
		const signUps: Record<string, unknown>[] = [];
		vi.stubGlobal('fetch', async (_url: string, init: RequestInit = {}) => {
			if ((init.method ?? 'GET') === 'GET') return Response.json({ id: '900', serverId: '1', title: 'MC', startTime: 0, signUps });
			const body = JSON.parse(init.body as string);
			signUps.push({ id: 7, ...body, className: 'Bench' });
			return Response.json({ status: 'Event was edited', event: {} });
		});
		expect(await saveSignup(event(), 'cle', 's9', { characterId: c.id, slot: 'main', status: 'present' })).toBeNull();
	});

	it('autres statuts : catégorie Raid-Helper, sans spé', () => {
		expect(signupPayload(shaman, 'main', 'Tentative')).toEqual({ className: 'Tentative', name: 'Drektar' });
	});

	afterEach(() => vi.unstubAllGlobals());
	// Sortie dans une semaine : on peut encore s'y inscrire.
	const future = Math.floor(Date.now() / 1000) + 7 * 86400;
	const event = (signUps: Partial<RaidHelperEvent['signUps'][number]>[] = [], startTime = future) =>
		({ id: '900', serverId: '1', title: 'MC', startTime, signUps }) as RaidHelperEvent;

	/**
	 * Faux Raid-Helper qui reproduit ses réponses réelles (relevées le 28/10/2026) :
	 * POST → 200 « Event was edited », PATCH et DELETE → 400 « invalid json » alors que
	 * le changement est appliqué. L'état est relu par GET /events/<id>.
	 */
	function fakeRaidHelper(signUps: Record<string, unknown>[] = []) {
		const calls: { method: string; url: string; body: unknown }[] = [];
		vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
			const method = init.method ?? 'GET';
			const body = init.body ? JSON.parse(init.body as string) : null;
			if (method === 'GET') return Response.json({ id: '900', serverId: '1', title: 'MC', startTime: 0, signUps });
			calls.push({ method, url, body });
			const id = Number(url.split('/').pop());
			if (method === 'POST') {
				signUps.push({ id: 42, userId: body.userId, ...body });
				return Response.json({ status: 'Event was edited', event: {} });
			}
			const i = signUps.findIndex((s) => s.id === id);
			if (method === 'PATCH') Object.assign(signUps[i], body);
			if (method === 'DELETE') signUps.splice(i, 1);
			return Response.json({ error: 'invalid json' }, { status: 400 });
		});
		return calls;
	}

	it('crée l’inscription, la modifie, puis la supprime malgré les réponses trompeuses', async () => {
		createUser('s1');
		const c = createCharacter('s1', { name: 'Thrall', surname: 'Haal', race: 'orc', class: 'shaman', spec: 'restoration', role: 'healer', spec2: null, role2: null, level: 60, professions: [], recipes: null, pve: null, pvp: null, notes: null, isMain: true });
		const signUps: Record<string, unknown>[] = [];
		const calls = fakeRaidHelper(signUps);

		expect(await saveSignup(event(), 'cle', 's1', { characterId: c.id, slot: 'main', status: 'present' })).toBeNull();
		expect(calls[0]).toMatchObject({ method: 'POST', url: 'https://raid-helper.dev/api/v4/events/900/signups', body: { userId: 's1', className: 'Healer', specName: 'Restoration1', name: 'Thrall' } });

		expect(await saveSignup(event([{ id: 42, userId: 's1' }]), 'cle', 's1', { characterId: c.id, slot: 'main', status: 'Late' })).toBeNull();
		expect(calls[1]).toMatchObject({ method: 'PATCH', url: 'https://raid-helper.dev/api/v4/events/900/signups/42', body: { className: 'Late' } });

		expect(await cancelSignup(event([{ id: 42, userId: 's1' }]), 'cle', 's1')).toBeNull();
		expect(calls[2]).toMatchObject({ method: 'DELETE', url: 'https://raid-helper.dev/api/v4/events/900/signups/42' });
		expect(signUps).toHaveLength(0);
	});

	it('sortie commencée ou passée : ni inscription ni désinscription, sans appeler Raid-Helper', async () => {
		const c = createCharacter('s1', { name: 'Voljin', surname: 'Haal', race: 'troll', class: 'shaman', spec: 'restoration', role: 'healer', spec2: null, role2: null, level: 60, professions: [], recipes: null, pve: null, pvp: null, notes: null, isMain: false });
		const calls = fakeRaidHelper([{ id: 42, userId: 's1' }]);
		const past = Math.floor(Date.now() / 1000) - 3600;
		expect(await saveSignup(event([], past), 'cle', 's1', { characterId: c.id, slot: 'main', status: 'present' })).toMatch(/begonnen/);
		expect(await cancelSignup(event([{ id: 42, userId: 's1' }], past), 'cle', 's1')).toMatch(/begonnen/);
		expect(calls).toHaveLength(0);
	});

	it('raid : sous le niveau 60, seulement spectateur, peut-être ou absent', async () => {
		createUser('s6');
		const c = createCharacter('s6', { name: 'Petit', surname: 'Haal', race: 'orc', class: 'shaman', spec: 'restoration', role: 'healer', spec2: null, role2: null, level: 47, professions: [], recipes: null, pve: null, pvp: null, notes: null, isMain: true });
		recordOuting({ eventId: '901', kind: 'official', createdBy: 's6', title: 'Raid', activity: 'raid', instanceId: 'barrow-deeps', startTime: new Date(future * 1000) });
		const raid = { ...event(), id: '901' };
		const calls = fakeRaidHelper();
		for (const status of ['present', 'Late'] as const) expect(await saveSignup(raid, 'cle', 's6', { characterId: c.id, slot: 'main', status })).toMatch(/Stufe 60/);
		expect(calls).toHaveLength(0);
		expect(await saveSignup(raid, 'cle', 's6', { characterId: c.id, slot: 'main', status: 'Bench' })).toBeNull();
		// Une sortie qui n'est pas un raid reste ouverte à tous.
		expect(await saveSignup(event(), 'cle', 's6', { characterId: c.id, slot: 'main', status: 'present' })).toBeNull();
	});

	it('inscriptions fermées : ni inscription ni désinscription, sans appeler Raid-Helper', async () => {
		createUser('s7');
		const c = createCharacter('s7', { name: 'Tardif', surname: 'Haal', race: 'orc', class: 'warrior', spec: 'arms', role: 'melee', spec2: null, role2: null, level: 60, professions: [], recipes: null, pve: null, pvp: null, notes: null, isMain: true });
		const calls = fakeRaidHelper([{ id: 43, userId: 's7' }]);
		const closed = { ...event([{ id: 43, userId: 's7' }]), closingTime: Math.floor(Date.now() / 1000) - 60 };
		expect(await saveSignup(closed, 'cle', 's7', { characterId: c.id, slot: 'main', status: 'present' })).toMatch(/geschlossen/);
		expect(await cancelSignup(closed, 'cle', 's7')).toMatch(/geschlossen/);
		expect(calls).toHaveLength(0);
	});

	it('refuse le perso d’un autre joueur', async () => {
		createUser('s2');
		const other = createCharacter('s2', { name: 'Garrosh', surname: 'Haal', race: 'orc', class: 'warrior', spec: 'protection', role: 'tank', spec2: null, role2: null, level: 60, professions: [], recipes: null, pve: null, pvp: null, notes: null, isMain: true });
		vi.stubGlobal('fetch', async () => Response.json({ status: 'success' }));
		expect(await saveSignup(event(), 'cle', 's1', { characterId: other.id, slot: 'main', status: 'present' })).toMatch(/gehört dir nicht/);
	});

	it('rien enregistré chez Raid-Helper : erreur, avec son message', async () => {
		const c = createCharacter('s1', { name: 'Rexxar', surname: 'Haal', race: 'orc', class: 'hunter', spec: 'survival', role: 'ranged', spec2: null, role2: null, level: 60, professions: [], recipes: null, pve: null, pvp: null, notes: null, isMain: false });
		vi.stubGlobal('fetch', async (_url: string, init: RequestInit = {}) =>
			(init.method ?? 'GET') === 'GET'
				? Response.json({ id: '900', serverId: '1', title: 'MC', startTime: 0, signUps: [] })
				: Response.json({ error: 'Event is closed' }, { status: 400 })
		);
		expect(await saveSignup(event(), 'cle', 's1', { characterId: c.id, slot: 'main', status: 'present' })).toMatch(/Event is closed/);
	});
});

describe('composition remaniée par un officier', () => {
	const druid = { name: 'Guldoth', class: 'druid', spec: 'restoration', role: 'healer', spec2: 'feral', role2: 'tank', level: 59, isMain: true } as const;
	const paladin = { name: 'Chaos', class: 'paladin', spec: 'holy', role: 'healer', spec2: 'retribution', role2: 'melee', level: 60, isMain: true } as const;

	it('vers le banc : garde la spé ; sans spé, celle de la fiche', () => {
		expect(movePayload({ name: 'Guldoth', className: 'Healer', specName: 'Restoration' }, [druid], 'Bench')).toEqual({ className: 'Bench', specName: 'Restoration', name: 'Guldoth' });
		expect(movePayload({ name: 'Chaos', className: 'Bench' }, [paladin], 'Tentative')).toEqual({ className: 'Tentative', name: 'Chaos' });
		expect(movePayload({ name: 'Chaos', className: 'Late' }, [paladin], 'Bench')).toEqual({ className: 'Bench', specName: 'Holy1', name: 'Chaos' });
	});

	it('vers un rôle : la spé inscrite si elle le tient, sinon une spé de la fiche', () => {
		// Remplaçant inscrit sur Discord sans spé : la spé de soin de sa fiche.
		expect(movePayload({ name: 'Chaos', className: 'Bench' }, [paladin], 'healer')).toEqual({ className: 'Healer', specName: 'Holy1', name: 'Chaos' });
		expect(movePayload({ name: 'Chaos', className: 'Healer', specName: 'Holy1' }, [paladin], 'melee')).toEqual({ className: 'Melee', specName: 'Retribution', name: 'Chaos' });
		expect(movePayload({ name: 'Guldoth', className: 'Healer', specName: 'Restoration' }, [druid], 'tank')).toEqual({ className: 'Tank', specName: 'Guardian', name: 'Guldoth' });
		// Amélioration tient aussi le rôle de tank.
		expect(movePayload({ name: 'Venger', className: 'Melee', specName: 'Enhancement' }, [], 'tank')).toEqual({ className: 'Tank', specName: 'Enhancement', name: 'Venger' });
	});

	it('vers un rôle : un autre perso du joueur, au niveau demandé', () => {
		const reroll = { name: 'Petitsoin', class: 'priest', spec: 'holy', role: 'healer', spec2: null, role2: null, level: 60, isMain: false } as const;
		const rogue = { name: 'Lame', class: 'rogue', spec: 'combat', role: 'melee', spec2: null, role2: null, level: 60, isMain: true } as const;
		expect(movePayload({ name: 'Lame', className: 'Melee', specName: 'Combat' }, [rogue, reroll], 'healer', 60)).toEqual({ className: 'Healer', specName: 'Holy', name: 'Petitsoin' });
		expect(movePayload({ name: 'Lame', className: 'Melee', specName: 'Combat' }, [rogue, { ...reroll, level: 40 }], 'healer', 60)).toMatch(/keine Spezialisierung für Heiler/);
	});

	afterEach(() => vi.unstubAllGlobals());
	const future = Math.floor(Date.now() / 1000) + 7 * 86400;

	it('déplace l’inscrit chez Raid-Helper et vérifie en relisant', async () => {
		createUser('m1');
		createCharacter('m1', { name: 'Chaos', surname: 'Haal', race: 'undead', class: 'paladin', spec: 'holy', role: 'healer', spec2: null, role2: null, level: 60, professions: [], recipes: null, pve: null, pvp: null, notes: null, isMain: true });
		const signUps: Record<string, unknown>[] = [{ id: 5, userId: 'm1', name: 'Chaos', className: 'Bench' }];
		const calls: { method: string; url: string; body: unknown }[] = [];
		vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
			const method = init.method ?? 'GET';
			if (method === 'GET') return Response.json({ id: '950', serverId: '1', title: 'Raid', startTime: future, signUps });
			const body = JSON.parse(init.body as string);
			calls.push({ method, url, body });
			Object.assign(signUps[0], body);
			return Response.json({ error: 'invalid json' }, { status: 400 });
		});
		const event = { id: '950', serverId: '1', title: 'Raid', startTime: future, signUps: structuredClone(signUps) } as unknown as RaidHelperEvent;
		expect(await moveSignup(event, 'cle', 5, 'healer')).toEqual({ error: null, userId: 'm1', name: 'Chaos', from: 'Bench', to: 'Healer' });
		expect(calls[0]).toMatchObject({ method: 'PATCH', url: 'https://raid-helper.dev/api/v4/events/950/signups/5', body: { className: 'Healer', specName: 'Holy1' } });
		expect((await moveSignup(event, 'cle', 99, 'healer')).error).toMatch(/gibt es nicht mehr/);
		expect((await moveSignup({ ...event, startTime: future - 8 * 86400 }, 'cle', 5, 'Bench')).error).toMatch(/begonnen/);
		expect(calls).toHaveLength(1);
	});
});

describe('motif d’un déplacement', () => {
	const event = (signUps: { userId: string; className: string }[]) => ({ id: '960', signUps }) as unknown as RaidHelperEvent;

	it('garde le dernier déplacement de chaque joueur, tant qu’il tient', () => {
		recordMove('960', { userId: 'u1', name: 'Guldoth', from: 'Healer', to: 'Tank' }, null, 'Aldren');
		const id = recordMove('960', { userId: 'u1', name: 'Guldoth', from: 'Tank', to: 'Bench' }, 'Pas encore 60', 'Aldren');
		recordMove('960', { userId: 'u2', name: 'Chaos', from: 'Bench', to: 'Healer' }, null, 'Aldren');
		const moves = currentMoves(event([{ userId: 'u1', className: 'Bench' }, { userId: 'u2', className: 'Late' }]));
		expect(moves.u1).toMatchObject({ id, toCategory: 'Bench', reason: 'Pas encore 60' });
		// Chaos s'est réinscrit en retard depuis : le déplacement ne tient plus.
		expect(moves.u2).toBeUndefined();
		updateMoveReason(id, 'Niveau 59 : le raid demande 60');
		expect(currentMoves(event([{ userId: 'u1', className: 'Bench' }])).u1.reason).toBe('Niveau 59 : le raid demande 60');
		// Un autre événement n'est pas concerné.
		expect(currentMoves({ id: '961', signUps: [{ userId: 'u1', className: 'Bench' }] } as unknown as RaidHelperEvent)).toEqual({});
	});
});
