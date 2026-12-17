// Heures de sortie (HH:mm) : durée entre début et fin, décalage, libellé. Partagé avec le navigateur.

const minutesOf = (hhmm: string) => {
	const [h, m] = hhmm.split(':').map(Number);
	return h * 60 + m;
};

/** Durée (minutes) entre une heure de début et une heure de fin ; une fin plus tôt (ou égale) tombe le lendemain. */
export const durationBetween = (start: string, end: string) => ((minutesOf(end) - minutesOf(start) + 1440 - 1) % 1440) + 1;

/** HH:mm décalé de quelques minutes, sur 24 heures. */
export function addMinutes(hhmm: string, minutes: number) {
	const t = (((minutesOf(hhmm) + minutes) % 1440) + 1440) % 1440;
	return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

/** „3 Std.“, „2:30 Std.“, „45 Min.“ */
export function formatDuration(minutes: number) {
	const h = Math.floor(minutes / 60);
	const m = minutes % 60;
	return h ? (m ? `${h}:${String(m).padStart(2, '0')} Std.` : `${h} Std.`) : `${m} Min.`;
}

/** La fin tombe-t-elle le lendemain du début ? */
export const endsNextDay = (start: string, end: string) => minutesOf(start) + durationBetween(start, end) >= 1440;

/** Anmeldeschluss: „Zu Beginn des Termins“, „2 Std. vor Beginn“. */
export const deadlineLabel = (hours: number) => (hours ? `${hours} Std. vor Beginn` : 'Zu Beginn des Termins');
