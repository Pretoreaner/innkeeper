<script lang="ts">
	import { LOCALE } from '$lib/lang';
	let { data } = $props();
	const cfg = $derived(data.config);
	const day = $derived(new Intl.DateTimeFormat(LOCALE.bcp47, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: data.timezone }));
	type Item = (typeof data.open)[number];
</script>

<svelte:head><title>Umfragen · Admin · {cfg.guild.name}</title></svelte:head>

<div class="page-head">
	<div>
		<h1>Umfragen</h1>
		<p class="sub">Befrage die Gilde (Raid-Rhythmus, Uhrzeiten …). Eine offene Umfrage wird auf der Startseite der Mitglieder hervorgehoben.</p>
	</div>
	<a class="button" href="/admin/sondages/nouveau">Neue Umfrage</a>
</div>

{#snippet item(p: Item)}
	<li>
		<a class="card poll" href="/sondages/{p.id}">
			<span class="title">{p.title}</span>
			<span class="meta muted">
				{p.responses}
				{p.responses === 1 ? 'Antwort' : 'Antworten'}
				{#if p.draft}· Entwurf, nur für Offiziere sichtbar{:else if p.open && p.closesAt}· bis {day.format(p.closesAt)}{:else if !p.open}· beendet{/if}
			</span>
		</a>
	</li>
{/snippet}

{#if data.drafts.length}
	<section>
		<h2>Entwürfe</h2>
		<ul class="list">{#each data.drafts as p (p.id)}{@render item(p)}{/each}</ul>
	</section>
{/if}

<section>
	<h2>Laufend</h2>
	{#if data.open.length}
		<ul class="list">{#each data.open as p (p.id)}{@render item(p)}{/each}</ul>
	{:else}
		<p class="muted">Keine laufende Umfrage.</p>
	{/if}
</section>

{#if data.closed.length}
	<section>
		<h2>Beendet</h2>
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
