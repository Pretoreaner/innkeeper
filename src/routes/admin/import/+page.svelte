<script lang="ts">
	import { LOCALE } from '$lib/lang';
	import { enhance } from '$app/forms';
	import { professionNames } from '$lib/labels';

	let { data, form } = $props();
	type Report = NonNullable<typeof data.report>;
	const cfg = $derived(data.config);
	const plan = $derived(form && 'plan' in form ? form.plan : null);
	const changes = $derived(plan?.updates.filter((u) => u.level || u.professions || u.recipes) ?? []);
	const dateFormat = new Intl.DateTimeFormat(LOCALE.bcp47, { dateStyle: 'medium', timeStyle: 'short' });
	const dayFormat = new Intl.DateTimeFormat(LOCALE.bcp47, { dateStyle: 'medium' });
	let sending = $state(false);
	let syncing = $state(false);
	const bnet = $derived(data.battlenet);
	const bnetResult = $derived(form && 'battlenetResult' in form ? form.battlenetResult : null);
	const ranks = $derived(Object.entries(bnet.ranks).sort(([a], [b]) => Number(a) - Number(b)));
	const busy = () => {
		syncing = true;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			syncing = false;
		};
	};
</script>

<h1>Spielimport</h1>
<p class="muted intro">
	Zwei Quellen, um die Einträge zu aktualisieren: <strong>Battle.net</strong> (das Blizzard-Arsenal) liefert von selbst
	das Gildenverzeichnis, Stufen, Berufe und die letzte Anmeldung; das Addon <strong>InnkeeperSync</strong>
	fügt die Rezepte hinzu. Die Seite verknüpft die Charaktere über ihren vollständigen Namen: Vor- und Nachname im Eintrag
	müssen genau denen im Spiel entsprechen.
</p>

<section class="card bnet">
	<h2>Battle.net</h2>
	{#if bnet.configured}
		<p>
			Automatische Synchronisierung <strong>alle 3 Stunden</strong> mit der Gilde
			<a href="https://worldofwarcraft.blizzard.com/de-de/forever/{bnet.region}/armory/guild/{bnet.guildSlug}" target="_blank" rel="noopener">{bnet.guildSlug}</a>
			({bnet.region.toUpperCase()}). Das Arsenal aktualisiert sich, wenn sich ein Charakter aus dem Spiel ausloggt.
		</p>
	{:else}
		<p>
			Mit einem (kostenlosen) Battle.net-API-Client liest die Seite alle 3 Stunden das Forever-Arsenal: Gildenverzeichnis
			mit vollständigen Namen, Stufen, Berufe und letzte Anmeldung. Dafür muss niemand etwas
			installieren.
		</p>
	{/if}
	{#if bnetResult}
		<p class="notice" class:ok={bnetResult.ok} class:bad={!bnetResult.ok}>{bnetResult.message}</p>
	{:else if bnet.status}
		<p class:warn={!bnet.status.ok}>
			Letzter Durchlauf am {dateFormat.format(bnet.status.at)}: {bnet.status.message}
		</p>
	{/if}
	{#if form && 'battlenetError' in form}<p class="notice bad">{form.battlenetError}</p>{/if}

	{#if bnet.configured}
		<div class="row">
			<form method="POST" action="?/battlenetSync" use:enhance={busy}>
				<button disabled={syncing}>{syncing ? 'Synchronisierung… (ein paar Sekunden)' : 'Jetzt synchronisieren'}</button>
			</form>
		</div>
	{/if}

	<details open={!bnet.configured}>
		<summary>{bnet.configured ? 'Verbindung ändern' : 'Battle.net verbinden'}</summary>
		{#if !bnet.configured}
			<ol class="small">
				<li>
					Melde dich auf <a href="https://develop.battle.net/access/clients" target="_blank" rel="noopener">develop.battle.net</a>
					mit deinem Battle.net-Konto an und klicke auf <strong>Create Client</strong>.
				</li>
				<li>Name: weltweit eindeutig (zum Beispiel „Innkeeper - {data.config.guild.name}“). Hake „I do not have a service URL“ an. Verwendungszweck: „Guild website“.</li>
				<li>Kopiere unten die <strong>Client ID</strong> und das <strong>Client Secret</strong>.</li>
			</ol>
		{/if}
		<form method="POST" action="?/battlenet" class="bnet-form" use:enhance={busy}>
			<label for="bnet-id">Client ID</label>
			<input id="bnet-id" name="clientId" value={bnet.clientId ?? ''} autocomplete="off" spellcheck="false" required />
			<label for="bnet-secret">Client Secret</label>
			<input
				id="bnet-secret"
				name="clientSecret"
				type="password"
				autocomplete="new-password"
				placeholder={bnet.hasSecret ? 'Gespeichert: leer lassen, um es zu behalten' : ''}
				required={!bnet.hasSecret}
			/>
			<label for="bnet-guild">Gilde (wie in der Arsenal-Adresse)</label>
			<input id="bnet-guild" name="guildSlug" value={bnet.guildSlug} spellcheck="false" required />
			<label for="bnet-region">Region</label>
			<select id="bnet-region" name="region" value={bnet.region}>
				<option value="eu">Europa</option>
				<option value="us">Amerika</option>
			</select>
			<div class="row">
				<button disabled={syncing}>{syncing ? 'Test läuft…' : 'Speichern und synchronisieren'}</button>
			</div>
		</form>
		{#if bnet.configured}
			<form method="POST" action="?/battlenetOff" use:enhance>
				<button class="secondary">Verbindung entfernen</button>
			</form>
		{/if}
	</details>
	<p class="muted small">
		Battle.net liefert weder Rezepte noch Rangnamen: Die Rezepte kommen vom Addon, und die Seite merkt sich die
		Rangnamen aus dem zuletzt vom Addon gesendeten Verzeichnis{ranks.length
			? ` (${ranks.map(([i, n]) => `${i}: ${n}`).join(', ')})`
			: ' (bisher keine: solange „Rang 1“, „Rang 2“…)'}.
	</p>
</section>

{#snippet lists(notFound: Report['notFound'], withoutSheet: Report['withoutSheet'], afterImport: boolean)}
	{#if notFound.length}
		<section class="card">
			<h2>Einträge der Seite, die in der Gilde im Spiel nicht gefunden wurden <span class="muted">({notFound.length})</span></h2>
			<p class="muted small">
				Vor- oder Nachname weicht vom Spiel ab, Charakter noch nicht in der Gilde oder ehemaliger Charakter.{afterImport
					? ' Sie werden nach dem Import als „nicht im Spiel gefunden“ markiert.'
					: ' Sie sind als „nicht im Spiel gefunden“ markiert.'}
			</p>
			<ul class="without">
				{#each notFound as n (n.characterId)}
					<li><a href="/persos/{n.characterId}"><strong>{n.name}</strong></a> <span class="muted">{n.player}</span></li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if withoutSheet.length}
		<section class="card">
			<h2>Gildenmitglieder ohne Eintrag auf der Seite <span class="muted">({withoutSheet.length})</span></h2>
			<p class="muted small">Name aus dem Spiel nicht auf der Seite gefunden: kein Konto, kein Eintrag oder anderer Name im Eintrag.</p>
			<ul class="without">
				{#each withoutSheet as m (m.name)}
					<li><strong>{m.name}</strong> <span class="muted">St. {m.level}{m.class ? ` · ${m.class}` : ''}{m.rank ? ` · ${m.rank}` : ''}</span></li>
				{/each}
			</ul>
		</section>
	{/if}
{/snippet}

{#if data.report && !plan}
	{@const r = data.report}
	<section class="card">
		<h2>Letzte Synchronisierung</h2>
		<p>
			{dateFormat.format(r.appliedAt)}{r.via === 'battlenet' ? ', über Battle.net' : r.by ? `, von ${r.by}` : ''}
			{r.via === 'sync' ? 'mit der App InnkeeperSync' : r.via === 'manual' ? 'per Datei-Upload' : ''} · {r.rosterSize} Mitglieder im Spiel
		</p>
		<p>
			<strong>{r.linked}</strong> {r.linked > 1 ? 'Charaktere' : 'Charakter'} erkannt ·
			<strong>{r.withoutSheet.length}</strong> {r.withoutSheet.length > 1 ? 'Mitglieder' : 'Mitglied'} ohne Eintrag ·
			<strong>{r.notFound.length}</strong> {r.notFound.length > 1 ? 'Einträge' : 'Eintrag'} nicht gefunden
		</p>
		{#if r.ambiguous.length}
			<p class="warn">Unklar, welcher Eintrag zu diesen Charakteren gehört (gleicher Name oder Eintrag ohne Nachname): {r.ambiguous.join(', ')}.</p>
		{/if}
		<p class="muted small">Verglichen mit den heutigen Einträgen: Ein korrigierter Eintrag verschwindet sofort aus diesen Listen.</p>
	</section>
	{@render lists(r.notFound, r.withoutSheet, false)}
{/if}

<section class="card steps">
	<h2>So geht's</h2>
	<p>
		<strong>Am einfachsten:</strong> Battle.net, siehe oben. Für die <strong>Rezepte</strong> installiert jeder das Addon
		und die App <strong>InnkeeperSync</strong> (Meine Charaktere → Automatische Synchronisierung): Dann kommen sie
		bei jedem Ausloggen von selbst an.
	</p>
	<p>Ohne die App lässt sich die Datei mit dem Addon auch von Hand hochladen:</p>
	<ol>
		<li>
			Installiere das Addon <strong>Innkeeper Sync</strong>: in der App CurseForge oder Wago (Spielversion
			World of Warcraft: Forever) oder <a href="/addon/InnkeeperSync.zip" download>als Zip</a> zum Entpacken in den
			Ordner <code>Interface/AddOns</code> des Spiels.
		</li>
		<li>Im Spiel, mit einem Charakter der Gilde: Tippe <code>/innkeeper</code> (oder <code>/ik</code>), dann <code>/reload</code>, damit das Spiel die Datei schreibt.</li>
		<li>Um auch deine Rezepte zu exportieren: Öffne vor dem <code>/reload</code> das Fenster jedes deiner Berufe.</li>
		<li>
			Lade unten die Datei <code>WTF/Account/&lt;DEIN KONTO&gt;/SavedVariables/InnkeeperSync.lua</code>
			hoch (im Spielordner).
		</li>
	</ol>
	<p class="muted small">
		Das Addon sendet nichts ins Internet: Es schreibt nur diese Datei. Ein Offizier reicht für die ganze Gilde;
		mach es ab und zu erneut (zum Beispiel einmal pro Woche).
	</p>
</section>

{#if form?.error}<p class="notice bad">{form.error}</p>{/if}
{#if form?.applied !== undefined && form?.synced !== undefined}
	{@const n = form.applied}
	{@const synced = form.synced}
	<p class="notice ok">
		Import abgeschlossen: {n} {n > 1 ? 'Einträge' : 'Eintrag'} aktualisiert, {synced} {synced > 1 ? 'Charaktere' : 'Charakter'}
		synchronisiert (letzte Anmeldung).
	</p>
{/if}

<form
	method="POST"
	action="?/preview"
	enctype="multipart/form-data"
	class="card upload"
	use:enhance={() => {
		sending = true;
		return async ({ update }) => {
			await update();
			sending = false;
		};
	}}
>
	<label for="file">Datei InnkeeperSync.lua</label>
	<div class="row">
		<input id="file" name="file" type="file" accept=".lua" required />
		<button disabled={sending}>{sending ? 'Wird gelesen…' : 'Änderungen ansehen'}</button>
	</div>
</form>

{#if plan && form && 'token' in form}
	<section class="card preview">
		<h2>Vorschau</h2>
		<p>
			Export vom {dateFormat.format(plan.exportedAt)}{plan.guild ? ` · ${plan.guild}` : ''} · {plan.rosterSize} Mitglieder im Spiel
		</p>
		<p>
			<strong>{changes.length}</strong> {changes.length > 1 ? 'Einträge' : 'Eintrag'} zu aktualisieren ·
			<strong>{plan.updates.length}</strong> {plan.updates.length > 1 ? 'Charaktere' : 'Charakter'} erkannt ·
			<strong>{plan.withoutSheet.length}</strong> {plan.withoutSheet.length > 1 ? 'Mitglieder' : 'Mitglied'} ohne Eintrag
		</p>

		{#if changes.length}
			<div class="table-wrap">
				<table>
					<thead><tr><th>Charakter</th><th>Stufe</th><th>Berufe</th><th>Rezepte</th></tr></thead>
					<tbody>
						{#each changes as u (u.characterId)}
							<tr>
								<td><strong>{u.name}</strong><br /><span class="muted small">{u.player}</span></td>
								<td>{#if u.level}{u.level.from} → <strong>{u.level.to}</strong>{:else}<span class="muted">—</span>{/if}</td>
								<td>
									{#if u.professions}
										<span class="muted">{professionNames(cfg, u.professions.from) || 'keine'}</span><br />→ {professionNames(cfg, u.professions.to)}
									{:else}<span class="muted">—</span>{/if}
								</td>
								<td>{#if u.recipes}{u.recipes.reduce((n, r) => n + r.recipes.length, 0)} Rezepte{:else}<span class="muted">—</span>{/if}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<p class="muted">Keine Einträge zu ändern: Stufen und Berufe sind bereits aktuell.</p>
		{/if}

		{#if plan.ambiguous.length}
			<p class="warn">Unklar, welcher Eintrag zu diesen Charakteren gehört (gleicher Name oder Eintrag ohne Nachname), sie werden nicht aktualisiert: {plan.ambiguous.join(', ')}.</p>
		{/if}
		{#if plan.outdated.length}
			<p class="warn">Diese Einträge haben bereits Daten aus einem neueren Export und werden nicht ersetzt: {plan.outdated.join(', ')}.</p>
		{/if}

		<form method="POST" action="?/apply" use:enhance class="row">
			<input type="hidden" name="token" value={form.token} />
			<button>Import anwenden</button>
			<span class="muted small">Die letzte Anmeldung im Spiel der {plan.updates.length} erkannten Charaktere wird ebenfalls gespeichert.</span>
		</form>
	</section>

	{@render lists(plan.notFound, plan.withoutSheet, true)}
{/if}

<style>
	.intro {
		max-width: 70ch;
	}
	section,
	.upload {
		display: grid;
		gap: 0.6rem;
		margin-bottom: 1rem;
	}
	h2 {
		margin: 0;
		font-size: 1.1rem;
	}
	section p {
		margin: 0;
	}
	.steps ol {
		margin: 0;
		padding-left: 1.25rem;
		display: grid;
		gap: 0.35rem;
	}
	code {
		background: var(--surface-2);
		padding: 0.1rem 0.35rem;
		border-radius: 4px;
		word-break: break-all;
	}
	.small {
		font-size: 0.85rem;
	}
	.upload input[type='file'] {
		flex: 1;
		min-width: 0;
	}
	.without {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
		gap: 0.3rem 1rem;
	}
	.warn {
		color: var(--gold);
	}
	.bnet details {
		display: grid;
		gap: 0.6rem;
	}
	.bnet summary {
		cursor: pointer;
		font-weight: 600;
	}
	.bnet ol {
		margin: 0.5rem 0;
		padding-left: 1.25rem;
		display: grid;
		gap: 0.3rem;
	}
	.bnet-form {
		display: grid;
		gap: 0.35rem;
		max-width: 32rem;
		margin: 0.5rem 0;
	}
	.bnet-form .row {
		margin-top: 0.4rem;
	}
	.ok {
		border-color: var(--gold);
		margin-bottom: 1rem;
	}
</style>
