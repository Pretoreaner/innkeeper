<script lang="ts">
	import { LOCALE } from '$lib/lang';
	// Mise en pause d'un membre : par un officier (userId) ou par le joueur lui-même (sans userId).
	import { enhance } from '$app/forms';
	import type { Pause } from '$lib/activity';
	import { keepValues } from '$lib/forms';

	let { pause, userId }: { pause: Pause | null; userId?: string } = $props();
	const dateFormat = new Intl.DateTimeFormat(LOCALE.bcp47, { dateStyle: 'medium' });
	const isoDate = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
</script>

{#if pause}
	<p class="state">Pausiert seit {dateFormat.format(pause.since)}{pause.until ? `, bis ${dateFormat.format(pause.until)}` : ', ohne Rückkehrdatum'}.</p>
{/if}
<div class="forms">
	<form method="POST" action="?/pause" use:enhance={keepValues}>
		{#if userId}<input type="hidden" name="userId" value={userId} />{/if}
		<label>Bis (optional) <input type="date" name="until" value={pause?.until ? isoDate(pause.until) : ''} /></label>
		<label>Notiz (optional) <input name="note" maxlength="300" placeholder="Urlaub, Prüfungen …" value={pause?.note ?? ''} /></label>
		<button class="secondary">{pause ? 'Pause ändern' : 'Pausieren'}</button>
	</form>
	{#if pause}
		<form method="POST" action="?/resume" use:enhance={keepValues}>
			{#if userId}<input type="hidden" name="userId" value={userId} />{/if}
			<button class="secondary">Pause beenden</button>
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
