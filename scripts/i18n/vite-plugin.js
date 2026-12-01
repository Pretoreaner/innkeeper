// @ts-nocheck (Hilfsskript in JavaScript, nicht Teil der Seite)
// Vite-Plugin: übersetzt beim Bauen die deutschen Texte des Quellcodes in die Sprache der
// Installation (INNKEEPER_LANG), anhand von src/i18n/<sprache>.json. Für Deutsch tut es nichts.
// Fehlt eine Übersetzung, bleibt der deutsche Text stehen.
import fs from 'node:fs';
import path from 'node:path';
import { translate } from './units.js';

export function i18n(lang) {
	let root = process.cwd();
	let catalog = null;
	const problems = new Set();
	return {
		name: 'innkeeper-i18n',
		enforce: 'pre',
		configResolved(config) {
			root = config.root;
		},
		buildStart() {
			if (lang === 'de') return;
			const file = path.join(root, 'src', 'i18n', `${lang}.json`);
			if (!fs.existsSync(file)) this.error(`Keine Übersetzung für „${lang}“: ${path.relative(root, file)} fehlt.`);
			catalog = JSON.parse(fs.readFileSync(file, 'utf8'));
		},
		transform(code, id) {
			if (!catalog || id.includes('?') || !/\.(ts|svelte)$/.test(id)) return null;
			const rel = path.relative(root, id).split(path.sep).join('/');
			if (!rel.startsWith('src/') || rel.endsWith('.test.ts') || rel.startsWith('src/test/')) return null;
			const found = [];
			const out = translate(code, rel, catalog, found);
			for (const p of found) problems.add(p);
			return out === code ? null : { code: out, map: null };
		},
		buildEnd() {
			if (problems.size) this.warn(`Übersetzung „${lang}“: ${problems.size} Texte nicht ersetzt:\n${[...problems].join('\n')}`);
		}
	};
}
