<script lang="ts">
	import { enhance } from '$app/forms';
	import PollEditor from '$lib/components/PollEditor.svelte';
	import { keepValues } from '$lib/forms';

	let { data, form } = $props();
	const cfg = $derived(data.config);
	let channelId = $state('');
</script>

<svelte:head><title>Neue Umfrage · {cfg.guild.name}</title></svelte:head>

<h1>Neue Umfrage</h1>
<p class="muted lead">
	Jedes Mitglied antwortet einmal mit seinem Konto und kann seine Antwort ändern, solange die Umfrage offen ist. Du siehst, wer was geantwortet hat
	und wer noch nicht geantwortet hat.
</p>

{#if form?.error}<p class="notice bad">{form.error}</p>{/if}
<form method="POST" use:enhance={keepValues} class="card form">
	<div>
		<label for="title">Titel</label>
		<input id="title" name="title" maxlength="120" required placeholder="z. B.: Raid-Planung" />
	</div>
	<div>
		<label for="description">Beschreibung (optional)</label>
		<textarea id="description" name="description" rows="3" maxlength="2000" placeholder="Warum diese Umfrage, was wir damit machen …"></textarea>
	</div>

	<PollEditor />

	<label class="choice"><input type="checkbox" name="allowComment" checked /> Freitextfeld „Sonst noch etwas?“ hinzufügen</label>

	<fieldset>
		<legend>Ergebnisse</legend>
		<label class="choice"><input type="radio" name="results" value="voters" checked /> Für jedes Mitglied nach seiner Antwort sichtbar, für alle nach dem Ende</label>
		<label class="choice"><input type="radio" name="results" value="officers" /> Nur für Offiziere sichtbar</label>
	</fieldset>

	<div class="grid">
		<div>
			<label for="closeDate">Ende (optional)</label>
			<input id="closeDate" name="closeDate" type="date" />
		</div>
		<div>
			<label for="closeTime">Uhrzeit</label>
			<input id="closeTime" name="closeTime" type="time" value="23:59" />
		</div>
	</div>
	<p class="hint muted">Zeit der Gilde ({data.timezone}). Ohne Datum bleibt die Umfrage offen, bis ein Offizier sie beendet.</p>

	{#if data.bot}
		<fieldset>
			<legend>Ankündigung auf Discord</legend>
			{#if data.channelsError}<p class="notice warn">Kanäle nicht abrufbar: {data.channelsError}</p>{/if}
			<label for="channelId" class="sr">Kanal</label>
			<select id="channelId" name="channelId" bind:value={channelId}>
				<option value="">Nicht ankündigen</option>
				{#each data.channels as c (c.id)}<option value={c.id}>#{c.name}</option>{/each}
			</select>
			{#if channelId}
				<label class="choice"><input type="checkbox" name="everyone" checked /> Alle benachrichtigen (@everyone)</label>
			{/if}
		</fieldset>
	{/if}

	<div class="row">
		<button>Umfrage veröffentlichen</button>
		<button class="secondary" name="intent" value="draft">Als Entwurf speichern</button>
		<a class="button secondary" href="/admin/sondages">Abbrechen</a>
	</div>
	<p class="hint muted">
		Entwurf: Die Umfrage ist nur für Offiziere sichtbar, auf ihrer eigentlichen Seite. Lest sie gegen, korrigiert sie und veröffentlicht (und kündigt) sie dann von dort.
	</p>
</form>

<style>
	.lead {
		max-width: 65ch;
	}
	.form {
		display: grid;
		gap: 1rem;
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
		font-weight: 600;
	}
	.choice {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		font-weight: 400;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(10rem, 14rem));
		gap: 0.75rem;
	}
	.hint {
		margin: -0.5rem 0 0;
		font-size: 0.875rem;
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
</style>
