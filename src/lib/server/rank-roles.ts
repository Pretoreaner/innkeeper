import { eq, inArray } from 'drizzle-orm';
import { audit } from './audit';
import { addRole, botReady, BotError, listMembers, removeRole } from './bot';
import { db, schema } from './db';
import type { CharacterUpdate } from './game-import';
import { getGameRanks, getGameRoster, getRankRoles, setRankRolesStatus } from './settings';

// Discord-Rollen nach Gildenrang: Nach jedem Abgleich mit dem Spiel (Programm InnkeeperSync,
// Battle.net, Import von Hand) bekommt jeder Spieler der Seite die Rolle, die seinem Rang im
// Spiel zugeordnet ist. Der Bot fasst nur die zugeordneten Rollen an; alle anderen Rollen eines
// Mitglieds bleiben unberührt. Spieler, deren Charaktere nicht im Verzeichnis stehen, bleiben
// ebenfalls unverändert (Gildenaustritte regelt die Seite „Austritte“).

export interface RankRolesResult {
	changed: { player: string; rank: string; added: string[]; removed: string[] }[];
	errors: string[];
	skipped: number;
}

const rankLabel = (index: number) => getGameRanks()[String(index)] ?? (index === 0 ? 'Gildenmeister' : `Rang ${index}`);

/** Rang je Spieler: der des Mains, wenn er im Verzeichnis steht, sonst der höchste seiner Charaktere. */
function ranksByUser(updates: Pick<CharacterUpdate, 'characterId' | 'rankIndex'>[]) {
	const rankOf = new Map(updates.filter((u) => u.rankIndex != null).map((u) => [u.characterId, u.rankIndex!]));
	const result = new Map<string, { rank: number; player: string; fromMain: boolean }>();
	if (!rankOf.size) return result;
	const chars = db()
		.select({ id: schema.characters.id, userId: schema.characters.userId, isMain: schema.characters.isMain, player: schema.users.displayName })
		.from(schema.characters)
		.innerJoin(schema.users, eq(schema.users.discordId, schema.characters.userId))
		.where(inArray(schema.characters.id, [...rankOf.keys()]))
		.all();
	for (const c of chars) {
		const rank = rankOf.get(c.id)!;
		const current = result.get(c.userId);
		if (!current || (c.isMain && !current.fromMain) || (!current.fromMain && rank < current.rank)) result.set(c.userId, { rank, player: c.player, fromMain: c.isMain });
	}
	return result;
}

/**
 * Gleicht die Discord-Rollen an die Gildenränge an. `null`, wenn nichts zu tun ist
 * (keine Zuordnung, kein Bot, keine Ränge im Export).
 */
export async function syncRankRoles(plan: { updates: Pick<CharacterUpdate, 'characterId' | 'rankIndex'>[] }, by: App.Locals | null = null): Promise<RankRolesResult | null> {
	const mapping = getRankRoles();
	const managed = new Set(Object.values(mapping).filter(Boolean));
	if (!managed.size || !botReady()) return null;
	const users = ranksByUser(plan.updates);
	if (!users.size) return null;

	const result: RankRolesResult = { changed: [], errors: [], skipped: 0 };
	try {
		const members = new Map((await listMembers()).map((m) => [m.user.id, m]));
		for (const [userId, { rank, player }] of users) {
			const member = members.get(userId);
			if (!member) {
				result.skipped++;
				continue;
			}
			const target = mapping[String(rank)] || null;
			const removed = member.roles.filter((r) => managed.has(r) && r !== target);
			const added = target && !member.roles.includes(target) ? [target] : [];
			if (!removed.length && !added.length) continue;
			const reason = `Gildenrang im Spiel: ${rankLabel(rank)} (Innkeeper)`;
			try {
				for (const r of added) await addRole(userId, r, reason);
				for (const r of removed) await removeRole(userId, r, reason);
				result.changed.push({ player, rank: rankLabel(rank), added, removed });
			} catch (e) {
				result.errors.push(`${player}: ${e instanceof Error ? e.message : e}`);
			}
		}
	} catch (e) {
		const message = e instanceof BotError ? e.message : `Discord nicht erreichbar (${e instanceof Error ? e.message : e}).`;
		setRankRolesStatus({ at: Date.now(), ok: false, message });
		throw e;
	}

	const message = [
		result.changed.length ? `${result.changed.length} Spieler angepasst: ${result.changed.map((c) => `${c.player} → ${c.rank}`).join(', ')}.` : 'Alle Rollen passen bereits zum Gildenrang.',
		result.errors.length ? `Fehler: ${result.errors.join(' · ')}` : ''
	]
		.filter(Boolean)
		.join(' ');
	setRankRolesStatus({ at: Date.now(), ok: !result.errors.length, message });
	if (result.changed.length || by) {
		const locals = by ?? ({ user: null, candidate: null, admin: null } as unknown as App.Locals);
		audit(locals, 'roles.rank-sync', { label: 'Discord-Rollen', url: '/admin/roles' }, Object.fromEntries(result.changed.map((c) => [c.player, c.rank])));
	}
	return result;
}

/** Abgleich von Hand (Admin → Discord-Rollen), mit dem zuletzt gespeicherten Gildenverzeichnis. */
export async function syncRankRolesNow(by: App.Locals) {
	// Dynamisch: game-import ruft dieses Modul nach jedem Import auf.
	const { planImport } = await import('./game-import');
	const roster = getGameRoster();
	if (!roster?.roster.some((m) => m.rankIndex != null))
		throw new BotError('Noch kein Gildenverzeichnis mit Rangnummern vorhanden: Synchronisiere zuerst über InnkeeperSync oder Battle.net.');
	const plan = planImport({ format: 1, exportedAt: roster.exportedAt, roster: roster.roster.map((m) => ({ name: m.name, level: m.level, class: m.class, rank: m.rank, rankIndex: m.rankIndex ?? null })) });
	return syncRankRoles(plan, by);
}
