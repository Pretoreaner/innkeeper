import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { houseMatches, rulesetMatches } from '$lib/auction-houses';
import { decodeCbor, CborError, type CborValue } from './cbor';
import { parseSavedVariables, LuaParseError, type LuaTable, type LuaValue } from './lua-saved-variables';
import { getAuctionator, getAuctionatorRealm, getGuild, setAuctionator, type AuctionatorData, type AuctionatorItem } from './settings';

// Auktionspreise aus dem Addon Auctionator (Datei WTF/Account/<KONTO>/SavedVariables/Auctionator.lua),
// hochgeladen von Hand (Meine Charaktere → Synchronisation) oder von der App InnkeeperSync.
// Battle.net liefert für Forever nur stapelbare Waren; Auctionators Scans im Spiel enthalten auch
// Ausrüstung, Rezepte und alles andere, das im Auktionshaus angeboten wurde.
//
// Aufbau (Auctionator, __dbversion 8): AUCTIONATOR_PRICE_DATABASE[<Realm>] = Daten je Gegenstand,
// als Lua-Tabelle oder (neuere Clients) als CBOR in einer Zeichenkette, manchmal in mehrere
// Zeichenketten aufgeteilt. Realm ist bei Forever Regeltyp und Fraktion („PvE Horde“).
// Je Gegenstand: m = letzter Tiefstpreis, h[Tag] = höchster, l[Tag] = niedrigster Tiefstpreis des
// Tages (nur wenn anders als h), a[Tag] = Anzahl Angebote. Tage zählen ab dem 1. Januar 2020.
// Schlüssel: „12345“ (Gegenstand), „g:12345:…“ (Ausrüstung, auch unter der Nummer gespeichert),
// „p:…“ (Haustiere, ohne Gegenstandsnummer: ignoriert).

export const MAX_AUCTIONATOR_BYTES = 40 * 1024 * 1024;
const DAY_MS = 86_400_000;
const DAY_ZERO = Date.UTC(2020, 0, 1);
/** Tage, über die Tiefst-/Höchstpreis und Durchschnitt gebildet werden. */
export const WINDOW_DAYS = 7;
/** Ältere Gegenstände fallen beim nächsten Import weg. */
const KEEP_DAYS = 30;

export class AuctionatorError extends Error {}

/**
 * Hochgeladene Bytes: gzip-gepackt (Seite und App packen, die Datei ist groß und Anfragen sind
 * auf 6 MB begrenzt) oder roh.
 */
export function unpackUpload(bytes: Uint8Array): Uint8Array {
	if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
	try {
		return gunzipSync(bytes, { maxOutputLength: MAX_AUCTIONATOR_BYTES });
	} catch {
		throw new AuctionatorError(`Datei beschädigt oder größer als ${MAX_AUCTIONATOR_BYTES / 1024 / 1024} MB.`);
	}
}

/** Auctionator-Tag → Zeitpunkt (Mittag UTC, damit das Datum in Europa stimmt). */
export const auctionatorDayToMs = (day: number) => DAY_ZERO + day * DAY_MS + DAY_MS / 2;

type Node = LuaValue | CborValue;

/** Schlüssel/Wert-Paare einer Lua-Tabelle oder CBOR-Map. */
function entries(v: Node): [string, Node][] {
	if (v instanceof Map) return [...v].map(([k, x]) => [String(k), x]);
	if (v && typeof v === 'object' && 'fields' in v && 'list' in v) {
		const t = v as LuaTable;
		return [...t.list.map((x, i): [string, Node] => [String(i + 1), x]), ...Object.entries(t.fields)];
	}
	if (Array.isArray(v)) return v.map((x, i) => [String(i + 1), x]);
	return [];
}
const isTable = (v: Node) => v instanceof Map || Array.isArray(v) || (!!v && typeof v === 'object' && 'fields' in v);
const num = (v: Node) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : null);
const fromBytes = (s: string) => Buffer.from(s, 'latin1');

/**
 * Daten eines Realms: CBOR-Zeichenkette, aufgeteilte CBOR-Zeichenketten (neuere Auctionator-
 * Fassungen: { [1] = "…", [2] = "…", ["serialized"] = true }) oder Lua-Tabelle.
 */
function realmItems(value: Node): [string, Node][] {
	if (typeof value === 'string') return entries(decodeChunk(value));
	const parts = entries(value);
	const chunks = parts.filter(([, x]) => typeof x === 'string');
	if (chunks.length && !parts.some(([, x]) => isTable(x))) {
		// In Schlüsselreihenfolge lesen, ein späterer Teil gewinnt. Ein kaputter Teil kostet nur
		// seine Gegenstände.
		let failed: unknown = null;
		const list = chunks
			.sort(([a], [b]) => Number(a) - Number(b) || a.localeCompare(b))
			.flatMap(([, x]) => {
				try {
					return entries(decodeChunk(x as string));
				} catch (e) {
					failed = e;
					return [];
				}
			});
		if (!list.length && failed) throw failed;
		return list;
	}
	return parts;
}

/** Eine CBOR-Zeichenkette. Ersatzzeichen (U+FFFD) statt Bytes: Die Datei wurde als Text umgewandelt. */
function decodeChunk(value: string) {
	const bytes = fromBytes(value);
	try {
		return decodeCbor(bytes);
	} catch (e) {
		if (bytes.includes(REPLACEMENT)) throw new DamagedError();
		throw e;
	}
}
const REPLACEMENT = Buffer.from([0xef, 0xbf, 0xbd]);
class DamagedError extends CborError {}

/** Ein Gegenstand der Datei → [Tiefstpreis, letzter Tag, Tiefst, Höchst, Ø Tagestief, Angebote, Tage]. */
export function readItem(record: Node, windowEnd: number): AuctionatorItem | null {
	if (!isTable(record)) return null;
	const fields = new Map(entries(record));
	const days = (key: string) => new Map(entries(fields.get(key) ?? null).flatMap(([d, x]): [number, number][] => (Number.isInteger(Number(d)) && num(x) !== null ? [[Number(d), num(x)!]] : [])));
	const high = days('h');
	const low = days('l');
	const listed = days('a');
	const seen = [...new Set([...high.keys(), ...low.keys()])].sort((a, b) => a - b);
	const last = seen.at(-1);
	const m = num(fields.get('m') ?? null) ?? (last !== undefined ? (low.get(last) ?? high.get(last)) : null);
	if (!m || last === undefined) return null;
	const recent = seen.filter((d) => d > windowEnd - WINDOW_DAYS);
	const lows = recent.map((d) => low.get(d) ?? high.get(d)!);
	const highs = recent.map((d) => high.get(d) ?? low.get(d)!);
	if (!lows.length) return [m, last, m, m, m, listed.get(last) ?? 0, 0];
	return [m, last, Math.min(...lows), Math.max(...highs), Math.round(lows.reduce((s, x) => s + x, 0) / lows.length), listed.get(last) ?? 0, recent.length];
}

export interface ParsedRealm {
	name: string;
	scanDay: number;
	items: Record<number, AuctionatorItem>;
}

/** Liest Auctionator.lua (Bytes der Datei). Realms, die sich nicht lesen lassen, fallen weg. */
export function readAuctionator(file: Uint8Array): { realms: ParsedRealm[]; skipped: string[] } {
	let globals: Record<string, LuaValue>;
	try {
		globals = parseSavedVariables(Buffer.from(file).toString('latin1'), { bytes: true });
	} catch (e) {
		if (e instanceof LuaParseError) throw new AuctionatorError(`Datei nicht lesbar: ${e.message}`);
		throw e;
	}
	const db = globals.AUCTIONATOR_PRICE_DATABASE;
	if (!db || typeof db !== 'object') throw new AuctionatorError('Keine Preise in der Datei: Ist das wirklich Auctionator.lua (aus SavedVariables, nach einem Scan im Auktionshaus)?');
	const realms: ParsedRealm[] = [];
	const skipped: string[] = [];
	let damaged = false;
	for (const [rawName, value] of entries(db)) {
		if (rawName.startsWith('__')) continue;
		const name = fromBytes(rawName).toString('utf8');
		let list: [string, Node][];
		try {
			list = realmItems(value);
		} catch (e) {
			if (!(e instanceof CborError)) throw e;
			damaged ||= e instanceof DamagedError;
			skipped.push(name);
			continue;
		}
		// Erst den neuesten Tag des Realms finden: Grundlage des 7-Tage-Fensters.
		const records: [number, Node, boolean][] = [];
		for (const [key, record] of list) {
			const plain = /^\d+$/.exec(key);
			const gear = /^g:(\d+)(?::|$)/.exec(key);
			const id = Number(plain?.[0] ?? gear?.[1]);
			if (id > 0 && Number.isSafeInteger(id)) records.push([id, record, !!plain]);
		}
		let scanDay = 0;
		for (const [, record] of records) for (const [k, x] of entries(record)) if (k === 'h' || k === 'l') for (const [d] of entries(x)) scanDay = Math.max(scanDay, Number(d) || 0);
		const items: Record<number, AuctionatorItem> = {};
		// Die Nummer allein gilt vor „g:…“ (Ausrüstung mit Gegenstandsstufe).
		for (const [id, record, plain] of records.sort((a, b) => Number(a[2]) - Number(b[2]))) {
			const item = readItem(record, scanDay);
			if (item && (plain || !items[id] || item[1] > items[id][1])) items[id] = item;
		}
		if (Object.keys(items).length) realms.push({ name, scanDay, items });
		else skipped.push(name);
	}
	if (!realms.length && damaged)
		throw new AuctionatorError(
			'Die Preise in der Datei sind beschädigt: Sie wurde als Text umgewandelt (z. B. in einem Editor gespeichert oder über einen Chat verschickt). Bitte die Originaldatei aus dem SavedVariables-Ordner hochladen, ohne sie vorher zu öffnen und zu speichern.'
		);
	return { realms, skipped };
}

export interface ImportResult {
	unchanged: boolean;
	realms: { name: string; items: number; updated: number; scanDay: number }[];
	skipped: string[];
}

/**
 * Übernimmt eine Datei. Je Gegenstand gewinnt der neuere Tag: Eine ältere Datei eines anderen
 * Spielers überschreibt keine frischeren Preise. Gegenstände älter als 30 Tage fallen weg.
 */
export function importAuctionator(file: Uint8Array, by: string, now = Date.now(), previous: AuctionatorData = getAuctionator()): ImportResult {
	if (file.length > MAX_AUCTIONATOR_BYTES) throw new AuctionatorError(`Datei zu groß (maximal ${MAX_AUCTIONATOR_BYTES / 1024 / 1024} MB).`);
	const hash = createHash('sha256').update(file).digest('hex');
	if (previous.hash === hash) return { unchanged: true, realms: [], skipped: [] };
	const { realms, skipped } = readAuctionator(file);
	if (!realms.length) throw new AuctionatorError('Keine Auktionspreise in der Datei: Mach im Spiel einen Scan im Auktionshaus und logge dich danach aus (oder /reload).');
	const next: AuctionatorData = { hash, realms: { ...previous.realms } };
	const result: ImportResult = { unchanged: false, realms: [], skipped };
	for (const realm of realms) {
		const old = next.realms[realm.name];
		const items = { ...(old?.items ?? {}) };
		let updated = 0;
		for (const [id, item] of Object.entries(realm.items)) {
			const mine = items[Number(id)];
			if (!mine || item[1] > mine[1] || (item[1] === mine[1] && item[6] >= mine[6])) {
				items[Number(id)] = item;
				updated++;
			}
		}
		const scanDay = Math.max(realm.scanDay, old?.scanDay ?? 0);
		for (const [id, item] of Object.entries(items)) if (item[1] < scanDay - KEEP_DAYS) delete items[Number(id)];
		// Wer zuletzt einen neueren Scan geliefert hat; eine ältere Datei ändert das nicht.
		const source = old && realm.scanDay < old.scanDay ? { at: old.at, by: old.by } : { at: now, by };
		next.realms[realm.name] = { ...source, scanDay, items };
		result.realms.push({ name: realm.name, items: Object.keys(items).length, updated, scanDay });
	}
	setAuctionator(next);
	return result;
}

/**
 * Realm, dessen Preise gelten: der in Admin → Handwerksaufträge gewählte, sonst der zum
 * Gildenprofil passende (Regeltyp und Fraktion im Namen), sonst der zuletzt gescannte.
 */
export function activeRealm(data: AuctionatorData = getAuctionator(), chosen = getAuctionatorRealm(), guild = getGuild()) {
	const names = Object.keys(data.realms);
	if (chosen && data.realms[chosen]) return chosen;
	const newest = (list: string[]) => list.sort((a, b) => data.realms[b].scanDay - data.realms[a].scanDay || data.realms[b].at - data.realms[a].at)[0] ?? null;
	const matching = names.filter((n) => rulesetMatches(n, guild?.serverType) && houseMatches(n, guild?.faction));
	return newest(matching.length ? matching : names);
}

export interface AuctionatorPrice {
	realm: string;
	item: AuctionatorItem;
	/** Tag des letzten Scans, der den Gegenstand sah (Millisekunden). */
	seenAt: number;
	uploadedAt: number;
	by: string;
}

/** Preis eines Gegenstands aus dem gültigen Realm, oder null. */
export function auctionatorPrice(itemId: number, data: AuctionatorData = getAuctionator()): AuctionatorPrice | null {
	const realm = activeRealm(data);
	const r = realm ? data.realms[realm] : null;
	const item = r?.items[itemId];
	if (!r || !item) return null;
	return { realm: realm!, item, seenAt: auctionatorDayToMs(item[1]), uploadedAt: r.at, by: r.by };
}

/** Gegenstandsnummern des gültigen Realms (für Namen und Suche). */
export function auctionatorItemIds(data: AuctionatorData = getAuctionator()) {
	const realm = activeRealm(data);
	return realm ? Object.keys(data.realms[realm].items).map(Number) : [];
}

/** Übersicht für die Verwaltung. */
export function auctionatorOverview(data: AuctionatorData = getAuctionator()) {
	const active = activeRealm(data);
	return Object.entries(data.realms)
		.map(([name, r]) => ({ name, items: Object.keys(r.items).length, scanAt: auctionatorDayToMs(r.scanDay), uploadedAt: r.at, by: r.by, active: name === active }))
		.sort((a, b) => b.scanAt - a.scanAt);
}
