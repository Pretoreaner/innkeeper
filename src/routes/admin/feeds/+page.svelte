<script lang="ts">
	import { LOCALE } from '$lib/lang';
	import { enhance } from '$app/forms';
	import { keepValues } from '$lib/forms';

	let { data, form } = $props();

	// Quelle je Zeile: Wowhead-Thema oder „custom“ (eigene Adresse); leere Zeilen: kein Feed.
	const initial = () => Array.from({ length: data.max }, (_, i) => {
		const f = data.feeds[i];
		return f ? (f.wowhead?.topic ?? 'custom') : '';
	});
	let sources = $state(initial());
	const when = (at: number) => new Date(at).toLocaleString(LOCALE.bcp47, { dateStyle: 'short', timeStyle: 'short' });
</script>

<h1>Newsfeeds</h1>

{#if form?.saved}<p class="notice ok">Gespeichert. Neue Artikel erscheinen ab jetzt alle 15 Minuten im gewählten Kanal.</p>{/if}
{#if form?.tested}<p class="notice ok">Gepostet: „{form.tested}“</p>{/if}
{#if form?.error}<p class="notice bad">{form.error}</p>{/if}
{#if data.channelsError}<p class="notice warn">{data.channelsError}</p>{/if}

<form method="POST" action="?/save" use:enhance={keepValues} class="card form">
	<p class="muted">
		Der Bot postet neue Artikel in einen Discord-Kanal. Wähle ein Wowhead-Thema mit Sprache oder füge die Adresse eines
		beliebigen RSS- oder Atom-Feeds ein. Beim ersten Abruf wird nichts gepostet, damit der Kanal nicht mit alten Artikeln
		überflutet wird. Wowhead schreibt seine Artikel meist auf Englisch; die Sprache bestimmt die Links (z. B.
		<code>wowhead.com/de/…</code>) und übersetzte Artikel.
	</p>

	{#each sources as source, i (i)}
		{@const feed = data.feeds[i]}
		<fieldset class="feed">
			<legend>Feed {i + 1}</legend>
			<div class="grid">
				<label>
					Quelle
					<select name="source-{i}" bind:value={sources[i]}>
						<option value="">— kein Feed —</option>
						<optgroup label="Wowhead">
							{#each data.topics as t (t.id)}<option value={t.id}>{t.label}</option>{/each}
						</optgroup>
						<option value="custom">Eigene Feed-Adresse …</option>
					</select>
				</label>
				{#if source === 'custom'}
					<label class="wide">
						Feed-Adresse (RSS oder Atom)
						<input name="url-{i}" type="url" value={feed && !feed.wowhead ? feed.url : ''} placeholder="https://…/rss" required />
					</label>
				{:else if source}
					<label>
						Sprache
						<select name="lang-{i}" value={feed?.wowhead?.lang ?? 'de'}>
							{#each data.langs as l (l.id)}<option value={l.id}>{l.label}</option>{/each}
						</select>
					</label>
				{/if}
				{#if source}
					<label>
						Kanal
						<select name="channel-{i}" value={feed?.channelId ?? ''} required>
							<option value="">— Kanal —</option>
							{#each data.channels as c (c.id)}<option value={c.id}>#{c.name}</option>{/each}
						</select>
					</label>
					<label>
						Name (optional)
						<input name="label-{i}" value={feed?.label ?? ''} placeholder="Wowhead" maxlength="60" />
					</label>
					<label class="check"><input type="checkbox" name="enabled-{i}" checked={feed?.enabled ?? true} /> Aktiv</label>
				{/if}
			</div>
			{#if feed && source}
				<div class="foot">
					<span class="muted mono">{feed.url}</span>
					{#if data.statuses[feed.url]}
						<span class={data.statuses[feed.url].ok ? 'muted' : 'bad-text'}>
							Letzter Abruf ({when(data.statuses[feed.url].at)}): {data.statuses[feed.url].message}
						</span>
					{/if}
					<button class="secondary" formaction="?/test" formnovalidate name="index" value={String(i)}>Testpost</button>
				</div>
			{/if}
		</fieldset>
	{/each}

	<p class="muted">„Testpost“ postet sofort den neuesten Artikel des gespeicherten Feeds, auch wenn er schon gepostet wurde.</p>
	<div class="row"><button>Speichern</button></div>
</form>


<h2 id="serverstatus">Serverstatus</h2>
<form method="POST" action="?/realmWatch" use:enhance={keepValues} class="card form">
	<p class="muted">
		Der Bot prüft alle 3 Minuten bei Battle.net, ob die Server von WoW: Forever laufen, und meldet im gewählten Kanal, wenn
		einer ausfällt und wenn er wieder verfügbar ist. Forever hat keine Realms, sondern Regeltypen (Normal, PvP, Rollenspiel …)
		je Region. Gemeldet wird erst, wenn zwei Prüfungen hintereinander denselben Zustand zeigen; ein kurzer Aussetzer von
		Battle.net selbst löst keinen Alarm aus. Voraussetzung: Battle.net ist verbunden (Admin → Spielimport).
	</p>
	{#if form && 'realmSaved' in form && form.realmSaved}<p class="notice ok">Gespeichert.</p>{/if}
	<div class="grid">
		<label>
			Kanal
			<select name="realmChannel" value={data.realmWatch.channelId}>
				<option value="">— aus —</option>
				{#each data.channels as c (c.id)}<option value={c.id}>#{c.name}</option>{/each}
			</select>
		</label>
	</div>
	{#await data.realms}
		<p class="muted small">Status wird bei Battle.net abgefragt …</p>
	{:then realms}
		{#if realms && 'rulesets' in realms}
			<fieldset class="rulesets">
				<legend>Beobachten (keins angehakt: alle) · aktueller Status in {realms.region.toUpperCase()}</legend>
				{#each realms.rulesets as r (r.id)}
					<label class="check">
						<input type="checkbox" name="ruleset" value={String(r.id)} checked={data.realmWatch.rulesets.includes(r.id)} />
						{r.up === null ? '⚪' : r.up ? '🟢' : '🔴'}
						{r.name}
						<span class="muted small">{r.statusName ?? ''}</span>
					</label>
				{/each}
			</fieldset>
		{:else if realms && 'error' in realms}
			<p class="notice warn">{realms.error}</p>
		{:else}
			<p class="notice warn">Battle.net ist nicht verbunden (Admin → Spielimport).</p>
		{/if}
	{/await}
	<div class="row"><button>Speichern</button></div>
</form>

<h2 id="gildennachricht">Nachricht des Tages</h2>
<form method="POST" action="?/guildInfo" use:enhance={keepValues} class="card form">
	<p class="muted">
		Das Addon Innkeeper Sync (ab 1.5.0) liest die Nachricht des Tages und die Gildeninformationen aus dem Gildenfenster. Die
		Startseite zeigt sie angemeldeten Mitgliedern. Ändert sie sich im Spiel, postet der Bot sie nach der nächsten
		Synchronisierung im gewählten Kanal.
	</p>
	{#if form && 'guildInfoSaved' in form && form.guildInfoSaved}<p class="notice ok">Gespeichert.</p>{/if}
	<div class="grid">
		<label>
			Kanal
			<select name="guildInfoChannel" value={data.guildInfoChannel}>
				<option value="">— aus —</option>
				{#each data.channels as c (c.id)}<option value={c.id}>#{c.name}</option>{/each}
			</select>
		</label>
	</div>
	{#if data.guildInfo?.motd}<p class="small"><span class="muted">Zuletzt aus dem Spiel:</span> {data.guildInfo.motd}</p>{/if}
	<div class="row"><button>Speichern</button></div>
</form>

<style>
	.rulesets .check {
		display: flex;
		gap: 0.4rem;
		align-items: center;
	}
	.rulesets {
		display: grid;
		gap: 0.35rem;
		border: 0;
		padding: 0;
	}
	h2 {
		margin-top: 2rem;
	}
	.form {
		display: grid;
		gap: 1rem;
	}
	.feed {
		border-top: 1px solid var(--border);
		padding-top: 1rem;
		display: grid;
		gap: 0.75rem;
	}
	.feed:first-of-type {
		border-top: 0;
	}
	legend {
		font-weight: 600;
	}
	.grid {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem 1rem;
		align-items: end;
	}
	.grid label {
		display: grid;
		gap: 0.25rem;
		min-width: 10rem;
	}
	.grid .wide {
		flex: 1;
		min-width: 20rem;
	}
	.grid .check {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		min-width: 0;
	}
	.foot {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1rem;
		align-items: center;
		font-size: 0.85rem;
	}
	.mono {
		font-family: ui-monospace, monospace;
	}
	.bad-text {
		color: var(--danger, #c0392b);
	}
	.ok,
	.warn {
		border-color: var(--gold);
		margin-bottom: 1rem;
	}
	.warn {
		color: var(--gold);
	}
	code {
		font-size: 0.85em;
	}
</style>
