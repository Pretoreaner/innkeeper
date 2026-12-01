import { fail } from '@sveltejs/kit';
import { audit } from '$lib/server/audit';
import { BotError, botReady, textChannels } from '$lib/server/bot';
import { checkAllFeeds, feedUrl, fetchFeed, postLatest } from '$lib/server/feeds';
import { requireOfficer } from '$lib/server/guards';
import { feedEntrySchema, getFeeds, getFeedStatuses, setFeeds, type FeedEntry } from '$lib/server/settings';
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
	return { feeds, max: MAX_FEEDS, channels, channelsError, statuses: getFeedStatuses() };
};

/** Zeilen des Formulars (url-0, channel-0, label-0, enabled-0 …); leere Zeilen fallen weg. */
function readRows(form: FormData): { feeds: FeedEntry[] } | { error: string } {
	const feeds: FeedEntry[] = [];
	for (let i = 0; i < MAX_FEEDS; i++) {
		const url = String(form.get(`url-${i}`) ?? '').trim();
		if (!url) continue;
		const checkedUrl = feedUrl.safeParse(url);
		if (!checkedUrl.success) return { error: `Feed ${i + 1}: ${checkedUrl.error.issues[0].message}` };
		const entry = feedEntrySchema.safeParse({ url: checkedUrl.data, channelId: String(form.get(`channel-${i}`) ?? ''), label: String(form.get(`label-${i}`) ?? ''), enabled: form.get(`enabled-${i}`) === 'on' });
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
