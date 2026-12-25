<script lang="ts">
	import { LOCALE } from '$lib/lang';
	import { enhance } from '$app/forms';
	import { ACTIVITY_LABELS } from '$lib/activity';
	import MemberTable from '$lib/components/MemberTable.svelte';
	import PauseForm from '$lib/components/PauseForm.svelte';
	import { keepValues } from '$lib/forms';

	let { data, form } = $props();
	const dateFormat = new Intl.DateTimeFormat(LOCALE.bcp47, { dateStyle: 'medium' });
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

<h1>Fortschritt</h1>

{#if !data.arrivalRole}
	<p class="notice warn">
		Wähle zuerst die Ankunftsrolle der Neulinge unter <a href="/admin/recrutement">Rekrutierung</a>: Sie bestimmt,
		welche neuen Mitglieder begleitet werden.
	</p>
{:else}
	<p class="muted intro">
		Mitglieder mit der Rolle <strong>{data.arrivalRole}</strong>. Nach {data.reviewDays} Tagen (einstellbar unter
		<a href="/admin/recrutement">Rekrutierung</a>) werden sie markiert, damit ein Offizier über eine Beförderung entscheidet;
		die Beförderung erfolgt auf Discord.
	</p>
	{#if form?.error}<p class="notice bad">{form.error}</p>{/if}

	{#if data.newcomers.length}
		<MemberTable
			rows={data.newcomers}
			thresholds={data.thresholds}
			seniorDays={data.reviewDays}
			detailLabel="Prüfung"
			initialSort={{ key: 'arrivee', dir: 'asc' }}
			filter={(n) => !preset || PRESETS[preset](n)}
			onreset={() => (preset = null)}
			columns={[{ key: 'revue', label: 'Geprüft', value: (n) => (n.due ? 0 : n.reviewedAt?.getTime()) }]}
		>
			{#snippet filters()}
				<button type="button" class="secondary small" aria-pressed={preset === 'due'} onclick={() => toggle('due')}>Zu prüfen ({count('due')})</button>
				<button type="button" class="secondary small" aria-pressed={preset === 'senior'} title="Seit {data.reviewDays} Tagen oder länger und im Spiel {ACTIVITY_LABELS.active.toLowerCase()}" onclick={() => toggle('senior')}>Lange dabei und aktiv ({count('senior')})</button>
			{/snippet}
			{#snippet cell(n)}
				{#if n.due}<span class="badge due">Zu prüfen</span>{/if}
				{#if n.reviewedAt}
					<span class="muted small reviewed">Geprüft am {dateFormat.format(n.reviewedAt)}{n.reviewNote ? `: „${n.reviewNote}“` : ''}</span>
				{:else if !n.due}
					<span class="muted">·</span>
				{/if}
			{/snippet}
			{#snippet detail(n)}
				<div class="actions">
					<form method="POST" action="?/review" use:enhance={keepValues}>
						<input type="hidden" name="userId" value={n.id} />
						<label>Notiz (optional) <input name="note" maxlength="300" /></label>
						<button class="secondary">Geprüft, Rolle bleibt</button>
						<p class="muted small">Verschiebt die Erinnerung um 30 Tage.</p>
					</form>
					<form method="POST" action="?/joined" use:enhance={keepValues}>
						<input type="hidden" name="userId" value={n.id} />
						<label>Beitrittsdatum <input type="date" name="date" value={isoDate(n.arrival)} /></label>
						<button class="secondary">Beitritt korrigieren</button>
						{#if !n.arrivalKnown}<p class="muted small">Vorläufig: erste Anmeldung auf der Seite.</p>{/if}
					</form>
				</div>
				<div class="pause"><PauseForm pause={n.pause} userId={n.id} /></div>
			{/snippet}
		</MemberTable>
	{:else}
		<p class="muted">Zurzeit hat niemand diese Rolle.</p>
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
