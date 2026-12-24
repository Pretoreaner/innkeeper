<script lang="ts">
	import { enhance } from '$app/forms';
	import GameBadge from '$lib/components/GameBadge.svelte';
	import Glyph from '$lib/components/Glyph.svelte';
	import HomonymWarning from '$lib/components/HomonymWarning.svelte';
	import MemberTable from '$lib/components/MemberTable.svelte';
	import PauseForm from '$lib/components/PauseForm.svelte';
	import { keepValues } from '$lib/forms';
	import { className, classColor, fullName, specRole } from '$lib/labels';

	let { data, form } = $props();
	const cfg = $derived(data.config);
	const withoutCharacter = $derived(data.players.filter((p) => p.characters.length === 0).length);

	const PERMISSION_LABELS = { officer: 'Officier', member: 'Membre' } as const;
	const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
	const dayFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' });
	let copied = $state(false);

	// Mentions Discord (<@id>) à coller dans un message pour relancer tout le monde d'un coup.
	async function copyMentions() {
		const text = (data.missing ?? []).map((m) => `<@${m.id}>`).join(' ');
		await navigator.clipboard.writeText(text);
		copied = true;
		setTimeout(() => (copied = false), 2500);
	}
</script>

{#if data.welcome}
	<section class="card welcome">
		<h2>Installation terminée 🎉</h2>
		<ol>
			{#if data.discordReady}
				<li>Ouvre une fenêtre privée et connecte-toi avec Discord : tes rôles apparaîtront dans <a href="/admin/roles">Rôles Discord</a>.</li>
				<li>Désigne le ou les rôles <strong>Officier</strong>, et choisis qui peut accéder au site.</li>
			{:else}
				<li>Configure la <a href="/admin/discord">connexion Discord</a> : sans elle, les joueurs ne peuvent pas se connecter.</li>
			{/if}
			<li>Complète le <a href="/admin/guilde">profil de la guilde</a> quand tu veux.</li>
			<li>Partage l'adresse du site sur le Discord de la guilde.</li>
		</ol>
	</section>
{/if}

<div class="page-head">
	<div>
		<h1>Joueurs</h1>
		<p class="sub">{data.players.length} joueurs connectés au moins une fois · {withoutCharacter} sans perso renseigné{#if data.gameImportAt} · données du jeu du {dateFormat.format(data.gameImportAt)}{/if}</p>
	</div>
</div>

{#if form?.error}<p class="notice bad">{form.error}</p>{/if}
{#if form?.archived}<p class="notice ok">Compte de {form.archived} archivé. Il est dans <a href="/admin/anciens">Anciens membres</a>.</p>{/if}
{#if data.missingError}<p class="notice warn">{data.missingError}</p>{/if}
{#if data.missing?.length}
	<details class="card missing">
		<summary>
			<strong>Sur Discord, sans compte sur le site</strong> <span class="muted">({data.missing.length})</span>
		</summary>
		<p class="muted small">
			Membres du serveur dont un rôle donne accès au site, mais qui ne s'y sont jamais connectés. Les Éclaireurs et les
			bots ne sont pas comptés.
		</p>
		<div class="row">
			<button class="secondary" onclick={copyMentions}>{copied ? 'Mentions copiées ✔' : 'Copier les mentions'}</button>
			<span class="muted small">À coller dans un message Discord pour les relancer d'un coup.</span>
		</div>
		<ul class="missing-list">
			{#each data.missing as m (m.id)}
				<li>
					{#if m.avatar}<img src={m.avatar} alt="" />{:else}<span class="no-avatar"></span>{/if}
					<span>
						<strong>{m.name}</strong>
						<span class="muted small">@{m.username} · {m.topRole ?? (m.permission === 'officer' ? 'Officier' : 'Membre')} · sur le Discord depuis le {dayFormat.format(m.joinedAt)}</span>
					</span>
				</li>
			{/each}
		</ul>
	</details>
{:else if data.missing}
	<p class="muted small">Tous les membres du Discord qui ont accès au site s'y sont déjà connectés.</p>
{/if}

<MemberTable
	rows={data.players}
	thresholds={data.thresholds}
	seniorDays={data.reviewDays}
	detailLabel="Détail"
	columns={[
		{ key: 'rang', label: 'Rang', value: (p) => p.rank?.order },
		{ key: 'rerolls', label: 'Rerolls', value: (p) => p.characters.filter((c) => !c.isMain).length, first: 'desc' }
	]}
>
	{#snippet cell(p, key)}
		{#if key === 'rang'}
			{p.rank?.name ?? (p.permission ? PERMISSION_LABELS[p.permission] : '·')}
			{#if !p.permission}<span class="badge plain">Sans accès</span>{/if}
		{:else}
			<span class="num">{p.characters.filter((c) => !c.isMain).length || '·'}</span>
		{/if}
	{/snippet}
	{#snippet detail(p)}
		{#if p.characters.length}
			<ul class="chars">
				{#each p.characters as c (c.id)}
					<li>
						<a href="/persos/{c.id}" class="cls"><span class="dot" style:--c={classColor(cfg, c.class)}></span>{fullName(c)}</a>
						{#if c.isMain}<span class="badge main">Main</span>{/if}
						<GameBadge character={c} importAt={data.gameImportAt} />
						<HomonymWarning homonyms={data.homonyms[c.id]} viewerId={p.id} compact />
						<span class="muted small">
							{className(cfg, c.class)}
							· {specRole(cfg, c.class, c.spec, c.role)}
							{#if c.spec2 || c.role2}/ {specRole(cfg, c.class, c.spec2, c.role2)}{/if}
							· niv. {c.level}{#if c.lastOnlineAt} · vu en jeu le {dayFormat.format(c.lastOnlineAt)}{/if}
						</span>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="muted small none">Aucun perso.</p>
		{/if}
		<div class="pause"><PauseForm pause={p.pause} userId={p.id} /></div>
		{#if !p.officer}
			<details class="archive">
				<summary class="small">Archiver ce compte</summary>
				<p class="muted small">
					Pour un compte jamais vu dans la guilde ou inconnu : il n'a plus accès au site et disparaît de toutes les pages, sauf
					<a href="/admin/anciens">Anciens membres</a>, où l'on peut le désarchiver. S'il apparaît un jour dans la guilde en jeu, il est désarchivé tout seul.
				</p>
				<form method="POST" action="?/archive" use:enhance={keepValues} class="row">
					<input type="hidden" name="userId" value={p.id} />
					<input name="comment" maxlength="500" placeholder="Pourquoi ? (facultatif)" aria-label="Raison de l'archivage de {p.name}" />
					{#if data.botReady}<label class="check small"><input type="checkbox" name="removeRoles" checked /> Le bot retire ses rôles de membre sur Discord</label>{/if}
					<button class="secondary small">Archiver</button>
				</form>
			</details>
		{/if}
		<div class="row foot">
			<a class="button secondary small" href="/persos/nouveau?pour={p.id}"><Glyph name="plus" size={15} /> Perso</a>
			<span class="muted small">@{p.username} · dernière connexion à Discord sur le site : {dateFormat.format(p.lastLogin)}</span>
		</div>
	{/snippet}
</MemberTable>

<details class="card thresholds" open={Boolean(form?.saved || form?.thresholdError)}>
	<summary><strong>Seuils d'activité</strong></summary>
	<p class="muted small">Un joueur est classé d'après son perso vu le plus récemment en jeu (Battle.net ou addon), main ou reroll. Ces seuils servent aussi dans Progression et Statistiques.</p>
	{#if form?.thresholdError}<p class="notice bad">{form.thresholdError}</p>{/if}
	<form method="POST" action="?/thresholds" use:enhance={keepValues} class="row">
		<label>Actif jusqu'à (jours) <input name="activeDays" type="number" min="1" max="180" required value={data.thresholds.activeDays} /></label>
		<label>Inactif au-delà de (jours) <input name="quietDays" type="number" min="2" max="365" required value={data.thresholds.quietDays} /></label>
		<button class="secondary">Enregistrer</button>
		{#if form?.saved}<span class="muted small" role="status">Enregistré ✔</span>{/if}
	</form>
</details>

<style>
	.missing {
		display: grid;
		gap: 0.6rem;
		margin-bottom: 1rem;
	}
	.missing summary {
		cursor: pointer;
	}
	.missing p {
		margin: 0;
	}
	.missing-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(18rem, 1fr));
		gap: 0.5rem 1rem;
	}
	.missing-list li {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.missing-list li > span {
		display: grid;
		min-width: 0;
	}
	.missing-list img,
	.no-avatar {
		width: 28px;
		height: 28px;
		border-radius: 50%;
		flex-shrink: 0;
		background: var(--surface-2);
	}
	.welcome {
		margin-bottom: 2rem;
	}
	.welcome h2 {
		margin-top: 0;
	}
	.welcome ol {
		margin: 0;
		padding-left: 1.25rem;
		display: grid;
		gap: 0.35rem;
	}
	.chars {
		list-style: none;
		display: grid;
		gap: 0.375rem;
		margin: 0;
		padding: 0;
	}
	.chars li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.625rem;
	}
	.chars a {
		color: var(--text);
		font-weight: 500;
	}
	.none {
		margin: 0;
	}
	.pause,
	.archive,
	.foot {
		margin-top: 0.75rem;
	}
	.archive summary {
		cursor: pointer;
		color: var(--muted);
	}
	.archive p {
		margin: 0.4rem 0;
		max-width: 75ch;
	}
	.archive input[name='comment'] {
		width: auto;
		min-width: 14rem;
	}
	.thresholds {
		margin-top: 1.5rem;
	}
	.thresholds .row {
		align-items: flex-end;
	}
	.thresholds input {
		display: block;
		max-width: 9rem;
		margin-top: 0.25rem;
	}
</style>
