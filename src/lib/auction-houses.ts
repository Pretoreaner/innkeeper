// Vorauswahl der Auktionshäuser nach dem Gildenprofil (Admin → Handwerksaufträge). Forever hat
// keine Realms: Battle.net gruppiert die Auktionshäuser nur nach Regeltyp (PvE, PvP, RP …) und
// Fraktion, mit mehreren Häusern je Fraktion. Welches davon die Gilde nutzt, verrät Battle.net
// nicht; die Liste wird nur auf die passenden eingegrenzt. Erkannt wird an den Namen, die
// Battle.net in der Sprache der Installation liefert (deutsch, französisch, englisch …).
import type { GuildFaction, ServerType } from '$lib/game/forever';

const RULESET_WORDS: Record<ServerType, RegExp> = {
	pvp: /pvp|jcj|player ?vs\.? ?player|spieler gegen spieler|joueur contre joueur/i,
	pve: /pve|jce|normal|standard|player ?vs\.? ?environment|spieler gegen umgebung|joueur contre environnement/i,
	rp: /\brp\b|rollenspiel|role ?play|\bjdr\b|jeu de r[oô]le/i,
	hardcore: /hardcore|extr[eê]me/i
};
const FACTION_WORDS: Record<'alliance' | 'horde', RegExp> = { alliance: /allian/i, horde: /horde/i };

/** Passt der Regeltyp zum Servertyp der Gilde? Ohne Servertyp: alle. */
export const rulesetMatches = (rulesetName: string, serverType: ServerType | null | undefined) =>
	!serverType || RULESET_WORDS[serverType].test(rulesetName);

/** Passt das Haus zur Fraktion der Gilde? Häuser ohne Fraktion im Namen (neutral) passen immer. */
export function houseMatches(houseName: string, faction: GuildFaction | null | undefined) {
	const of = (Object.keys(FACTION_WORDS) as ('alliance' | 'horde')[]).find((f) => FACTION_WORDS[f].test(houseName));
	return !of || !faction || faction === 'both' || of === faction;
}

/** Auktionshäuser, die zum Gildenprofil passen; leer, wenn die Namen nichts erkennen lassen. */
export function housesForGuild<H extends { rulesetName: string; name: string }>(houses: H[], guild: { serverType?: ServerType | null; faction?: GuildFaction | null } | null) {
	return houses.filter((h) => rulesetMatches(h.rulesetName, guild?.serverType) && houseMatches(h.name, guild?.faction));
}
