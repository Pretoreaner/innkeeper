import { z } from 'zod';
import { formatMoney } from '$lib/money';
import { WOWHEAD_FOREVER } from '$lib/wowhead';
import { LOCALE } from '$lib/lang';
import { CHEAPEST_UNITS } from './auction';
import { auctionatorItemIds, auctionatorPrice, type AuctionatorPrice } from './auctionator';
import { getDynamic } from './battlenet';
import { postMessage, type Embed } from './bot';
import { getAuctionStats, getItemNames, getPriceChannel, getVendorPrices, setAuctionStats, setItemNames, type AuctionStats } from './settings';

// Preisabfrage im Discord: Wer in den Preiskanal (Admin → Handwerksaufträge) den Namen eines
// Gegenstands schreibt, bekommt vom Bot die Preise im Auktionshaus: aktuell (Tiefstpreis,
// Marktpreis, Durchschnitt, Höchstpreis) und über die letzten 7 Tage. Grundlage sind die
// stündlich von Battle.net gelesenen Angebote (auction.ts), nur stapelbare Waren (Materialien,
// Tränke, Essen …): Battle.net liefert für Forever nur diese. Dazu kommen, falls hochgeladen, die
// Scans des Addons Auctionator (auctionator.ts) mit allen anderen Gegenständen (Ausrüstung …).

const KEEP_DAYS = 7;
const DAY_MS = 86_400_000;
const NAMES_PER_RUN = 300;

type Lot = { item: { id: number }; quantity: number; unit_price: number };

/** Aktuelle Werte je Gegenstand: [Tiefstpreis, Marktpreis, Ø aller Einheiten, Höchstpreis, Menge]. */
export function snapshot(lots: Lot[]) {
	const byItem = new Map<number, Lot[]>();
	for (const lot of lots) byItem.set(lot.item.id, [...(byItem.get(lot.item.id) ?? []), lot]);
	const result: Record<number, [number, number, number, number, number]> = {};
	for (const [id, list] of byItem) {
		list.sort((a, b) => a.unit_price - b.unit_price);
		let units = 0;
		let cheapest = 0;
		let all = 0;
		let quantity = 0;
		for (const lot of list) {
			const take = Math.min(lot.quantity, Math.max(CHEAPEST_UNITS - units, 0));
			units += take;
			cheapest += take * lot.unit_price;
			all += lot.quantity * lot.unit_price;
			quantity += lot.quantity;
		}
		result[id] = [list[0].unit_price, Math.round(cheapest / Math.max(units, 1)), Math.round(all / Math.max(quantity, 1)), list[list.length - 1].unit_price, quantity];
	}
	return result;
}

/** Nimmt eine Lesung auf: aktuelle Werte ersetzen, Tageswerte (UTC) fortschreiben, älter als 7 Tage verwerfen. */
export function recordAuction(lots: Lot[], now = Date.now(), previous: AuctionStats | null = getAuctionStats()): AuctionStats {
	const current = snapshot(lots);
	const day = Math.floor(now / DAY_MS);
	const days = (previous?.days ?? []).filter((d) => d.day > day - KEEP_DAYS);
	let today = days.find((d) => d.day === day);
	if (!today) {
		today = { day, items: {} };
		days.push(today);
	}
	for (const [id, [min, market, , max]] of Object.entries(current)) {
		const old = today.items[Number(id)];
		today.items[Number(id)] = old ? [Math.min(old[0], min), old[1] + market, old[2] + 1, Math.max(old[3], max)] : [min, market, 1, max];
	}
	const stats: AuctionStats = { at: now, current, days };
	setAuctionStats(stats);
	return stats;
}

const itemSchema = z.object({ name: z.string().nullish() });

/** Namen der angebotenen Gegenstände (Sprache der Installation), nach und nach von Battle.net. */
export async function fillAuctionNames(fetchFn: typeof fetch = fetch, max = NAMES_PER_RUN) {
	const names = { ...getItemNames() };
	const missing = offeredIds()
		.filter((id) => names[id] === undefined)
		.slice(0, max);
	for (const id of missing) {
		try {
			const item = itemSchema.parse((await getDynamic(`/data/wow/item/${id}`, fetchFn, 'static')) ?? {});
			// Leerer Name: unbekannt, nicht jede Stunde neu fragen.
			names[id] = item.name ?? '';
		} catch {
			// Panne: beim nächsten Mal.
		}
	}
	if (missing.length) setItemNames(names);
	return missing.length;
}

/** Gegenstände mit Preisen: Battle.net (stapelbare Waren) und Auctionator (alles andere). */
function offeredIds(stats = getAuctionStats(), extra = auctionatorItemIds()) {
	return [...new Set([...Object.keys(stats?.current ?? {}).map(Number), ...extra])];
}

const fold = (s: string) =>
	s
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.replace(/ß/g, 'ss')
		.toLocaleLowerCase(LOCALE.bcp47)
		.replace(/[^\p{L}\p{N}]+/gu, ' ')
		.trim();

/**
 * Sucht einen Gegenstand mit Angeboten nach seinem Namen. Eckige Klammern aus dem Spielchat
 * („[Seidenstoff]“) werden ignoriert. Ergebnis: ein Treffer, Vorschläge, oder nichts.
 */
export function findItem(query: string, stats = getAuctionStats(), names = getItemNames(), extra = auctionatorItemIds()) {
	const q = fold(query.replace(/[[\]]/g, ''));
	const ids = offeredIds(stats, extra);
	if (!q || !ids.length) return { item: null, suggestions: [] as string[] };
	const offered = ids
		.filter((id) => names[id])
		.map((id) => ({ id, name: names[id], key: fold(names[id]) }));
	const exact = offered.find((o) => o.key === q);
	if (exact) return { item: exact, suggestions: [] };
	const starts = offered.filter((o) => o.key.startsWith(q));
	const contains = offered.filter((o) => !o.key.startsWith(q) && o.key.includes(q));
	const words = q.split(' ');
	const allWords = offered.filter((o) => !o.key.includes(q) && words.every((w) => o.key.includes(w)));
	const matches = [...starts, ...contains, ...allWords].sort((a, b) => a.name.length - b.name.length);
	if (matches.length === 1) return { item: matches[0], suggestions: [] };
	return { item: null, suggestions: matches.slice(0, 5).map((m) => m.name) };
}

/** Antwort des Bots für einen Gegenstand. */
export function priceEmbed(item: { id: number; name: string }, stats: AuctionStats | null, vendor = getVendorPrices(), scan = auctionatorPrice(item.id)): Embed {
	const current = stats?.current[item.id];
	if (!current) return scanEmbed(item, scan, vendor);
	const [min, market, avg, max, quantity] = current;
	const week = stats!.days.map((d) => d.items[item.id]).filter(Boolean);
	const fields: NonNullable<Embed['fields']> = [
		{ name: 'Tiefstpreis', value: formatMoney(min) || '—', inline: true },
		{ name: `Marktpreis (Ø ${CHEAPEST_UNITS} günstigste)`, value: formatMoney(market) || '—', inline: true },
		{ name: 'Höchstpreis', value: formatMoney(max) || '—', inline: true },
		{ name: 'Ø aller Angebote', value: formatMoney(avg) || '—', inline: true },
		{ name: 'Im Angebot', value: `${quantity.toLocaleString(LOCALE.bcp47)} Stück`, inline: true }
	];
	if (week.length) {
		const weekMarket = Math.round(week.reduce((s, w) => s + w[1], 0) / week.reduce((s, w) => s + w[2], 0));
		fields.push({
			name: `Letzte ${week.length === 1 ? 'Stunden' : `${week.length} Tage`}`,
			value: `Ø Marktpreis ${formatMoney(weekMarket)} · tiefster ${formatMoney(Math.min(...week.map((w) => w[0])))} · höchster ${formatMoney(Math.max(...week.map((w) => w[3])))}`
		});
	}
	if (scan) fields.push(scanField(scan));
	if (vendor[item.id] > 0) fields.push({ name: 'Beim Händler', value: formatMoney(vendor[item.id]), inline: true });
	const at = new Date(stats!.at).toLocaleString(LOCALE.bcp47, { dateStyle: 'short', timeStyle: 'short' });
	return { title: item.name, url: `${WOWHEAD_FOREVER}/item=${item.id}`, color: 0xe6b422, fields, footer: { text: `Auktionshaus, Stand ${at}` } };
}

const shortDate = (ms: number) => new Date(ms).toLocaleDateString(LOCALE.bcp47, { dateStyle: 'short', timeZone: 'UTC' });

/** Auctionator-Werte als ein Feld (unter den Battle.net-Preisen). */
function scanField(scan: AuctionatorPrice) {
	const [m, , low, high, avg, listed, days] = scan.item;
	const parts = [`Tiefstpreis ${formatMoney(m)}`];
	if (days > 1) parts.push(`${days} Tage: tiefster ${formatMoney(low)}, höchster ${formatMoney(high)}, Ø ${formatMoney(avg)}`);
	if (listed) parts.push(`${listed.toLocaleString(LOCALE.bcp47)} Angebote`);
	return { name: `Auctionator-Scan vom ${shortDate(scan.seenAt)}`, value: parts.join(' · ') };
}

/** Antwort nur aus Auctionator (Gegenstand ohne Battle.net-Preis, z. B. Ausrüstung). */
function scanEmbed(item: { id: number; name: string }, scan: AuctionatorPrice | null, vendor: Record<number, number>): Embed {
	const fields: NonNullable<Embed['fields']> = [];
	if (scan) {
		const [m, , low, high, avg, listed, days] = scan.item;
		fields.push({ name: 'Tiefstpreis', value: formatMoney(m) || '—', inline: true });
		if (listed) fields.push({ name: 'Im Angebot', value: `${listed.toLocaleString(LOCALE.bcp47)} Stück`, inline: true });
		fields.push({ name: 'Gesehen am', value: shortDate(scan.seenAt), inline: true });
		if (days > 1)
			fields.push({ name: `Letzte ${days} Tage mit Angebot`, value: `Ø Tiefstpreis ${formatMoney(avg)} · tiefster ${formatMoney(low)} · höchster ${formatMoney(high)}` });
	}
	if (vendor[item.id] > 0) fields.push({ name: 'Beim Händler', value: formatMoney(vendor[item.id]), inline: true });
	return {
		title: item.name,
		url: `${WOWHEAD_FOREVER}/item=${item.id}`,
		color: 0xe6b422,
		fields,
		footer: { text: scan ? `Auctionator-Scan (${scan.realm}), hochgeladen von ${scan.by}` : 'Auktionshaus' }
	};
}

// Pro Spieler höchstens eine Abfrage alle paar Sekunden.
const lastAsk = new Map<string, number>();
const COOLDOWN_MS = 3_000;

export interface DiscordMessage {
	id: string;
	channel_id: string;
	content?: string;
	author?: { id: string; bot?: boolean };
}

/** Nachricht aus dem Gateway: im Preiskanal mit einer Antwort reagieren. */
export async function handlePriceMessage(message: DiscordMessage, now = Date.now()) {
	const channel = getPriceChannel();
	if (!channel || message.channel_id !== channel || message.author?.bot || !message.author) return null;
	const query = (message.content ?? '').trim();
	if (!query || query.length > 80 || query.includes('\n')) return null;
	if (now - (lastAsk.get(message.author.id) ?? 0) < COOLDOWN_MS) return null;
	lastAsk.set(message.author.id, now);

	const answer = priceAnswer(query, now);
	await postMessage(channel, { ...answer.message, replyTo: message.id });
	return answer.kind;
}

/** Antwort auf eine Preisfrage (Preiskanal oder Slash-Befehl /preis). */
export function priceAnswer(query: string, now = Date.now()): { kind: 'no-data' | 'found' | 'ambiguous' | 'missing'; message: { content?: string; embeds?: Embed[] } } {
	const fresh = getAuctionStats();
	const stats = fresh && now - fresh.at <= 2 * DAY_MS ? fresh : null;
	const scanned = auctionatorItemIds();
	if (!stats && !scanned.length)
		return {
			kind: 'no-data',
			message: { content: 'Keine aktuellen Auktionshauspreise: Ist Battle.net verbunden und ein Auktionshaus gewählt (Admin → Handwerksaufträge), oder wurde eine Auctionator-Datei hochgeladen?' }
		};
	const { item, suggestions } = findItem(query, stats, getItemNames(), scanned);
	if (item) return { kind: 'found', message: { embeds: [priceEmbed(item, stats)] } };
	const shown = query.replace(/@/g, '@\u200b');
	const content = suggestions.length
		? `Mehrere Treffer für „${shown}“: ${suggestions.join(', ')}. Schreib den genauen Namen.`
		: scanned.length
			? `Kein Angebot für „${shown}“ im Auktionshaus gefunden.`
			: `Kein Angebot für „${shown}“ im Auktionshaus gefunden (nur stapelbare Waren wie Materialien, Tränke oder Essen; alles andere mit einer Auctionator-Datei).`;
	return { kind: suggestions.length ? 'ambiguous' : 'missing', message: { content } };
}

/** Namen angebotener Gegenstände, die zur Eingabe passen (Autovervollständigung von /preis). */
export function priceSuggestions(query: string, limit = 25) {
	const names = getItemNames();
	const q = fold(query);
	return offeredIds()
		.map((id) => names[id])
		.filter((n): n is string => !!n && (!q || fold(n).includes(q)))
		.sort((a, b) => Number(!fold(a).startsWith(q)) - Number(!fold(b).startsWith(q)) || a.length - b.length || a.localeCompare(b))
		.slice(0, limit);
}

// Auktionshaussuche der Seite (/hdv): Vorschläge beim Tippen und Preise eines Gegenstands.

/** Gegenstände mit Preis, deren Name den Suchtext enthält (ab 2 Zeichen); Treffer am Wortanfang zuerst. */
export function searchItems(query: string, limit = 12) {
	const q = fold(query.trim());
	if (q.length < 2) return [];
	const names = getItemNames();
	const starts = (n: string) => fold(n).split(/[\s:'’-]+/).some((w) => w.startsWith(q));
	return offeredIds()
		.flatMap((id) => (names[id] && fold(names[id]).includes(q) ? [{ id, name: names[id] }] : []))
		.sort((a, b) => Number(!fold(a.name).startsWith(q)) - Number(!fold(b.name).startsWith(q)) || Number(!starts(a.name)) - Number(!starts(b.name)) || a.name.length - b.name.length || a.name.localeCompare(b.name))
		.slice(0, limit);
}

/** Hat der Gegenstand einen Preis (Battle.net oder Auctionator)? Für die Symbole der Gegenstände. */
export const hasPrice = (id: number) => !!getAuctionStats()?.current[id] || !!auctionatorPrice(id);

/** Alle Preise eines Gegenstands für die Seite, oder null ohne Preis. */
export function priceDetails(id: number) {
	const name = getItemNames()[id];
	const stats = getAuctionStats();
	const current = stats?.current[id];
	const scan = auctionatorPrice(id);
	if (!name || (!current && !scan)) return null;
	const vendor = getVendorPrices()[id];
	const week = current ? stats!.days.map((d) => d.items[id]).filter(Boolean) : [];
	return {
		id,
		name,
		battlenet: current
			? {
					min: current[0],
					market: current[1],
					avg: current[2],
					max: current[3],
					quantity: current[4],
					cheapestUnits: CHEAPEST_UNITS,
					at: stats!.at,
					week: week.length
						? {
								days: week.length,
								market: Math.round(week.reduce((s, w) => s + w[1], 0) / week.reduce((s, w) => s + w[2], 0)),
								low: Math.min(...week.map((w) => w[0])),
								high: Math.max(...week.map((w) => w[3]))
							}
						: null
				}
			: null,
		scan: scan
			? { min: scan.item[0], low: scan.item[2], high: scan.item[3], avg: scan.item[4], listed: scan.item[5], days: scan.item[6], seenAt: scan.seenAt, realm: scan.realm, by: scan.by }
			: null,
		vendor: vendor > 0 ? vendor : null
	};
}

/** Gibt es überhaupt Preise (Battle.net oder Auctionator)? */
export const hasAuctionPrices = () => !!getAuctionStats() || auctionatorItemIds().length > 0;
