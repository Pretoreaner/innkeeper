<script lang="ts" module>
	import type { ActivityStatus, Pause } from '$lib/activity';

	export interface MemberRow {
		id: string;
		name: string;
		username: string;
		avatar: string | null;
		main: { name: string; surname: string | null; class: string; level: number } | null;
		arrival: Date;
		arrivalKnown: boolean;
		days: number;
		lastInGame: Date | null;
		activity: ActivityStatus;
		pause: Pause | null;
	}
</script>

<script lang="ts" generics="T extends MemberRow">
	// Tableau des membres pour les officiers : compteurs d'activité cliquables, recherche,
	// ancienneté, tri par colonne, et une ligne qui se déplie sur le détail propre à la page.
	import { page } from '$app/state';
	import type { Snippet } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { ACTIVITY_COLORS, ACTIVITY_LABELS, ACTIVITY_PLURALS, ACTIVITY_STATUSES, activityHint, seniorityLabel, sinceLabel, type ActivityThresholds } from '$lib/activity';
	import { className, classColor, fullName } from '$lib/labels';
	import { sortRows, type SortDir, type SortValue } from '$lib/sort';

	type Column = { key: string; label: string; value: (row: T) => SortValue; first?: SortDir };
	let {
		rows,
		thresholds,
		columns = [],
		cell,
		detail,
		detailLabel,
		seniorDays,
		filters,
		filter = () => true,
		onreset,
		initialSort = { key: 'joueur', dir: 'asc' }
	}: {
		rows: T[];
		thresholds: ActivityThresholds;
		/** Colonnes propres à la page, après les colonnes communes. */
		columns?: Column[];
		cell?: Snippet<[T, string]>;
		detail: Snippet<[T]>;
		detailLabel: string;
		/** Délai de revue de la guilde, proposé dans le filtre d'ancienneté. */
		seniorDays: number;
		filters?: Snippet;
		filter?: (row: T) => boolean;
		onreset?: () => void;
		initialSort?: { key: string; dir: SortDir };
	} = $props();

	const cfg = $derived(page.data.config);
	const dayFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' });
	const uid = $props.id();

	// /admin?activite=inactive : lien direct depuis les statistiques.
	const asked = page.url.searchParams.get('activite');
	let activity = $state<ActivityStatus | null>(ACTIVITY_STATUSES.find((s) => s === asked) ?? null);
	let search = $state('');
	let minDays = $state(0);
	const steps = $derived([...new Set([30, 60, seniorDays])].sort((a, b) => a - b));

	const COMMON: Column[] = [
		{ key: 'joueur', label: 'Joueur', value: (r) => r.name },
		{ key: 'niveau', label: 'Niv.', value: (r) => r.main?.level, first: 'desc' },
		{ key: 'activite', label: 'Vu en jeu', value: (r) => r.lastInGame?.getTime(), first: 'desc' },
		{ key: 'arrivee', label: 'Dans la guilde', value: (r) => r.arrival.getTime() }
	];
	const all = $derived([...COMMON, ...columns]);
	// svelte-ignore state_referenced_locally
	let sort = $state(initialSort);
	const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
	const counts = $derived(Object.fromEntries(ACTIVITY_STATUSES.map((s) => [s, rows.filter((r) => r.activity === s).length])) as Record<ActivityStatus, number>);
	const shown = $derived.by(() => {
		const q = plain(search.trim());
		const kept = rows.filter(
			(r) =>
				(!activity || r.activity === activity) &&
				r.days >= minDays &&
				filter(r) &&
				(!q || plain(`${r.name} ${r.username} ${r.main ? fullName(r.main) : ''}`).includes(q))
		);
		const col = all.find((c) => c.key === sort.key);
		return col ? sortRows(kept, col.value, sort.dir) : kept;
	});
	const filtered = $derived(shown.length !== rows.length);
	const open = new SvelteSet<string>();
	const toggle = (id: string) => (open.has(id) ? open.delete(id) : open.add(id));

	function sortBy(col: Column) {
		sort = sort.key === col.key ? { key: col.key, dir: sort.dir === 'asc' ? 'desc' : 'asc' } : { key: col.key, dir: col.first ?? 'asc' };
	}
	function reset() {
		activity = null;
		search = '';
		minDays = 0;
		onreset?.();
	}
</script>

<div class="counts" role="group" aria-label="Filtrer par activité en jeu">
	{#each ACTIVITY_STATUSES as s (s)}
		<button type="button" class="count-btn" aria-pressed={activity === s} onclick={() => (activity = activity === s ? null : s)}>
			<span class="n num">{counts[s]}</span>
			<span class="what"><span class="dot" style:--c={ACTIVITY_COLORS[s]}></span>{ACTIVITY_PLURALS[s]}</span>
			<span class="muted small">{activityHint(s, thresholds)}</span>
		</button>
	{/each}
</div>

<div class="tools">
	<input type="search" placeholder="Chercher un joueur ou son main" aria-label="Chercher un joueur ou son main" bind:value={search} />
	<select aria-label="Ancienneté dans la guilde" bind:value={minDays}>
		<option value={0}>Toute ancienneté</option>
		{#each steps as d (d)}<option value={d}>Depuis {d} jours ou plus</option>{/each}
	</select>
	{@render filters?.()}
	<select class="mobile-sort" aria-label="Trier par" value={sort.key} onchange={(e) => { const c = all.find((k) => k.key === e.currentTarget.value); if (c) sort = { key: c.key, dir: c.first ?? 'asc' }; }}>
		{#each all as c (c.key)}<option value={c.key}>Trier : {c.label}</option>{/each}
	</select>
	<span class="muted small" aria-live="polite">{shown.length} {shown.length > 1 ? 'joueurs' : 'joueur'}{filtered ? ` sur ${rows.length}` : ''}</span>
	{#if filtered}<button type="button" class="link small" onclick={reset}>Tout afficher</button>{/if}
</div>

{#if shown.length}
	<div class="table-wrap card">
		<table>
			<thead>
				<tr>
					{#each all as c (c.key)}
						<th scope="col" aria-sort={sort.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
							<button type="button" class="sort" onclick={() => sortBy(c)}>{c.label}<span class="arrow" aria-hidden="true">{sort.key === c.key ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}</span></button>
						</th>
					{/each}
					<th scope="col"><span class="visually-hidden">Détail</span></th>
				</tr>
			</thead>
			<tbody>
				{#each shown as r (r.id)}
					<tr class="member" class:opened={open.has(r.id)}>
						<td class="id"><div class="who">
							{#if r.avatar}<img src={r.avatar} alt="" loading="lazy" />{:else}<span class="initial" aria-hidden="true">{r.name[0]?.toUpperCase()}</span>{/if}
							<span>
								<a href="/joueurs/{r.id}"><strong>{r.name}</strong></a>
								<span class="muted small main">
									{#if r.main}<span class="cls"><span class="dot" style:--c={classColor(cfg, r.main.class)}></span>{fullName(r.main)}</span> · {className(cfg, r.main.class)}{:else}Aucun perso{/if}
								</span>
							</span>
						</div></td>
						<td class="num" data-label="Niveau">{r.main?.level ?? '·'}</td>
						<td data-label="Vu en jeu">
							<span class="state" title={r.lastInGame ? `Dernière connexion en jeu : ${dayFormat.format(r.lastInGame)}` : 'Aucune date de connexion en jeu connue'}>
								<span class="dot" style:--c={ACTIVITY_COLORS[r.activity]}></span>{ACTIVITY_LABELS[r.activity]}
							</span>
							{#if r.pause}<span class="muted small line" title={r.pause.note ?? undefined}>{r.pause.until ? `jusqu'au ${dayFormat.format(r.pause.until)}` : 'sans date de retour'}</span>{/if}
							{#if r.lastInGame}<span class="muted small line">{r.pause ? 'vu il y a ' : ''}{sinceLabel(r.lastInGame)}</span>{/if}
						</td>
						<td data-label="Dans la guilde">
							{r.arrivalKnown ? '' : '≈ '}{seniorityLabel(r.days)}
							<span class="muted small line" title={r.arrivalKnown ? undefined : 'Première connexion au site : la vraie date d’arrivée n’est pas connue'}>{dayFormat.format(r.arrival)}</span>
						</td>
						{#each columns as c (c.key)}<td data-label={c.label}>{@render cell?.(r, c.key)}</td>{/each}
						<td class="more">
							<button type="button" class="secondary small" aria-expanded={open.has(r.id)} aria-controls="{uid}-{r.id}" aria-label="{detailLabel} : {r.name}" onclick={() => toggle(r.id)}>{open.has(r.id) ? 'Fermer' : detailLabel}</button>
						</td>
					</tr>
					{#if open.has(r.id)}
						<tr class="detail" id="{uid}-{r.id}"><td colspan={all.length + 1}>{@render detail(r)}</td></tr>
					{/if}
				{/each}
			</tbody>
		</table>
	</div>
{:else}
	<p class="muted">Aucun joueur ne correspond.</p>
{/if}

<style>
	.counts {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 0.75rem;
	}
	.count-btn {
		display: grid;
		align-content: start;
		justify-content: start;
		justify-items: start;
		gap: 0.125rem;
		padding: 0.75rem 1rem;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
		box-shadow: none;
		color: var(--text);
		text-align: left;
		white-space: normal;
	}
	.count-btn:hover {
		border-color: color-mix(in oklab, var(--accent) 45%, var(--border));
		filter: none;
	}
	.count-btn[aria-pressed='true'] {
		border-color: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
	}
	.count-btn .small {
		font-weight: 400;
	}
	.n {
		font-size: 1.5rem;
		line-height: 1.1;
	}
	.what,
	.state {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}
	.tools {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.625rem 0.75rem;
		margin: 1rem 0 0.75rem;
	}
	.tools input,
	.tools select {
		width: auto;
		min-height: 38px;
		padding-block: 0.25rem;
		font-size: 0.9375rem;
	}
	.tools input {
		flex: 0 1 18rem;
		min-width: 0;
	}
	.tools .mobile-sort {
		display: none;
	}
	.table-wrap {
		padding: 0.5rem;
	}
	th,
	td {
		padding-inline: 0.5rem;
	}
	td {
		white-space: normal;
	}
	.who {
		display: flex;
		align-items: center;
		gap: 0.625rem;
	}
	.who > span:last-child {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.who a {
		color: var(--text);
		text-decoration: none;
	}
	.who a:hover {
		color: var(--accent-ink);
	}
	.who img,
	.initial {
		flex: none;
		width: 32px;
		height: 32px;
		border-radius: 50%;
	}
	.initial {
		display: grid;
		place-items: center;
		background: var(--tint);
		color: var(--accent-ink);
		font-weight: 700;
	}
	.main,
	.line {
		display: block;
	}
	.state,
	.line {
		white-space: nowrap;
	}
	.more {
		text-align: right;
	}
	.opened td {
		border-bottom-color: transparent;
	}
	.detail:hover {
		background: none;
	}
	.detail td {
		padding: 0 0.5rem 1rem calc(32px + 1.125rem);
	}
	.sort {
		all: unset;
		cursor: pointer;
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
	}
	.sort:hover,
	th[aria-sort] .sort {
		color: var(--text);
	}
	.sort:focus-visible {
		outline: 2px solid var(--gold);
		outline-offset: 2px;
		border-radius: 3px;
	}
	.arrow {
		font-size: 0.7rem;
		opacity: 0.45;
	}
	th[aria-sort] .arrow {
		opacity: 1;
		color: var(--gold);
	}
	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	/* Mobile : chaque joueur devient un petit bloc, les colonnes sont nommées sur place. */
	@media (max-width: 760px) {
		.counts {
			grid-template-columns: 1fr 1fr;
		}
		.tools input {
			flex: 1 1 100%;
		}
		.tools select {
			flex: 1 1 42%;
			min-width: 0;
		}
		.tools .mobile-sort {
			display: block;
		}
		thead {
			display: none;
		}
		table,
		tbody {
			display: block;
		}
		.member {
			display: grid;
			grid-template-columns: 1fr 1fr;
			gap: 0.5rem;
			padding: 0.75rem 0.5rem;
			border-bottom: 1px solid var(--border);
		}
		.member.opened {
			border-bottom: 0;
		}
		.member td {
			padding: 0;
			border: 0;
		}
		.member td[data-label]::before {
			content: attr(data-label);
			display: block;
			color: var(--muted);
			font-size: 0.8125rem;
		}
		.member .id,
		.member .more {
			grid-column: 1 / -1;
		}
		.more {
			text-align: left;
		}
		.detail,
		.detail td {
			display: block;
		}
		.detail td {
			padding: 0 0.5rem 1rem;
		}
	}
</style>
