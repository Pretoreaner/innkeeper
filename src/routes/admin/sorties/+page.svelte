<script lang="ts">
	import { enhance } from '$app/forms';
	import { keepValues } from '$lib/forms';

	let { data, form } = $props();
	const WEEKDAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
	type Template = (typeof data.templates)[number];
	const levels = (l: readonly [number, number]) => (l[0] === l[1] ? `${l[0]}` : `${l[0]}-${l[1]}`);
	const imageGroups = $derived([
		{ title: 'Termintypen', items: data.activities.map((a) => ({ key: `activity:${a.id}`, name: a.name, hint: 'Standardbild' })) },
		{ title: 'Dungeons', items: data.instances.filter((i) => i.kind === 'dungeon').map((i) => ({ key: `instance:${i.id}`, name: i.name, hint: `niv. ${levels(i.levels)}` })) },
		{ title: 'Raids', items: data.instances.filter((i) => i.kind === 'raid').map((i) => ({ key: `instance:${i.id}`, name: i.name, hint: `${i.size} Spieler` })) }
	]);
</script>

<h1>Termine</h1>
<p class="muted intro">
	Die Seite erstellt die Termine in <strong>Raid-Helper</strong>: Das Event wird auf Discord gepostet, und die Spieler melden sich
	wie gewohnt an. Die Vorlagen füllen das Formular vor unter <a href="/sorties/nouvelle">Neuer Termin</a>.
</p>

{#if form?.saved}<p class="notice ok">Einstellungen gespeichert.</p>{/if}
{#if form?.created}<p class="notice ok">Vorlage erstellt.</p>{/if}
{#if form?.deleted}<p class="notice ok">Vorlage gelöscht.</p>{/if}
{#if form?.error}<p class="notice bad">{form.error}</p>{/if}
{#if data.channelsError}<p class="notice warn">{data.channelsError}</p>{/if}

{#snippet channelSelect(id: string, name: string, value: string | null, empty: string)}
	<select {id} {name} value={value ?? ''}>
		<option value="">{empty}</option>
		{#each data.channels as ch (ch.id)}<option value={ch.id}># {ch.name}</option>{/each}
		{#if value && !data.channels.some((ch) => ch.id === value)}<option {value}>Kanal {value}</option>{/if}
	</select>
{/snippet}

<form method="POST" action="?/connection" use:enhance={keepValues} class="card form">
	<h2>Raid-Helper-Verbindung</h2>
	<div class="grid">
		<div>
			<label for="apiKey">API-Schlüssel des Servers {data.hasKey ? '' : '*'}</label>
			{#if data.instanceAdmin}
				<input id="apiKey" name="apiKey" type="password" autocomplete="off" placeholder={data.hasKey ? 'Unverändert (leer lassen)' : ''} />
				<p class="hint muted">
					Ein Administrator des Discord-Servers tippt <code>/apikey</code>: Raid-Helper antwortet ihm privat. Der Schlüssel wird
					vor dem Speichern geprüft.
				</p>
				{#if data.hasKey}<label class="choice"><input type="checkbox" name="removeKey" /> Schlüssel entfernen</label>{/if}
			{:else}
				<p class="muted">{data.hasKey ? 'Eingerichtet.' : 'Noch nicht eingerichtet.'} Nur der Instanz-Admin kann ihn ändern.</p>
			{/if}
		</div>
		<div>
			<label for="defaultChannelId">Kanal für offizielle Termine</label>
			{@render channelSelect('defaultChannelId', 'defaultChannelId', data.defaultChannelId, '— Auswählen —')}
			<p class="hint muted">Wird verwendet, wenn die Vorlage keinen Kanal angibt.</p>
		</div>
		<div>
			<label for="memberChannelId">Kanal für Mitglieder-Termine</label>
			{@render channelSelect('memberChannelId', 'memberChannelId', data.memberChannelId, '— Keiner: keine Mitglieder-Termine —')}
			<p class="hint muted">
				Jedes Mitglied kann dort einen Dungeon, Quests, Farmen oder PvP vorschlagen (keinen Raid), höchstens 3 anstehende Termine pro
				Spieler. Empfohlen: ein Kanal, in dem nur Raid-Helper schreiben darf.
			</p>
		</div>
	</div>
	<label class="choice">
		<input type="checkbox" name="discordEvents" checked={data.discordEvents} />
		Für offizielle Termine zusätzlich ein Discord-Event erstellen (nie für Mitglieder-Termine)
	</label>
	<p class="hint muted">
		Der Termin erscheint dann in der Eventliste des Servers, mit Erinnerungen. Die Rolle Raid-Helper braucht auf Discord die Berechtigung
		„Events verwalten“, sonst schickt Raid-Helper dem Ersteller eine Fehlermeldung.
	</p>
	<div class="row"><button>Speichern</button></div>
</form>

{#snippet templateFields(t: Template | null)}
	{@const key = t ? t.id : 'new'}
	<div class="grid">
		<div>
			<label for="name-{key}">Name der Vorlage</label>
			<input id="name-{key}" name="name" required minlength="2" maxlength="60" value={t?.name ?? ''} placeholder="Raid am Mittwoch" />
		</div>
		<div>
			<label for="kind-{key}">Termin</label>
			<select id="kind-{key}" name="kind" value={t?.instanceId ? `${t.activity}:${t.instanceId}` : (t?.activity ?? '')}>
				<option value="">— Frei —</option>
				{#each data.activities as a (a.id)}
					{#if a.instances}
						<optgroup label={a.name}>
							<option value={a.id}>{a.name} (Instanz nach Wahl)</option>
							{#each data.instances.filter((i) => i.kind === a.instances) as i (i.id)}<option value="{a.id}:{i.id}">{i.name}</option>{/each}
						</optgroup>
					{:else}
						<option value={a.id}>{a.name}</option>
					{/if}
				{/each}
			</select>
		</div>
		<div>
			<label for="title-{key}">Titel des Events</label>
			<input id="title-{key}" name="title" required minlength="2" maxlength="100" value={t?.title ?? ''} placeholder="Geschmolzener Kern" />
		</div>
		<div>
			<label for="channelId-{key}">Kanal</label>
			{@render channelSelect(`channelId-${key}`, 'channelId', t?.channelId ?? null, '— Standardkanal —')}
		</div>
		<div class="when">
			<div>
				<label for="weekday-{key}">Üblicher Tag</label>
				<select id="weekday-{key}" name="weekday" value={t?.weekday ?? ''}>
					<option value="">—</option>
					{#each WEEKDAYS as day, i (day)}<option value={i + 1}>{day}</option>{/each}
				</select>
			</div>
			<div>
				<label for="time-{key}">Uhrzeit</label>
				<input id="time-{key}" name="time" type="time" value={t?.time ?? ''} />
			</div>
		</div>
		<div>
			<label for="rosterId-{key}">Zu vergleichender Roster</label>
			<select id="rosterId-{key}" name="rosterId" value={t?.rosterId ?? ''}>
				<option value="">— Keine —</option>
				{#each data.rosters as r (r.id)}<option value={r.id}>{r.name}</option>{/each}
			</select>
		</div>
		<div class="wide">
			<label for="description-{key}">Description</label>
			<textarea id="description-{key}" name="description" rows="3" maxlength="1500" placeholder="Verbrauchsgüter, Feuerresistenz…">{t?.description ?? ''}</textarea>
		</div>
	</div>
{/snippet}

<h2 class="section">Leiter offizieller Termine</h2>
<p class="muted intro">
	Vertrauenswürdige Mitglieder, die keine Offiziere sind, aber offizielle Termine leiten. Wie die Offiziere erstellen
	sie offizielle Termine (auch Raids, mit den Vorlagen) und ändern, bauen um oder löschen alle offiziellen Termine.
	Zur Verwaltung der Seite haben sie keinen Zugang.
</p>
<div class="card form">
	{#if form?.leadError}<p class="error">{form.leadError}</p>{/if}
	{#if form?.leadSaved}<p class="notice ok">{form.leadSaved}</p>{/if}
	{#if data.leads.length}
		<ul class="leads">
			{#each data.leads as l (l.id)}
				<li>
					<a href="/joueurs/{l.id}">{l.name}</a>
					<form method="POST" action="?/leadRemove" use:enhance>
						<input type="hidden" name="userId" value={l.id} />
						<button class="link small">Entfernen</button>
					</form>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="muted">Noch keine Terminleiter: Nur Offiziere erstellen offizielle Termine.</p>
	{/if}
	<label for="lead-user">Mitglied als Terminleiter ernennen</label>
	<form method="POST" action="?/leadAdd" use:enhance class="row lead-add">
		<select id="lead-user" name="userId" required>
			<option value="">Mitglied wählen …</option>
			{#each data.candidates as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
		</select>
		<button class="secondary">Zum Terminleiter ernennen</button>
	</form>
</div>

<h2 class="section">Terminvorlagen</h2>
<div class="list">
	{#each data.templates as t (t.id)}
		<form method="POST" action="?/update" use:enhance={keepValues} class="card form">
			<input type="hidden" name="id" value={t.id} />
			{@render templateFields(t)}
			<div class="row actions">
				<a href="/sorties/nouvelle?modele={t.id}">Termin mit dieser Vorlage erstellen</a>
				<span class="spacer"></span>
				<button class="secondary">Speichern</button>
				<button
					class="danger"
					formaction="?/delete"
					formnovalidate
					onclick={(e) => {
						if (!window.confirm(`Vorlage „${t.name}“ löschen?`)) e.preventDefault();
					}}>Löschen</button
				>
			</div>
		</form>
	{:else}
		<p class="muted">Noch keine Vorlagen.</p>
	{/each}
</div>

<form method="POST" action="?/create" use:enhance class="card form">
	<h2>Neue Vorlage</h2>
	{@render templateFields(null)}
	<div class="row"><button>Vorlage erstellen</button></div>
</form>

<h2 class="section">Terminbilder</h2>
<p class="muted intro">
	Groß angezeigt im Raid-Helper-Event auf Discord und in der Terminliste der Seite. Jeder Dungeon und jeder Raid hat ein
	offizielles Bild von Blizzard; ein hier hochgeladenes Bild ersetzt es, und „Zum offiziellen Bild zurück“ entfernt es wieder.
	Das Bild einer Instanz hat Vorrang vor dem ihres Typs. PNG, JPEG oder WebP, maximal 2 MB, breites Format empfohlen (16:9,
	zum Beispiel 1280 × 720). Verwende nur Bilder, die du veröffentlichen darfst: Screenshots aus dem Spiel, von der Gilde
	erstellte Illustrationen…
</p>
{#each imageGroups as group (group.title)}
	<h3>{group.title}</h3>
	<div class="images">
		{#each group.items as item (item.key)}
			<form method="POST" action="?/image" enctype="multipart/form-data" use:enhance class="card image-card">
				<input type="hidden" name="key" value={item.key} />
				{#if data.images[item.key] || data.official[item.key]}
					<img src={data.images[item.key] ?? data.official[item.key]} alt="" />
				{:else}
					<div class="placeholder muted">Kein Bild</div>
				{/if}
				<strong>{item.name}</strong>
				<span class="muted small">{item.hint}{data.official[item.key] ? (data.images[item.key] ? ' · Bild der Gilde' : ' · offizielles Bild') : ''}</span>
				{#if form?.imageKey === item.key && form?.imageError}<p class="error small">{form.imageError}</p>{/if}
				<input type="file" name="image" accept="image/png,image/jpeg,image/webp" aria-label="Bild für {item.name}" onchange={(e) => e.currentTarget.form?.requestSubmit()} />
				{#if data.images[item.key]}
					<button class="secondary small" name="remove" value="1" formnovalidate>{data.official[item.key] ? 'Zum offiziellen Bild zurück' : 'Entfernen'}</button>
				{/if}
			</form>
		{/each}
	</div>
{/each}

<style>
	h3 {
		margin: 1.25rem 0 0.5rem;
		font-size: 1rem;
		color: var(--muted);
	}
	.images {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr));
		gap: 0.75rem;
	}
	.image-card {
		display: grid;
		gap: 0.35rem;
		align-content: start;
		padding: 0.6rem;
	}
	.image-card img,
	.placeholder {
		width: 100%;
		aspect-ratio: 16 / 9;
		object-fit: cover;
		border-radius: 4px;
	}
	.placeholder {
		display: grid;
		place-items: center;
		background: var(--surface-2);
		font-size: 0.85rem;
	}
	.image-card input[type='file'] {
		font-size: 0.8rem;
		max-width: 100%;
	}
	.small {
		font-size: 0.8rem;
	}
	.intro {
		max-width: 65ch;
	}
	h2 {
		margin: 0;
		font-size: 1.1rem;
	}
	.section {
		margin: 1.5rem 0 0.75rem;
	}
	.form {
		display: grid;
		gap: 1rem;
	}
	.list {
		display: grid;
		gap: 0.75rem;
		margin-bottom: 1rem;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
		gap: 0.75rem 1rem;
	}
	.when {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.5rem;
	}
	.wide {
		grid-column: 1 / -1;
	}
	.hint {
		margin: 0.3rem 0 0;
		font-size: 0.82rem;
	}
	.choice {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		color: var(--text);
	}
	code {
		background: var(--surface-2);
		padding: 0.1rem 0.35rem;
		border-radius: 4px;
	}
	.actions {
		align-items: center;
	}
	.spacer {
		flex: 1;
	}
	.ok,
	.warn {
		border-color: var(--gold);
		margin-bottom: 1rem;
	}
	.warn {
		color: var(--gold);
	}
	.leads {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1.5rem;
		margin: 0 0 1rem;
		padding: 0;
		list-style: none;
	}
	.leads li,
	.lead-add {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}
	.lead-add select {
		width: auto;
		min-width: 14rem;
		max-width: 100%;
	}
</style>
