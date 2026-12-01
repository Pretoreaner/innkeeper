import { describe, expect, it } from 'vitest';
import { craftsFor, groupRecipes, reagentList, recipesAnchor } from './recipes';

describe('recettes rangées comme en jeu', () => {
	it('par sous-section dans l’ordre de l’export, triées par nom, « Autres » à la fin', () => {
		const groups = groupRecipes([
			{ id: 1, name: 'Leinenverband', category: 'Verbände' },
			{ id: 2, name: 'Gegengift', category: 'Heilmittel' },
			{ id: 3, name: 'Wollverband', category: 'Verbände' },
			{ id: 4, name: 'Trousse de premiers soins' }
		]);
		expect(groups.map((g) => g.category)).toEqual(['Verbände', 'Heilmittel', 'Sonstige']);
		expect(groups[0].recipes.map((r) => r.id)).toEqual([1, 3]);
	});

	it('ancien export sans sous-section : un seul groupe, sans titre', () => {
		const groups = groupRecipes([
			{ id: 2, name: 'B', category: null },
			{ id: 1, name: 'A' }
		]);
		expect(groups).toEqual([{ category: null, recipes: [{ id: 1, name: 'A' }, { id: 2, name: 'B', category: null }] }]);
		expect(groupRecipes([])).toEqual([]);
	});

	it('ancre d’un métier sur la fiche', () => {
		expect(recipesAnchor(12, 'first-aid')).toBe('recettes-12-first-aid');
	});

	it('composants pour plusieurs fabrications', () => {
		expect(craftsFor(5, null)).toBe(5);
		expect(craftsFor(5, 2)).toBe(3);
		expect(reagentList([{ id: 2589, name: 'Leinenstoff', count: 2 }, { id: 9, count: 1 }], 3)).toBe('6 Leinenstoff, 3 Gegenstand 9');
	});
});
