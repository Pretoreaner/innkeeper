import { error } from '@sveltejs/kit';
import { requireOfficer } from '$lib/server/guards';
import { getPoll, pollCsv } from '$lib/server/polls';
import { getGuild } from '$lib/server/settings';
import type { RequestHandler } from './$types';

// Réponses d'un sondage en CSV (officiers) : nominatives, comme le tableau « Qui a répondu quoi ».
export const GET: RequestHandler = ({ locals, params }) => {
	requireOfficer(locals);
	const poll = getPoll(Number(params.id));
	if (!poll) error(404, 'Umfrage nicht gefunden');
	return new Response(pollCsv(poll, getGuild()?.timezone ?? 'Europe/Paris'), {
		headers: {
			'Content-Type': 'text/csv; charset=utf-8',
			'Content-Disposition': `attachment; filename="umfrage-${poll.id}.csv"`,
			'Cache-Control': 'no-store'
		}
	});
};
