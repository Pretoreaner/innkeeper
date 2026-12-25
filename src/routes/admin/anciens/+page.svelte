<script lang="ts">
	import { LOCALE } from '$lib/lang';
	import { enhance } from '$app/forms';
	import { keepValues } from '$lib/forms';
	import { classColor, className } from '$lib/labels';

	let { data, form } = $props();
	const cfg = $derived(data.config);
	const day = new Intl.DateTimeFormat(LOCALE.bcp47, { dateStyle: 'medium' });
	const when = new Intl.DateTimeFormat(LOCALE.bcp47, { dateStyle: 'medium', timeStyle: 'short' });

	type Person = (typeof data.former)[number];

	function how(p: Person) {
		if (p.leftBy === 'Battle.net') return p.leftForGuild ? `ist der Gilde „${p.leftForGuild}“ beigetreten (laut Battle.net)` : 'hat die Gilde im Spiel verlassen, ohne neue Gilde (laut Battle.net)';
		return `Austritt vermerkt von ${p.leftBy}`;
	}
</script>

<h1>Ehemalige Mitglieder</h1>
<p class="muted intro">
	Ein ehemaliges Mitglied hat keinen Zugriff mehr auf die Seite und erscheint nicht mehr im Roster, bei den Handwerkern, in den Rostern oder den Statistiken. Seine Einträge bleiben erhalten: Kommt es zurück,
	macht „Wieder aufnehmen“ sie wieder sichtbar (die Discord-Rollen werden auf Discord zurückgegeben). Ein Austritt wird automatisch erkannt, wenn keiner seiner Charaktere mehr in der Gilde im Spiel ist
	und das Arsenal einen in einer anderen Gilde oder ohne Gilde zeigt.
	{#if data.demoteFormer}Der Bot entfernt dann seine Mitgliederrollen.{:else}Die Discord-Rollen werden nicht angetastet (einstellbar unter <a href="/admin/recrutement">Rekrutierung</a>).{/if}
	{#if !data.announces}<br />Wähle den Ankündigungskanal unter <a href="/admin/recrutement">Rekrutierung</a>, damit die Offiziere auf Discord benachrichtigt werden.{/if}
</p>

{#if form?.error}<p class="notice bad">{form.error}</p>{/if}
{#if form?.left}<p class="notice ok">Austritt von {form.left} gespeichert.</p>{/if}
{#if form?.reinstated}<p class="notice ok">{form.reinstated} {form.unarchived ? 'ist nicht mehr archiviert' : 'ist wieder Mitglied auf der Seite'}. Denk daran, die Discord-Rollen zurückzugeben.</p>{/if}

{#snippet chars(p: Person)}
	{#if p.characters.length}
		<ul class="chars">
			{#each p.characters as c (c.id)}
				<li><span class="dot" style:--c={classColor(cfg, c.class)}></span>{c.name}{c.surname ? ` ${c.surname}` : ''} <span class="muted">{className(cfg, c.class)} St. {c.level}{c.isMain ? ' · Main' : ''}</span></li>
			{/each}
		</ul>
	{/if}
{/snippet}

{#snippet who(p: Person)}
	<div class="who">
		{#if p.avatar}<img src={p.avatar} alt="" />{:else}<span class="initial" aria-hidden="true">{p.displayName[0]?.toUpperCase()}</span>{/if}
		<div>
			<a href="/joueurs/{p.id}"><strong>{p.displayName}</strong></a> <span class="muted small">@{p.username}</span>
			{@render chars(p)}
		</div>
	</div>
{/snippet}

{#if data.suspects.length}
	<h2>Nicht mehr in der Gilde im Spiel <span class="muted">({data.suspects.length})</span></h2>
	<p class="muted small intro">
		Keiner ihrer Charaktere steht im Gildenverzeichnis. Der Austritt bestätigt sich von selbst, wenn das Arsenal einen Charakter in einer anderen Gilde zeigt; andernfalls (Charakter
		umbenannt, nicht auffindbar oder Offizier) entscheidet ihr.
	</p>
	<ul class="list">
		{#each data.suspects as p (p.id)}
			<li class="card person">
				{@render who(p)}
				<p class="muted small">Seit {when.format(p.absentSince!)} nicht im Verzeichnis{p.officer ? ' · Offizier: nie automatisch bestätigt' : ''}</p>
				<form method="POST" action="?/leave" use:enhance={keepValues} class="row">
					<input type="hidden" name="userId" value={p.id} />
					<input name="comment" maxlength="500" placeholder="Warum? (optional)" aria-label="Grund des Austritts von {p.displayName}" />
					<button class="secondary">Austritt bestätigen</button>
				</form>
			</li>
		{/each}
	</ul>
{/if}

<h2>Ehemalige Mitglieder <span class="muted">({data.former.length})</span></h2>
{#if data.former.length}
	<ul class="list">
		{#each data.former as p (p.id)}
			<li class="card person" class:unseen={!p.seen}>
				<div class="head">
					{@render who(p)}
					{#if !p.seen}<span class="badge new">Neu</span>{/if}
				</div>
				<p class="small">Ausgetreten am {day.format(p.leftAt!)}: {how(p)}.</p>
				{#if p.leftDiscord}<p class="muted small">Discord: {p.leftDiscord}</p>{/if}
				<form method="POST" action="?/comment" use:enhance={keepValues} class="comment">
					<input type="hidden" name="userId" value={p.id} />
					<label class="small" for="comment-{p.id}">Kommentar der Offiziere</label>
					<div class="row">
						<input id="comment-{p.id}" name="comment" maxlength="500" value={p.leftComment ?? ''} placeholder="Warum ist er gegangen? (zu Freunden gewechselt, Pause…)" />
						<button class="secondary">Speichern</button>
					</div>
				</form>
				<div class="row actions">
					{#if !p.seen}
						<form method="POST" action="?/seen" use:enhance>
							<input type="hidden" name="userId" value={p.id} />
							<button class="secondary small">Gesehen</button>
						</form>
					{/if}
					<form method="POST" action="?/reinstate" use:enhance>
						<input type="hidden" name="userId" value={p.id} />
						<button class="secondary small">Wieder aufnehmen</button>
					</form>
				</div>
			</li>
		{/each}
	</ul>
{:else}
	<p class="muted">Noch keine Austritte.</p>
{/if}

<h2>Archivierte Konten <span class="muted">({data.archived.length})</span></h2>
<p class="muted small intro">
	Konten, die ein Offizier unter <a href="/admin">Spieler</a> beiseitegelegt hat (nie in der Gilde gesehen, unbekannt …): keine Rolle für Ehemalige und keine Ankündigung.
	Ein Konto, von dem ein Charakter in der Gilde im Spiel auftaucht, wird automatisch wiederhergestellt.
</p>
{#if data.archived.length}
	<ul class="list">
		{#each data.archived as p (p.id)}
			<li class="card person">
				{@render who(p)}
				<p class="small">Archiviert am {day.format(p.leftAt!)} von {p.leftBy}.</p>
				{#if p.leftDiscord}<p class="muted small">Discord: {p.leftDiscord}</p>{/if}
				<form method="POST" action="?/comment" use:enhance={keepValues} class="comment">
					<input type="hidden" name="userId" value={p.id} />
					<label class="small" for="comment-{p.id}">Kommentar der Offiziere</label>
					<div class="row">
						<input id="comment-{p.id}" name="comment" maxlength="500" value={p.leftComment ?? ''} placeholder="Wer ist das? Warum archiviert?" />
						<button class="secondary">Speichern</button>
					</div>
				</form>
				<div class="row actions">
					<form method="POST" action="?/reinstate" use:enhance>
						<input type="hidden" name="userId" value={p.id} />
						<button class="secondary small">Archivierung aufheben</button>
					</form>
				</div>
			</li>
		{/each}
	</ul>
{:else}
	<p class="muted">Kein archiviertes Konto.</p>
{/if}

<h2>Austritt vermerken</h2>
<p class="muted small intro">Für ein Mitglied, das gegangen ist, ohne dass das Spiel es schon zeigt (oder ohne Battle.net).</p>
<form method="POST" action="?/leave" use:enhance class="row manual">
	<select name="userId" aria-label="Spieler" required>
		<option value="">— Spieler auswählen —</option>
		{#each data.players as p (p.id)}<option value={p.id}>{p.displayName}</option>{/each}
	</select>
	<input name="comment" maxlength="500" placeholder="Warum? (optional)" aria-label="Grund des Austritts" />
	<button class="secondary">Austritt vermerken</button>
</form>

<style>
	.intro {
		max-width: 75ch;
	}
	h2 {
		font-size: 1.1rem;
		margin: 1.75rem 0 0.75rem;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.6rem;
	}
	.person {
		display: grid;
		gap: 0.5rem;
	}
	.person p {
		margin: 0;
	}
	.person.unseen {
		border-color: var(--gold);
	}
	.head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 0.75rem;
	}
	.new {
		border-color: var(--gold);
		color: var(--gold);
	}
	.who {
		display: flex;
		align-items: flex-start;
		gap: 0.75rem;
	}
	.who img,
	.initial {
		width: 36px;
		height: 36px;
		border-radius: 50%;
		flex-shrink: 0;
	}
	.initial {
		display: grid;
		place-items: center;
		background: var(--tint);
		color: var(--accent-ink);
		font-weight: 700;
	}
	.who a {
		color: var(--text);
		text-decoration: none;
	}
	.chars {
		list-style: none;
		margin: 0.2rem 0 0;
		padding: 0;
		font-size: 0.875rem;
	}
	.dot {
		display: inline-block;
		width: 0.55rem;
		height: 0.55rem;
		margin-right: 0.35rem;
		border-radius: 50%;
		background: var(--c);
	}
	.comment {
		display: grid;
		gap: 0.25rem;
	}
	.comment input {
		flex: 1;
		min-width: 12rem;
	}
	.actions {
		gap: 0.5rem;
	}
	.manual select,
	.manual input {
		width: auto;
		min-width: 12rem;
	}
	.small {
		font-size: 0.85rem;
	}
</style>
