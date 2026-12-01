<script lang="ts">
	import { LOCALE } from '$lib/lang';
	import { enhance } from '$app/forms';
	import MoneyInput from '$lib/components/MoneyInput.svelte';
	import { keepValues } from '$lib/forms';
	import { formatMoney } from '$lib/money';
	import { craftsFor, reagentCost, reagentList } from '$lib/recipes';
	import RecipeLink from '$lib/components/RecipeLink.svelte';

	let { data, form } = $props();
	const cfg = $derived(data.config);
	const professionName = (id: string) => cfg.professions.find((p) => p.id === id)?.name ?? id;
	let materials = $state('provided');
	let quantity = $state(1);
	const crafts = $derived(craftsFor(Math.max(1, Number(quantity) || 1), data.recipe?.made));
	const cost = $derived(data.recipe?.reagents ? reagentCost(data.recipe.reagents, crafts, data.prices) : null);
	const when = new Intl.DateTimeFormat(LOCALE.bcp47, { timeStyle: 'short' });
	// Un joueur peut avoir plusieurs persos qui connaissent la recette : un seul choix par joueur.
	const players = $derived([...new Map((data.recipe?.artisans ?? []).map((a) => [a.playerId, a])).values()]);
</script>

<svelte:head><title>Neuer Auftrag · {cfg.guild.name}</title></svelte:head>

<h1>Neuer Auftrag</h1>

{#if !data.recipe}
	<p class="notice warn">
		Niemand in der Gilde kennt dieses Rezept, oder es wurde noch nicht exportiert. Suche, was du brauchst, unter
		<a href="/artisans">Handwerker</a> und klicke dann auf den Namen des Rezepts.
	</p>
{:else}
	{#if form?.error}<p class="notice bad">{form.error}</p>{/if}
	<form method="POST" use:enhance={keepValues} class="card form">
		<input type="hidden" name="recipeId" value={data.recipe.id} />
		<h2>
			<RecipeLink recipe={data.recipe} />
			<span class="muted small">{professionName(data.recipe.profession)}</span>
		</h2>
		<div class="grid">
			<div>
				<label for="quantity">Menge</label>
				<input id="quantity" name="quantity" type="number" min="1" max="200" bind:value={quantity} required />
			</div>
			<div>
				<label for="artisanId">Handwerker</label>
				<select id="artisanId" name="artisanId" value={players.some((a) => a.playerId === data.artisan) ? data.artisan : ''}>
					<option value="">Egal wer ({players.length} {players.length > 1 ? 'Handwerker kennen es' : 'Handwerker kennt es'})</option>
					{#each players as a (a.playerId)}<option value={a.playerId}>{a.name}{a.name === a.player ? '' : ` (${a.player})`}</option>{/each}
				</select>
			</div>
		</div>
		<fieldset>
			<legend>Materialien</legend>
			<label class="choice"><input type="radio" name="materials" value="provided" bind:group={materials} /> Ich stelle die Materialien</label>
			<label class="choice"><input type="radio" name="materials" value="missing" bind:group={materials} /> Ich habe sie nicht: Der Handwerker muss sie besorgen</label>
		</fieldset>
		{#if data.recipe.reagents}
			<div class="reagents">
				<p><strong>Materialien{crafts > 1 ? ` für ${crafts} Herstellungen` : ''}:</strong> {reagentList(data.recipe.reagents, crafts)}</p>
				{#if cost}
					<p class="muted small">
						≈ <strong>{formatMoney(cost.total)}</strong> im Auktionshaus{cost.missing.length ? `, ohne ${cost.missing.join(', ')} (Preis unbekannt)` : ''}{data.at
							? `, Preise vom ${when.format(data.at)}`
							: ''}. Eine Schätzung: Der Handwerker legt seinen Preis fest.
					</p>
				{/if}
			</div>
		{/if}
		{#if materials === 'provided'}
			<MoneyInput name="commission" label="Angebotene Provision (optional)" hint="Eine kleine Aufmerksamkeit für den Handwerker, zusätzlich zu den Materialien." />
		{:else}
			<MoneyInput
				name="budget"
				label="Maximales Budget (optional)"
				hint="Der Handwerker schlägt seinen Preis vor, Materialien inklusive. Passt er in dein Budget, übernimmt er den Auftrag sofort; sonst nimmst du an oder lehnst ab."
			/>
		{/if}
		<div>
			<label for="comment">Kommentar (optional)</label>
			<textarea id="comment" name="comment" maxlength="300" rows="3" placeholder="Bis wann? Ein Hinweis für den Handwerker?"></textarea>
		</div>
		<p class="hint muted">
			{#if data.announced}Der Auftrag wird im Auftragskanal auf Discord angekündigt. {/if}Du kannst höchstens {data.max} offene Aufträge
			haben. Ein Auftrag, den niemand annimmt, wird nach 14 Tagen geschlossen.
		</p>
		<div class="row">
			<button>Auftrag aufgeben</button>
			<a class="button secondary" href="/artisans">Zurück</a>
		</div>
	</form>
{/if}

<style>
	h2 {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.5rem;
		margin: 0;
	}
	h2 :global(a.name) {
		color: var(--text);
	}
	.reagents p {
		margin: 0;
	}
	.reagents {
		display: grid;
		gap: 0.25rem;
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
	.small {
		font-size: 0.875rem;
		font-weight: 400;
	}
</style>
