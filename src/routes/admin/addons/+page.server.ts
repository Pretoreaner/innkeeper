import { fail } from '@sveltejs/kit';
import { audit } from '$lib/server/audit';
import { createAddon, deleteAddon, getAddon, INNKEEPER_SYNC, isOutdatedInnkeeperSync, listAddons, moveAddon, parseAddonForm, updateAddon } from '$lib/server/addons';
import { requireOfficer } from '$lib/server/guards';
import type { Actions, PageServerLoad } from './$types';

const target = (name: string) => ({ label: name, url: '/addons' });

export const load: PageServerLoad = ({ locals }) => {
	requireOfficer(locals);
	const addons = listAddons();
	const outdated = addons.find(isOutdatedInnkeeperSync);
	return {
		addons,
		hasInnkeeperSync: !!outdated || addons.some((a) => a.name.toLowerCase() === INNKEEPER_SYNC.name.toLowerCase()),
		// Eintrag verweist noch auf das Original-Addon: mit einem Klick auf die deutsche Fassung umstellen.
		outdatedInnkeeperSync: outdated ? { id: outdated.id, name: outdated.name } : null
	};
};

export const actions: Actions = {
	create: async ({ locals, request }) => {
		requireOfficer(locals);
		const parsed = parseAddonForm(await request.formData());
		if (!parsed.success) return fail(400, { error: parsed.error.issues[0].message, form: 'new' });
		createAddon(parsed.data);
		audit(locals, 'addon.create', target(parsed.data.name), { importance: parsed.data.importance });
		return { saved: `„${parsed.data.name}“ hinzugefügt.` };
	},
	innkeeperSync: async ({ locals }) => {
		requireOfficer(locals);
		createAddon(INNKEEPER_SYNC);
		audit(locals, 'addon.create', target(INNKEEPER_SYNC.name));
		return { saved: `„${INNKEEPER_SYNC.name}“ hinzugefügt.` };
	},
	// Alten Eintrag (Original-Addon) auf die deutsche Fassung umstellen; Wichtigkeit und Position bleiben.
	innkeeperSyncUpdate: async ({ locals }) => {
		requireOfficer(locals);
		const old = listAddons().find(isOutdatedInnkeeperSync);
		if (!old) return fail(404, { error: 'Kein veralteter Eintrag gefunden' });
		updateAddon(old.id, { ...INNKEEPER_SYNC, importance: old.importance, usage: old.usage, classes: old.classes, roles: old.roles });
		audit(locals, 'addon.update', target(INNKEEPER_SYNC.name));
		return { saved: `„${old.name}“ auf „${INNKEEPER_SYNC.name}“ umgestellt.` };
	},
	update: async ({ locals, request }) => {
		requireOfficer(locals);
		const form = await request.formData();
		const id = Number(form.get('id'));
		const parsed = parseAddonForm(form);
		if (!parsed.success) return fail(400, { error: parsed.error.issues[0].message, form: id });
		if (!updateAddon(id, parsed.data)) return fail(404, { error: 'Addon nicht gefunden', form: id });
		audit(locals, 'addon.update', target(parsed.data.name));
		return { saved: `„${parsed.data.name}“ gespeichert.` };
	},
	move: async ({ locals, request }) => {
		requireOfficer(locals);
		const form = await request.formData();
		moveAddon(Number(form.get('id')), form.get('direction') === 'up' ? 'up' : 'down');
	},
	delete: async ({ locals, request }) => {
		requireOfficer(locals);
		const id = Number((await request.formData()).get('id'));
		const addon = getAddon(id);
		if (addon && deleteAddon(id)) audit(locals, 'addon.delete', { label: addon.name });
		return { saved: addon ? `„${addon.name}“ entfernt.` : null };
	}
};
