import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkFeed, parseFeed } from './feeds';
import { getFeedSeen, setDiscord } from './settings';

const rss = (ids: number[]) => `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/"><channel><title>Wowhead News</title>
${ids
	.map(
		(n) => `<item><title><![CDATA[Artikel ${n} &amp; mehr]]></title><link>https://www.wowhead.com/news/artikel-${n}</link>
<guid>https://www.wowhead.com/news/artikel-${n}</guid><pubDate>Tue, 01 Dec 2026 1${n}:00:00 +0000</pubDate>
<description><![CDATA[<p>Text <b>${n}</b></p><img src="https://wow.zamimg.com/${n}.jpg">]]></description></item>`
	)
	.join('\n')}
</channel></rss>`;

const atom = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><title>X</title>
<entry><title>Eintrag</title><link rel="alternate" href="https://example.org/a"/><id>tag:a</id><updated>2026-12-01T10:00:00Z</updated><summary>Kurz</summary></entry></feed>`;

describe('Newsfeeds', () => {
	afterEach(() => vi.unstubAllGlobals());

	it('liest RSS und Atom', () => {
		const [first] = parseFeed(rss([2, 1]));
		expect(first).toMatchObject({ id: 'https://www.wowhead.com/news/artikel-2', title: 'Artikel 2 & mehr', link: 'https://www.wowhead.com/news/artikel-2', summary: 'Text 2', image: 'https://wow.zamimg.com/2.jpg' });
		expect(first.date?.toISOString()).toBe('2026-12-01T12:00:00.000Z');
		expect(parseFeed(atom)).toEqual([{ id: 'tag:a', title: 'Eintrag', link: 'https://example.org/a', date: new Date('2026-12-01T10:00:00Z'), summary: 'Kurz', image: null }]);
	});

	it('erster Abruf postet nichts; danach nur neue Artikel, älteste zuerst', async () => {
		setDiscord({ clientId: '111111111111111111', clientSecret: 'secret-secret-123', guildId: '222222222222222222', botToken: 'b' });
		const feed = { url: 'https://www.wowhead.com/news/rss/all', channelId: '333333333333333333', label: 'Wowhead', enabled: true, wowhead: null };
		const posted: string[] = [];
		vi.stubGlobal('fetch', async (_url: string, init: RequestInit = {}) => {
			posted.push(JSON.parse(String(init.body)).embeds[0].title);
			return Response.json({ id: '1' });
		});
		let current = [2, 1];
		const fetchFn = (async () => new Response(rss(current))) as unknown as typeof fetch;

		expect(await checkFeed(feed, fetchFn)).toBe(0);
		expect(getFeedSeen()[feed.url]).toHaveLength(2);

		current = [4, 3, 2, 1];
		expect(await checkFeed(feed, fetchFn)).toBe(2);
		expect(posted).toEqual(['Artikel 3 & mehr', 'Artikel 4 & mehr']);
		expect(await checkFeed(feed, fetchFn)).toBe(0);
	});
});
