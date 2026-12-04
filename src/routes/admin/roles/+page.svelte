<script lang="ts">
	import { LOCALE } from '$lib/lang';
	import { enhance } from '$app/forms';
	import { keepValues } from '$lib/forms';

	let { data, form } = $props();

	const PERMISSION_LABELS = { officer: 'Offizier', member: 'Mitglied', none: 'Keine' } as const;
	const roleName = (r: { id: string; name: string | null; label: string | null }) => r.name ?? r.label ?? r.id;
	const when = (at: number) => new Date(at).toLocaleString(LOCALE.bcp47, { dateStyle: 'short', timeStyle: 'short' });
</script>

<h1>Discord-Rollen</h1>

{#if form?.saved}<p class="notice ok">Einstellungen gespeichert.</p>{/if}
{#if form?.synced !== undefined}<p class="notice ok">{form.synced} Rollen vom Bot synchronisiert.</p>{/if}
{#if form?.error}<p class="notice bad">{form.error}</p>{/if}

{#if !data.discordReady}
	<p class="notice warn">Discord ist noch nicht eingerichtet: Zurzeit können keine Rollen erkannt werden.</p>
{/if}

<form method="POST" action="?/save" use:enhance={keepValues} class="card form">
	<fieldset>
		<legend>Wer darf auf die Seite zugreifen?</legend>
		<label class="choice">
			<input type="radio" name="access" value="all-members" checked={data.access.mode === 'all-members'} />
			Jedes Mitglied des Discord-Servers (die Rollen unten dienen nur dazu, die Offiziere festzulegen)
		</label>
		<label class="choice">
			<input type="radio" name="access" value="mapped-roles" checked={data.access.mode === 'mapped-roles'} />
			Nur Mitglieder mit einer Rolle „Mitglied“ oder „Offizier“
		</label>
	</fieldset>

	<div class="head">
		<p class="muted">
			Die Rollen erscheinen hier, wenn sich ein Mitglied mit dieser Rolle auf der Seite anmeldet.
			{#if data.hasBot}Der Bot kann auch alle Rollen des Servers mit ihrem echten Namen abrufen.{:else}Ohne Bot
				gib ihnen einen Namen zur Orientierung (Discord übermittelt nur ihre ID).{/if}
		</p>
		{#if data.hasBot}
			<button class="secondary" formaction="?/sync" formnovalidate>Über den Bot synchronisieren</button>
		{/if}
	</div>

	{#if data.roles.length === 0}
		<p class="muted">Noch keine Rollen bekannt: Melde dich mit Discord an, um deine zu erkennen.</p>
	{:else}
		<div class="table-wrap">
			<table>
				<thead>
					<tr><th>Rolle</th><th>Angezeigter Name</th><th>Spieler der Seite</th><th>Berechtigung</th></tr>
				</thead>
				<tbody>
					{#each data.roles as r (r.id)}
						<tr>
							<td>
								{#if r.name}<strong>{r.name}</strong><br />{/if}
								<span class="muted mono">{r.id}</span>
								<input type="hidden" name="roleId" value={r.id} />
							</td>
							<td><input name="label-{r.id}" value={r.label ?? ''} placeholder={r.name ?? 'Rollenname'} maxlength="60" /></td>
							<td>{r.members}</td>
							<td>
								<select name="permission-{r.id}" value={r.permission}>
									{#each Object.entries(PERMISSION_LABELS) as [value, label] (value)}<option {value}>{label}</option>{/each}
								</select>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}

	<div class="row"><button>Speichern</button></div>
</form>

<h2 id="protokoll">Protokollkanal des Bots</h2>

<form method="POST" action="?/logChannel" use:enhance={keepValues} class="card form">
	<p class="muted">
		In diesem Kanal schreibt der Bot jede Änderung mit, die er auf dem Server vornimmt: vergebene und entzogene Rollen (Ränge,
		Gast, Beitritt, angenommene Bewerbungen, Austritte) samt Grund, auf den Server geholte Bewerber und erstellte Einladungen,
		auch fehlgeschlagene Versuche. Mehrere Änderungen kurz hintereinander kommen gesammelt in einer Nachricht; Erwähnungen
		zeigen Namen, benachrichtigen aber niemanden. Am besten ein Kanal, den nur Offiziere sehen.
	</p>
	{#if form && 'logChannelSaved' in form && form.logChannelSaved}<p class="notice ok">Gespeichert.</p>{/if}
	<div class="row">
		{#await data.channels then channels}
			<select name="logChannel" value={data.logChannel} aria-label="Protokollkanal">
				<option value="">— aus —</option>
				{#each channels as c (c.id)}<option value={c.id}>#{c.name}</option>{/each}
			</select>
		{/await}
		<button class="secondary">Speichern</button>
	</div>
	{#if !data.hasBot}<p class="notice warn">Dafür ist ein Bot nötig (Admin → Discord-Verbindung).</p>{/if}
</form>

<h2 id="raenge">Gildenrang → Discord-Rolle</h2>

{#if form?.ranksSaved}<p class="notice ok">Zuordnung gespeichert. Sie wird beim nächsten Abgleich mit dem Spiel angewendet.</p>{/if}
{#if form?.rankSynced !== undefined}
	<p class="notice ok">
		Abgleich ausgeführt: {form.rankSynced} Spieler angepasst.
		{#if form.rankErrors?.length}<br />Fehler: {form.rankErrors.join(' · ')}{/if}
	</p>
{/if}

<form method="POST" action="?/ranks" use:enhance={keepValues} class="card form">
	<p class="muted">
		Wird jemand im Spiel befördert oder herabgestuft, passt der Bot seine Discord-Rolle an: nach jeder Synchronisierung
		über InnkeeperSync, Battle.net (alle 3 Stunden) oder einen Import von Hand. Maßgeblich ist der Rang des Mains, sonst
		der höchste Rang seiner Charaktere. Der Bot vergibt die Rolle des Rangs und entfernt die anderen hier zugeordneten
		Rollen; alle übrigen Rollen eines Mitglieds bleiben unberührt. Die zugeordneten Rollen müssen in Discord
		<strong>unterhalb der Bot-Rolle</strong> stehen, und der Bot braucht die Berechtigung „Rollen verwalten“.
	</p>
	{#if !data.hasBot}
		<p class="notice warn">Dafür ist ein Bot nötig (Admin → Discord-Verbindung).</p>
	{/if}
	<div class="table-wrap">
		<table>
			<thead><tr><th>Rang im Spiel</th><th>Discord-Rolle</th></tr></thead>
			<tbody>
				{#each data.ranks as rank (rank.index)}
					<tr>
						<td>
							<strong>{rank.name ?? `Rang ${rank.index}`}</strong>
							<span class="muted">· Nr. {rank.index}</span>
						</td>
						<td>
							<select name="rank-{rank.index}" value={data.rankRoles[String(rank.index)] ?? ''}>
								<option value="">— keine —</option>
								{#each data.roles as r (r.id)}<option value={r.id}>{roleName(r)}</option>{/each}
							</select>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	<div class="guest">
		<label for="joinRole"><strong>Beim Beitritt zum Discord</strong></label>
		<select id="joinRole" name="joinRole" value={data.joinRole}>
			<option value="">— keine —</option>
			{#each data.roles as r (r.id)}<option value={r.id}>{roleName(r)}</option>{/each}
		</select>
		<p class="muted small">
			Diese Rolle (z. B. „Gast“) bekommt jeder sofort beim Beitritt zum Discord-Server, auch ohne Anmeldung auf der Seite.
			Dafür braucht der Bot im Entwicklerportal (Tab Bot) den <strong>Server Members Intent</strong>. Für alle, die schon
			vorher auf dem Server waren: die Knöpfe unten.
		</p>
		{#if data.joinRole && data.hasBot}
			<div class="row">
				<button class="secondary" formaction="?/joinBackfill" formnovalidate name="mode" value="unroled">Nachträglich: allen ohne Rolle</button>
				<button class="secondary" formaction="?/joinBackfill" formnovalidate name="mode" value="all">Nachträglich: allen Mitgliedern</button>
			</div>
			<p class="muted small">
				„Allen ohne Rolle“ betrifft nur Mitglieder, die auf dem Server noch gar keine Rolle haben. „Allen Mitgliedern“ gibt
				die Rolle wirklich jedem, auch Gildenmitgliedern und Offizieren. Bis zu 200 je Klick.
			</p>
		{/if}
		{#if form && 'joinBackfilled' in form && form.joinBackfilled}
			<p class="notice ok">
				{form.joinBackfilled.added} Mitgliedern die Rolle gegeben.
				{#if form.joinBackfilled.remaining}Noch {form.joinBackfilled.remaining} übrig: bitte noch einmal klicken.{/if}
				{#if form.joinBackfilled.errors.length}<br />Fehler: {form.joinBackfilled.errors.join(' · ')}{/if}
			</p>
		{/if}
	</div>
	<div class="guest">
		<label for="guestRole"><strong>Nicht in der Gilde</strong></label>
		<select id="guestRole" name="guestRole" value={data.guestRole}>
			<option value="">— keine —</option>
			{#each data.roles as r (r.id)}<option value={r.id}>{roleName(r)}</option>{/each}
		</select>
		<p class="muted small">
			Diese Rolle (z. B. „Gast“) bekommt jedes verknüpfte Konto, also wer sich mit Discord auf der Seite angemeldet hat,
			dessen Charaktere nicht im Gildenverzeichnis stehen, auch ohne eingetragenen Charakter. Kommt ein Charakter in die
			Gilde, entfernt der Bot sie wieder. Offiziere bleiben unberührt. Discord-Mitglieder, die sich nie angemeldet haben,
			kennt die Seite nicht.
		</p>
	</div>
	<p class="muted">
		Rangnamen ohne Eintrag kennt die Seite erst nach einer Synchronisierung über InnkeeperSync (Battle.net liefert nur
		die Nummern). Nr. 0 ist immer der Gildenmeister.
	</p>
	{#if data.rankStatus}
		<p class={data.rankStatus.ok ? 'muted' : 'notice bad'}>Letzter Abgleich ({when(data.rankStatus.at)}): {data.rankStatus.message}</p>
	{/if}
	<div class="row">
		<button>Speichern</button>
		{#if data.hasBot}<button class="secondary" formaction="?/rankSync" formnovalidate>Jetzt abgleichen</button>{/if}
	</div>
</form>

<h3 id="rang-dauerhaft">Rang dauerhaft für Discord-Mitglieder ohne Konto</h3>
{#if form && 'discordRanked' in form && form.discordRanked}<p class="notice ok">{form.discordRanked}</p>{/if}
<div class="card form">
	<p class="muted">
		Für Mitglieder des Discord-Servers, die sich nicht auf der Seite angemeldet haben: Der Bot vergibt die Rolle des gewählten
		Rangs sofort und behält sie dauerhaft bei, auch nach jedem Abgleich, bis du sie hier aufhebst. Meldet sich das Mitglied
		später auf der Seite an, zählt sein Rang im Spiel.
	</p>
	{#await data.unlinked}
		<p class="muted small">Lade Mitglieder des Discord-Servers …</p>
	{:then members}
		{#if !data.hasBot}
			<p class="notice warn">Dafür ist ein Bot nötig (Admin → Discord-Verbindung).</p>
		{:else if !members.length}
			<p class="muted small">Alle Mitglieder des Discord-Servers haben ein Konto auf der Seite (oder Discord antwortet nicht).</p>
		{:else}
			<form method="POST" action="?/discordRank" use:enhance={keepValues} class="row">
				<select name="member" required aria-label="Discord-Mitglied">
					<option value="">Discord-Mitglied wählen …</option>
					{#each members as m (m.id)}<option value={m.id}>{m.name}</option>{/each}
				</select>
				<select name="rank" required aria-label="Rang">
					<option value="">Rang …</option>
					{#each data.ranks.filter((r) => r.name) as r (r.index)}<option value={r.index}>{r.name}</option>{/each}
				</select>
				<button>Setzen</button>
			</form>
		{/if}
	{/await}
	{#if data.discordRanks.length}
		<ul class="overrides">
			{#each data.discordRanks as d (d.id)}
				<li>
					<strong>{d.name}</strong>: {data.ranks.find((r) => r.index === d.rank)?.name ?? `Rang ${d.rank}`}
					<span class="muted small">dauerhaft, von {d.by} am {when(d.at)}</span>
					<form method="POST" action="?/discordRank" use:enhance={keepValues}>
						<input type="hidden" name="member" value={d.id} />
						<input type="hidden" name="rank" value="" />
						<button class="secondary small">Aufheben</button>
					</form>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<h3 id="rang-von-hand">Rang von Hand</h3>
{#if form && 'rankOverridden' in form && form.rankOverridden}<p class="notice ok">Rang für {form.rankOverridden} gespeichert, Rollen abgeglichen.</p>{/if}
<div class="card form">
	<p class="muted">
		Battle.net meldet eine Beförderung oft erst Stunden später. Hier lässt sich der Rang eines Charakters sofort setzen; der
		Bot passt die Discord-Rolle gleich an. Der Eintrag gilt, bis das Spiel die Änderung selbst meldet (oder einen anderen Rang),
		höchstens 14 Tage.
	</p>
	{#await data.rankChoices}
		<p class="muted small">Lade Gildenverzeichnis …</p>
	{:then choices}
		{#if !choices.length}
			<p class="muted small">Noch kein Gildenverzeichnis mit Rängen vorhanden.</p>
		{:else}
			{@const active = choices.filter((c) => c.override)}
			<form method="POST" action="?/rankOverride" use:enhance={keepValues} class="row">
				<select name="character" required aria-label="Charakter">
					<option value="">Charakter wählen …</option>
					{#each choices as c (c.characterId)}
						<option value={c.characterId}>{c.name} ({c.player}) – im Spiel: {c.gameRankName}</option>
					{/each}
				</select>
				<select name="rank" required aria-label="Neuer Rang">
					<option value="">Neuer Rang …</option>
					{#each data.ranks.filter((r) => r.name) as r (r.index)}<option value={r.index}>{r.name}</option>{/each}
				</select>
				<button disabled={!data.hasBot}>Setzen</button>
			</form>
			{#if active.length}
				<ul class="overrides">
					{#each active as c (c.characterId)}
						<li>
							<strong>{c.name}</strong> ({c.player}): {data.ranks.find((r) => r.index === c.override?.rank)?.name ?? `Rang ${c.override?.rank}`}
							<span class="muted small">statt {c.gameRankName}, von {c.override?.by} am {when(c.override?.at ?? 0)}</span>
							<form method="POST" action="?/rankOverride" use:enhance={keepValues}>
								<input type="hidden" name="character" value={c.characterId} />
								<input type="hidden" name="rank" value="" />
								<button class="secondary small">Aufheben</button>
							</form>
						</li>
					{/each}
				</ul>
			{/if}
		{/if}
	{/await}
</div>

<style>
	.overrides {
		display: grid;
		gap: 0.4rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.overrides li {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		align-items: center;
	}
	.form {
		display: grid;
		gap: 1rem;
	}
	fieldset:first-of-type {
		padding-top: 0.5rem;
		border-top: 0;
	}
	/* Sections séparées par un filet, sans cadre. */
	fieldset {
		padding-block: 1.5rem;
		border-top: 1px solid var(--border);
		display: grid;
		gap: 0.5rem;
	}
	.choice {
		display: flex;
		gap: 0.5rem;
		align-items: baseline;
		color: var(--text);
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		align-items: center;
		justify-content: space-between;
	}
	.head p {
		margin: 0;
		flex: 1;
		min-width: 16rem;
	}
	.mono {
		font-family: ui-monospace, monospace;
		font-size: 0.8rem;
	}
	td input,
	td select {
		min-width: 9rem;
	}
	h2 {
		margin-top: 2rem;
	}
	.guest {
		display: grid;
		gap: 0.35rem;
		max-width: 40rem;
	}
	.ok,
	.warn {
		border-color: var(--gold);
		margin-bottom: 1rem;
	}
	.warn {
		color: var(--gold);
	}
</style>
