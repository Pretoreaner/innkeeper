// Page « Addons » : ce que la guilde conseille. Libellés partagés entre serveur et navigateur.

export const ADDON_IMPORTANCES = ['essential', 'raid', 'recommended', 'useful', 'comfort'] as const;
export type AddonImportance = (typeof ADDON_IMPORTANCES)[number];

export const IMPORTANCE_INFO: Record<AddonImportance, { label: string; hint: string }> = {
	essential: { label: 'Unverzichtbar', hint: 'Von allen Mitgliedern zu installieren.' },
	raid: { label: 'Für Raids empfohlen', hint: 'Für Raids und anspruchsvolle Termine dringend empfohlen.' },
	recommended: { label: 'Empfohlen', hint: 'Wirklich nützlich, aber keine Pflicht.' },
	useful: { label: 'Nützlich', hint: 'Gut zu haben, je nachdem, was du im Spiel machst.' },
	comfort: { label: 'Komfort', hint: 'Geschmackssache.' }
};

export const ADDON_USAGES = ['guild', 'quests', 'dungeons', 'professions', 'interface', 'pvp', 'other'] as const;
export type AddonUsage = (typeof ADDON_USAGES)[number];

export const USAGE_LABELS: Record<AddonUsage, string> = {
	guild: 'Gilde',
	quests: 'Quests und Leveln',
	dungeons: 'Dungeons und Raids',
	professions: 'Berufe und Wirtschaft',
	interface: 'Interface und Komfort',
	pvp: 'PvP',
	other: 'Sonstiges'
};
