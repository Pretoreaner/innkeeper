<script lang="ts">
	import { LOCALE } from '$lib/lang';
	import { enhance } from '$app/forms';
	import PollEditor from '$lib/components/PollEditor.svelte';
	import { keepValues } from '$lib/forms';

	let { data, form } = $props();
	const cfg = $derived(data.config);
	const poll = $derived(data.poll);
	const when = $derived(new Intl.DateTimeFormat(LOCALE.bcp47, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: data.timezone }));
	const short = $derived(new Intl.DateTimeFormat(LOCALE.bcp47, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: data.timezone }));
	const DONE: Record<string, string> = {
		voted: 'Antwort gespeichert. Solange die Umfrage offen ist, kannst du sie ändern.',
		updated: 'Antwort geändert.',
		withdrawn: 'Antwort zurückgezogen.',
		edited: 'Umfrage geändert.',
		closed: 'Umfrage beendet: Antworten können nicht mehr geändert werden.',
		reopened: 'Umfrage wieder geöffnet.'
	};
	const chosen = (qid: string, oid: string) => Boolean(data.mine?.answers[qid]?.includes(oid));
	const label = (qid: string, oid: string) => poll.questions.find((q) => q.id === qid)?.options.find((o) => o.id === oid)?.label ?? '?';
	// Officiers : croiser les réponses (ne garder que ceux qui ont choisi telle réponse à telle question).
	let filters = $state<{ q: string; o: string }[]>([]);
	let pickQ = $state('');
	let pickO = $state('');
	const pickOptions = $derived(poll.questions.find((q) => q.id === pickQ)?.options ?? []);
	function addFilter(q: string, o: string) {
		if (q && o && !filters.some((f) => f.q === q && f.o === o)) filters.push({ q, o });
		pickO = '';
	}
	const filtered = $derived(data.responses.filter((r) => filters.every((f) => r.answers[f.q]?.includes(f.o))));
	const qText = (qid: string) => poll.questions.find((q) => q.id === qid)?.text ?? '?';
	// Résultats affichés : ceux du serveur, ou recalculés sur les réponses filtrées.
	const shown = $derived.by(() => {
		if (!data.results || !data.officer || !filters.length) return data.results;
		return {
			voters: filtered.length,
			questions: poll.questions.map((q) => ({ ...q, options: q.options.map((o) => ({ ...o, count: filtered.filter((r) => r.answers[q.id]?.includes(o.id)).length })) }))
		};
	});
	const pct = (n: number) => (shown?.voters ? Math.round((n / shown.voters) * 100) : 0);
	// À part du tableau : un long commentaire y étirerait toute la ligne.
	const comments = $derived(filtered.filter((r) => r.comment));
	const top = (counts: number[]) => Math.max(...counts);

	// Valeurs du formulaire de modification : date et heure de clôture dans le fuseau de la guilde.
	const closeParts = $derived.by(() => {
		if (!poll.closesAt) return { date: '', time: '23:59' };
		const p = Object.fromEntries(
			new Intl.DateTimeFormat('en-CA', { timeZone: data.timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
				.formatToParts(poll.closesAt)
				.map((x) => [x.type, x.value])
		);
		return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
	});

	let channelId = $state('');
	let copied = $state(false);
	async function copyMentions() {
		await navigator.clipboard.writeText(data.missing.map((m) => `<@${m.id}>`).join(' '));
		copied = true;
		setTimeout(() => (copied = false), 2000);
	}
</script>

<svelte:head><title>{poll.title} · {cfg.guild.name}</title></svelte:head>

<p class="back">{#if data.officer}<a href="/admin/sondages">← Admin · Umfragen</a>{:else}<a href="/">← Startseite</a>{/if}</p>
<div class="page-head">
	<div>
		<h1>{poll.title}</h1>
		<p class="sub">
			{#if data.draft}
				<span class="badge warn">Entwurf</span>
				{poll.closesAt ? `Ende geplant am ${when.format(poll.closesAt)}` : 'ohne Enddatum'} ·
			{:else if data.open}
				<span class="badge good">Offen</span>
				{poll.closesAt ? `bis ${when.format(poll.closesAt)}` : 'ohne Enddatum'} ·
			{:else}
				<span class="badge plain">Beendet</span>
			{/if}
			{data.responseCount}
			{data.responseCount === 1 ? 'Antwort' : 'Antworten'} · erstellt von {poll.createdByName}
		</p>
	</div>
</div>

{#if data.announceProblem}<p class="notice warn">Die Umfrage ist veröffentlicht, aber der Bot konnte sie nicht auf Discord ankündigen: {data.announceProblem}.</p>{/if}
{#if form?.error}<p class="notice bad">{form.error}</p>{/if}
{#if form?.done}<p class="notice ok">{DONE[form.done]}</p>{/if}

{#if data.draft}
	<section class="card draft">
		<h2>Vorschau des Entwurfs</h2>
		<p>
			Nur Offiziere sehen diese Umfrage: Sie steht nicht auf der Startseite der Mitglieder, und niemand kann schon antworten. Teile den Link mit den
			anderen Offizieren zum Gegenlesen, korrigiere sie unten mit „Umfrage ändern“ und veröffentliche sie dann.
		</p>
		<form method="POST" action="?/publish" use:enhance class="publish">
			{#if data.bot}
				{#if data.channelsError}<p class="notice warn">Kanäle nicht abrufbar: {data.channelsError}</p>{/if}
				<label for="publishChannel">Ankündigung auf Discord</label>
				<select id="publishChannel" name="channelId" bind:value={channelId}>
					<option value="">Nicht ankündigen</option>
					{#each data.channels as c (c.id)}<option value={c.id}>#{c.name}</option>{/each}
				</select>
				{#if channelId}<label class="choice"><input type="checkbox" name="everyone" checked /> Alle benachrichtigen (@everyone)</label>{/if}
			{/if}
			<div><button>Umfrage veröffentlichen</button></div>
		</form>
	</section>
{/if}

{#if poll.description}<p class="description">{poll.description}</p>{/if}

{#if data.draft}
	<form class="card vote preview" onsubmit={(e) => e.preventDefault()} aria-label="Vorschau des Antwortformulars">
		<h2>Beantworte die Umfrage <span class="badge plain">Vorschau</span></h2>
		{#each poll.questions as q (q.id)}
			<fieldset>
				<legend>{q.text}{#if q.multiple}<span class="muted small"> · mehrere Antworten möglich</span>{/if}</legend>
				{#each q.options as o (o.id)}
					<label class="choice"><input type={q.multiple ? 'checkbox' : 'radio'} name={q.id} value={o.id} /> {o.label}</label>
				{/each}
			</fieldset>
		{/each}
		{#if poll.allowComment}
			<div>
				<label for="comment">Sonst noch etwas? (optional)</label>
				<textarea id="comment" rows="3" maxlength="500"></textarea>
			</div>
		{/if}
		<div class="row">
			<button disabled>Antwort senden</button>
			<span class="muted small">Vorschau: Antworten sind ab der Veröffentlichung möglich.</span>
		</div>
	</form>
{:else if data.voter && data.open}
	<form method="POST" action="?/vote" use:enhance={keepValues} class="card vote">
		<h2>{data.mine ? 'Deine Antwort' : 'Beantworte die Umfrage'}</h2>
		{#each poll.questions as q (q.id)}
			<fieldset>
				<legend>{q.text}{#if q.multiple}<span class="muted small"> · mehrere Antworten möglich</span>{/if}</legend>
				{#each q.options as o (o.id)}
					<label class="choice">
						<input type={q.multiple ? 'checkbox' : 'radio'} name={q.id} value={o.id} checked={chosen(q.id, o.id)} required={!q.multiple} />
						{o.label}
					</label>
				{/each}
			</fieldset>
		{/each}
		{#if poll.allowComment}
			<div>
				<label for="comment">Sonst noch etwas? (optional)</label>
				<textarea id="comment" name="comment" rows="3" maxlength="500" value={data.mine?.comment ?? ''}></textarea>
			</div>
		{/if}
		<div class="row">
			<button>{data.mine ? 'Antwort ändern' : 'Antwort senden'}</button>
			{#if data.mine}<span class="muted small">Beantwortet am {short.format(data.mine.updatedAt)}</span>{/if}
		</div>
	</form>
	{#if data.mine}
		<form method="POST" action="?/withdraw" use:enhance class="withdraw">
			<button class="link">Antwort zurückziehen</button>
		</form>
	{/if}
{:else if data.voter && data.mine}
	<section class="card mine">
		<h2>Deine Antwort</h2>
		<ul>
			{#each poll.questions as q (q.id)}<li><strong>{q.text}</strong>: {(data.mine.answers[q.id] ?? []).map((o) => label(q.id, o)).join(', ')}</li>{/each}
		</ul>
		{#if data.mine.comment}<p class="comment">„{data.mine.comment}“</p>{/if}
	</section>
{:else if !data.voter && data.open}
	<p class="notice">Melde dich mit deinem Discord-Konto an, um zu antworten.</p>
{/if}

{#if data.officer && !data.draft && data.responses.length}
	<section class="card cross" aria-label="Antworten kombinieren">
		<h2>Antworten kombinieren</h2>
		<p class="muted small">Zeigt nur die Mitglieder mit einer bestimmten Antwort, zum Beispiel „Heiler“, um ihre Abende und Uhrzeiten zu sehen. Ergebnisse und Tabelle weiter unten folgen dem Filter. Tipp: Klicke in den Ergebnissen auf eine Antwort.</p>
		<div class="pick">
			<label for="pickQ" class="sr">Frage</label>
			<select id="pickQ" bind:value={pickQ} onchange={() => (pickO = '')}>
				<option value="">Frage …</option>
				{#each poll.questions as q, i (q.id)}<option value={q.id}>{i + 1}. {q.text}</option>{/each}
			</select>
			<label for="pickO" class="sr">Antwort</label>
			<select id="pickO" bind:value={pickO} disabled={!pickQ}>
				<option value="">Antwort …</option>
				{#each pickOptions as o (o.id)}<option value={o.id}>{o.label}</option>{/each}
			</select>
			<button type="button" class="secondary" disabled={!pickO} onclick={() => addFilter(pickQ, pickO)}>Filtern</button>
		</div>
		{#if filters.length}
			<ul class="chips">
				{#each filters as f, i (f.q + f.o)}
					<li><span class="badge main">{qText(f.q)}: {label(f.q, f.o)}<button type="button" class="x" aria-label="Filter entfernen" onclick={() => filters.splice(i, 1)}>✕</button></span></li>
				{/each}
			</ul>
			<p class="small"><strong>{filtered.length}</strong> {filtered.length === 1 ? 'Antwort' : 'Antworten'} von {data.responses.length} · <button type="button" class="link" onclick={() => (filters = [])}>Alle entfernen</button></p>
		{/if}
	</section>
{/if}

{#if shown && !data.draft}
	<section class="card results">
		<h2>Ergebnisse{#if filters.length}<span class="muted small"> · gefiltert ({shown.voters})</span>{/if}</h2>
		{#if !data.officer && poll.results === 'voters' && data.open}<p class="muted small">Vorläufige Ergebnisse: Die Umfrage ist noch offen.</p>{/if}
		{#if data.officer && poll.results === 'officers'}<p class="muted small">Die Mitglieder sehen diese Ergebnisse nicht: Sie sind den Offizieren vorbehalten.</p>{/if}
		{#each shown.questions as q (q.id)}
			{@const best = top(q.options.map((o) => o.count))}
			<div class="question">
				<h3>{q.text}</h3>
				<ul class="bars">
					{#each q.options as o (o.id)}
						<li class:lead={best > 0 && o.count === best}>
							<span class="opt">{#if data.officer && data.responses.length}<button type="button" class="link opt-btn" title="Nur die anzeigen, die „{o.label}“ geantwortet haben" onclick={() => addFilter(q.id, o.id)}>{o.label}</button>{:else}{o.label}{/if}</span>
							<span class="track" aria-hidden="true"><span class="fill" style:width="{pct(o.count)}%"></span></span>
							<span class="num">{o.count} <span class="muted">({pct(o.count)} %)</span></span>
						</li>
					{/each}
				</ul>
			</div>
		{/each}
		<p class="muted small">{shown.voters} {shown.voters === 1 ? 'Teilnehmer' : 'Teilnehmende'}{#if poll.questions.some((q) => q.multiple)}, bei manchen Fragen mehrere Antworten möglich{/if}.</p>
	</section>
{:else if data.voter && !data.officer}
	<p class="muted">
		{poll.results === 'officers' ? 'Die Ergebnisse dieser Umfrage sind den Offizieren vorbehalten.' : 'Die Ergebnisse erscheinen, sobald du geantwortet hast.'}
	</p>
{/if}

{#if data.officer}
	{#if !data.draft}
	<section class="card">
		<div class="who-head">
			<h2>Wer hat was geantwortet{#if filters.length}<span class="muted small"> · gefiltert ({filtered.length})</span>{/if}</h2>
			{#if data.responses.length}<a class="button secondary small" href="/sondages/{poll.id}/export" download>Als CSV exportieren</a>{/if}
		</div>
		{#if data.responses.length}
			<div class="scroll">
				<table class="who">
					<thead>
						<tr>
							<th scope="col">Mitglied</th>
							{#each poll.questions as q (q.id)}<th scope="col">{q.text}</th>{/each}
							<th scope="col">Am</th>
						</tr>
					</thead>
					<tbody>
						{#each filtered as r (r.userId)}
							<tr>
								<td><a href="/joueurs/{r.userId}">{r.name}</a></td>
								{#each poll.questions as q (q.id)}<td>{(r.answers[q.id] ?? []).map((o) => label(q.id, o)).join(', ')}</td>{/each}
								<td class="muted nowrap">{short.format(r.updatedAt)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			{#if comments.length}
				<h3 class="missing-title">Kommentare ({comments.length})</h3>
				<ul class="comments">
					{#each comments as r (r.userId)}
						<li>
							<a href="/joueurs/{r.userId}">{r.name}</a> <span class="muted small">{short.format(r.updatedAt)}</span>
							<p>{r.comment}</p>
						</li>
					{/each}
				</ul>
			{/if}
		{:else}
			<p class="muted">Noch niemand hat geantwortet.</p>
		{/if}

		<h3 class="missing-title">Noch nicht geantwortet ({data.missing.length})</h3>
		{#if data.missing.length}
			<p class="names">{#each data.missing as m, i (m.id)}<a href="/joueurs/{m.id}">{m.name}</a>{i < data.missing.length - 1 ? ', ' : ''}{/each}</p>
			<button type="button" class="secondary small" onclick={copyMentions}>{copied ? 'Erwähnungen kopiert' : 'Erwähnungen für Discord kopieren'}</button>
			<p class="muted small">Nur Mitglieder mit einem Konto auf der Seite können antworten; Admin → Spieler listet die ohne Konto.</p>
		{:else}
			<p class="muted">Alle auf der Seite registrierten Mitglieder haben geantwortet.</p>
		{/if}
	</section>

	{/if}

	<section class="card manage">
		<h2>Umfrage verwalten</h2>
		<div class="row">
			{#if data.draft}
				<span class="muted small">Entwurf: Beenden und Wiedereröffnen erst nach der Veröffentlichung möglich.</span>
			{:else if data.open}
				<form method="POST" action="?/close" use:enhance><button class="secondary">Jetzt beenden</button></form>
			{:else}
				<form method="POST" action="?/reopen" use:enhance><button class="secondary">Wieder öffnen</button></form>
			{/if}
			<form
				method="POST"
				action="?/delete"
				use:enhance={({ cancel }) => {
					if (!confirm(`Umfrage „${poll.title}“ und ihre ${data.responseCount} Antworten löschen?`)) cancel();
				}}
			>
				<button class="danger">Löschen</button>
			</form>
		</div>
		<details open={Boolean(form?.editing)}>
			<summary>Umfrage ändern</summary>
			<form method="POST" action="?/edit" use:enhance={keepValues} class="edit">
				<div>
					<label for="title">Titel</label>
					<input id="title" name="title" maxlength="120" required value={poll.title} />
				</div>
				<div>
					<label for="description">Beschreibung (optional)</label>
					<textarea id="description" name="description" rows="3" maxlength="2000" value={poll.description ?? ''}></textarea>
				</div>
				<PollEditor initial={poll.questions.map((q) => ({ text: q.text, multiple: q.multiple, options: q.options.map((o) => o.label) }))} locked={data.responseCount > 0} />
				<label class="choice"><input type="checkbox" name="allowComment" checked={poll.allowComment} /> Freitextfeld „Sonst noch etwas?“</label>
				<fieldset>
					<legend>Ergebnisse</legend>
					<label class="choice"><input type="radio" name="results" value="voters" checked={poll.results === 'voters'} /> Für jedes Mitglied nach seiner Antwort sichtbar, für alle nach dem Ende</label>
					<label class="choice"><input type="radio" name="results" value="officers" checked={poll.results === 'officers'} /> Nur für Offiziere sichtbar</label>
				</fieldset>
				<div class="grid">
					<div>
						<label for="closeDate">Ende (optional)</label>
						<input id="closeDate" name="closeDate" type="date" value={closeParts.date} />
					</div>
					<div>
						<label for="closeTime">Uhrzeit</label>
						<input id="closeTime" name="closeTime" type="time" value={closeParts.time} />
					</div>
				</div>
				<div class="row"><button>Speichern</button></div>
			</form>
		</details>
	</section>
{/if}

<style>
	.back {
		margin: 0 0 0.5rem;
	}
	.sub .badge {
		margin-right: 0.375rem;
	}
	.draft {
		border: 1px solid color-mix(in oklab, var(--warn) 45%, var(--border));
	}
	.draft p {
		margin: 0;
		max-width: 65ch;
	}
	.publish {
		display: grid;
		gap: 0.5rem;
		justify-items: start;
	}
	.publish select {
		max-width: 22rem;
	}
	.cross {
		display: grid;
		gap: 0.6rem;
	}
	.cross p {
		margin: 0;
	}
	.pick {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.pick select {
		width: auto;
		max-width: 100%;
		flex: 1 1 14rem;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.chips .badge {
		white-space: normal;
	}
	.x {
		background: none;
		border: 0;
		padding: 0 0 0 0.25rem;
		min-height: 0;
		color: inherit;
		cursor: pointer;
	}
	.opt-btn {
		/* Les boutons ne passent pas à la ligne par défaut : une réponse longue couvrirait la barre. */
		white-space: normal;
		overflow-wrap: anywhere;
		text-align: left;
		color: inherit;
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	.who-head {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.5rem;
	}
	.description {
		max-width: 65ch;
		white-space: pre-line;
	}
	.card {
		display: grid;
		gap: 1rem;
		margin-top: 1.25rem;
	}
	h2,
	h3 {
		margin: 0;
	}
	h3 {
		font-family: var(--font-body);
		font-size: 1rem;
	}
	fieldset {
		display: grid;
		gap: 0.375rem;
		margin: 0;
		padding: 0;
		border: 0;
	}
	legend {
		margin-bottom: 0.375rem;
		font-family: var(--font-body);
		font-size: 1rem;
		font-weight: 600;
		letter-spacing: 0;
		text-transform: none;
	}
	.card > button,
	.card > .row,
	.card button.small {
		justify-self: start;
	}
	.choice {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		color: var(--text);
		font-size: 1rem;
		font-weight: 400;
	}
	.withdraw {
		margin-top: 0.5rem;
	}
	.mine ul {
		margin: 0;
		padding-left: 1.25rem;
	}
	.comment {
		margin: 0;
		font-style: italic;
	}
	.question {
		display: grid;
		gap: 0.5rem;
	}
	.bars {
		display: grid;
		gap: 0.375rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.bars li {
		display: grid;
		grid-template-columns: minmax(0, 2fr) minmax(0, 3fr) 6.5rem;
		align-items: center;
		gap: 0.75rem;
	}
	.track {
		height: 0.625rem;
		border-radius: 999px;
		background: var(--border);
		overflow: hidden;
	}
	.fill {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--muted);
	}
	.lead .fill {
		background: var(--gold);
	}
	.lead .opt {
		font-weight: 600;
	}
	.num {
		font-variant-numeric: tabular-nums;
		text-align: right;
	}
	@media (max-width: 560px) {
		.bars li {
			grid-template-columns: minmax(0, 1fr) auto;
		}
		.track {
			grid-column: 1 / -1;
			grid-row: 2;
		}
	}
	.scroll {
		overflow-x: auto;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.9375rem;
	}
	th,
	td {
		padding: 0.5rem 0.625rem;
		border-bottom: 1px solid var(--border);
		text-align: left;
		vertical-align: top;
	}
	th {
		color: var(--muted);
		font-weight: 500;
	}
	.who th,
	.who td {
		min-width: 9rem;
		max-width: 16rem;
		white-space: normal;
	}
	/* Le nom reste visible pendant le défilement des questions. */
	.who th:first-child,
	.who td:first-child {
		position: sticky;
		left: 0;
		z-index: 1;
		min-width: 7rem;
		max-width: 10rem;
		overflow-wrap: anywhere;
		background: var(--surface);
	}
	.comments {
		display: grid;
		gap: 0.75rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.comments p {
		margin: 0.125rem 0 0;
		max-width: 75ch;
		white-space: pre-line;
		overflow-wrap: anywhere;
	}
	.nowrap {
		white-space: nowrap;
	}
	.missing-title {
		margin-top: 0.5rem;
	}
	.names {
		margin: 0;
	}
	.manage .row form {
		margin: 0;
	}
	details summary {
		cursor: pointer;
		font-weight: 600;
	}
	.edit {
		display: grid;
		gap: 1rem;
		margin-top: 1rem;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(10rem, 14rem));
		gap: 0.75rem;
	}
	.small {
		font-size: 0.875rem;
	}
</style>
