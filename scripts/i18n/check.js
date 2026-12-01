// @ts-nocheck (Hilfsskript in JavaScript, nicht Teil der Seite)
// Prüfwerkzeug für Übersetzungen (src/i18n/<sprache>.json).
//   node scripts/i18n/check.js fr             fehlende und unpassende Übersetzungen anzeigen
//   node scripts/i18n/check.js es --template  src/i18n/es.json anlegen bzw. um fehlende Texte ergänzen
// Die Texte des Quellcodes sind deutsch; jede Sprache ordnet ihnen eine Übersetzung zu.
import fs from 'node:fs';
import path from 'node:path';
import { collectUnits, incompatible, lookup } from './units.js';

const [lang, flag] = process.argv.slice(2);
if (!lang || lang === 'de') {
	console.error('Aufruf: node scripts/i18n/check.js <sprache> [--template]   (z. B. fr, en, es)');
	process.exit(1);
}
const root = process.cwd();
const file = path.join(root, 'src', 'i18n', `${lang}.json`);
const catalog = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { strings: {}, files: {} };
catalog.strings ??= {};
catalog.files ??= {};

const sources = [];
(function walk(dir) {
	for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
		const p = path.join(dir, e.name);
		if (e.isDirectory()) walk(p);
		else if (/\.(ts|svelte)$/.test(e.name) && !e.name.endsWith('.d.ts') && !e.name.endsWith('.test.ts')) sources.push(p);
	}
})(path.join(root, 'src'));

const missing = new Map();
const wrong = [];
for (const p of sources) {
	const rel = path.relative(root, p).split(path.sep).join('/');
	if (rel.startsWith('src/test/')) continue;
	for (const u of collectUnits(fs.readFileSync(p, 'utf8'), rel)) {
		const tr = lookup(catalog, rel, u.text);
		if (tr === undefined || tr === '') {
			if (!missing.has(u.text)) missing.set(u.text, rel);
		} else if (tr !== u.text) {
			const why = incompatible(u, tr);
			if (why) wrong.push(`${rel}: ${why}: „${u.text}“ → „${tr}“`);
		}
	}
}

if (flag === '--template') {
	for (const text of missing.keys()) catalog.strings[text] = '';
	fs.writeFileSync(file, JSON.stringify(catalog, null, '\t') + '\n');
	console.log(`${path.relative(root, file)}: ${missing.size} Texte zum Übersetzen ergänzt (leere Werte).`);
} else {
	for (const [text, where] of missing) console.log(`fehlt  ${where}: ${JSON.stringify(text)}`);
	for (const w of wrong) console.log(`falsch ${w}`);
	console.log(`\n${lang}: ${missing.size} Texte ohne Übersetzung (bleiben deutsch, oft Technisches wie Adressen), ${wrong.length} unpassend.`);
}
