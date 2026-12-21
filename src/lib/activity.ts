// Activité d'un joueur, d'après sa dernière connexion en jeu (tous persos confondus).
// Partagé entre serveur et navigateur.

export const ACTIVITY_STATUSES = ['active', 'quiet', 'inactive', 'paused', 'unknown'] as const;
export type ActivityStatus = (typeof ACTIVITY_STATUSES)[number];

export const ACTIVITY_LABELS: Record<ActivityStatus, string> = { active: 'Actif', quiet: 'Peu actif', inactive: 'Inactif', paused: 'En pause', unknown: 'Inconnu' };
export const ACTIVITY_PLURALS: Record<ActivityStatus, string> = { active: 'Actifs', quiet: 'Peu actifs', inactive: 'Inactifs', paused: 'En pause', unknown: 'Inconnus' };
export const ACTIVITY_COLORS: Record<ActivityStatus, string> = {
	active: 'var(--good)',
	quiet: 'var(--warn)',
	inactive: 'var(--danger)',
	paused: 'var(--r-ranged)',
	unknown: 'color-mix(in srgb, var(--muted) 55%, var(--bg))'
};

/** Actif jusqu'à `activeDays` jours sans connexion, peu actif jusqu'à `quietDays`, inactif au-delà. */
export interface ActivityThresholds {
	activeDays: number;
	quietDays: number;
}

const DAY = 86_400_000;

/** Absence annoncée par le joueur ou un officier. */
export interface Pause {
	since: Date;
	until: Date | null;
	note: string | null;
}

/** Pause en cours ; elle s'arrête d'elle-même après la date de retour. */
export function currentPause(u: { pausedAt: Date | null; pausedUntil: Date | null; pauseNote: string | null }, now = Date.now()): Pause | null {
	if (!u.pausedAt || (u.pausedUntil && u.pausedUntil.getTime() <= now)) return null;
	return { since: u.pausedAt, until: u.pausedUntil, note: u.pauseNote };
}

/** Une pause en cours prime sur la dernière connexion. */
export function activityOf(lastInGame: Date | null, t: ActivityThresholds, now = Date.now(), pause: Pause | null = null): ActivityStatus {
	if (pause) return 'paused';
	if (!lastInGame) return 'unknown';
	const days = (now - lastInGame.getTime()) / DAY;
	return days <= t.activeDays ? 'active' : days <= t.quietDays ? 'quiet' : 'inactive';
}

/** Ce que recouvre chaque statut, avec les seuils de la guilde. */
export const activityHint = (status: ActivityStatus, t: ActivityThresholds) =>
	({
		active: `${t.activeDays} j ou moins`,
		quiet: `${t.activeDays + 1} à ${t.quietDays} j`,
		inactive: `plus de ${t.quietDays} j`,
		paused: 'absence annoncée',
		unknown: 'date inconnue'
	})[status];

/** « moins de 24 h », « 1 jour », « 12 jours ». */
export function sinceLabel(date: Date, now = Date.now()) {
	const days = Math.floor((now - date.getTime()) / DAY);
	return days < 1 ? 'moins de 24 h' : `${days} jour${days > 1 ? 's' : ''}`;
}

/** Ancienneté : en jours le premier mois, puis en mois. */
export function seniorityLabel(days: number) {
	return days < 31 ? `${days} jour${days > 1 ? 's' : ''}` : `${Math.floor(days / 30.44)} mois`;
}
