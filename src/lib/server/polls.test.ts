import { eq } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { actions as newActions } from '../../routes/admin/sondages/nouveau/+page.server';
import { actions, load } from '../../routes/sondages/[id]/+page.server';
import { GET as exportCsv } from '../../routes/sondages/[id]/export/+server';
import { asAdmin, asMember, createUser, formData, horde } from '../../test/helpers';
import { db, schema } from './db';
import { canSeeResults, getPoll, isOpen, listPolls, nonRespondents, parsePollForm, homePolls, setClosed, tally } from './polls';
import { getResponse } from './polls';
import { setDiscord } from './settings';

horde();
createUser('chef', []);
createUser('pip', []);
createUser('ysolde', []);
createUser('parti', [], { leftAt: new Date() });
createUser('invite', [], { inGuild: false });

const officer = asMember('chef', 'officer');
const QUESTIONS = [
	{ text: 'Combien de raids par semaine ?', multiple: false, options: ['2', '2 + 1 optionnel', '3', ''] },
	{ text: 'Quels soirs ?', multiple: true, options: ['Mardi', 'Jeudi', 'Dimanche'] }
];
const pollForm = (extra: Record<string, string> = {}) =>
	formData({ title: 'Organisation des raids', description: 'Pour caler le planning.', questions: JSON.stringify(QUESTIONS), allowComment: 'on', results: 'voters', ...extra });

const request = (url: string, body: FormData) => new Request(url, { method: 'POST', body });
async function create(extra: Record<string, string> = {}, locals = officer) {
	try {
		return await newActions.default({ locals, request: request('http://localhost/sondages/nouveau', pollForm(extra)) } as never);
	} catch (e) {
		return e as { status: number; location: string };
	}
}
const act = (name: keyof typeof actions, id: number, locals: App.Locals, values: Record<string, string | string[]> = {}) =>
	actions[name]({ locals, params: { id: String(id) }, request: request(`http://localhost/sondages/${id}`, formData(values)) } as never);
type View = { results: unknown; responses: { userId: string; comment: string | null }[]; missing: { id: string }[] };
const view = async (id: number, locals: App.Locals) => (await load({ locals, params: { id: String(id) }, url: new URL(`http://localhost/sondages/${id}`) } as never)) as unknown as View;
const lastPoll = () => db().select().from(schema.polls).all().at(-1)!;

describe('sondages', () => {
	it('un officier crée un sondage : questions numérotées, réponses vides retirées, journal', async () => {
		const res = await create();
		expect(res).toMatchObject({ status: 303, location: `/sondages/${lastPoll().id}` });
		const poll = lastPoll();
		expect(poll.questions).toEqual([
			{ id: 'q1', text: 'Combien de raids par semaine ?', multiple: false, options: [{ id: 'q1o1', label: '2' }, { id: 'q1o2', label: '2 + 1 optionnel' }, { id: 'q1o3', label: '3' }] },
			{ id: 'q2', text: 'Quels soirs ?', multiple: true, options: [{ id: 'q2o1', label: 'Mardi' }, { id: 'q2o2', label: 'Jeudi' }, { id: 'q2o3', label: 'Dimanche' }] }
		]);
		expect(poll).toMatchObject({ createdBy: 'chef', allowComment: true, results: 'voters', closesAt: null });
		expect(db().select().from(schema.auditLog).all().some((e) => e.action === 'poll.create')).toBe(true);
	});

	it('refuse un sondage mal rempli', () => {
		const tz = { timeZone: 'Europe/Paris', withQuestions: true };
		const parse = (questions: unknown, extra: Record<string, string> = {}) => parsePollForm(formData({ title: 'T', questions: JSON.stringify(questions), ...extra }), tz);
		expect(parse([])).toEqual({ error: 'Füge mindestens eine Frage hinzu.' });
		expect(parse([{ text: 'Q', options: ['Seule'] }])).toMatchObject({ error: expect.stringContaining('mindestens zwei Antwortmöglichkeiten') });
		expect(parse([{ text: 'Q', options: ['Oui', 'oui'] }])).toMatchObject({ error: expect.stringContaining('doppelt') });
		expect(parse([{ text: '', options: ['A', 'B'] }])).toMatchObject({ error: expect.stringContaining('Frage') });
		expect(parse([{ text: 'Q', options: ['A', 'B'] }], { closeDate: '2020-01-01' })).toEqual({ error: 'Das Enddatum liegt bereits in der Vergangenheit.' });
		expect(parsePollForm(formData({ title: '', questions: '[]' }), tz)).toMatchObject({ error: expect.stringContaining('Titel') });
	});

	it('accepte jusqu’à 20 questions', () => {
		const tz = { timeZone: 'Europe/Paris', withQuestions: true };
		const many = (n: number) => Array.from({ length: n }, (_, i) => ({ text: `Question ${i + 1}`, options: ['A', 'B'] }));
		const parse = (n: number) => parsePollForm(formData({ title: 'T', questions: JSON.stringify(many(n)) }), tz);
		expect(parse(20)).not.toHaveProperty('error');
		expect(parse(21)).toEqual({ error: 'Höchstens 20 Fragen.' });
	});

	it('la clôture se lit dans le fuseau de la guilde', () => {
		const parsed = parsePollForm(formData({ title: 'T', questions: JSON.stringify([{ text: 'Q', options: ['A', 'B'] }]), closeDate: '2027-01-15', closeTime: '21:00' }), {
			timeZone: 'Europe/Paris',
			withQuestions: true,
			now: Date.UTC(2027, 0, 1)
		});
		expect('data' in parsed && parsed.data.closesAt?.toISOString()).toBe('2027-01-15T20:00:00.000Z');
	});

	it('un membre répond une fois, change sa réponse, et la retire', async () => {
		const poll = lastPoll();
		const pip = asMember('pip');
		expect(homePolls('pip')).toEqual([{ id: poll.id, title: 'Organisation des raids', closesAt: null, answered: false, visibleResults: true }]);
		// Une question sans réponse, deux choix pour une question à choix unique, une option inconnue.
		expect(await act('vote', poll.id, pip, { q1: 'q1o1' })).toMatchObject({ status: 400, data: { error: 'Beantworte „Quels soirs ?“.' } });
		expect(await act('vote', poll.id, pip, { q1: ['q1o1', 'q1o2'], q2: 'q2o1' })).toMatchObject({ status: 400, data: { error: expect.stringContaining('Nur eine Antwort') } });
		expect(await act('vote', poll.id, pip, { q1: 'q9o9', q2: 'q2o1' })).toMatchObject({ status: 400, data: { error: expect.stringContaining('Unbekannte Antwort') } });

		expect(await act('vote', poll.id, pip, { q1: 'q1o2', q2: ['q2o3', 'q2o1'], comment: ' Pas le vendredi. ' })).toEqual({ done: 'voted' });
		expect(await act('vote', poll.id, pip, { q1: 'q1o3', q2: ['q2o1', 'q2o3'] })).toEqual({ done: 'updated' });
		const rows = db().select().from(schema.pollResponses).all();
		expect(rows).toHaveLength(1);
		// Ordre des réponses proposées, commentaire retiré s'il est vide.
		expect(rows[0]).toMatchObject({ userId: 'pip', answers: { q1: ['q1o3'], q2: ['q2o1', 'q2o3'] }, comment: null });
		expect(homePolls('pip')[0].answered).toBe(true);

		expect(await act('withdraw', poll.id, pip)).toEqual({ done: 'withdrawn' });
		expect(db().select().from(schema.pollResponses).all()).toHaveLength(0);
		await act('vote', poll.id, pip, { q1: 'q1o2', q2: 'q2o2', comment: 'Pas le vendredi.' });
		await act('vote', poll.id, asMember('ysolde'), { q1: 'q1o2', q2: ['q2o1', 'q2o2'] });
	});

	it('décompte et visibilité des résultats', async () => {
		const poll = lastPoll();
		const results = tally(poll, db().select().from(schema.pollResponses).all());
		expect(results.voters).toBe(2);
		expect(results.questions[0].options.map((o) => o.count)).toEqual([0, 2, 0]);
		expect(results.questions[1].options.map((o) => o.count)).toEqual([1, 2, 0]);

		expect(canSeeResults(poll, { officer: false, answered: false })).toBe(false);
		expect(canSeeResults(poll, { officer: false, answered: true })).toBe(true);
		expect(canSeeResults({ ...poll, results: 'officers' }, { officer: false, answered: true })).toBe(false);
		expect(canSeeResults({ ...poll, results: 'officers' }, { officer: true, answered: false })).toBe(true);
		expect(canSeeResults({ ...poll, closedAt: new Date() }, { officer: false, answered: false })).toBe(true);

		// Un membre qui n'a pas répondu ne voit ni résultats ni réponses des autres.
		createUser('lys', []);
		const lys = await view(poll.id, asMember('lys'));
		expect(lys.results).toBeNull();
		expect(lys.responses).toEqual([]);
		expect(lys.missing).toEqual([]);
		// L'officier voit qui a répondu quoi, et qui manque (pas les anciens membres ni les invités).
		const chef = await view(poll.id, officer);
		expect(chef.responses.map((r) => r.userId).sort()).toEqual(['pip', 'ysolde']);
		expect(chef.responses.find((r) => r.userId === 'pip')?.comment).toBe('Pas le vendredi.');
		expect(chef.missing.map((m) => m.id).sort()).toEqual(['chef', 'lys']);
		expect(nonRespondents(poll.id).map((m) => m.id)).not.toContain('parti');
	});

	it('les questions se figent à la première réponse', async () => {
		const poll = lastPoll();
		const other = JSON.stringify([{ text: 'Autre ?', options: ['A', 'B'] }]);
		expect(await act('edit', poll.id, officer, { title: 'Raids 2027', questions: other, results: 'officers' })).toEqual({ done: 'edited' });
		const after = getPoll(poll.id)!;
		expect(after).toMatchObject({ title: 'Raids 2027', results: 'officers', allowComment: false });
		expect(after.questions).toEqual(poll.questions);
	});

	it('clos : plus de réponse ni de changement ; rouvert : de nouveau ouvert', async () => {
		const poll = lastPoll();
		expect(await act('close', poll.id, officer)).toEqual({ done: 'closed' });
		expect(isOpen(getPoll(poll.id)!)).toBe(false);
		expect(await act('vote', poll.id, asMember('lys'), { q1: 'q1o1', q2: 'q2o1' })).toMatchObject({ status: 400, data: { error: expect.stringContaining('beendet') } });
		expect(await act('withdraw', poll.id, asMember('pip'))).toMatchObject({ status: 400 });
		expect(listPolls('lys').find((p) => p.id === poll.id)).toMatchObject({ open: false, answered: false, responses: 2 });
		expect(homePolls('lys')).toEqual([]);

		expect(await act('reopen', poll.id, officer)).toEqual({ done: 'reopened' });
		expect(isOpen(getPoll(poll.id)!)).toBe(true);
	});

	it('une date de clôture passée ferme le sondage ; le rouvrir la retire', () => {
		const poll = lastPoll();
		db().update(schema.polls).set({ closesAt: new Date(Date.now() - 60_000) }).run();
		const past = getPoll(poll.id)!;
		expect(isOpen(past)).toBe(false);
		expect(setClosed(past, false).closesAt).toBeNull();
	});

	it('l’admin local crée un sondage mais n’y répond pas', async () => {
		expect(await create({ title: 'Sondage admin' }, asAdmin())).toMatchObject({ status: 303 });
		expect(lastPoll()).toMatchObject({ createdBy: 'admin-local', createdByName: 'admin' });
	});

	it('annonce sur Discord avec @everyone, sans bloquer la création si Discord refuse', async () => {
		setDiscord({ clientId: '111111111111111111', clientSecret: 'secret-secret-123', guildId: '222222222222222222', botToken: 'jeton' });
		const calls: { url: string; body: Record<string, unknown> }[] = [];
		vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
			calls.push({ url, body: JSON.parse(String(init.body)) });
			return Response.json({ id: '9001' });
		});
		await create({ title: 'Annonce', channelId: '555', everyone: 'on' });
		expect(calls[0].url).toContain('/channels/555/messages');
		expect(calls[0].body).toMatchObject({ content: expect.stringMatching(/^@everyone Neue Umfrage: \*\*Annonce\*\*\. Antworte auf .*\/sondages\/\d+/), allowed_mentions: { parse: ['roles', 'everyone'] } });
		expect(lastPoll()).toMatchObject({ discordChannelId: '555', discordMessageId: '9001' });

		vi.stubGlobal('fetch', async () => new Response('{}', { status: 500 }));
		const res = await create({ title: 'Annonce ratée', channelId: '555' });
		expect(res).toMatchObject({ status: 303, location: expect.stringMatching(/^\/sondages\/\d+\?annonce=/) });
		vi.unstubAllGlobals();
	});

	it('supprimer un sondage efface ses réponses', async () => {
		const poll = db().select().from(schema.polls).all()[0];
		try {
			await act('delete', poll.id, officer);
		} catch {
			// redirection vers /sondages
		}
		expect(getPoll(poll.id)).toBeUndefined();
		expect(db().select().from(schema.pollResponses).all()).toHaveLength(0);
		expect(db().select().from(schema.auditLog).all().find((e) => e.action === 'poll.delete')?.details).toEqual({ reponses: 2 });
	});
});

describe('brouillons', () => {
	const pip = asMember('pip');
	const draftPoll = async (extra: Record<string, string> = {}) => {
		const res = await create({ title: 'Brouillon', intent: 'draft', ...extra });
		expect(res).toMatchObject({ status: 303, location: `/sondages/${lastPoll().id}` });
		return lastPoll();
	};

	it('un brouillon n’est visible que des officiers, sans réponses ni annonce', async () => {
		setDiscord({ clientId: '111111111111111111', clientSecret: 'secret-secret-123', guildId: '222222222222222222', botToken: 'jeton' });
		const calls: string[] = [];
		vi.stubGlobal('fetch', async (url: string) => {
			calls.push(url);
			return Response.json([]);
		});
		const poll = await draftPoll({ channelId: '555', everyone: 'on' });
		expect(poll.publishedAt).toBeNull();
		// Pas d'annonce à la création d'un brouillon.
		expect(calls.some((u) => u.includes('/messages'))).toBe(false);
		expect(isOpen(poll)).toBe(false);
		expect(homePolls('pip').map((p) => p.id)).not.toContain(poll.id);
		expect(listPolls('chef').find((p) => p.id === poll.id)).toMatchObject({ draft: true, open: false });
		// Un membre ne le trouve pas, et ne peut pas y répondre.
		await expect(view(poll.id, pip)).rejects.toMatchObject({ status: 404 });
		const vote = await act('vote', poll.id, pip, { q1: 'q1o1', q2: ['q2o1'] });
		expect(vote).toMatchObject({ status: 400, data: { error: expect.stringContaining('Entwurf') } });
		expect(getResponse(poll.id, 'pip')).toBeUndefined();
		// L'officier le voit.
		expect(await view(poll.id, officer)).toMatchObject({ draft: true });
		vi.unstubAllGlobals();
	});

	it('se corrige librement, puis se publie avec son annonce', async () => {
		const poll = await draftPoll();
		await act('edit', poll.id, officer, { title: 'Brouillon corrigé', questions: JSON.stringify([{ text: 'Une seule question ?', options: ['Oui', 'Non'] }]), results: 'officers' });
		expect(getPoll(poll.id)).toMatchObject({ title: 'Brouillon corrigé', results: 'officers' });
		expect(getPoll(poll.id)!.questions).toHaveLength(1);

		setDiscord({ clientId: '111111111111111111', clientSecret: 'secret-secret-123', guildId: '222222222222222222', botToken: 'jeton' });
		const posts: string[] = [];
		vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
			if (init?.method === 'POST') posts.push(String(init.body));
			return Response.json({ id: '9002' });
		});
		let res: unknown;
		try {
			res = await act('publish', poll.id, officer, { channelId: '555', everyone: 'on' });
		} catch (e) {
			res = e;
		}
		expect(res).toMatchObject({ status: 303, location: `/sondages/${poll.id}` });
		const published = getPoll(poll.id)!;
		expect(published.publishedAt).toBeInstanceOf(Date);
		expect(isOpen(published)).toBe(true);
		expect(posts[0]).toContain('Brouillon corrigé');
		expect(homePolls('pip').map((p) => p.id)).toContain(poll.id);
		expect(db().select().from(schema.auditLog).all().some((e) => e.action === 'poll.publish')).toBe(true);
		// Publier deux fois est refusé.
		expect(await act('publish', poll.id, officer)).toMatchObject({ status: 400 });
		vi.unstubAllGlobals();
	});

	it('refuse de publier un brouillon dont la clôture est passée', async () => {
		const poll = await draftPoll();
		db().update(schema.polls).set({ closesAt: new Date(Date.now() - 60_000) }).where(eq(schema.polls.id, poll.id)).run();
		expect(await act('publish', poll.id, officer)).toMatchObject({ status: 400, data: { error: expect.stringContaining('Enddatum') } });
	});
});

describe('export CSV', () => {
	it('donne une ligne par membre, lisible par Excel, aux officiers seulement', async () => {
		await create({ title: 'Export', questions: JSON.stringify([{ text: 'Rôle ; principal ?', multiple: false, options: ['Tank', 'Heal'] }, { text: 'Soirs ?', multiple: true, options: ['Mardi', 'Jeudi'] }]) });
		const poll = lastPoll();
		await act('vote', poll.id, asMember('ysolde'), { q1: 'q1o2', q2: ['q2o1', 'q2o2'], comment: 'Dispo "souvent"' });
		await act('vote', poll.id, asMember('pip'), { q1: 'q1o1', q2: ['q2o2'] });
		const res = await exportCsv({ locals: officer, params: { id: String(poll.id) } } as never);
		expect(res.headers.get('Content-Type')).toContain('text/csv');
		expect(res.headers.get('Content-Disposition')).toContain(`umfrage-${poll.id}.csv`);
		// BOM UTF-8 en tête (pour Excel), que text() retirerait : on lit les octets.
		const bytes = new Uint8Array(await res.arrayBuffer());
		expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
		const lines = new TextDecoder().decode(bytes).trim().split('\r\n');
		expect(lines[0]).toBe('Mitglied;"Rôle ; principal ?";Soirs ?;Kommentar;Beantwortet am');
		expect(lines).toHaveLength(3);
		expect(lines.find((l) => l.includes('Heal'))).toMatch(/;Heal;Mardi, Jeudi;"Dispo ""souvent""";/);
		expect(lines.find((l) => l.includes('Tank'))).toMatch(/;Tank;Jeudi;;/);
		// Un membre n'y a pas accès.
		expect(() => exportCsv({ locals: asMember('pip'), params: { id: String(poll.id) } } as never)).toThrow(expect.objectContaining({ status: 403 }));
	});
});
