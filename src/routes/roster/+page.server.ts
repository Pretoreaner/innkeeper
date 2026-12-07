import { error, fail } from '@sveltejs/kit';
import { and, asc, desc, eq, gte, inArray, isNull, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { audit } from '$lib/server/audit';
import { characterTarget, getCharacter } from '$lib/server/characters';
import { db, schema } from '$lib/server/db';
import { requireOfficer, requireViewer } from '$lib/server/guards';
import {
	addManyToRoster,
	addToRoster,
	getRoster,
	isOfficer,
	listRosters,
	removeFromRoster,
	removeManyFromRoster,
	rosterCharacterIds
} from '$lib/server/rosters';
import { ROLES, type Role } from '$lib/roles';
import { FACTIONS, MAX_LEVEL, PROFESSIONS, RACES, type Faction } from '$lib/game/forever';
import { INTEREST_LEVELS, type InterestLevel } from '$lib/interests';
import { arsenalOnlyMembers, rosterNotes, twinkOfNote } from '$lib/server/arsenal';
import type { Actions, PageServerLoad } from './$types';

const { characters, users } = schema;
const main = alias(characters, 'main');

export const load: PageServerLoad = ({ locals, url }) => {
	requireViewer(locals);
	const officer = isOfficer(locals);

	const filters = {
		// Roster affiché : vide = toute la guilde.
		equipe: url.searchParams.get('equipe') ?? '',
		classe: url.searchParams.get('classe') ?? '',
		role: url.searchParams.get('role') ?? '',
		// « Toute la guilde » montre les mains par défaut ; un roster composé montre tout
		// (les officiers peuvent y avoir mis des rerolls).
		type: url.searchParams.get('type') ?? (url.searchParams.get('equipe') ? 'tous' : 'main'),
		faction: url.searchParams.get('faction') ?? '',
		// Le filtre de rôle inclut aussi les spés secondaires.
		secondaire: url.searchParams.get('secondaire') === '1',
		pve: url.searchParams.get('pve') ?? '',
		pvp: url.searchParams.get('pvp') ?? '',
		metier: url.searchParams.get('metier') ?? '',
		niveau: url.searchParams.get('niveau') ?? '',
		// Niveau minimum du perso (1 à 60).
		niv: url.searchParams.get('niv') ?? '',
		// Roster proposé pour l'ajout groupé (lien « Ajouter plusieurs persos » d'un roster).
		vers: url.searchParams.get('vers') ?? ''
	};

	const rosters = listRosters(officer);
	const roster = filters.equipe ? getRoster(Number(filters.equipe), officer) : undefined;
	if (filters.equipe && !roster) error(404, 'Roster nicht gefunden');
	const memberIds = roster ? rosterCharacterIds(roster.id) : [];

	// Les anciens membres n'apparaissent plus (Admin → Anciens membres).
	const where: SQL[] = [isNull(users.leftAt)];
	if (roster) where.push(inArray(characters.id, memberIds));
	// Classe et rôle sont filtrés après la requête : chaque compteur ignore son propre filtre,
	// pour qu'on voie combien de persos donnerait un autre choix.
	const role = ROLES.includes(filters.role as Role) ? (filters.role as Role) : null;
	const classMatch = (r: { class: string }) => !filters.classe || r.class === filters.classe;
	const roleMatch = (r: { role: Role; role2: Role | null }) => !role || r.role === role || (filters.secondaire && r.role2 === role);
	if (FACTIONS.includes(filters.faction as Faction))
		where.push(inArray(characters.race, RACES.filter((r) => r.faction === filters.faction).map((r) => r.id)));
	if (filters.type === 'main') where.push(eq(characters.isMain, true));
	if (filters.type === 'reroll') where.push(eq(characters.isMain, false));
	if (INTEREST_LEVELS.includes(filters.pve as InterestLevel)) where.push(eq(characters.pve, filters.pve as InterestLevel));
	if (INTEREST_LEVELS.includes(filters.pvp as InterestLevel)) where.push(eq(characters.pvp, filters.pvp as InterestLevel));
	const minLevel = Math.min(Number(filters.niv) || 0, MAX_LEVEL);
	if (minLevel > 1) where.push(gte(characters.level, minLevel));

	const columns = {
		id: characters.id,
		name: characters.name,
		surname: characters.surname,
		race: characters.race,
		class: characters.class,
		spec: characters.spec,
		role: characters.role,
		spec2: characters.spec2,
		role2: characters.role2,
		isMain: characters.isMain,
		level: characters.level,
		professions: characters.professions,
		recipes: characters.recipes,
		pve: characters.pve,
		pvp: characters.pvp,
		player: users.displayName,
		playerId: users.discordId,
		mainName: main.name,
		gameSyncedAt: characters.gameSyncedAt,
		armoryStatus: characters.armoryStatus,
		declaredNew: characters.declaredNew,
		createdAt: characters.createdAt
	};
	let rows = db()
		.select(columns)
		.from(characters)
		.innerJoin(users, eq(users.discordId, characters.userId))
		.leftJoin(main, and(eq(main.userId, characters.userId), eq(main.isMain, true)))
		.where(and(...where))
		.orderBy(asc(characters.class), desc(characters.isMain), asc(characters.name))
		.all();

	// Métier (et niveau minimum) : filtré ici, les métiers étant stockés en JSON.
	if (PROFESSIONS.some((p) => p.id === filters.metier)) {
		const min = Number(filters.niveau) || 0;
		rows = rows.filter((r) => r.professions.some((p) => p.id === filters.metier && (p.level ?? 0) >= min));
	}

	const byClass: Record<string, number> = {};
	const zero = () => Object.fromEntries(ROLES.map((r) => [r, 0])) as Record<Role, number>;
	const byRole = zero();
	// Persos capables de tenir le rôle en spé secondaire (en plus de leur rôle principal).
	const byRole2 = zero();
	for (const row of rows) {
		if (roleMatch(row)) byClass[row.class] = (byClass[row.class] ?? 0) + 1;
		if (!classMatch(row)) continue;
		byRole[row.role]++;
		if (row.role2 && row.role2 !== row.role) byRole2[row.role2]++;
	}
	rows = rows.filter((r) => classMatch(r) && roleMatch(r));

	// Dans un roster, les officiers ajoutent des persos choisis parmi toute la guilde.
	const candidates =
		roster && officer
			? db()
					.select({ id: characters.id, name: characters.name, class: characters.class, isMain: characters.isMain, player: users.displayName })
					.from(characters)
					.innerJoin(users, eq(users.discordId, characters.userId))
					.where(isNull(users.leftAt))
					.orderBy(asc(users.displayName), desc(characters.isMain), asc(characters.name))
					.all()
					.filter((c) => !memberIds.includes(c.id))
			: [];

	// Notizen und Zone aus dem Gildenfenster (Addon ab 1.5.0); Offiziersnotizen nur für Offiziere.
	const notes = rosterNotes(officer);
	const withNotes = rows.map((r) => ({ ...r, game: notes?.byCharacter(r.id) ?? null }));
	// Ohne Eintrag: „Twink von …“ aus der öffentlichen Notiz, mit dem Spieler, falls der Main hier steht.
	const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
	const owners = new Map(
		db()
			.select({ name: characters.name, player: users.displayName, playerId: users.discordId })
			.from(characters)
			.innerJoin(users, eq(users.discordId, characters.userId))
			.where(isNull(users.leftAt))
			.all()
			.map((c) => [fold(c.name), { player: c.player, playerId: c.playerId }])
	);
	const pending = (showPending(filters, roster) ? arsenalOnlyMembers().filter((m) => !filters.classe || m.classId === filters.classe) : []).map((m) => {
		const game = notes?.byName(m.name) ?? null;
		const main = twinkOfNote(game?.note);
		return { ...m, game, twinkOf: main ? { name: main, ...owners.get(fold(main)) } : null };
	});
	return { filters, rosters, roster, officer, rows: withNotes, byClass, byRole, byRole2, candidates, pending, notesAt: notes?.at ?? null };
};

/**
 * Mitglieder nur aus dem Arsenal: in der ganzen Gilde, ohne Filter, die sie nicht beantworten
 * können (Rolle, Fraktion, Interessen, Beruf mit Stufe, nur Twinks). Der Klassenfilter gilt.
 */
function showPending(f: { role: string; faction: string; pve: string; pvp: string; metier: string; type: string }, roster: unknown) {
	return !roster && !f.role && !f.faction && !f.pve && !f.pvp && !f.metier && f.type !== 'reroll';
}

async function rosterAction(locals: App.Locals, request: Request) {
	requireOfficer(locals);
	const form = await request.formData();
	const roster = getRoster(Number(form.get('rosterId')), true);
	const characterId = Number(form.get('characterId'));
	const character = characterId ? getCharacter(characterId) : undefined;
	if (!roster || !character) return null;
	return { rosterId: roster.id, characterId, rosterName: roster.name, target: characterTarget(character) };
}

export const actions: Actions = {
	add: async ({ locals, request }) => {
		const target = await rosterAction(locals, request);
		if (!target) return fail(400, { error: 'Wähle einen Charakter.' });
		addToRoster(target.rosterId, target.characterId);
		audit(locals, 'roster.add', target.target, { roster: target.rosterName });
	},
	remove: async ({ locals, request }) => {
		const target = await rosterAction(locals, request);
		if (!target) return fail(400);
		removeFromRoster(target.rosterId, target.characterId);
		audit(locals, 'roster.remove', target.target, { roster: target.rosterName });
	},
	// Ajout groupé : les persos affichés par les filtres de « Toute la guilde ».
	addMany: async ({ locals, request }) => {
		const { roster, ids } = await bulkAction(locals, request);
		if (!roster) return fail(400, { bulkError: 'Wähle einen Roster.' });
		const added = addManyToRoster(roster.id, ids);
		if (added.length) audit(locals, 'roster.add-many', { label: roster.name, url: `/roster?equipe=${roster.id}` }, { persos: names(added) });
		return { bulk: { kind: 'add' as const, count: added.length, skipped: ids.length - added.length, rosterId: roster.id, rosterName: roster.name } };
	},
	// Retrait groupé : les persos affichés par les filtres d'un roster.
	removeMany: async ({ locals, request }) => {
		const { roster, ids } = await bulkAction(locals, request);
		if (!roster) return fail(400, { bulkError: 'Roster nicht gefunden.' });
		const removed = removeManyFromRoster(roster.id, ids);
		if (removed.length) audit(locals, 'roster.remove-many', { label: roster.name, url: `/roster?equipe=${roster.id}` }, { persos: names(removed) });
		return { bulk: { kind: 'remove' as const, count: removed.length, skipped: 0, rosterId: roster.id, rosterName: roster.name } };
	}
};

async function bulkAction(locals: App.Locals, request: Request) {
	requireOfficer(locals);
	const form = await request.formData();
	const roster = getRoster(Number(form.get('rosterId')), true);
	const ids = [...new Set(form.getAll('characterId').map(Number).filter((n) => Number.isInteger(n) && n > 0))];
	return { roster, ids };
}

// Noms pour le journal : les 20 premiers, puis le nombre restant.
const names = (list: { name: string }[]) => list.slice(0, 20).map((c) => c.name).join(', ') + (list.length > 20 ? ` und ${list.length - 20} weitere` : '');
