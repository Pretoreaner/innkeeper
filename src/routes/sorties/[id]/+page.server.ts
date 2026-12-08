import { error, fail, redirect } from '@sveltejs/kit';
import { getInstance, officialImage } from '$lib/activities';
import { audit } from '$lib/server/audit';
import { canManageOuting, deleteOutingRecord, outingRequirement, outingTypes, forgetDiscovered, officers, outingEditSchema, unixToZoned, updateOutingRecord, zonedToUnix } from '$lib/server/outings';
import { listCharacters } from '$lib/server/characters';
import { getDiscord, getGuild, getRaidHelper } from '$lib/server/settings';
import { requireViewer } from '$lib/server/guards';
import { deleteEvent, editEvent, eventImage, fetchEvent, forgetEvent, parseEventId, RaidHelperError } from '$lib/server/raidhelper';
import { getRoster, isOfficer, listRosters } from '$lib/server/rosters';
import { buildComposition, compareWithRoster } from '$lib/server/sorties';
import { cancelSignup, categoryLabel, currentMoves, getMove, moveSchema, moveSignup, mySignup, notifyMove, reasonSchema, recordMove, saveSignup, signupSchema, SIGNUP_STATUSES, UNDERLEVEL_STATUSES, updateMoveReason } from '$lib/server/signups';
import type { Actions, PageServerLoad } from './$types';

async function loadEvent(param: string, fresh = false) {
	const id = parseEventId(param);
	if (!id) error(404, 'Identifiant d’événement invalide');
	// Avant une inscription : état à jour, au cas où le membre vient de s'inscrire sur Discord.
	if (fresh) forgetEvent(id);
	let event;
	try {
		event = await fetchEvent(id);
	} catch (e) {
		console.error(e);
		error(502, 'Raid-Helper ne répond pas, réessaie dans un instant.');
	}
	// On ne sert que les événements du serveur de la guilde.
	if (!event || event.serverId !== getDiscord()?.guildId) error(404, 'Événement introuvable sur le serveur de la guilde');
	return event;
}

export const load: PageServerLoad = async ({ locals, params, url }) => {
	requireViewer(locals);
	// « Actualiser » (?actualiser) : relecture immédiate, sans attendre la fin du cache d'une minute.
	const event = await loadEvent(params.id, url.searchParams.has('actualiser'));

	const when = new Intl.DateTimeFormat('fr-FR', {
		dateStyle: 'full',
		timeStyle: 'short',
		timeZone: getGuild()?.timezone ?? 'Europe/Paris'
	}).format(new Date(event.startTime * 1000));

	const requirement = outingRequirement(event.id);
	const composition = buildComposition(event, requirement);
	// Comparaison facultative avec un roster (?roster=<id>), parmi ceux visibles par l'utilisateur.
	const officer = isOfficer(locals);
	const roster = url.searchParams.get('roster') ? getRoster(Number(url.searchParams.get('roster')), officer) : undefined;

	// Inscription depuis le site : membre connecté avec Discord, clé API Raid-Helper configurée.
	const me = locals.user;
	const current = me ? mySignup(event, me.id) : null;
	const signup =
		me && getRaidHelper().apiKey && event.startTime > Date.now() / 1000
			? {
					characters: listCharacters(me.id).map((c) => ({
						id: c.id,
						name: c.name,
						class: c.class,
						spec: c.spec,
						role: c.role,
						spec2: c.spec2,
						role2: c.role2,
						level: c.level,
						isMain: c.isMain
					})),
					statuses: SIGNUP_STATUSES,
					underLevelStatuses: UNDERLEVEL_STATUSES,
					// Niveau exigé pour prendre une place : raids seulement.
					raidLevel: requirement.raid ? requirement.minLevel : null,
					current: current && { name: current.name, category: current.className, spec: current.specName ?? null }
				}
			: null;

	// Officiers : toutes les sorties ; membres : celles qu'ils ont proposées.
	const canManage = canManageOuting(locals, event.id) && Boolean(getRaidHelper().apiKey);
	// Déplacements par un officier, avec leur motif : visibles des organisateurs et du joueur concerné.
	const moves = Object.fromEntries(
		Object.entries(currentMoves(event))
			.filter(([userId]) => canManage || userId === me?.id)
			.map(([userId, m]) => [userId, { id: m.id, to: categoryLabel(m.toCategory), reason: m.reason, movedBy: m.movedBy }])
	);
	const type = outingTypes([event.id])[event.id] ?? null;
	const tz = getGuild()?.timezone ?? 'Europe/Paris';
	return {
		canDelete: canManage,
		// Remanier la composition (glisser-déposer) : avant le début de la sortie.
		canArrange: canManage && event.startTime > Date.now() / 1000,
		canManage,
		moves,
		me: me?.id ?? null,
		edit: canManage
			? {
					values: { title: event.title, description: event.description ?? '', ...unixToZoned(event.startTime, tz), leaderId: event.leaderId ?? '' },
					// Seuls les officiers changent l'organisateur.
					officers: officer ? officers() : null,
					timezone: tz
				}
			: null,
		signup,
		rosters: listRosters(officer).map((r) => ({ id: r.id, name: r.name })),
		roster: roster ? { id: roster.id, name: roster.name, ...compareWithRoster(event, composition, roster.id) } : null,
		event: {
			id: event.id,
			title: event.displayTitle || event.title,
			description: event.description ?? '',
			leader: event.leaderName ?? '',
			// Sans image dans Raid-Helper, celle de l'instance (sorties créées avant les images officielles).
			image: eventImage(event) ?? officialImage(type?.instanceId),
			// Type (médaillon et libellé), connu pour les sorties créées depuis le site.
			type,
			// À savoir avant d'y aller : accès d'Onyxia…
			note: getInstance(type?.instanceId)?.note ?? null,
			// Places : réglage Raid-Helper `limit` (9999 = illimité).
			limit: (() => {
				const limit = Number(event.advancedSettings?.limit);
				return limit > 0 && limit < 9999 ? limit : null;
			})(),
			when
		},
		composition
	};
};

const FIELD_LABELS = { title: 'titre', description: 'description', startTime: 'date et heure', leaderId: 'organisateur' } as const;

export const actions: Actions = {
	edit: async ({ locals, params, request }) => {
		const { apiKey } = getRaidHelper();
		if (!canManageOuting(locals, params.id) || !apiKey) return fail(403, { editError: 'Réservé aux officiers et à l’organisateur.' });
		const form = await request.formData();
		const parsed = outingEditSchema.safeParse(Object.fromEntries(['title', 'description', 'date', 'time', 'leaderId'].map((k) => [k, form.get(k) ?? ''])));
		if (!parsed.success) return fail(400, { editError: parsed.error.issues[0].message });
		const event = await loadEvent(params.id, true);
		const o = parsed.data;
		const startTime = zonedToUnix(o.date, o.time, getGuild()?.timezone ?? 'Europe/Paris');
		const changes = { title: o.title, description: o.description, startTime, leaderId: isOfficer(locals) ? o.leaderId : (event.leaderId ?? o.leaderId) };
		let failed: string[];
		try {
			failed = await editEvent(event.id, apiKey, changes);
		} catch (e) {
			return fail(502, { editError: e instanceof RaidHelperError ? e.message : 'Raid-Helper ne répond pas, réessaie dans un instant.' });
		}
		forgetDiscovered();
		updateOutingRecord(event.id, { title: o.title, startTime: new Date(startTime * 1000) });
		if (failed.length) {
			return fail(502, { editError: `Raid-Helper n’a pas pris en compte : ${failed.map((k) => FIELD_LABELS[k as keyof typeof FIELD_LABELS]).join(', ')}.` });
		}
		const before = { title: event.title, description: event.description ?? '', startTime: event.startTime, leaderId: event.leaderId };
		const changed = Object.keys(changes).filter((k) => String(before[k as keyof typeof before]) !== String(changes[k as keyof typeof changes]));
		audit(locals, 'outing.update', { label: o.title, url: `/sorties/${event.id}` }, { champs: changed.map((k) => FIELD_LABELS[k as keyof typeof FIELD_LABELS]) });
		return { edited: true };
	},
	delete: async ({ locals, params }) => {
		const { apiKey } = getRaidHelper();
		if (!canManageOuting(locals, params.id) || !apiKey) return fail(403, { deleteError: 'Réservé aux officiers et à l’organisateur.' });
		const event = await loadEvent(params.id, true);
		try {
			if (!(await deleteEvent(event.id, apiKey))) return fail(502, { deleteError: 'Raid-Helper n’a pas supprimé la sortie, réessaie dans un instant.' });
		} catch (e) {
			return fail(502, { deleteError: e instanceof RaidHelperError ? e.message : 'Raid-Helper ne répond pas, réessaie dans un instant.' });
		}
		forgetDiscovered();
		deleteOutingRecord(event.id);
		audit(locals, 'outing.delete', { label: event.displayTitle || event.title }, { date: new Date(event.startTime * 1000).toISOString(), inscrits: event.signUps.length });
		redirect(303, '/sorties?supprimee=1');
	},
	move: async ({ locals, params, request }) => {
		const { apiKey } = getRaidHelper();
		if (!canManageOuting(locals, params.id) || !apiKey) return fail(403, { moveError: 'Réservé aux officiers et à l’organisateur.' });
		const parsed = moveSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { moveError: parsed.error.issues[0].message });
		const event = await loadEvent(params.id, true);
		const requirement = outingRequirement(event.id);
		const result = await moveSignup(event, apiKey, parsed.data.signupId, parsed.data.target, requirement.raid ? requirement.minLevel : null);
		if (result.error !== null) return fail(502, { moveError: result.error });
		const reason = parsed.data.reason;
		const movedBy = locals.user?.displayName ?? locals.admin?.username ?? 'Un officier';
		recordMove(event.id, result, reason, movedBy);
		await notifyMove(event, { userId: result.userId, fromCategory: result.from, toCategory: result.to, reason, movedBy });
		const label = categoryLabel;
		audit(locals, 'outing.signup-move', { label: event.displayTitle || event.title, url: `/sorties/${event.id}` }, { inscrit: result.name, de: label(result.from), vers: label(result.to), ...(reason ? { motif: reason } : {}) });
		return { moved: `${result.name} : ${label(result.from)} → ${label(result.to)}` };
	},
	reason: async ({ locals, params, request }) => {
		if (!canManageOuting(locals, params.id)) return fail(403, { moveError: 'Réservé aux officiers et à l’organisateur.' });
		const parsed = reasonSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { moveError: parsed.error.issues[0].message });
		const move = getMove(parsed.data.moveId);
		if (!move || move.eventId !== params.id) return fail(404, { moveError: 'Ce déplacement n’existe plus : actualise la page.' });
		if ((move.reason ?? null) === parsed.data.reason) return { moved: 'Motif inchangé.' };
		updateMoveReason(move.id, parsed.data.reason);
		const event = await loadEvent(params.id);
		await notifyMove(event, { ...move, reason: parsed.data.reason, movedBy: locals.user?.displayName ?? locals.admin?.username ?? move.movedBy }, true);
		audit(locals, 'outing.signup-reason', { label: event.displayTitle || event.title, url: `/sorties/${event.id}` }, { inscrit: move.name, motif: parsed.data.reason ?? '(retiré)' });
		return { moved: `Motif de ${move.name} mis à jour.` };
	},
	signup: async ({ locals, params, request }) => {
		const me = locals.user;
		const { apiKey } = getRaidHelper();
		if (!me || !apiKey) return fail(403, { signupError: 'Inscription depuis le site indisponible.' });
		const parsed = signupSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { signupError: parsed.error.issues[0].message });
		const problem = await saveSignup(await loadEvent(params.id, true), apiKey, me.id, parsed.data);
		return problem ? fail(502, { signupError: problem }) : { signedUp: true };
	},
	cancel: async ({ locals, params }) => {
		const me = locals.user;
		const { apiKey } = getRaidHelper();
		if (!me || !apiKey) return fail(403, { signupError: 'Inscription depuis le site indisponible.' });
		const problem = await cancelSignup(await loadEvent(params.id, true), apiKey, me.id);
		return problem ? fail(502, { signupError: problem }) : { cancelled: true };
	}
};
