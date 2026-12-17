import { LOCALE } from '$lib/lang';
import { and, asc, count, eq, gt, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { getActivity, getInstance, officialImage } from '$lib/activities';
import { addMinutes, durationBetween } from '$lib/time';

export { addMinutes, durationBetween };
import { MAX_LEVEL, RAID_HELPER } from '$lib/game/forever';
import { remember } from './bounded';
import { db, schema } from './db';
import { BotError, botReady, postMessage, recentMessages, textChannels } from './bot';
import { sitePermission } from './permissions';
import { eventImage, fetchEvent, listUpcoming, RaidHelperError, type UpcomingEvent } from './raidhelper';
import { getDiscord, getRaidHelper } from './settings';

// Création de sorties : modèles préremplis et formulaire envoyé à Raid-Helper.

const { outingTemplates, outings, users } = schema;

export const WEEKDAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'] as const;

const optionalId = z.preprocess((v) => (typeof v === 'string' ? v.trim() || null : (v ?? null)), z.string().regex(/^\d{17,20}$/, 'Ungültiger Kanal').nullable());
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Ungültige Uhrzeit (HH:mm)');
const text = (max: number) =>
	z
		.string()
		.trim()
		.max(max)
		.transform((v) => v || null);

const activity = z.preprocess((v) => (typeof v === 'string' ? v || null : (v ?? null)), z.string().refine((v) => Boolean(getActivity(v)), 'Unbekannter Termintyp').nullable());
const instanceId = z.preprocess((v) => (typeof v === 'string' ? v || null : (v ?? null)), z.string().refine((v) => Boolean(getInstance(v)), 'Unbekannte Instanz').nullable());

/** L'instance doit correspondre au type (un donjon pour « Donjon », un raid pour « Raid »). */
const instanceMatches = (o: { activity: string | null; instanceId: string | null }) =>
	!o.instanceId || getActivity(o.activity)?.instances === getInstance(o.instanceId)?.kind;

export const templateSchema = z.object({
	name: z.string().trim().min(2, 'Name zu kurz').max(60),
	activity,
	instanceId,
	title: z.string().trim().min(2, 'Titel zu kurz').max(100),
	description: text(1500),
	channelId: optionalId,
	weekday: z.preprocess((v) => (v === '' || v == null ? null : Number(v)), z.number().int().min(1).max(7).nullable()),
	time: z.preprocess((v) => (v === '' || v == null ? null : v), time.nullable()),
	rosterId: z.preprocess((v) => (v === '' || v == null ? null : Number(v)), z.number().int().positive().nullable())
}).refine(instanceMatches, 'Diese Instanz passt nicht zum Termintyp');
export type TemplateInput = z.output<typeof templateSchema>;

export const listTemplates = () => db().select().from(outingTemplates).orderBy(asc(outingTemplates.name)).all();
export const getTemplate = (id: number) => db().select().from(outingTemplates).where(eq(outingTemplates.id, id)).get();
export const createTemplate = (values: TemplateInput) => Number(db().insert(outingTemplates).values(values).run().lastInsertRowid);
export const updateTemplate = (id: number, values: TemplateInput) => db().update(outingTemplates).set(values).where(eq(outingTemplates.id, id)).run();
export const deleteTemplate = (id: number) => db().delete(outingTemplates).where(eq(outingTemplates.id, id)).run();

/** Plus longue sortie acceptée : au-delà, c'est sûrement une erreur de saisie. */
export const MAX_DURATION_MINUTES = 12 * 60;

const endTime = time.refine((v) => Boolean(v), 'Ungültiges Ende');
const durationOk = (o: { time: string; endTime: string }) => durationBetween(o.time, o.endTime) <= MAX_DURATION_MINUTES;
const DURATION_ERROR = { message: `Ein Termin dauert höchstens ${MAX_DURATION_MINUTES / 60} Stunden: Prüfe das Ende.`, path: ['endTime'] };

/** Choix proposés pour fermer les inscriptions : heures avant le début. */
export const DEADLINE_CHOICES = [0, 1, 2, 6, 12, 24, 48] as const;
const deadline = z.preprocess((v) => (v === '' || v == null ? 0 : Number(v)), z.number().int().min(0, 'Fermeture invalide').max(168, 'Fermeture invalide'));

export const outingSchema = z.object({
	activity,
	instanceId,
	deadline,
	title: z.string().trim().min(2, 'Titel zu kurz').max(100),
	description: z.string().trim().max(1500).default(''),
	date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ungültiges Datum'),
	time,
	endTime,
	channelId: z.string().regex(/^\d{17,20}$/, 'Wähle einen Kanal'),
	leaderId: z.string().regex(/^\d{17,20}$/, 'Wähle einen Organisator')
})
	.refine(instanceMatches, 'Diese Instanz passt nicht zum Termintyp')
	.refine(durationOk, DURATION_ERROR);

/**
 * Réglages Raid-Helper d'une sortie selon son type et son instance : nombre de places
 * (taille de l'instance), durée, image. Sans type, on laisse les réglages du serveur.
 * Pas d'événement Discord sauf demande (sorties officielles, réglage de la guilde).
 * Toujours sans police décorative : Raid-Helper ne l'applique qu'aux titres courts, ce
 * qui rend les sorties incohérentes entre elles.
 */
export function advancedSettings(activityId: string | null, instance: string | null, imageUrl: string | null, discordEvent = false, duration: number | null = null, deadline = 0) {
	const a = getActivity(activityId);
	const limit = getInstance(instance)?.size ?? a?.limit;
	return {
		font_style: 'none',
		// Événement Discord en plus de l'événement Raid-Helper : seulement si la guilde l'a choisi.
		create_discordevent: discordEvent,
		...(limit ? { limit } : {}),
		// Durée en minutes : celle choisie (heure de fin), sinon celle du type de sortie.
		...(duration ? { duration } : a ? { duration: a.duration } : {}),
		// Fermeture des inscriptions, en heures avant le début (0 : au début de la sortie).
		...(deadline ? { deadline } : {}),
		...(imageUrl ? { image: imageUrl } : {})
	};
}

/**
 * Organisateurs possibles d'une sortie officielle : officiers et animateurs connus du site
 * (Raid-Helper exige un compte Discord).
 */
export function officers() {
	return db()
		.select({ id: users.discordId, name: users.displayName, roles: users.roles, inGuild: users.inGuild, leftAt: users.leftAt, instanceAdmin: users.instanceAdmin, outingLead: users.outingLead })
		.from(users)
		.orderBy(asc(users.displayName))
		.all()
		.filter((u) => {
			const permission = sitePermission(u);
			return permission === 'officer' || (permission === 'member' && u.outingLead);
		})
		.map(({ id, name }) => ({ id, name }));
}

// Animateurs des sorties officielles : des membres de confiance, désignés par les officiers, qui
// créent et gèrent les sorties officielles (raids compris) sans être officiers.

const isOfficerLocals = (locals: App.Locals) => Boolean(locals.admin || locals.user?.permission === 'officer');

/** Le joueur connecté est-il animateur des sorties officielles ? */
export function isOutingLead(locals: App.Locals) {
	if (!locals.user) return false;
	return Boolean(db().select({ lead: users.outingLead }).from(users).where(eq(users.discordId, locals.user.id)).get()?.lead);
}

/** Officier ou animateur : crée des sorties officielles et gère toutes les sorties officielles. */
export const canLeadOutings = (locals: App.Locals) => isOfficerLocals(locals) || isOutingLead(locals);

/** Animateurs actuels, et membres qui pourraient le devenir (pas officiers, toujours dans la guilde). */
export function outingLeadAccounts() {
	const rows = db()
		.select({ id: users.discordId, name: users.displayName, roles: users.roles, inGuild: users.inGuild, leftAt: users.leftAt, instanceAdmin: users.instanceAdmin, outingLead: users.outingLead })
		.from(users)
		.orderBy(asc(users.displayName))
		.all()
		.filter((u) => sitePermission(u) === 'member');
	return {
		leads: rows.filter((u) => u.outingLead).map(({ id, name }) => ({ id, name })),
		candidates: rows.filter((u) => !u.outingLead).map(({ id, name }) => ({ id, name }))
	};
}

export function setOutingLead(discordId: string, lead: boolean) {
	return db().update(users).set({ outingLead: lead }).where(eq(users.discordId, discordId)).returning({ name: users.displayName }).get();
}

/** Décalage (ms) du fuseau à un instant donné : heure locale affichée − UTC. */
function offset(instant: number, timeZone: string) {
	const parts = Object.fromEntries(
		new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
			.formatToParts(new Date(instant))
			.map((p) => [p.type, p.value])
	);
	return Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second) - instant;
}

/** Timestamp Unix (s) d'une date AAAA-MM-JJ et d'une heure HH:mm lues dans le fuseau donné. */
export function zonedToUnix(date: string, hhmm: string, timeZone: string) {
	const [y, m, d] = date.split('-').map(Number);
	const [h, min] = hhmm.split(':').map(Number);
	const wall = Date.UTC(y, m - 1, d, h, min);
	// Deux passes : le décalage peut changer autour d'un passage à l'heure d'été.
	let utc = wall - offset(wall, timeZone);
	utc = wall - offset(utc, timeZone);
	return Math.floor(utc / 1000);
}

/** Timestamp Unix (s) → date AAAA-MM-JJ et heure HH:mm dans le fuseau donné. */
export function unixToZoned(unix: number, timeZone: string) {
	const parts = Object.fromEntries(
		new Intl.DateTimeFormat('en-CA', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
			.formatToParts(new Date(unix * 1000))
			.map((p) => [p.type, p.value])
	);
	return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

/** Modification d'une sortie existante : ni type ni salon (Raid-Helper ne change pas les places a posteriori ici). */
export const outingEditSchema = z
	.object({
		title: z.string().trim().min(2, 'Titel zu kurz').max(100),
		description: z.string().trim().max(1500).default(''),
		date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ungültiges Datum'),
		time,
		endTime,
		deadline,
		leaderId: z.string().regex(/^\d{17,20}$/, 'Wähle einen Organisator')
	})
	.refine(durationOk, DURATION_ERROR);

/** Date du jour (AAAA-MM-JJ) dans le fuseau donné. */
export function today(timeZone: string, now = new Date()) {
	return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** Prochaine date (aujourd'hui compris) tombant le jour de semaine donné (1 = lundi). */
export function nextWeekday(weekday: number, timeZone: string, now = new Date()) {
	const [y, m, d] = today(timeZone, now).split('-').map(Number);
	const base = new Date(Date.UTC(y, m - 1, d));
	const current = ((base.getUTCDay() + 6) % 7) + 1;
	base.setUTCDate(base.getUTCDate() + ((weekday - current + 7) % 7));
	return base.toISOString().slice(0, 10);
}

/** AAAA-MM-JJ → JJ-MM-AAAA, le format de date de Raid-Helper. */
export const raidHelperDate = (date: string) => date.split('-').reverse().join('-');

let discovered: { at: number; events: UpcomingEvent[] } | null = null;
const DISCOVERY_TTL_MS = 5 * 60_000;
// Messages de bots qui ne sont pas des événements Raid-Helper : on ne les redemande jamais.
const notEvents = new Set<string>();

/**
 * Sorties à venir sans clé API : le bot parcourt les derniers messages des salons qu'il
 * voit. L'ID d'un événement Raid-Helper est celui de son message, lisible par l'API
 * publique sans clé.
 */
async function discoverWithBot(guildId: string): Promise<UpcomingEvent[]> {
	if (discovered && Date.now() - discovered.at < DISCOVERY_TTL_MS) return discovered.events;
	const channels = await textChannels();
	const ids = new Set<string>();
	// Cinq salons lus à la fois au plus : tous d'un coup, Discord répond 429 sur un serveur
	// qui a beaucoup de salons, et les sorties de ces salons manquaient sans le dire.
	const pending = [...channels];
	await Promise.all(
		Array.from({ length: 5 }, async () => {
			for (let ch = pending.shift(); ch; ch = pending.shift()) {
				try {
					for (const m of await recentMessages(ch.id)) if (m.author.bot && !notEvents.has(m.id)) ids.add(m.id);
				} catch (e) {
					// Salon que le bot ne peut pas lire : on l'ignore.
					if (!(e instanceof BotError)) throw e;
				}
			}
		})
	);

	const since = Date.now() / 1000 - 6 * 3600;
	const events: UpcomingEvent[] = [];
	const queue = [...ids];
	// Cinq lectures en parallèle au plus, pour ménager l'API de Raid-Helper.
	await Promise.all(
		Array.from({ length: 5 }, async () => {
			for (let id = queue.shift(); id; id = queue.shift()) {
				const e = await fetchEvent(id).catch(() => undefined);
				if (e === null) remember(notEvents, id, undefined, 5000);
				if (!e || e.serverId !== guildId || e.startTime < since) continue;
				events.push({
					id: e.id,
					title: e.displayTitle || e.title,
					startTime: e.startTime,
					endTime: e.endTime && e.endTime > e.startTime ? e.endTime : null,
					channelId: e.channelId ?? null,
					channelName: e.channelName ?? channels.find((c) => c.id === e.channelId)?.name ?? null,
					leaderName: e.leaderName ?? null,
					signUpCount: e.signUps.filter((s) => RAID_HELPER.roles[s.className]).length,
					image: eventImage(e)
				});
			}
		})
	);
	events.sort((a, b) => a.startTime - b.startTime);
	discovered = { at: Date.now(), events };
	return events;
}

/** Sorties à venir : par l'API Raid-Helper si la clé est configurée, sinon par le bot. */
export async function upcomingOutings(): Promise<{ events: UpcomingEvent[] | null; error: string | null; source: 'api' | 'bot' | null }> {
	const guildId = getDiscord()?.guildId;
	if (!guildId) return { events: null, error: null, source: null };
	const { apiKey } = getRaidHelper();
	try {
		if (apiKey) return { events: await listUpcoming(guildId, apiKey), error: null, source: 'api' };
		if (botReady()) return { events: await discoverWithBot(guildId), error: null, source: 'bot' };
		return { events: null, error: null, source: null };
	} catch (e) {
		const error = e instanceof RaidHelperError || e instanceof BotError ? e.message : 'Raid-Helper oder Discord antwortet nicht, versuche es gleich noch einmal.';
		return { events: null, error, source: apiKey ? 'api' : 'bot' };
	}
}

/** Après une création de sortie : la prochaine liste repart de zéro. */
export const forgetDiscovered = () => (discovered = null);

// Sorties officielles (officiers, salon officiel) et sorties proposées par les membres
// (salon dédié, organisées par leur créateur, sans raid ni événement Discord).

export type OutingKind = 'official' | 'member';

/** Sorties membres à venir par joueur : garde-fou contre le spam du salon. */
export const MAX_UPCOMING_MEMBER_OUTINGS = 3;

/** Activités qu'un membre peut proposer : tout sauf les raids, sorties officielles. */
export const memberActivityAllowed = (activity: string | null) => activity !== 'raid';

export function recordOuting(values: typeof outings.$inferInsert) {
	db().insert(outings).values(values).onConflictDoNothing().run();
}

export const getOuting = (eventId: string) => db().select().from(outings).where(eq(outings.eventId, eventId)).get();

export interface OutingRequirement {
	raid: boolean;
	/** Niveau d'entrée de l'instance ; null si elle n'est pas connue. */
	minLevel: number | null;
}

/**
 * Niveau demandé par une sortie créée depuis le site. Un événement créé directement sur Discord
 * n'a pas de type : aucun niveau n'est exigé.
 */
export function outingRequirement(eventId: string): OutingRequirement {
	const o = getOuting(eventId);
	const raid = o?.activity === 'raid';
	return { raid, minLevel: getInstance(o?.instanceId)?.levels[0] ?? (raid ? MAX_LEVEL : null) };
}

/** Type d'une sortie pour l'affichage : activité (son médaillon) et libellé, « Raid · Profondeurs des Saisons ». */
export interface OutingType {
	activity: string;
	label: string;
	/** Instance choisie (donjon ou raid), sinon null. */
	instanceId: string | null;
}

/**
 * Type des sorties créées depuis le site, par identifiant d'événement. Une sortie créée
 * directement dans Raid-Helper ou sur Discord n'en a pas : elle n'apparaît pas dans le résultat.
 */
export function outingTypes(eventIds: string[]): Record<string, OutingType> {
	if (!eventIds.length) return {};
	const rows = db()
		.select({ eventId: outings.eventId, activity: outings.activity, instanceId: outings.instanceId })
		.from(outings)
		.where(inArray(outings.eventId, eventIds))
		.all();
	return Object.fromEntries(
		rows.map((r) => {
			const activity = getActivity(r.activity);
			const label = [activity?.name ?? 'Sonstiges', getInstance(r.instanceId)?.name].filter(Boolean).join(' · ');
			return [r.eventId, { activity: activity?.id ?? 'other', label, instanceId: getInstance(r.instanceId)?.id ?? null }];
		})
	);
}

/**
 * Ajoute à chaque sortie son type (null pour une sortie créée hors du site). Une sortie sans
 * image dans Raid-Helper prend l'image officielle de son instance.
 */
export function withOutingTypes<T extends { id: string; image?: string | null }>(events: T[]): (T & { type: OutingType | null })[] {
	const types = outingTypes(events.map((e) => e.id));
	return events.map((e) => {
		const type = types[e.id] ?? null;
		return { ...e, ...('image' in e && !e.image ? { image: officialImage(type?.instanceId) } : {}), type };
	});
}

export const updateOutingRecord = (eventId: string, values: { title: string; startTime: Date }) =>
	db().update(outings).set(values).where(eq(outings.eventId, eventId)).run();

export const deleteOutingRecord = (eventId: string) => db().delete(outings).where(eq(outings.eventId, eventId)).run();

/** Sorties membres encore à venir proposées par ce joueur. */
export function upcomingMemberOutings(userId: string, now = new Date()) {
	return (
		db()
			.select({ n: count() })
			.from(outings)
			.where(and(eq(outings.createdBy, userId), eq(outings.kind, 'member'), gt(outings.startTime, now)))
			.get()?.n ?? 0
	);
}

/**
 * Officier, créateur de la sortie, ou animateur pour une sortie officielle (créée sur le site ou
 * directement sur Discord) : peut la modifier, la remanier et la supprimer.
 */
export function canManageOuting(locals: App.Locals, eventId: string) {
	if (isOfficerLocals(locals)) return true;
	if (!locals.user) return false;
	const outing = getOuting(eventId);
	if (outing?.createdBy === locals.user.id) return true;
	return outing?.kind !== 'member' && isOutingLead(locals);
}

/**
 * Prévient tout le monde d'une nouvelle sortie : le bot répond au message Raid-Helper (son ID est
 * celui de l'événement) avec @everyone, le titre, la date, les horaires et le lien du site.
 * Renvoie un message d'erreur, ou null. Une erreur ne remet jamais en cause la sortie créée.
 */
export async function announceOuting(o: { eventId: string; channelId: string; title: string; startTime: number; duration: number; kind: OutingKind; origin: string; timeZone: string }) {
	if (!botReady()) return 'der Bot ist nicht eingerichtet';
	const day = new Intl.DateTimeFormat(LOCALE.bcp47, { weekday: 'long', day: 'numeric', month: 'long', timeZone: o.timeZone }).format(new Date(o.startTime * 1000));
	const hour = new Intl.DateTimeFormat(LOCALE.bcp47, { hour: '2-digit', minute: '2-digit', timeZone: o.timeZone });
	const range = `${hour.format(new Date(o.startTime * 1000))} bis ${hour.format(new Date((o.startTime + o.duration * 60) * 1000))}`;
	const what = o.kind === 'member' ? 'Neuer Mitglieder-Termin' : 'Neuer Termin';
	const content = `@everyone ${what}: **${o.title}**, ${day} von ${range}. Anmeldung oben oder auf ${o.origin}/sorties/${o.eventId}`;
	try {
		await postMessage(o.channelId, { content, replyTo: o.eventId }, [], true);
		return null;
	} catch (e) {
		console.error('@everyone-Ankündigung fehlgeschlagen:', e instanceof Error ? e.message : e);
		return e instanceof BotError ? e.message : 'Discord antwortet nicht';
	}
}
