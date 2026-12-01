// Wowhead-Newsfeeds zur Auswahl (Admin → Newsfeeds): https://www.wowhead.com/{sprache}/news/rss/{thema}.
// Die Artikel selbst schreibt Wowhead meist auf Englisch; die Sprache bestimmt Links und Oberfläche.

export const WOWHEAD_TOPICS = [
	{ id: 'forever', label: 'WoW: Forever' },
	{ id: 'all-wow', label: 'Alle WoW-News' },
	{ id: 'retail', label: 'WoW Retail' },
	{ id: 'classic-series', label: 'WoW Classic (alle Versionen)' },
	{ id: 'all', label: 'Alle News (auch andere Blizzard-Spiele)' },
	{ id: 'diablo', label: 'Diablo' },
	{ id: 'other-blizzard-games', label: 'Andere Blizzard-Spiele' }
] as const;

export const WOWHEAD_LANGS = [
	{ id: 'de', label: 'Deutsch' },
	{ id: 'en', label: 'Englisch' },
	{ id: 'fr', label: 'Französisch' },
	{ id: 'es', label: 'Spanisch' },
	{ id: 'it', label: 'Italienisch' },
	{ id: 'pt', label: 'Portugiesisch' },
	{ id: 'ru', label: 'Russisch' },
	{ id: 'ko', label: 'Koreanisch' },
	{ id: 'cn', label: 'Chinesisch' }
] as const;

export const isWowheadTopic = (id: string) => WOWHEAD_TOPICS.some((t) => t.id === id);
export const isWowheadLang = (id: string) => WOWHEAD_LANGS.some((l) => l.id === id);

export function wowheadFeedUrl(topic: string, lang: string) {
	return `https://www.wowhead.com/${lang === 'en' ? '' : `${lang}/`}news/rss/${topic}`;
}

export const wowheadTopicLabel = (id: string) => WOWHEAD_TOPICS.find((t) => t.id === id)?.label ?? id;
