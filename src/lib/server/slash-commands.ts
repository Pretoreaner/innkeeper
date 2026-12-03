import { env } from '$env/dynamic/private';
import { LOCALE } from '$lib/lang';
import { WOWHEAD_FOREVER } from '$lib/wowhead';
import { botReady, editInteractionResponse, interactionCallback, putGuildCommands, type Embed } from './bot';
import { priceAnswer, priceSuggestions } from './price-check';
import { currentStatus, statusEmbed } from './realm-status';
import { getDiscord, getPriceChannel, getSlashCommands, setSlashCommands } from './settings';

// Slash-Befehle des Bots, nach dem Vorbild des Wowhead-Bots, aber für WoW: Forever und in der
// Sprache der Installation: /wowhead (Suche in der Wowhead-Datenbank mit Tooltip), /preis
// (Auktionshaus) und /hilfe. Die Befehle kommen über die Gateway-Verbindung (gateway.ts) an;
// dafür ist kein privilegierter Intent nötig.

const DEFER = 5; // Antwort folgt („Bot denkt nach …“)
const RESPOND = 4;
const AUTOCOMPLETE_RESULT = 8;
const EPHEMERAL = 64;
const COMMAND = 2;
const AUTOCOMPLETE = 4;
const STRING = 3;

export const COMMANDS = [
	{
		name: 'wowhead',
		description: 'Sucht in der Wowhead-Datenbank (WoW: Forever): Gegenstände, Zauber, Quests, NPCs …',
		options: [{ type: STRING, name: 'suche', description: 'Name oder Teil des Namens', required: true, autocomplete: true, max_length: 100 }]
	},
	{
		// Kurzform von /wowhead, wie /search beim Wowhead-Bot.
		name: 'suche',
		description: 'Kurzform von /wowhead: sucht in der Wowhead-Datenbank (WoW: Forever)',
		options: [{ type: STRING, name: 'begriff', description: 'Name oder Teil des Namens', required: true, autocomplete: true, max_length: 100 }]
	},
	{
		name: 'preis',
		description: 'Preise im Auktionshaus der Gilde: aktuell und die letzten 7 Tage',
		options: [{ type: STRING, name: 'gegenstand', description: 'Name des Gegenstands', required: true, autocomplete: true, max_length: 100 }]
	},
	{ name: 'status', description: 'Serverstatus von WoW: Forever laut Battle.net' },
	{ name: 'hilfe', description: 'Was der Bot kann' }
];

/** Registriert die Befehle, wenn sie sich geändert haben (oder der Server bzw. die Anwendung). */
export async function registerCommands() {
	const discord = getDiscord();
	if (!discord?.botToken || !discord.clientId) return false;
	const fingerprint = JSON.stringify({ app: discord.clientId, guild: discord.guildId, commands: COMMANDS });
	const known = getSlashCommands();
	if (known?.fingerprint === fingerprint && known.ok) return false;
	try {
		await putGuildCommands(discord.clientId, COMMANDS);
		setSlashCommands({ fingerprint, ok: true, message: null, at: Date.now() });
		return true;
	} catch (e) {
		const message = `${e instanceof Error ? e.message : e} Den Bot mit dem Einladungslink unter Admin → Discord-Verbindung neu einladen (Recht „Befehle erstellen“).`;
		setSlashCommands({ fingerprint, ok: false, message, at: Date.now() });
		throw e;
	}
}

// ── Wowhead ──────────────────────────────────────────────────────────────────

// Arten der Wowhead-Suche → Pfad der Seite und des Tooltips.
const TYPES: Record<number, string> = { 1: 'npc', 2: 'object', 3: 'item', 5: 'quest', 6: 'spell', 10: 'achievement' };
const QUALITY_COLORS = [0x9d9d9d, 0xffffff, 0x1eff00, 0x0070dd, 0xa335ee, 0xff8000, 0xe6cc80, 0x00ccff];

export interface WowheadResult {
	type: number;
	id: number;
	name: string;
	typeName?: string;
	icon?: string;
	quality?: number;
	pinDescription?: string;
}

const HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible; Innkeeper-Gildenportal)', Accept: 'application/json' };

export async function searchWowhead(query: string, fetchFn: typeof fetch = fetch): Promise<WowheadResult[]> {
	const res = await fetchFn(`${WOWHEAD_FOREVER}/search/suggestions-template?q=${encodeURIComponent(query)}`, { headers: HEADERS, signal: AbortSignal.timeout(8_000) });
	if (!res.ok) throw new Error(`Wowhead antwortete ${res.status}.`);
	const body = (await res.json()) as { results?: WowheadResult[] };
	return (body.results ?? []).filter((r) => TYPES[r.type] && r.name);
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** Tooltip-HTML von Wowhead → Text für Discord (Zeilen, ohne Tags). */
export function tooltipText(html: string) {
	return html
		.replace(/<br\s*\/?>/gi, '\n')
		.replace(/<\/(tr|div|p|table)>/gi, '\n')
		.replace(/<\/t[dh]>/gi, '   ')
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(/<[^>]+>/g, '')
		.replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
		.replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
		.split('\n')
		.map((l) => l.replace(/[ \t]+/g, ' ').trim())
		.filter(Boolean)
		.join('\n');
}

export async function wowheadEmbed(result: WowheadResult, fetchFn: typeof fetch = fetch): Promise<Embed> {
	const path = TYPES[result.type];
	const url = `${WOWHEAD_FOREVER}/${path}=${result.id}`;
	let text = result.pinDescription ?? '';
	let quality = result.quality;
	let icon = result.icon;
	try {
		const res = await fetchFn(`https://nether.wowhead.com/tooltip/${path}/${result.id}?dataEnv=16&locale=${LOCALE.wowheadLocale}`, { headers: HEADERS, signal: AbortSignal.timeout(8_000) });
		if (res.ok) {
			const tip = (await res.json()) as { tooltip?: string; quality?: number; icon?: string };
			if (tip.tooltip) text = tooltipText(tip.tooltip);
			quality = tip.quality ?? quality;
			icon = tip.icon ?? icon;
		}
	} catch {
		// Ohne Tooltip: die Kurzbeschreibung aus der Suche.
	}
	// Die erste Zeile des Tooltips ist der Name, schon im Titel.
	const lines = text.split('\n');
	if (lines[0] === result.name) lines.shift();
	const description = lines.join('\n').slice(0, 1800);
	return {
		title: result.name,
		url,
		color: QUALITY_COLORS[quality ?? 1] ?? 0xffd100,
		...(description ? { description } : {}),
		...(icon ? { thumbnail: { url: `https://wow.zamimg.com/images/wow/icons/large/${icon}.jpg` } } : {}),
		footer: { text: `Wowhead · ${result.typeName ?? path}` }
	};
}

// ── Interaktionen ─────────────────────────────────────────────────────────────

export interface Interaction {
	id: string;
	token: string;
	type: number;
	application_id: string;
	guild_id?: string;
	data?: { name: string; options?: { name: string; value: string; focused?: boolean }[] };
}

const option = (i: Interaction, name: string) => String(i.data?.options?.find((o) => o.name === name)?.value ?? '').trim();
const clip = (s: string) => (s.length > 100 ? `${s.slice(0, 99)}…` : s);

function helpEmbed(): Embed {
	const site = env.ORIGIN ?? '';
	const channel = getPriceChannel();
	return {
		title: 'Was der Bot kann',
		color: 0xffd100,
		fields: [
			{ name: '/wowhead suche · /suche begriff', value: 'Sucht in der Wowhead-Datenbank für WoW: Forever (Gegenstände, Zauber, Quests, NPCs, Erfolge) und zeigt den Tooltip mit Link.' },
			{ name: '/status', value: 'Zeigt, welche Server von WoW: Forever laut Battle.net gerade laufen.' },
			{ name: '/preis gegenstand', value: 'Preise im Auktionshaus der Gilde: Tiefst-, Markt-, Durchschnitts- und Höchstpreis, dazu die letzten 7 Tage.' },
			...(channel ? [{ name: 'Preiskanal', value: `In <#${channel}> genügt der Name eines Gegenstands.` }] : []),
			...(site ? [{ name: 'Gildenportal', value: site }] : [])
		]
	};
}

/** Interaktion aus dem Gateway beantworten. */
export async function handleInteraction(i: Interaction, fetchFn: typeof fetch = fetch) {
	if (!botReady() || !i.data || (i.guild_id && i.guild_id !== getDiscord()?.guildId)) return null;
	const name = i.data.name;

	if (i.type === AUTOCOMPLETE) {
		const focused = i.data.options?.find((o) => o.focused);
		const q = String(focused?.value ?? '').trim();
		let choices: string[] = [];
		if (name === 'preis') choices = priceSuggestions(q);
		else if ((name === 'wowhead' || name === 'suche') && q.length >= 2) choices = (await searchWowhead(q, fetchFn).catch(() => [])).map((r) => r.name);
		const unique = [...new Set(choices)].slice(0, 25).map((c) => ({ name: clip(c), value: clip(c) }));
		await interactionCallback(i.id, i.token, { type: AUTOCOMPLETE_RESULT, data: { choices: unique } });
		return 'autocomplete';
	}
	if (i.type !== COMMAND) return null;

	if (name === 'hilfe') {
		await interactionCallback(i.id, i.token, { type: RESPOND, data: { embeds: [helpEmbed()], flags: EPHEMERAL } });
		return 'hilfe';
	}
	if (name === 'status') {
		await interactionCallback(i.id, i.token, { type: DEFER });
		try {
			const status = await currentStatus(fetchFn);
			await editInteractionResponse(i.application_id, i.token, status ? { embeds: [statusEmbed(status)] } : { content: 'Battle.net ist nicht verbunden (Admin → Spielimport).' });
		} catch (e) {
			await editInteractionResponse(i.application_id, i.token, { content: `Battle.net antwortet gerade nicht (${e instanceof Error ? e.message : e}).` });
		}
		return 'status';
	}
	if (name === 'preis') {
		const answer = priceAnswer(option(i, 'gegenstand'));
		await interactionCallback(i.id, i.token, { type: RESPOND, data: { ...answer.message, allowed_mentions: { parse: [] }, ...(answer.kind !== 'found' && { flags: EPHEMERAL }) } });
		return 'preis';
	}
	if (name === 'wowhead' || name === 'suche') {
		const query = option(i, name === 'suche' ? 'begriff' : 'suche');
		await interactionCallback(i.id, i.token, { type: DEFER });
		try {
			const results = await searchWowhead(query, fetchFn);
			const exact = results.find((r) => r.name.toLowerCase() === query.toLowerCase());
			const best = exact ?? results[0];
			if (!best) {
				await editInteractionResponse(i.application_id, i.token, { content: `Nichts gefunden für „${query.replace(/@/g, '@​')}“.` });
				return 'wowhead';
			}
			const embed = await wowheadEmbed(best, fetchFn);
			const others = results.filter((r) => r !== best).slice(0, 4);
			if (others.length)
				embed.fields = [{ name: 'Weitere Treffer', value: others.map((r) => `[${r.name}](${WOWHEAD_FOREVER}/${TYPES[r.type]}=${r.id}) · ${r.typeName ?? ''}`).join('\n') }];
			await editInteractionResponse(i.application_id, i.token, { embeds: [embed] });
		} catch (e) {
			await editInteractionResponse(i.application_id, i.token, { content: `Wowhead ist gerade nicht erreichbar (${e instanceof Error ? e.message : e}).` });
		}
		return 'wowhead';
	}
	return null;
}
