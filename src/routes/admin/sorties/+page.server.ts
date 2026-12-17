import { fail } from '@sveltejs/kit';
import { ACTIVITIES, officialImage } from '$lib/activities';
import { INSTANCES } from '$lib/game/forever';
import { removeActivityImage, saveActivityImage } from '$lib/server/activity-images';
import { audit, diff } from '$lib/server/audit';
import { BotError, botReady, textChannels } from '$lib/server/bot';
import { isInstanceAdmin, requireOfficer } from '$lib/server/guards';
import { createTemplate, deleteTemplate, getTemplate, listTemplates, outingLeadAccounts, setOutingLead, templateSchema, updateTemplate } from '$lib/server/outings';
import { verifyApiKey } from '$lib/server/raidhelper';
import { listRosters } from '$lib/server/rosters';
import { getActivityImages, getDiscord, getRaidHelper, raidHelperSchema, setRaidHelper } from '$lib/server/settings';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requireOfficer(locals);
	let channels: { id: string; name: string }[] = [];
	let channelsError: string | null = null;
	if (botReady()) {
		try {
			channels = (await textChannels()).map((c) => ({ id: c.id, name: c.name }));
		} catch (e) {
			channelsError = e instanceof BotError ? e.message : 'Discord antwortet nicht.';
		}
	}
	const settings = getRaidHelper();
	return {
		hasKey: Boolean(settings.apiKey),
		defaultChannelId: settings.defaultChannelId,
		memberChannelId: settings.memberChannelId,
		discordEvents: settings.discordEvents,
		templates: listTemplates(),
		...outingLeadAccounts(),
		activities: ACTIVITIES,
		instances: INSTANCES,
		images: Object.fromEntries(Object.entries(getActivityImages()).map(([key, file]) => [key, `/images/sorties/${file}`])),
		official: Object.fromEntries(INSTANCES.map((i) => [`instance:${i.id}`, officialImage(i.id)])),
		rosters: listRosters(true).map((r) => ({ id: r.id, name: r.name })),
		channels,
		channelsError
	};
};

function parseTemplate(form: FormData) {
	// Menu unique « Sortie » : « quests », « dungeon » ou « dungeon:deadmines ».
	const [activity, instanceId] = String(form.get('kind') ?? '').split(':');
	return templateSchema.safeParse({
		name: form.get('name') ?? '',
		activity,
		instanceId: instanceId ?? '',
		title: form.get('title') ?? '',
		description: form.get('description') ?? '',
		channelId: form.get('channelId'),
		weekday: form.get('weekday'),
		time: form.get('time'),
		rosterId: form.get('rosterId')
	});
}

const TEMPLATE_FIELDS = ['name', 'activity', 'instanceId', 'title', 'description', 'channelId', 'weekday', 'time', 'rosterId'];

export const actions: Actions = {
	// La clé API donne la main sur tous les événements du serveur : réservée à l'admin d'instance.
	connection: async ({ locals, request }) => {
		requireOfficer(locals);
		const form = await request.formData();
		const current = getRaidHelper();
		const newKey = String(form.get('apiKey') ?? '').trim();
		if ((newKey || form.has('removeKey')) && !isInstanceAdmin(locals)) return fail(403, { error: 'Nur der Instanz-Admin kann den API-Schlüssel ändern.' });
		const parsed = raidHelperSchema.safeParse({
			apiKey: form.has('removeKey') ? null : newKey || current.apiKey,
			defaultChannelId: form.get('defaultChannelId') ?? '',
			memberChannelId: form.get('memberChannelId') ?? '',
			discordEvents: form.get('discordEvents') === 'on'
		});
		if (!parsed.success) return fail(400, { error: parsed.error.issues[0].message });
		if (newKey) {
			const guildId = getDiscord()?.guildId;
			if (!guildId) return fail(400, { error: 'Richte zuerst die Discord-Verbindung ein.' });
			const problem = await verifyApiKey(guildId, newKey);
			if (problem) return fail(400, { error: problem });
		}
		setRaidHelper(parsed.data);
		audit(locals, 'raidhelper.update', { label: 'Raid-Helper', url: '/admin/sorties' }, {
			cle: newKey ? 'geändert' : form.has('removeKey') ? 'entfernt' : undefined,
			...diff(current, parsed.data, ['defaultChannelId', 'memberChannelId', 'discordEvents'])
		});
		return { saved: true };
	},
	// Animateurs : des membres de confiance qui créent et gèrent les sorties officielles.
	leadAdd: async ({ locals, request }) => {
		requireOfficer(locals);
		const id = String((await request.formData()).get('userId') ?? '');
		if (!outingLeadAccounts().candidates.some((c) => c.id === id)) return fail(400, { leadError: 'Wähle ein Gildenmitglied (Offiziere haben dieses Recht bereits).' });
		const user = setOutingLead(id, true);
		audit(locals, 'outing-lead.add', { label: user?.name ?? id, url: `/joueurs/${id}` });
		return { leadSaved: `${user?.name ?? id} kann jetzt offizielle Termine erstellen und verwalten.` };
	},
	leadRemove: async ({ locals, request }) => {
		requireOfficer(locals);
		const id = String((await request.formData()).get('userId') ?? '');
		const user = setOutingLead(id, false);
		if (!user) return fail(404, { leadError: 'Spieler nicht gefunden.' });
		audit(locals, 'outing-lead.remove', { label: user.name, url: `/joueurs/${id}` });
		return { leadSaved: `${user.name} ist kein Leiter offizieller Termine mehr.` };
	},
	create: async ({ locals, request }) => {
		requireOfficer(locals);
		const parsed = parseTemplate(await request.formData());
		if (!parsed.success) return fail(400, { error: parsed.error.issues[0].message });
		createTemplate(parsed.data);
		audit(locals, 'outing-template.create', { label: parsed.data.name, url: '/admin/sorties' });
		return { created: true };
	},
	update: async ({ locals, request }) => {
		requireOfficer(locals);
		const form = await request.formData();
		const parsed = parseTemplate(form);
		if (!parsed.success) return fail(400, { error: parsed.error.issues[0].message });
		const id = Number(form.get('id'));
		const before = getTemplate(id);
		if (!before) return fail(404, { error: 'Vorlage nicht gefunden.' });
		updateTemplate(id, parsed.data);
		audit(locals, 'outing-template.update', { label: parsed.data.name, url: '/admin/sorties' }, diff(before, parsed.data, TEMPLATE_FIELDS));
		return { saved: true };
	},
	image: async ({ locals, request }) => {
		requireOfficer(locals);
		const form = await request.formData();
		const key = String(form.get('key') ?? '');
		const file = form.get('image');
		if (form.has('remove')) {
			removeActivityImage(key);
		} else {
			if (!(file instanceof File) || file.size === 0) return fail(400, { imageError: 'Wähle ein Bild.', imageKey: key });
			const problem = await saveActivityImage(key, file);
			if (problem) return fail(400, { imageError: problem, imageKey: key });
		}
		audit(locals, 'outing-image.update', { label: key, url: '/admin/sorties' }, { action: form.has('remove') ? 'entfernt' : 'hochgeladen' });
		return { imageSaved: key };
	},
	delete: async ({ locals, request }) => {
		requireOfficer(locals);
		const template = getTemplate(Number((await request.formData()).get('id')));
		if (!template) return fail(404, { error: 'Vorlage nicht gefunden.' });
		deleteTemplate(template.id);
		audit(locals, 'outing-template.delete', { label: template.name });
		return { deleted: true };
	}
};
