<script lang="ts">
	import { LOCALE } from '$lib/lang';
	import { enhance } from '$app/forms';
	import { keepValues } from '$lib/forms';
	import { className, classColor } from '$lib/labels';

	let { data, form } = $props();
	const cfg = $derived(data.config);
	const dateFormat = new Intl.DateTimeFormat(LOCALE.bcp47, { dateStyle: 'medium' });
	const isoDate = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);

	function seniority(days: number) {
		if (days < 31) return `${days} ${days === 1 ? 'Tag' : 'Tage'}`;
		const months = Math.floor(days / 30.44);
		return `${months} ${months === 1 ? 'Monat' : 'Monate'}`;
	}

	const due = $derived(data.newcomers.filter((n) => n.due));
	const others = $derived(data.newcomers.filter((n) => !n.due));
</script>

<h1>Fortschritt</h1>

{#if !data.arrivalRole}
	<p class="notice warn">
		Wähle zuerst die Ankunftsrolle der Neulinge unter <a href="/admin/recrutement">Rekrutierung</a>: Sie bestimmt,
		welche neuen Mitglieder begleitet werden.
	</p>
{:else}
	<p class="muted intro">
		Mitglieder mit der Rolle <strong>{data.arrivalRole}</strong>, vom ältesten zum neuesten. Nach
		{data.reviewDays} Tagen (einstellbar unter <a href="/admin/recrutement">Rekrutierung</a>) werden sie markiert, damit
		ein Offizier über eine Beförderung entscheidet. Die Beförderung erfolgt auf Discord; „Geprüft“ verschiebt die Erinnerung um 30 Tage.
	</p>
	{#if form?.error}<p class="notice bad">{form.error}</p>{/if}

	{#snippet member(n: (typeof data.newcomers)[number])}
		<li class="card member" class:due={n.due}>
			<div class="who">
				{#if n.avatar}<img src={n.avatar} alt="" />{/if}
				<div>
					<a href="/joueurs/{n.id}"><strong>{n.name}</strong></a>
					{#if n.main}
						<span class="muted">
							· <span class="cls"><span class="dot" style:--c={classColor(cfg, n.main.class)}></span>{n.main.name}</span>
							{className(cfg, n.main.class)} St. {n.main.level}
						</span>
					{/if}
					<div class="muted small">
						Beigetreten am {dateFormat.format(n.arrival)}{n.arrivalKnown ? '' : ' (erste Anmeldung auf der Seite, ungefähr)'}
						· {seniority(n.days)}
					</div>
					{#if n.reviewedAt}
						<div class="muted small">
							Geprüft am {dateFormat.format(n.reviewedAt)}{n.reviewNote ? `: „${n.reviewNote}“` : ''}
						</div>
					{/if}
				</div>
				{#if n.due}<span class="badge due-badge">Zu prüfen</span>{/if}
			</div>
			<div class="actions">
				<form method="POST" action="?/review" use:enhance={keepValues} class="row">
					<input type="hidden" name="userId" value={n.id} />
					<input name="note" maxlength="300" placeholder="Notiz (optional)" aria-label="Prüfnotiz für {n.name}" />
					<button class="secondary">Geprüft, Rolle bleibt</button>
				</form>
				<form method="POST" action="?/joined" use:enhance={keepValues} class="row">
					<input type="hidden" name="userId" value={n.id} />
					<input type="date" name="date" value={isoDate(n.arrival)} aria-label="Beitrittsdatum von {n.name}" />
					<button class="secondary">Beitritt korrigieren</button>
				</form>
			</div>
		</li>
	{/snippet}

	<h2>Zu prüfen <span class="muted">({due.length})</span></h2>
	{#if due.length}
		<ul class="list">{#each due as n (n.id)}{@render member(n)}{/each}</ul>
	{:else}
		<p class="muted">Zurzeit niemand.</p>
	{/if}

	<h2>Weitere neue Mitglieder <span class="muted">({others.length})</span></h2>
	{#if others.length}
		<ul class="list">{#each others as n (n.id)}{@render member(n)}{/each}</ul>
	{:else}
		<p class="muted">Keine.</p>
	{/if}
{/if}

<style>
	.intro {
		max-width: 70ch;
	}
	h2 {
		font-size: 1.1rem;
		margin: 1.5rem 0 0.75rem;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.6rem;
	}
	.member {
		display: grid;
		gap: 0.6rem;
	}
	.member.due {
		border-color: var(--gold);
	}
	.who {
		display: flex;
		align-items: flex-start;
		gap: 0.75rem;
	}
	.who > div {
		flex: 1;
	}
	.who img {
		width: 36px;
		height: 36px;
		border-radius: 50%;
	}
	.due-badge {
		border-color: var(--gold);
		color: var(--gold);
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1.5rem;
	}
	.actions input:not([type='hidden']) {
		width: auto;
	}
	.actions input[name='note'] {
		min-width: 14rem;
	}
	.small {
		font-size: 0.85rem;
	}
	.warn {
		border-color: var(--gold);
		color: var(--gold);
	}
</style>
