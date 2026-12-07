<script lang="ts">
	import { page } from '$app/state';
	import { LOCALE } from '$lib/lang';
	import { armoryHref, armoryUrl } from '$lib/armory';
	import ArmoryLink from '$lib/components/ArmoryLink.svelte';
	import ClassEmblem from '$lib/components/ClassEmblem.svelte';
	import GameBadge from '$lib/components/GameBadge.svelte';
	import Glyph from '$lib/components/Glyph.svelte';
	import { ROLES, ROLE_ICONS, ROLE_LABELS } from '$lib/roles';
	import { FACTIONS, FACTION_LABELS } from '$lib/game/forever';
	import { enhance } from '$app/forms';
	import InterestBadges from '$lib/components/InterestBadges.svelte';
	import { AXIS_LABELS, INTEREST_AXES, INTEREST_LEVELS, LEVEL_LABELS } from '$lib/interests';
	import { className, classColor, professionNames, raceName, specRole } from '$lib/labels';
	import { sortRows, type SortDir, type SortValue } from '$lib/sort';

	let { data, form } = $props();
	const cfg = $derived(data.config);
	// Mitglieder ohne Eintrag: „vor 3 Tagen“ statt eines Datums.
	const since = (ts: number | null) => {
		if (!ts) return '—';
		const days = Math.floor((Date.now() - ts) / 86_400_000);
		return days <= 0 ? 'heute' : days === 1 ? 'gestern' : `vor ${days} Tagen`;
	};
	const total = $derived(data.rows.length);
	// Gildenmitglieder ohne Eintrag, nur mit Angaben aus dem Arsenal (nach den Einträgen der Seite).
	const pending = $derived(data.pending);
	const NO_SHEET = { gameSyncedAt: null, createdAt: new Date(0) };
	const pendingProfessions = (m: (typeof data.pending)[number], secondary: boolean) =>
		m.professions.filter((p) => p.secondary === secondary).map((p) => (p.skill ? `${p.name} ${p.skill}` : p.name));

	type Row = (typeof data.rows)[number];
	// Colonnes triables : valeur comparée et sens du premier clic (les nombres commencent par le plus grand).
	const interestScore = (v: string | null) => (v === 'competitive' ? 2 : v === 'casual' ? 1 : 0);
	const COLUMNS: { key: string; label: string; value: (c: Row) => SortValue; first?: SortDir }[] = [
		{ key: 'perso', label: 'Charakter', value: (c) => c.name },
		{ key: 'joueur', label: 'Spieler', value: (c) => c.player },
		{ key: 'spe', label: 'Spez.', value: (c) => specRole(cfg, c.class, c.spec, c.role) },
		{ key: 'niveau', label: 'St.', value: (c) => c.level, first: 'desc' },
		{ key: 'race', label: 'Volk', value: (c) => raceName(cfg, c.race) },
		{ key: 'interets', label: 'Interessen', value: (c) => interestScore(c.pve) + interestScore(c.pvp) || null, first: 'desc' },
		{ key: 'metiers', label: 'Berufe', value: (c) => professionNames(cfg, c.professions) }
	];

	// Tri dans le navigateur ; il est conservé quand on change de filtre. Sans tri : l'ordre du serveur (classe, main, nom).
	let sort = $state<{ key: string; dir: SortDir } | null>(null);
	const rows = $derived.by(() => {
		const col = sort && COLUMNS.find((k) => k.key === sort!.key);
		return col ? sortRows(data.rows, col.value, sort!.dir) : data.rows;
	});
	function sortBy(col: (typeof COLUMNS)[number]) {
		sort = sort?.key === col.key ? { key: col.key, dir: sort.dir === 'asc' ? 'desc' : 'asc' } : { key: col.key, dir: col.first ?? 'asc' };
	}
	function sortByKey(key: string) {
		const col = COLUMNS.find((k) => k.key === key);
		sort = col ? { key: col.key, dir: col.first ?? 'asc' } : null;
	}
	// Métiers principaux en clair (deux au plus) ; les secondaires (cuisine, secourisme, pêche) sont résumés,
	// sinon un perso qui les a tous remplit sa cellule sur cinq lignes.
	const isSecondary = (id: string) => cfg.professions.find((p) => p.id === id)?.secondary ?? false;
	const primaryProfessions = (c: Row) => c.professions.filter((p) => !isSecondary(p.id));
	const secondaryProfessions = (c: Row) => c.professions.filter((p) => isSecondary(p.id));
	const ariaSort = (key: string) => (sort?.key === key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined);

	// Rôles et classes se choisissent d'un clic ; un second clic retire le filtre.
	function toggle(key: 'role' | 'classe', value: string) {
		const params = new URLSearchParams(page.url.search);
		if (params.get(key) === value) params.delete(key);
		else params.set(key, value);
		const query = params.toString();
		return query ? `/roster?${query}` : '/roster';
	}
	const active = $derived(
		Boolean(data.filters.classe || data.filters.role || data.filters.secondaire || data.filters.faction || data.filters.pve || data.filters.pvp || data.filters.metier || Number(data.filters.niv) > 1) ||
			data.filters.type !== (data.roster ? 'tous' : 'main')
	);

	// Ajout groupé : roster proposé = celui d'où l'on vient (?vers=), sinon le premier.
	const bulkTarget = $derived(data.rosters.find((r) => String(r.id) === data.filters.vers)?.id ?? data.rosters[0]?.id);
	const plural = (n: number) => `${n} ${n === 1 ? 'Charakter' : 'Charaktere'}`;
	// Menu de niveau : le niveau maximum, puis par paliers de 5 près du sommet et de 10 en dessous.
	const levelSteps = $derived([0, 5, 10, 20, 30, 40, 50].map((d) => data.config.maxLevel - d).filter((l) => l > 1));

	function submit(e: Event) {
		(e.currentTarget as HTMLInputElement | HTMLSelectElement).form?.requestSubmit();
	}
</script>

{#snippet gameNotes(g: { note: string | null; officerNote: string | null; zone: string | null } | null)}
	{#if g}
		<span class="gnotes small">
			{#if g.note}<span title="Öffentliche Notiz im Gildenfenster">📝 {g.note}</span>{/if}
			{#if g.officerNote}<span class="officer" title="Offiziersnotiz – nur für Offiziere sichtbar">🔒 {g.officerNote}</span>{/if}
			{#if g.zone}<span class="muted" title="Online bei der letzten Synchronisierung{data.notesAt ? ` (${new Date(data.notesAt).toLocaleString(LOCALE.bcp47, { dateStyle: 'short', timeStyle: 'short' })})` : ''}">📍 {g.zone}</span>{/if}
		</span>
	{/if}
{/snippet}

<div class="page-head">
	<div>
		<h1>Roster</h1>
		<nav class="seg tabs" aria-label="Roster">
			<a href="/roster" aria-current={!data.roster ? 'page' : undefined}>Die ganze Gilde</a>
			{#each data.rosters as r (r.id)}
				<a href="/roster?equipe={r.id}" aria-current={data.roster?.id === r.id ? 'page' : undefined}>
					{r.name}{#if r.visibility === 'officers'}<span class="private" title="Nur für Offiziere"><Glyph name="lock" size={13} /></span>{/if}
				</a>
			{/each}
		</nav>
	</div>
	{#if data.officer}<a href="/admin/rosters">Roster verwalten</a>{/if}
</div>

{#if data.roster}
	<section class="roster-head">
		<div>
			<h2>{data.roster.name}</h2>
			{#if data.roster.description}<p class="muted">{data.roster.description}</p>{/if}
		</div>
		{#if data.officer}
			<form method="POST" action="?/add" use:enhance class="row add">
				<input type="hidden" name="rosterId" value={data.roster.id} />
				<select name="characterId" required aria-label="Hinzuzufügender Charakter">
					<option value="">Charakter hinzufügen…</option>
					{#each data.candidates as c (c.id)}
						<option value={c.id}>{c.player} — {c.name} ({className(cfg, c.class)}{c.isMain ? ', Main' : ''})</option>
					{/each}
				</select>
				<button>Hinzufügen</button>
			</form>
			<a class="many" href="/roster?vers={data.roster.id}&niv={data.config.maxLevel}&type=tous">Mehrere Charaktere aus der ganzen Gilde hinzufügen</a>
		{/if}
	</section>
{/if}

<section class="picker" aria-label="Nach Rolle filtern">
	{#each ROLES as r (r)}
		<a class="role" class:on={data.filters.role === r} href={toggle('role', r)} aria-current={data.filters.role === r ? 'true' : undefined} data-sveltekit-noscroll data-sveltekit-keepfocus>
			<span class="mark" style:color="var(--r-{r})"><Glyph name={ROLE_ICONS[r]} size={20} /></span>
			<span class="r-name">{ROLE_LABELS[r]}</span>
			<span class="r-n">
				<span class="serif num">{data.byRole[r]}</span>
				{#if data.byRole2[r]}<span class="muted small num" title="Charaktere, die diese Rolle auch mit ihrer Zweitspezialisierung übernehmen können">+{data.byRole2[r]}</span>{/if}
			</span>
		</a>
	{/each}
</section>

<section class="classes" aria-label="Nach Klasse filtern">
	{#each cfg.classes as c (c.id)}
		{@const n = data.byClass[c.id] ?? 0}
		<a class:on={data.filters.classe === c.id} class:none={!n} href={toggle('classe', c.id)} aria-current={data.filters.classe === c.id ? 'true' : undefined} data-sveltekit-noscroll data-sveltekit-keepfocus>
			<ClassEmblem {cfg} classId={c.id} size={24} />{c.name} <span class="num muted">{n}</span>
		</a>
	{/each}
</section>

<form method="GET" class="refine" data-sveltekit-keepfocus data-sveltekit-noscroll>
	{#if data.roster}<input type="hidden" name="equipe" value={data.roster.id} />{/if}
	{#if data.filters.vers}<input type="hidden" name="vers" value={data.filters.vers} />{/if}
	{#if data.filters.classe}<input type="hidden" name="classe" value={data.filters.classe} />{/if}
	{#if data.filters.role}<input type="hidden" name="role" value={data.filters.role} />{/if}
	<select name="type" value={data.filters.type} onchange={submit} aria-label="Charaktertyp">
		<option value="tous">Mains und Twinks</option>
		<option value="main">Mains</option>
		<option value="reroll">Twinks</option>
	</select>
	{#each INTEREST_AXES as axis (axis)}
		<select name={axis} value={data.filters[axis]} onchange={submit} aria-label={AXIS_LABELS[axis]}>
			<option value="">{AXIS_LABELS[axis]}: egal</option>
			{#each INTEREST_LEVELS as level (level)}<option value={level}>{AXIS_LABELS[axis]} : {LEVEL_LABELS[level].toLowerCase()}</option>{/each}
		</select>
	{/each}
	<select name="niv" value={data.filters.niv} onchange={submit} aria-label="Stufe des Charakters">
		<option value="">Alle Stufen</option>
		{#each levelSteps as l (l)}<option value={String(l)}>{l === data.config.maxLevel ? `Stufe ${l}` : `Stufe ${l} und höher`}</option>{/each}
		{#if data.filters.niv && !levelSteps.includes(Number(data.filters.niv))}<option value={data.filters.niv}>Stufe {data.filters.niv} und höher</option>{/if}
	</select>
	<select name="metier" value={data.filters.metier} onchange={submit} aria-label="Beruf">
		<option value="">Alle Berufe</option>
		{#each cfg.professions as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
	</select>
	{#if data.filters.metier}
		<input class="level" type="number" name="niveau" min="1" max="300" value={data.filters.niveau} onchange={submit} aria-label="Mindeststufe im Beruf" placeholder="Min.-St." />
	{/if}
	{#if cfg.guild.faction === 'both'}
		<select name="faction" value={data.filters.faction} onchange={submit} aria-label="Fraktion">
			<option value="">Beide Fraktionen</option>
			{#each FACTIONS as f (f)}<option value={f}>{FACTION_LABELS[f]}</option>{/each}
		</select>
	{/if}
	<label class="check">
		<input type="checkbox" name="secondaire" value="1" checked={data.filters.secondaire} onchange={submit} />
		Rolle auch per Zweitspezialisierung
	</label>
	<noscript><button>Filtern</button></noscript>
	{#if active}<a href={data.roster ? `/roster?equipe=${data.roster.id}` : '/roster'}>Zurücksetzen</a>{/if}
</form>

<div class="list-head">
	<p class="muted" aria-live="polite">
		<strong class="num">{total}</strong> {total > 1 ? 'Charaktere' : 'Charakter'}{#if pending.length}{' · '}<strong class="num">{pending.length}</strong> nur im Arsenal{/if}
	</p>
	{#if data.officer && total && !data.roster && data.rosters.length}
		<form method="POST" action="?/addMany" use:enhance class="bulk">
			{#each data.rows as c (c.id)}<input type="hidden" name="characterId" value={c.id} />{/each}
			<label for="bulk-roster">Diese {plural(total)} zum Roster hinzufügen</label>
			<select id="bulk-roster" name="rosterId" value={bulkTarget}>
				{#each data.rosters as r (r.id)}<option value={r.id}>{r.name}</option>{/each}
			</select>
			<button>Hinzufügen</button>
		</form>
	{:else if data.officer && total && data.roster && active}
		<form
			method="POST"
			action="?/removeMany"
			use:enhance
			class="bulk"
			onsubmit={(e) => {
				if (!window.confirm(`Diese ${plural(total)} aus dem Roster „${data.roster?.name}“ entfernen?`)) e.preventDefault();
			}}
		>
			<input type="hidden" name="rosterId" value={data.roster.id} />
			{#each data.rows as c (c.id)}<input type="hidden" name="characterId" value={c.id} />{/each}
			<button class="secondary small">Diese {plural(total)} aus dem Roster entfernen</button>
		</form>
	{/if}
</div>
{#if form?.bulk}
	<p class="notice ok" role="status">
		{#if form.bulk.kind === 'add'}
			{form.bulk.count ? `${plural(form.bulk.count)} hinzugefügt` : 'Kein Charakter hinzugefügt'} zum Roster
			<a href="/roster?equipe={form.bulk.rosterId}">{form.bulk.rosterName}</a>{form.bulk.skipped ? ` (${plural(form.bulk.skipped)} schon darin)` : ''}.
		{:else}
			{plural(form.bulk.count)} aus dem Roster {form.bulk.rosterName} entfernt.
		{/if}
	</p>
{/if}
{#if form?.bulkError}<p class="notice bad">{form.bulkError}</p>{/if}

{#if total === 0 && !pending.length}
	<p class="empty">
		{data.roster && data.officer && !active ? 'Dieser Roster ist leer: Füge über das Menü oben Charaktere hinzu.' : 'Kein Charakter passt zu diesen Filtern.'}
	</p>
{:else}
	<div class="card table-wrap">
		<table>
			<thead>
				<tr>
					{#each COLUMNS as col (col.key)}
						<th aria-sort={ariaSort(col.key)}>
							<button type="button" class="sort" onclick={() => sortBy(col)} title="Sortieren nach {col.label.toLowerCase()}">
								{col.label}<span class="arrow" aria-hidden="true">{sort?.key === col.key ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}</span>
							</button>
						</th>
					{/each}
					{#if data.roster && data.officer}<th><span class="visually-hidden">Aktionen</span></th>{/if}
				</tr>
			</thead>
			<tbody>
				{#each rows as c (c.id)}
					<tr>
						<td>
							<div class="perso">
								<ClassEmblem {cfg} classId={c.class} role={c.role} size={38} />
								<span class="name"><strong class="class-ink" style:--c={classColor(cfg, c.class)}>{c.name}</strong>{#if c.surname}{' '}<span class="muted">{c.surname}</span>{/if}<ArmoryLink href={armoryHref(cfg, c)} name={c.name} /></span>
								<span class="tags">
									{#if c.isMain}<span class="badge main">Main</span>{:else}<span class="muted small">Twink von {c.mainName ?? '?'}</span>{/if}
									<GameBadge character={c} importAt={data.gameImportAt} />
								</span>
								{@render gameNotes(c.game)}
							</div>
						</td>
						<td><a class="player" href="/joueurs/{c.playerId}">{#each c.player.split('/') as part, i (i)}{#if i}/<wbr />{/if}{part}{/each}</a></td>
						<td>
							<span class="spec">
								<span class="mark" style:color="var(--r-{c.role})" title={ROLE_LABELS[c.role]}><Glyph name={ROLE_ICONS[c.role]} size={15} /></span>
								{specRole(cfg, c.class, c.spec, c.role)}
							</span>
							{#if c.spec2 || c.role2}<span class="muted small second">auch {specRole(cfg, c.class, c.spec2, c.role2)}</span>{/if}
						</td>
						<td class="num">{c.level}</td>
						<td>{raceName(cfg, c.race)}</td>
						<td><InterestBadges pve={c.pve} pvp={c.pvp} compact /></td>
						<td class="muted small profs" title={c.recipes ?? undefined}>
							{#each primaryProfessions(c) as p (p.id)}<span>{professionNames(cfg, [p])}</span>{/each}
							{#if secondaryProfessions(c).length}
								{@const sec = secondaryProfessions(c)}
								<span class="secondary" title={professionNames(cfg, sec)}>+ {sec.length} Nebenberuf{sec.length > 1 ? 'e' : ''}</span>
							{/if}
						</td>
						{#if data.roster && data.officer}
							<td>
								<form method="POST" action="?/remove" use:enhance>
									<input type="hidden" name="rosterId" value={data.roster.id} />
									<input type="hidden" name="characterId" value={c.id} />
									<button class="secondary small" title="Aus {data.roster.name} entfernen">Entfernen</button>
								</form>
							</td>
						{/if}
					</tr>
				{/each}
				{#each pending as m (m.name)}
					<tr class="arsenal">
						<td>
							<div class="perso">
								{#if m.classId}<ClassEmblem {cfg} classId={m.classId} size={38} />{/if}
								<span class="name"
									><strong class="class-ink" style:--c={m.classId ? classColor(cfg, m.classId) : null}>{m.name}</strong
									>{#if cfg.armoryRegion}<ArmoryLink href={armoryUrl(cfg.armoryRegion, m.name, null)} name={m.name} />{/if}</span
								>
								<span class="tags"
									><GameBadge character={NO_SHEET} importAt={null} armoryOnly />{#if m.twinkOf}<span class="muted small"
											>Twink von {#if m.twinkOf.playerId}<a href="/joueurs/{m.twinkOf.playerId}">{m.twinkOf.name}</a>{:else}{m.twinkOf.name}{/if}</span
										>{/if}</span
								>
								{@render gameNotes(m.game)}
							</div>
						</td>
						<td class="muted small">{m.rank ?? '—'}</td>
						<td>
							{m.spec ?? (m.classId ? className(cfg, m.classId) : '—')}
							{#if m.itemLevel}<span class="muted small second">Gegenstandsstufe {m.itemLevel}</span>{/if}
						</td>
						<td class="num">{m.level}</td>
						<td>{m.race ?? '—'}</td>
						<td class="muted small">{#if m.lastLogin}online {since(m.lastLogin)}{/if}</td>
						<td class="muted small profs">
							{#each pendingProfessions(m, false) as p (p)}<span>{p}</span>{/each}
							{#if pendingProfessions(m, true).length}
								{@const sec = pendingProfessions(m, true)}
								<span class="secondary" title={sec.join(', ')}>+ {sec.length} Nebenberuf{sec.length > 1 ? 'e' : ''}</span>
							{/if}
						</td>
						{#if data.roster && data.officer}<td></td>{/if}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>

	<!-- Téléphone : une carte par perso, plus lisible qu'un tableau à faire défiler. -->
	<div class="mobile">
		<label class="mobile-sort">
			Sortieren nach
			<select value={sort?.key ?? ''} onchange={(e) => sortByKey(e.currentTarget.value)}>
				<option value="">Klasse</option>
				{#each COLUMNS.filter((k) => k.key !== 'classe') as col (col.key)}<option value={col.key}>{col.label}</option>{/each}
			</select>
		</label>
		<ul class="cards">
			{#each rows as c (c.id)}
				<li>
					<div class="c-top">
						<ClassEmblem {cfg} classId={c.class} role={c.role} size={40} />
						<div class="c-id">
							<span class="name"><strong class="class-ink" style:--c={classColor(cfg, c.class)}>{c.name}</strong>{#if c.surname}{' '}<span class="muted">{c.surname}</span>{/if}<ArmoryLink href={armoryHref(cfg, c)} name={c.name} /></span>
							<span class="muted small">{className(cfg, c.class)} · {specRole(cfg, c.class, c.spec, c.role)}</span>
						</div>
						<span class="muted small num">St. {c.level}</span>
					</div>
					<div class="tags">
						{#if c.isMain}<span class="badge main">Main</span>{:else}<span class="muted small">Twink von {c.mainName ?? '?'}</span>{/if}
						<GameBadge character={c} importAt={data.gameImportAt} />
						<InterestBadges pve={c.pve} pvp={c.pvp} compact />
					</div>
					{@render gameNotes(c.game)}
					<p class="muted small">
						<a class="player" href="/joueurs/{c.playerId}">{c.player}</a>{#if c.race}{' · '}{raceName(cfg, c.race)}{/if}{#if c.spec2 || c.role2}{' · '}auch {specRole(cfg, c.class, c.spec2, c.role2)}{/if}
					</p>
					{#if c.professions.length}<p class="small">{professionNames(cfg, c.professions)}</p>{/if}
					{#if data.roster && data.officer}
						<form method="POST" action="?/remove" use:enhance>
							<input type="hidden" name="rosterId" value={data.roster.id} />
							<input type="hidden" name="characterId" value={c.id} />
							<button class="secondary small">Aus {data.roster.name} entfernen</button>
						</form>
					{/if}
				</li>
			{/each}
			{#each pending as m (m.name)}
				<li class="arsenal">
					<div class="c-top">
						{#if m.classId}<ClassEmblem {cfg} classId={m.classId} size={40} />{/if}
						<div class="c-id">
							<span class="name"
								><strong class="class-ink" style:--c={m.classId ? classColor(cfg, m.classId) : null}>{m.name}</strong
								>{#if cfg.armoryRegion}<ArmoryLink href={armoryUrl(cfg.armoryRegion, m.name, null)} name={m.name} />{/if}</span
							>
							<span class="muted small">{m.classId ? className(cfg, m.classId) : ''}{m.spec ? ` · ${m.spec}` : ''}{m.itemLevel ? ` · Gegenstandsstufe ${m.itemLevel}` : ''}</span>
						</div>
						<span class="muted small num">St. {m.level}</span>
					</div>
					<div class="tags">
						<GameBadge character={NO_SHEET} importAt={null} armoryOnly />
						{#if m.twinkOf}<span class="muted small">Twink von {#if m.twinkOf.playerId}<a href="/joueurs/{m.twinkOf.playerId}">{m.twinkOf.name}</a>{:else}{m.twinkOf.name}{/if}</span>{/if}
					</div>
					{@render gameNotes(m.game)}
					<p class="muted small">{m.rank ?? ''}{m.race ? ` · ${m.race}` : ''}{m.lastLogin ? ` · online ${since(m.lastLogin)}` : ''}</p>
					{#if m.professions.length}<p class="small">{m.professions.map((p) => (p.skill ? `${p.name} ${p.skill}` : p.name)).join(', ')}</p>{/if}
				</li>
			{/each}
		</ul>
	</div>
{/if}


<style>
	.arsenal {
		opacity: 0.85;
	}
	.tabs {
		margin-top: 1.25rem;
	}
	.private {
		display: inline-flex;
		color: var(--muted);
	}
	.roster-head {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
		margin-bottom: 2rem;
		padding-bottom: 1.5rem;
		border-bottom: 1px solid var(--border);
	}
	.roster-head h2 {
		margin: 0;
	}
	.roster-head p {
		margin: 0.25rem 0 0;
	}
	.add select {
		width: auto;
		max-width: 22rem;
	}
	.many {
		flex-basis: 100%;
		text-align: right;
		font-size: 0.9375rem;
	}
	.list-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}
	.list-head p {
		margin: 0;
	}
	.bulk {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}
	.bulk label {
		margin: 0;
		color: var(--text);
		font-weight: 400;
	}
	.bulk select {
		width: auto;
		min-height: 38px;
		padding-block: 0.25rem;
	}
	.picker {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 0.75rem;
	}
	.role {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		padding: 0.875rem 1rem;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
		color: var(--text);
		text-decoration: none;
		transition: border-color 0.15s, box-shadow 0.15s;
	}
	.role:hover {
		border-color: color-mix(in oklab, var(--accent) 45%, var(--border));
	}
	.role.on {
		border-color: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
	}
	.mark {
		display: inline-flex;
	}
	.r-name {
		font-weight: 500;
	}
	.r-n {
		display: flex;
		align-items: baseline;
		gap: 0.25rem;
		margin-left: auto;
	}
	.r-n .serif {
		font-size: 1.625rem;
		line-height: 1;
	}
	.classes {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
		margin-top: 1rem;
	}
	.classes a {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.375rem 0.625rem;
		border-radius: 999px;
		color: var(--text);
		font-size: 0.9375rem;
		text-decoration: none;
		transition: background 0.15s;
	}
	.classes a:hover {
		background: var(--tint);
	}
	.classes a.on {
		background: var(--tint);
		box-shadow: inset 0 0 0 1px var(--accent);
	}
	.classes a.none {
		color: var(--muted);
	}
	.refine {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		margin-top: 1rem;
		padding-block: 1rem;
		border-block: 1px solid var(--border);
	}
	.refine select {
		width: auto;
		min-height: 38px;
		padding-block: 0.25rem;
		font-size: 0.9375rem;
	}
	.refine .level {
		width: 7rem;
		min-height: 38px;
	}
	.check {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		margin: 0;
		color: var(--text);
		font-size: 0.9375rem;
		font-weight: 400;
	}
	.list-head {
		margin: 1.75rem 0 0.75rem;
	}
	.list-head strong {
		color: var(--text);
	}
	.table-wrap {
		padding: 0.5rem;
	}
	/* Des marges serrées, et le texte peut passer à la ligne : le tableau tient dans la page au lieu de
	   déborder (noms longs, badges « pas trouvé en jeu », spé secondaire…). Les nombres restent sur une ligne. */
	.table-wrap :is(th, td) {
		padding-inline: 0.5rem;
	}
	.table-wrap td {
		white-space: normal;
	}
	.table-wrap td.num {
		white-space: nowrap;
	}
	.perso {
		display: grid;
		grid-template-columns: auto 1fr;
		align-items: center;
		gap: 0.125rem 0.625rem;
	}
	.perso > :global(:first-child) {
		grid-row: span 2;
	}
	.name strong {
		font-weight: 600;
	}
	.gnotes {
		grid-column: 2;
		display: flex;
		flex-wrap: wrap;
		gap: 0.1rem 0.6rem;
		max-width: 32rem;
		overflow-wrap: anywhere;
	}
	.gnotes .officer {
		color: var(--gold, #e8c26a);
	}
	.tags {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.375rem;
	}
	.spec {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
	}
	.second {
		display: block;
	}
	.player {
		color: var(--text);
	}
	/* Pseudos à rallonge (« Artémis/christcosmik/néfélion ») : coupés où il faut plutôt que d'élargir la colonne. */
	.table-wrap .player,
	.table-wrap .name {
		overflow-wrap: anywhere;
	}
	/* Un métier principal par ligne (deux au plus), puis le résumé des secondaires. */
	.profs {
		min-width: 9rem;
	}
	.profs span {
		display: block;
		white-space: nowrap;
	}
	.profs .secondary {
		color: color-mix(in srgb, var(--muted) 80%, transparent);
		cursor: help;
	}
	button.sort {
		all: unset;
		cursor: pointer;
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		color: inherit;
		font: inherit;
	}
	button.sort:hover,
	th[aria-sort] button.sort {
		color: var(--text);
	}
	button.sort:focus-visible {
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
	.mobile {
		display: none;
	}
	.mobile-sort {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-bottom: 0.75rem;
		white-space: nowrap;
	}
	.mobile-sort select {
		min-height: 38px;
		padding-block: 0.25rem;
	}
	.cards {
		list-style: none;
		display: grid;
		gap: 0.75rem;
		margin: 0;
		padding: 0;
	}
	.cards li {
		display: grid;
		gap: 0.5rem;
		padding: 1rem 1.125rem;
		border-radius: var(--radius);
		background: var(--surface);
		box-shadow: var(--shadow);
	}
	.cards p {
		margin: 0;
	}
	.c-top {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}
	.c-id {
		flex: 1;
		display: grid;
		min-width: 0;
		line-height: 1.3;
	}
	.cards .tags {
		flex-wrap: wrap;
	}
	@media (max-width: 760px) {
		.table-wrap {
			display: none;
		}
		.mobile {
			display: block;
		}
		.picker {
			grid-template-columns: 1fr 1fr;
		}
		.refine select {
			flex: 1 1 42%;
		}
	}
</style>
