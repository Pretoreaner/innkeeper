import { error, fail, redirect } from '@sveltejs/kit';
import { getActivity, getInstance, officialImage } from '$lib/activities';
import { audit } from '$lib/server/audit';
import { canLeadOutings, canManageOuting, deleteOutingRecord, outingRequirement, outingTypes, forgetDiscovered, officers, outingEditSchema, addMinutes, DEADLINE_CHOICES, durationBetween, unixToZoned, updateOutingRecord, zonedToUnix } from '$lib/server/outings';
import { listCharacters } from '$lib/server/characters';
import { getDiscord, getGuild, getRaidHelper } from '$lib/server/settings';
import { requireViewer } from '$lib/server/guards';
import { closingTime, deadlineToCloseNow, deleteEvent, editEvent, eventDuration, eventImage, setDeadline, signupsClosed, fetchEvent, forgetEvent, parseEventId, RaidHelperError } from '$lib/server/raidhelper';
import { getRoster, isOfficer, listRosters } from '$lib/server/rosters';
import { buildComposition, compareWithRoster } from '$lib/server/sorties';
import { cancelSignup, categoryLabel, currentMoves, getMove, moveSchema, moveSignup, mySignup, notifyMove, reasonSchema, recordMove, saveSignup, signupSchema, SIGNUP_STATUSES, UNDERLEVEL_STATUSES, updateMoveReason } from '$lib/server/signups';
import type { Actions, PageServerLoad } from './$types';
import { LOCALE } from '$lib/lang';

async function loadEvent(param: string, fresh = false) {
	const id = parseEventId(param);
	if (!id) error(404, 'Ungültige Event-ID');
	// Avant une inscription : état à jour, au cas où le membre vient de s'inscrire sur Discord.
	if (fresh) forgetEvent(id);
	let event;
	try {
		event = await fetchEvent(id);
	} catch (e) {
		console.error(e);
		error(502, 'Raid-Helper antwortet nicht, versuche es gleich noch einmal.');
	}
	// On ne sert que les événements du serveur de la guilde.
	if (!event || event.serverId !== getDiscord()?.guildId) error(404, 'Event auf dem Gildenserver nicht gefunden');
	return event;
}

export const load: PageServerLoad = async ({ locals, params, url }) => {
	requireViewer(locals);
	// « Actualiser » (?actualiser) : relecture immédiate, sans attendre la fin du cache d'une minute.
	const event = await loadEvent(params.id, url.searchParams.has('actualiser'));

	// „Mittwoch, 9. Dezember 2026 von 21:00 bis 00:00“, oder nur der Beginn, wenn das Ende unbekannt ist.
	const zone = getGuild()?.timezone ?? 'Europe/Berlin';
	const day = new Intl.DateTimeFormat(LOCALE.bcp47, { dateStyle: 'full', timeZone: zone }).format(new Date(event.startTime * 1000));
	const hour = new Intl.DateTimeFormat(LOCALE.bcp47, { timeStyle: 'short', timeZone: zone });
	const duration = eventDuration(event);
	const when = duration
		? `${day} von ${hour.format(new Date(event.startTime * 1000))} bis ${hour.format(new Date((event.startTime + duration * 60) * 1000))}`
		: `${day} um ${hour.format(new Date(event.startTime * 1000))}`;

	const requirement = outingRequirement(event.id);
	const composition = buildComposition(event, requirement);
	// Comparaison facultative avec un roster (?roster=<id>), parmi ceux visibles par l'utilisateur.
	const officer = isOfficer(locals);
	const roster = url.searchParams.get('roster') ? getRoster(Number(url.searchParams.get('roster')), officer) : undefined;

	// Inscription depuis le site : membre connecté avec Discord, clé API Raid-Helper configurée.
	const me = locals.user;
	const current = me ? mySignup(event, me.id) : null;
	const closed = signupsClosed(event);
	const signup =
		me && getRaidHelper().apiKey && event.startTime > Date.now() / 1000
			? {
					closed,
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
	const tz = getGuild()?.timezone ?? 'Europe/Berlin';
	return {
		canDelete: canManage,
		// Annonce @everyone ratée juste après la création (?annonce=<raison>).
		announceError: url.searchParams.get('annonce'),
		// Remanier la composition (glisser-déposer) : avant le début de la sortie.
		canArrange: canManage && event.startTime > Date.now() / 1000,
		canManage,
		moves,
		me: me?.id ?? null,
		// Fermeture des inscriptions : heure prévue, et si elle est déjà passée (avant le début de la sortie).
		closing: {
			at: hour.format(new Date(Math.min(closingTime(event), event.startTime) * 1000)),
			day: new Intl.DateTimeFormat(LOCALE.bcp47, { weekday: 'long', day: 'numeric', month: 'long', timeZone: zone }).format(new Date(Math.min(closingTime(event), event.startTime) * 1000)),
			closed,
			started: event.startTime <= Date.now() / 1000,
			early: closingTime(event) < event.startTime
		},
		edit: canManage
			? {
					values: {
						title: event.title,
						description: event.description ?? '',
						...unixToZoned(event.startTime, tz),
						endTime: addMinutes(unixToZoned(event.startTime, tz).time, duration ?? getActivity(type?.activity)?.duration ?? 120),
						deadline: Number(event.advancedSettings?.deadline) || 0,
						leaderId: event.leaderId ?? ''
					},
					deadlines: DEADLINE_CHOICES,
					// Seuls les officiers et les animateurs changent l'organisateur.
					officers: canLeadOutings(locals) ? officers() : null,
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

const FIELD_LABELS = { title: 'Titel', description: 'Beschreibung', startTime: 'Datum und Uhrzeit', duration: 'Ende', deadline: 'Anmeldeschluss', leaderId: 'Organisator' } as const;

export const actions: Actions = {
	edit: async ({ locals, params, request }) => {
		const { apiKey } = getRaidHelper();
		if (!canManageOuting(locals, params.id) || !apiKey) return fail(403, { editError: 'Nur für Offiziere und den Organisator.' });
		const form = await request.formData();
		const parsed = outingEditSchema.safeParse(Object.fromEntries(['title', 'description', 'date', 'time', 'endTime', 'deadline', 'leaderId'].map((k) => [k, form.get(k) ?? ''])));
		if (!parsed.success) return fail(400, { editError: parsed.error.issues[0].message });
		const event = await loadEvent(params.id, true);
		const o = parsed.data;
		const startTime = zonedToUnix(o.date, o.time, getGuild()?.timezone ?? 'Europe/Berlin');
		const changes = { title: o.title, description: o.description, startTime, duration: durationBetween(o.time, o.endTime), deadline: o.deadline, leaderId: canLeadOutings(locals) ? o.leaderId : (event.leaderId ?? o.leaderId) };
		let failed: string[];
		try {
			failed = await editEvent(event.id, apiKey, changes);
		} catch (e) {
			return fail(502, { editError: e instanceof RaidHelperError ? e.message : 'Raid-Helper antwortet nicht, versuche es gleich noch einmal.' });
		}
		forgetDiscovered();
		updateOutingRecord(event.id, { title: o.title, startTime: new Date(startTime * 1000) });
		if (failed.length) {
			return fail(502, { editError: `Raid-Helper hat nicht übernommen: ${failed.map((k) => FIELD_LABELS[k as keyof typeof FIELD_LABELS]).join(', ')}.` });
		}
		const before = { title: event.title, description: event.description ?? '', startTime: event.startTime, duration: eventDuration(event), deadline: Number(event.advancedSettings?.deadline) || 0, leaderId: event.leaderId };
		const changed = Object.keys(changes).filter((k) => String(before[k as keyof typeof before]) !== String(changes[k as keyof typeof changes]));
		audit(locals, 'outing.update', { label: o.title, url: `/sorties/${event.id}` }, { champs: changed.map((k) => FIELD_LABELS[k as keyof typeof FIELD_LABELS]) });
		return { edited: true };
	},
	delete: async ({ locals, params }) => {
		const { apiKey } = getRaidHelper();
		if (!canManageOuting(locals, params.id) || !apiKey) return fail(403, { deleteError: 'Nur für Offiziere und den Organisator.' });
		const event = await loadEvent(params.id, true);
		try {
			if (!(await deleteEvent(event.id, apiKey))) return fail(502, { deleteError: 'Raid-Helper hat den Termin nicht gelöscht, versuche es gleich noch einmal.' });
		} catch (e) {
			return fail(502, { deleteError: e instanceof RaidHelperError ? e.message : 'Raid-Helper antwortet nicht, versuche es gleich noch einmal.' });
		}
		forgetDiscovered();
		deleteOutingRecord(event.id);
		audit(locals, 'outing.delete', { label: event.displayTitle || event.title }, { date: new Date(event.startTime * 1000).toISOString(), inscrits: event.signUps.length });
		redirect(303, '/sorties?supprimee=1');
	},
	// Fermer les inscriptions tout de suite, ou les rouvrir jusqu'au début de la sortie.
	closeSignups: async ({ locals, params }) => {
		const { apiKey } = getRaidHelper();
		if (!canManageOuting(locals, params.id) || !apiKey) return fail(403, { closeError: 'Nur für Offiziere, Terminleiter und den Organisator.' });
		const event = await loadEvent(params.id, true);
		if (event.startTime <= Date.now() / 1000) return fail(400, { closeError: 'Dieser Termin hat schon begonnen: Die Anmeldung ist bereits geschlossen.' });
		try {
			const fresh = await setDeadline(event.id, apiKey, deadlineToCloseNow(event.startTime));
			if (!fresh || !signupsClosed(fresh)) return fail(502, { closeError: 'Raid-Helper hat die Anmeldung nicht geschlossen, versuche es gleich noch einmal.' });
		} catch (e) {
			return fail(502, { closeError: e instanceof RaidHelperError ? e.message : 'Raid-Helper antwortet nicht, versuche es gleich noch einmal.' });
		}
		audit(locals, 'outing.signups-close', { label: event.displayTitle || event.title, url: `/sorties/${event.id}` });
		return { closeDone: 'Anmeldung geschlossen, auf der Seite wie auf Discord.' };
	},
	reopenSignups: async ({ locals, params }) => {
		const { apiKey } = getRaidHelper();
		if (!canManageOuting(locals, params.id) || !apiKey) return fail(403, { closeError: 'Nur für Offiziere, Terminleiter und den Organisator.' });
		const event = await loadEvent(params.id, true);
		if (event.startTime <= Date.now() / 1000) return fail(400, { closeError: 'Dieser Termin hat schon begonnen: Die Anmeldung kann nicht mehr geöffnet werden.' });
		try {
			const fresh = await setDeadline(event.id, apiKey, 0);
			if (!fresh || signupsClosed(fresh)) return fail(502, { closeError: 'Raid-Helper hat die Anmeldung nicht wieder geöffnet, versuche es gleich noch einmal.' });
		} catch (e) {
			return fail(502, { closeError: e instanceof RaidHelperError ? e.message : 'Raid-Helper antwortet nicht, versuche es gleich noch einmal.' });
		}
		audit(locals, 'outing.signups-reopen', { label: event.displayTitle || event.title, url: `/sorties/${event.id}` });
		return { closeDone: 'Anmeldung bis zum Beginn des Termins wieder geöffnet.' };
	},
	move: async ({ locals, params, request }) => {
		const { apiKey } = getRaidHelper();
		if (!canManageOuting(locals, params.id) || !apiKey) return fail(403, { moveError: 'Nur für Offiziere und den Organisator.' });
		const parsed = moveSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { moveError: parsed.error.issues[0].message });
		const event = await loadEvent(params.id, true);
		const requirement = outingRequirement(event.id);
		const result = await moveSignup(event, apiKey, parsed.data.signupId, parsed.data.target, requirement.raid ? requirement.minLevel : null);
		if (result.error !== null) return fail(502, { moveError: result.error });
		const reason = parsed.data.reason;
		const movedBy = locals.user?.displayName ?? locals.admin?.username ?? 'Ein Offizier';
		recordMove(event.id, result, reason, movedBy);
		await notifyMove(event, { userId: result.userId, fromCategory: result.from, toCategory: result.to, reason, movedBy });
		const label = categoryLabel;
		audit(locals, 'outing.signup-move', { label: event.displayTitle || event.title, url: `/sorties/${event.id}` }, { anmeldung: result.name, von: label(result.from), nach: label(result.to), ...(reason ? { grund: reason } : {}) });
		return { moved: `${result.name} : ${label(result.from)} → ${label(result.to)}` };
	},
	reason: async ({ locals, params, request }) => {
		if (!canManageOuting(locals, params.id)) return fail(403, { moveError: 'Nur für Offiziere und den Organisator.' });
		const parsed = reasonSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { moveError: parsed.error.issues[0].message });
		const move = getMove(parsed.data.moveId);
		if (!move || move.eventId !== params.id) return fail(404, { moveError: 'Diese Verschiebung gibt es nicht mehr: Lade die Seite neu.' });
		if ((move.reason ?? null) === parsed.data.reason) return { moved: 'Grund unverändert.' };
		updateMoveReason(move.id, parsed.data.reason);
		const event = await loadEvent(params.id);
		await notifyMove(event, { ...move, reason: parsed.data.reason, movedBy: locals.user?.displayName ?? locals.admin?.username ?? move.movedBy }, true);
		audit(locals, 'outing.signup-reason', { label: event.displayTitle || event.title, url: `/sorties/${event.id}` }, { anmeldung: move.name, grund: parsed.data.reason ?? '(entfernt)' });
		return { moved: `Grund für ${move.name} aktualisiert.` };
	},
	signup: async ({ locals, params, request }) => {
		const me = locals.user;
		const { apiKey } = getRaidHelper();
		if (!me || !apiKey) return fail(403, { signupError: 'Anmeldung über die Seite nicht verfügbar.' });
		const parsed = signupSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { signupError: parsed.error.issues[0].message });
		const problem = await saveSignup(await loadEvent(params.id, true), apiKey, me.id, parsed.data);
		return problem ? fail(502, { signupError: problem }) : { signedUp: true };
	},
	cancel: async ({ locals, params }) => {
		const me = locals.user;
		const { apiKey } = getRaidHelper();
		if (!me || !apiKey) return fail(403, { signupError: 'Anmeldung über die Seite nicht verfügbar.' });
		const problem = await cancelSignup(await loadEvent(params.id, true), apiKey, me.id);
		return problem ? fail(502, { signupError: problem }) : { cancelled: true };
	}
};
