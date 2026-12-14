<script lang="ts">
	import { enhance } from '$app/forms';
	import PollEditor from '$lib/components/PollEditor.svelte';
	import { keepValues } from '$lib/forms';

	let { data, form } = $props();
	const cfg = $derived(data.config);
	let channelId = $state('');
</script>

<svelte:head><title>Nouveau sondage · {cfg.guild.name}</title></svelte:head>

<h1>Nouveau sondage</h1>
<p class="muted lead">
	Chaque membre répond une fois avec son compte, et peut changer sa réponse tant que le sondage est ouvert. Tu verras qui a répondu quoi, et qui n'a pas
	encore répondu.
</p>

{#if form?.error}<p class="notice bad">{form.error}</p>{/if}
<form method="POST" use:enhance={keepValues} class="card form">
	<div>
		<label for="title">Titre</label>
		<input id="title" name="title" maxlength="120" required placeholder="Ex. : Organisation des raids" />
	</div>
	<div>
		<label for="description">Présentation (facultatif)</label>
		<textarea id="description" name="description" rows="3" maxlength="2000" placeholder="Pourquoi ce sondage, ce qu'on en fera…"></textarea>
	</div>

	<PollEditor />

	<label class="choice"><input type="checkbox" name="allowComment" checked /> Ajouter un champ libre « Autre chose à dire ? »</label>

	<fieldset>
		<legend>Résultats</legend>
		<label class="choice"><input type="radio" name="results" value="voters" checked /> Visibles par chaque membre après sa réponse, et par tous à la clôture</label>
		<label class="choice"><input type="radio" name="results" value="officers" /> Visibles seulement par les officiers</label>
	</fieldset>

	<div class="grid">
		<div>
			<label for="closeDate">Clôture (facultatif)</label>
			<input id="closeDate" name="closeDate" type="date" />
		</div>
		<div>
			<label for="closeTime">Heure</label>
			<input id="closeTime" name="closeTime" type="time" value="23:59" />
		</div>
	</div>
	<p class="hint muted">Heure de la guilde ({data.timezone}). Sans date, le sondage reste ouvert jusqu'à ce qu'un officier le clôture.</p>

	{#if data.bot}
		<fieldset>
			<legend>Annonce sur Discord</legend>
			{#if data.channelsError}<p class="notice warn">Salons introuvables : {data.channelsError}</p>{/if}
			<label for="channelId" class="sr">Salon</label>
			<select id="channelId" name="channelId" bind:value={channelId}>
				<option value="">Ne pas annoncer</option>
				{#each data.channels as c (c.id)}<option value={c.id}>#{c.name}</option>{/each}
			</select>
			{#if channelId}
				<label class="choice"><input type="checkbox" name="everyone" checked /> Prévenir tout le monde (@everyone)</label>
			{/if}
		</fieldset>
	{/if}

	<div class="row">
		<button>Publier le sondage</button>
		<button class="secondary" name="intent" value="draft">Enregistrer en brouillon</button>
		<a class="button secondary" href="/admin/sondages">Annuler</a>
	</div>
	<p class="hint muted">
		Brouillon : le sondage n'est visible que des officiers, sur sa vraie page. Relisez-le, corrigez-le, puis publiez-le (et annoncez-le) depuis cette page.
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
