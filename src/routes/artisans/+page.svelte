<script lang="ts">
	import { armoryHref, armoryUrl } from '$lib/armory';
	import ArmoryLink from '$lib/components/ArmoryLink.svelte';
	import ClassEmblem from '$lib/components/ClassEmblem.svelte';
	import Glyph from '$lib/components/Glyph.svelte';
	import { formatWait } from '$lib/game/cooldowns';
	import { LOCALE } from '$lib/lang';
	import { classColor } from '$lib/labels';
	import { formatMoney } from '$lib/money';
	import { reagentCost, reagentList, recipesAnchor } from '$lib/recipes';
	import type { Role } from '$lib/roles';
	import RecipeLink from '$lib/components/RecipeLink.svelte';

	let { data } = $props();
	const cfg = $derived(data.config);
	const professionName = (id: string) => cfg.professions.find((p) => p.id === id)?.name ?? id;

	// Recherche sans accents ni majuscules : « oeufs » trouve « Œufs aux herbes ».
	const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/œ/g, 'oe').toLocaleLowerCase('de');
	let query = $state('');
	const results = $derived.by(() => {
		const q = fold(query.trim());
		if (q.length < 2) return null;
		type Found = { id: number; name: string; profession: string; reagents: { id: number; name?: string | null; count: number }[] | null; artisans: (typeof data.professions)[number]['artisans'] };
		const found = new Map<number, Found>();
		for (const p of data.professions)
			for (const a of p.artisans)
				for (const r of a.recipes) {
					if (!fold(r.name).includes(q)) continue;
					const entry = found.get(r.id) ?? { id: r.id, name: r.name, profession: p.id, reagents: null, artisans: [] };
					entry.reagents ??= r.reagents?.length ? r.reagents : null;
					entry.artisans.push(a);
					found.set(r.id, entry);
				}
		return [...found.values()].sort((a, b) => a.name.localeCompare(b.name, 'de'));
	});
	const day = new Intl.DateTimeFormat(LOCALE.bcp47, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
	const withRecipes = $derived(data.professions.some((p) => p.artisans.some((a) => a.recipes.length)));
</script>

<svelte:head><title>Handwerker · {cfg.guild.name}</title></svelte:head>

<div class="page-head">
	<div>
		<h1>Handwerker</h1>
		<p class="sub">Wer in der Gilde was herstellen kann.</p>
	</div>
</div>

{#snippet who(a: (typeof data.professions)[number]['artisans'][number], profession: string, showRecipes: boolean)}
	{@const href = `/joueurs/${a.playerId}${a.recipes.length ? `#${recipesAnchor(a.characterId, profession)}` : ''}`}
	<li class="artisan">
		{#if a.class}<ClassEmblem {cfg} classId={a.class} role={(a.role || null) as Role | null} size={30} />{:else}<span></span>{/if}
		{#if a.armoryOnly}
			<span class="ident">
				<span class="name class-ink" style:--c={a.class ? classColor(cfg, a.class) : null}>{a.name}</span
				>{#if cfg.armoryRegion}<ArmoryLink href={armoryUrl(cfg.armoryRegion, a.name, null)} name={a.name} />{/if}
				<span class="muted small"
					><span class="ars" title="In der Gilde im Spiel, aber noch ohne Eintrag auf der Seite: Beruf und Stufe aus dem Arsenal, ohne Rezepte.">✖ im Arsenal</span
					>{a.player ? ` · ${a.player}` : ''}</span
				>
			</span>
		{:else}
		<span class="ident">
			<a class="name class-ink" style:--c={classColor(cfg, a.class)} {href}>{a.name}</a><ArmoryLink href={armoryHref(cfg, a)} name={a.name} />
			<span class="muted small"
				>{a.player}{a.isMain ? '' : ' · Twink'}{#if data.crafts[a.playerId]}{@const c = data.crafts[a.playerId]}<span title="An andere Mitglieder gelieferte Handwerksaufträge"
						>{` · ${c.delivered} ${c.delivered > 1 ? 'Aufträge' : 'Auftrag'} geliefert${c.up ? ` · ${c.up} 👍` : ''}${c.down ? ` · ${c.down} 👎` : ''}`}</span
					>{/if}</span
			>
		</span>
		{/if}
		<span class="skill num" title="Berufsstufe">{a.skill ?? '—'}</span>
		{#if showRecipes && a.recipes.length}
			<a class="recipes" {href}>{a.recipes.length} {a.recipes.length > 1 ? 'Rezepte' : 'Rezept'} →</a>
		{/if}
	</li>
{/snippet}

{#if data.professions.length === 0}
	<p class="empty">Noch keine Berufe angegeben: Jeder trägt seine unter „Meine Charaktere“ ein.</p>
{:else}
	<div class="search">
		<Glyph name="search" size={18} />
		<input id="recette" type="search" bind:value={query} placeholder="Rezept suchen: Verband, Trank, Braten…" aria-label="Rezept suchen" />
	</div>
	{#if !withRecipes}
		<p class="muted small hint">
			Noch keine Rezepte exportiert. Jeder Handwerker exportiert seine mit dem Addon Innkeeper Sync, indem er im Spiel seine
			Berufsfenster öffnet, und lädt sie mit der App oder <a href="/persos/synchro#hochladen">von Hand</a> hoch.
		</p>
	{/if}

	{#if results}
		<section class="group">
			<h2>{results.length} {results.length > 1 ? 'Rezepte' : 'Rezept'} für „{query.trim()}“</h2>
			{#each results as r (r.id)}
				<article class="result">
					<h3>
						<RecipeLink recipe={r} orderHref={data.canOrder ? `/commandes/nouvelle?recette=${r.id}` : null} />
						<span class="muted small">{professionName(r.profession)}</span>
						{#if data.canOrder}<a class="button secondary small order" href="/commandes/nouvelle?recette={r.id}">Bestellen</a>{/if}
					</h3>
					{#if r.reagents}
						{@const cost = reagentCost(r.reagents, 1, data.prices)}
						<p class="muted small reagents">
							Materialien: {reagentList(r.reagents)}{#if cost}{` · ≈ ${formatMoney(cost.total)} im Auktionshaus${cost.missing.length ? ` (ohne ${cost.missing.join(', ')})` : ''}`}{/if}
						</p>
					{/if}
					<ul class="artisans">
						{#each r.artisans as a (a.characterId)}{@render who(a, r.profession, false)}{/each}
					</ul>
				</article>
			{:else}
				<p class="empty">Niemand kennt ein Rezept, das „{query.trim()}“ enthält, oder es wurde noch nicht exportiert.</p>
			{/each}
		</section>
	{:else}
		<nav class="chips" aria-label="Berufe">
			{#if data.cooldowns.length}<a class="chip" href="#recharges">Abklingzeiten</a>{/if}
			{#each data.professions as p (p.id)}<a class="chip" href="#{p.id}">{professionName(p.id)} <span class="num">{p.artisans.length}</span></a>{/each}
		</nav>
		{#if data.cooldowns.length}
			<section class="group" id="recharges">
				<h2>Abklingzeiten</h2>
				<p class="muted small about">Herstellungen, die ein Handwerker erst nach einem oder mehreren Tagen wiederholen kann.</p>
				<ul class="cooldowns">
					{#each data.cooldowns as c (c.id)}
						<li>
							<span class="craft">
								<RecipeLink recipe={c} orderHref={data.canOrder && !c.item ? `/commandes/nouvelle?recette=${c.id}` : null} />
							</span>
							<ul class="states">
								{#each c.artisans as a (a.characterId)}
									<li>
										<a class="name class-ink" style:--c={classColor(cfg, a.class)} href="/joueurs/{a.playerId}">{a.name}</a>
										{#if a.wait === null}<span class="badge plain">Nicht erfasst</span>
										{:else if a.wait === 0}<span class="badge good">Bereit</span>
										{:else}<span class="badge plain">In {formatWait(a.wait)}</span>{/if}
										{#if a.at}<span class="muted small">Stand {day.format(a.at * 1000)}</span>{/if}
									</li>
								{/each}
							</ul>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
		{#each data.professions as p (p.id)}
			<section class="group" id={p.id}>
				<h2>{professionName(p.id)} <span class="muted">({p.artisans.length})</span></h2>
				<ul class="artisans">
					{#each p.artisans as a (a.characterId)}{@render who(a, p.id, true)}{/each}
				</ul>
			</section>
		{/each}
	{/if}
{/if}

<style>
	.ars {
		color: var(--danger);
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
	.hint {
		margin: 0.75rem 0 0;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 1.5rem;
	}
	.chip {
		padding: 0.25rem 0.75rem;
		border: 1px solid var(--border);
		border-radius: 999px;
		color: var(--text);
		font-size: 0.875rem;
		text-decoration: none;
	}
	.chip:hover {
		border-color: var(--accent);
	}
	.chip .num {
		color: var(--muted);
	}
	.group {
		margin-top: 2.5rem;
		scroll-margin-top: 5rem;
	}
	.group h2 {
		margin: 0 0 0.75rem;
	}
	.about {
		margin: -0.25rem 0 0.5rem;
	}
	.cooldowns,
	.states {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.cooldowns > li {
		display: grid;
		grid-template-columns: minmax(0, 18rem) 1fr;
		gap: 0.25rem 1.5rem;
		padding: 0.625rem 0;
		border-bottom: 1px solid var(--border);
	}
	.craft :global(a.name) {
		color: var(--text);
	}
	.states {
		display: grid;
		gap: 0.375rem;
	}
	.states li {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.25rem 0.625rem;
	}
	@media (max-width: 640px) {
		.cooldowns > li {
			grid-template-columns: 1fr;
		}
	}
	.result + .result {
		margin-top: 1.25rem;
	}
	.result h3 {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.5rem;
		margin: 0 0 0.5rem;
		font-size: 1.0625rem;
	}
	.artisans {
		display: grid;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.artisan {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 0.25rem 0.75rem;
		padding: 0.5rem 0;
		border-bottom: 1px solid var(--border);
	}
	.ident {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.25rem 0.625rem;
		min-width: 0;
	}
	.name {
		font-weight: 600;
		text-decoration: none;
	}
	.skill {
		min-width: 2.5rem;
		text-align: right;
		font-weight: 600;
	}
	.recipes {
		grid-column: 2 / -1;
		justify-self: start;
		color: var(--muted);
		font-size: 0.875rem;
		text-decoration: none;
	}
	.recipes:hover {
		color: var(--accent-ink);
	}
	.result h3 :global(a.name) {
		color: var(--text);
	}
	.reagents {
		margin: -0.25rem 0 0.5rem;
	}
	.result h3 .order {
		margin-left: auto;
		color: var(--text);
		font-size: 0.875rem;
	}
	.result h3 :global(a.name:hover) {
		color: var(--accent-ink);
	}
</style>
