import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// L'addon publié sur CurseForge et Wago : deux fichiers TOC (générique et Forever « Camelot »)
// qui doivent rester identiques, et une version annoncée dans son journal.
const dir = 'addon/InnkeeperSync';
const toc = readFileSync(`${dir}/InnkeeperSync.toc`, 'utf8');
const field = (name: string) => new RegExp(`^## ${name}: (.+)$`, 'm').exec(toc)?.[1].trim();

describe('addon InnkeeperSync', () => {
	it('a deux fichiers TOC identiques, pour l’interface de Forever', () => {
		expect(readFileSync(`${dir}/InnkeeperSync_Camelot.toc`, 'utf8')).toBe(toc);
		expect(field('Interface')).toBe('16001');
		expect(field('SavedVariables')).toBe('InnkeeperSyncDB');
	});

	// Fork ab 1.5.0: Notizen und Zone werden exportiert, Offiziersnotizen aber nur, wenn der
	// Spieler sie im Spiel sehen darf, und die Zone nur für Mitglieder, die online sind.
	it('exportiert Offiziersnotizen nur mit Recht darauf, die Zone nur online', () => {
		const lua = readFileSync(`${dir}/InnkeeperSync.lua`, 'utf8');
		const roster = lua.slice(lua.indexOf('local function readRoster'), lua.indexOf('local function readGuildProfessions'));
		expect(roster).toMatch(/CanViewOfficerNote/);
		expect(roster).toMatch(/officerNote = officer and /);
		expect(roster).toMatch(/zone = online and /);
	});

	it('annonce sa version dans son journal des modifications', () => {
		const version = field('Version');
		expect(version).toMatch(/^\d+\.\d+\.\d+$/);
		expect(readFileSync(`${dir}/CHANGELOG.md`, 'utf8')).toMatch(new RegExp(`^## ${version!.replace(/\./g, '\\.')}$`, 'm'));
	});
});
