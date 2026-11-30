// Contrôle du dossier drizzle/ : un numéro par migration, et le journal de Drizzle
// (meta/_journal.json) qui reprend exactement les fichiers, dans l'ordre.
// Le cas visé : deux pull requests ont généré chacune leur migration avec le même numéro.

type Journal = { entries: { idx: number; tag: string }[] };

const number = (name: string) => name.match(/^(\d+)_/)?.[1];

/** Problèmes trouvés, en français ; tableau vide si tout est cohérent. */
export function migrationProblems(sqlFiles: string[], journal: Journal): string[] {
	const problems: string[] = [];
	const tags = sqlFiles.map((f) => f.replace(/\.sql$/, '')).sort();

	const byNumber = new Map<string, string[]>();
	for (const tag of tags) {
		const n = number(tag);
		if (!n) problems.push(`${tag}.sql: Name ohne Nummer.`);
		else byNumber.set(n, [...(byNumber.get(n) ?? []), tag]);
	}
	for (const [n, same] of byNumber)
		if (same.length > 1)
			problems.push(`Migrationen ${n} doppelt: ${same.join(', ')}. Behalte die erste, lösche die andere und starte npm run db:generate erneut.`);

	const inJournal = new Set(journal.entries.map((e) => e.tag));
	for (const tag of tags) if (!inJournal.has(tag)) problems.push(`${tag}.sql fehlt im Journal (drizzle/meta/_journal.json).`);
	for (const { tag } of journal.entries) if (!tags.includes(tag)) problems.push(`Journaleintrag ${tag} ohne .sql-Datei.`);

	journal.entries.forEach((e, i) => {
		if (e.idx !== i) problems.push(`Journaleintrag ${e.tag}: Nummer ${e.idx}, erwartet ${i}.`);
		else if (Number(number(e.tag)) !== i) problems.push(`Journaleintrag ${e.tag}: Datei nummeriert mit ${number(e.tag)}, erwartet ${i}.`);
	});
	return problems;
}
