<script lang="ts">
	import { enhance } from '$app/forms';
	import { keepValues } from '$lib/forms';

	let { data, form } = $props();

	const PERMISSION_LABELS = { officer: 'Offizier', member: 'Mitglied', none: 'Keine' } as const;
</script>

<h1>Discord-Rollen</h1>

{#if form?.saved}<p class="notice ok">Einstellungen gespeichert.</p>{/if}
{#if form?.synced !== undefined}<p class="notice ok">{form.synced} Rollen vom Bot synchronisiert.</p>{/if}
{#if form?.error}<p class="notice bad">{form.error}</p>{/if}

{#if !data.discordReady}
	<p class="notice warn">Discord ist noch nicht eingerichtet: Zurzeit können keine Rollen erkannt werden.</p>
{/if}

<form method="POST" action="?/save" use:enhance={keepValues} class="card form">
	<fieldset>
		<legend>Wer darf auf die Seite zugreifen?</legend>
		<label class="choice">
			<input type="radio" name="access" value="all-members" checked={data.access.mode === 'all-members'} />
			Jedes Mitglied des Discord-Servers (die Rollen unten dienen nur dazu, die Offiziere festzulegen)
		</label>
		<label class="choice">
			<input type="radio" name="access" value="mapped-roles" checked={data.access.mode === 'mapped-roles'} />
			Nur Mitglieder mit einer Rolle „Mitglied“ oder „Offizier“
		</label>
	</fieldset>

	<div class="head">
		<p class="muted">
			Die Rollen erscheinen hier, wenn sich ein Mitglied mit dieser Rolle auf der Seite anmeldet.
			{#if data.hasBot}Der Bot kann auch alle Rollen des Servers mit ihrem echten Namen abrufen.{:else}Ohne Bot
				gib ihnen einen Namen zur Orientierung (Discord übermittelt nur ihre ID).{/if}
		</p>
		{#if data.hasBot}
			<button class="secondary" formaction="?/sync" formnovalidate>Über den Bot synchronisieren</button>
		{/if}
	</div>

	{#if data.roles.length === 0}
		<p class="muted">Noch keine Rollen bekannt: Melde dich mit Discord an, um deine zu erkennen.</p>
	{:else}
		<div class="table-wrap">
			<table>
				<thead>
					<tr><th>Rolle</th><th>Angezeigter Name</th><th>Spieler der Seite</th><th>Berechtigung</th></tr>
				</thead>
				<tbody>
					{#each data.roles as r (r.id)}
						<tr>
							<td>
								{#if r.name}<strong>{r.name}</strong><br />{/if}
								<span class="muted mono">{r.id}</span>
								<input type="hidden" name="roleId" value={r.id} />
							</td>
							<td><input name="label-{r.id}" value={r.label ?? ''} placeholder={r.name ?? 'Rollenname'} maxlength="60" /></td>
							<td>{r.members}</td>
							<td>
								<select name="permission-{r.id}" value={r.permission}>
									{#each Object.entries(PERMISSION_LABELS) as [value, label] (value)}<option {value}>{label}</option>{/each}
								</select>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}

	<div class="row"><button>Speichern</button></div>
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
		gap: 0.5rem;
	}
	.choice {
		display: flex;
		gap: 0.5rem;
		align-items: baseline;
		color: var(--text);
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		align-items: center;
		justify-content: space-between;
	}
	.head p {
		margin: 0;
		flex: 1;
		min-width: 16rem;
	}
	.mono {
		font-family: ui-monospace, monospace;
		font-size: 0.8rem;
	}
	td input,
	td select {
		min-width: 9rem;
	}
	.ok,
	.warn {
		border-color: var(--gold);
		margin-bottom: 1rem;
	}
	.warn {
		color: var(--gold);
	}
</style>
