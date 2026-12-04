import { eq, inArray } from 'drizzle-orm';
import { audit } from './audit';
import { addRole, botReady, BotError, listMembers, removeRole } from './bot';
import { db, schema } from './db';
import type { CharacterUpdate } from './game-import';
import { sitePermission } from './permissions';
import { getDiscord, getDiscordRanks, getGameRanks, getGameRoster, getGuestRole, getJoinRole, getRankOverrides, getRankRoles, setDiscordRanks, setRankOverrides, setRankRolesStatus } from './settings';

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

/** Konten (Discord-IDs) mit mindestens einem Charakter im Gildenverzeichnis. */
function guildUserIds(updates: Pick<CharacterUpdate, 'characterId'>[]) {
	if (!updates.length) return new Set<string>();
	return new Set(
		db()
			.select({ userId: schema.characters.userId })
			.from(schema.characters)
			.where(inArray(schema.characters.id, updates.map((u) => u.characterId)))
			.all()
			.map((c) => c.userId)
	);
}

/** Verknüpfte Konten auf dem Discord-Server, ohne Offiziere und Admins der Seite. */
function guestCandidates() {
	return db()
		.select()
		.from(schema.users)
		.all()
		.filter((u) => u.inGuild && sitePermission({ ...u, leftAt: null }) !== 'officer')
		.map((u) => ({ id: u.discordId, name: u.displayName }));
}

/** Discord-IDs aller Konten der Seite. */
function linkedUserIds() {
	return new Set(
		db()
			.select({ id: schema.users.discordId })
			.from(schema.users)
			.all()
			.map((u) => u.id)
	);
}

/** Discord-Mitglieder ohne Konto auf der Seite (Auswahl „Rang dauerhaft“), ohne Bots. */
export async function unlinkedMembers() {
	const linked = linkedUserIds();
	return (await listMembers())
		.filter((m) => !m.user.bot && !linked.has(m.user.id))
		.map((m) => ({ id: m.user.id, name: m.nick ?? m.user.global_name ?? m.user.username }))
		.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Dauerhafter Rang für ein Discord-Mitglied ohne Konto (oder mit `null` aufheben): Der Bot vergibt
 * die Rolle des Rangs sofort und entfernt die anderen Rang-Rollen; beim Aufheben entfernt er sie alle.
 */
export async function setDiscordRank(userId: string, rank: number | null, by: App.Locals) {
	if (linkedUserIds().has(userId)) throw new BotError('Dieses Mitglied hat ein Konto auf der Seite: Dort zählt der Rang im Spiel (oder „Rang von Hand“).');
	const mapping = getRankRoles();
	const managed = new Set(Object.values(mapping).filter(Boolean));
	if (!managed.size) throw new BotError('Ordne zuerst mindestens einem Rang eine Discord-Rolle zu.');
	const member = (await listMembers()).find((m) => m.user.id === userId);
	if (!member && rank === null) {
		// Nicht mehr auf dem Server: nur den Eintrag entfernen.
		const map = { ...getDiscordRanks() };
		const name = map[userId]?.name ?? userId;
		delete map[userId];
		setDiscordRanks(map);
		return { name, rank: null };
	}
	if (!member) throw new BotError('Dieses Mitglied ist nicht (mehr) auf dem Discord-Server.');
	const name = member.nick ?? member.user.global_name ?? member.user.username;
	const target = rank === null ? null : mapping[String(rank)] || null;
	const reason = rank === null ? 'Dauerhafter Rang aufgehoben (Innkeeper)' : `Rang von Hand: ${rankLabel(rank)} (Innkeeper)`;
	for (const r of member.roles.filter((r) => managed.has(r) && r !== target)) await removeRole(userId, r, reason);
	if (target && !member.roles.includes(target)) await addRole(userId, target, reason);
	const map = { ...getDiscordRanks() };
	if (rank === null) delete map[userId];
	else map[userId] = { rank, name, at: Date.now(), by: by.user?.displayName ?? by.admin?.username ?? 'Admin' };
	setDiscordRanks(map);
	audit(by, 'roles.rank-override', { label: 'Rang dauerhaft', url: '/admin/roles' }, { [name]: rank === null ? 'aufgehoben' : rankLabel(rank) });
	return { name, rank: rank === null ? null : rankLabel(rank) };
}

/** Ein von Hand gesetzter Rang gilt höchstens so lange; danach zählt wieder nur das Spiel. */
export const OVERRIDE_DAYS = 14;

/**
 * Ränge von Hand anwenden. Ein Eintrag gilt, solange das Spiel für den Charakter noch den Rang
 * von damals meldet. Meldet es den gesetzten Rang (das Spiel hat aufgeholt) oder einen dritten
 * (jemand hat erneut befördert), oder ist er älter als 14 Tage, fällt er weg.
 */
export function applyRankOverrides<T extends Pick<CharacterUpdate, 'characterId' | 'rankIndex'>>(updates: T[], now = Date.now()): T[] {
	const overrides = getRankOverrides();
	if (!Object.keys(overrides).length) return updates;
	const kept = { ...overrides };
	let pruned = false;
	const drop = (id: string) => {
		delete kept[id];
		pruned = true;
	};
	for (const [id, o] of Object.entries(overrides)) if (now - o.at > OVERRIDE_DAYS * 86_400_000) drop(id);
	const result = updates.map((u) => {
		const o = kept[String(u.characterId)];
		if (!o || u.rankIndex == null) return u;
		if (u.rankIndex !== o.from) {
			drop(String(u.characterId));
			return u;
		}
		return { ...u, rankIndex: o.rank };
	});
	if (pruned) setRankOverrides(kept);
	return result;
}

/** Charaktere des zuletzt gespeicherten Verzeichnisses, die zu einem Konto gehören (Auswahl „Rang von Hand“). */
export async function rankOverrideChoices() {
	const { planImport } = await import('./game-import');
	const roster = getGameRoster();
	if (!roster?.roster.length) return [];
	const plan = planImport({ format: 1, exportedAt: roster.exportedAt, roster: roster.roster.map((m) => ({ name: m.name, level: m.level, class: m.class, rank: m.rank, rankIndex: m.rankIndex ?? null })) });
	const overrides = getRankOverrides();
	return plan.updates
		.filter((u) => u.rankIndex != null)
		.map((u) => ({ characterId: u.characterId, name: u.name, player: u.player, gameRank: u.rankIndex!, gameRankName: rankLabel(u.rankIndex!), override: overrides[String(u.characterId)] ?? null }))
		.sort((a, b) => a.player.localeCompare(b.player) || a.name.localeCompare(b.name));
}

/** Rang von Hand setzen (oder mit `null` aufheben) und die Rollen sofort abgleichen. */
export async function setRankOverride(characterId: number, rank: number | null, by: App.Locals) {
	const choice = (await rankOverrideChoices()).find((c) => c.characterId === characterId);
	if (!choice) throw new BotError('Dieser Charakter steht nicht im Gildenverzeichnis.');
	const map = { ...getRankOverrides() };
	if (rank === null || rank === choice.gameRank) delete map[String(characterId)];
	else map[String(characterId)] = { rank, from: choice.gameRank, at: Date.now(), by: by.user?.displayName ?? by.admin?.username ?? 'Admin' };
	setRankOverrides(map);
	audit(by, 'roles.rank-override', { label: 'Rang von Hand', url: '/admin/roles' }, { [`${choice.name} (${choice.player})`]: rank === null || rank === choice.gameRank ? `laut Spiel: ${choice.gameRankName}` : `${choice.gameRankName} → ${rankLabel(rank)}` });
	return { choice, result: await syncRankRolesNow(by) };
}

/**
 * Gleicht die Discord-Rollen an die Gildenränge an. `null`, wenn nichts zu tun ist
 * (keine Zuordnung, kein Bot, keine Ränge im Export).
 */
export async function syncRankRoles(plan: { updates: Pick<CharacterUpdate, 'characterId' | 'rankIndex'>[] }, by: App.Locals | null = null): Promise<RankRolesResult | null> {
	const mapping = getRankRoles();
	const managed = new Set(Object.values(mapping).filter(Boolean));
	const guest = getGuestRole();
	if ((!managed.size && !guest) || !botReady()) return null;
	const users: Map<string, { rank: number; player: string }> = managed.size ? ranksByUser(applyRankOverrides(plan.updates)) : new Map();
	// Dauerhafte Ränge für Discord-Mitglieder ohne Konto; ein Konto mit Charakter im Spiel geht vor.
	if (managed.size) for (const [id, d] of Object.entries(getDiscordRanks())) if (!users.has(id) && !linkedUserIds().has(id)) users.set(id, { rank: d.rank, player: d.name });
	// Konten mit mindestens einem Charakter in der Gilde. Leer (kein Charakter erkannt): Das Verzeichnis
	// taugt nicht als Grundlage, die Gastrolle bleibt dann unangetastet.
	const inGuild = guildUserIds(plan.updates);
	const guests = guest && inGuild.size ? guestCandidates() : [];
	if (!users.size && !guests.length) return null;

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
		// Gastrolle: hat sie, wer keinen Charakter in der Gilde hat; wer (wieder) in der Gilde ist, verliert sie.
		for (const u of guests) {
			const member = members.get(u.id);
			if (!member || !guest) continue;
			const should = !inGuild.has(u.id);
			const has = member.roles.includes(guest);
			if (should === has) continue;
			try {
				if (should) await addRole(u.id, guest, 'Kein Charakter in der Gilde im Spiel (Innkeeper)');
				else await removeRole(u.id, guest, 'Charakter in der Gilde im Spiel (Innkeeper)');
				result.changed.push({ player: u.name, rank: should ? 'Gastrolle' : 'ohne Gastrolle', added: should ? [guest] : [], removed: should ? [] : [guest] });
			} catch (e) {
				result.errors.push(`${u.name}: ${e instanceof Error ? e.message : e}`);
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
	if (!roster?.roster.length) throw new BotError('Noch kein Gildenverzeichnis vorhanden: Synchronisiere zuerst über InnkeeperSync oder Battle.net.');
	const plan = planImport({ format: 1, exportedAt: roster.exportedAt, roster: roster.roster.map((m) => ({ name: m.name, level: m.level, class: m.class, rank: m.rank, rankIndex: m.rankIndex ?? null })) });
	return syncRankRoles(plan, by);
}

export interface MemberJoin {
	guild_id: string;
	user?: { id: string; bot?: boolean };
	roles?: string[];
}

/** Neues Mitglied auf dem Discord-Server (Gateway): bekommt die Beitrittsrolle, Bots nicht. */
export async function handleMemberJoin(event: MemberJoin) {
	const role = getJoinRole();
	if (!role || !event.user || event.user.bot || event.guild_id !== getDiscord()?.guildId) return false;
	if (event.roles?.includes(role)) return false;
	await addRole(event.user.id, role, 'Beitritt zum Discord-Server (Innkeeper)');
	return true;
}

/** Höchstens so viele Rollen je Klick (Discord begrenzt die Aufrufe; der Rest beim nächsten Klick). */
const BACKFILL_MAX = 200;
const BACKFILL_PAUSE_MS = 250;

/**
 * Beitrittsrolle nachträglich vergeben: an alle Mitglieder des Servers ohne irgendeine Rolle
 * (`unroled`) oder an alle, die sie noch nicht haben (`all`). Bots nie.
 */
export async function backfillJoinRole(mode: 'unroled' | 'all', pauseMs = BACKFILL_PAUSE_MS) {
	const role = getJoinRole();
	if (!role) throw new BotError('Zuerst eine Rolle bei „Beim Beitritt zum Discord“ wählen und speichern.');
	if (!botReady()) throw new BotError('Der Bot ist nicht eingerichtet (Admin → Discord-Verbindung).');
	const targets = (await listMembers()).filter((m) => !m.user.bot && !m.roles.includes(role) && (mode === 'all' || m.roles.length === 0));
	const errors: string[] = [];
	let added = 0;
	for (const m of targets.slice(0, BACKFILL_MAX)) {
		try {
			await addRole(m.user.id, role, 'Beitrittsrolle nachträglich (Innkeeper)');
			added++;
		} catch (e) {
			errors.push(`${m.nick ?? m.user.global_name ?? m.user.username}: ${e instanceof Error ? e.message : e}`);
			// Bot-Rolle zu niedrig oder Rechte fehlen: Bei jedem weiteren Mitglied wäre es dasselbe.
			if (errors.length >= 3 && !added) break;
		}
		if (pauseMs) await new Promise((r) => setTimeout(r, pauseMs));
	}
	return { added, errors, remaining: Math.max(0, targets.length - BACKFILL_MAX) };
}
