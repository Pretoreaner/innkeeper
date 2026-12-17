import { z } from 'zod';
import { CLASSES, RAID_HELPER, toRaidHelper } from '$lib/game/forever';
import { ROLE_LABELS, ROLES, type Role } from '$lib/roles';
import { and, desc, eq } from 'drizzle-orm';
import { env } from '$env/dynamic/private';
import { botReady, guildMember, sendDirectMessage } from './bot';
import { listCharacters } from './characters';
import { db, schema } from './db';
import type { Character } from './db/schema';
import { outingRequirement } from './outings';
import { addSignup, deleteSignup, editSignup, fetchEvent, RaidHelperError, signupsClosed, type RaidHelperEvent, type RaidHelperSignUp, type SignUpInput } from './raidhelper';

// Inscription à une sortie depuis le site : le site inscrit le membre dans Raid-Helper,
// qui reste la seule liste d'inscrits.

/**
 * Statuts proposés ; `present` inscrit le perso dans son rôle, les autres sont des catégories
 * Raid-Helper. Le remplaçant garde sa spé : les officiers voient quel rôle il peut tenir.
 */
export const SIGNUP_STATUSES = { present: 'Dabei', Bench: 'Ersatz (verfügbar bei Bedarf)', Tentative: 'Vielleicht', Late: 'Verspätet', Absence: 'Abwesend' } as const;
export type SignupStatus = keyof typeof SIGNUP_STATUSES;

/** Raid, perso sous le niveau demandé : il peut suivre la soirée depuis le banc, sans prendre de place. */
export const UNDERLEVEL_STATUSES: Partial<Record<SignupStatus, string>> = { Bench: 'Zuschauer (Stream)', Tentative: 'Vielleicht', Absence: 'Abwesend' };

export const signupSchema = z.object({
	characterId: z.coerce.number().int().positive('Wähle einen Charakter'),
	slot: z.enum(['main', 'second']).default('main'),
	status: z.enum(Object.keys(SIGNUP_STATUSES) as [SignupStatus, ...SignupStatus[]])
});

/** Ce qu'on envoie à Raid-Helper pour un perso, une spé (principale ou secondaire) et un statut. */
export function signupPayload(c: Pick<Character, 'name' | 'class' | 'spec' | 'role' | 'spec2' | 'role2'>, slot: 'main' | 'second', status: SignupStatus): SignUpInput {
	if (status !== 'present' && status !== 'Bench') return { className: status, name: c.name };
	const second = slot === 'second' && c.role2;
	const rh = second ? toRaidHelper(c.class, c.spec2, c.role2!) : toRaidHelper(c.class, c.spec, c.role);
	return { className: status === 'Bench' ? 'Bench' : rh.className, ...(rh.specName ? { specName: rh.specName } : {}), name: c.name };
}

/** Inscription actuelle du membre (une seule par événement), ou null. */
export const mySignup = (event: RaidHelperEvent, userId: string) => event.signUps.find((s) => s.userId === userId) ?? null;

/** Inscription du membre telle que Raid-Helper l'a vraiment enregistrée, relue sans cache. */
async function reread(eventId: string, userId: string) {
	const event = await fetchEvent(eventId);
	return event ? mySignup(event, userId) : null;
}

// Comme sur la page de la sortie : on ne change plus les inscriptions une fois la sortie commencée.
const STARTED = 'Dieser Termin hat bereits begonnen: Anmeldungen lassen sich auf der Seite nicht mehr ändern.';
const started = (event: RaidHelperEvent, now = Date.now()) => event.startTime <= now / 1000;
const CLOSED = 'Die Anmeldung zu diesem Termin ist geschlossen: Wende dich an den Organisator, wenn du etwas ändern musst.';

const failure = (e: unknown) => (e instanceof RaidHelperError ? e.message : 'Raid-Helper antwortet nicht, versuche es gleich noch einmal.');

/** Crée ou modifie l'inscription du membre. Renvoie un message d'erreur, ou null. */
export async function saveSignup(event: RaidHelperEvent, apiKey: string, userId: string, input: z.output<typeof signupSchema>) {
	if (started(event)) return STARTED;
	if (signupsClosed(event)) return CLOSED;
	const character = listCharacters(userId).find((c) => c.id === input.characterId);
	if (!character) return 'Dieser Charakter gehört dir nicht.';
	const { raid, minLevel } = outingRequirement(event.id);
	if (raid && minLevel && character.level < minLevel && !UNDERLEVEL_STATUSES[input.status]) {
		return `Dieser Raid ist Charakteren ab Stufe ${minLevel} vorbehalten: ${character.name} ist Stufe ${character.level}. Du kannst dich als Zuschauer anmelden.`;
	}
	const payload = signupPayload(character, input.slot, input.status);
	const current = mySignup(event, userId);
	try {
		const answer = current ? await editSignup(event.id, apiKey, current.id, payload) : await addSignup(event.id, apiKey, userId, payload);
		const saved = await reread(event.id, userId);
		// Hors « présent », Raid-Helper garde l'ancienne spé : on ne la compare pas.
		const specOk = !payload.specName || saved?.specName === payload.specName;
		// Groupe complet : Raid-Helper place lui-même l'inscrit sur le banc (bench_overflow).
		const overflow = saved?.className === 'Bench' && RAID_HELPER.roles[payload.className];
		if (saved && (saved.className === payload.className || overflow) && saved.name === payload.name && specOk) return null;
		return `Raid-Helper hat die Anmeldung nicht gespeichert${answer ? `: ${answer}` : ''}.`;
	} catch (e) {
		return failure(e);
	}
}

export async function cancelSignup(event: RaidHelperEvent, apiKey: string, userId: string) {
	if (started(event)) return STARTED;
	if (signupsClosed(event)) return CLOSED;
	const current = mySignup(event, userId);
	if (!current) return null;
	try {
		const answer = await deleteSignup(event.id, apiKey, current.id);
		if (!(await reread(event.id, userId))) return null;
		return `Raid-Helper hat die Anmeldung nicht gelöscht${answer ? `: ${answer}` : ''}.`;
	} catch (e) {
		return failure(e);
	}
}

// Composition remaniée par un officier : il déplace un inscrit vers un rôle, le banc ou un statut.

/** Destinations d'un déplacement : un rôle, ou une catégorie Raid-Helper. */
export const MOVE_TARGETS = [...ROLES, 'Bench', 'Tentative', 'Late', 'Absence'] as const;
export type MoveTarget = (typeof MOVE_TARGETS)[number];

const reason = z
	.string()
	.trim()
	.max(300, 'Grund zu lang (höchstens 300 Zeichen)')
	.default('')
	.transform((v) => v || null);

export const moveSchema = z.object({
	signupId: z.coerce.number().int().positive(),
	target: z.enum(MOVE_TARGETS),
	reason
});

export const reasonSchema = z.object({ moveId: z.coerce.number().int().positive(), reason });

/** Libellé d'une catégorie Raid-Helper : rôle (Soigneur) ou statut (Remplaçant). */
export const categoryLabel = (c: string) => (RAID_HELPER.roles[c] ? ROLE_LABELS[RAID_HELPER.roles[c]] : (RAID_HELPER.statuses[c] ?? c));

/** Rôles que peut tenir une spé Raid-Helper (Amélioration : mêlée ou tank). */
function rolesOfSpec(specName: string | undefined): readonly Role[] {
	if (!specName) return [];
	if (specName === 'Guardian') return ['tank'];
	const mapped = RAID_HELPER.specs[specName];
	return CLASSES.find((c) => c.id === mapped?.class)?.specs.find((s) => s.id === mapped?.spec)?.roles ?? [];
}

type MoveCharacter = Pick<Character, 'name' | 'class' | 'spec' | 'role' | 'spec2' | 'role2' | 'level' | 'isMain'>;

/**
 * Nouvelle inscription d'un inscrit déplacé, ou un message d'erreur. Vers un rôle : la spé
 * inscrite si elle le tient, sinon une spé de sa fiche (perso inscrit d'abord, puis ses autres
 * persos au niveau demandé, comme les « peut aussi »). Vers le banc : la spé est gardée, pour
 * que le rôle reste connu.
 */
export function movePayload(signup: Pick<RaidHelperSignUp, 'name' | 'className' | 'specName'>, own: MoveCharacter[], target: MoveTarget, minLevel: number | null = null): SignUpInput | string {
	const mapped = signup.specName ? RAID_HELPER.specs[signup.specName] : undefined;
	// Perso de l'inscription : même nom et même classe, sinon même classe, sinon le main.
	const character =
		own.find((c) => c.name === signup.name && (!mapped || c.class === mapped.class)) ??
		(mapped ? own.find((c) => c.class === mapped.class) : undefined) ??
		own.find((c) => c.isMain) ??
		null;

	if (!(ROLES as readonly string[]).includes(target)) {
		if (target !== 'Bench') return { className: target, name: signup.name };
		const specName = signup.specName ?? (character ? toRaidHelper(character.class, character.spec, character.role).specName : null);
		return { className: 'Bench', ...(specName ? { specName } : {}), name: signup.name };
	}

	const role = target as Role;
	const category = toRaidHelper('warrior', null, role).className;
	if (rolesOfSpec(signup.specName).includes(role)) return { className: category, specName: signup.specName!, name: signup.name };

	const others = own.filter((c) => c !== character && c.level >= (minLevel ?? 0));
	for (const c of character ? [character, ...others] : others) {
		for (const [spec, r] of [[c.spec, c.role], [c.spec2, c.role2]] as const) {
			if (r !== role) continue;
			const rh = toRaidHelper(c.class, spec, role);
			return { className: rh.className, ...(rh.specName ? { specName: rh.specName } : {}), name: c.name };
		}
	}
	return `${signup.name} hat in seinem Eintrag keine Spezialisierung für ${ROLE_LABELS[role]}.`;
}

/** Déplace un inscrit (officier ou organisateur). Renvoie le déplacement fait, ou un message d'erreur. */
export async function moveSignup(event: RaidHelperEvent, apiKey: string, signupId: number, target: MoveTarget, minLevel: number | null = null) {
	if (started(event)) return { error: STARTED };
	const signup = event.signUps.find((s) => s.id === signupId);
	if (!signup) return { error: 'Diese Anmeldung gibt es nicht mehr: Lade die Seite neu.' };
	const payload = movePayload(signup, listCharacters(signup.userId), target, minLevel);
	if (typeof payload === 'string') return { error: payload };
	try {
		const answer = await editSignup(event.id, apiKey, signup.id, payload);
		const fresh = await fetchEvent(event.id);
		const saved = fresh?.signUps.find((s) => s.id === signup.id) ?? fresh?.signUps.find((s) => s.userId === signup.userId);
		// Spé vérifiée vers un rôle seulement (sur le banc, Raid-Helper peut garder l'ancienne).
		if (saved && saved.className === payload.className && (payload.className === 'Bench' || !payload.specName || saved.specName === payload.specName)) {
			return { error: null, userId: signup.userId, name: payload.name, from: signup.className, to: payload.className };
		}
		// Groupe complet : Raid-Helper le laisse sur le banc.
		if (saved?.className === 'Bench' && RAID_HELPER.roles[payload.className]) return { error: 'Gruppe voll: Raid-Helper hat die Anmeldung auf der Ersatzbank gelassen.' };
		return { error: `Raid-Helper hat die Verschiebung nicht gespeichert${answer ? `: ${answer}` : ''}.` };
	} catch (e) {
		return { error: failure(e) };
	}
}

// Motif d'un déplacement : gardé sur le site (Raid-Helper n'en a pas), envoyé en MP par le bot.

/** Enregistre le déplacement et son motif ; renvoie son identifiant. */
export function recordMove(eventId: string, move: { userId: string; name: string; from: string; to: string }, reason: string | null, movedBy: string) {
	return Number(
		db()
			.insert(schema.signupMoves)
			.values({ eventId, userId: move.userId, name: move.name, fromCategory: move.from, toCategory: move.to, reason, movedBy })
			.run().lastInsertRowid
	);
}

export const getMove = (id: number) => db().select().from(schema.signupMoves).where(eq(schema.signupMoves.id, id)).get();

export function updateMoveReason(id: number, reason: string | null) {
	db().update(schema.signupMoves).set({ reason, updatedAt: new Date() }).where(eq(schema.signupMoves.id, id)).run();
}

/**
 * Dernier déplacement de chaque inscrit d'une sortie, s'il tient toujours : un joueur qui a
 * changé son inscription depuis n'est plus « déplacé ».
 */
export function currentMoves(event: Pick<RaidHelperEvent, 'id' | 'signUps'>) {
	const rows = db().select().from(schema.signupMoves).where(eq(schema.signupMoves.eventId, event.id)).orderBy(desc(schema.signupMoves.id)).all();
	const moves: Record<string, (typeof rows)[number]> = {};
	const seen = new Set<string>();
	for (const m of rows) {
		if (seen.has(m.userId)) continue;
		seen.add(m.userId);
		if (event.signUps.find((x) => x.userId === m.userId)?.className === m.toCategory) moves[m.userId] = m;
	}
	return moves;
}

/** Derniers déplacements d'un joueur sur une sortie (tests). */
export const movesOf = (eventId: string, userId: string) =>
	db().select().from(schema.signupMoves).where(and(eq(schema.signupMoves.eventId, eventId), eq(schema.signupMoves.userId, userId))).orderBy(desc(schema.signupMoves.id)).all();

/** MP du bot au joueur déplacé. Une erreur Discord ne bloque jamais le déplacement. */
export async function notifyMove(event: Pick<RaidHelperEvent, 'id' | 'title' | 'displayTitle'>, move: { userId: string; fromCategory: string; toCategory: string; reason: string | null; movedBy: string }, edited = false) {
	if (!botReady()) return;
	const title = event.displayTitle || event.title;
	const lines = [
		edited
			? `${move.movedBy} hat den Grund deiner Verschiebung bei **${title}** geändert (${categoryLabel(move.toCategory)}).`
			: `${move.movedBy} hat dich bei **${title}** von **${categoryLabel(move.fromCategory)}** nach **${categoryLabel(move.toCategory)}** verschoben.`,
		...(move.reason ? [`> ${move.reason.replace(/\n/g, '\n> ')}`] : []),
		`Details: ${env.ORIGIN ?? ''}/sorties/${event.id}`
	];
	try {
		if (!(await guildMember(move.userId))) return;
		await sendDirectMessage(move.userId, { content: lines.join('\n\n') });
	} catch (e) {
		console.error('Direktnachricht zur Verschiebung nicht möglich:', e instanceof Error ? e.message : e);
	}
}
