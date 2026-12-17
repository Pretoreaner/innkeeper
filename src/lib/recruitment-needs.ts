import { CLASSES } from '$lib/game/forever';
import { ROLE_LABELS, type Role } from '$lib/roles';

// Bedarf der Rekrutierung je Spezialisierung: „bevorzugt gesucht“, „offen“ oder geschlossen (fehlt).
// Eine Spezialisierung mit zwei Rollen (Wilder Kampf: Tank oder Nahkampf) hat einen Bedarf pro Rolle.

export const NEED_LEVELS = ['high', 'open'] as const;
export type NeedLevel = (typeof NEED_LEVELS)[number];
export type Need = NeedLevel | 'closed';
// Fehlender Schlüssel = Spezialisierung geschlossen.
export type Needs = Record<string, NeedLevel>;

export const NEED_LABELS: Record<Need, string> = {
	high: 'Bevorzugt gesucht',
	open: 'Offen',
	closed: 'Geschlossen'
};

export interface NeedSlot {
	key: string;
	classId: string;
	specId: string;
	role: Role;
	/** « Sacré », ou « Combat farouche (Tank) » quand la spé tient plusieurs rôles. */
	label: string;
}

export const needKey = (classId: string, specId: string, role: Role) => `${classId}.${specId}.${role}`;

/** Toutes les combinaisons classe × spé × rôle du jeu, dans l'ordre des classes. */
export const NEED_SLOTS: readonly NeedSlot[] = CLASSES.flatMap((c) =>
	c.specs.flatMap((s) =>
		s.roles.map((role) => ({
			key: needKey(c.id, s.id, role),
			classId: c.id,
			specId: s.id,
			role,
			label: s.roles.length > 1 ? `${s.name} (${ROLE_LABELS[role]})` : s.name
		}))
	)
);

const SLOT_KEYS = new Set(NEED_SLOTS.map((s) => s.key));
export const isNeedKey = (key: string) => SLOT_KEYS.has(key);

/**
 * Besoin pour un perso. Sans spé renseignée, on prend le meilleur besoin parmi les spés
 * de la classe qui tiennent ce rôle.
 */
export function needFor(needs: Needs, classId: string, specId: string | null | undefined, role: Role | null | undefined): Need {
	if (!role) return 'closed';
	const levels = specId
		? [needs[needKey(classId, specId, role)]]
		: NEED_SLOTS.filter((s) => s.classId === classId && s.role === role).map((s) => needs[s.key]);
	if (levels.includes('high')) return 'high';
	if (levels.includes('open')) return 'open';
	return 'closed';
}

/** Ancien réglage (classes et rôles cochés) : toute spé d'une classe cochée dans un rôle coché est ouverte. */
export function needsFromLegacy(classes: readonly string[], roles: readonly string[]): Needs {
	const needs: Needs = {};
	for (const s of NEED_SLOTS) if (classes.includes(s.classId) && roles.includes(s.role)) needs[s.key] = 'open';
	return needs;
}

/** Classes et rôles où au moins une spé est recherchée (statistiques, anciens écrans). */
export function wantedFromNeeds(needs: Needs) {
	const open = NEED_SLOTS.filter((s) => needs[s.key]);
	return {
		classes: [...new Set(open.map((s) => s.classId))],
		roles: [...new Set(open.map((s) => s.role))]
	};
}

export interface NeedGroup {
	classId: string;
	/** Toutes les spés de la classe ont ce niveau : on affiche la classe seule. */
	all: boolean;
	specs: string[];
}

/** Spés d'un niveau donné, regroupées par classe, pour l'affichage. */
export function needGroups(needs: Needs, level: NeedLevel, classIds?: readonly string[]): NeedGroup[] {
	return CLASSES.filter((c) => !classIds || classIds.includes(c.id))
		.map((c) => {
			const slots = NEED_SLOTS.filter((s) => s.classId === c.id);
			const hit = slots.filter((s) => needs[s.key] === level);
			return { classId: c.id, all: hit.length === slots.length, specs: hit.map((s) => s.label) };
		})
		.filter((g) => g.specs.length > 0);
}
