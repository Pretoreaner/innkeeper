import { fail } from '@sveltejs/kit';
import { PERMISSIONS } from '$lib/server/db/schema';
import { audit } from '$lib/server/audit';
import { requireInstanceAdmin } from '$lib/server/guards';
import { listRoles, syncRolesFromBot, updateRole } from '$lib/server/permissions';
import { backfillJoinRole, rankOverrideChoices, setDiscordRank, setRankOverride, syncRankRolesNow, unlinkedMembers } from '$lib/server/rank-roles';
import { refreshGateway } from '$lib/server/gateway';
import { logAction, textChannels } from '$lib/server/bot';
import { getDiscordRanks, getBotLogChannel, setBotLogChannel, accessSchema, getAccess, getDiscord, getGameRanks, getGuestRole, getJoinRole, getRankRoles, getRankRolesStatus, setAccess, setGuestRole, setJoinRole, setRankRoles } from '$lib/server/settings';
import type { Actions, PageServerLoad } from './$types';

// Réservé aux admins de l'instance : les permissions décident qui est officier et qui entre sur
// le site, un officier ne doit pas pouvoir se donner des pairs ni ouvrir le site seul.
export const load: PageServerLoad = ({ locals }) => {
	requireInstanceAdmin(locals);
	const discord = getDiscord();
	// Gildenränge: Namen aus dem Spiel (0 = Gildenmeister), mindestens die bekannten und bis Rang 9.
	const names = getGameRanks();
	const highest = Math.max(9, ...Object.keys(names).map(Number));
	const ranks = Array.from({ length: highest + 1 }, (_, i) => ({ index: i, name: names[String(i)] ?? (i === 0 ? 'Gildenmeister' : null) }));
	return {
		roles: listRoles(),
		access: getAccess(),
		discordReady: Boolean(discord),
		hasBot: Boolean(discord?.botToken),
		ranks,
		rankRoles: getRankRoles(),
		guestRole: getGuestRole() ?? '',
		joinRole: getJoinRole() ?? '',
		rankStatus: getRankRolesStatus(),
		logChannel: getBotLogChannel() ?? '',
		// Charaktere im Verzeichnis für „Rang von Hand“ (nachgeladen).
		rankChoices: rankOverrideChoices().catch(() => []),
		// Discord-Mitglieder ohne Konto für „Rang dauerhaft“ (nachgeladen).
		unlinked: discord?.botToken ? unlinkedMembers().catch(() => [] as { id: string; name: string }[]) : Promise.resolve([] as { id: string; name: string }[]),
		discordRanks: Object.entries(getDiscordRanks()).map(([id, d]) => ({ id, ...d })),
		// Nachgeladen (Discord antwortet nicht immer sofort): die Seite erscheint ohne Warten.
		channels: discord?.botToken
			? textChannels()
					.then((list) => list.map((c) => ({ id: c.id, name: c.name })))
					.catch(() => [] as { id: string; name: string }[])
			: Promise.resolve([] as { id: string; name: string }[])
	};
};

export const actions: Actions = {
	save: async ({ locals, request }) => {
		requireInstanceAdmin(locals);
		const form = await request.formData();
		// Sans choix transmis (formulaire incomplet), le mode actuel est conservé.
		const access = accessSchema.safeParse({ mode: form.get('access') ?? getAccess().mode });
		if (!access.success) return fail(400, { error: 'Ungültiger Zugriffsmodus' });
		const previousMode = getAccess().mode;
		setAccess(access.data);
		if (previousMode !== access.data.mode) audit(locals, 'access.update', undefined, { avant: previousMode, apres: access.data.mode });

		const known = new Map(listRoles().map((r) => [r.id, r]));
		const changes: Record<string, string> = {};
		for (const id of form.getAll('roleId').map(String)) {
			const role = known.get(id);
			const permission = String(form.get(`permission-${id}`));
			if (!role || !PERMISSIONS.includes(permission as never)) continue;
			const label = String(form.get(`label-${id}`) ?? '').trim().slice(0, 60) || null;
			updateRole(id, { label, permission: permission as (typeof PERMISSIONS)[number] });
			if (role.permission !== permission || role.label !== label)
				changes[role.name ?? label ?? id] = `${role.permission} → ${permission}${role.label !== label ? ` (nom : ${label ?? '—'})` : ''}`;
		}
		if (Object.keys(changes).length) audit(locals, 'roles.update', undefined, changes);
		return { saved: true };
	},
	ranks: async ({ locals, request }) => {
		requireInstanceAdmin(locals);
		const form = await request.formData();
		const known = new Set(listRoles().map((r) => r.id));
		const before = getRankRoles();
		const map: Record<string, string> = {};
		for (let i = 0; i <= 20; i++) {
			const role = String(form.get(`rank-${i}`) ?? '');
			if (role && known.has(role)) map[String(i)] = role;
		}
		setRankRoles(map);
		const guest = String(form.get('guestRole') ?? '');
		const guestBefore = getGuestRole();
		setGuestRole(guest && known.has(guest) ? guest : null);
		const join = String(form.get('joinRole') ?? '');
		const joinBefore = getJoinRole();
		setJoinRole(join && known.has(join) ? join : null);
		// Beitritte empfangen (oder nicht mehr): Gateway mit passenden Intents neu verbinden.
		if (joinBefore !== getJoinRole()) refreshGateway();
		const names = getGameRanks();
		const roleName = (id?: string) => (id ? (listRoles().find((r) => r.id === id)?.name ?? id) : '—');
		const changes = Object.fromEntries(
			[...new Set([...Object.keys(before), ...Object.keys(map)])]
				.filter((k) => before[k] !== map[k])
				.map((k) => [names[k] ?? `Rang ${k}`, `${roleName(before[k])} → ${roleName(map[k])}`])
		);
		if (joinBefore !== getJoinRole()) changes['Beitrittsrolle'] = `${roleName(joinBefore ?? undefined)} → ${roleName(getJoinRole() ?? undefined)}`;
		if (guestBefore !== getGuestRole()) changes['Gastrolle'] = `${roleName(guestBefore ?? undefined)} → ${roleName(getGuestRole() ?? undefined)}`;
		if (Object.keys(changes).length) audit(locals, 'roles.ranks', undefined, changes);
		return { ranksSaved: true };
	},
	joinBackfill: async ({ locals, request }) => {
		requireInstanceAdmin(locals);
		const mode = (await request.formData()).get('mode') === 'all' ? 'all' : 'unroled';
		try {
			const result = await backfillJoinRole(mode);
			if (result.added) audit(locals, 'roles.rank-sync', { label: 'Beitrittsrolle', url: '/admin/roles' }, { nachträglich: `${result.added} Mitglieder` });
			return { joinBackfilled: result };
		} catch (e) {
			return fail(400, { error: e instanceof Error ? e.message : 'Vergabe nicht möglich' });
		}
	},
	logChannel: async ({ locals, request }) => {
		requireInstanceAdmin(locals);
		const value = String((await request.formData()).get('logChannel') ?? '');
		if (value && !/^\d{17,20}$/.test(value)) return fail(400, { error: 'Ungültiger Kanal' });
		const before = getBotLogChannel();
		setBotLogChannel(value || null);
		if (before !== (value || null)) audit(locals, 'roles.ranks', undefined, { Protokollkanal: `${before ?? '—'} → ${value || '—'}` });
		if (value && value !== before) logAction('📋 Ab jetzt protokolliert der Bot hier jede Änderung, die er auf dem Server vornimmt.');
		return { logChannelSaved: true };
	},
	// Rang von Hand: gilt, bis das Spiel (Battle.net, InnkeeperSync) die Änderung selbst meldet.
	rankOverride: async ({ locals, request }) => {
		requireInstanceAdmin(locals);
		const form = await request.formData();
		const characterId = Number(form.get('character'));
		const rawRank = String(form.get('rank') ?? '');
		const rank = rawRank === '' ? null : Number(rawRank);
		if (!Number.isInteger(characterId) || characterId <= 0) return fail(400, { error: 'Wähle einen Charakter.' });
		if (rank !== null && (!Number.isInteger(rank) || rank < 0 || rank > 20)) return fail(400, { error: 'Ungültiger Rang' });
		try {
			const { choice, result } = await setRankOverride(characterId, rank, locals);
			return { rankOverridden: choice.name, rankSynced: result?.changed.length ?? 0, rankErrors: result?.errors ?? [] };
		} catch (e) {
			return fail(400, { error: e instanceof Error ? e.message : 'Rang nicht gesetzt' });
		}
	},
	// Dauerhafter Rang für Discord-Mitglieder ohne Konto auf der Seite.
	discordRank: async ({ locals, request }) => {
		requireInstanceAdmin(locals);
		const form = await request.formData();
		const member = String(form.get('member') ?? '');
		const rawRank = String(form.get('rank') ?? '');
		const rank = rawRank === '' ? null : Number(rawRank);
		if (!/^\d{17,20}$/.test(member)) return fail(400, { error: 'Wähle ein Discord-Mitglied.' });
		if (rank !== null && (!Number.isInteger(rank) || rank < 0 || rank > 20)) return fail(400, { error: 'Ungültiger Rang' });
		try {
			const result = await setDiscordRank(member, rank, locals);
			return { discordRanked: result.rank ? `${result.name}: ${result.rank}` : `${result.name}: aufgehoben` };
		} catch (e) {
			return fail(400, { error: e instanceof Error ? e.message : 'Rang nicht gesetzt' });
		}
	},
	rankSync: async ({ locals }) => {
		requireInstanceAdmin(locals);
		try {
			const result = await syncRankRolesNow(locals);
			if (!result) return fail(400, { error: 'Nichts abzugleichen: Ordne zuerst mindestens einem Rang eine Rolle zu (Bot erforderlich).' });
			return { rankSynced: result.changed.length, rankErrors: result.errors };
		} catch (e) {
			return fail(400, { error: e instanceof Error ? e.message : 'Abgleich nicht möglich' });
		}
	},
	sync: async ({ locals }) => {
		requireInstanceAdmin(locals);
		try {
			const synced = await syncRolesFromBot();
			audit(locals, 'roles.sync', undefined, { roles: synced });
			return { synced };
		} catch (e) {
			return fail(400, { error: e instanceof Error ? e.message : 'Synchronisierung nicht möglich' });
		}
	}
};
