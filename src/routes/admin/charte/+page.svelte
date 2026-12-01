<script lang="ts">
	import { LOCALE } from '$lib/lang';
	import { enhance } from '$app/forms';
	import RichText from '$lib/components/RichText.svelte';

	let { data, form } = $props();
	// svelte-ignore state_referenced_locally
	let text = $state(form?.text ?? data.charter?.text ?? '');
	let saving = $state(false);
	const dateFormat = new Intl.DateTimeFormat(LOCALE.bcp47, { dateStyle: 'long', timeStyle: 'short' });
</script>

<h1>Gildenregeln und Satzung</h1>
<p class="muted intro">
	Veröffentlicht auf der Seite <a href="/charte">Gildenregeln</a>, für alle sichtbar, auch ohne Anmeldung. Wenn es sie gibt, müssen
	Bewerber sie lesen und akzeptieren, um sich zu bewerben.
	{#if data.charter?.updatedAt}
		Zuletzt geändert am {dateFormat.format(data.charter.updatedAt)}{#if data.charter.updatedBy}{' '}von {data.charter.updatedBy}{/if}.
	{/if}
</p>

{#if form?.saved}<p class="card saved">Gildenregeln gespeichert.</p>{/if}

<form
	method="POST"
	class="editor"
	use:enhance={() => {
		saving = true;
		return async ({ update }) => {
			await update({ reset: false });
			saving = false;
		};
	}}
>
	<div class="card write">
		<label for="text">Text</label>
		<textarea id="text" name="text" rows="24" maxlength="20000" bind:value={text}></textarea>
		{#if form?.error}<p class="error">{form.error}</p>{/if}
		<p class="muted help">
			<code># Überschrift</code>, <code>## Unterüberschrift</code>, <code>- Listeneintrag</code>, <code>**fett**</code>,
			<code>*kursiv*</code>. Eine Leerzeile trennt Absätze. Leer lassen entfernt die Gildenregeln.
		</p>
		<div class="row">
			<button disabled={saving}>{saving ? 'Wird gespeichert…' : 'Speichern'}</button>
			<span class="muted small">{text.length} / 20 000</span>
		</div>
	</div>
	<section class="card preview" aria-label="Vorschau">
		<p class="label muted">Vorschau</p>
		{#if text.trim()}
			<RichText {text} document />
		{:else}
			<p class="muted">Nichts anzuzeigen: Die Seite „Gildenregeln“ zeigt an, dass die Gilde noch keine veröffentlicht hat.</p>
		{/if}
	</section>
</form>

<style>
	h1 {
		margin: 0 0 0.25rem;
	}
	.intro {
		margin: 0 0 1.25rem;
		max-width: 60rem;
	}
	.saved {
		margin: 0 0 1rem;
		border-color: color-mix(in srgb, var(--good) 50%, var(--border));
	}
	.editor {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr));
		gap: 1.5rem;
		align-items: start;
	}
	.write {
		display: grid;
		gap: 0.6rem;
	}
	textarea {
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		font-size: 0.88rem;
		line-height: 1.5;
		resize: vertical;
	}
	.help {
		margin: 0;
		font-size: 0.85rem;
		line-height: 1.7;
	}
	code {
		background: var(--surface-2);
		padding: 0.05rem 0.35rem;
		border-radius: 4px;
		color: var(--text);
	}
	.small {
		font-size: 0.85rem;
	}
	.preview {
		max-height: 70vh;
		overflow-y: auto;
	}
	.label {
		margin: 0 0 0.75rem;
		font-size: 0.8rem;
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}
</style>
