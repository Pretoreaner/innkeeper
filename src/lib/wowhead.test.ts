import { describe, expect, it } from 'vitest';
import { recipeTooltip, recipeUrl } from './wowhead';

describe('liens Wowhead', () => {
	it('lien de recette vers la base Forever en français', () => {
		expect(recipeUrl(2329)).toBe('https://www.wowhead.com/forever/de/spell=2329');
	});
	it('bulle sur un lien de commande : la langue suit « de.forever »', () => {
		expect(recipeTooltip(2329)).toBe('spell=2329&domain=de.forever');
	});
});
