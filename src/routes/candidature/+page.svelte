<script lang="ts">
	import { LOCALE } from '$lib/lang';
	import CharacterTitle from '$lib/components/CharacterTitle.svelte';
	import Glyph from '$lib/components/Glyph.svelte';
	import InterestBadges from '$lib/components/InterestBadges.svelte';
	import { professionNames, specRole } from '$lib/labels';
	import { richText } from '$lib/format';

	let { data } = $props();
	const cfg = $derived(data.config);
	const app = $derived(data.app);
	const c = $derived(app.character);
	const dateFormat = new Intl.DateTimeFormat(LOCALE.bcp47, { dateStyle: 'long' });

	const STATUS = {
		pending: { label: 'Wird geprüft', text: 'Die Offiziere prüfen deine Bewerbung. Die Antwort erscheint auf dieser Seite; wenn du schon auf unserem Discord-Server bist, schickt der Bot sie dir auch per Privatnachricht.' },
		accepted: { label: 'Angenommen', text: 'Willkommen in der Gilde!' },
		refused: { label: 'Nicht angenommen', text: 'Deine Bewerbung wurde diesmal nicht angenommen.' },
		withdrawn: { label: 'Zurückgezogen', text: 'Du hast deine Bewerbung zurückgezogen.' }
	} as const;

	// Étapes de la candidature : où on en est, d'un coup d'œil.
	const steps = $derived.by(() => {
		const decided = app.status === 'accepted' || app.status === 'refused';
		const list = [
			{ label: 'Eingereicht', detail: dateFormat.format(app.createdAt), done: true, current: false },
			{ label: 'Prüfung durch die Offiziere', detail: '', done: decided, current: app.status === 'pending' },
			{ label: app.status === 'refused' ? 'Nicht angenommen' : 'Entscheidung', detail: '', done: decided, current: false }
		];
		if (app.status !== 'refused') list.push({ label: 'Beitritt zum Discord', detail: '', done: Boolean(app.roleAssigned), current: app.status === 'accepted' && !app.roleAssigned });
		return list;
	});
</script>

<div class="page-head"><h1>Meine Bewerbung</h1></div>

{#if app.status !== 'withdrawn'}
	<ol class="steps">
		{#each steps as step, i (i)}
			<li class:done={step.done} class:current={step.current}>
				<span class="bullet" aria-hidden="true">{#if step.done}<Glyph name="check" size={14} />{:else}{i + 1}{/if}</span>
				<span class="step-label">{step.label}{#if step.detail}<span class="muted small">{step.detail}</span>{/if}</span>
			</li>
		{/each}
	</ol>
{/if}

<section class="card status {app.status}">
	<div class="row head">
		<span class="pill">{STATUS[app.status].label}</span>
		<span class="muted small">Eingereicht am {dateFormat.format(app.createdAt)}</span>
	</div>
	<p>{STATUS[app.status].text}</p>
	{#if app.decisionMessage}
		<blockquote>{@html richText(app.decisionMessage)}</blockquote>
	{/if}

	{#if app.status === 'accepted'}
		{#if app.roleAssigned}
			<p>Du hast deine Rolle auf dem Discord erhalten. <a class="button" href="/persos">Zu meinem Bereich</a></p>
		{:else if data.canJoin}
			<p>Jetzt musst du nur noch unserem Discord-Server beitreten: Autorisiere uns auf Discord, und du kommst direkt mit deiner Rolle hinein.</p>
			{#if data.joinError}<p class="error">{data.joinError}</p>{/if}
			<p class="row"><a class="button" href="/candidature/rejoindre" data-sveltekit-reload>Dem Discord-Server beitreten</a></p>
			{#if app.inviteUrl}
				<p class="muted small">
					Klappt nicht? <a href={app.inviteUrl} target="_blank" rel="noopener">Normaler Einladungslink</a>
					(persönlich, 7 Tage gültig), dann <a href="/candidature" data-sveltekit-reload>komm auf diese Seite zurück</a>.
				</p>
			{/if}
		{:else if app.inviteUrl}
			<p>Jetzt musst du nur noch unserem Discord-Server beitreten. Danach komm auf diese Seite zurück: Deine Rolle wird automatisch vergeben.</p>
			<p class="row">
				<a class="button" href={app.inviteUrl} target="_blank" rel="noopener">Dem Discord-Server beitreten</a>
				<a class="button secondary" href="/candidature" data-sveltekit-reload>Ich bin dem Server beigetreten</a>
			</p>
			<p class="muted small">Persönlicher Link, 7 Tage gültig und nur einmal nutzbar.</p>
		{/if}
		{#if data.arrivalError}<p class="muted small">Dein Beitritt ist noch nicht abgeschlossen, ein Offizier kümmert sich darum.</p>{/if}
	{/if}

	{#if app.status === 'pending'}
		<form
			method="POST"
			action="?/withdraw"
			onsubmit={(e) => {
				if (!window.confirm('Deine Bewerbung zurückziehen?')) e.preventDefault();
			}}
		>
			<button class="secondary">Meine Bewerbung zurückziehen</button>
		</form>
	{:else if app.status === 'withdrawn'}
		<p><a class="button" href="/postuler">Erneut bewerben</a></p>
	{/if}
</section>

<section class="card">
	<p class="eyebrow">Der vorgestellte Charakter</p>
	<CharacterTitle {cfg} character={{ name: c.name, surname: c.surname ?? null, class: c.class, spec: c.spec ?? null, role: c.role, race: c.race ?? null, level: Number(c.level ?? 1) }} big />
	{#if c.spec2 || c.role2}<p class="muted">Zweitspezialisierung: {specRole(cfg, c.class, c.spec2 ?? null, c.role2 ?? null)}</p>{/if}
	{#if c.pve || c.pvp}<p><InterestBadges pve={c.pve ?? null} pvp={c.pvp ?? null} /></p>{/if}
	{#if c.professions?.length}<p class="muted">{professionNames(cfg, c.professions)}</p>{/if}

	<p class="eyebrow answers-title">Deine Antworten</p>
	<dl class="answers">
		{#each app.answers as a, i (i)}
			<div>
				<dt>{a.question}</dt>
				<dd>{@html richText(a.answer)}</dd>
			</div>
		{/each}
	</dl>
</section>

<style>
	section {
		display: grid;
		gap: 0.75rem;
		margin-bottom: 1.25rem;
	}
	section p {
		margin: 0;
	}
	.head {
		justify-content: space-between;
	}
	.steps {
		list-style: none;
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem 0;
		margin: 0 0 2rem;
		padding: 0;
	}
	.steps li {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		color: var(--muted);
	}
	/* Trait entre deux étapes. */
	.steps li:not(:last-child)::after {
		content: '';
		width: clamp(1.5rem, 5vw, 4rem);
		height: 1px;
		margin-inline: 0.75rem;
		background: var(--border-strong);
	}
	.bullet {
		flex: none;
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		box-shadow: inset 0 0 0 1px var(--border-strong);
		font-size: 0.8125rem;
		font-weight: 600;
	}
	.done {
		color: var(--text);
	}
	.done .bullet {
		background: color-mix(in oklab, var(--good) 16%, var(--bg));
		box-shadow: none;
		color: var(--good);
	}
	.current {
		color: var(--text);
		font-weight: 600;
	}
	.current .bullet {
		background: var(--tint);
		box-shadow: inset 0 0 0 1px var(--accent);
		color: var(--accent-ink);
	}
	.step-label {
		display: grid;
		line-height: 1.25;
	}
	/* Téléphone : les étapes s'empilent, sans trait de liaison. */
	@media (max-width: 640px) {
		.steps {
			flex-direction: column;
		}
		.steps li:not(:last-child)::after {
			display: none;
		}
	}
	.pill {
		padding: 0.25rem 0.875rem;
		border-radius: 999px;
		font-weight: 600;
		background: color-mix(in oklab, var(--gold) 14%, var(--bg));
		color: var(--gold);
	}
	.status.accepted .pill {
		background: color-mix(in oklab, var(--good) 14%, var(--bg));
		color: var(--good);
	}
	.status.refused .pill {
		background: color-mix(in oklab, var(--danger) 12%, var(--bg));
		color: var(--danger);
	}
	.status.withdrawn .pill {
		background: var(--surface-2);
		color: var(--muted);
	}
	blockquote {
		margin: 0;
		padding: 0.625rem 1rem;
		border-radius: 10px;
		background: var(--tint);
		font-family: var(--font-read);
	}
	.answers-title {
		margin-top: 0.75rem !important;
		padding-top: 1.25rem;
		border-top: 1px solid var(--border);
	}
	.answers {
		margin: 0;
		display: grid;
		gap: 1.25rem;
	}
	.answers dt {
		color: var(--muted);
		font-size: 0.875rem;
	}
	/* Les réponses se lisent comme un texte, en caractères de lecture. */
	.answers dd {
		margin: 0.25rem 0 0;
		font-family: var(--font-read);
		font-size: 1.0625rem;
		line-height: 1.5;
	}
	.answers :global(p) {
		margin: 0 0 0.4rem;
	}
	.small {
		font-size: 0.85rem;
	}
</style>
