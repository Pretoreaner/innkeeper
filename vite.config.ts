import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';
import { i18n } from './scripts/i18n/vite-plugin.js';

// Sprache der Installation (src/i18n/README.md). Die Tests laufen immer mit dem deutschen Quelltext.
const lang = process.env.VITEST ? 'de' : process.env.INNKEEPER_LANG?.trim() || 'de';

export default defineConfig({
	plugins: [i18n(lang), sveltekit()],
	define: { __INNKEEPER_LANG__: JSON.stringify(lang) },
	test: {
		include: ['src/**/*.test.ts', 'companion/src/**/*.test.ts'],
		environment: 'node',
		// Chaque fichier de test a sa propre base SQLite temporaire (voir le fichier de préparation).
		setupFiles: ['src/test/setup.ts'],
		// Langsame Server (z. B. Docker-Build auf einem kleinen VPS): Der Zugriffstest lädt alle Seiten und braucht dort länger als 5 s.
		testTimeout: 60_000,
		hookTimeout: 60_000
	}
});
