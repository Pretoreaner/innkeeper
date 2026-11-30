<script lang="ts">
	import { AUDIT_ACTIONS, type AuditAction } from '$lib/audit';

	let { data } = $props();

	const label = (action: string) => AUDIT_ACTIONS[action as AuditAction]?.label ?? action;

	// Deutsche Anzeige der (intern französischen) Detailschlüssel des Protokolls.
	const DETAIL_LABELS: Record<string, string> = {
		action: 'Aktion', apres: 'nachher', avant: 'vorher', avis: 'Meinung', avisDefavorables: 'ablehnende Stimmen',
		bot: 'Bot', caracteres: 'Zeichen', champs: 'Felder', cle: 'Schlüssel', cleSecrete: 'Client-Secret',
		commentaire: 'Kommentar', connexion: 'Verbindung', date: 'Datum', discord: 'Discord', export: 'Export',
		genre: 'Art', guilde: 'Gilde', horsGuilde: 'außerhalb der Gilde', importance: 'Wichtigkeit', inscrits: 'Angemeldete',
		membres: 'Mitglieder', message: 'Nachricht', note: 'Notiz', par: 'von', persos: 'Charaktere', portee: 'Umfang',
		reconnus: 'erkannt', region: 'Region', roles: 'Rollen', roster: 'Roster', sansFiche: 'ohne Eintrag',
		serveur: 'Server', synchronises: 'synchronisiert', valeur: 'Wert', visibilite: 'Sichtbarkeit'
	};
	const detailLabel = (key: string) => DETAIL_LABELS[key] ?? key;

	// Détail affichable : « avant → après » pour une modification, valeur brute sinon.
	function show(value: unknown): string {
		if (value && typeof value === 'object' && 'avant' in value && 'apres' in value) {
			const v = value as { avant: unknown; apres: unknown };
			return `${show(v.avant)} → ${show(v.apres)}`;
		}
		if (Array.isArray(value)) return value.map(show).join(', ') || '—';
		if (value && typeof value === 'object') return JSON.stringify(value);
		return value === null || value === undefined || value === '' ? '—' : String(value);
	}

	function pageUrl(page: number) {
		const params = new URLSearchParams(Object.entries(data.filters).filter(([, v]) => v));
		if (page > 1) params.set('page', String(page));
		return `?${params}`;
	}

	function submit(e: Event) {
		(e.currentTarget as HTMLInputElement | HTMLSelectElement).form?.requestSubmit();
	}
</script>

<h1>Protokoll</h1>
<p class="muted intro">
	Aktionen der Offiziere und des Admins auf der Seite: Einträge anderer Spieler, Roster, Rollen, Konfiguration,
	Admin-Anmeldungen. Nur für den Instanz-Admin sichtbar. Einträge, die älter als 12 Monate sind, werden
	automatisch gelöscht.
</p>

<form method="GET" class="card row filters">
	<label>
		Wer
		<select name="qui" value={data.filters.qui} onchange={submit}>
			<option value="">Alle</option>
			{#each data.actors as name (name)}<option value={name}>{name}</option>{/each}
		</select>
	</label>
	<label>
		Was
		<select name="quoi" value={data.filters.quoi} onchange={submit}>
			<option value="">Alle Aktionen</option>
			{#each data.groups as group (group)}<option value={group}>{group}</option>{/each}
		</select>
	</label>
	<label>
		Von
		<input type="date" name="du" value={data.filters.du} onchange={submit} />
	</label>
	<label>
		Bis
		<input type="date" name="au" value={data.filters.au} onchange={submit} />
	</label>
	<noscript><button>Filtern</button></noscript>
	<a href="/admin/journal" class="muted">Zurücksetzen</a>
</form>

{#if data.entries.length === 0}
	<p class="card muted">Keine Aktionen gespeichert{data.filters.qui || data.filters.quoi || data.filters.du || data.filters.au ? ' für diese Filter' : ''}.</p>
{:else}
	<ol class="entries">
		{#each data.entries as e (e.id)}
			<li class="card entry" class:failed={e.action === 'admin.login-failed'}>
				<div class="line">
					<time class="muted">{e.when}</time>
					<span>
						{#if e.action !== 'admin.login-failed'}<strong>{e.actorName}</strong>{/if}
						{e.action === 'admin.login-failed' ? `${label(e.action)} (Benutzername „${e.actorName}“)` : label(e.action)}{#if e.targetLabel}:
							{#if e.targetUrl}<a href={e.targetUrl}>{e.targetLabel}</a>{:else}<em>{e.targetLabel}</em>{/if}
						{/if}
					</span>
					<span class="who">{e.actorType === 'local-admin' ? 'lokaler Admin' : e.actorType === 'discord' ? 'Discord' : ''}</span>
				</div>
				{#if e.details || e.ip}
					<dl class="details">
						{#each Object.entries(e.details ?? {}) as [key, value] (key)}
							<div><dt>{detailLabel(key)}</dt><dd>{show(value)}</dd></div>
						{/each}
						{#if e.ip}<div><dt>Adresse</dt><dd>{e.ip}</dd></div>{/if}
					</dl>
				{/if}
			</li>
		{/each}
	</ol>
	<nav class="row pager">
		{#if data.page > 1}<a class="button secondary" href={pageUrl(data.page - 1)}>Neuere</a>{/if}
		{#if data.hasMore}<a class="button secondary" href={pageUrl(data.page + 1)}>Ältere</a>{/if}
	</nav>
{/if}

<style>
	.intro {
		max-width: 65ch;
	}
	.filters {
		align-items: end;
		margin-bottom: 1rem;
	}
	.filters label {
		min-width: 9rem;
	}
	.entries {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.5rem;
	}
	.entry {
		padding: 0.7rem 1rem;
		display: grid;
		gap: 0.4rem;
	}
	.entry.failed {
		border-color: color-mix(in srgb, var(--danger) 50%, var(--border));
	}
	.line {
		display: grid;
		grid-template-columns: 10.5rem 1fr auto;
		gap: 0.75rem;
		align-items: baseline;
	}
	@media (max-width: 40rem) {
		.line {
			grid-template-columns: 1fr;
			gap: 0.15rem;
		}
	}
	time {
		font-variant-numeric: tabular-nums;
		font-size: 0.88rem;
	}
	.who {
		font-size: 0.78rem;
		color: var(--muted);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}
	.details {
		margin: 0;
		display: grid;
		gap: 0.15rem;
		font-size: 0.88rem;
		padding-left: 11.25rem;
	}
	@media (max-width: 40rem) {
		.details {
			padding-left: 0;
		}
	}
	.details div {
		display: flex;
		gap: 0.5rem;
	}
	.details dt {
		color: var(--muted);
		min-width: 6rem;
	}
	.details dd {
		margin: 0;
		word-break: break-word;
	}
	.pager {
		margin-top: 1rem;
	}
</style>
