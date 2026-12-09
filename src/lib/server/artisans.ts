import { eq, isNull } from 'drizzle-orm';
import { COOLDOWN_CRAFTS, fixClockWrap } from '$lib/game/cooldowns';
import { PROFESSIONS } from '$lib/game/forever';
import { arsenalOnlyMembers } from './arsenal';
import { db, schema } from './db';
import type { ArmoryStatus, KnownRecipes, Recipe } from './db/schema';

// Page Artisans : les persos de la guilde regroupés par métier, avec leur niveau (fiche ou
// jeu) et les recettes exportées par l'addon. Un métier connu seulement par ses recettes
// (fiche pas encore à jour) compte aussi.

export interface Artisan {
	characterId: number;
	name: string;
	surname: string | null;
	class: string;
	role: string;
	isMain: boolean;
	player: string;
	playerId: string;
	/** Vérification dans l'Armurerie (lien vers sa page quand le perso y a été trouvé). */
	armoryStatus: ArmoryStatus | null;
	skill: number | null;
	recipes: Recipe[];
	cooldowns: KnownRecipes['cooldowns'];
	/** Gildenmitglied ohne Eintrag auf der Seite: Beruf und Stufe aus dem Arsenal, ohne Rezepte. */
	armoryOnly?: boolean;
}

export function artisansByProfession() {
	const rows = db()
		.select({ c: schema.characters, player: schema.users.displayName })
		.from(schema.characters)
		.innerJoin(schema.users, eq(schema.users.discordId, schema.characters.userId))
		// Les anciens membres ne craftent plus pour la guilde.
		.where(isNull(schema.users.leftAt))
		.all();
	const byProfession = new Map<string, Artisan[]>();
	for (const { c, player } of rows) {
		const ids = new Set([...c.professions.map((p) => p.id), ...(c.knownRecipes ?? []).map((k) => k.profession)]);
		for (const id of ids) {
			if (!PROFESSIONS.some((p) => p.id === id)) continue;
			const known = c.knownRecipes?.find((k) => k.profession === id);
			const level = c.professions.find((p) => p.id === id)?.level ?? null;
			const list = byProfession.get(id) ?? [];
			list.push({
				characterId: c.id,
				name: c.name,
				surname: c.surname,
				class: c.class,
				role: c.role,
				isMain: c.isMain,
				player,
				playerId: c.userId,
				armoryStatus: c.armoryStatus,
				skill: Math.max(level ?? 0, known?.skill ?? 0) || null,
				recipes: known?.recipes ?? [],
				cooldowns: known?.cooldowns
			});
			byProfession.set(id, list);
		}
	}
	// Gildenmitglieder ohne Eintrag: Berufe und Stufen aus dem Arsenal (Battle.net), ohne Rezepte.
	// Eigene, negative Nummern: Sie sind keine Charaktere der Seite.
	arsenalOnlyMembers().forEach((m, i) => {
		for (const p of m.professions) {
			if (!p.id) continue;
			const list = byProfession.get(p.id) ?? [];
			list.push({
				characterId: -(i + 1),
				name: m.name,
				surname: null,
				class: m.classId ?? '',
				role: m.role ?? '',
				isMain: true,
				player: m.rank ?? '',
				playerId: '',
				armoryStatus: null,
				skill: p.skill,
				recipes: [],
				armoryOnly: true,
				cooldowns: null
			});
			byProfession.set(p.id, list);
		}
	});
	// Métiers dans l'ordre du jeu ; artisans du plus haut niveau au plus bas.
	return PROFESSIONS.filter((p) => byProfession.has(p.id)).map((p) => ({
		id: p.id,
		artisans: byProfession.get(p.id)!.sort((a, b) => (b.skill ?? 0) - (a.skill ?? 0) || b.recipes.length - a.recipes.length || a.name.localeCompare(b.name, 'de'))
	}));
}

/**
 * Fabrications à longue recharge connues dans la guilde, avec l'état de chaque artisan : prêt d'abord,
 * puis le plus tôt prêt, puis ceux dont la recharge n'a pas été relevée. `wait` en secondes ; null :
 * jamais relevé (addon trop ancien).
 */
export function craftCooldowns(professions = artisansByProfession(), now = Date.now()) {
	const seconds = Math.floor(now / 1000);
	return COOLDOWN_CRAFTS.map((craft) => {
		const artisans = (professions.find((p) => p.id === craft.profession)?.artisans ?? []).flatMap((a) => {
			const running = a.cooldowns?.list.find((c) => c.id === craft.id);
			if (!running && !a.recipes.some((r) => r.id === craft.id)) return [];
			const readyAt = running?.readyAt ? fixClockWrap(running.readyAt, a.cooldowns!.at) : 0;
			const wait = a.cooldowns ? Math.max(0, readyAt - seconds) : null;
			return [{ characterId: a.characterId, name: a.name, class: a.class, playerId: a.playerId, player: a.player, wait, at: a.cooldowns?.at ?? null }];
		});
		return { ...craft, artisans: artisans.sort((a, b) => (a.wait ?? 1e9) - (b.wait ?? 1e9) || a.name.localeCompare(b.name, 'de')) };
	}).filter((c) => c.artisans.length);
}
