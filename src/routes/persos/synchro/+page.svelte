<script lang="ts">
	import { LOCALE } from '$lib/lang';
	import { enhance } from '$app/forms';
	import { APP_RELEASES_URL, PLAYER_GUIDE_URL } from '$lib/project';

	let { data, form } = $props();
	const dateFormat = new Intl.DateTimeFormat(LOCALE.bcp47, { dateStyle: 'medium', timeStyle: 'short' });
	const DOWNLOAD = `${APP_RELEASES_URL}/latest/download/InnkeeperSync-Setup.exe`;
	let copied = $state(false);

	// Clé créée par « Connecter InnkeeperSync » : on l'envoie à l'application par son lien.
	$effect(() => {
		if (form?.link) window.location.href = form.link;
	});

	let auctionBusy = $state(false);
	// Auctionator.lua ist groß (mehrere MB): vor dem Senden mit gzip packen, der Server entpackt.
	const packAuctionator: import('@sveltejs/kit').SubmitFunction = async ({ formData }) => {
		const file = formData.get('file');
		if (file instanceof File && file.size && typeof CompressionStream !== 'undefined') {
			const packed = await new Response(file.stream().pipeThrough(new CompressionStream('gzip'))).blob();
			formData.set('file', new File([packed], `${file.name}.gz`, { type: 'application/gzip' }));
		}
		auctionBusy = true;
		return async ({ update }) => {
			auctionBusy = false;
			await update();
		};
	};

	async function copy(text: string) {
		await navigator.clipboard.writeText(text);
		copied = true;
		setTimeout(() => (copied = false), 2500);
	}
</script>

<p><a href="/persos" class="muted">← Meine Charaktere</a></p>
<h1>Automatische Synchronisierung</h1>
<p class="muted lead">
	Die App <strong>InnkeeperSync</strong>, auf deinem PC installiert, sendet die Daten des Addons an die Seite, jedes Mal
	wenn das Spiel sie speichert (beim Ausloggen oder nach einem <code>/reload</code>). Sie startet mit Windows und bleibt
	unauffällig neben der Uhr.
</p>

<section class="card scope">
	{#if data.officer}
		<p>
			<strong>Als Offizier</strong> aktualisiert deine Synchronisierung die ganze Gilde (Stufen, Berufe und letzte
			Anmeldung jedes Mitglieds) mit dem vom Addon exportierten Gildenverzeichnis.
		</p>
	{:else}
		<p>Deine Synchronisierung aktualisiert <strong>deine</strong> Charaktere: Stufe, Berufe und Rezepte.</p>
	{/if}
</section>

<section class="card upload" id="hochladen">
	<h2>Ohne App: Datei hochladen</h2>
	<p class="muted">
		Du kannst die Daten des Addons jederzeit selbst hochladen, ohne InnkeeperSync zu installieren und ohne einen Offizier. Nach dem Ausloggen (oder
		einem <code>/reload</code>) liegt die Datei hier:
	</p>
	<p><code class="path">C:\Program Files (x86)\World of Warcraft\_forever_\WTF\Account\&lt;KONTONAME&gt;\SavedVariables\InnkeeperSync.lua</code></p>
	<p class="muted small">
		Nur die Datei <code>InnkeeperSync.lua</code> wählen, nicht die <code>.bak</code>-Datei. Sie enthält nur die Daten des Addons
		(Charaktere, Berufe, Rezepte{data.officer ? ', Gildenverzeichnis, Gildenbank' : ''}), keine Zugangsdaten.
		{#if !data.officer}Übernommen werden deine eigenen Charaktere; Gildenverzeichnis und Gildenbank aktualisieren die Offiziere.{/if}
	</p>
	{#if form && 'uploaded' in form && form.uploaded}
		<p class="notice ok">
			Hochgeladen: {form.uploaded.synced} {form.uploaded.synced === 1 ? 'Charakter' : 'Charaktere'} erkannt,
			{form.uploaded.changed} {form.uploaded.changed === 1 ? 'Eintrag' : 'Einträge'} aktualisiert.
			{#if !form.uploaded.synced}Kein Charakter passt: Stimmen Name und Nachname in deinen Einträgen mit dem Spiel überein?{/if}
		</p>
	{/if}
	{#if form && 'uploadError' in form && form.uploadError}<p class="notice bad">{form.uploadError}</p>{/if}
	<form method="POST" action="?/upload" enctype="multipart/form-data" use:enhance class="row">
		<input name="file" type="file" accept=".lua" required aria-label="Datei InnkeeperSync.lua" />
		<button>Hochladen</button>
	</form>
</section>

<section class="card upload">
	<h2>Auktionspreise aus Auctionator</h2>
	<p class="muted">
		Nutzt du das Addon <strong>Auctionator</strong>? Seine Scans im Auktionshaus enthalten auch Ausrüstung, Rezepte und alles
		andere, das Battle.net nicht liefert. Der Bot nutzt sie für <code>/preis</code> und den Preiskanal. Nach einem Scan im
		Auktionshaus und dem Ausloggen (oder <code>/reload</code>) liegt die Datei hier:
	</p>
	<p><code class="path">C:\Program Files (x86)\World of Warcraft\_forever_\WTF\Account\&lt;KONTONAME&gt;\SavedVariables\Auctionator.lua</code></p>
	<p class="muted small">Sie enthält nur Auktionspreise. Mit der App InnkeeperSync wird sie automatisch gesendet.</p>
	{#if form && 'auction' in form && form.auction}
		<p class="notice ok">
			{#if form.auction.unchanged}
				Diese Datei war schon hochgeladen.
			{:else}
				Übernommen: {form.auction.realms.map((r) => `${r.name}: ${r.updated.toLocaleString(LOCALE.bcp47)} Preise aktualisiert`).join(', ')}.
			{/if}
		</p>
	{/if}
	{#if form && 'auctionError' in form && form.auctionError}<p class="notice bad">{form.auctionError}</p>{/if}
	<form method="POST" action="?/auctionator" enctype="multipart/form-data" use:enhance={packAuctionator} class="row">
		<input name="file" type="file" accept=".lua" required aria-label="Datei Auctionator.lua" />
		<button disabled={auctionBusy}>{auctionBusy ? 'Wird gelesen …' : 'Hochladen'}</button>
	</form>
</section>

<section class="card steps">
	<h2>Einrichtung</h2>
	<ol>
		<li>
			Installiere das Addon <strong>Innkeeper Sync (Deutsch)</strong> im Spiel, falls noch nicht geschehen: in der App
			CurseForge (Spielversion World of Warcraft: Forever) oder <a href="/addon/InnkeeperSync.zip">als Zip</a>. Alles Schritt für
			Schritt: <a href={PLAYER_GUIDE_URL} rel="noopener">Anleitung für Spieler</a>.
		</li>
		<li>
			<a href={DOWNLOAD}>Lade InnkeeperSync für Windows herunter</a> und starte die Installation. Falls Windows eine
			Warnung anzeigt: „Weitere Informationen“, dann „Trotzdem ausführen“.
			<span class="muted small">(Linux: <a href="{APP_RELEASES_URL}/latest" rel="noopener">AppImage-Version</a>.)</span>
		</li>
		<li>
			Klicke auf den Button unten: Die App öffnet sich und bittet dich um Bestätigung.
			<form method="POST" action="?/connect" use:enhance class="connect">
				<button disabled={data.tokens.length >= data.maxTokens}>InnkeeperSync verbinden</button>
			</form>
		</li>
		<li>Tippe im Spiel <code>/innkeeper</code> ab und zu (öffne auch deine Berufsfenster für die Rezepte). Die App sendet den Rest.</li>
	</ol>
</section>

{#if form?.token}
	<section class="card new-token">
		{#if form.link}
			<h2>InnkeeperSync sollte sich öffnen</h2>
			<p class="muted">Es öffnet sich nichts? Installiere zuerst die App, oder füge diesen Schlüssel bei „Ich habe einen Schlüssel zum Einfügen“ ein:</p>
		{:else}
			<h2>Dein neuer Schlüssel</h2>
			<p class="muted">Kopiere ihn jetzt in die App: Er wird nie wieder angezeigt.</p>
		{/if}
		<div class="row">
			<code class="token">{form.token}</code>
			<button type="button" class="secondary" onclick={() => copy(form.token)}>{copied ? 'Kopiert ✔' : 'Kopieren'}</button>
		</div>
	</section>
{/if}

<section class="card">
	<h2>Meine Schlüssel</h2>
	{#if data.tokens.length}
		<ul class="tokens">
			{#each data.tokens as t (t.id)}
				<li>
					<div>
						<strong>{t.label}</strong>
						<span class="muted small">{t.hint}… · erstellt am {dateFormat.format(t.createdAt)}</span>
						<span class="muted small">{t.lastUsedAt ? `letzte Übertragung am ${dateFormat.format(t.lastUsedAt)}` : 'nie benutzt'}</span>
					</div>
					<form method="POST" action="?/revoke" use:enhance>
						<input type="hidden" name="id" value={t.id} />
						<input type="hidden" name="label" value={t.label} />
						<button class="danger small-btn">Widerrufen</button>
					</form>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="muted">Noch keine Schlüssel.</p>
	{/if}
	{#if data.tokens.length < data.maxTokens}
		<details>
			<summary>Einen Schlüssel zum Einfügen von Hand erstellen</summary>
			<form method="POST" action="?/create" use:enhance class="row create">
				<label for="label" class="sr">Name des Schlüssels</label>
				<input id="label" name="label" maxlength="40" placeholder="Name des Computers (z. B. Wohnzimmer-PC)" />
				<button class="secondary">Schlüssel erstellen</button>
			</form>
		</details>
	{:else}
		<p class="muted small">Höchstens {data.maxTokens} Schlüssel: Widerrufe die, die nicht mehr gebraucht werden, um einen neuen zu erstellen.</p>
	{/if}
	{#if form?.error}<p class="error">{form.error}</p>{/if}
</section>

<style>
	.path {
		word-break: break-all;
	}
	.upload {
		margin-bottom: 1.5rem;
	}
	h1 {
		margin: 0 0 0.5rem;
	}
	h2 {
		margin: 0 0 0.75rem;
		font-size: 1.1rem;
		color: var(--gold);
	}
	.lead {
		max-width: 65ch;
		margin: 0 0 1.25rem;
	}
	section {
		margin-bottom: 1.25rem;
		max-width: 52rem;
	}
	.scope p {
		margin: 0;
	}
	ol {
		margin: 0;
		padding-left: 1.25rem;
		display: grid;
		gap: 0.4rem;
	}
	code {
		background: var(--surface-2);
		padding: 0.05rem 0.35rem;
		border-radius: 4px;
	}
	.new-token {
		border-color: color-mix(in srgb, var(--good) 50%, var(--border));
	}
	.new-token p {
		margin: 0 0 0.6rem;
	}
	.token {
		font-size: 0.95rem;
		padding: 0.4rem 0.6rem;
		word-break: break-all;
		user-select: all;
	}
	.tokens {
		list-style: none;
		margin: 0 0 1rem;
		padding: 0;
		display: grid;
		gap: 0.6rem;
	}
	.tokens li {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 0.5rem 1rem;
		padding-bottom: 0.6rem;
		border-bottom: 1px solid var(--border);
	}
	.tokens li div {
		display: flex;
		flex-wrap: wrap;
		gap: 0.2rem 0.75rem;
		align-items: baseline;
	}
	.small {
		font-size: 0.85rem;
	}
	.small-btn {
		padding: 0.25rem 0.7rem;
		font-size: 0.85rem;
	}
	.connect {
		margin: 0.5rem 0 0.25rem;
	}
	details summary {
		cursor: pointer;
		color: var(--muted);
		font-size: 0.9rem;
	}
	details[open] summary {
		margin-bottom: 0.6rem;
	}
	.create input {
		flex: 1;
		min-width: 14rem;
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}
</style>
