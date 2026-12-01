<script lang="ts">
	import { LOCALE } from '$lib/lang';
	import { enhance } from '$app/forms';
	import { keepValues } from '$lib/forms';

	let { data, form } = $props();

	// Quelle je Zeile: Wowhead-Thema oder „custom“ (eigene Adresse); leere Zeilen: kein Feed.
	const initial = () => Array.from({ length: data.max }, (_, i) => {
		const f = data.feeds[i];
		return f ? (f.wowhead?.topic ?? 'custom') : '';
	});
	let sources = $state(initial());
	const when = (at: number) => new Date(at).toLocaleString(LOCALE.bcp47, { dateStyle: 'short', timeStyle: 'short' });
</script>

<h1>Newsfeeds</h1>

{#if form?.saved}<p class="notice ok">Gespeichert. Neue Artikel erscheinen ab jetzt alle 15 Minuten im gewählten Kanal.</p>{/if}
{#if form?.tested}<p class="notice ok">Gepostet: „{form.tested}“</p>{/if}
{#if form?.error}<p class="notice bad">{form.error}</p>{/if}
{#if data.channelsError}<p class="notice warn">{data.channelsError}</p>{/if}

<form method="POST" action="?/save" use:enhance={keepValues} class="card form">
	<p class="muted">
		Der Bot postet neue Artikel in einen Discord-Kanal. Wähle ein Wowhead-Thema mit Sprache oder füge die Adresse eines
		beliebigen RSS- oder Atom-Feeds ein. Beim ersten Abruf wird nichts gepostet, damit der Kanal nicht mit alten Artikeln
		überflutet wird. Wowhead schreibt seine Artikel meist auf Englisch; die Sprache bestimmt die Links (z. B.
		<code>wowhead.com/de/…</code>) und übersetzte Artikel.
	</p>

	{#each sources as source, i (i)}
		{@const feed = data.feeds[i]}
		<fieldset class="feed">
			<legend>Feed {i + 1}</legend>
			<div class="grid">
				<label>
					Quelle
					<select name="source-{i}" bind:value={sources[i]}>
						<option value="">— kein Feed —</option>
						<optgroup label="Wowhead">
							{#each data.topics as t (t.id)}<option value={t.id}>{t.label}</option>{/each}
						</optgroup>
						<option value="custom">Eigene Feed-Adresse …</option>
					</select>
				</label>
				{#if source === 'custom'}
					<label class="wide">
						Feed-Adresse (RSS oder Atom)
						<input name="url-{i}" type="url" value={feed && !feed.wowhead ? feed.url : ''} placeholder="https://…/rss" required />
					</label>
				{:else if source}
					<label>
						Sprache
						<select name="lang-{i}" value={feed?.wowhead?.lang ?? 'de'}>
							{#each data.langs as l (l.id)}<option value={l.id}>{l.label}</option>{/each}
						</select>
					</label>
				{/if}
				{#if source}
					<label>
						Kanal
						<select name="channel-{i}" value={feed?.channelId ?? ''} required>
							<option value="">— Kanal —</option>
							{#each data.channels as c (c.id)}<option value={c.id}>#{c.name}</option>{/each}
						</select>
					</label>
					<label>
						Name (optional)
						<input name="label-{i}" value={feed?.label ?? ''} placeholder="Wowhead" maxlength="60" />
					</label>
					<label class="check"><input type="checkbox" name="enabled-{i}" checked={feed?.enabled ?? true} /> Aktiv</label>
				{/if}
			</div>
			{#if feed && source}
				<div class="foot">
					<span class="muted mono">{feed.url}</span>
					{#if data.statuses[feed.url]}
						<span class={data.statuses[feed.url].ok ? 'muted' : 'bad-text'}>
							Letzter Abruf ({when(data.statuses[feed.url].at)}): {data.statuses[feed.url].message}
						</span>
					{/if}
					<button class="secondary" formaction="?/test" formnovalidate name="index" value={String(i)}>Testpost</button>
				</div>
			{/if}
		</fieldset>
	{/each}

	<p class="muted">„Testpost“ postet sofort den neuesten Artikel des gespeicherten Feeds, auch wenn er schon gepostet wurde.</p>
	<div class="row"><button>Speichern</button></div>
</form>

<style>
	.form {
		display: grid;
		gap: 1rem;
	}
	.feed {
		border-top: 1px solid var(--border);
		padding-top: 1rem;
		display: grid;
		gap: 0.75rem;
	}
	.feed:first-of-type {
		border-top: 0;
	}
	legend {
		font-weight: 600;
	}
	.grid {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem 1rem;
		align-items: end;
	}
	.grid label {
		display: grid;
		gap: 0.25rem;
		min-width: 10rem;
	}
	.grid .wide {
		flex: 1;
		min-width: 20rem;
	}
	.grid .check {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		min-width: 0;
	}
	.foot {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1rem;
		align-items: center;
		font-size: 0.85rem;
	}
	.mono {
		font-family: ui-monospace, monospace;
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
