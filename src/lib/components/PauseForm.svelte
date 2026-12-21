<script lang="ts">
	// Mise en pause d'un membre : par un officier (userId) ou par le joueur lui-même (sans userId).
	import { enhance } from '$app/forms';
	import type { Pause } from '$lib/activity';
	import { keepValues } from '$lib/forms';

	let { pause, userId }: { pause: Pause | null; userId?: string } = $props();
	const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' });
	const isoDate = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
</script>

{#if pause}
	<p class="state">En pause depuis le {dateFormat.format(pause.since)}{pause.until ? `, jusqu'au ${dateFormat.format(pause.until)}` : ', sans date de retour'}.</p>
{/if}
<div class="forms">
	<form method="POST" action="?/pause" use:enhance={keepValues}>
		{#if userId}<input type="hidden" name="userId" value={userId} />{/if}
		<label>Jusqu'au (facultatif) <input type="date" name="until" value={pause?.until ? isoDate(pause.until) : ''} /></label>
		<label>Note (facultative) <input name="note" maxlength="300" placeholder="Vacances, examens…" value={pause?.note ?? ''} /></label>
		<button class="secondary">{pause ? 'Modifier la pause' : 'Mettre en pause'}</button>
	</form>
	{#if pause}
		<form method="POST" action="?/resume" use:enhance={keepValues}>
			{#if userId}<input type="hidden" name="userId" value={userId} />{/if}
			<button class="secondary">Terminer la pause</button>
		</form>
	{/if}
</div>

<style>
	.state {
		margin: 0 0 0.5rem;
	}
	.forms,
	form {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 0.5rem;
	}
	label {
		margin: 0;
	}
	label input {
		display: block;
		width: auto;
		max-width: 100%;
		margin-top: 0.25rem;
	}
</style>
