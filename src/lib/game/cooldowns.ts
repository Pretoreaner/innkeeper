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
	{ id: 17187, name: 'Transmutation d’arcanite', profession: 'alchemy' },
	{ id: 1317279, name: 'Transmutation : légionite', profession: 'alchemy' },
	{ id: 17559, name: 'Transmutation de l’Air en Feu', profession: 'alchemy' },
	{ id: 17560, name: 'Transmutation du Feu en Terre', profession: 'alchemy' },
	{ id: 17561, name: 'Transmutation de la Terre en Eau', profession: 'alchemy' },
	{ id: 17562, name: 'Transmutation de l’Eau en Air', profession: 'alchemy' },
	{ id: 17563, name: 'Transmutation du Non-mort en Eau', profession: 'alchemy' },
	{ id: 17564, name: 'Transmutation de l’Eau en Non-mort', profession: 'alchemy' },
	{ id: 17565, name: 'Transmutation de la Vie en Terre', profession: 'alchemy' },
	{ id: 17566, name: 'Transmutation de la Terre en Vie', profession: 'alchemy' },
	{ id: 18560, name: 'Étoffe lunaire', profession: 'tailoring' },
	{ id: 19566, name: 'Tamis à sel', profession: 'leatherworking', item: true }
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
	if (minutes < 60) return `${minutes} min`;
	const hours = Math.ceil(minutes / 60);
	if (hours < 24) return `${hours} h`;
	return hours % 24 ? `${Math.floor(hours / 24)} j ${hours % 24} h` : `${hours / 24} j`;
}
