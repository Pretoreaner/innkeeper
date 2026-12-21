import { fail } from '@sveltejs/kit';
import { asc } from 'drizzle-orm';
import { activityOf, currentPause } from '$lib/activity';
import { arrivalOf, lastInGameByUser } from '$lib/server/activity';
import { audit, diff } from '$lib/server/audit';
import { listCharacters } from '$lib/server/characters';
import { homonyms } from '$lib/server/game-import';
import { listRoles, permissionFor } from '$lib/server/permissions';
import { db, schema } from '$lib/server/db';
import { requireOfficer } from '$lib/server/guards';
import { BotError, botReady } from '$lib/server/bot';
import { membersWithoutAccount, type MissingAccount } from '$lib/server/missing-accounts';
import { pauseActions } from '$lib/server/pause';
import { activitySchema, getActivity, getDiscord, getRecruitment, setActivity } from '$lib/server/settings';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	requireOfficer(locals);

	const characters = listCharacters();
	const now = Date.now();
	const thresholds = getActivity();
	const lastInGame = lastInGameByUser();
	const roles = listRoles();
	const players = db()
		.select()
		.from(schema.users)
		.orderBy(asc(schema.users.displayName))
		.all()
		.map((u) => {
			const own = characters.filter((c) => c.userId === u.discordId);
			const seen = lastInGame.get(u.discordId) ?? null;
			const pause = currentPause(u, now);
			const arrival = arrivalOf(u);
			// Rôle Discord le plus haut, parmi ceux dont le nom est connu.
			const rank = roles.findIndex((r) => u.roles.includes(r.id) && (r.label || r.name));
			return {
				id: u.discordId,
				name: u.displayName,
				username: u.discordUsername,
				avatar: u.avatar,
				permission: permissionFor(u),
				rank: rank < 0 ? null : { name: roles[rank].label ?? roles[rank].name, order: rank },
				lastLogin: u.lastLogin,
				lastInGame: seen,
				activity: activityOf(seen, thresholds, now, pause),
				pause,
				arrival,
				arrivalKnown: Boolean(u.joinedAt),
				days: Math.floor((now - arrival.getTime()) / 86_400_000),
				left: Boolean(u.leftAt),
				main: own.find((c) => c.isMain) ?? null,
				characters: own
			};
		})
		// Les candidats (connectés sans être membres) se gèrent dans Candidatures, les anciens
		// membres dans Anciens membres.
		.filter((p) => !p.left && (p.permission || p.characters.length));

	// Membres du serveur avec accès au site mais sans compte : demande le bot.
	let missing: MissingAccount[] | null = null;
	let missingError: string | null = null;
	if (botReady()) {
		try {
			missing = await membersWithoutAccount();
		} catch (e) {
			missingError = e instanceof BotError ? e.message : 'Discord ne répond pas, la liste des membres sans compte est indisponible.';
		}
	}

	return { players, thresholds, reviewDays: getRecruitment().reviewDays, homonyms: homonyms(characters.map((c) => c.id)), missing, missingError, welcome: url.searchParams.has('bienvenue'), discordReady: Boolean(getDiscord()) };
};

export const actions: Actions = {
	...pauseActions,
	thresholds: async ({ locals, request }) => {
		requireOfficer(locals);
		const form = await request.formData();
		const parsed = activitySchema.safeParse({ activeDays: form.get('activeDays'), quietDays: form.get('quietDays') });
		if (!parsed.success) return fail(400, { thresholdError: parsed.error.issues[0].message });
		const changes = diff(getActivity(), parsed.data, ['activeDays', 'quietDays']);
		setActivity(parsed.data);
		if (Object.keys(changes).length) audit(locals, 'activity.update', { label: 'Joueurs', url: '/admin' }, changes);
		return { saved: true };
	}
};
