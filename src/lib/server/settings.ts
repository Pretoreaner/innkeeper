import { randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { env } from '$env/dynamic/private';
import { ROLES } from '$lib/roles';
import { CLASSES, SERVER_TYPES } from '$lib/game/forever';
import { AMBITIONS } from '$lib/guild';
import { NEED_LEVELS, isNeedKey, needsFromLegacy, wantedFromNeeds, type Needs } from '$lib/recruitment-needs';
import { db, schema } from './db';
import { LOCALE } from '$lib/lang';

// Réglages de l'instance stockés en base (table `settings`), modifiables depuis
// l'interface. Un seul processus Node : un cache mémoire invalidé à l'écriture suffit.

export { DEFAULT_ACCENTS } from '$lib/guild';

const isTimeZone = (tz: string) => {
	try {
		new Intl.DateTimeFormat(LOCALE.bcp47, { timeZone: tz });
		return true;
	} catch {
		return false;
	}
};

export const guildSchema = z.object({
	name: z.string().trim().min(2, 'Name zu kurz').max(60),
	faction: z.enum(['alliance', 'horde', 'both'], 'Ungültige Fraktion'),
	// Type de serveur Forever (JcJ, JcE…). Null pour les profils enregistrés avant ce réglage ;
	// le formulaire l'exige à la prochaine modification.
	serverType: z.enum(SERVER_TYPES, 'Ungültiger Servertyp').nullable().default(null),
	tagline: z.string().trim().max(140).default(''),
	description: z.string().trim().max(5000).default(''),
	ambitions: z.array(z.enum(AMBITIONS)).default([]),
	schedule: z.string().trim().max(1000).default(''),
	recruitment: z
		.object({
			open: z.boolean(),
			// Besoins spé par spé (clé classe.spé.rôle). Absent dans les profils enregistrés avant :
			// déduit des classes et rôles cochés à l'époque.
			needs: z.record(z.string().refine(isNeedKey, 'Unbekannte Spezialisierung'), z.enum(NEED_LEVELS)).optional(),
			// Déduits des besoins à l'enregistrement : servent aux statistiques.
			classes: z.array(z.string().refine((c) => CLASSES.some((k) => k.id === c))),
			roles: z.array(z.enum(ROLES)),
			text: z.string().trim().max(2000)
		})
		.transform((r) => {
			const needs: Needs = r.needs ?? needsFromLegacy(r.classes, r.roles);
			return { ...r, needs, ...wantedFromNeeds(needs) };
		})
		.default({ open: false, needs: {}, classes: [], roles: [], text: '' }),
	accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Ungültige Farbe (Format #rrggbb)'),
	timezone: z.string().refine(isTimeZone, 'Unbekannte Zeitzone').default('Europe/Berlin'),
	// Lien d'invitation public vers le serveur Discord, affiché sur l'accueil.
	discordInvite: z
		.string()
		.trim()
		.refine((v) => v === '' || /^https:\/\/(discord\.gg|discord\.com\/invite)\/[\w-]+$/.test(v), 'Link erwartet: https://discord.gg/…')
		.default(''),
	// Répartition anonyme (joueurs, rôles, classes) visible sans connexion.
	publicStats: z.boolean().default(true),
	// Logo et nom affichés par-dessus la bannière (à désactiver si l'image les contient déjà).
	bannerTitle: z.boolean().default(true),
	// Noms des fichiers envoyés (dossier uploads), ou null.
	logo: z.string().nullable().default(null),
	banner: z.string().nullable().default(null)
});
export type GuildProfile = z.output<typeof guildSchema>;

export const discordSchema = z.object({
	clientId: z.string().trim().regex(/^\d{17,20}$/, 'Ungültige Anwendungs-ID'),
	clientSecret: z.string().trim().min(16, 'Ungültiges Client-Secret'),
	guildId: z.string().trim().regex(/^\d{17,20}$/, 'Ungültige Server-ID'),
	botToken: z.string().trim().nullable().default(null)
});
export type DiscordSettings = z.output<typeof discordSchema>;

export const accessSchema = z.object({
	// all-members : tout membre du serveur Discord ; mapped-roles : seulement les rôles associés.
	mode: z.enum(['all-members', 'mapped-roles'])
});
export type AccessSettings = z.output<typeof accessSchema>;

export const DEFAULT_QUESTIONS = [
	'Welche Erfahrung hast du mit World of Warcraft?',
	'Wann hast du Zeit zum Spielen?',
	"Was motiviert dich, der Gilde beizutreten?",
	'Wie hast du die Gilde gefunden?'
];

// Identifiant Discord facultatif : chaîne vide (formulaire) ou null (relu en base) = aucun.
const discordId = z.preprocess(
	(v) => (typeof v === 'string' ? v.trim() || null : (v ?? null)),
	z.string().regex(/^\d{17,20}$/, 'Ungültige Discord-ID').nullable()
);

export const recruitmentSchema = z.object({
	// Rôle donné par le bot à l'acceptation (le rôle des nouveaux membres).
	arrivalRoleId: discordId.default(null),
	// Salon des officiers où le bot annonce les candidatures, et rôle à mentionner.
	notifyChannelId: discordId.default(null),
	mentionRoleId: discordId.default(null),
	// Salon vers lequel pointent les invitations des candidats acceptés.
	inviteChannelId: discordId.default(null),
	reapplyDays: z.coerce.number().int().min(0).max(365).default(30),
	// Ancienneté dans le rôle d'arrivée au-delà de laquelle les officiers sont invités à revoir le membre.
	reviewDays: z.coerce.number().int().min(7).max(730).default(90),
	// Départ de la guilde : le bot retire les rôles de membre (si coché) et donne ce rôle (facultatif).
	demoteFormer: z.boolean().default(false),
	formerRoleId: discordId.default(null),
	questions: z.array(z.string().trim().min(3).max(200)).max(15).default(DEFAULT_QUESTIONS)
});
export type RecruitmentSettings = z.output<typeof recruitmentSchema>;

// Activité en jeu : jours sans connexion au-delà desquels un joueur n'est plus « actif », puis « inactif ».
export const activitySchema = z
	.object({
		activeDays: z.coerce.number().int().min(1, 'Mindestens 1 Tag.').max(180, 'Höchstens 180 Tage.').default(7),
		quietDays: z.coerce.number().int().min(2, 'Mindestens 2 Tage.').max(365, 'Höchstens 365 Tage.').default(21)
	})
	.refine((t) => t.quietDays > t.activeDays, 'Die zweite Schwelle muss größer als die erste sein.');

export const raidHelperSchema = z.object({
	// Clé API du serveur (commande /apikey de Raid-Helper, réservée aux admins Discord).
	apiKey: z.string().trim().min(10, 'Ungültiger API-Schlüssel').nullable().default(null),
	// Salon des sorties officielles, quand le modèle n'en précise pas.
	defaultChannelId: discordId.default(null),
	// Salon des sorties proposées par les membres ; vide = les membres ne peuvent pas proposer.
	memberChannelId: discordId.default(null),
	// Événement Discord en plus (liste des événements du serveur) : sorties officielles
	// seulement, et Raid-Helper doit avoir la permission « Gérer les événements ».
	discordEvents: z.boolean().default(false)
});
export type RaidHelperSettings = z.output<typeof raidHelperSchema>;

// Commandes de craft : salon où le bot les annonce (aucun : elles restent sur le site).
export const craftSchema = z.object({
	channelId: discordId.default(null),
	// Hôtel des ventes dont Battle.net donne les prix : type de règles (JcE, JcJ…) et numéro de l'HV.
	auctionRuleset: z.coerce.number().int().positive().nullable().default(null),
	auctionHouse: z.coerce.number().int().positive().nullable().default(null)
});
export type CraftSettings = z.output<typeof craftSchema>;

const cache = new Map<string, unknown>();

function read<T>(key: string): T | undefined {
	if (cache.has(key)) return cache.get(key) as T | undefined;
	const row = db().select().from(schema.settings).where(eq(schema.settings.key, key)).get();
	const value = row?.value as T | undefined;
	cache.set(key, value);
	return value;
}

function write(key: string, value: unknown) {
	db()
		.insert(schema.settings)
		.values({ key, value })
		.onConflictDoUpdate({ target: schema.settings.key, set: { value, updatedAt: new Date() } })
		.run();
	cache.set(key, value);
}

// Les champs ajoutés après l'installation prennent leur valeur par défaut.
export function getGuild(): GuildProfile | null {
	const raw = read<GuildProfile>('guild');
	if (!raw) return null;
	const parsed = guildSchema.safeParse(raw);
	return parsed.success ? parsed.data : raw;
}
export const setGuild = (profile: z.input<typeof guildSchema>) => write('guild', profile);

export const getDiscord = () => read<DiscordSettings>('discord') ?? null;
export const setDiscord = (settings: DiscordSettings) => write('discord', settings);

// Un réglage enregistré devenu invalide ne doit pas casser le site : valeurs par défaut.
export function getRecruitment(): RecruitmentSettings {
	const parsed = recruitmentSchema.safeParse(read('recruitment') ?? {});
	return parsed.success ? parsed.data : recruitmentSchema.parse({});
}
export const setRecruitment = (settings: RecruitmentSettings) => write('recruitment', settings);

export function getActivity() {
	const parsed = activitySchema.safeParse(read('activity') ?? {});
	return parsed.success ? parsed.data : activitySchema.parse({});
}
export const setActivity = (settings: z.output<typeof activitySchema>) => write('activity', settings);

export function getRaidHelper(): RaidHelperSettings {
	const parsed = raidHelperSchema.safeParse(read('raidhelper') ?? {});
	return parsed.success ? parsed.data : raidHelperSchema.parse({});
}
export const setRaidHelper = (settings: RaidHelperSettings) => write('raidhelper', settings);

export function getCrafts(): CraftSettings {
	const parsed = craftSchema.safeParse(read('crafts') ?? {});
	return parsed.success ? parsed.data : craftSchema.parse({});
}
export const setCrafts = (settings: CraftSettings) => write('crafts', settings);

/** Dernière lecture des prix de l'hôtel des ventes (dates en millisecondes). */
export interface AuctionStatus {
	at: number;
	ok: boolean;
	message: string;
}
export const getAuctionStatus = () => read<AuctionStatus>('auctionStatus') ?? null;
export const setAuctionStatus = (status: AuctionStatus) => write('auctionStatus', status);

/** Prix unitaires (pc) des composants vendus par les marchands, lus une fois sur Battle.net. */
export const getVendorPrices = () => read<Record<number, number>>('vendorPrices') ?? {};
export const setVendorPrices = (prices: Record<number, number>) => write('vendorPrices', prices);

/** Noms français des composants exportés sans nom (objet jamais affiché en jeu), lus sur Battle.net. */
export const getItemNames = () => read<Record<number, string>>('itemNames') ?? {};
export const setItemNames = (names: Record<number, string>) => write('itemNames', names);

// Preisabfrage im Discord (price-check.ts): Kanal und Preisverlauf des Auktionshauses.
export const getPriceChannel = () => read<string>('priceChannel') || null;
export const setPriceChannel = (channelId: string | null) => write('priceChannel', channelId ?? '');
export interface AuctionStats {
	at: number;
	/** Je Gegenstand: [Tiefstpreis, Marktpreis, Ø aller Einheiten, Höchstpreis, Menge]. */
	current: Record<number, [number, number, number, number, number]>;
	/** Je Tag (UTC): [Tiefstpreis, Summe der Marktpreise, Anzahl Lesungen, Höchstpreis]. */
	days: { day: number; items: Record<number, [number, number, number, number]> }[];
}
export const getAuctionStats = () => read<AuctionStats>('auctionStats') ?? null;
export const setAuctionStats = (stats: AuctionStats) => write('auctionStats', stats);

// Preise aus dem Addon Auctionator (auctionator.ts), je Realm des Spiels („PvE Horde“).
/** [letzter Tiefstpreis, Auctionator-Tag des letzten Scans, Tiefst (7 Tage), Höchst (7 Tage), Ø Tagestief (7 Tage), Angebote, Tage mit Angebot]. */
export type AuctionatorItem = [number, number, number, number, number, number, number];
export interface AuctionatorData {
	/** Prüfsumme der zuletzt übernommenen Datei: dieselbe Datei wird nicht zweimal gelesen. */
	hash?: string;
	realms: Record<string, { at: number; by: string; scanDay: number; items: Record<number, AuctionatorItem> }>;
}
export const getAuctionator = () => read<AuctionatorData>('auctionator') ?? { realms: {} };
export const setAuctionator = (data: AuctionatorData) => write('auctionator', data);
/** Von Hand gewählter Realm; leer: automatisch (auctionator.ts, activeRealm). */
export const getAuctionatorRealm = () => read<string>('auctionatorRealm') || null;
export const setAuctionatorRealm = (realm: string | null) => write('auctionatorRealm', realm ?? '');

// Charte et règlement de la guilde : page publique /charte, à accepter pour postuler.
export const charterSchema = z.object({
	text: z.string().trim().max(20_000, 'Gildenregeln zu lang (höchstens 20.000 Zeichen)'),
	// Dernière modification (millisecondes) et son auteur, affichés sous la charte.
	updatedAt: z.number().nullable().default(null),
	updatedBy: z.string().nullable().default(null)
});
export type Charter = z.output<typeof charterSchema>;
export function getCharter(): Charter | null {
	const parsed = charterSchema.safeParse(read('charter') ?? {});
	return parsed.success && parsed.data.text ? parsed.data : null;
}
export const setCharter = (charter: Charter) => write('charter', charter);

// Images des sorties envoyées par la guilde : clé (`instance:<id>` ou `activity:<id>`) → fichier.
export const getActivityImages = () => read<Record<string, string>>('activityImages') ?? {};
export const setActivityImages = (images: Record<string, string>) => write('activityImages', images);

// Icônes de classe envoyées par la guilde : identifiant de classe → fichier dans uploads/.
export const getClassIcons = () => read<Record<string, string>>('classIcons') ?? {};
export const setClassIcons = (icons: Record<string, string>) => write('classIcons', icons);

// Dernier import du registre de guilde (addon InnkeeperSync) : sert à dire si un perso
// a été vu en jeu. Dates en secondes Unix.
export interface GameImportInfo {
	appliedAt: number;
	exportedAt: number;
	rosterSize: number;
}
export const getGameImport = () => read<GameImportInfo>('gameImport') ?? null;
export const setGameImport = (info: GameImportInfo) => write('gameImport', info);

/** Dernier registre de guilde appliqué (application InnkeeperSync ou dépôt manuel), pour Admin → Import du jeu. */
export interface GameRosterInfo {
	appliedAt: number;
	exportedAt: number;
	by: string | null;
	via: 'sync' | 'manual' | 'battlenet';
	roster: { name: string; level: number; class: string | null; rank: string | null; rankIndex?: number | null }[];
}
// Bulles Wowhead au survol des recettes : script de Wowhead chargé chez chaque visiteur, donc
// désactivé tant que la guilde ne le choisit pas (Admin → Guilde, mention dans Confidentialité).
export const getWowheadTooltips = () => read<boolean>('wowheadTooltips') ?? false;
export const setWowheadTooltips = (on: boolean) => write('wowheadTooltips', on);

// Notizen und Zone aus dem Gildenfenster (Addon ab 1.5.0), getrennt vom Verzeichnis: Battle.net
// ersetzt das Verzeichnis alle 3 Stunden, kennt aber keine Notizen. Schlüssel: nameKey.
export interface GameRosterExtras {
	/** Zeitpunkt des Exports (Sekunden). */
	at: number;
	by: string | null;
	/** Zeitpunkt der letzten Offiziersnotizen (Sekunden), null: noch nie. */
	officerAt: number | null;
	members: Record<string, { note?: string; officerNote?: string; zone?: string }>;
}
export const getGameRosterExtras = () => read<GameRosterExtras>('gameRosterExtras') ?? null;
export const setGameRosterExtras = (extras: GameRosterExtras) => write('gameRosterExtras', extras);

// Nachricht des Tages und Gildeninformationen aus dem Spiel (guild-info.ts).
export interface GuildInfo {
	motd: string | null;
	info: string | null;
	/** Zeitpunkt des Exports (Sekunden). */
	at: number;
	by: string | null;
}
export const getGuildInfo = () => read<GuildInfo>('guildInfo') ?? null;
export const setGuildInfo = (info: GuildInfo) => write('guildInfo', info);
/** Discord-Kanal für Änderungen der Gildennachricht; leer: aus. */
export const getGuildInfoChannel = () => read<string>('guildInfoChannel') || null;
export const setGuildInfoChannel = (channelId: string | null) => write('guildInfoChannel', channelId ?? '');

export const getGameRoster = () => read<GameRosterInfo>('gameRoster') ?? null;
export const setGameRoster = (info: GameRosterInfo) => write('gameRoster', info);

/** Dernier relevé de la banque de guilde (addon InnkeeperSync). Dates en secondes, or en pièces de cuivre. */
export interface GuildBankInfo {
	at: number;
	by: string | null;
	money: number | null;
	nextTabCost: number | null;
	tabs: { name: string; items: { id: number; name?: string | null; count: number; quality?: number | null; class?: number | null }[] }[];
}
export const getGuildBank = () => read<GuildBankInfo>('guildBank') ?? null;
export const setGuildBank = (info: GuildBankInfo) => write('guildBank', info);

// Noms des rangs de la guilde par numéro (0 = chef de guilde), appris des exports de l'addon :
// Battle.net ne donne que le numéro.
export const getGameRanks = () => read<Record<string, string>>('gameRanks') ?? {};
export const setGameRanks = (ranks: Record<string, string>) => write('gameRanks', ranks);

// Discord-Rolle je Gildenrang (Rangnummer → Rollen-ID): der Bot vergibt sie nach jedem Abgleich.
export const getRankRoles = () => read<Record<string, string>>('rankRoles') ?? {};
export const setRankRoles = (map: Record<string, string>) => write('rankRoles', map);
// Rolle für verknüpfte Konten, deren Charaktere nicht (mehr) in der Gilde im Spiel sind (z. B. „Gast“).
// Leerer Text statt null: Die Spalte „value“ erlaubt kein NULL.
export const getGuestRole = () => read<string>('guestRole') || null;
export const setGuestRole = (roleId: string | null) => write('guestRole', roleId ?? '');
// Rolle für jeden, der dem Discord-Server beitritt (auch ohne Anmeldung auf der Seite).
export const getJoinRole = () => read<string>('joinRole') || null;
export const setJoinRole = (roleId: string | null) => write('joinRole', roleId ?? '');
// Kanal, in dem der Bot jede seiner Änderungen protokolliert (bot.ts, logAction).
export const getBotLogChannel = () => read<string>('botLogChannel') || null;
export const setBotLogChannel = (channelId: string | null) => write('botLogChannel', channelId ?? '');
// Zuletzt registrierte Slash-Befehle (slash-commands.ts): nur bei Änderungen neu registrieren.
export interface SlashCommandsState {
	fingerprint: string;
	ok: boolean;
	message: string | null;
	at: number;
}
export const getSlashCommands = () => read<SlashCommandsState>('slashCommands') ?? null;
export const setSlashCommands = (state: SlashCommandsState) => write('slashCommands', state);
export interface RankRolesStatus {
	at: number;
	ok: boolean;
	message: string;
}
// Rang von Hand (Admin → Discord-Rollen), solange das Spiel noch den alten Rang meldet:
// Battle.net und das Verzeichnis hinken einer Beförderung oft Stunden hinterher.
// Schlüssel: Charakter-ID. `from`: Rang laut Spiel beim Setzen.
export interface RankOverride {
	rank: number;
	from: number | null;
	at: number;
	by: string;
}
// Dauerhafter Rang für Discord-Mitglieder ohne Konto auf der Seite (Admin → Discord-Rollen).
// Schlüssel: Discord-ID. Gilt, bis er aufgehoben wird oder das Konto auf der Seite verknüpft ist.
export interface DiscordRank {
	rank: number;
	name: string;
	at: number;
	by: string;
}
export const getDiscordRanks = () => read<Record<string, DiscordRank>>('discordRanks') ?? {};
export const setDiscordRanks = (map: Record<string, DiscordRank>) => write('discordRanks', map);
export const getRankOverrides = () => read<Record<string, RankOverride>>('rankOverrides') ?? {};
export const setRankOverrides = (map: Record<string, RankOverride>) => write('rankOverrides', map);
export const getRankRolesStatus = () => read<RankRolesStatus>('rankRolesStatus') ?? null;
export const setRankRolesStatus = (status: RankRolesStatus) => write('rankRolesStatus', status);

// API Battle.net : registre de guilde, niveaux, métiers et dernière connexion, sans addon.
// Client créé par la guilde sur develop.battle.net ; la clé secrète n'est jamais renvoyée au navigateur.
export const battlenetSchema = z.object({
	clientId: z.string().trim().min(20, 'Ungültige Client-ID').max(64).nullable().default(null),
	clientSecret: z.string().trim().min(20, 'Ungültiges Client-Secret').max(128).nullable().default(null),
	region: z.enum(['eu', 'us']).default('eu'),
	// Nom de la guilde dans l'adresse de l'Armurerie : « le-pacte-des-anciens ».
	guildSlug: z
		.string()
		.trim()
		.toLowerCase()
		.max(80)
		.regex(/^[\p{L}\p{N}-]*$/u, 'Gildenname wie in der Arsenal-Adresse erwartet: der-pakt-der-alten')
		.default('')
});
export type BattlenetSettings = z.output<typeof battlenetSchema>;
export function getBattlenet(): BattlenetSettings {
	const parsed = battlenetSchema.safeParse(read('battlenet') ?? {});
	return parsed.success ? parsed.data : battlenetSchema.parse({});
}
export const setBattlenet = (settings: BattlenetSettings) => write('battlenet', settings);

/** Résultat de la dernière synchronisation Battle.net (dates en millisecondes). */
export interface BattlenetStatus {
	at: number;
	ok: boolean;
	message: string;
}
export const getBattlenetStatus = () => read<BattlenetStatus>('battlenetStatus') ?? null;
export const setBattlenetStatus = (status: BattlenetStatus) => write('battlenetStatus', status);

// Base créée par le mode démo (INNKEEPER_DEMO=1) : sans cette marque, le mode démo refuse de démarrer.
export const getDemoMarker = () => read<{ seededAt: number }>('demo') ?? null;
export const setDemoMarker = () => write('demo', { seededAt: Date.now() });
// Sorties Raid-Helper simulées du mode démo (créées, modifiées et supprimées depuis le site).
export const getDemoEvents = <T>() => read<T[]>('demoEvents') ?? [];
export const setDemoEvents = <T>(events: T[]) => write('demoEvents', events);

export const getAccess = (): AccessSettings => read<AccessSettings>('access') ?? { mode: 'all-members' };
export const setAccess = (access: AccessSettings) => write('access', access);

/** L'installation est terminée dès que le profil de guilde existe. */
export const isSetupComplete = () => getGuild() !== null;

/** Secret des sessions : AUTH_SECRET s'il est fourni, sinon généré une fois et conservé en base. */
export function getAuthSecret(): string {
	if (env.AUTH_SECRET) return env.AUTH_SECRET;
	let secret = read<string>('authSecret');
	if (!secret) {
		secret = randomBytes(32).toString('base64');
		write('authSecret', secret);
	}
	return secret;
}

// Newsfeeds (RSS/Atom) → Discord-Kanal, siehe feeds.ts.
export const feedEntrySchema = z.object({
	url: z.string().trim().max(500),
	channelId: z.string().regex(/^\d{17,20}$/, 'Kanal wählen'),
	label: z.string().trim().max(60).default(''),
	enabled: z.boolean().default(true),
	// Feed aus der Wowhead-Auswahl (Thema + Sprache); null: frei eingegebene Adresse.
	wowhead: z.object({ topic: z.string(), lang: z.string() }).nullable().default(null)
});
export type FeedEntry = z.output<typeof feedEntrySchema>;
export const getFeeds = () => read<{ feeds: FeedEntry[] }>('feeds') ?? { feeds: [] };
export const setFeeds = (value: { feeds: FeedEntry[] }) => write('feeds', value);
/** Bereits gesehene Artikel je Feed-Adresse (neueste zuerst). */
export const getFeedSeen = () => read<Record<string, string[]>>('feedSeen') ?? {};
export const setFeedSeen = (value: Record<string, string[]>) => write('feedSeen', value);
export interface FeedStatus {
	at: number;
	ok: boolean;
	message: string;
}
export const getFeedStatuses = () => read<Record<string, FeedStatus>>('feedStatus') ?? {};
export const setFeedStatus = (url: string, status: FeedStatus) => write('feedStatus', { ...getFeedStatuses(), [url]: status });

// Angaben aus dem Arsenal je Gildenmitglied (Battle.net-Synchronisierung), für das Roster:
// Mitglieder ohne Eintrag auf der Seite erscheinen dort mit diesen Angaben.
export interface ArmoryInfo {
	at: number;
	/** Schlüssel: Name im Spiel (nameKey). */
	members: Record<
		string,
		{
			race: string | null;
			spec: string | null;
			itemLevel: number | null;
			achievements: number | null;
			lastLogin: number | null;
			/** Berufe laut Battle.net (ohne Rezepte), Namen in der Sprache der Installation. */
			professions?: { name: string; skillLine?: number; skill: number | null; secondary: boolean }[];
		}
	>;
}
export const getArmoryInfo = () => read<ArmoryInfo>('armoryInfo') ?? null;
export const setArmoryInfo = (info: ArmoryInfo) => write('armoryInfo', info);

// Serverstatus (realm-status.ts): Kanal für Meldungen, beobachtete Regeltypen (leer: alle) und
// zuletzt gesehene Zustände.
export interface RealmWatch {
	channelId: string;
	rulesets: number[];
}
export const getRealmWatch = () => read<RealmWatch>('realmWatch') ?? { channelId: '', rulesets: [] };
export const setRealmWatch = (watch: RealmWatch) => write('realmWatch', watch);
export interface RealmStatus {
	at: number;
	rulesets: Record<number, { up: boolean; since: number; pending: boolean | null }>;
}
export const getRealmStatus = () => read<RealmStatus>('realmStatus') ?? null;
export const setRealmStatus = (status: RealmStatus) => write('realmStatus', status);
