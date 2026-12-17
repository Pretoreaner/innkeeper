import { fail, redirect } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { audit } from '$lib/server/audit';
import { BotError, botReady, textChannels } from '$lib/server/bot';
import { requireOfficer } from '$lib/server/guards';
import { announcePoll, createPoll, parsePollForm } from '$lib/server/polls';
import { getGuild } from '$lib/server/settings';
import type { Actions, PageServerLoad } from './$types';

const timezone = () => getGuild()?.timezone ?? 'Europe/Paris';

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
	}
	return { channels, channelsError, bot: botReady(), timezone: timezone() };
};

export const actions: Actions = {
	default: async ({ locals, request }) => {
		requireOfficer(locals);
		const form = await request.formData();
		const parsed = parsePollForm(form, { timeZone: timezone(), withQuestions: true });
		if ('error' in parsed) return fail(400, { error: parsed.error });
		const author = locals.user ? { id: locals.user.id, name: locals.user.displayName } : { id: 'admin-local', name: locals.admin!.username };
		const draft = form.get('intent') === 'draft';
		const poll = createPoll({ ...parsed.data, questions: parsed.data.questions! }, author, { draft });
		audit(locals, 'poll.create', { label: poll.title, url: `/sondages/${poll.id}` }, { questions: poll.questions.length, ...(draft ? { brouillon: true } : {}) });
		// Brouillon : aperçu pour les officiers, l'annonce se fera à la publication.
		if (draft) redirect(303, `/sondages/${poll.id}`);

		const channelId = String(form.get('channelId') ?? '');
		let problem: string | null = null;
		if (channelId) problem = await announcePoll(poll, { channelId, everyone: form.get('everyone') === 'on', origin: env.ORIGIN ?? '', timeZone: timezone() });
		redirect(303, `/sondages/${poll.id}${problem ? `?annonce=${encodeURIComponent(problem)}` : ''}`);
	}
};
