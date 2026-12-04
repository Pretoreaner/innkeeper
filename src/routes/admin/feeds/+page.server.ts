import { fail } from '@sveltejs/kit';
import { audit } from '$lib/server/audit';
import { BotError, botReady, textChannels } from '$lib/server/bot';
import { checkAllFeeds, feedUrl, fetchFeed, postLatest } from '$lib/server/feeds';
import { requireOfficer } from '$lib/server/guards';
import { feedEntrySchema, getFeeds, getFeedStatuses, getGuildInfo, getGuildInfoChannel, getRealmWatch, setFeeds, setGuildInfoChannel, setRealmWatch, type FeedEntry } from '$lib/server/settings';
import { currentStatus } from '$lib/server/realm-status';
import { isWowheadLang, isWowheadTopic, WOWHEAD_LANGS, WOWHEAD_TOPICS, wowheadFeedUrl } from '$lib/wowhead-feeds';
import type { Actions, PageServerLoad } from './$types';

const MAX_FEEDS = 5;

export const load: PageServerLoad = async ({ locals }) => {
	requireOfficer(locals);
	let channels: { id: string; name: string }[] = [];
	let channelsError: string | null = null;
	if (botReady()) {
		try {
			channels = (await textChannels()).map((c) => ({ id: c.id, name: c.name }));
		} catch (e) {
			channelsError = e instanceof BotError ? e.message : 'Discord antwortet nicht.';
		}
	} else channelsError = 'Der Bot ist nicht konfiguriert (Admin → Discord-Verbindung): Ohne Bot werden keine Feeds gepostet.';
	const feeds = getFeeds().feeds;
	return {
		feeds,
		max: MAX_FEEDS,
		channels,
		channelsError,
		statuses: getFeedStatuses(),
		topics: WOWHEAD_TOPICS,
		langs: WOWHEAD_LANGS,
		realmWatch: getRealmWatch(),
		guildInfoChannel: getGuildInfoChannel() ?? '',
		guildInfo: getGuildInfo(),
		// Nachgeladen: Battle.net antwortet nicht immer sofort.
		realms: currentStatus().catch((e) => ({ error: e instanceof Error ? e.message : 'Battle.net antwortet nicht.' }))
	};
};

/**
 * Zeilen des Formulars: source-0 („custom“ oder ein Wowhead-Thema), lang-0, url-0, channel-0,
 * label-0, enabled-0 … Zeilen ohne Quelle bzw. ohne Adresse fallen weg.
 */
function readRows(form: FormData): { feeds: FeedEntry[] } | { error: string } {
	const feeds: FeedEntry[] = [];
	for (let i = 0; i < MAX_FEEDS; i++) {
		const source = String(form.get(`source-${i}`) ?? '');
		let url: string;
		let wowhead: FeedEntry['wowhead'] = null;
		if (isWowheadTopic(source)) {
			const lang = String(form.get(`lang-${i}`) ?? 'de');
			if (!isWowheadLang(lang)) return { error: `Feed ${i + 1}: Unbekannte Sprache` };
			wowhead = { topic: source, lang };
			url = wowheadFeedUrl(source, lang);
		} else {
			url = String(form.get(`url-${i}`) ?? '').trim();
			if (!url) continue;
			const checkedUrl = feedUrl.safeParse(url);
			if (!checkedUrl.success) return { error: `Feed ${i + 1}: ${checkedUrl.error.issues[0].message}` };
			url = checkedUrl.data;
		}
		const entry = feedEntrySchema.safeParse({ url, wowhead, channelId: String(form.get(`channel-${i}`) ?? ''), label: String(form.get(`label-${i}`) ?? ''), enabled: form.get(`enabled-${i}`) === 'on' });
		if (!entry.success) return { error: `Feed ${i + 1}: ${entry.error.issues[0].message}` };
		feeds.push(entry.data);
	}
	return { feeds };
}

export const actions: Actions = {
	save: async ({ locals, request }) => {
		requireOfficer(locals);
		const rows = readRows(await request.formData());
		if ('error' in rows) return fail(400, { error: rows.error });
		// Neue Adressen einmal abrufen: ein Tippfehler fällt sofort auf, nicht erst beim nächsten Lauf.
		const before = getFeeds().feeds;
		for (const f of rows.feeds.filter((f) => !before.some((b) => b.url === f.url))) {
			try {
				await fetchFeed(f.url);
			} catch (e) {
				return fail(400, { error: `${f.url}: ${e instanceof Error ? e.message : e}` });
			}
		}
		setFeeds(rows);
		audit(locals, 'feeds.update', { label: 'Newsfeeds', url: '/admin/feeds' }, { vorher: before.map((f) => f.url).join(', ') || '—', nachher: rows.feeds.map((f) => f.url).join(', ') || '—' });
		// Erster Abruf: merkt sich die vorhandenen Artikel, ohne sie zu posten.
		checkAllFeeds().catch((e) => console.warn('Newsfeeds:', e));
		return { saved: true };
	},
	realmWatch: async ({ locals, request }) => {
		requireOfficer(locals);
		const form = await request.formData();
		const channelId = String(form.get('realmChannel') ?? '');
		if (channelId && !/^\d{17,20}$/.test(channelId)) return fail(400, { error: 'Ungültiger Kanal' });
		const rulesets = form
			.getAll('ruleset')
			.map(Number)
			.filter((n) => Number.isInteger(n) && n > 0);
		const before = getRealmWatch();
		setRealmWatch({ channelId, rulesets });
		audit(locals, 'feeds.update', { label: 'Serverstatus', url: '/admin/feeds' }, { kanal: `${before.channelId || '—'} → ${channelId || '—'}`, regeltypen: rulesets.join(', ') || 'alle' });
		return { realmSaved: true };
	},
	// Kanal für Änderungen der Nachricht des Tages / Gildeninformationen (guild-info.ts).
	guildInfo: async ({ locals, request }) => {
		requireOfficer(locals);
		const channelId = String((await request.formData()).get('guildInfoChannel') ?? '');
		if (channelId && !/^\d{17,20}$/.test(channelId)) return fail(400, { error: 'Ungültiger Kanal' });
		const before = getGuildInfoChannel();
		setGuildInfoChannel(channelId || null);
		if (before !== (channelId || null)) audit(locals, 'feeds.update', { label: 'Gildennachricht', url: '/admin/feeds' }, { kanal: `${before ?? '—'} → ${channelId || '—'}` });
		return { guildInfoSaved: true };
	},
	test: async ({ locals, request }) => {
		requireOfficer(locals);
		const index = Number((await request.formData()).get('index'));
		const feed = getFeeds().feeds[index];
		if (!feed) return fail(400, { error: 'Feed nicht gefunden: zuerst speichern.' });
		try {
			const title = await postLatest(feed);
			return { tested: title };
		} catch (e) {
			return fail(400, { error: e instanceof Error ? e.message : 'Test fehlgeschlagen' });
		}
	}
};
