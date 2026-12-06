import { describe, expect, it } from 'vitest';
import { actions, load } from '../../routes/roster/+page.server';
import { asMember, createUser, formData, horde } from '../../test/helpers';
import { db, schema } from './db';
import { rosterCharacterIds } from './rosters';

horde();
createUser('o1', []);
createUser('p1', []);
createUser('p2', []);
createUser('parti', [], { leftAt: new Date() });
const c = (userId: string, name: string, level: number, isMain = true) =>
	db().insert(schema.characters).values({ userId, name, race: 'orc', class: 'warrior', role: 'melee', isMain, level }).returning().get().id;
const thrall = c('p1', 'Thrall', 60);
const garrosh = c('p1', 'Garrosh', 60, false);
const rexxar = c('p2', 'Rexxar', 42);
const ancien = c('parti', 'Ancien', 60);
const raid = db().insert(schema.rosters).values({ name: 'Roster 60' }).returning().get();

const officer = asMember('o1', 'officer');
const view = (query: string, locals = officer) => load({ locals, url: new URL(`http://localhost/roster?${query}`) } as never) as unknown as { rows: { id: number }[] };
const post = (action: 'addMany' | 'removeMany', values: Record<string, string | string[]>, locals = officer) =>
	actions[action]({ locals, request: new Request('http://localhost/roster', { method: 'POST', body: formData(values) }) } as never);

describe('composer un roster en une fois', () => {
	it('filtre la guilde par niveau minimum', () => {
		expect(view('type=tous&niv=60').rows.map((r) => r.id).sort()).toEqual([thrall, garrosh].sort());
		expect(view('type=tous&niv=40').rows).toHaveLength(3);
		// Au-delà du niveau maximum, on garde le niveau maximum.
		expect(view('type=tous&niv=99').rows).toHaveLength(2);
	});

	it('ajoute les persos affichés, sans les anciens membres ni les doublons', async () => {
		const ids = [thrall, garrosh, ancien].map(String);
		expect(await post('addMany', { rosterId: String(raid.id), characterId: ids })).toMatchObject({ bulk: { kind: 'add', count: 2, skipped: 1 } });
		expect(rosterCharacterIds(raid.id).sort()).toEqual([thrall, garrosh].sort());
		expect(await post('addMany', { rosterId: String(raid.id), characterId: [String(thrall), String(rexxar)] })).toMatchObject({ bulk: { kind: 'add', count: 1, skipped: 1 } });
		const journal = db().select().from(schema.auditLog).all().filter((e) => e.action === 'roster.add-many');
		expect(journal.map((e) => e.details)).toEqual([{ persos: 'Thrall, Garrosh' }, { persos: 'Rexxar' }]);
	});

	it('retire les persos affichés d’un roster filtré', async () => {
		const shown = view(`equipe=${raid.id}&type=reroll`).rows.map((r) => String(r.id));
		expect(await post('removeMany', { rosterId: String(raid.id), characterId: shown })).toMatchObject({ bulk: { kind: 'remove', count: 1 } });
		expect(rosterCharacterIds(raid.id).sort()).toEqual([thrall, rexxar].sort());
	});

	it('refuse un roster inconnu, et réserve l’ajout groupé aux officiers', async () => {
		expect(await post('addMany', { rosterId: '999', characterId: [String(thrall)] })).toMatchObject({ status: 400 });
		await expect(post('addMany', { rosterId: String(raid.id), characterId: [String(thrall)] }, asMember('p1'))).rejects.toMatchObject({ status: 403 });
	});
});
