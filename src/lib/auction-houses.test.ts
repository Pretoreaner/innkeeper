import { describe, expect, it } from 'vitest';
import { housesForGuild } from './auction-houses';

const houses = [
	{ rulesetName: 'Normal', name: 'Auktionshaus der Allianz 1' },
	{ rulesetName: 'Normal', name: 'Auktionshaus der Horde 1' },
	{ rulesetName: 'Normal', name: 'Auktionshaus der Horde 2' },
	{ rulesetName: 'PvP', name: 'Auktionshaus der Horde 3' },
	{ rulesetName: 'Rollenspiel', name: 'Schwarzmeer-Auktionshaus' }
];

describe('Auktionshäuser nach Gildenprofil', () => {
	it('grenzt nach Servertyp und Fraktion ein; neutrale Häuser bleiben', () => {
		expect(housesForGuild(houses, { serverType: 'pve', faction: 'horde' }).map((h) => h.name)).toEqual(['Auktionshaus der Horde 1', 'Auktionshaus der Horde 2']);
		expect(housesForGuild(houses, { serverType: 'pvp', faction: 'both' }).map((h) => h.name)).toEqual(['Auktionshaus der Horde 3']);
		expect(housesForGuild(houses, { serverType: 'rp', faction: 'alliance' }).map((h) => h.name)).toEqual(['Schwarzmeer-Auktionshaus']);
		expect(housesForGuild(houses, { serverType: null, faction: 'alliance' })).toHaveLength(2);
		expect(housesForGuild(houses, null)).toHaveLength(5);
	});
});
