import { describe, expect, it } from 'vitest';
import { activityOf, seniorityLabel, sinceLabel } from '$lib/activity';
import { asMember, createUser, formData } from '../../test/helpers';
import { actions } from '../../routes/admin/+page.server';
import { lastInGameByUser } from './activity';
import { db, schema } from './db';
import { getActivity } from './settings';

const NOW = Date.UTC(2026, 11, 21, 12);
const daysAgo = (n: number) => new Date(NOW - n * 86_400_000);

describe('activité en jeu', () => {
	it('classe d’après les seuils, bornes comprises', () => {
		const t = { activeDays: 7, quietDays: 21 };
		expect(activityOf(daysAgo(0), t, NOW)).toBe('active');
		expect(activityOf(daysAgo(7), t, NOW)).toBe('active');
		expect(activityOf(daysAgo(7.1), t, NOW)).toBe('quiet');
		expect(activityOf(daysAgo(21), t, NOW)).toBe('quiet');
		expect(activityOf(daysAgo(22), t, NOW)).toBe('inactive');
		expect(activityOf(null, t, NOW)).toBe('unknown');
	});

	it('retient le perso vu le plus récemment, rerolls compris', () => {
		createUser('a');
		createUser('b');
		const add = (userId: string, name: string, isMain: boolean, lastOnlineAt: Date | null) =>
			db().insert(schema.characters).values({ userId, name, class: 'mage', role: 'ranged', isMain, lastOnlineAt }).run();
		add('a', 'Main', true, daysAgo(40));
		add('a', 'Reroll', false, daysAgo(2));
		add('b', 'Jamais', true, null);
		const last = lastInGameByUser();
		expect(last.get('a')).toEqual(daysAgo(2));
		expect(last.has('b')).toBe(false);
	});

	it('libellés', () => {
		expect(sinceLabel(daysAgo(0.5), NOW)).toBe('vor weniger als 24 Std.');
		expect(sinceLabel(daysAgo(1), NOW)).toBe('vor 1 Tag');
		expect(seniorityLabel(30)).toBe('30 Tage');
		expect(seniorityLabel(95)).toBe('3 Monate');
	});
});

describe('seuils d’activité', () => {
	const save = (values: Record<string, string>) =>
		actions.thresholds({ locals: asMember('a', 'officer'), request: new Request('http://x', { method: 'POST', body: formData(values) }) } as unknown as Parameters<typeof actions.thresholds>[0]);

	it('7 et 21 jours par défaut, modifiables par un officier et notés au journal', async () => {
		expect(getActivity()).toEqual({ activeDays: 7, quietDays: 21 });
		await save({ activeDays: '10', quietDays: '30' });
		expect(getActivity()).toEqual({ activeDays: 10, quietDays: 30 });
		expect(db().select().from(schema.auditLog).all().map((l) => l.action)).toContain('activity.update');
	});

	it('refuse un second seuil qui ne dépasse pas le premier, ou une valeur vide', async () => {
		expect(await save({ activeDays: '10', quietDays: '10' })).toMatchObject({ status: 400 });
		expect(await save({ activeDays: '', quietDays: '10' })).toMatchObject({ status: 400 });
		expect(getActivity()).toEqual({ activeDays: 10, quietDays: 30 });
	});
});
