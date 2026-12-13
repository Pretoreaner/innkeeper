import { describe, expect, it } from 'vitest';
import { NEED_SLOTS, needFor, needGroups, needsFromLegacy, wantedFromNeeds } from './recruitment-needs';

describe('besoins du recrutement', () => {
	it('liste un besoin par rôle pour une spé hybride', () => {
		const feral = NEED_SLOTS.filter((s) => s.classId === 'druid' && s.specId === 'feral');
		expect(feral.map((s) => s.label)).toEqual(['Combat farouche (Tank)', 'Combat farouche (Mêlée)']);
		expect(NEED_SLOTS.find((s) => s.key === 'priest.holy.healer')?.label).toBe('Sacré');
	});

	it('donne le besoin de la spé et du rôle du perso', () => {
		const needs = { 'druid.feral.tank': 'high', 'druid.feral.melee': 'open' } as const;
		expect(needFor(needs, 'druid', 'feral', 'tank')).toBe('high');
		expect(needFor(needs, 'druid', 'feral', 'melee')).toBe('open');
		expect(needFor(needs, 'druid', 'restoration', 'healer')).toBe('closed');
		expect(needFor(needs, 'druid', 'feral', null)).toBe('closed');
	});

	it('sans spé renseignée, prend le meilleur besoin de la classe pour ce rôle', () => {
		const needs = { 'priest.holy.healer': 'open', 'priest.discipline.healer': 'high' } as const;
		expect(needFor(needs, 'priest', null, 'healer')).toBe('high');
		expect(needFor(needs, 'priest', null, 'ranged')).toBe('closed');
	});

	it('convertit les anciennes classes et rôles cochés', () => {
		const needs = needsFromLegacy(['warrior'], ['tank']);
		expect(needs).toEqual({ 'warrior.protection.tank': 'open' });
		expect(wantedFromNeeds(needs)).toEqual({ classes: ['warrior'], roles: ['tank'] });
	});

	it('regroupe par classe, et dit quand toute la classe est concernée', () => {
		const needs = { 'mage.arcane.ranged': 'open', 'mage.fire.ranged': 'open', 'mage.frost.ranged': 'open', 'priest.holy.healer': 'open' } as const;
		expect(needGroups(needs, 'open')).toEqual([
			{ classId: 'priest', all: false, specs: ['Sacré'] },
			{ classId: 'mage', all: true, specs: ['Arcanes', 'Feu', 'Givre'] }
		]);
		// Classes limitées à la faction de la guilde.
		expect(needGroups(needs, 'open', ['mage'])).toHaveLength(1);
		expect(needGroups(needs, 'high')).toEqual([]);
	});
});
