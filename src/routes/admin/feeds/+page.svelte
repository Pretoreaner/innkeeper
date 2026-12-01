<script lang="ts">
	import { enhance } from '$app/forms';
	import { keepValues } from '$lib/forms';

	let { data, form } = $props();

	// Immer alle Zeilen anzeigen: gespeicherte Feeds, dann leere bis zum Maximum.
	const rows = $derived(Array.from({ length: data.max }, (_, i) => data.feeds[i] ?? null));
	const when = (at: number) => new Date(at).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
</script>

<h1>Newsfeeds</h1>

{#if form?.saved}<p class="notice ok">Gespeichert. Neue Artikel erscheinen ab jetzt alle 15 Minuten im gewählten Kanal.</p>{/if}
{#if form?.tested}<p class="notice ok">Gepostet: „{form.tested}“</p>{/if}
{#if form?.error}<p class="notice bad">{form.error}</p>{/if}
{#if data.channelsError}<p class="notice warn">{data.channelsError}</p>{/if}

<form method="POST" action="?/save" use:enhance={keepValues} class="card form">
	<p class="muted">
		Der Bot postet neue Artikel aus RSS- oder Atom-Feeds in einen Discord-Kanal. Beim ersten Abruf wird nichts gepostet,
		damit der Kanal nicht mit alten Artikeln überflutet wird. Beispiele für Wowhead:
		<code>https://www.wowhead.com/news/rss/all</code> (alle News), <code>https://www.wowhead.com/news/rss/retail</code>,
		<code>https://www.wowhead.com/news/rss/classic</code>.
	</p>

	<div class="table-wrap">
		<table>
			<thead><tr><th>Aktiv</th><th>Feed-Adresse</th><th>Kanal</th><th>Name (optional)</th><th></th></tr></thead>
			<tbody>
				{#each rows as feed, i (i)}
					<tr>
						<td><input type="checkbox" name="enabled-{i}" checked={feed?.enabled ?? true} aria-label="Feed {i + 1} aktiv" /></td>
						<td><input name="url-{i}" type="url" value={feed?.url ?? ''} placeholder="https://www.wowhead.com/news/rss/all" class="url" /></td>
						<td>
							<select name="channel-{i}" value={feed?.channelId ?? ''}>
								<option value="">— Kanal —</option>
								{#each data.channels as c (c.id)}<option value={c.id}>#{c.name}</option>{/each}
							</select>
						</td>
						<td><input name="label-{i}" value={feed?.label ?? ''} placeholder="Wowhead" maxlength="60" /></td>
						<td>
							{#if feed}
								<button class="secondary" formaction="?/test" formnovalidate name="index" value={String(i)}>Testpost</button>
							{/if}
						</td>
					</tr>
					{#if feed && data.statuses[feed.url]}
						<tr class="status">
							<td></td>
							<td colspan="4" class={data.statuses[feed.url].ok ? 'muted' : 'bad-text'}>
								Letzter Abruf ({when(data.statuses[feed.url].at)}): {data.statuses[feed.url].message}
							</td>
						</tr>
					{/if}
				{/each}
			</tbody>
		</table>
	</div>
	<p class="muted">„Testpost“ postet sofort den neuesten Artikel des Feeds, unabhängig davon, ob er schon gepostet wurde.</p>
	<div class="row"><button>Speichern</button></div>
</form>

<style>
	.form {
		display: grid;
		gap: 1rem;
	}
	.url {
		min-width: 22rem;
	}
	td select,
	td input:not([type='checkbox']) {
		min-width: 9rem;
	}
	.status td {
		padding-top: 0;
		font-size: 0.85rem;
	}
	.bad-text {
		color: var(--danger, #c0392b);
	}
	.ok,
	.warn {
		border-color: var(--gold);
		margin-bottom: 1rem;
	}
	.warn {
		color: var(--gold);
	}
	code {
		font-size: 0.85em;
	}
</style>
