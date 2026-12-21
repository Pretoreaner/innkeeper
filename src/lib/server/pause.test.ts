import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { activityOf, currentPause } from '$lib/activity';
import { asMember, createUser, formData, horde } from '../../test/helpers';
import { actions as own } from '../../routes/persos/+page.server';
import { db, schema } from './db';
import { endPause, parsePause, pauseActions, setPause } from './pause';
import { dueReviewCount } from './progression';
import { recruitmentSchema, setRecruitment } from './settings';

const NEUF = '900000000000000005';
const DAY = 86_400_000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY);
const day = (n: number) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
const user = (id: string) => db().select().from(schema.users).where(eq(schema.users.discordId, id)).get()!;
const event = (id: string, permission: 'member' | 'officer', values: Record<string, string>) =>
	({ locals: asMember(id, permission), request: new Request('http://x', { method: 'POST', body: formData(values) }) }) as never;

horde();
setRecruitment(recruitmentSchema.parse({ arrivalRoleId: NEUF, reviewDays: 90 }));
createUser('chef');
createUser('neuf', [NEUF], { joinedAt: daysAgo(120) });
createUser('parti', [], { leftAt: daysAgo(1) });

describe('statut « En pause »', () => {
	it('prime sur l’activité, puis s’arrête tout seul à la date de retour', () => {
		const t = { activeDays: 7, quietDays: 21 };
		const now = Date.now();
		const u = { pausedAt: daysAgo(30), pausedUntil: new Date(now + DAY), pauseNote: null };
		expect(activityOf(daysAgo(40), t, now, currentPause(u, now))).toBe('paused');
		expect(activityOf(daysAgo(40), t, now + 2 * DAY, currentPause(u, now + 2 * DAY))).toBe('inactive');
		// Sans date : jusqu'à ce que quelqu'un y mette fin.
		expect(currentPause({ ...u, pausedUntil: null }, now + 400 * DAY)).not.toBeNull();
		expect(currentPause({ pausedAt: null, pausedUntil: null, pauseNote: null }, now)).toBeNull();
	});

	it('le jour de retour choisi est compris, dans le fuseau de la guilde', () => {
		const now = Date.UTC(2026, 11, 21, 12);
		expect(parsePause(formData({ until: '2026-12-21', note: ' Fêtes ' }), now)).toEqual({ until: new Date(Date.UTC(2026, 11, 21, 22, 59)), note: 'Fêtes' });
		expect(parsePause(formData({}), now)).toEqual({ until: null, note: null });
		expect(parsePause(formData({ until: '2026-12-20' }), now)).toHaveProperty('error');
		expect(parsePause(formData({ until: '2026-13-45' }), now)).toHaveProperty('error');
	});

	it('un officier met en pause : plus de rappel de revue, et une ligne au journal', async () => {
		expect(dueReviewCount()).toBe(1);
		await pauseActions.pause(event('chef', 'officer', { userId: 'neuf', until: day(10), note: 'Examens' }));
		expect(user('neuf').pauseNote).toBe('Examens');
		expect(dueReviewCount()).toBe(0);
		await pauseActions.resume(event('chef', 'officer', { userId: 'neuf' }));
		expect(user('neuf').pausedAt).toBeNull();
		expect(dueReviewCount()).toBe(1);
		expect(db().select().from(schema.auditLog).all().map((l) => l.action)).toEqual(['member.pause', 'member.resume']);
		expect(await pauseActions.pause(event('chef', 'officer', { userId: 'parti' }))).toMatchObject({ status: 404 });
	});

	it('un joueur ne met en pause que son propre compte', async () => {
		await own.pause(event('neuf', 'member', { userId: 'chef', until: '' }));
		expect(user('chef').pausedAt).toBeNull();
		expect(user('neuf').pausedAt).not.toBeNull();
		await own.resume(event('neuf', 'member', { userId: 'chef' }));
		expect(user('neuf').pausedAt).toBeNull();
	});

	it('modifier une pause en cours garde sa date de début ; une pause finie repart de zéro', () => {
		const start = new Date(Math.floor(daysAgo(5).getTime() / 1000) * 1000);
		setPause('neuf', { until: null, note: null }, start);
		setPause('neuf', { until: new Date(Date.now() + DAY), note: 'Prolongée' });
		expect(user('neuf').pausedAt).toEqual(start);
		db().update(schema.users).set({ pausedUntil: daysAgo(1) }).where(eq(schema.users.discordId, 'neuf')).run();
		setPause('neuf', { until: null, note: null });
		expect(user('neuf').pausedAt!.getTime()).toBeGreaterThan(daysAgo(1).getTime());
		endPause('neuf');
	});
});
