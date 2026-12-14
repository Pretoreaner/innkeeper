<script lang="ts">
	let { data } = $props();
	const cfg = $derived(data.config);
	const day = $derived(new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: data.timezone }));
	type Item = (typeof data.open)[number];
</script>

<svelte:head><title>Sondages · Admin · {cfg.guild.name}</title></svelte:head>

<div class="page-head">
	<div>
		<h1>Sondages</h1>
		<p class="sub">Interroge la guilde (rythme des raids, horaires…). Un sondage ouvert est mis en avant sur l'accueil des membres.</p>
	</div>
	<a class="button" href="/admin/sondages/nouveau">Nouveau sondage</a>
</div>

{#snippet item(p: Item)}
	<li>
		<a class="card poll" href="/sondages/{p.id}">
			<span class="title">{p.title}</span>
			<span class="meta muted">
				{p.responses}
				{p.responses > 1 ? 'réponses' : 'réponse'}
				{#if p.draft}· brouillon, visible des officiers seulement{:else if p.open && p.closesAt}· jusqu'au {day.format(p.closesAt)}{:else if !p.open}· clos{/if}
			</span>
		</a>
	</li>
{/snippet}

{#if data.drafts.length}
	<section>
		<h2>Brouillons</h2>
		<ul class="list">{#each data.drafts as p (p.id)}{@render item(p)}{/each}</ul>
	</section>
{/if}

<section>
	<h2>En cours</h2>
	{#if data.open.length}
		<ul class="list">{#each data.open as p (p.id)}{@render item(p)}{/each}</ul>
	{:else}
		<p class="muted">Aucun sondage en cours.</p>
	{/if}
</section>

{#if data.closed.length}
	<section>
		<h2>Clos</h2>
		<ul class="list">{#each data.closed as p (p.id)}{@render item(p)}{/each}</ul>
	</section>
{/if}

<style>
	section {
		margin-top: 1.5rem;
	}
	.list {
		display: grid;
		gap: 0.625rem;
		margin: 0.75rem 0 0;
		padding: 0;
		list-style: none;
	}
	.poll {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 1rem;
		padding: 1rem 1.25rem;
		color: var(--text);
		text-decoration: none;
	}
	.poll:hover {
		outline: 1px solid var(--border-strong);
	}
	.title {
		flex: 1 1 14rem;
		font-family: var(--font-read);
		font-size: 1.125rem;
		font-weight: 600;
	}
	.meta {
		font-size: 0.875rem;
	}
</style>
