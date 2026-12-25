<script lang="ts">
	import { LOCALE } from '$lib/lang';
	import { ACTIVITY_COLORS, ACTIVITY_PLURALS, ACTIVITY_STATUSES, activityHint } from '$lib/activity';
	import Donut from '$lib/components/Donut.svelte';
	import Glyph from '$lib/components/Glyph.svelte';
	import RoleBar from '$lib/components/RoleBar.svelte';
	import { className, classColor } from '$lib/labels';
	import { AXIS_LABELS } from '$lib/interests';
	import { ROLES, ROLE_ICONS, ROLE_LABELS, type Role } from '$lib/roles';

	let { data } = $props();
	const cfg = $derived(data.config);
	const s = $derived(data.stats);

	const roleCounts = $derived(Object.fromEntries(ROLES.map((r) => [r, s.roles.find((x) => x.role === r)?.mains ?? 0])) as Record<Role, number>);
	const dayFormat = new Intl.DateTimeFormat(LOCALE.bcp47, { dateStyle: 'medium' });
	const pct = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);

	// Classes triées de la plus jouée à la moins jouée : les manques finissent en bas.
	const classes = $derived([...s.classes].sort((a, b) => b.mains - a.mains || b.rerolls - a.rerolls));
	const maxClass = $derived(Math.max(1, ...s.classes.map((c) => c.mains + c.rerolls + c.arsenal)));
	const hasArsenal = $derived(s.totals.arsenal > 0);
	const canPlay = (classId: string, role: string) =>
		cfg.classes.find((c) => c.id === classId)?.specs.some((sp) => (sp.roles as readonly string[]).includes(role)) ?? false;
	const professionName = (id: string) => cfg.professions.find((p) => p.id === id)?.name ?? id;
	const maxLevelBand = $derived(Math.max(1, ...s.levels.map((l) => l.mains + l.arsenal)));
	const nearMaxCount = $derived(s.nearMax.reduce((n, l) => n + l.mains.length, 0));

	let copied = $state(false);
	async function copyMentions() {
		await navigator.clipboard.writeText(s.incomplete.map((p) => `<@${p.id}>`).join(' '));
		copied = true;
		setTimeout(() => (copied = false), 2500);
	}
</script>

<div class="page-head">
	<div>
		<h1>Statistiken</h1>
		<p class="sub">
			Die Mains zählen für die Aufstellung, alle Charaktere für die Berufe. Nur Spieler, die noch Zugriff auf die
			Seite haben, werden gezählt. <span class="ars">✖</span> Gildenmitglieder ohne Eintrag auf der Seite zählen mit
			den Angaben aus dem Arsenal, getrennt ausgewiesen.
		</p>
	</div>
</div>

<section class="figures">
	<div><strong class="serif num">{s.totals.members}</strong><span>Mitglieder</span></div>
	<div><strong class="serif num">{s.totals.withCharacters}</strong><span>mit mindestens einem Charakter</span></div>
	<div><strong class="serif num">{s.totals.characters}</strong><span>Charaktere, davon {s.totals.mains} Mains</span></div>
	<div><strong class="serif num">{s.totals.maxLevel}</strong><span>Mains auf Stufe {cfg.maxLevel}</span></div>
	{#if hasArsenal}
		<div>
			<strong class="serif num ars">{s.totals.arsenal}</strong><span>nur im Arsenal (noch ohne Eintrag), davon {s.totals.arsenalMaxLevel} auf Stufe {cfg.maxLevel}</span>
		</div>
	{/if}
</section>

<!-- Page longue : accès direct aux sections. -->
<nav class="seg jump" aria-label="Abschnitte">
	<a href="#composition">Aufstellung</a>
	<a href="#classes">Klassen</a>
	<a href="#metiers">Berufe</a>
	<a href="#activite">Aktivität</a>
</nav>

<div class="grid" id="composition">
	<section class="card">
		<h2>Rollen der Mains</h2>
		<RoleBar counts={roleCounts} />
		<div class="table-wrap">
			<table class="compact">
				<thead>
					<tr><th>Rolle</th><th class="num">Mains</th><th class="num" title="Mains, die mit ihrer Zweitspezialisierung in diese Rolle wechseln können">+ Zweitspezialisierung</th><th class="num">Twinks</th>{#if hasArsenal}<th class="num ars" title="Gildenmitglieder ohne Eintrag, Rolle nach ihrer Spezialisierung im Arsenal">✖ Arsenal</th>{/if}</tr>
				</thead>
				<tbody>
					{#each s.roles as r (r.role)}
						<tr>
							<td><span class="cls"><span class="mark" style:color="var(--r-{r.role})"><Glyph name={ROLE_ICONS[r.role]} size={15} /></span>{ROLE_LABELS[r.role]}</span>{#if r.wanted}{' '}<span class="badge wanted">gesucht</span>{/if}</td>
							<td class="num">{r.mains}</td>
							<td class="num">{r.offspec || '·'}</td>
							<td class="num">{r.rerolls || '·'}</td>
							{#if hasArsenal}<td class="num ars">{r.arsenal || '·'}</td>{/if}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>

	<section class="card">
		<h2>Stufen der Mains</h2>
		{#each s.levels as l (l.label)}
			<div class="bar">
				<span>{l.label}</span>
				<span class="track"
					><span class="fill" style:width="{(l.mains / maxLevelBand) * 100}%"></span><span class="fill ars-fill" style:width="{(l.arsenal / maxLevelBand) * 100}%"></span></span
				>
				<span class="count">{l.mains}{#if l.arsenal}{' '}<span class="ars">+{l.arsenal}</span>{/if}</span>
			</div>
		{/each}
		{#if nearMaxCount}
			<details class="near">
				<summary>Stufe für Stufe, von {s.nearMax.at(-1)?.level} bis {s.nearMax[0]?.level} ({nearMaxCount})</summary>
				<ul class="levels">
					{#each s.nearMax.filter((n) => n.mains.length) as n (n.level)}
						<li>
							<span class="lvl">{n.level}</span>
							<span class="count">{n.mains.length}</span>
							<span class="names">
								{#each n.mains as m, i (m.id)}{#if i}{', '}{/if}<a href="/joueurs/{m.userId}"><span class="dot" style:--c={classColor(cfg, m.class)}></span>{m.name}</a>{/each}
							</span>
						</li>
					{/each}
				</ul>
			</details>
		{/if}
		<h2 class="spaced">Interessen der Mains</h2>
		{#each s.interests as i (i.axis)}
			{@const total = i.competitive + i.casual + i.none}
			<div class="interest">
				<span>{AXIS_LABELS[i.axis]}</span>
				<span class="stack" title="Kompetitiv {i.competitive}, entspannt {i.casual}, nicht angegeben {i.none}">
					<span class="seg competitive" style:width="{pct(i.competitive, total)}%"></span>
					<span class="seg casual" style:width="{pct(i.casual, total)}%"></span>
				</span>
				<span class="muted small">{i.competitive} kompetitiv · {i.casual} entspannt</span>
			</div>
		{/each}
	</section>
</div>

<section class="card" id="classes">
	<h2>Klassen</h2>
	<p class="muted small">
		Mains pro Rolle; ein Strich zeigt eine Rolle, die die Klasse nicht übernehmen kann. Voller Balken: Mains, heller Balken:
		Twinks, gestreifter Balken: <span class="ars">✖</span> nur im Arsenal.
	</p>
	<div class="table-wrap">
		<table>
			<thead>
				<tr>
					<th>Klasse</th>
					{#each ROLES as r (r)}<th class="num"><span class="cls"><span class="mark" style:color="var(--r-{r})"><Glyph name={ROLE_ICONS[r]} size={14} /></span>{ROLE_LABELS[r]}</span></th>{/each}
					<th class="wide">Mains und Twinks</th>
				</tr>
			</thead>
			<tbody>
				{#each classes as c (c.id)}
					<tr class:empty={!c.mains}>
						<td>
							<span class="cls"><span class="dot" style:--c={classColor(cfg, c.id)}></span>{className(cfg, c.id)}</span>
							{#if c.wanted}{' '}<span class="badge wanted">gesucht</span>{/if}
						</td>
						{#each ROLES as r (r)}
							<td class="num">
								{canPlay(c.id, r) ? c.byRole[r] || '·' : '–'}{#if c.arsenalByRole[r]}{' '}<span class="ars small">+{c.arsenalByRole[r]}</span>{/if}
							</td>
						{/each}
						<td class="wide">
							<div class="class-bar">
								<span class="track">
									<span class="fill" style:width="{(c.mains / maxClass) * 100}%" style:background={classColor(cfg, c.id)}></span>
									<span class="fill alt" style:width="{(c.rerolls / maxClass) * 100}%" style:background={classColor(cfg, c.id)}></span>
									<span class="fill ars-fill" style:width="{(c.arsenal / maxClass) * 100}%" style:--c={classColor(cfg, c.id)}></span>
								</span>
								<span class="count"
									>{c.mains}{#if c.rerolls}{' '}<span class="muted">+{c.rerolls}</span>{/if}{#if c.arsenal}{' '}<span class="ars">+{c.arsenal}</span>{/if}</span
								>
							</div>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	{#if classes.some((c) => !c.mains && !c.arsenal)}
		<p class="warn small">
			Kein Main:
			{classes
				.filter((c) => !c.mains && !c.arsenal)
				.map((c) => className(cfg, c.id))
				.join(', ')}.
		</p>
	{/if}
</section>

<section class="card" id="metiers">
	<h2>Berufe</h2>
	<p class="muted small">
		Alle Charaktere, Twinks inklusive. Die Stufe ist nur bekannt, wenn sie im Eintrag steht oder aus dem Spiel importiert wurde.
		{#if hasArsenal}<span class="ars">✖</span> Mitglieder ohne Eintrag mit ihren Berufen laut Battle.net.{/if}
	</p>
	<div class="table-wrap">
		<table>
			<thead>
				<tr><th>Beruf</th><th class="num">Charaktere</th><th class="num">Höchste Stufe</th><th>Am weitesten</th></tr>
			</thead>
			<tbody>
				{#each s.professions as p (p.id)}
					<tr class:secondary-start={p.secondary && !s.professions[s.professions.indexOf(p) - 1]?.secondary}>
						<td>{professionName(p.id)}{#if p.secondary}{' '}<span class="muted small">Nebenberuf</span>{/if}</td>
						<td class="num">
							{#if p.count}{p.count - p.arsenal}{#if p.arsenal}{' '}<span class="ars">+{p.arsenal}</span>{/if}{:else}<span class="warn">niemand</span>{/if}
						</td>
						<td class="num">{p.best ?? '·'}</td>
						<td class="holders">
							{#each p.top as h, i (h.key)}{#if i}{', '}{/if}{#if h.userId}<a href="/joueurs/{h.userId}">{h.name}</a>{:else}<span class="ars" title="nur im Arsenal">{h.name}</span>{/if}{#if h.level}{' '}<span class="muted">{h.level}</span>{/if}{/each}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</section>

<div class="grid" id="activite">
	<section class="card">
		<h2>Aktivität im Spiel</h2>
		<Donut
			label="Letzte Anmeldung im Spiel"
			parts={ACTIVITY_STATUSES.map((st) => ({ label: `${ACTIVITY_PLURALS[st]} (${activityHint(st, s.activity.thresholds)})`, value: s.activity.counts[st], color: ACTIVITY_COLORS[st] }))}
		/>
		<p class="muted small">Spieler eingestuft nach ihrem zuletzt im Spiel gesehenen Charakter. <a href="/admin">Zur Liste</a>, dort werden auch die Schwellen eingestellt.</p>
		{#if s.activity.seenInGame !== null}
			<p class="muted small">{s.activity.seenInGame} von {s.totals.mains} Mains beim letzten Spielimport im Gildenverzeichnis gefunden.</p>
		{/if}
		{#if s.activity.inactive.length}
			<details>
				<summary>Seit über {s.activity.thresholds.quietDays} Tagen nicht im Spiel gesehen ({s.activity.inactive.length})</summary>
				<ul class="people">
					{#each s.activity.inactive as u (u.id)}
						<li>
							<a href="/joueurs/{u.id}">{u.displayName}</a>
							{#if u.lastInGame}<span class="muted small">{dayFormat.format(u.lastInGame)}</span>{/if}
						</li>
					{/each}
				</ul>
			</details>
		{/if}
	</section>

	{#if s.activity.game}
		<section class="card">
			<h2>Aktivität im Spiel</h2>
			<Donut
				label="Zuletzt online (Arsenal)"
				parts={[
					{ label: 'Diese Woche', value: s.activity.game.week, color: 'var(--good)' },
					{ label: 'Diesen Monat', value: s.activity.game.month, color: 'var(--warn)' },
					{ label: 'Über 30 Tage oder unbekannt', value: s.activity.game.older, color: 'color-mix(in srgb, var(--muted) 55%, var(--bg))' }
				]}
			/>
			<p class="muted small">Alle Gildenmitglieder im Spiel, mit oder ohne Eintrag auf der Seite; laut Arsenal, alle 3 Stunden über Battle.net.</p>
		</section>
	{/if}

	<section class="card">
		<h2>Zu vervollständigende Einträge</h2>
		{#if s.incomplete.length}
			<div class="row">
				<button class="secondary" onclick={copyMentions}>{copied ? 'Erwähnungen kopiert ✔' : 'Erwähnungen kopieren'}</button>
				<span class="muted small">{s.incomplete.length} {s.incomplete.length > 1 ? 'Spieler' : 'Spieler'}, per Discord-Nachricht zu erinnern.</span>
			</div>
			<ul class="people">
				{#each s.incomplete as p (p.id)}
					<li>
						<a href="/joueurs/{p.id}">{p.displayName}</a>
						<span class="muted small">{p.missing.join(', ')}</span>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="muted">Alle Einträge sind vollständig.</p>
		{/if}
	</section>
</div>

<style>
	.ars {
		color: var(--danger);
	}
	.fill.ars-fill {
		background: repeating-linear-gradient(135deg, var(--c, var(--danger)) 0 4px, transparent 4px 7px);
		opacity: 0.7;
	}
	h2 {
		margin: 0 0 0.75rem;
		font-size: 1.25rem;
	}
	.jump {
		margin-bottom: 2rem;
	}
	.mark {
		display: inline-flex;
	}
	[id] {
		scroll-margin-top: 96px;
	}
	.spaced {
		margin-top: 1.5rem;
	}
	section.card {
		margin-bottom: 1.5rem;
		display: grid;
		gap: 0.75rem;
		align-content: start;
	}
	section.card h2,
	section.card p {
		margin: 0;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
		gap: 0 1.5rem;
	}
	.figures {
		display: flex;
		flex-wrap: wrap;
		gap: 1.5rem 3.5rem;
		margin-bottom: 2rem;
	}
	.figures div {
		display: flex;
		flex-direction: column;
	}
	.figures strong {
		font-size: 3rem;
		line-height: 1;
	}
	.figures span {
		color: var(--muted);
		font-size: 0.9rem;
	}
	.small {
		font-size: 0.85rem;
	}
	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.compact th,
	.compact td {
		padding: 0.35rem 0.5rem;
	}
	.wide {
		width: 40%;
		min-width: 10rem;
	}
	tr.empty td:first-child {
		opacity: 0.75;
	}
	tr.secondary-start td {
		border-top: 2px solid var(--border);
	}
	.badge.wanted {
		background: color-mix(in oklab, var(--good) 11%, var(--bg));
		color: var(--good);
	}
	.warn {
		color: var(--warn);
	}
	.bar,
	.interest {
		display: grid;
		grid-template-columns: 3.5rem 1fr auto;
		align-items: center;
		gap: 0.6rem;
		font-size: 0.9rem;
	}
	.track,
	.stack {
		display: flex;
		height: 0.6rem;
		border-radius: 999px;
		background: var(--surface-2);
		overflow: hidden;
	}
	.fill {
		display: block;
		height: 100%;
		background: var(--accent);
	}
	.fill.alt {
		opacity: 0.35;
	}
	.count {
		min-width: 2rem;
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.class-bar {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: center;
		gap: 0.6rem;
	}
	.seg {
		height: 100%;
	}
	.seg.competitive {
		background: var(--accent);
	}
	.seg.casual {
		background: color-mix(in srgb, var(--accent) 40%, var(--surface-2));
	}
	.holders {
		white-space: normal;
		min-width: 14rem;
	}
	.people {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.35rem;
	}
	.people li {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 0.6rem;
		align-items: baseline;
	}
	.near {
		margin-top: 0.75rem;
		font-size: 0.9rem;
	}
	.levels {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.4rem;
	}
	.levels li {
		display: grid;
		grid-template-columns: 2rem 1.5rem 1fr;
		gap: 0.6rem;
		align-items: baseline;
	}
	.lvl {
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.levels .count {
		min-width: 0;
		color: var(--muted);
	}
	.names a {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
	}
	details summary {
		cursor: pointer;
		color: var(--muted);
	}
	details[open] summary {
		margin-bottom: 0.5rem;
	}
</style>
