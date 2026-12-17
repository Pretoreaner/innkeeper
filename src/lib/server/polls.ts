import { and, count, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { LOCALE } from '$lib/lang';
import { BotError, botReady, postMessage } from './bot';
import { db, schema } from './db';
import type { Poll, PollQuestion } from './db/schema';
import { zonedToUnix } from './outings';
import { sitePermission } from './permissions';

// Sondages de la guilde : les officiers les créent, chaque compte Discord membre y répond une fois
// et peut changer sa réponse jusqu'à la clôture. Les officiers voient qui a répondu quoi.

// Même limite par défaut dans PollEditor.svelte (bouton « Ajouter une question »).
export const MAX_QUESTIONS = 20;
export const MAX_OPTIONS = 12;
export const MAX_COMMENT = 500;

const trimmed = (max: number, label: string) =>
	z
		.string()
		.trim()
		.min(1, `${label}: bitte ausfüllen.`)
		.max(max, `${label}: höchstens ${max} Zeichen.`);

const questionInput = z
	.object({
		text: trimmed(200, 'Frage'),
		multiple: z.boolean().default(false),
		options: z.array(z.string().trim().max(100, 'Antwortmöglichkeit: höchstens 100 Zeichen.')).transform((list) => list.filter(Boolean))
	})
	.superRefine((q, ctx) => {
		if (q.options.length < 2) ctx.addIssue({ code: 'custom', message: `„${q.text}“: mindestens zwei Antwortmöglichkeiten angeben.` });
		if (q.options.length > MAX_OPTIONS) ctx.addIssue({ code: 'custom', message: `„${q.text}“: höchstens ${MAX_OPTIONS} Antwortmöglichkeiten.` });
		const seen = new Set(q.options.map((o) => o.toLowerCase()));
		if (seen.size !== q.options.length) ctx.addIssue({ code: 'custom', message: `„${q.text}“: Eine Antwortmöglichkeit kommt doppelt vor.` });
	});

export type QuestionInput = z.input<typeof questionInput>;

const questionsInput = z
	.array(questionInput)
	.min(1, 'Füge mindestens eine Frage hinzu.')
	.max(MAX_QUESTIONS, `Höchstens ${MAX_QUESTIONS} Fragen.`);

/** Questions saisies → questions enregistrées, avec des identifiants stables (q1, q1o1…). */
export function buildQuestions(input: z.output<typeof questionsInput>): PollQuestion[] {
	return input.map((q, i) => ({
		id: `q${i + 1}`,
		text: q.text,
		multiple: q.multiple,
		options: q.options.map((label, k) => ({ id: `q${i + 1}o${k + 1}`, label }))
	}));
}

export interface PollForm {
	title: string;
	description: string | null;
	questions: PollQuestion[] | null;
	allowComment: boolean;
	results: 'voters' | 'officers';
	closesAt: Date | null;
}

/**
 * Lit le formulaire de création ou de modification. Les questions arrivent en JSON (champ caché
 * rempli par l'éditeur de la page) ; `withQuestions: false` les ignore (sondage déjà répondu).
 */
export function parsePollForm(form: FormData, opts: { timeZone: string; withQuestions: boolean; now?: number }): { data: PollForm } | { error: string } {
	const title = trimmed(120, 'Titel').safeParse(String(form.get('title') ?? ''));
	if (!title.success) return { error: title.error.issues[0].message };
	const description = String(form.get('description') ?? '').trim();
	if (description.length > 2000) return { error: 'Beschreibung: höchstens 2.000 Zeichen.' };

	let questions: PollQuestion[] | null = null;
	if (opts.withQuestions) {
		let raw: unknown;
		try {
			raw = JSON.parse(String(form.get('questions') ?? '[]'));
		} catch {
			return { error: 'Fragen nicht lesbar, lade die Seite neu.' };
		}
		const parsed = questionsInput.safeParse(raw);
		if (!parsed.success) return { error: parsed.error.issues[0].message };
		questions = buildQuestions(parsed.data);
	}

	const results = form.get('results') === 'officers' ? 'officers' : 'voters';
	let closesAt: Date | null = null;
	const date = String(form.get('closeDate') ?? '');
	if (date) {
		if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: 'Ungültiges Enddatum.' };
		const time = String(form.get('closeTime') ?? '') || '23:59';
		if (!/^\d{2}:\d{2}$/.test(time)) return { error: 'Ungültige Enduhrzeit.' };
		closesAt = new Date(zonedToUnix(date, time, opts.timeZone) * 1000);
		if (closesAt.getTime() <= (opts.now ?? Date.now())) return { error: 'Das Enddatum liegt bereits in der Vergangenheit.' };
	}
	return { data: { title: title.data, description: description || null, questions, allowComment: form.get('allowComment') === 'on', results, closesAt } };
}

/** Brouillon : pas encore publié, visible des seuls officiers. */
export const isDraft = (poll: Pick<Poll, 'publishedAt'>) => !poll.publishedAt;

/** Ouvert : publié, pas fermé à la main, et date de clôture (s'il y en a une) pas encore atteinte. */
export const isOpen = (poll: Pick<Poll, 'closedAt' | 'closesAt' | 'publishedAt'>, now = Date.now()) =>
	!isDraft(poll) && !poll.closedAt && (!poll.closesAt || poll.closesAt.getTime() > now);

export function createPoll(data: PollForm & { questions: PollQuestion[] }, author: { id: string; name: string }, o: { draft?: boolean } = {}) {
	return db()
		.insert(schema.polls)
		.values({ ...data, createdBy: author.id, createdByName: author.name, publishedAt: o.draft ? null : new Date() })
		.returning()
		.get();
}

/** Publie un brouillon : il apparaît sur l'accueil des membres, qui peuvent répondre. */
export function publishPoll(poll: Poll) {
	if (!isDraft(poll)) return { error: 'Diese Umfrage ist bereits veröffentlicht.' } as const;
	if (poll.closesAt && poll.closesAt.getTime() <= Date.now()) return { error: 'Das Enddatum liegt bereits in der Vergangenheit: Ändere es vor dem Veröffentlichen.' } as const;
	const published = db().update(schema.polls).set({ publishedAt: new Date(), updatedAt: new Date() }).where(eq(schema.polls.id, poll.id)).returning().get();
	return { poll: published } as const;
}

export const getPoll = (id: number) => (Number.isInteger(id) ? db().select().from(schema.polls).where(eq(schema.polls.id, id)).get() : undefined);

export const responseCount = (pollId: number) =>
	db().select({ n: count() }).from(schema.pollResponses).where(eq(schema.pollResponses.pollId, pollId)).get()?.n ?? 0;

/** Modifie un sondage ; ses questions ne changent plus dès qu'il a une réponse. */
export function updatePoll(poll: Poll, data: PollForm) {
	const locked = responseCount(poll.id) > 0;
	return db()
		.update(schema.polls)
		.set({
			title: data.title,
			description: data.description,
			allowComment: data.allowComment,
			results: data.results,
			closesAt: data.closesAt,
			...(data.questions && !locked ? { questions: data.questions } : {}),
			updatedAt: new Date()
		})
		.where(eq(schema.polls.id, poll.id))
		.returning()
		.get();
}

/** Ferme tout de suite, ou rouvre (une date de clôture passée est alors retirée). */
export function setClosed(poll: Poll, closed: boolean) {
	const reopenPast = !closed && poll.closesAt && poll.closesAt.getTime() <= Date.now();
	return db()
		.update(schema.polls)
		.set({ closedAt: closed ? new Date() : null, ...(reopenPast ? { closesAt: null } : {}), updatedAt: new Date() })
		.where(eq(schema.polls.id, poll.id))
		.returning()
		.get();
}

export const deletePoll = (id: number) => db().delete(schema.polls).where(eq(schema.polls.id, id)).run().changes > 0;

export const getResponse = (pollId: number, userId: string) =>
	db()
		.select()
		.from(schema.pollResponses)
		.where(and(eq(schema.pollResponses.pollId, pollId), eq(schema.pollResponses.userId, userId)))
		.get();

/**
 * Enregistre (ou remplace) la réponse d'un joueur. Chaque question demande au moins un choix,
 * un seul pour une question à choix unique, parmi les réponses proposées.
 */
export function saveResponse(poll: Poll, userId: string, form: FormData) {
	if (isDraft(poll)) return { error: 'Diese Umfrage ist ein Entwurf: Antworten sind erst nach der Veröffentlichung möglich.' };
	if (!isOpen(poll)) return { error: 'Diese Umfrage ist beendet: Antworten können nicht mehr geändert werden.' };
	const answers: Record<string, string[]> = {};
	for (const q of poll.questions) {
		const valid = new Set(q.options.map((o) => o.id));
		const chosen = [...new Set(form.getAll(q.id).map(String))];
		if (chosen.length === 0) return { error: `Beantworte „${q.text}“.` };
		if (chosen.some((c) => !valid.has(c))) return { error: `Unbekannte Antwort bei „${q.text}“.` };
		if (!q.multiple && chosen.length > 1) return { error: `Nur eine Antwort bei „${q.text}“.` };
		answers[q.id] = q.options.filter((o) => chosen.includes(o.id)).map((o) => o.id);
	}
	const raw = poll.allowComment ? String(form.get('comment') ?? '').trim() : '';
	if (raw.length > MAX_COMMENT) return { error: `Kommentar: höchstens ${MAX_COMMENT} Zeichen.` };
	const comment = raw || null;
	const existing = getResponse(poll.id, userId);
	if (existing) {
		db()
			.update(schema.pollResponses)
			.set({ answers, comment, updatedAt: new Date() })
			.where(and(eq(schema.pollResponses.pollId, poll.id), eq(schema.pollResponses.userId, userId)))
			.run();
	} else {
		db().insert(schema.pollResponses).values({ pollId: poll.id, userId, answers, comment }).run();
	}
	return { error: null, updated: Boolean(existing) };
}

export function withdrawResponse(poll: Poll, userId: string) {
	if (!isOpen(poll)) return { error: 'Diese Umfrage ist beendet: Antworten können nicht mehr geändert werden.' };
	db()
		.delete(schema.pollResponses)
		.where(and(eq(schema.pollResponses.pollId, poll.id), eq(schema.pollResponses.userId, userId)))
		.run();
	return { error: null };
}

/** Réponses avec le nom des joueurs, les plus récentes d'abord. */
export function listResponses(pollId: number) {
	return db()
		.select({ userId: schema.pollResponses.userId, name: schema.users.displayName, answers: schema.pollResponses.answers, comment: schema.pollResponses.comment, updatedAt: schema.pollResponses.updatedAt })
		.from(schema.pollResponses)
		.innerJoin(schema.users, eq(schema.users.discordId, schema.pollResponses.userId))
		.where(eq(schema.pollResponses.pollId, pollId))
		.orderBy(desc(schema.pollResponses.updatedAt))
		.all();
}

/** Décompte par réponse proposée, avec le nombre de votants. */
export function tally(poll: Poll, responses: { answers: Record<string, string[]> }[]) {
	return {
		voters: responses.length,
		questions: poll.questions.map((q) => ({
			...q,
			options: q.options.map((o) => ({ ...o, count: responses.filter((r) => r.answers[q.id]?.includes(o.id)).length }))
		}))
	};
}

/** Membres de la guilde (comptes du site avec accès) qui n'ont pas encore répondu. */
export function nonRespondents(pollId: number) {
	const answered = new Set(
		db()
			.select({ userId: schema.pollResponses.userId })
			.from(schema.pollResponses)
			.where(eq(schema.pollResponses.pollId, pollId))
			.all()
			.map((r) => r.userId)
	);
	return voters()
		.filter((u) => !answered.has(u.id))
		.map(({ id, name }) => ({ id, name }));
}

/** Comptes qui peuvent répondre : présents sur le serveur avec un accès au site. */
function voters() {
	return db()
		.select({ id: schema.users.discordId, name: schema.users.displayName, roles: schema.users.roles, inGuild: schema.users.inGuild, leftAt: schema.users.leftAt, instanceAdmin: schema.users.instanceAdmin })
		.from(schema.users)
		.all()
		.filter((u) => u.inGuild && sitePermission(u))
		.sort((a, b) => a.name.localeCompare(b.name, LOCALE.bcp47));
}

/** Sondages, les plus récents d'abord, avec leur nombre de réponses et celle du joueur. */
export function listPolls(userId: string | null) {
	const polls = db().select().from(schema.polls).orderBy(desc(schema.polls.createdAt), desc(schema.polls.id)).all();
	const mine = new Set(
		userId
			? db()
					.select({ pollId: schema.pollResponses.pollId })
					.from(schema.pollResponses)
					.where(eq(schema.pollResponses.userId, userId))
					.all()
					.map((r) => r.pollId)
			: []
	);
	return polls.map((p) => ({ ...p, draft: isDraft(p), open: isOpen(p), answered: mine.has(p.id), responses: responseCount(p.id) }));
}

/**
 * Sondages ouverts mis en avant sur l'accueil : ceux sans réponse du joueur d'abord, puis par
 * clôture la plus proche. Pas de lien dans le menu : un sondage ne sert que quelques fois par an.
 */
export function homePolls(userId: string) {
	return listPolls(userId)
		.filter((p) => p.open)
		.sort((a, b) => Number(a.answered) - Number(b.answered) || (a.closesAt?.getTime() ?? Infinity) - (b.closesAt?.getTime() ?? Infinity))
		.map((p) => ({ id: p.id, title: p.title, closesAt: p.closesAt, answered: p.answered, visibleResults: p.results === 'voters' }));
}

/** Les résultats sont-ils visibles ? Officiers toujours ; sinon après avoir répondu ou à la clôture. */
export const canSeeResults = (poll: Poll, viewer: { officer: boolean; answered: boolean }) =>
	viewer.officer || (poll.results === 'voters' && (viewer.answered || !isOpen(poll)));

/**
 * Annonce le sondage sur Discord (avec @everyone si demandé) et garde l'identifiant du message.
 * Renvoie un message d'erreur, ou null ; une erreur ne remet jamais en cause le sondage créé.
 */
export async function announcePoll(poll: Poll, o: { channelId: string; everyone: boolean; origin: string; timeZone: string }) {
	if (!botReady()) return 'der Bot ist nicht eingerichtet';
	const until = poll.closesAt
		? `, bis ${new Intl.DateTimeFormat(LOCALE.bcp47, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: o.timeZone }).format(poll.closesAt)}`
		: '';
	const content = `${o.everyone ? '@everyone ' : ''}Neue Umfrage: **${poll.title}**. Antworte auf ${o.origin}/sondages/${poll.id}${until}. Solange sie offen ist, kannst du deine Antwort noch ändern.`;
	try {
		const messageId = await postMessage(o.channelId, { content }, [], o.everyone);
		db().update(schema.polls).set({ discordChannelId: o.channelId, discordMessageId: messageId }).where(eq(schema.polls.id, poll.id)).run();
		return null;
	} catch (e) {
		console.error('Ankündigung der Umfrage fehlgeschlagen:', e instanceof Error ? e.message : e);
		return e instanceof BotError ? e.message : 'Discord antwortet nicht';
	}
}

/** Champ CSV : entre guillemets dès qu'il contient un séparateur, un guillemet ou un retour à la ligne. */
const csvField = (v: string) => (/[;"\r\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v);

/**
 * Réponses d'un sondage en CSV pour un tableur : séparateur « ; » et BOM UTF-8 (Excel en français),
 * une ligne par membre, une colonne par question (réponses multiples séparées par « , »).
 */
export function pollCsv(poll: Poll, timeZone: string) {
	const date = new Intl.DateTimeFormat(LOCALE.bcp47, { dateStyle: 'short', timeStyle: 'short', timeZone });
	const label = (q: PollQuestion, id: string) => q.options.find((o) => o.id === id)?.label ?? '?';
	const header = ['Mitglied', ...poll.questions.map((q) => q.text), ...(poll.allowComment ? ['Kommentar'] : []), 'Beantwortet am'];
	const rows = listResponses(poll.id)
		.sort((a, b) => a.name.localeCompare(b.name, LOCALE.bcp47))
		.map((r) => [
			r.name,
			...poll.questions.map((q) => (r.answers[q.id] ?? []).map((id) => label(q, id)).join(', ')),
			...(poll.allowComment ? [r.comment ?? ''] : []),
			date.format(r.updatedAt)
		]);
	return '\uFEFF' + [header, ...rows].map((row) => row.map(csvField).join(';')).join('\r\n') + '\r\n';
}
