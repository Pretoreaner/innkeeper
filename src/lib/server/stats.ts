import { and, count, eq, isNull } from 'drizzle-orm';
import { CLASSES, MAX_LEVEL, PROFESSIONS, racesFor } from '$lib/game/forever';
import { ACTIVITY_STATUSES, activityOf, currentPause, type ActivityStatus } from '$lib/activity';
import { gameStatus } from '$lib/game-status';
import { ROLES, type Role } from '$lib/roles';
import { lastInGameByUser } from './activity';
import { db, schema } from './db';
import { permissionFor } from './permissions';
import { getActivity, getGameImport, getGuild } from './settings';
import { arsenalOnlyMembers, lastLoginsInGame } from './arsenal';

/** Chiffres anonymes de la guilde pour l'accueil public : aucun nom, seulement des comptes. */
export function publicStats() {
	const players = db()
		.select({ roles: schema.users.roles, inGuild: schema.users.inGuild, leftAt: schema.users.leftAt })
		.from(schema.users)
		.all()
		.filter((u) => permissionFor(u)).length;
	// Les persos des anciens membres ne comptent plus.
	const current = isNull(schema.users.leftAt);
	const characters =
		db().select({ n: count() }).from(schema.characters).innerJoin(schema.users, eq(schema.users.discordId, schema.characters.userId)).where(current).get()?.n ?? 0;
	// Répartition sur les mains : un joueur compte une fois.
	const mains = db()
		.select({ class: schema.characters.class, role: schema.characters.role })
		.from(schema.characters)
		.innerJoin(schema.users, eq(schema.users.discordId, schema.characters.userId))
		.where(and(eq(schema.characters.isMain, true), current))
		.all();

	const byRole = Object.fromEntries(ROLES.map((r) => [r, 0])) as Record<Role, number>;
	const byClass: Record<string, number> = {};
	for (const m of mains) {
		byRole[m.role]++;
		byClass[m.class] = (byClass[m.class] ?? 0) + 1;
	}
	return { players, characters, mains: mains.length, byRole, byClass };
}

// Tranches de niveau, plus fines à l'approche du niveau maximum (la dernière).
// Détail niveau par niveau des mains à moins de NEAR_MAX niveaux du maximum.
export const NEAR_MAX = 10;
export const LEVEL_BANDS = [
	{ label: '1-19', min: 1, max: 19 },
	{ label: '20-39', min: 20, max: 39 },
	{ label: `40-${MAX_LEVEL - 11}`, min: 40, max: MAX_LEVEL - 11 },
	{ label: `${MAX_LEVEL - 10}-${MAX_LEVEL - 6}`, min: MAX_LEVEL - 10, max: MAX_LEVEL - 6 },
	{ label: `${MAX_LEVEL - 5}-${MAX_LEVEL - 1}`, min: MAX_LEVEL - 5, max: MAX_LEVEL - 1 },
	{ label: `${MAX_LEVEL}`, min: MAX_LEVEL, max: MAX_LEVEL }
] as const;

const DAY = 86_400_000;

type Counts = Record<Role, number>;
const zero = () => Object.fromEntries(ROLES.map((r) => [r, 0])) as Counts;

/**
 * Statistiques des officiers : composition, métiers, niveaux, activité et fiches à compléter.
 * Seuls les joueurs qui ont encore accès au site comptent (un ancien membre ne fausse pas les chiffres).
 */
export function officerStats(now = new Date()) {
	const members = db()
		.select()
		.from(schema.users)
		.all()
		.filter((u) => permissionFor(u));
	const ids = new Set(members.map((u) => u.discordId));
	const chars = db()
		.select()
		.from(schema.characters)
		.all()
		.filter((c) => ids.has(c.userId));
	const mains = chars.filter((c) => c.isMain);
	const faction = getGuild()?.faction ?? 'both';
	const recruitment: { open: boolean; classes: string[]; roles: Role[] } = getGuild()?.recruitment ?? { open: false, classes: [], roles: [] };
	// Gildenmitglieder im Spiel ohne Eintrag auf der Seite: Angaben aus dem Arsenal, getrennt gezählt
	// (ob Main oder Twink, ist unbekannt).
	const arsenal = arsenalOnlyMembers();

	// Composition : classes jouables dans la faction, mains par rôle, rerolls et spés secondaires à part.
	const playable = new Set(racesFor(faction).flatMap((r) => r.classes));
	const classes = CLASSES.filter((c) => playable.has(c.id)).map((c) => {
		const ofClass = chars.filter((k) => k.class === c.id);
		const byRole = zero();
		for (const m of ofClass.filter((k) => k.isMain)) byRole[m.role]++;
		const fromArsenal = arsenal.filter((a) => a.classId === c.id);
		const arsenalByRole = zero();
		for (const a of fromArsenal) if (a.role) arsenalByRole[a.role]++;
		return {
			id: c.id,
			mains: ofClass.filter((k) => k.isMain).length,
			rerolls: ofClass.filter((k) => !k.isMain).length,
			arsenal: fromArsenal.length,
			byRole,
			arsenalByRole,
			wanted: recruitment.classes.includes(c.id)
		};
	});

	const roles = ROLES.map((r) => ({
		role: r,
		mains: mains.filter((m) => m.role === r).length,
		// Mains capables de passer à ce rôle avec leur spé secondaire.
		offspec: mains.filter((m) => m.role !== r && m.role2 === r).length,
		rerolls: chars.filter((k) => !k.isMain && (k.role === r || k.role2 === r)).length,
		arsenal: arsenal.filter((a) => a.role === r).length,
		wanted: recruitment.roles.includes(r)
	}));

	// Métiers : tous les persos comptent (un reroll artisan sert autant qu'un main).
	const professions = PROFESSIONS.map((p) => {
		const holders = [
			...chars.flatMap((k) =>
				k.professions.filter((e) => e.id === p.id).map((e) => ({ key: `c${k.id}`, userId: k.userId as string | null, name: k.name, level: e.level }))
			),
			...arsenal.flatMap((a) => a.professions.filter((e) => e.id === p.id).map((e) => ({ key: `a${a.name}`, userId: null, name: a.name, level: e.skill })))
		].sort((a, b) => (b.level ?? 0) - (a.level ?? 0) || a.name.localeCompare(b.name));
		return {
			id: p.id,
			secondary: p.secondary,
			count: holders.length,
			arsenal: holders.filter((h) => !h.userId).length,
			best: holders[0]?.level ?? null,
			top: holders.slice(0, 3)
		};
	});

	const levels = LEVEL_BANDS.map((b) => ({
		label: b.label,
		mains: mains.filter((m) => m.level >= b.min && m.level <= b.max).length,
		arsenal: arsenal.filter((a) => a.level >= b.min && a.level <= b.max).length
	}));
	// Mains knapp unter der Höchststufe, Stufe für Stufe (von oben nach unten), mit Namen.
	const nearMax = Array.from({ length: NEAR_MAX }, (_, i) => MAX_LEVEL - 1 - i).map((level) => ({
		level,
		mains: mains
			.filter((m) => m.level === level)
			.map((m) => ({ id: m.id, userId: m.userId, name: m.name, class: m.class }))
			.sort((a, b) => a.name.localeCompare(b.name))
	}));

	const interests = (['pve', 'pvp'] as const).map((axis) => ({
		axis,
		competitive: mains.filter((m) => m[axis] === 'competitive').length,
		casual: mains.filter((m) => m[axis] === 'casual').length,
		none: mains.filter((m) => !m[axis]).length
	}));

	// Activité : dernière connexion en jeu, tous persos confondus, et présence au dernier import du registre.
	const gameImport = getGameImport();
	const lastImportAt = gameImport ? new Date(gameImport.appliedAt * 1000) : null;
	const thresholds = getActivity();
	const lastInGame = lastInGameByUser();
	const seen = members.map((u) => {
		const at = lastInGame.get(u.discordId) ?? null;
		return { id: u.discordId, displayName: u.displayName, lastInGame: at, status: activityOf(at, thresholds, now.getTime(), currentPause(u, now.getTime())) };
	});
	const activity = {
		thresholds,
		counts: Object.fromEntries(ACTIVITY_STATUSES.map((st) => [st, seen.filter((u) => u.status === st).length])) as Record<ActivityStatus, number>,
		seenInGame: lastImportAt ? mains.filter((m) => gameStatus(m, lastImportAt) === 'seen').length : null,
		// Im Spiel, laut Arsenal: alle Gildenmitglieder, mit oder ohne Eintrag auf der Seite.
		game: (() => {
			const logins = lastLoginsInGame();
			if (!logins.length) return null;
			const days = (t: number | null) => (t ? (now.getTime() - t) / DAY : Infinity);
			return {
				week: logins.filter((t) => days(t) <= 7).length,
				month: logins.filter((t) => days(t) > 7 && days(t) <= 30).length,
				older: logins.filter((t) => days(t) > 30).length
			};
		})(),
		inactive: seen.filter((u) => u.status === 'inactive').sort((a, b) => a.lastInGame!.getTime() - b.lastInGame!.getTime())
	};

	// Fiches à compléter, par joueur, avec ce qui manque.
	const incomplete = members
		.map((u) => {
			const own = chars.filter((k) => k.userId === u.discordId);
			const main = own.find((k) => k.isMain);
			const missing: string[] = [];
			if (!own.length) missing.push('kein Charakter');
			else {
				if (own.some((k) => !k.surname)) missing.push('Nachname');
				if (main && !main.spec) missing.push('Spezialisierung des Mains');
				if (main && !main.professions.length) missing.push('Berufe des Mains');
				if (main && !main.pve && !main.pvp) missing.push('Interessen des Mains');
			}
			return { id: u.discordId, displayName: u.displayName, missing };
		})
		.filter((p) => p.missing.length)
		.sort((a, b) => b.missing.length - a.missing.length || a.displayName.localeCompare(b.displayName));

	return {
		totals: {
			members: members.length,
			withCharacters: new Set(chars.map((k) => k.userId)).size,
			characters: chars.length,
			mains: mains.length,
			maxLevel: mains.filter((m) => m.level === MAX_LEVEL).length,
			arsenal: arsenal.length,
			arsenalMaxLevel: arsenal.filter((a) => a.level === MAX_LEVEL).length
		},
		recruitmentOpen: recruitment.open,
		classes,
		roles,
		professions,
		levels,
		nearMax,
		interests,
		activity,
		incomplete
	};
}
export type OfficerStats = ReturnType<typeof officerStats>;
