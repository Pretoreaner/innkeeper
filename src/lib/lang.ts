// Sprache dieser Installation. Sie wird beim Bauen festgelegt (Variable INNKEEPER_LANG, siehe
// src/i18n/README.md) und gilt für die ganze Seite und alle Discord-Nachrichten. Die Texte im
// Quellcode sind deutsch; für andere Sprachen ersetzt der Build sie anhand von src/i18n/<sprache>.json.
// Hier stehen nur die Angaben, die sich nicht als Text übersetzen lassen (Adressen, Codes).

declare const __INNKEEPER_LANG__: string | undefined;

interface LocaleSettings {
	/** BCP 47, für Datums- und Zahlenformate. */
	bcp47: string;
	/** Locale der Battle.net-API. */
	battlenet: string;
	/** Sprachpfad bei Wowhead (leer: Englisch) und Locale-Nummer der Wowhead-Tooltips. */
	wowhead: string;
	wowheadLocale: number;
	/** Sprachpfad im Arsenal von Blizzard. */
	armory: string;
}

export const LOCALES: Record<string, LocaleSettings> = {
	de: { bcp47: 'de-DE', battlenet: 'de_DE', wowhead: 'de', wowheadLocale: 3, armory: 'de-de' },
	fr: { bcp47: 'fr-FR', battlenet: 'fr_FR', wowhead: 'fr', wowheadLocale: 2, armory: 'fr-fr' },
	en: { bcp47: 'en-GB', battlenet: 'en_GB', wowhead: '', wowheadLocale: 0, armory: 'en-gb' },
	es: { bcp47: 'es-ES', battlenet: 'es_ES', wowhead: 'es', wowheadLocale: 6, armory: 'es-es' },
	it: { bcp47: 'it-IT', battlenet: 'it_IT', wowhead: 'it', wowheadLocale: 9, armory: 'it-it' }
};

const requested = typeof __INNKEEPER_LANG__ === 'string' ? __INNKEEPER_LANG__ : 'de';
export const LANG = requested in LOCALES ? requested : 'de';
export const LOCALE = LOCALES[LANG];
