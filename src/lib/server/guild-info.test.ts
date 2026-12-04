import { afterEach, describe, expect, it, vi } from 'vitest';
import { createUser, horde } from '../../test/helpers';
import { rosterNotes, twinkOfNote } from './arsenal';
import { createCharacter } from './characters';
import { applyImport, planImport, readExport } from './game-import';
import { updateGuildInfo } from './guild-info';
import { getGameRosterExtras, getGuildInfo, setDiscord, setGuildInfoChannel } from './settings';

horde();

const sheet = (userId: string, name: string) =>
	createCharacter(userId, {
		name,
		surname: 'Haal',
		race: 'troll',
		class: 'shaman',
		spec: 'restoration',
		role: 'healer',
		spec2: null,
		role2: null,
		level: 1,
		professions: [],
		recipes: null,
		pve: null,
		pvp: null,
		notes: null,
		isMain: true
	});

/** Export des Addons ab 1.5.0, wie ihn das Spiel schreibt. */
const lua = (at: number, officer: boolean, motd: string) => `InnkeeperSyncDB = {
	["format"] = 1,
	["exportedAt"] = ${at},
	["officerNotes"] = ${officer},
	["guildInfo"] = { ["motd"] = "${motd}", ["info"] = "Raids Mi und So" },
	["roster"] = {
		{ ["name"] = "Notiz Haal", ["level"] = 60, ["class"] = "SHAMAN", ["rank"] = "Gildenrat", ["rankIndex"] = 1, ["online"] = true, ["note"] = "Heiler", ${officer ? '["officerNote"] = "zuverlässig",' : ''} ["zone"] = "Orgrimmar" },
		{ ["name"] = "Zweit Haal", ["level"] = 20, ["class"] = "WARRIOR", ["rank"] = "Twink", ["rankIndex"] = 5, ["note"] = "Twink von Notiz" },
	},
}`;

describe('Gildenfenster: Notizen, Zone, Nachricht des Tages', () => {
	afterEach(() => vi.unstubAllGlobals());

	it('übernimmt Notizen und Zone; Offiziersnotizen bleiben, wenn der Exporteur sie nicht sieht', () => {
		createUser('800000000000000001');
		const notiz = sheet('800000000000000001', 'Notiz');
		applyImport(planImport(readExport(lua(1793600000, true, 'Hallo'))), { by: 'Notiz', via: 'sync' });
		expect(getGameRosterExtras()?.members['notiz haal']).toEqual({ note: 'Heiler', officerNote: 'zuverlässig', zone: 'Orgrimmar' });

		// Ein Mitglied ohne Recht auf Offiziersnotizen synchronisiert: die Notiz bleibt.
		applyImport(planImport(readExport(lua(1793600100, false, 'Hallo'))), { by: 'Zweit', via: 'sync' });
		expect(getGameRosterExtras()?.members['notiz haal']?.officerNote).toBe('zuverlässig');

		// Battle.net kennt keine Notizen: nichts geht verloren.
		applyImport(planImport({ format: 1, exportedAt: 1793600200, roster: [{ name: 'Notiz Haal', level: 60, class: 'SHAMAN', rank: null, rankIndex: 1 }] }), { by: 'Battle.net', via: 'battlenet' });
		expect(getGameRosterExtras()?.members['notiz haal']?.note).toBe('Heiler');

		// Offiziersnotizen nur für Offiziere.
		expect(rosterNotes(false)?.byCharacter(notiz.id)).toEqual({ note: 'Heiler', officerNote: null, zone: 'Orgrimmar' });
		expect(rosterNotes(true)?.byCharacter(notiz.id)?.officerNote).toBe('zuverlässig');
		expect(rosterNotes(false)?.byName('Zweit Haal')?.note).toBe('Twink von Notiz');
	});

	it('erkennt „Twink von …“ in der Notiz', () => {
		expect(twinkOfNote('Twink von Thara')).toBe('Thara');
		expect(twinkOfNote('twink: Thara')).toBe('Thara');
		expect(twinkOfNote('Alt von Óskar, Bank')).toBe('Óskar');
		expect(twinkOfNote('Tharas Twink')).toBe('Tharas');
		expect(twinkOfNote("Thara's Alt")).toBe('Thara');
		expect(twinkOfNote('Heiler, Raid Mi')).toBeNull();
		expect(twinkOfNote(null)).toBeNull();
	});

	it('postet Nachricht des Tages und Gildeninfo bei einer Änderung im gewählten Kanal', async () => {
		setDiscord({ clientId: '111111111111111111', clientSecret: 'secret-secret-123', guildId: '222222222222222222', botToken: 'b' });
		const posts: { url: string; body: string }[] = [];
		vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
			posts.push({ url, body: String(init.body ?? '') });
			return Response.json({ id: '1' });
		});
		setGuildInfoChannel('333333333333333333');
		const before = getGuildInfo()!;
		// Gleicher Stand: nichts.
		expect(await updateGuildInfo({ motd: before.motd, info: before.info }, 'x', before.at + 1)).toBe(false);
		// Älterer Export: nichts.
		expect(await updateGuildInfo({ motd: 'Alt', info: null }, 'x', before.at - 1000)).toBe(false);
		expect(await updateGuildInfo({ motd: 'Raid heute 20 Uhr', info: before.info }, 'Notiz', before.at + 2)).toBe(true);
		const post = posts.find((p) => p.url.includes('/channels/333333333333333333/messages'));
		expect(post?.body).toContain('Raid heute 20 Uhr');
		expect(post?.body).not.toContain('Gildeninformationen');
		expect(getGuildInfo()).toMatchObject({ motd: 'Raid heute 20 Uhr', by: 'Notiz' });
	});
});
