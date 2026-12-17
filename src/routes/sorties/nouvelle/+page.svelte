<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';

	import { getActivity, getInstance, imageKeys, instanceLabel, instancesFor, levelRange } from '$lib/activities';
	import { addMinutes, deadlineLabel, durationBetween, endsNextDay, formatDuration } from '$lib/time';

	let { data, form } = $props();
	const v = $derived(data.values);
	let submitting = $state(false);

	// Type et instance choisis : préremplissent le titre, et affichent places, niveaux et image.
	let kind = $state<'official' | 'member'>('official');
	let activity = $state('');
	let instanceId = $state('');
	let title = $state('');
	// Heure de fin : suit la durée habituelle du type de sortie tant qu'on ne la change pas.
	let time = $state('');
	let endTime = $state('');
	let endTouched = $state(false);
	$effect.pre(() => {
		kind = v.kind;
		activity = v.activity;
		instanceId = v.instanceId;
		title = v.title;
		time = v.time;
		endTime = v.endTime;
		endTouched = false;
	});
	const member = $derived(kind === 'member');
	// Les membres ne proposent pas de raid : ce sont des sorties officielles.
	const activities = $derived(member ? data.activities.filter((a) => a.id !== 'raid') : data.activities);
	const chosenActivity = $derived(getActivity(activity));
	const choices = $derived(instancesFor(chosenActivity));
	const instance = $derived(getInstance(instanceId));
	const image = $derived(imageKeys(activity || null, instanceId || null).map((k) => data.images[k]).find(Boolean));
	const places = $derived(instance?.size ?? chosenActivity?.limit);
	const shownEnd = $derived(endTouched || !time ? endTime : addMinutes(time, chosenActivity?.duration ?? durationBetween(v.time, v.endTime)));

	function pickKind(next: 'official' | 'member') {
		kind = next;
		if (next === 'member' && activity === 'raid') pickActivity('');
	}
	function pickActivity(id: string) {
		activity = id;
		if (!instancesFor(getActivity(id)).some((i) => i.id === instanceId)) pickInstance('');
	}
	function pickInstance(id: string) {
		const previous = getInstance(instanceId)?.name;
		instanceId = id;
		// Le titre suit l'instance tant qu'il n'a pas été personnalisé.
		const next = getInstance(id)?.name;
		if (next && (!title || title === previous)) title = next;
	}
</script>

<p><a href="/sorties" class="muted">← Termine</a></p>
<h1>{data.kinds.includes('official') ? 'Neuer Termin' : 'Termin vorschlagen'}</h1>
<p class="muted intro">
	Der Termin wird in Raid-Helper erstellt, das ihn auf Discord postet. Die Spieler melden sich auf Discord oder über die
	Seite an. Uhrzeiten in {data.timezone}.
</p>

{#if data.kinds.length > 1}
	<fieldset class="kinds">
		<legend>Veröffentlichen als</legend>
		<label class="choice"><input type="radio" name="kind-choice" value="official" checked={kind === 'official'} onchange={() => pickKind('official')} /> Offizieller Gildentermin</label>
		<label class="choice"><input type="radio" name="kind-choice" value="member" checked={kind === 'member'} onchange={() => pickKind('member')} /> Mitglieder-Termin (Dungeon, Quests… unter Spielern)</label>
	</fieldset>
{/if}

{#if member}
	<p class="card info">
		Dein Termin wird veröffentlicht in <strong>#{data.memberChannel ?? 'Mitglieder-Termine'}</strong>, und du organisierst ihn: Du
		kannst ihn auf seiner Seite ändern oder löschen.
		{#if data.remaining !== null}Noch <strong>{Math.max(data.remaining, 0)}</strong> {data.remaining > 1 ? 'Termine' : 'Termin'} möglich (höchstens 3 anstehende pro Spieler).{/if}
	</p>
{/if}

{#if data.templates.length && !member}
	<div class="templates">
		<label for="modele">Von einer Vorlage ausgehen</label>
		<select id="modele" value={data.template ?? ''} onchange={(e) => goto(`?modele=${e.currentTarget.value}`, { replaceState: true })}>
			<option value="">— Keine —</option>
			{#each data.templates as t (t.id)}<option value={t.id}>{t.name}</option>{/each}
		</select>
	</div>
{/if}

{#if form?.error}<p class="notice bad">{form.error}</p>{/if}
{#if data.channelsError}<p class="notice warn">{data.channelsError}</p>{/if}

{#key data.template}
	<form
		method="POST"
		class="card form"
		use:enhance={() => {
			submitting = true;
			return async ({ update }) => {
				await update({ reset: false });
				submitting = false;
			};
		}}
	>
		<input type="hidden" name="kind" value={kind} />
		<input type="hidden" name="rosterId" value={v.rosterId ?? ''} />
		<div class="grid">
			<div>
				<label for="activity">Termintyp</label>
				<select id="activity" name="activity" value={activity} onchange={(e) => pickActivity(e.currentTarget.value)}>
					<option value="">— Frei —</option>
					{#each activities as a (a.id)}<option value={a.id}>{a.name}</option>{/each}
				</select>
			</div>
			{#if choices.length}
				<div>
					<label for="instanceId">{chosenActivity?.instances === 'raid' ? 'Raid' : 'Dungeon'}</label>
					<select id="instanceId" name="instanceId" value={instanceId} onchange={(e) => pickInstance(e.currentTarget.value)}>
						<option value="">— Auswählen —</option>
						{#each choices as i (i.id)}<option value={i.id}>{instanceLabel(i)}</option>{/each}
					</select>
				</div>
			{:else}
				<input type="hidden" name="instanceId" value="" />
			{/if}
			{#if chosenActivity}
				<div class="facts wide">
					{#if image}<img src={image} alt="" />{/if}
					<p class="muted">
						{places ? `${places} Plätze` : 'Unbegrenzte Plätze'}{instance ? ` · ${levelRange(instance)}` : ''} · Dauer {chosenActivity.duration / 60} Std.
						{#if !image}<br /><span class="small">Kein Bild für diesen Termin: Ein Offizier kann unter Admin → Termine eines hinzufügen.</span>{/if}
					</p>
					{#if instance?.note}<p class="note">{instance.note}</p>{/if}
				</div>
			{/if}
			<div class="wide">
				<label for="title">Titel</label>
				<input id="title" name="title" required minlength="2" maxlength="100" bind:value={title} placeholder="Geschmolzener Kern" />
			</div>
			<div class="wide">
				<label for="description">Description <span class="muted">(wird im Event auf Discord angezeigt)</span></label>
				<textarea
					id="description"
					name="description"
					rows="4"
					maxlength="1500"
					placeholder={"Treffpunkt vor dem Eingang um 20:50 Uhr.\nTränke und Essen mitbringen. Schlüsselquest wenn möglich vorher erledigen."}
				>{v.description}</textarea>
			</div>
			<div>
				<label for="date">Datum</label>
				<input id="date" name="date" type="date" required min={data.today} value={v.date} />
			</div>
			<div>
				<label for="time">Beginn</label>
				<input id="time" name="time" type="time" required bind:value={time} />
			</div>
			<div>
				<label for="endTime">Ende</label>
				<input
					id="endTime"
					name="endTime"
					type="time"
					required
					value={shownEnd}
					oninput={(e) => {
						endTime = e.currentTarget.value;
						endTouched = true;
					}}
				/>
				{#if time && shownEnd}<p class="muted small">Dauer: {formatDuration(durationBetween(time, shownEnd))}{endsNextDay(time, shownEnd) ? ', endet am nächsten Tag' : ''}</p>{/if}
			</div>
			<div>
				<label for="deadline">Anmeldeschluss</label>
				<select id="deadline" name="deadline">
					{#each data.deadlines as h (h)}<option value={h}>{deadlineLabel(h)}</option>{/each}
				</select>
				<p class="muted small">Danach kann sich niemand mehr anmelden oder seine Anmeldung ändern.</p>
			</div>
			{#if !member}
				<div>
					<label for="channelId">Kanal</label>
					<select id="channelId" name="channelId" required value={v.channelId}>
						<option value="">— Auswählen —</option>
						{#each data.channels as ch (ch.id)}<option value={ch.id}># {ch.name}</option>{/each}
					</select>
				</div>
				<div>
					<label for="leaderId">Organisator</label>
					<select id="leaderId" name="leaderId" required value={v.leaderId}>
						<option value="">— Auswählen —</option>
						{#each data.officers as o (o.id)}<option value={o.id}>{o.name}</option>{/each}
					</select>
				</div>
			{/if}
		</div>
		{#if data.canAnnounce}
			<label class="choice everyone">
				<input type="checkbox" name="everyone" checked />
				Alle benachrichtigen: Der Bot antwortet unter dem Termin mit <strong>@everyone</strong>
			</label>
		{/if}
		<div class="row">
			<button disabled={submitting || (member && data.remaining !== null && data.remaining <= 0)}>
				{submitting ? 'Wird in Raid-Helper erstellt…' : member ? 'Termin vorschlagen' : 'Termin erstellen'}
			</button>
		</div>
	</form>
{/key}

<style>
	.everyone {
		margin-block: 1rem;
	}
	.kinds {
		border: 1px solid var(--border);
		border-radius: 6px;
		display: grid;
		gap: 0.4rem;
		margin-bottom: 1rem;
		max-width: 40rem;
	}
	.kinds legend {
		color: var(--muted);
		font-size: 0.9rem;
	}
	.choice {
		display: flex;
		gap: 0.5rem;
		align-items: center;
		color: var(--text);
	}
	.info {
		border-color: var(--gold);
		margin-bottom: 1rem;
	}
	.intro {
		max-width: 65ch;
	}
	.templates {
		display: grid;
		gap: 0.3rem;
		max-width: 20rem;
		margin-bottom: 1rem;
	}
	.form {
		display: grid;
		gap: 1rem;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
		gap: 0.75rem 1rem;
	}
	.wide {
		grid-column: 1 / -1;
	}
	.facts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 1rem;
	}
	.facts img {
		width: min(16rem, 100%);
		aspect-ratio: 16 / 9;
		object-fit: cover;
		border-radius: 6px;
		border: 1px solid var(--border);
	}
	.facts p {
		margin: 0;
	}
	.facts .note {
		flex-basis: 100%;
		color: var(--gold);
	}
	.small {
		font-size: 0.85rem;
	}
	.warn {
		border-color: var(--gold);
		color: var(--gold);
		margin-bottom: 1rem;
	}
</style>
