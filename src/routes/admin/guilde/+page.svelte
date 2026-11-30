<script lang="ts">
	import { enhance } from '$app/forms';
	import ClassEmblem from '$lib/components/ClassEmblem.svelte';
	import GuildForm from '$lib/components/GuildForm.svelte';

	let { data, form } = $props();
	const cfg = $derived(data.config);
</script>

<h1>Gildenprofil</h1>
{#if form?.saved}<p class="card saved">Profil gespeichert.</p>{/if}

<!-- Clé : remonte le formulaire après enregistrement (nouveau logo, nouvelles valeurs). -->
{#key data.guild}
	<GuildForm
		values={form?.values ?? data.guild ?? undefined}
		errors={form?.errors}
		timezones={data.timezones}
		submitLabel="Speichern"
		action="?/save"
	/>
{/key}

<h2 class="section" id="icones">Klassensymbole</h2>
<p class="muted intro">
	Neben jedem Charakter angezeigt: Meine Charaktere, Roster, Spielereinträge, Bewerbungen. Ohne Symbol behält die Klasse
	ihr farbiges Wappen. Quadratisches oder rundes Bild auf transparentem Hintergrund, PNG empfohlen, mindestens 128 × 128 px, maximal 512 KB.
	Verwende nur Bilder, die du auf der Seite deiner Gilde veröffentlichen darfst.
</p>
<div class="icons">
	{#each cfg.classes as c (c.id)}
		<form method="POST" action="?/classIcon" enctype="multipart/form-data" use:enhance class="icon-card">
			<input type="hidden" name="classId" value={c.id} />
			{#if cfg.classIcons[c.id]}
				<ClassEmblem {cfg} classId={c.id} size={64} />
			{:else}
				<span class="placeholder muted small">Kein Symbol</span>
			{/if}
			<strong class="class-ink" style:--c={c.color}>{c.name}</strong>
			{#if form?.iconClass === c.id && form?.iconError}<p class="error small">{form.iconError}</p>{/if}
			<input type="file" name="icon" accept="image/png,image/jpeg,image/webp" aria-label="Symbol für {c.name}" onchange={(e) => e.currentTarget.form?.requestSubmit()} />
			{#if cfg.classIcons[c.id]}<button class="secondary small" name="remove" value="1" formnovalidate>Entfernen</button>{/if}
		</form>
	{/each}
</div>

<h2 class="section" id="wowhead">Wowhead-Tooltips</h2>
<p class="muted intro">
	Die Rezepte (Meine Charaktere, Spielereinträge, Handwerker) verlinken auf ihre Wowhead-Seite. Mit Tooltips zeigt das Überfahren
	eines Rezepts seine Spielinfo an, ohne die Seite zu verlassen. Das Skript kommt von Wowhead: Jeder Besucher sendet ihm
	dann seine IP-Adresse und die aufgerufene Seite. Die Datenschutzseite erwähnt das, wenn die Tooltips aktiviert sind.
</p>
<form method="POST" action="?/wowhead" use:enhance class="wowhead">
	<label class="check"><input type="checkbox" name="tooltips" checked={data.wowheadTooltips} /> Wowhead-Tooltips beim Überfahren von Rezepten anzeigen</label>
	<button class="secondary small">Speichern</button>
	{#if form?.wowheadSaved}<span class="muted small">Gespeichert.</span>{/if}
</form>

<style>
	.wowhead {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 1rem;
		margin-top: 1rem;
	}
	.check {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.saved {
		border-color: var(--gold);
		margin-bottom: 1rem;
	}
	.section {
		margin-top: 2.5rem;
	}
	.intro {
		max-width: 65ch;
	}
	.icons {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr));
		gap: 0.75rem;
		margin-top: 1rem;
	}
	.icon-card {
		display: grid;
		justify-items: center;
		align-content: start;
		gap: 0.5rem;
		padding: 1rem 0.75rem;
		border-radius: var(--radius);
		background: var(--surface);
		text-align: center;
	}
	.placeholder {
		display: grid;
		place-items: center;
		width: 64px;
		height: 64px;
		border-radius: 50%;
		background: var(--surface-2);
		text-align: center;
		line-height: 1.2;
	}
	.icon-card input[type='file'] {
		max-width: 100%;
		font-size: 0.8rem;
	}
	.small {
		font-size: 0.8rem;
	}
</style>
