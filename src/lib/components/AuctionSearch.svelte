<script lang="ts">
	import { goto } from '$app/navigation';
	import { LOCALE } from '$lib/lang';

	// Auktionshaussuche mit Vorschlägen (Seite /hdv und Startseite). `path`: Ziel der Auswahl.
	let { path = '/hdv' }: { path?: string } = $props();

	// Suche mit Vorschlägen: ab 2 Zeichen, kurz nach dem letzten Tastendruck.
	let query = $state('');
	let suggestions = $state<{ id: number; name: string }[]>([]);
	let active = $state(-1);
	let open = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;
	let request = 0;

	function onInput() {
		clearTimeout(timer);
		const q = query.trim();
		if (q.length < 2) {
			suggestions = [];
			open = false;
			return;
		}
		timer = setTimeout(async () => {
			const mine = ++request;
			const res = await fetch(`/hdv/suche?q=${encodeURIComponent(q)}`);
			if (mine !== request || !res.ok) return;
			suggestions = await res.json();
			active = suggestions.length ? 0 : -1;
			open = true;
		}, 150);
	}

	function choose(s: { id: number; name: string }) {
		query = s.name;
		open = false;
		goto(`${path}?item=${s.id}`, { keepFocus: true, noScroll: true });
	}

	function onKey(e: KeyboardEvent) {
		if (!open || !suggestions.length) return;
		if (e.key === 'ArrowDown') active = (active + 1) % suggestions.length;
		else if (e.key === 'ArrowUp') active = (active - 1 + suggestions.length) % suggestions.length;
		else if (e.key === 'Enter' && active >= 0) choose(suggestions[active]);
		else if (e.key === 'Escape') open = false;
		else return;
		e.preventDefault();
	}

	// Treffer im Namen hervorheben.
	const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase(LOCALE.bcp47);
	function parts(name: string) {
		const q = fold(query.trim());
		const at = q ? fold(name).indexOf(q) : -1;
		return at < 0 ? [name, '', ''] : [name.slice(0, at), name.slice(at, at + q.length), name.slice(at + q.length)];
	}

</script>

<div class="search">
	<input
		type="search"
		role="combobox"
		aria-expanded={open}
		aria-controls="hdv-list"
		bind:value={query}
		oninput={onInput}
		onkeydown={onKey}
		onfocus={() => (open = suggestions.length > 0)}
		onblur={() => setTimeout(() => (open = false), 150)}
		placeholder="Gegenstand suchen: Silberblatt, Runenstoff, Arkanit …"
		aria-label="Gegenstand suchen"
		aria-autocomplete="list"
		aria-activedescendant={active >= 0 ? `hdv-${suggestions[active]?.id}` : undefined}
		autocomplete="off"
	/>
	{#if open}
		<ul id="hdv-list" role="listbox" class="list">
			{#each suggestions as s, i (s.id)}
				{@const [a, b, c] = parts(s.name)}
				<li id="hdv-{s.id}" role="option" aria-selected={i === active} class:active={i === active}>
					<button type="button" tabindex="-1" onmousedown={(e) => e.preventDefault()} onclick={() => choose(s)}>
						<img src="/images/objets/{s.id}" alt="" loading="lazy" onerror={(e) => ((e.currentTarget as HTMLImageElement).style.visibility = 'hidden')} />
						<span>{a}<mark>{b}</mark>{c}</span>
					</button>
				</li>
			{:else}
				<li class="none muted">Kein Gegenstand mit Preis gefunden.</li>
			{/each}
		</ul>
	{/if}
</div>


<style>
	.search {
		position: relative;
		max-width: 36rem;
	}
	.search input {
		width: 100%;
		font-size: 1.05rem;
	}
	.list {
		position: absolute;
		z-index: 20;
		left: 0;
		right: 0;
		top: calc(100% + 0.25rem);
		margin: 0;
		padding: 0.25rem;
		list-style: none;
		background: var(--surface, #1d1915);
		border: 1px solid var(--border, #3a332b);
		border-radius: 0.5rem;
		box-shadow: 0 8px 24px rgb(0 0 0 / 0.35);
		max-height: 22rem;
		overflow-y: auto;
	}
	.list button {
		display: flex;
		gap: 0.6rem;
		align-items: center;
		width: 100%;
		padding: 0.35rem 0.5rem;
		background: none;
		border: 0;
		color: inherit;
		text-align: left;
		cursor: pointer;
		border-radius: 0.35rem;
	}
	.list li.active button,
	.list button:hover {
		background: color-mix(in srgb, var(--gold, #e8c26a) 15%, transparent);
	}
	.list img {
		width: 22px;
		height: 22px;
		border-radius: 4px;
	}
	.list mark {
		background: none;
		color: var(--gold, #e8c26a);
		font-weight: 600;
	}
	.list .none {
		padding: 0.4rem 0.5rem;
	}
</style>
