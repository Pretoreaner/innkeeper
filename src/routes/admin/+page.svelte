<script lang="ts">
	import { LOCALE } from '$lib/lang';
	import { enhance } from '$app/forms';
	import GameBadge from '$lib/components/GameBadge.svelte';
	import Glyph from '$lib/components/Glyph.svelte';
	import HomonymWarning from '$lib/components/HomonymWarning.svelte';
	import MemberTable from '$lib/components/MemberTable.svelte';
	import PauseForm from '$lib/components/PauseForm.svelte';
	import { keepValues } from '$lib/forms';
	import { className, classColor, fullName, specRole } from '$lib/labels';

	let { data, form } = $props();
	const cfg = $derived(data.config);
	const withoutCharacter = $derived(data.players.filter((p) => p.characters.length === 0).length);

	const PERMISSION_LABELS = { officer: 'Offizier', member: 'Mitglied' } as const;
	const dateFormat = new Intl.DateTimeFormat(LOCALE.bcp47, { dateStyle: 'short', timeStyle: 'short' });
	const dayFormat = new Intl.DateTimeFormat(LOCALE.bcp47, { dateStyle: 'medium' });
	let copied = $state(false);

	// Mentions Discord (<@id>) à coller dans un message pour relancer tout le monde d'un coup.
	async function copyMentions() {
		const text = (data.missing ?? []).map((m) => `<@${m.id}>`).join(' ');
		await navigator.clipboard.writeText(text);
		copied = true;
		setTimeout(() => (copied = false), 2500);
	}
</script>

{#if data.welcome}
	<section class="card welcome">
		<h2>Installation abgeschlossen 🎉</h2>
		<ol>
			{#if data.discordReady}
				<li>Öffne ein privates Fenster und melde dich mit Discord an: Deine Rollen erscheinen dann unter <a href="/admin/roles">Discord-Rollen</a>.</li>
				<li>Lege die Rolle(n) <strong>Offizier</strong> fest und wähle, wer auf die Seite zugreifen darf.</li>
			{:else}
				<li>Richte die <a href="/admin/discord">Discord-Verbindung</a> ein: Ohne sie können sich die Spieler nicht anmelden.</li>
			{/if}
			<li>Vervollständige das <a href="/admin/guilde">Gildenprofil</a>, wann du willst.</li>
			<li>Teile die Adresse der Seite im Discord der Gilde.</li>
		</ol>
	</section>
{/if}

<div class="page-head">
	<div>
		<h1>Spieler</h1>
		<p class="sub">{data.players.length} Spieler mindestens einmal angemeldet · {withoutCharacter} ohne eingetragenen Charakter{#if data.gameImportAt} · Spieldaten vom {dateFormat.format(data.gameImportAt)}{/if}</p>
	</div>
</div>

{#if form?.error}<p class="notice bad">{form.error}</p>{/if}
{#if form?.archived}<p class="notice ok">Konto von {form.archived} archiviert. Es steht unter <a href="/admin/anciens">Ehemalige Mitglieder</a>.</p>{/if}
{#if data.missingError}<p class="notice warn">{data.missingError}</p>{/if}
{#if data.missing?.length}
	<details class="card missing">
		<summary>
			<strong>Auf Discord, ohne Konto auf der Seite</strong> <span class="muted">({data.missing.length})</span>
		</summary>
		<p class="muted small">
			Servermitglieder, deren Rolle Zugriff auf die Seite gibt, die sich aber nie angemeldet haben. Späher und
			Bots werden nicht gezählt.
		</p>
		<div class="row">
			<button class="secondary" onclick={copyMentions}>{copied ? 'Erwähnungen kopiert ✔' : 'Erwähnungen kopieren'}</button>
			<span class="muted small">Zum Einfügen in eine Discord-Nachricht, um alle auf einmal zu erinnern.</span>
		</div>
		<ul class="missing-list">
			{#each data.missing as m (m.id)}
				<li>
					{#if m.avatar}<img src={m.avatar} alt="" />{:else}<span class="no-avatar"></span>{/if}
					<span>
						<strong>{m.name}</strong>
						<span class="muted small">@{m.username} · {m.topRole ?? (m.permission === 'officer' ? 'Offizier' : 'Mitglied')} · auf dem Discord seit {dayFormat.format(m.joinedAt)}</span>
					</span>
				</li>
			{/each}
		</ul>
	</details>
{:else if data.missing}
	<p class="muted small">Alle Discord-Mitglieder mit Zugriff auf die Seite haben sich bereits angemeldet.</p>
{/if}

<MemberTable
	rows={data.players}
	thresholds={data.thresholds}
	seniorDays={data.reviewDays}
	detailLabel="Details"
	columns={[
		{ key: 'rang', label: 'Rang', value: (p) => p.rank?.order },
		{ key: 'rerolls', label: 'Rerolls', value: (p) => p.characters.filter((c) => !c.isMain).length, first: 'desc' }
	]}
>
	{#snippet cell(p, key)}
		{#if key === 'rang'}
			{p.rank?.name ?? (p.permission ? PERMISSION_LABELS[p.permission] : '·')}
			{#if !p.permission}<span class="badge plain">Ohne Zugriff</span>{/if}
		{:else}
			<span class="num">{p.characters.filter((c) => !c.isMain).length || '·'}</span>
		{/if}
	{/snippet}
	{#snippet detail(p)}
		{#if p.characters.length}
			<ul class="chars">
				{#each p.characters as c (c.id)}
					<li>
						<a href="/persos/{c.id}" class="cls"><span class="dot" style:--c={classColor(cfg, c.class)}></span>{fullName(c)}</a>
						{#if c.isMain}<span class="badge main">Main</span>{/if}
						<GameBadge character={c} importAt={data.gameImportAt} />
						<HomonymWarning homonyms={data.homonyms[c.id]} viewerId={p.id} compact />
						<span class="muted small">
							{className(cfg, c.class)}
							· {specRole(cfg, c.class, c.spec, c.role)}
							{#if c.spec2 || c.role2}/ {specRole(cfg, c.class, c.spec2, c.role2)}{/if}
							· St. {c.level}{#if c.lastOnlineAt} · im Spiel gesehen am {dayFormat.format(c.lastOnlineAt)}{/if}
						</span>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="muted small none">Kein Charakter.</p>
		{/if}
		<div class="pause"><PauseForm pause={p.pause} userId={p.id} /></div>
		{#if !p.officer}
			<details class="archive">
				<summary class="small">Dieses Konto archivieren</summary>
				<p class="muted small">
					Für ein Konto, das nie in der Gilde gesehen wurde oder unbekannt ist: Es hat keinen Zugriff mehr auf die Seite und verschwindet überall, außer unter
					<a href="/admin/anciens">Ehemalige Mitglieder</a>, wo man die Archivierung aufheben kann. Taucht es einmal in der Gilde im Spiel auf, wird es automatisch wiederhergestellt.
				</p>
				<form method="POST" action="?/archive" use:enhance={keepValues} class="row">
					<input type="hidden" name="userId" value={p.id} />
					<input name="comment" maxlength="500" placeholder="Warum? (optional)" aria-label="Grund für die Archivierung von {p.name}" />
					{#if data.botReady}<label class="check small"><input type="checkbox" name="removeRoles" checked /> Der Bot entfernt die Mitgliedsrollen auf Discord</label>{/if}
					<button class="secondary small">Archivieren</button>
				</form>
			</details>
		{/if}
		<div class="row foot">
			<a class="button secondary small" href="/persos/nouveau?pour={p.id}"><Glyph name="plus" size={15} /> Charakter</a>
			<span class="muted small">@{p.username} · letzte Anmeldung mit Discord auf der Seite: {dateFormat.format(p.lastLogin)}</span>
		</div>
	{/snippet}
</MemberTable>

<details class="card thresholds" open={Boolean(form?.saved || form?.thresholdError)}>
	<summary><strong>Aktivitätsschwellen</strong></summary>
	<p class="muted small">Ein Spieler wird nach seinem zuletzt im Spiel gesehenen Charakter eingestuft (Battle.net oder Addon), Main oder Twink. Diese Schwellen gelten auch für Fortschritt und Statistik.</p>
	{#if form?.thresholdError}<p class="notice bad">{form.thresholdError}</p>{/if}
	<form method="POST" action="?/thresholds" use:enhance={keepValues} class="row">
		<label>Aktiv bis (Tage) <input name="activeDays" type="number" min="1" max="180" required value={data.thresholds.activeDays} /></label>
		<label>Inaktiv ab mehr als (Tage) <input name="quietDays" type="number" min="2" max="365" required value={data.thresholds.quietDays} /></label>
		<button class="secondary">Speichern</button>
		{#if form?.saved}<span class="muted small" role="status">Gespeichert ✔</span>{/if}
	</form>
</details>

<style>
	.missing {
		display: grid;
		gap: 0.6rem;
		margin-bottom: 1rem;
	}
	.missing summary {
		cursor: pointer;
	}
	.missing p {
		margin: 0;
	}
	.missing-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(18rem, 1fr));
		gap: 0.5rem 1rem;
	}
	.missing-list li {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.missing-list li > span {
		display: grid;
		min-width: 0;
	}
	.missing-list img,
	.no-avatar {
		width: 28px;
		height: 28px;
		border-radius: 50%;
		flex-shrink: 0;
		background: var(--surface-2);
	}
	.welcome {
		margin-bottom: 2rem;
	}
	.welcome h2 {
		margin-top: 0;
	}
	.welcome ol {
		margin: 0;
		padding-left: 1.25rem;
		display: grid;
		gap: 0.35rem;
	}
	.chars {
		list-style: none;
		display: grid;
		gap: 0.375rem;
		margin: 0;
		padding: 0;
	}
	.chars li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.625rem;
	}
	.chars a {
		color: var(--text);
		font-weight: 500;
	}
	.none {
		margin: 0;
	}
	.pause,
	.archive,
	.foot {
		margin-top: 0.75rem;
	}
	.archive summary {
		cursor: pointer;
		color: var(--muted);
	}
	.archive p {
		margin: 0.4rem 0;
		max-width: 75ch;
	}
	.archive input[name='comment'] {
		width: auto;
		min-width: 14rem;
	}
	.thresholds {
		margin-top: 1.5rem;
	}
	.thresholds .row {
		align-items: flex-end;
	}
	.thresholds input {
		display: block;
		max-width: 9rem;
		margin-top: 0.25rem;
	}
</style>
