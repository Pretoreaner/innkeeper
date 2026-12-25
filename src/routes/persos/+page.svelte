<script lang="ts">
	import { LOCALE } from '$lib/lang';
	import { armoryHref } from '$lib/armory';
	import CharacterTitle from '$lib/components/CharacterTitle.svelte';
	import GameBadge from '$lib/components/GameBadge.svelte';
	import Glyph from '$lib/components/Glyph.svelte';
	import HomonymWarning from '$lib/components/HomonymWarning.svelte';
	import { enhance } from '$app/forms';
	import InterestBadges from '$lib/components/InterestBadges.svelte';
	import KnownRecipes from '$lib/components/KnownRecipes.svelte';
	import PauseForm from '$lib/components/PauseForm.svelte';
	import { professionNames, specRole } from '$lib/labels';

	const dateFormat = new Intl.DateTimeFormat(LOCALE.bcp47, { dateStyle: 'medium' });

	let { data, form } = $props();
	const cfg = $derived(data.config);
	const main = $derived(data.characters.find((c) => c.isMain));
	const rerolls = $derived(data.characters.filter((c) => !c.isMain));
</script>

<div class="page-head">
	<div>
		<h1>Meine Charaktere</h1>
		<p class="sub">Ein aktueller Eintrag hilft den Offizieren, die Termine zusammenzustellen.</p>
	</div>
	<div class="row">
		<a class="button secondary" href="/persos/synchro#hochladen"><Glyph name="file" size={17} /> Addon-Datei hochladen</a>
		<a class="button secondary" href="/persos/synchro"><Glyph name="refresh" size={17} /> Automatische Synchronisierung</a>
		<a class="button" href="/persos/nouveau"><Glyph name="plus" size={18} /> Charakter hinzufügen</a>
	</div>
</div>

{#if form?.message}<p class="notice bad"><Glyph name="warning" /> {form.message}</p>{/if}

{#snippet card(c: (typeof data.characters)[number])}
	<article class="card" class:main={c.isMain}>
		<CharacterTitle {cfg} character={c} big={c.isMain} armoryHref={armoryHref(cfg, c)}>
			{#if c.isMain}<span class="badge main">Main</span>{:else}<span class="badge plain">Twink</span>{/if}
			<GameBadge character={c} importAt={data.gameImportAt} showPending />
		</CharacterTitle>
		<HomonymWarning homonyms={data.homonyms[c.id]} viewerId={data.user?.id} />
		<dl class="facts">
			{#if c.spec2 || c.role2}
				<div><dt>Zweitspezialisierung</dt><dd>{specRole(cfg, c.class, c.spec2, c.role2)}</dd></div>
			{/if}
			{#if c.professions.length}
				<div><dt>Berufe</dt><dd>{professionNames(cfg, c.professions)}</dd></div>
			{/if}
			{#if c.pve || c.pvp}
				<div>
					<dt>Wünsche</dt>
					<dd>
						<InterestBadges pve={c.pve} pvp={c.pvp} />
						{#if c.interestsUpdatedAt}<span class="muted small">Stand vom {dateFormat.format(c.interestsUpdatedAt)}</span>{/if}
					</dd>
				</div>
			{/if}
			{#if c.knownRecipes?.length}
				<div class="wide"><dt>Im Spiel bekannte Rezepte</dt><dd class="recipes"><KnownRecipes {cfg} known={c.knownRecipes} characterId={c.id} /></dd></div>
			{/if}
			{#if c.recipes}<div><dt>Besondere Rezepte</dt><dd>{c.recipes}</dd></div>{/if}
			{#if c.notes}<div><dt>Notizen</dt><dd class="notes">{c.notes}</dd></div>{/if}
		</dl>
		<div class="actions">
			<a class="button secondary small" href="/persos/{c.id}"><Glyph name="pencil" size={15} /> Bearbeiten</a>
			{#if !c.isMain}
				<form method="POST" action="?/setMain" use:enhance>
					<input type="hidden" name="id" value={c.id} />
					<button class="secondary small">Als Main festlegen</button>
				</form>
			{/if}
			<form
				method="POST"
				action="?/delete"
				use:enhance={({ cancel }) => {
					if (!window.confirm(`${c.name} löschen?`)) cancel();
				}}
			>
				<input type="hidden" name="id" value={c.id} />
				<button class="link danger-link">Löschen</button>
			</form>
		</div>
	</article>
{/snippet}

{#if !main}
	<div class="empty-state">
		<p class="serif">Du hast noch keine Charaktere.</p>
		<p class="muted">Fang mit deinem Main an: Er zählt für die Aufstellung der Termine.</p>
		<a class="button" href="/persos/nouveau"><Glyph name="plus" size={18} /> Meinen Main hinzufügen</a>
	</div>
{:else}
	{@render card(main)}

	<h2 class="section">Twinks von {main.name} <span class="muted num">{rerolls.length}</span></h2>
	{#if rerolls.length}
		<div class="list">
			{#each rerolls as c (c.id)}{@render card(c)}{/each}
		</div>
	{:else}
		<p class="muted">Noch keine Twinks.</p>
	{/if}
{/if}

<details class="card away" open={Boolean(data.pause)}>
	<summary><strong>{data.pause ? 'Du bist pausiert' : 'Eine Weile weg? Pausiere dich'}</strong></summary>
	<p class="muted small">Urlaub, Prüfungen, weniger Zeit … Die Offiziere wissen dann, dass du nicht aufgehört hast. Deine Notiz sehen nur sie und du. Die Pause endet automatisch nach dem Rückkehrdatum.</p>
	<PauseForm pause={data.pause} />
</details>

<style>
	.away {
		margin-top: 2rem;
	}
	article {
		display: grid;
		gap: 1rem;
		align-content: start;
	}
	.card.main {
		box-shadow: var(--shadow), inset 0 0 0 1px color-mix(in oklab, var(--gold) 35%, transparent);
	}
	.facts {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
		gap: 0.75rem 2rem;
		margin: 0;
	}
	.list .facts {
		grid-template-columns: 1fr;
	}
	.facts dt {
		color: var(--muted);
		font-size: 0.8125rem;
		font-weight: 500;
	}
	.facts dd {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.5rem;
		margin: 0.125rem 0 0;
	}
	.notes {
		white-space: pre-line;
	}
	.facts .wide {
		grid-column: 1 / -1;
	}
	.facts dd.recipes {
		display: grid;
		gap: 0.25rem;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1rem;
		padding-top: 1rem;
		border-top: 1px solid var(--border);
	}
	.actions form:last-child {
		margin-left: auto;
	}
	.danger-link {
		color: var(--danger);
		font-size: 0.875rem;
	}
	.section {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
		margin: 3rem 0 1rem;
	}
	.list {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(20rem, 1fr));
		gap: 1rem;
	}
	.empty-state {
		display: grid;
		justify-items: center;
		gap: 0.75rem;
		padding: 4rem 1rem;
		text-align: center;
	}
	.empty-state p {
		margin: 0;
	}
	.empty-state .serif {
		font-size: 1.75rem;
	}
</style>
