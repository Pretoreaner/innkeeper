import { INSTANCES, type Instance } from '$lib/game/forever';
import { LOCALE } from '$lib/lang';

// Types de sortie proposés à la création, partagés entre serveur et navigateur.
// Chaque type fixe des réglages Raid-Helper par défaut (places, durée).

export interface Activity {
	id: string;
	name: string;
	/** Donjon ou raid : on choisit l'instance dans le catalogue. */
	instances?: Instance['kind'];
	/** Places (sinon : taille de l'instance, ou illimité). */
	limit?: number;
	/** Durée en minutes. */
	duration: number;
}

export const ACTIVITIES: readonly Activity[] = [
	{ id: 'dungeon', name: 'Dungeon', instances: 'dungeon', duration: 120 },
	{ id: 'raid', name: 'Raid', instances: 'raid', duration: 180 },
	{ id: 'quests', name: 'Quests', limit: 5, duration: 120 },
	{ id: 'farm', name: 'Farmen / Berufe', duration: 120 },
	{ id: 'pvp', name: 'PvP', duration: 120 },
	{ id: 'other', name: 'Sonstiges', duration: 120 }
];

export const getActivity = (id: string | null | undefined) => ACTIVITIES.find((a) => a.id === id);
export const getInstance = (id: string | null | undefined) => INSTANCES.find((i) => i.id === id);

/** Instances proposées pour une activité (donjons ou raids). */
export const instancesFor = (activity: Activity | undefined) => (activity?.instances ? INSTANCES.filter((i) => i.kind === activity.instances) : []);

const OPENS = new Intl.DateTimeFormat(LOCALE.bcp47, { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** Libellé de liste : nom, niveaux, nouveauté de Forever et date d'ouverture. */
export const instanceLabel = (i: Instance) =>
	[
		i.name,
		`(${levelRange(i)}${i.size !== 5 ? `, ${i.size} Spieler` : ''})`,
		i.isNew ? '· neu' : '',
		i.opensOn ? `· ab ${OPENS.format(new Date(`${i.opensOn}T00:00:00Z`))}` : ''
	]
		.filter(Boolean)
		.join(' ');

/** Tranche de niveau lisible : « niveau 60 » ou « niveaux 52 à 60 ». */
export const levelRange = (i: Instance) => (i.levels[0] === i.levels[1] ? `Stufe ${i.levels[0]}` : `Stufe ${i.levels[0]} bis ${i.levels[1]}`);

/** Clé d'image : celle de l'instance si elle en a une, sinon celle de l'activité. */
export const imageKeys = (activity: string | null, instance: string | null) => [instance && `instance:${instance}`, activity && `activity:${activity}`].filter(Boolean) as string[];

/**
 * Image officielle d'une instance, livrée avec le site (static/instances/) : journal des donjons
 * de Blizzard pour les donjons d'origine, articles de Blizzard sur Forever pour les nouveautés et
 * les raids. Une image envoyée par la guilde passe avant.
 */
export const officialImage = (instance: string | null | undefined) => (getInstance(instance) ? `/instances/${instance}.jpg` : null);

/**
 * Images à afficher par clé (`instance:<id>`, `activity:<id>`) : celles de la guilde, et l'image
 * officielle des instances qui n'en ont pas.
 */
export function imageMap(guildImages: Record<string, string>) {
	const map: Record<string, string> = Object.fromEntries(INSTANCES.map((i) => [`instance:${i.id}`, officialImage(i.id)!]));
	for (const [key, file] of Object.entries(guildImages)) map[key] = `/images/sorties/${file}`;
	return map;
}
