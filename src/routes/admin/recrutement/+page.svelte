<script lang="ts">
	import { enhance } from '$app/forms';
	import { keepValues } from '$lib/forms';

	let { data, form } = $props();
	const s = $derived(data.settings);
</script>

<h1>Rekrutierung</h1>
<p class="muted intro">
	Die Öffnung der Rekrutierung und die gesuchten Klassen stellst du ein unter <a href="/admin/guilde">Gilde</a>. Hier: was
	der Bot tut, wenn eine Bewerbung eingeht oder angenommen wird, und die Fragen an die Bewerber.
</p>

{#if form?.saved}<p class="notice ok">Einstellungen gespeichert.</p>{/if}
{#if form?.tested}<p class="notice ok">Testnachricht gesendet: Prüfe den Kanal auf Discord.</p>{/if}
{#if form?.error}<p class="notice bad">{form.error}</p>{/if}
{#if !data.botReady}
	<p class="notice warn">Der Bot ist noch nicht eingerichtet (Admin → Discord-Verbindung): Die Kanäle können nicht aufgelistet werden.</p>
{:else if data.channelsError}
	<p class="notice warn">{data.channelsError}</p>
{/if}

<form method="POST" action="?/save" use:enhance={keepValues} class="card form">
	<fieldset>
		<legend>Ankunft eines angenommenen Bewerbers</legend>
		<div class="grid">
			<div>
				<label for="arrivalRoleId">Vom Bot vergebene Rolle</label>
				<select id="arrivalRoleId" name="arrivalRoleId" value={s.arrivalRoleId ?? ''}>
					<option value="">— Auswählen —</option>
					{#each data.roles as r (r.id)}<option value={r.id}>{r.name}</option>{/each}
				</select>
				<p class="hint muted">Die Bot-Rolle muss auf Discord über dieser Rolle stehen.</p>
			</div>
			<div>
				<label for="inviteChannelId">Kanal für Einladungen</label>
				<select id="inviteChannelId" name="inviteChannelId" value={s.inviteChannelId ?? ''}>
					<option value="">— Auswählen —</option>
					{#each data.channels as ch (ch.id)}<option value={ch.id}># {ch.name}</option>{/each}
					{#if s.inviteChannelId && !data.channels.some((ch) => ch.id === s.inviteChannelId)}<option value={s.inviteChannelId}>Kanal {s.inviteChannelId}</option>{/if}
				</select>
				<p class="hint muted">Für einen angenommenen Bewerber, der noch nicht auf dem Server ist.</p>
			</div>
		</div>
	</fieldset>

	<fieldset>
		<legend>Meldungen an die Offiziere</legend>
		<div class="grid">
			<div>
				<label for="notifyChannelId">Ankündigungskanal</label>
				<select id="notifyChannelId" name="notifyChannelId" value={s.notifyChannelId ?? ''}>
					<option value="">— Keine Meldungen —</option>
					{#each data.channels as ch (ch.id)}<option value={ch.id}># {ch.name}</option>{/each}
					{#if s.notifyChannelId && !data.channels.some((ch) => ch.id === s.notifyChannelId)}<option value={s.notifyChannelId}>Kanal {s.notifyChannelId}</option>{/if}
				</select>
				<p class="hint muted">Privater Kanal: Erlaube dem Bot, ihn zu sehen, dort zu schreiben und Links einzubetten.</p>
			</div>
			<div>
				<label for="mentionRoleId">Zu erwähnende Rolle</label>
				<select id="mentionRoleId" name="mentionRoleId" value={s.mentionRoleId ?? ''}>
					<option value="">— Niemand —</option>
					{#each data.roles as r (r.id)}<option value={r.id}>@{r.name}</option>{/each}
				</select>
			</div>
		</div>
		<div class="row"><button class="secondary" formaction="?/test" formnovalidate>Testnachricht senden</button></div>
	</fieldset>

	<fieldset>
		<legend>Austritt eines Mitglieds</legend>
		<p class="hint muted intro">
			Wenn ein Mitglied die Gilde im Spiel verlässt (laut Battle.net-Synchronisierung) oder ein Offizier seinen Austritt vermerkt, hat es keinen Zugriff mehr auf die Seite und
			verschwindet aus dem Roster. Die Offiziere werden im Ankündigungskanal benachrichtigt; sie finden es wieder unter <a href="/admin/anciens">Ehemalige Mitglieder</a>.
		</p>
		<label class="check"><input type="checkbox" name="demoteFormer" checked={s.demoteFormer} /> Der Bot entfernt seine Mitgliederrollen auf Discord</label>
		<div class="grid">
			<div>
				<label for="formerRoleId">Stattdessen vergebene Rolle (optional)</label>
				<select id="formerRoleId" name="formerRoleId" value={s.formerRoleId ?? ''}>
					<option value="">— Keine —</option>
					{#each data.roles as r (r.id)}<option value={r.id}>{r.name}</option>{/each}
				</select>
				<p class="hint muted">Zum Beispiel die Gastrolle, damit es auf dem Server bleibt. Die Bot-Rolle muss auf Discord über den Mitgliederrollen stehen.</p>
			</div>
		</div>
	</fieldset>

	<fieldset>
		<legend>Bewerbungen</legend>
		<div>
			<label for="questions">Fragen an die Bewerber (eine pro Zeile)</label>
			<textarea id="questions" name="questions" rows="6">{s.questions.join('\n')}</textarea>
			<p class="hint muted">Startvorlage: {data.defaultQuestions.join(' · ')}</p>
		</div>
		<div class="grid">
			<div>
				<label for="reapplyDays">Wartezeit bis zur erneuten Bewerbung nach einer Ablehnung (Tage)</label>
				<input id="reapplyDays" name="reapplyDays" type="number" min="0" max="365" value={s.reapplyDays} />
			</div>
			<div>
				<label for="reviewDays">Fortschrittsprüfung neuer Mitglieder nach (Tagen)</label>
				<input id="reviewDays" name="reviewDays" type="number" min="7" max="730" value={s.reviewDays} />
				<p class="hint muted">Siehe <a href="/admin/progression">Fortschritt</a>. 90 Tage = etwa 3 Monate.</p>
			</div>
		</div>
	</fieldset>

	<div class="row"><button>Speichern</button></div>
</form>

<style>
	.intro {
		max-width: 65ch;
	}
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
		gap: 0.75rem;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
		gap: 1rem;
	}
	.hint {
		margin: 0.3rem 0 0;
		font-size: 0.82rem;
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
