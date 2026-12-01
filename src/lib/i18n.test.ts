import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { collectUnits, incompatible, lookup, translate } from '../../scripts/i18n/units.js';

// Sprachkataloge (src/i18n): jede Übersetzung muss zum deutschen Text passen (gleiche Variablen,
// gleiche HTML-Tags), sonst bliebe beim Bauen der deutsche Text stehen.
const catalogs = fs.readdirSync('src/i18n').filter((f) => f.endsWith('.json'));

function sources(dir: string, acc: string[] = []) {
	for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
		const p = path.join(dir, e.name);
		if (e.isDirectory()) sources(p, acc);
		else if (/\.(ts|svelte)$/.test(e.name) && !e.name.endsWith('.test.ts') && !e.name.endsWith('.d.ts') && !p.includes(`${path.sep}test${path.sep}`)) acc.push(p);
	}
	return acc;
}

describe('Übersetzungen', () => {
	it('ersetzt Texte und lässt Ausdrücke stehen', () => {
		const catalog = { strings: { 'Hallo ${name}!': 'Bonjour ${name} !', Speichern: 'Enregistrer' } };
		expect(translate("const a = `Hallo ${name}!`; const b = 'Speichern';", 'src/x.ts', catalog)).toBe("const a = `Bonjour ${name} !`; const b = 'Enregistrer';");
		const problems: string[] = [];
		expect(translate('const a = `Hallo ${name}!`;', 'src/x.ts', { strings: { 'Hallo ${name}!': 'Bonjour ${autre} !' } }, problems)).toBe('const a = `Hallo ${name}!`;');
		expect(problems).toHaveLength(1);
	});

	it.each(catalogs)('%s passt zum Quelltext', (file) => {
		const catalog = JSON.parse(fs.readFileSync(path.join('src/i18n', file), 'utf8'));
		const wrong: string[] = [];
		for (const p of sources('src')) {
			const rel = p.split(path.sep).join('/');
			for (const u of collectUnits(fs.readFileSync(p, 'utf8'), rel)) {
				const tr = lookup(catalog, rel, u.text);
				if (!tr || tr === u.text) continue;
				const why = incompatible(u, tr);
				if (why) wrong.push(`${rel}: ${why}: ${u.text}`);
			}
		}
		expect(wrong).toEqual([]);
	});
});
