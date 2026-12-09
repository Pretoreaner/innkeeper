// Fabrications de Forever à longue recharge (données de jeu, relevées sur Wowhead le 04/12/2026).
// Les transmutations d'une heure ou moins ne sont pas suivies : elles sont presque toujours prêtes.
// `id` : sort du jeu, comme les recettes exportées par l'addon.
export interface CooldownCraft {
	id: number;
	name: string;
	profession: string;
	/** Objet à utiliser (Tamis à sel) : l'artisan doit le posséder, ce n'est pas une recette à commander. */
	item?: true;
}

export const COOLDOWN_CRAFTS: CooldownCraft[] = [
	{ id: 17187, name: 'Transmutation: Arkanit', profession: 'alchemy' },
	{ id: 1317279, name: 'Transmutation: Legionit', profession: 'alchemy' },
	{ id: 17559, name: 'Transmutation: Luft zu Feuer', profession: 'alchemy' },
	{ id: 17560, name: 'Transmutation: Feuer zu Erde', profession: 'alchemy' },
	{ id: 17561, name: 'Transmutation: Erde zu Wasser', profession: 'alchemy' },
	{ id: 17562, name: 'Transmutation: Wasser zu Luft', profession: 'alchemy' },
	{ id: 17563, name: 'Transmutation: Untod zu Wasser', profession: 'alchemy' },
	{ id: 17564, name: 'Transmutation: Wasser zu Untod', profession: 'alchemy' },
	{ id: 17565, name: 'Transmutation: Leben zu Erde', profession: 'alchemy' },
	{ id: 17566, name: 'Transmutation: Erde zu Leben', profession: 'alchemy' },
	{ id: 18560, name: 'Mondstoff', profession: 'tailoring' },
	{ id: 19566, name: 'Salzstreuer', profession: 'leatherworking', item: true }
];

/**
 * Horloge de WoW (`GetTime`) : compteur en millisecondes sur 32 bits. Après un redémarrage du PC,
 * le départ d'une recharge d'objet peut revenir décalé d'un tour complet, soit 49 j 17 h de trop
 * (addon Innkeeper Sync 1.5.0, Tamis à sel). Aucune recharge suivie ne dépasse quelques jours :
 * une fin à plus de 24 jours du relevé est ramenée d'un tour.
 */
export const GAME_CLOCK_WRAP = 2 ** 32 / 1000;
export const fixClockWrap = (readyAt: number, at: number) => (readyAt - at > GAME_CLOCK_WRAP / 2 ? Math.round(readyAt - GAME_CLOCK_WRAP) : readyAt);

/** Temps restant (en secondes), arrondi au-dessus : « 2 j 3 h », « 14 h », « 25 min ». */
export function formatWait(seconds: number) {
	const minutes = Math.max(1, Math.ceil(seconds / 60));
	if (minutes < 60) return `${minutes} Min.`;
	const hours = Math.ceil(minutes / 60);
	if (hours < 24) return `${hours} Std.`;
	return hours % 24 ? `${Math.floor(hours / 24)} T. ${hours % 24} Std.` : `${hours / 24} T.`;
}
