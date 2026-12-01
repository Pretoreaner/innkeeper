<script lang="ts">
	import { LOCALE } from '$lib/lang';
	import CharacterForm from '$lib/components/CharacterForm.svelte';
	import RichText from '$lib/components/RichText.svelte';

	let { data, form } = $props();
	const dateFormat = new Intl.DateTimeFormat(LOCALE.bcp47, { dateStyle: 'long' });
</script>

<div class="page-head">
	<div>
		<p class="eyebrow">Bewerbung</p>
		<h1>{data.config.guild.name} beitreten</h1>
	</div>
</div>

{#if data.state === 'member'}
	<p class="card">Du gehörst bereits zur Gilde. <a href="/persos">Verwalte deine Charaktere</a>.</p>
{:else if data.state === 'anonymous'}
	<section class="card intro">
		{#if !data.open}
			<p>Die Rekrutierung ist derzeit geschlossen. Schau später wieder vorbei!</p>
		{:else}
			<p>
				Um dich zu bewerben, melde dich mit deinem Discord-Konto an: Du musst noch nicht auf unserem Server sein. Du
				stellst den Charakter vor, den du spielen willst, und beantwortest ein paar Fragen. Die Offiziere prüfen
				jede Bewerbung, und du kannst deine hier verfolgen.
			</p>
			{#if data.config.hasCharter}
				<p>Bevor du dich bewirbst, nimm dir Zeit für <a href="/charte">die Gildenregeln</a>: Du musst sie akzeptieren.</p>
			{/if}
			{#if data.discordReady}
				<form method="POST" action="/connexion">
					<input type="hidden" name="providerId" value="discord" />
					<input type="hidden" name="redirectTo" value="/postuler" />
					<button>Mit Discord anmelden und bewerben</button>
				</form>
			{:else}
				<p class="error">Die Discord-Anmeldung ist noch nicht eingerichtet.</p>
			{/if}
		{/if}
	</section>
{:else if data.state === 'closed'}
	<p class="card">Die Rekrutierung ist derzeit geschlossen. Schau später wieder vorbei!</p>
{:else if data.state === 'cooldown'}
	<p class="card">
		Deine letzte Bewerbung wurde nicht angenommen. Du kannst ab folgendem Datum eine neue einreichen:
		<strong>{dateFormat.format(data.until)}</strong>.
	</p>
{:else}
	<p class="muted lead">
		Stelle den Charakter vor, den du bei uns spielen willst, und beantworte dann die Fragen. Du kannst deine Bewerbung
		direkt danach verfolgen.
	</p>
	<CharacterForm
		config={data.config}
		values={form?.values ?? undefined}
		errors={form?.errors}
		submitLabel="Bewerbung abschicken"
		cancelHref={null}
	>
		{#snippet extra()}
			<fieldset class="questions">
				<legend>Ein paar Fragen</legend>
				{#each data.questions as question, i (i)}
					<div>
						<label for="answer-{i}">{question} *</label>
						<textarea id="answer-{i}" name="answer-{i}" rows="3" maxlength="2000" required>{form?.answers?.[i] ?? ''}</textarea>
						{#if form?.errors?.[`answer-${i}`]}<p class="error">{form.errors[`answer-${i}`]}</p>{/if}
					</div>
				{/each}
			</fieldset>
			{#if data.charter}
				<fieldset class="questions charter">
					<legend>Gildenregeln und Satzung</legend>
					<p class="muted">Lies die Gildenregeln: Mit dem Beitritt verpflichtest du dich, sie einzuhalten.</p>
					<!-- Zone qui défile : focusable pour la lire au clavier. -->
					<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
					<div class="charter-text" tabindex="0" role="region" aria-label="Gildenregeln und Satzung">
						<RichText text={data.charter.text} document />
					</div>
					<label class="accept">
						<input type="checkbox" name="charter" required checked={form?.charter ?? false} />
						Ich habe die Gildenregeln gelesen und verpflichte mich, sie einzuhalten *
					</label>
					{#if form?.errors?.charter}<p class="error">{form.errors.charter}</p>{/if}
				</fieldset>
			{/if}
		{/snippet}
	</CharacterForm>
{/if}

<style>
	.intro {
		display: grid;
		gap: 1rem;
		max-width: 46rem;
	}
	.intro p {
		margin: 0;
	}
	.lead {
		max-width: 65ch;
	}
	.charter-text {
		max-height: 22rem;
		overflow-y: auto;
		padding: 1rem 1.25rem;
		border-radius: 12px;
		background: var(--bg);
	}
	.charter-text:focus-visible {
		outline: 2px solid var(--accent);
	}
	.accept {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		color: var(--text);
		font-size: 0.95rem;
	}
	.accept input {
		width: auto;
	}
	.questions {
		display: grid;
		gap: 0.9rem;
	}
	.questions legend {
		margin-bottom: 0.5rem;
	}
</style>
