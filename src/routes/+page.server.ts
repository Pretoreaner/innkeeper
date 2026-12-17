import { upcomingOutings, withOutingTypes } from '$lib/server/outings';
import { homePolls } from '$lib/server/polls';
import { getGuild, getGuildInfo } from '$lib/server/settings';
import { publicStats } from '$lib/server/stats';
import type { PageServerLoad } from './$types';

// Accueil public : présentation de la guilde, visible sans connexion.
export const load: PageServerLoad = async ({ locals }) => {
	const guild = getGuild();
	// Membre connecté : la prochaine sortie, en tête de l'accueil. Une panne de Raid-Helper ne bloque pas la page.
	const next = locals.user ? ((await upcomingOutings()).events?.[0] ?? null) : null;
	const nextOuting = next && withOutingTypes([next])[0];
	// Nachricht des Tages und Gildeninformationen aus dem Spiel: nur für angemeldete Mitglieder.
	const info = locals.user ? getGuildInfo() : null;
	return {
		nextOuting,
		guildNews: info && (info.motd || info.info) ? { motd: info.motd, info: info.info, at: info.at * 1000 } : null,
		// Offene Umfragen: auf der Startseite hervorgehoben, einziger Zugang der Mitglieder (kein Menüpunkt).
		polls: locals.user ? homePolls(locals.user.id) : [],
		timezone: guild?.timezone ?? 'Europe/Berlin',
		profile: guild && {
			description: guild.description,
			ambitions: guild.ambitions,
			schedule: guild.schedule,
			recruitment: guild.recruitment,
			discordInvite: guild.discordInvite
		},
		stats: guild?.publicStats ? publicStats() : null
	};
};
