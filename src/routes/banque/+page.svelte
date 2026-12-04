<script lang="ts">
	import Glyph from '$lib/components/Glyph.svelte';
	import { formatMoney } from '$lib/money';
	import { itemUrl } from '$lib/wowhead';

	let { data } = $props();
	const bank = $derived(data.bank);

	// Familles d'objets du jeu (Enum.ItemClass), regroupées pour un membre qui cherche quelque chose.
	const GROUPS: { id: string; label: string; classes: number[] }[] = [
		{ id: 'consommables', label: 'Consommables', classes: [0] },
		{ id: 'composants', label: 'Composants', classes: [3, 5, 7] },
		{ id: 'recettes', label: 'Recettes', classes: [9] },
		{ id: 'equipement', label: 'Armes et armures', classes: [2, 4] },
		{ id: 'sacs', label: 'Sacs', classes: [1] },
		{ id: 'divers', label: 'Divers', classes: [] }
	];
	const groupOf = (c: number | null | undefined) => GROUPS.find((g) => c != null && g.classes.includes(c))?.id ?? 'divers';

	// Recherche sans accents ni majuscules : « etoffe » trouve « Étoffe de soie ».
	const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/œ/g, 'oe').toLocaleLowerCase('fr');
	let query = $state('');
	const items = $derived(
		(bank?.tabs ?? []).flatMap((t) => t.items.map((i) => ({ ...i, tab: t.name, name: i.name || `Objet n° ${i.id}`, group: groupOf(i.class) })))
	);
	const shown = $derived(items.filter((i) => fold(i.name).includes(fold(query.trim()))));
	const groups = $derived(
		GROUPS.map((g) => ({ ...g, items: shown.filter((i) => i.group === g.id).sort((a, b) => a.name.localeCompare(b.name, 'fr')) })).filter((g) => g.items.length)
	);
	const manyTabs = $derived((bank?.tabs.length ?? 0) > 1);
	const date = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' });
</script>

<svelte:head><title>Banque de guilde · {data.config.guild.name}</title></svelte:head>

<div class="page-head">
	<div>
		<h1>Banque de guilde</h1>
		<p class="sub">
			{#if bank}Contenu au {date.format(bank.at)}{bank.by ? `, relevé par ${bank.by}` : ''}. Un objet t'intéresse ? Demande à un officier.
			{:else}Ce que la guilde met en commun.{/if}
		</p>
	</div>
</div>

{#if !bank}
	<p class="empty">
		Pas encore de relevé. Un officier ouvre la banque de guilde en jeu avec l'addon Innkeeper Sync, puis tape /reload : l'application
		InnkeeperSync envoie le contenu au site.
	</p>
{:else}
	<dl class="facts">
		<div><dt>En caisse</dt><dd class="num">{formatMoney(bank.money) || '0 po'}</dd></div>
		{#if bank.nextTabCost}<div><dt>Prochain onglet</dt><dd class="num">{formatMoney(bank.nextTabCost)}</dd></div>{/if}
		<div><dt>Objets différents</dt><dd class="num">{items.length}</dd></div>
	</dl>

	{#if items.length === 0}
		<p class="empty">La banque est vide.</p>
	{:else}
		<div class="search">
			<Glyph name="search" size={18} />
			<input id="objet" type="search" bind:value={query} placeholder="Chercher un objet : potion, étoffe, patron…" aria-label="Chercher un objet" />
		</div>
		{#each groups as g (g.id)}
			<section class="group">
				<h2>{g.label} <span class="muted">({g.items.length})</span></h2>
				<ul>
					{#each g.items as i (`${i.tab}:${i.id}:${i.name}`)}
						<li>
							<span class="item">
								<a class="q{i.quality ?? 1}" href={itemUrl(i.id)} target="_blank" rel="noopener">{i.name}</a>
								{#if manyTabs}<span class="muted small">{i.tab}</span>{/if}
							</span>
							<span class="num count">× {i.count}</span>
						</li>
					{/each}
				</ul>
			</section>
		{:else}
			<p class="empty">Aucun objet ne contient « {query.trim()} ».</p>
		{/each}
	{/if}
{/if}

<style>
	.facts {
		display: flex;
		flex-wrap: wrap;
		gap: 1rem 2.5rem;
		margin: 0 0 1.5rem;
	}
	.facts dt {
		color: var(--muted);
		font-size: 0.875rem;
	}
	.facts dd {
		margin: 0;
		font-size: 1.25rem;
		font-weight: 600;
	}
	.search {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		max-width: 32rem;
		padding: 0 0.875rem;
		border: 1px solid var(--border);
		border-radius: 999px;
		background: var(--surface);
		color: var(--muted);
	}
	.search input {
		flex: 1;
		min-width: 0;
		border: 0;
		background: transparent;
	}
	.search input:focus {
		outline: none;
	}
	.search:focus-within {
		border-color: var(--accent);
	}
	.group {
		margin-top: 2.5rem;
	}
	.group h2 {
		margin: 0 0 0.5rem;
	}
	.group ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
		column-gap: 2.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.group li {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.5rem 0;
		border-bottom: 1px solid var(--border);
	}
	.item {
		display: flex;
		flex-wrap: wrap;
		gap: 0 0.625rem;
		min-width: 0;
	}
	.item a {
		color: var(--text);
		text-decoration: none;
	}
	.item a:hover {
		text-decoration: underline;
	}
	.count {
		flex: none;
		font-weight: 600;
	}
	/* Couleurs de qualité du jeu, éclaircies pour rester lisibles sur fond sombre. */
	.item a.q0 {
		color: var(--muted);
	}
	.item a.q2 {
		color: #3fdc3a;
	}
	.item a.q3 {
		color: #5aa9ff;
	}
	.item a.q4 {
		color: #c583f5;
	}
	.item a.q5 {
		color: #ff9b3d;
	}
</style>
