<script lang="ts">
	import { enhance } from '$app/forms';
	import { ACTIVITY_LABELS } from '$lib/activity';
	import MemberTable from '$lib/components/MemberTable.svelte';
	import PauseForm from '$lib/components/PauseForm.svelte';
	import { keepValues } from '$lib/forms';

	let { data, form } = $props();
	const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' });
	const isoDate = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);

	type Newcomer = (typeof data.newcomers)[number];
	// Filtres d'un clic : les membres à revoir, et parmi les anciens ceux qui jouent vraiment.
	const PRESETS = {
		due: (n: Newcomer) => n.due,
		senior: (n: Newcomer) => n.days >= data.reviewDays && n.activity === 'active'
	};
	let preset = $state<keyof typeof PRESETS | null>(null);
	const count = (key: keyof typeof PRESETS) => data.newcomers.filter(PRESETS[key]).length;
	const toggle = (key: keyof typeof PRESETS) => (preset = preset === key ? null : key);
</script>

<h1>Progression</h1>

{#if !data.arrivalRole}
	<p class="notice warn">
		Choisis d'abord le rôle d'arrivée des recrues dans <a href="/admin/recrutement">Recrutement</a> : c'est lui qui
		désigne les nouveaux membres à suivre.
	</p>
{:else}
	<p class="muted intro">
		Membres portant le rôle <strong>{data.arrivalRole}</strong>. Au-delà de {data.reviewDays} jours (réglable dans
		<a href="/admin/recrutement">Recrutement</a>), ils sont signalés pour qu'un officier décide d'une promotion, qui se
		fait sur Discord.
	</p>
	{#if form?.error}<p class="notice bad">{form.error}</p>{/if}

	{#if data.newcomers.length}
		<MemberTable
			rows={data.newcomers}
			thresholds={data.thresholds}
			seniorDays={data.reviewDays}
			detailLabel="Suivi"
			initialSort={{ key: 'arrivee', dir: 'asc' }}
			filter={(n) => !preset || PRESETS[preset](n)}
			onreset={() => (preset = null)}
			columns={[{ key: 'revue', label: 'Revue', value: (n) => (n.due ? 0 : n.reviewedAt?.getTime()) }]}
		>
			{#snippet filters()}
				<button type="button" class="secondary small" aria-pressed={preset === 'due'} onclick={() => toggle('due')}>À revoir ({count('due')})</button>
				<button type="button" class="secondary small" aria-pressed={preset === 'senior'} title="Depuis {data.reviewDays} jours ou plus, et {ACTIVITY_LABELS.active.toLowerCase()} en jeu" onclick={() => toggle('senior')}>Anciens et actifs ({count('senior')})</button>
			{/snippet}
			{#snippet cell(n)}
				{#if n.due}<span class="badge due">À revoir</span>{/if}
				{#if n.reviewedAt}
					<span class="muted small reviewed">Revu le {dateFormat.format(n.reviewedAt)}{n.reviewNote ? ` : « ${n.reviewNote} »` : ''}</span>
				{:else if !n.due}
					<span class="muted">·</span>
				{/if}
			{/snippet}
			{#snippet detail(n)}
				<div class="actions">
					<form method="POST" action="?/review" use:enhance={keepValues}>
						<input type="hidden" name="userId" value={n.id} />
						<label>Note (facultative) <input name="note" maxlength="300" /></label>
						<button class="secondary">Revu, on garde le rôle</button>
						<p class="muted small">Repousse le rappel de 30 jours.</p>
					</form>
					<form method="POST" action="?/joined" use:enhance={keepValues}>
						<input type="hidden" name="userId" value={n.id} />
						<label>Date d'arrivée <input type="date" name="date" value={isoDate(n.arrival)} /></label>
						<button class="secondary">Corriger l'arrivée</button>
						{#if !n.arrivalKnown}<p class="muted small">Pour l'instant : première connexion au site.</p>{/if}
					</form>
				</div>
				<div class="pause"><PauseForm pause={n.pause} userId={n.id} /></div>
			{/snippet}
		</MemberTable>
	{:else}
		<p class="muted">Personne ne porte ce rôle pour l'instant.</p>
	{/if}
{/if}

<style>
	.intro {
		max-width: 70ch;
	}
	button[aria-pressed='true'] {
		border-color: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
	}
	.due {
		background: color-mix(in oklab, var(--gold) 14%, var(--bg));
		color: var(--gold);
	}
	.reviewed {
		display: block;
		max-width: 16rem;
		overflow-wrap: anywhere;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 1rem 2rem;
	}
	.actions form {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 0.5rem;
	}
	.actions label {
		margin: 0;
	}
	.actions label input {
		display: block;
		width: auto;
		margin-top: 0.25rem;
	}
	.actions p {
		flex-basis: 100%;
		margin: 0;
	}
	.pause {
		margin-top: 1rem;
	}
	.warn {
		border-color: var(--gold);
		color: var(--gold);
	}
</style>
