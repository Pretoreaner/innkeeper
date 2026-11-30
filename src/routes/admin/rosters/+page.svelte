<script lang="ts">
	import { enhance } from '$app/forms';
	import { keepValues } from '$lib/forms';

	let { data, form } = $props();

	const VISIBILITY = { members: 'Für Mitglieder sichtbar', officers: 'Nur für Offiziere' } as const;
</script>

<h1>Roster</h1>
<p class="muted intro">
	Ein Roster ist ein von den Offizieren zusammengestelltes Team: Haupt-Raidroster, Twinks, PvP-Team… Charaktere
	werden über die Seite <a href="/roster">Roster</a> hinzugefügt, im Tab des jeweiligen Rosters. Ein Charakter kann zu
	mehreren Rostern gehören, und „Die ganze Gilde“ ist immer verfügbar.
</p>

{#if form?.error}<p class="notice bad">{form.error}</p>{/if}
{#if form?.created}<p class="notice ok">Roster erstellt.</p>{/if}
{#if form?.saved}<p class="notice ok">Roster gespeichert.</p>{/if}
{#if form?.deleted}<p class="notice ok">Roster gelöscht.</p>{/if}

<div class="list">
	{#each data.rosters as r (r.id)}
		<form method="POST" action="?/update" use:enhance={keepValues} class="card roster">
			<input type="hidden" name="id" value={r.id} />
			<div class="fields">
				<div>
					<label for="name-{r.id}">Name</label>
					<input id="name-{r.id}" name="name" required minlength="2" maxlength="60" value={r.name} />
				</div>
				<div>
					<label for="visibility-{r.id}">Sichtbarkeit</label>
					<select id="visibility-{r.id}" name="visibility" value={r.visibility}>
						{#each Object.entries(VISIBILITY) as [value, label] (value)}<option {value}>{label}</option>{/each}
					</select>
				</div>
				<div class="wide">
					<label for="description-{r.id}">Description</label>
					<input id="description-{r.id}" name="description" maxlength="300" value={r.description ?? ''} />
				</div>
			</div>
			<div class="row actions">
				<a href="/roster?equipe={r.id}">{r.size} {r.size > 1 ? 'Charaktere' : 'Charakter'} · ansehen</a>
				<span class="spacer"></span>
				<button class="secondary">Speichern</button>
				<button
					class="danger"
					formaction="?/delete"
					onclick={(e) => {
						if (!window.confirm(`Roster „${r.name}“ löschen? Die Charaktere bleiben in der Gilde.`)) e.preventDefault();
					}}>Löschen</button
				>
			</div>
		</form>
	{:else}
		<p class="muted">Noch keine Roster.</p>
	{/each}
</div>

<form method="POST" action="?/create" use:enhance class="card roster new">
	<h2>Neuer Roster</h2>
	<div class="fields">
		<div>
			<label for="new-name">Name</label>
			<input id="new-name" name="name" required minlength="2" maxlength="60" placeholder="Haupt-Raidroster" />
		</div>
		<div>
			<label for="new-visibility">Sichtbarkeit</label>
			<select id="new-visibility" name="visibility">
				{#each Object.entries(VISIBILITY) as [value, label] (value)}<option {value}>{label}</option>{/each}
			</select>
		</div>
		<div class="wide">
			<label for="new-description">Description</label>
			<input id="new-description" name="description" maxlength="300" placeholder="Team für Mittwoch und Sonntag" />
		</div>
	</div>
	<div class="row"><button>Roster erstellen</button></div>
</form>

<style>
	.intro {
		max-width: 65ch;
	}
	.list {
		display: grid;
		gap: 0.75rem;
		margin-bottom: 1.5rem;
	}
	.roster {
		display: grid;
		gap: 0.75rem;
	}
	.new h2 {
		margin: 0;
		font-size: 1.1rem;
	}
	.fields {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
		gap: 0.75rem 1rem;
	}
	.wide {
		grid-column: 1 / -1;
	}
	.actions {
		align-items: center;
	}
	.spacer {
		flex: 1;
	}
	.ok {
		border-color: var(--gold);
		margin-bottom: 1rem;
	}
</style>
