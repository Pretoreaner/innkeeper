import { fail, type RequestEvent } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import { audit } from './audit';
import { db, schema } from './db';
import { requireOfficer } from './guards';
import { zonedToUnix } from './outings';
import { getGuild } from './settings';

const { users } = schema;
const MAX_NOTE = 300;

/** Lit « jusqu'au » (facultatif, jour compris dans le fuseau de la guilde) et la note. */
export function parsePause(form: FormData, now = Date.now()): { until: Date | null; note: string | null } | { error: string } {
	const raw = String(form.get('until') ?? '');
	let until: Date | null = null;
	if (raw) {
		if (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(Date.parse(raw))) return { error: 'Ungültiges Rückkehrdatum.' };
		until = new Date(zonedToUnix(raw, '23:59', getGuild()?.timezone ?? 'Europe/Paris') * 1000);
		if (until.getTime() <= now) return { error: 'Das Rückkehrdatum liegt bereits in der Vergangenheit.' };
	}
	const note = String(form.get('note') ?? '').trim();
	if (note.length > MAX_NOTE) return { error: `Notiz: höchstens ${MAX_NOTE} Zeichen.` };
	return { until, note: note || null };
}

/** Met un membre en pause, ou modifie sa pause (la date de début est alors gardée). */
export function setPause(userId: string, pause: { until: Date | null; note: string | null }, now = new Date()) {
	const user = db().select({ since: users.pausedAt, until: users.pausedUntil }).from(users).where(eq(users.discordId, userId)).get();
	const running = user?.since && (!user.until || user.until > now);
	db().update(users).set({ pausedAt: running ? user.since : now, pausedUntil: pause.until, pauseNote: pause.note }).where(eq(users.discordId, userId)).run();
}

export const endPause = (userId: string) => db().update(users).set({ pausedAt: null, pausedUntil: null, pauseNote: null }).where(eq(users.discordId, userId)).run();

const target = (form: FormData) =>
	db()
		.select({ id: users.discordId, name: users.displayName })
		.from(users)
		.where(and(eq(users.discordId, String(form.get('userId') ?? '')), isNull(users.leftAt)))
		.get();

/** Actions des officiers, communes à Admin → Joueurs et Admin → Progression. */
export const pauseActions = {
	pause: async ({ locals, request }: Pick<RequestEvent, 'locals' | 'request'>) => {
		requireOfficer(locals);
		const form = await request.formData();
		const user = target(form);
		if (!user) return fail(404, { error: 'Spieler nicht gefunden.' });
		const pause = parsePause(form);
		if ('error' in pause) return fail(400, { error: pause.error });
		setPause(user.id, pause);
		audit(locals, 'member.pause', { label: user.name, url: `/joueurs/${user.id}` }, { jusquau: String(form.get('until') ?? '') || undefined, note: pause.note ?? undefined });
	},
	resume: async ({ locals, request }: Pick<RequestEvent, 'locals' | 'request'>) => {
		requireOfficer(locals);
		const user = target(await request.formData());
		if (!user) return fail(404, { error: 'Spieler nicht gefunden.' });
		endPause(user.id);
		audit(locals, 'member.resume', { label: user.name, url: `/joueurs/${user.id}` });
	}
};
