<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { CLASSES, GUILD_FACTION_LABELS, SERVER_TYPE_INFO, type GuildFaction } from '$lib/game/forever';
	import { AMBITIONS, AMBITION_LABELS, DEFAULT_ACCENTS } from '$lib/guild';
	import { NEED_LABELS, NEED_SLOTS, needsFromLegacy, type Needs } from '$lib/recruitment-needs';

	interface Values {
		name?: string;
		faction?: string;
		serverType?: string | null;
		tagline?: string;
		description?: string;
		ambitions?: string[];
		schedule?: string;
		recruitment?: { open: boolean; needs?: Needs; classes: string[]; roles: string[]; text: string };
		accentColor?: string;
		timezone?: string;
		discordInvite?: string;
		publicStats?: boolean;
		bannerTitle?: boolean;
		logo?: string | null;
		banner?: string | null;
	}

	let {
		values = {},
		errors = {},
		submitLabel,
		timezones,
		action
	}: { values?: Values; errors?: Record<string, string>; submitLabel: string; timezones: string[]; action?: string } = $props();

	const initial = untrack(() => values);
	let faction = $state(initial.faction ?? '');
	let accent = $state(initial.accentColor ?? DEFAULT_ACCENTS.both);
	let recruiting = $state(initial.recruitment?.open ?? false);
	// Besoins par spé ; un profil d'avant ce réglage se lit depuis ses classes et rôles cochés.
	const saved: Needs = initial.recruitment?.needs ?? needsFromLegacy(initial.recruitment?.classes ?? [], initial.recruitment?.roles ?? []);
	let needs = $state<Record<string, string>>(Object.fromEntries(NEED_SLOTS.map((s) => [s.key, saved[s.key] ?? ''])));
	const setAll = (level: string) => {
		for (const s of NEED_SLOTS) needs[s.key] = level;
	};

	// Tant que la couleur est celle par défaut d'une faction, elle suit la faction choisie.
	function onFactionChange() {
		if (Object.values(DEFAULT_ACCENTS).includes(accent as never)) accent = DEFAULT_ACCENTS[faction as GuildFaction];
	}
</script>

<form method="POST" {action} enctype="multipart/form-data" use:enhance class="card form">
	{#if errors.form}<p class="error">{errors.form}</p>{/if}

	<fieldset>
		<legend>Identität</legend>
		<div class="grid">
			<div>
				<label for="name">Gildenname *</label>
				<input id="name" name="name" required minlength="2" maxlength="60" value={initial.name ?? ''} />
				{#if errors.name}<p class="error">{errors.name}</p>{/if}
			</div>
			<div>
				<label for="tagline">Motto oder Slogan</label>
				<input id="tagline" name="tagline" maxlength="140" value={initial.tagline ?? ''} />
			</div>
		</div>
		<div class="factions">
			<span class="label">Fraktion *</span>
			{#each Object.entries(GUILD_FACTION_LABELS) as [id, label] (id)}
				<label class="choice">
					<input type="radio" name="faction" value={id} required bind:group={faction} onchange={onFactionChange} />
					{label}
				</label>
			{/each}
			{#if errors.faction}<p class="error">{errors.faction}</p>{/if}
		</div>
		<div class="factions">
			<span class="label">Servertyp *</span>
			{#each Object.entries(SERVER_TYPE_INFO) as [id, info] (id)}
				<label class="choice" title={info.name}>
					<input type="radio" name="serverType" value={id} required checked={initial.serverType === id} />
					{info.label} <span class="muted small">({info.name}{info.upcoming ? ', noch nicht eröffnet' : ''})</span>
				</label>
			{/each}
			{#if errors.serverType}<p class="error">{errors.serverType}</p>{/if}
		</div>
		<div class="grid">
			<div>
				<label for="logo">Quadratisches Logo (PNG, JPEG oder WebP, max. 1 MB)</label>
				<p class="hint muted">Mindestens 600 × 600 px, am besten mit transparentem Hintergrund: Es wird groß auf der Startseite angezeigt.</p>
				<input id="logo" name="logo" type="file" accept="image/png,image/jpeg,image/webp" />
				{#if errors.logo}<p class="error">{errors.logo}</p>{/if}
				{#if initial.logo}
					<div class="current">
						<img class="logo" src="/logo?v={initial.logo}" alt="Aktuelles Logo" />
						<label class="choice"><input type="checkbox" name="remove-logo" /> Löschen</label>
					</div>
				{/if}
			</div>
			<div>
				<label for="banner">Banner (PNG, JPEG oder WebP, max. 4 MB)</label>
				<p class="hint muted">
					Großes Hintergrundbild der Startseite: mindestens 2400 × 1000 px, ideal 3000 × 1300 px. Halte das Motiv mittig:
					Die Ränder werden je nach Bildschirm beschnitten, und ein Handy zeigt nur die Mitte.
				</p>
				<input id="banner" name="banner" type="file" accept="image/png,image/jpeg,image/webp" />
				{#if errors.banner}<p class="error">{errors.banner}</p>{/if}
				{#if initial.banner}
					<div class="current">
						<img class="banner" src="/banniere?v={initial.banner}" alt="Aktuelles Banner" />
						<label class="choice"><input type="checkbox" name="remove-banner" /> Löschen</label>
					</div>
				{/if}
				<label class="choice">
					<input type="checkbox" name="bannerTitle" checked={initial.bannerTitle ?? true} />
					Logo und Namen darüber anzeigen (abwählen, wenn das Banner sie schon enthält)
				</label>
			</div>
		</div>
		<div class="grid">
			<div>
				<label for="accentColor">Akzentfarbe</label>
				<input id="accentColor" name="accentColor" type="color" bind:value={accent} />
				{#if errors.accentColor}<p class="error">{errors.accentColor}</p>{/if}
			</div>
			<div>
				<label for="timezone">Zeitzone</label>
				<select id="timezone" name="timezone" value={initial.timezone ?? 'Europe/Berlin'}>
					{#each timezones as tz (tz)}<option value={tz}>{tz}</option>{/each}
				</select>
			</div>
		</div>
	</fieldset>

	<fieldset>
		<legend>Vorstellung</legend>
		<div>
			<label for="description">Wer sind wir?</label>
			<textarea id="description" name="description" rows="8" maxlength="5000">{initial.description ?? ''}</textarea>
			<p class="hint muted">Formatierung: **fett**, *kursiv*, „- “ am Zeilenanfang für eine Liste, eine Leerzeile für einen neuen Absatz.</p>
		</div>
		<div>
			<span class="label">Ziele</span>
			<div class="checks">
				{#each AMBITIONS as a (a)}
					<label class="choice">
						<input type="checkbox" name="ambitions" value={a} checked={initial.ambitions?.includes(a)} />
						{AMBITION_LABELS[a]}
					</label>
				{/each}
			</div>
		</div>
		<div>
			<label for="schedule">Spielzeiten und Rhythmus</label>
			<textarea id="schedule" name="schedule" rows="3" maxlength="1000" placeholder="Raids mittwochs und sonntags, 21:00 – 23:30 Uhr…"
				>{initial.schedule ?? ''}</textarea
			>
		</div>
	</fieldset>

	<fieldset>
		<legend>Öffentliche Startseite</legend>
		<div>
			<label for="discordInvite">Discord-Einladungslink</label>
			<input id="discordInvite" name="discordInvite" type="url" placeholder="https://discord.gg/…" value={initial.discordInvite ?? ''} />
			{#if errors.discordInvite}<p class="error">{errors.discordInvite}</p>{/if}
		</div>
		<label class="choice">
			<input type="checkbox" name="publicStats" checked={initial.publicStats ?? true} />
			Besuchern die Gildenzahlen zeigen (Anzahl Spieler, Verteilung nach Rolle und Klasse, ohne Namen)
		</label>
	</fieldset>

	<fieldset>
		<legend>Rekrutierung</legend>
		<label class="choice"><input type="checkbox" name="recruitmentOpen" bind:checked={recruiting} /> Rekrutierung offen</label>
		<!-- Masqué mais envoyé quand le recrutement est fermé : les choix sont conservés. -->
		<div class="recruitment" hidden={!recruiting}>
			<div>
				<div class="needs-head">
					<span class="label">Gesuchte Spezialisierungen</span>
					<span class="quick">
						Alle setzen:
						<button type="button" class="link" onclick={() => setAll('high')}>bevorzugt</button> ·
						<button type="button" class="link" onclick={() => setAll('open')}>offen</button> ·
						<button type="button" class="link" onclick={() => setAll('')}>geschlossen</button>
					</span>
				</div>
				<p class="hint">„Bevorzugt gesucht“ wird auf der Startseite und bei jeder Bewerbung hervorgehoben. „Geschlossen“: Die Spezialisierung wird nicht angezeigt, eine Bewerbung ist trotzdem möglich.</p>
				<div class="needs">
					{#each CLASSES as c (c.id)}
						<div class="need-class">
							<span class="cls"><span class="dot" style:--c={c.color}></span> {c.name}</span>
							{#each NEED_SLOTS.filter((s) => s.classId === c.id) as s (s.key)}
								<label class="need" class:high={needs[s.key] === 'high'} class:open={needs[s.key] === 'open'}>
									<span>{s.label}</span>
									<select name="need-{s.key}" bind:value={needs[s.key]} aria-label="{c.name} {s.label}">
										<option value="high">{NEED_LABELS.high}</option>
										<option value="open">{NEED_LABELS.open}</option>
										<option value="">{NEED_LABELS.closed}</option>
									</select>
								</label>
							{/each}
						</div>
					{/each}
				</div>
			</div>
			<div>
				<label for="recruitmentText">Details</label>
				<textarea id="recruitmentText" name="recruitmentText" rows="3" maxlength="2000">{initial.recruitment?.text ?? ''}</textarea>
			</div>
		</div>
	</fieldset>

	<div class="row">
		<button>{submitLabel}</button>
	</div>
</form>

<style>
	.form {
		display: grid;
		gap: 1rem;
	}
	fieldset:first-of-type {
		padding-top: 0.5rem;
		border-top: 0;
	}
	/* Sections séparées par un filet, sans cadre. */
	fieldset {
		padding-block: 1.5rem;
		border-top: 1px solid var(--border);
		display: grid;
		gap: 0.9rem;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
		gap: 1rem;
	}
	.recruitment {
		display: grid;
		gap: 0.9rem;
	}
	.recruitment[hidden] {
		display: none;
	}
	.needs-head {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.5rem;
	}
	.quick {
		font-size: 0.85rem;
		color: var(--muted);
	}
	.link {
		background: none;
		border: 0;
		padding: 0;
		color: var(--accent);
		cursor: pointer;
		font: inherit;
		text-decoration: underline;
	}
	.hint {
		margin: 0 0 0.6rem;
		font-size: 0.85rem;
		color: var(--muted);
	}
	.needs {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
		gap: 0.8rem 1.2rem;
	}
	.need-class {
		display: grid;
		gap: 0.2rem;
		align-content: start;
	}
	.cls {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-weight: 600;
	}
	.need {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.5rem;
		padding: 0.1rem 0 0.1rem 0.6rem;
		border-left: 2px solid var(--border);
		font-size: 0.9rem;
	}
	.need.open {
		border-left-color: var(--muted);
	}
	.need.high {
		border-left-color: var(--accent);
	}
	.need select {
		width: auto;
		min-height: 32px;
		font-size: 0.85rem;
		padding: 0.2rem 1.8rem 0.2rem 0.5rem;
	}
	.label {
		display: block;
		font-size: 0.9rem;
		color: var(--muted);
		margin-bottom: 0.3rem;
	}
	.factions,
	.checks {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem 1.25rem;
		align-items: center;
	}
	.small {
		font-size: 0.82rem;
	}
	.factions .label {
		width: 100%;
	}
	.choice {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		color: var(--text);
		font-size: 0.95rem;
	}
	input[type='color'] {
		height: 2.4rem;
		padding: 0.2rem;
	}
	.hint {
		margin: 0.3rem 0 0;
		font-size: 0.82rem;
	}
	.current {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin-top: 0.5rem;
	}
	.current img {
		object-fit: cover;
		border-radius: 6px;
		background: var(--surface-2);
	}
	.current .logo {
		width: 48px;
		height: 48px;
		object-fit: contain;
	}
	.current .banner {
		width: 144px;
		height: 60px;
		object-fit: cover;
	}
</style>
