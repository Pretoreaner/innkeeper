import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { createUser } from '../../test/helpers';
import { applyImport, planImport, readExport } from './game-import';
import { saveGuildBank, type GuildBankExport } from './guild-bank';
import { recordSeenRoles, updateRole } from './permissions';
import { getBattlenet, getGuildBank, setAccess, setBattlenet, setGuildBank } from './settings';
import { authenticate, createSyncToken, syncExport } from './sync';

// Fichier produit par addon/test/simulate.lua : un onglet visible, un onglet caché.
const fixture = readFileSync('src/test/fixtures/InnkeeperSync.lua', 'utf8');
const NOW = 1_800_000_000_000;
const bank = (at: number, over: Partial<GuildBankExport> = {}): GuildBankExport => ({
	guild: 'Les Essais',
	at,
	money: 100,
	nextTabCost: null,
	tabs: [{ name: 'A', viewable: true, items: [{ id: 1, name: 'Lin', count: 2 }] }],
	...over
});

// Relevé vide et très ancien : n'importe quel autre le remplace.
beforeEach(() => setGuildBank({ at: 0, by: null, money: null, nextTabCost: null, tabs: [] }));

describe('banque de guilde', () => {
	it('lue dans l’export de l’addon', () => {
		applyImport(planImport(readExport(fixture)), { by: 'Arthur', via: 'manual' });
		const saved = getGuildBank()!;
		expect(saved).toMatchObject({ by: 'Arthur', money: 523456, nextTabCost: 2500000 });
		expect(saved.tabs[0].items[0]).toMatchObject({ id: 2840, name: 'Barre de cuivre', count: 25, class: 7 });
		expect(saved.tabs[1]).toEqual({ name: 'Officiers', items: [] });
	});

	it('un export sans la banque, ou un relevé plus ancien, ne remplace rien', () => {
		expect(saveGuildBank(bank(2000), 'a', NOW)).toBe(true);
		expect(saveGuildBank(bank(1000, { money: 5 }), 'b', NOW)).toBe(false);
		applyImport(planImport({ format: 1, exportedAt: 3000 }));
		expect(getGuildBank()).toMatchObject({ at: 2000, money: 100 });
	});

	it('une date dans le futur ne bloque pas les relevés suivants', () => {
		saveGuildBank(bank(NOW), 'a', NOW);
		expect(getGuildBank()!.at).toBe(NOW / 1000);
		expect(saveGuildBank(bank(NOW / 1000 + 60), 'a', NOW + 60_000)).toBe(true);
	});

	it('onglet invisible pour cet officier : on garde son dernier contenu connu', () => {
		saveGuildBank(bank(1000), 'a', NOW);
		saveGuildBank(bank(2000, { tabs: [{ name: 'A', viewable: false, items: [] }] }), 'b', NOW);
		expect(getGuildBank()!.tabs[0].items).toHaveLength(1);
	});

	it('la banque d’une autre guilde est ignorée', () => {
		const before = getBattlenet();
		setBattlenet({ ...before, guildSlug: 'les-essais' });
		expect(saveGuildBank(bank(1000, { guild: 'Autre Guilde' }), 'a', NOW)).toBe(false);
		expect(saveGuildBank(bank(1000), 'a', NOW)).toBe(true);
		setBattlenet(before);
	});

	it('application InnkeeperSync : seul un officier met la banque à jour', async () => {
		const [OFF, MEM] = ['900000000000000001', '900000000000000004'];
		setAccess({ mode: 'mapped-roles' });
		recordSeenRoles([OFF, MEM]);
		updateRole(OFF, { label: 'Officier', permission: 'officer' });
		updateRole(MEM, { label: 'Membre', permission: 'member' });
		createUser('off', [OFF]);
		createUser('mem', [MEM]);
		const send = async (id: string) => syncExport(await authenticate(`Bearer ${createSyncToken(id, 'PC')}`), fixture);
		await send('mem');
		expect(getGuildBank()!.at).toBe(0);
		await send('off');
		expect(getGuildBank()!.at).toBeGreaterThan(0);
	});
});
