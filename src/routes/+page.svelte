<script lang="ts">
	import AuctionSearch from '$lib/components/AuctionSearch.svelte';
	import { LOCALE } from '$lib/lang';
	import Crest from '$lib/components/Crest.svelte';
	import Glyph from '$lib/components/Glyph.svelte';
	import OutingIcon from '$lib/components/OutingIcon.svelte';
	import Horizon from '$lib/components/Horizon.svelte';
	import RoleBar from '$lib/components/RoleBar.svelte';
	import { GUILD_FACTION_LABELS } from '$lib/game/forever';
	import { AMBITION_ICONS, AMBITION_LABELS } from '$lib/guild';
	import { richText } from '$lib/format';
	import { NEED_SLOTS, needGroups } from '$lib/recruitment-needs';

	let { data } = $props();
	const cfg = $derived(data.config);
	const guild = $derived(cfg.guild);
	const profile = $derived(data.profile);
	const recruitment = $derived(profile?.recruitment);
	const classById = (id: string) => cfg.classes.find((c) => c.id === id);
	// Besoins du recrutement, limités aux classes jouables dans la faction de la guilde.
	const playableIds = $derived(cfg.classes.map((c) => c.id));
	const wantedHigh = $derived(recruitment ? needGroups(recruitment.needs, 'high', playableIds) : []);
	const wantedOpen = $derived(recruitment ? needGroups(recruitment.needs, 'open', playableIds) : []);
	// Tout ce qui n'est pas prioritaire est ouvert : inutile de tout lister.
	const allOpen = $derived(
		recruitment ? NEED_SLOTS.filter((s) => playableIds.includes(s.classId)).every((s) => recruitment.needs[s.key]) && wantedOpen.length > 0 : false
	);
	const presentClasses = $derived(cfg.classes.filter((c) => data.stats?.byClass[c.id]));
	const member = $derived(data.user);
	const next = $derived(data.nextOuting);
	const pollDate = $derived(new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: data.timezone }));
	const nextDate = $derived(
		new Intl.DateTimeFormat(LOCALE.bcp47, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: data.timezone })
	);
</script>

<section class="hero" class:compact={member}>
	{#if guild.bannerUrl}<img class="ban" src={guild.bannerUrl} alt="" />{:else}<Horizon />{/if}
	<div class="hero-in">
		{#if member}
			<div class="greet">
				<p class="eyebrow">{guild.name}</p>
				<h1>Willkommen zurück, {member.displayName}.</h1>
				<p class="tagline">Halte deinen Eintrag aktuell, damit die Offiziere die Termine besser planen können.</p>
				<div class="cta">
					<a class="button" href="/persos">Meine Charaktere</a>
					<a class="button secondary" href="/roster">Roster</a>
				</div>
			</div>
			{#if next}
				<a class="card next" href="/sorties/{next.id}">
					<span class="eyebrow">Nächster Termin · <span class="date">{nextDate.format(next.startTime * 1000)}</span></span>
					<span class="next-head">
						<OutingIcon activity={next.type?.activity} size={44} />
						<span class="serif next-title">{next.title}</span>
					</span>
					{#if next.signUpCount !== null}<span class="muted small">{next.signUpCount} {next.signUpCount > 1 ? 'Anmeldungen' : 'Anmeldung'}{#if next.leaderName}{' · '}organisiert von {next.leaderName}{/if}</span>{/if}
					<span class="next-go">Aufstellung ansehen <Glyph name="arrow-right" size={16} /></span>
				</a>
			{:else}
				<a class="card next" href="/sorties">
					<span class="eyebrow">Termine</span>
					<span class="serif next-title">Zurzeit nichts geplant</span>
					<span class="next-go">Termine ansehen <Glyph name="arrow-right" size={16} /></span>
				</a>
			{/if}
		{:else}
			{#if guild.bannerTitle && guild.logoUrl}<div class="blazon"><Crest src={guild.logoUrl} size={150} /></div>{/if}
			<div>
				{#if guild.bannerTitle}
					<p class="eyebrow">{GUILD_FACTION_LABELS[guild.faction]} · World of Warcraft Forever</p>
				{/if}
				<!-- Si la bannière contient déjà le nom, le titre reste pour les lecteurs d'écran. -->
				<h1 class:hidden={!guild.bannerTitle}>{guild.name}</h1>
				{#if guild.tagline && guild.bannerTitle}<p class="tagline">{guild.tagline}</p>{/if}
				<div class="cta">
					{#if data.candidate}
						<a class="button" href="/candidature">Meine Bewerbung</a>
					{:else if recruitment?.open}
						<a class="button" href="/postuler">Bewerben</a>
					{/if}
					{#if profile?.discordInvite}
						<a class="button secondary" href={profile.discordInvite} target="_blank" rel="noopener"><Glyph name="message" size={17} /> Dem Discord beitreten</a>
					{/if}
				</div>
			</div>
		{/if}
	</div>
</section>

<div class="wrap">
	{#if member && data.hasPrices}
		<section class="card auction" aria-label="Auktionshaus">
			<p class="eyebrow">Auktionshaus</p>
			<AuctionSearch />
		</section>
	{/if}
	{#if member && data.guildNews}
		<section class="card guild-news" aria-label="Aus dem Gildenfenster">
			{#if data.guildNews.motd}
				<p class="eyebrow">Nachricht des Tages</p>
				<p class="motd">{data.guildNews.motd}</p>
			{/if}
			{#if data.guildNews.info}
				<details open={!data.guildNews.motd}>
					<summary class="eyebrow">Gildeninformationen</summary>
					<p class="info">{data.guildNews.info}</p>
				</details>
			{/if}
			<p class="muted small">Aus dem Spiel, Stand {new Date(data.guildNews.at).toLocaleString(LOCALE.bcp47, { dateStyle: 'short', timeStyle: 'short' })}</p>
		</section>
	{/if}
	{#each data.polls as p (p.id)}
		<section class="poll-band" class:done={p.answered} aria-label="Laufende Umfrage">
			<span class="poll-icon"><Glyph name="checks" size={22} /></span>
			<div class="poll-text">
				<p class="eyebrow">Laufende Umfrage{p.closesAt ? ` · bis ${pollDate.format(p.closesAt)}` : ''}</p>
				<p class="poll-title">{p.title}</p>
				{#if p.answered}<p class="muted small">Du hast geantwortet. Bis zum Ende kannst du deine Antwort noch ändern.</p>{/if}
			</div>
			{#if p.answered}
				<a class="button secondary" href="/sondages/{p.id}">{p.visibleResults ? 'Ergebnisse ansehen' : 'Antwort ändern'}</a>
			{:else}
				<a class="button" href="/sondages/{p.id}">Antworten</a>
			{/if}
		</section>
	{/each}
	{#if recruitment}
		<section class="recruit" aria-label="Rekrutierung">
			<div>
				{#if recruitment.open}
					<span class="badge good"><Glyph name="check" size={14} /> Rekrutierung offen</span>
				{:else}
					<span class="badge plain">Rekrutierung derzeit geschlossen</span>
				{/if}
				{#if recruitment.open && recruitment.text}
					<div class="prose recruit-text">{@html richText(recruitment.text)}</div>
				{:else if !recruitment.open}
					<p class="recruit-text muted">Du kannst trotzdem auf Discord vorbeischauen.</p>
				{/if}
			</div>
			{#each [{ level: 'high' as const, title: 'Bevorzugt gesucht', groups: wantedHigh }, { level: 'open' as const, title: wantedHigh.length ? 'Ebenfalls willkommen' : 'Gesuchte Spezialisierungen', groups: wantedOpen }] as col (col.level)}
				{#if recruitment.open && col.groups.length}
					<div>
						<p class="muted small">{col.title}</p>
						{#if col.level === 'open' && allOpen}
							<div class="chips"><span class="badge plain">{wantedHigh.length ? 'Alle anderen Klassen und Spezialisierungen' : 'Alle Klassen und Spezialisierungen'}</span></div>
						{:else}
							<ul class="wanted" class:high={col.level === 'high'}>
								{#each col.groups as g (g.classId)}
									{@const c = classById(g.classId)}
									{#if c}
										<li><span class="dot" style:--c={c.color}></span><strong>{c.name}</strong>{#if !g.all}<span class="muted"> · {g.specs.join(', ')}</span>{/if}</li>
									{/if}
								{/each}
							</ul>
						{/if}
					</div>
				{/if}
			{/each}
		</section>
	{/if}

	{#if profile?.description || profile?.schedule || profile?.ambitions.length}
		<section class="story">
			{#if profile?.description}
				<div class="prose lead">
					<h2>Wer sind wir?</h2>
					{@html richText(profile.description)}
				</div>
			{/if}
			<aside class="facts">
				{#if profile?.schedule}
					<h3>Spielzeiten und Rhythmus</h3>
					<div class="prose">{@html richText(profile.schedule)}</div>
				{/if}
				{#if profile?.ambitions.length}
					<h3>Was uns antreibt</h3>
					<ul>
						{#each profile.ambitions as a (a)}
							<li><span class="ic"><Glyph name={AMBITION_ICONS[a]} size={18} /></span>{AMBITION_LABELS[a]}</li>
						{/each}
					</ul>
				{/if}
			</aside>
		</section>
	{/if}

	{#if data.stats}
		<section class="figures">
			<h2>Die Gilde in Zahlen</h2>
			<div class="figures-grid">
				<div class="big"><strong class="serif num">{data.stats.players}</strong><span class="muted">registrierte Spieler</span></div>
				<div class="big"><strong class="serif num">{data.stats.characters}</strong><span class="muted">Charaktere</span></div>
				{#if data.stats.mains}
					<div class="roles">
						<p class="muted small">Rollen der Mains</p>
						<RoleBar counts={data.stats.byRole} />
					</div>
				{/if}
			</div>
			{#if presentClasses.length}
				<div class="classes">
					{#each presentClasses as c (c.id)}
						<span class="badge plain"><span class="dot" style:--c={c.color}></span>{c.name} <strong class="num">{data.stats.byClass[c.id]}</strong></span>
					{/each}
				</div>
			{/if}
		</section>
	{/if}
</div>

<style>
	.auction {
		display: grid;
		gap: 0.4rem;
		margin-bottom: 1.5rem;
	}
	.guild-news {
		display: grid;
		gap: 0.4rem;
		margin-bottom: 1.5rem;
	}
	.guild-news .motd {
		font-size: 1.1rem;
		margin: 0;
	}
	.guild-news .info {
		white-space: pre-line;
		margin: 0.4rem 0 0;
	}
	.guild-news summary {
		cursor: pointer;
	}
	.wrap {
		width: min(1160px, 100%);
		margin-inline: auto;
		padding-inline: 2rem;
	}
	/* Hauteur liée à la largeur : la bannière garde à peu près sa taille réelle au lieu d'être agrandie. */
	.hero {
		position: relative;
		height: clamp(560px, 44vw, 780px);
		overflow: hidden;
	}
	.hero.compact {
		height: 520px;
		min-height: 0;
	}
	.ban {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: 62% 30%;
	}
	.hero::after {
		content: '';
		position: absolute;
		inset: 0;
		background:
			linear-gradient(to bottom, rgb(10 5 3 / 0.72), transparent 17%),
			linear-gradient(to top, var(--bg) 0, color-mix(in srgb, var(--bg) 78%, transparent) 26%, transparent 58%),
			linear-gradient(to right, color-mix(in srgb, var(--bg) 70%, transparent), transparent 60%);
	}
	.hero.compact::after {
		background:
			linear-gradient(to bottom, rgb(10 5 3 / 0.72), transparent 24%),
			linear-gradient(to top, var(--bg) 0, color-mix(in srgb, var(--bg) 82%, transparent) 42%, transparent 82%),
			linear-gradient(to right, color-mix(in srgb, var(--bg) 78%, transparent), transparent 70%);
	}
	.hero-in {
		position: absolute;
		z-index: 2;
		inset: auto 0 2.5rem;
		width: min(1160px, 100%);
		margin-inline: auto;
		padding-inline: 2rem;
		display: flex;
		align-items: center;
		gap: 2rem;
	}
	.compact .hero-in {
		align-items: flex-end;
		justify-content: space-between;
	}
	.blazon {
		flex: none;
		animation: settle 0.5s ease-out;
	}
	@keyframes settle {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
	}
	.hero h1 {
		margin-top: 0.5rem;
		font-size: clamp(2.25rem, 5.1vw, 4.25rem);
		text-shadow: 0 2px 18px rgb(0 0 0 / 0.5);
	}
	.compact h1 {
		font-size: clamp(2rem, 4.2vw, 3.25rem);
	}
	.hero h1.hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	.tagline {
		margin: 0.75rem 0 0;
		max-width: 56ch;
		font-size: clamp(1.0625rem, 2vw, 1.3125rem);
	}
	.cta {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		margin-top: 1.25rem;
	}
	.cta :global(.secondary) {
		background: rgb(20 16 14 / 0.45);
	}
	.next {
		flex: none;
		display: grid;
		gap: 0.25rem;
		width: min(24rem, 40%);
		color: var(--text);
		text-decoration: none;
		background: color-mix(in srgb, var(--surface) 88%, transparent);
		backdrop-filter: blur(10px);
		transition: transform 0.15s;
	}
	.next:hover {
		transform: translateY(-2px);
	}
	.date {
		font-weight: 500;
	}
	.next-head {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}
	.next-title {
		font-size: 1.5rem;
		line-height: 1.2;
	}
	.next-go {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		margin-top: 0.5rem;
		color: var(--accent-ink);
		font-weight: 600;
	}
	.recruit {
		display: grid;
		grid-template-columns: 1.4fr 1fr 1fr;
		gap: 2.5rem;
		padding-block: 2.5rem;
		border-bottom: 1px solid var(--border);
	}
	.recruit p {
		margin: 0;
	}
	.recruit-text {
		margin-top: 0.75rem !important;
		max-width: 44ch;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 0.5rem;
	}
	.wanted {
		list-style: none;
		margin: 0.5rem 0 0;
		padding: 0;
		display: grid;
		gap: 0.35rem;
	}
	.wanted li {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 0 0.4rem;
	}
	.wanted.high strong {
		color: var(--accent-ink);
	}
	.story {
		display: grid;
		grid-template-columns: 1.7fr 1fr;
		gap: 4.5rem;
		padding-block: 5rem;
	}
	.story h2 {
		margin: 0 0 1.5rem;
	}
	.prose :global(p) {
		margin: 0 0 1rem;
	}
	.prose :global(p:last-child) {
		margin-bottom: 0;
	}
	.lead :global(p) {
		color: var(--muted);
	}
	/* Le premier paragraphe se lit comme une introduction. */
	.lead :global(p:first-of-type) {
		color: var(--text);
		font-family: var(--font-read);
		font-size: clamp(1.25rem, 2.2vw, 1.5rem);
		font-variation-settings: 'SOFT' 60, 'WONK' 0;
		line-height: 1.4;
		letter-spacing: -0.008em;
	}
	.facts h3 {
		margin: 0 0 0.75rem;
	}
	.facts h3:not(:first-child) {
		margin-top: 2.25rem;
	}
	.facts ul {
		list-style: none;
		display: grid;
		gap: 0.5rem;
		margin: 0;
		padding: 0;
	}
	.facts li {
		display: flex;
		align-items: center;
		gap: 0.625rem;
	}
	.ic {
		display: inline-flex;
		color: var(--accent-ink);
	}
	.figures {
		position: relative;
		padding-top: 3.5rem;
		border-top: 1px solid var(--border);
	}
	/* Gemme du blason posée sur la séparation. */
	.figures::before {
		content: '';
		position: absolute;
		top: -5px;
		left: 50%;
		width: 9px;
		height: 9px;
		transform: rotate(45deg);
		background: var(--accent);
		box-shadow: 0 0 0 4px var(--bg), 0 0 10px 3px color-mix(in srgb, var(--accent) 60%, transparent);
	}
	.figures h2 {
		margin: 0;
	}
	.figures-grid {
		display: grid;
		grid-template-columns: auto auto 1fr;
		gap: 4rem;
		align-items: end;
		margin-top: 2rem;
	}
	.big strong {
		display: block;
		font-size: 3.75rem;
		line-height: 1;
	}
	.roles p {
		margin: 0 0 0.75rem;
	}
	.classes {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 2rem;
	}
	@media (max-width: 860px) {
		.wrap,
		.hero-in {
			padding-inline: 1.25rem;
		}
		.hero {
			height: 640px;
		}
		.hero.compact {
			height: auto;
			min-height: 560px;
			display: flex;
			align-items: flex-end;
		}
		.ban {
			object-position: 72% 30%;
		}
		.hero-in {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.75rem;
			bottom: 1.5rem;
		}
		.compact .hero-in {
			position: relative;
			inset: auto;
			padding-block: 6rem 1.5rem;
			align-items: stretch;
			gap: 1.25rem;
		}
		.blazon :global(img) {
			width: 96px !important;
			height: 96px !important;
		}
		.next {
			width: 100%;
		}
		.recruit,
		.story {
			grid-template-columns: 1fr;
			gap: 2rem;
		}
		.story {
			padding-block: 3rem;
		}
		.figures-grid {
			grid-template-columns: 1fr 1fr;
			gap: 2rem;
		}
		.roles {
			grid-column: 1 / -1;
		}
	}
	.poll-band {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 1rem 1.25rem;
		margin-bottom: 1.5rem;
		padding: 1.125rem 1.5rem;
		border: 1px solid color-mix(in oklab, var(--gold) 55%, transparent);
		border-radius: var(--radius);
		background: color-mix(in oklab, var(--gold) 9%, var(--surface));
		box-shadow: var(--shadow);
	}
	.poll-band.done {
		border-color: var(--border);
		background: var(--surface);
		box-shadow: none;
	}
	.poll-icon {
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		flex: none;
		border-radius: 50%;
		background: color-mix(in oklab, var(--gold) 20%, transparent);
		color: var(--gold);
	}
	.done .poll-icon {
		background: var(--tint);
		color: var(--muted);
	}
	.poll-text {
		flex: 1 1 16rem;
		display: grid;
		gap: 0.125rem;
	}
	.poll-text p {
		margin: 0;
	}
	.poll-title {
		font-family: var(--font-read);
		font-size: 1.25rem;
		font-weight: 600;
	}
	@media (max-width: 560px) {
		.poll-band {
			padding: 1rem 1.125rem;
		}
		.poll-icon {
			display: none;
		}
	}
</style>
