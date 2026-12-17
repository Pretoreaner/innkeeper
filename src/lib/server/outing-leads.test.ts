import { describe, expect, it } from 'vitest';
import { actions } from '../../routes/admin/sorties/+page.server';
import { asMember, createUser, formData } from '../../test/helpers';
import { db, schema } from './db';
import { canLeadOutings, canManageOuting, isOutingLead, officers, outingLeadAccounts, recordOuting } from './outings';
import { recordSeenRoles, updateRole } from './permissions';

// Officier par son rôle Discord, membres par le mode d'accès « tout membre du serveur ».
recordSeenRoles(['role-officier']);
updateRole('role-officier', { label: 'Officier', permission: 'officer' });
createUser('chef', ['role-officier']);
createUser('anim', []);
createUser('membre', []);
createUser('parti', [], { leftAt: new Date() });

const officer = asMember('chef', 'officer');
const post = (action: 'leadAdd' | 'leadRemove', userId: string, locals = officer) =>
	actions[action]({ locals, request: new Request('http://localhost/admin/sorties', { method: 'POST', body: formData({ userId }) }) } as never);

const future = new Date(Date.now() + 7 * 86400_000);
recordOuting({ eventId: '701', kind: 'official', createdBy: 'chef', title: 'Raid', activity: 'raid', instanceId: null, startTime: future });
recordOuting({ eventId: '702', kind: 'member', createdBy: 'membre', title: 'Donjon', activity: 'dungeon', instanceId: null, startTime: future });

describe('animateurs des sorties officielles', () => {
	it('un officier nomme un membre animateur, pas un ancien membre', async () => {
		expect(outingLeadAccounts().candidates.map((c) => c.id)).toEqual(expect.arrayContaining(['anim', 'membre']));
		expect(outingLeadAccounts().candidates.map((c) => c.id)).not.toContain('parti');
		expect(await post('leadAdd', 'parti')).toMatchObject({ status: 400 });
		expect(await post('leadAdd', 'anim')).toMatchObject({ leadSaved: expect.stringContaining('Joueur anim') });
		expect(outingLeadAccounts().leads).toEqual([{ id: 'anim', name: 'Joueur anim' }]);
		expect(db().select().from(schema.auditLog).all().some((e) => e.action === 'outing-lead.add')).toBe(true);
	});

	it('l’animateur crée et gère les sorties officielles, pas les sorties des membres', () => {
		const lead = asMember('anim');
		expect(isOutingLead(lead)).toBe(true);
		expect(canLeadOutings(lead)).toBe(true);
		expect(canManageOuting(lead, '701')).toBe(true);
		// Sortie créée directement sur Discord : officielle.
		expect(canManageOuting(lead, '799')).toBe(true);
		expect(canManageOuting(lead, '702')).toBe(false);
		// Il peut être choisi comme organisateur.
		expect(officers().map((o) => o.id)).toContain('anim');
		// Un simple membre, non.
		expect(canLeadOutings(asMember('membre'))).toBe(false);
		expect(canManageOuting(asMember('membre'), '701')).toBe(false);
	});

	it('un officier retire le rôle ; un membre ne peut pas nommer d’animateur', async () => {
		await expect(post('leadAdd', 'membre', asMember('membre'))).rejects.toMatchObject({ status: 403 });
		expect(await post('leadRemove', 'anim')).toMatchObject({ leadSaved: expect.stringContaining('kein Leiter') });
		expect(canLeadOutings(asMember('anim'))).toBe(false);
		expect(officers().map((o) => o.id)).not.toContain('anim');
	});
});
