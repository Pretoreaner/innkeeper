import { CLASSES, PROFESSIONS } from '$lib/game/forever';
import type { Role } from '$lib/roles';
import { nameKey, planImport } from './game-import';
import { getArmoryInfo, getGameRoster } from './settings';

// Gildenmitglieder im Spiel ohne Eintrag auf der Seite (noch nicht registriert oder noch nie mit
// InnkeeperSync synchronisiert), mit den Angaben aus dem Arsenal (Battle.net-Synchronisierung).
// Für das Roster und die Statistiken. Sobald es einen Eintrag gibt, zählen dessen Angaben.

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** Rolle einer Spezialisierung nach ihrem Namen im Arsenal (nur wenn sie eindeutig ist). */
function roleOf(classId: string | null, spec: string | null): Role | null {
	if (!classId || !spec) return null;
	const found = CLASSES.find((c) => c.id === classId)?.specs.find((s) => fold(s.name) === fold(spec));
	return found && found.roles.length === 1 ? (found.roles[0] as Role) : null;
}

/** Beruf aus Battle.net → Beruf der Seite: über die Fertigkeitslinie, sonst über den Namen. */
function professionOf(p: { name: string; skillLine?: number }) {
	return PROFESSIONS.find((x) => (p.skillLine ? x.skillLine === p.skillLine : fold(x.name) === fold(p.name)))?.id ?? null;
}

export function arsenalOnlyMembers() {
	const stored = getGameRoster();
	if (!stored?.roster.length) return [];
	const plan = planImport({
		format: 1,
		exportedAt: stored.exportedAt,
		roster: stored.roster.map((m) => ({ name: m.name, level: m.level, class: m.class, rank: m.rank, rankIndex: m.rankIndex ?? null }))
	});
	const armory = getArmoryInfo()?.members ?? {};
	const rankIndex = new Map(stored.roster.map((m) => [nameKey(m.name), m.rankIndex ?? 99]));
	// Klasse aus dem Verzeichnis (Spielkürzel wie „PRIEST“); withoutSheet enthält nur den Anzeigenamen.
	const classFile = new Map(stored.roster.map((m) => [nameKey(m.name), m.class]));
	return plan.withoutSheet
		.map((m) => {
			const a = armory[nameKey(m.name)];
			const file = classFile.get(nameKey(m.name));
			const classId = file && CLASSES.some((c) => c.id === file.toLowerCase()) ? file.toLowerCase() : null;
			const spec = a?.spec ?? null;
			return {
				...m,
				classId,
				rankIndex: rankIndex.get(nameKey(m.name)) ?? 99,
				race: a?.race ?? null,
				spec,
				role: roleOf(classId, spec),
				itemLevel: a?.itemLevel ?? null,
				lastLogin: a?.lastLogin ?? null,
				professions: (a?.professions ?? []).map((p) => ({ ...p, id: professionOf(p) }))
			};
		})
		.sort((a, b) => a.rankIndex - b.rankIndex || b.level - a.level || a.name.localeCompare(b.name));
}
export type ArsenalMember = ReturnType<typeof arsenalOnlyMembers>[number];

/** Zuletzt online im Spiel, für alle Gildenmitglieder im Arsenal (mit oder ohne Eintrag). */
export function lastLoginsInGame() {
	const members = getArmoryInfo()?.members ?? {};
	return Object.values(members).map((m) => m.lastLogin);
}
