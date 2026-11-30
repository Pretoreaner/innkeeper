import { fail, redirect } from '@sveltejs/kit';
import { signIn } from '../../auth';
import { DEMO_PROFILES, demoEnabled, enterDemo } from '$lib/server/demo';
import { getDiscord } from '$lib/server/settings';
import type { Actions, PageServerLoad } from './$types';

const MESSAGES: Record<string, string> = {
	'non-membre': "Dein Discord-Konto ist kein Mitglied des Gildenservers.",
	'sans-role': "Du bist zwar auf dem Server, aber keine deiner Discord-Rollen gibt Zugriff auf die Seite.",
	AccessDenied: 'Anmeldung abgelehnt.',
	Configuration: 'Die Discord-Anmeldung ist falsch eingerichtet. Sag dem Admin der Seite Bescheid.'
};

export const load: PageServerLoad = ({ locals, url }) => {
	// En démo, on revient ici pour changer de profil.
	if (locals.user && !demoEnabled()) redirect(303, '/persos');
	if (locals.candidate && !demoEnabled()) redirect(303, '/postuler');
	const code = url.searchParams.get('erreur') ?? url.searchParams.get('error');
	return {
		message: code ? (MESSAGES[code] ?? 'Die Anmeldung ist fehlgeschlagen, versuche es erneut.') : null,
		discordReady: Boolean(getDiscord()),
		// Mode démo : choix d'un profil au lieu de Discord.
		demoProfiles: demoEnabled() ? DEMO_PROFILES.map(({ key, label, description }) => ({ key, label, description })) : null
	};
};

export const actions: Actions = {
	default: async (event) => {
		if (!demoEnabled()) return signIn(event);
		const key = String((await event.request.formData()).get('profile') ?? '');
		if (!enterDemo(event.cookies, key, event.url.protocol === 'https:')) return fail(400, { error: 'Unbekanntes Profil.' });
		redirect(303, key === 'admin' ? '/admin' : key === 'candidate' ? '/candidature' : '/persos');
	}
};
