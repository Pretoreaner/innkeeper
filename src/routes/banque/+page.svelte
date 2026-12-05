<script lang="ts">
	import { onMount } from 'svelte';
	import Glyph from '$lib/components/Glyph.svelte';
	import { LOCALE } from '$lib/lang';
	import { formatMoney } from '$lib/money';
	import { itemUrl } from '$lib/wowhead';

	let { data } = $props();
	const bank = $derived(data.bank);

	// Familles d'objets du jeu (Enum.ItemClass), regroupées pour un membre qui cherche quelque chose.
	const GROUPS: { id: string; label: string; classes: number[] }[] = [
		{ id: 'consommables', label: 'Verbrauchbares', classes: [0] },
		{ id: 'composants', label: 'Handwerkswaren', classes: [3, 5, 7] },
		{ id: 'recettes', label: 'Rezepte', classes: [9] },
		{ id: 'equipement', label: 'Waffen und Rüstung', classes: [2, 4] },
		{ id: 'sacs', label: 'Taschen', classes: [1] },
		{ id: 'divers', label: 'Verschiedenes', classes: [] }
	];
	const groupOf = (c: number | null | undefined) => GROUPS.find((g) => c != null && g.classes.includes(c))?.id ?? 'divers';

	// Recherche sans accents ni majuscules : « etoffe » trouve « Étoffe de soie ».
	const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/œ/g, 'oe').replace(/ß/g, 'ss').toLocaleLowerCase(LOCALE.bcp47);
	let query = $state('');
	const items = $derived(
		(bank?.tabs ?? []).flatMap((t) => t.items.map((i) => ({ ...i, tab: t.name, name: i.name || `Gegenstand Nr. ${i.id}`, group: groupOf(i.class) })))
	);
	const shown = $derived(items.filter((i) => fold(i.name).includes(fold(query.trim()))));
	const groups = $derived(
		GROUPS.map((g) => ({ ...g, items: shown.filter((i) => i.group === g.id).sort((a, b) => a.name.localeCompare(b.name, LOCALE.bcp47)) })).filter((g) => g.items.length)
	);
	// Liste (icône et nom) ou icônes seules, comme dans la banque du jeu ; choix gardé par le navigateur.
	const VIEW_KEY = 'banque-affichage';
	let grid = $state(false);
	onMount(() => {
		try {
			grid = localStorage.getItem(VIEW_KEY) === 'icones';
		} catch {
			/* stockage bloqué : liste */
		}
	});
	function show(icons: boolean) {
		grid = icons;
		try {
			localStorage.setItem(VIEW_KEY, icons ? 'icones' : 'liste');
		} catch {
			/* stockage bloqué : le choix vaut pour cette visite */
		}
	}
	const asGrid = $derived(data.icons && grid);
	const manyTabs = $derived((bank?.tabs.length ?? 0) > 1);
	const date = new Intl.DateTimeFormat(LOCALE.bcp47, { dateStyle: 'long', timeStyle: 'short' });
</script>

<svelte:head><title>Gildenbank · {data.config.guild.name}</title></svelte:head>

<div class="page-head">
	<div>
		<h1>Gildenbank</h1>
		<p class="sub">
			{#if bank}Stand {date.format(bank.at)}{bank.by ? `, erfasst von ${bank.by}` : ''}. Du brauchst etwas davon? Frag einen Offizier.
			{:else}Was die Gilde gemeinsam besitzt.{/if}
		</p>
	</div>
</div>

{#if !bank}
	<p class="empty">
		Noch nicht erfasst. Ein Offizier öffnet im Spiel die Gildenbank mit dem Addon Innkeeper Sync und tippt dann /reload: Die App
		InnkeeperSync sendet den Inhalt an die Seite.
	</p>
{:else}
	<dl class="facts">
		<div><dt>Gold</dt><dd class="num">{formatMoney(bank.money) || '0 Gold'}</dd></div>
		{#if bank.nextTabCost}<div><dt>Nächstes Fach</dt><dd class="num">{formatMoney(bank.nextTabCost)}</dd></div>{/if}
		<div><dt>Verschiedene Gegenstände</dt><dd class="num">{items.length}</dd></div>
	</dl>

	{#if items.length === 0}
		<p class="empty">Die Gildenbank ist leer.</p>
	{:else}
		<div class="tools">
			<div class="search">
				<Glyph name="search" size={18} />
				<input id="objet" type="search" bind:value={query} placeholder="Gegenstand suchen: Trank, Stoff, Muster …" aria-label="Gegenstand suchen" />
			</div>
			{#if data.icons}
				<div class="seg" role="group" aria-label="Ansicht">
					<button type="button" aria-pressed={!grid} onclick={() => show(false)}>Liste</button>
					<button type="button" aria-pressed={grid} onclick={() => show(true)}>Symbole</button>
				</div>
			{/if}
		</div>
		{#each groups as g (g.id)}
			<section class="group">
				<h2>{g.label} <span class="muted">({g.items.length})</span></h2>
				<ul class:grid={asGrid}>
					{#each g.items as i (`${i.tab}:${i.id}:${i.name}`)}
						<li>
							<!-- Bulle du navigateur seulement si celle de Wowhead ne s'affiche pas déjà. -->
							<a
								class="item q{i.quality ?? 1}"
								href={itemUrl(i.id)}
								target="_blank"
								rel="noopener"
								title={asGrid && !data.config.wowheadTooltips ? i.name : undefined}
								data-wh-icon-added={data.icons ? 'true' : undefined}
							>
								{#if data.icons}
									<!-- En image de fond : si l'icône est indisponible, le paquet dessous reste visible. -->
									<span class="icon"><Glyph name="package" size={18} /><span class="art" style:background-image="url(/images/objets/{i.id})"></span></span>
								{/if}
								<span class="name">{i.name}</span>
							</a>
							{#if manyTabs}<span class="muted small tab">{i.tab}</span>{/if}
							<span class="num count" class:single={i.count === 1}><span class="times">× </span>{i.count}</span>
						</li>
					{/each}
				</ul>
			</section>
		{:else}
			<p class="empty">Kein Gegenstand enthält „{query.trim()}“.</p>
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
	.tools {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 1rem;
	}
	.search {
		flex: 1 1 18rem;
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
		align-items: center;
		gap: 0.75rem;
		padding: 0.5rem 0;
		border-bottom: 1px solid var(--border);
	}
	.item {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-width: 0;
		color: var(--text);
		text-decoration: none;
	}
	.item:hover .name {
		text-decoration: underline;
	}
	/* Cadre de la couleur de qualité, comme en jeu. */
	.icon {
		position: relative;
		flex: none;
		display: grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		overflow: hidden;
		border: 1px solid color-mix(in srgb, currentColor 65%, transparent);
		border-radius: 6px;
		background: var(--surface);
	}
	.art {
		position: absolute;
		inset: 0;
		background-size: cover;
	}
	.group ul.grid {
		grid-template-columns: repeat(auto-fill, 3.5rem);
		gap: 0.5rem;
	}
	.grid li {
		position: relative;
		padding: 0;
		border: 0;
	}
	.grid .icon {
		width: 3.5rem;
		height: 3.5rem;
	}
	.grid .item:hover .icon {
		filter: brightness(1.2);
	}
	.grid .name,
	.grid .tab {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	.grid .count {
		position: absolute;
		right: 0.25rem;
		bottom: 0.125rem;
		color: #fff;
		font-size: 0.9375rem;
		line-height: 1.2;
		text-shadow: 0 0 2px #000, 0 0 2px #000, 0 1px 3px #000;
		pointer-events: none;
	}
	.grid .times,
	.grid .single {
		display: none;
	}
	.count {
		flex: none;
		margin-left: auto;
		font-weight: 600;
	}
	/* Couleurs de qualité du jeu, éclaircies pour rester lisibles sur fond sombre. */
	.item.q0 {
		color: var(--muted);
	}
	.item.q2 {
		color: #3fdc3a;
	}
	.item.q3 {
		color: #5aa9ff;
	}
	.item.q4 {
		color: #c583f5;
	}
	.item.q5 {
		color: #ff9b3d;
	}
</style>
