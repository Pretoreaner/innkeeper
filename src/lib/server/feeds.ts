import { z } from 'zod';
import { botReady, postMessage, type Embed } from './bot';
import { getFeedSeen, getFeeds, setFeedSeen, setFeedStatus, type FeedEntry } from './settings';

// Newsfeeds (RSS oder Atom, z. B. Wowhead) in einen Discord-Kanal: alle 15 Minuten neue Artikel
// als Nachricht des Bots. Beim ersten Abruf eines Feeds wird nichts gepostet, nur gemerkt, was
// schon da ist: kein Schwall alter Artikel.

const CHECK_EVERY_MS = 15 * 60_000;
const MAX_PER_RUN = 5;
const KEEP_SEEN = 300;
const COLOR = 0xc8102e;

export interface FeedItem {
	id: string;
	title: string;
	link: string | null;
	date: Date | null;
	summary: string | null;
	image: string | null;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s: string) =>
	s
		.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
		.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
		.replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
		.replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
const stripHtml = (s: string) =>
	decode(decode(s).replace(/<[^>]*>/g, ' '))
		.replace(/\s+/g, ' ')
		.trim();

function tag(block: string, name: string) {
	const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'));
	return m ? m[1].trim() : null;
}
const attr = (block: string, name: string, attribute: string) =>
	block.match(new RegExp(`<${name}\\s[^>]*?${attribute}="([^"]*)"`, 'i'))?.[1] ?? null;

/** Liest einen RSS- oder Atom-Feed; die neuesten Einträge zuerst, wie im Feed. */
export function parseFeed(xml: string): FeedItem[] {
	const atom = /<feed[\s>]/i.test(xml) && !/<rss[\s>]/i.test(xml);
	const blocks = [...xml.matchAll(atom ? /<entry[\s>][\s\S]*?<\/entry>/gi : /<item[\s>][\s\S]*?<\/item>/gi)].map((m) => m[0]);
	const items: FeedItem[] = [];
	for (const b of blocks) {
		const title = stripHtml(tag(b, 'title') ?? '');
		const link = atom ? (attr(b, 'link', 'href') ?? null) : decode(tag(b, 'link') ?? '') || null;
		const id = decode(tag(b, atom ? 'id' : 'guid') ?? '') || link || title;
		if (!id || !title) continue;
		const rawDate = tag(b, atom ? 'updated' : 'pubDate') ?? tag(b, 'published') ?? tag(b, 'dc:date');
		const date = rawDate ? new Date(decode(rawDate)) : null;
		const rawSummary = tag(b, atom ? 'summary' : 'description') ?? tag(b, 'content');
		const summary = rawSummary ? stripHtml(rawSummary) : null;
		const image =
			attr(b, 'media:content', 'url') ??
			attr(b, 'media:thumbnail', 'url') ??
			attr(b, 'enclosure', 'url') ??
			(rawSummary ? (decode(rawSummary).match(/<img[^>]+src="([^"]+)"/i)?.[1] ?? null) : null);
		items.push({ id, title: title.slice(0, 256), link: link?.startsWith('http') ? link : null, date: date && !Number.isNaN(date.getTime()) ? date : null, summary: summary ? summary.slice(0, 350) + (summary.length > 350 ? ' …' : '') : null, image: image?.startsWith('http') ? image : null });
	}
	return items;
}

export class FeedError extends Error {}

export async function fetchFeed(url: string, fetchFn: typeof fetch = fetch) {
	const res = await fetchFn(url, {
		headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Innkeeper-Gildenportal; RSS)', Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' },
		signal: AbortSignal.timeout(20_000)
	});
	if (!res.ok) throw new FeedError(`Feed antwortete ${res.status}.`);
	const items = parseFeed(await res.text());
	if (!items.length) throw new FeedError('Keine Artikel gefunden: Ist das ein RSS- oder Atom-Feed?');
	return items;
}

function embedFor(item: FeedItem, feed: FeedEntry) {
	const host = (() => {
		try {
			return new URL(item.link ?? feed.url).hostname.replace(/^www\./, '');
		} catch {
			return null;
		}
	})();
	const embed: Embed = { title: item.title, color: COLOR };
	if (item.link) embed.url = item.link;
	if (item.summary) embed.description = item.summary;
	if (item.image) embed.image = { url: item.image };
	if (host || feed.label) embed.footer = { text: feed.label || host! };
	if (item.date) embed.timestamp = item.date.toISOString();
	return embed;
}

async function post(feed: FeedEntry, item: FeedItem) {
	await postMessage(feed.channelId, { embeds: [embedFor(item, feed)] });
}

/** Ein Feed: neue Artikel posten (älteste zuerst). Ergebnis: Anzahl gepostet. */
export async function checkFeed(feed: FeedEntry, fetchFn: typeof fetch = fetch) {
	const items = await fetchFeed(feed.url, fetchFn);
	const seenAll = getFeedSeen();
	const seen = seenAll[feed.url];
	if (!seen) {
		setFeedSeen({ ...seenAll, [feed.url]: items.map((i) => i.id).slice(0, KEEP_SEEN) });
		return 0;
	}
	const fresh = items.filter((i) => !seen.includes(i.id));
	let list = [...seen];
	const remember = (ids: string[]) => {
		list = [...ids, ...list].slice(0, KEEP_SEEN);
		setFeedSeen({ ...getFeedSeen(), [feed.url]: list });
	};
	let posted = 0;
	// Älteste zuerst; nach jedem Post merken, damit ein Fehler beim nächsten nichts doppelt postet.
	for (const item of fresh.slice(0, MAX_PER_RUN).reverse()) {
		await post(feed, item);
		remember([item.id]);
		posted++;
	}
	// Mehr neue Artikel als MAX_PER_RUN: die übrigen gelten als gesehen.
	if (fresh.length > MAX_PER_RUN) remember(fresh.slice(MAX_PER_RUN).map((i) => i.id));
	return posted;
}

/** Testnachricht: den neuesten Artikel posten, ohne die Liste der gesehenen zu ändern. */
export async function postLatest(feed: FeedEntry, fetchFn: typeof fetch = fetch) {
	const [latest] = await fetchFeed(feed.url, fetchFn);
	await post(feed, latest);
	return latest.title;
}

let running = false;
export async function checkAllFeeds(fetchFn: typeof fetch = fetch) {
	if (running || !botReady()) return;
	running = true;
	try {
		for (const feed of getFeeds().feeds) {
			if (!feed.enabled) continue;
			try {
				const posted = await checkFeed(feed, fetchFn);
				setFeedStatus(feed.url, { at: Date.now(), ok: true, message: posted ? `${posted} neue Artikel gepostet.` : 'Keine neuen Artikel.' });
			} catch (e) {
				setFeedStatus(feed.url, { at: Date.now(), ok: false, message: e instanceof Error ? e.message : String(e) });
			}
		}
	} finally {
		running = false;
	}
}

export function startFeedSchedule() {
	if (process.env.VITEST) return;
	const tick = () => checkAllFeeds().catch((e) => console.warn('Newsfeeds:', e));
	setTimeout(tick, 120_000).unref();
	setInterval(tick, CHECK_EVERY_MS).unref();
}

export const feedUrl = z
	.string()
	.trim()
	.url('Ungültige Feed-Adresse')
	.max(500)
	.refine((u) => /^https?:\/\//i.test(u), 'Nur http(s)-Adressen');
