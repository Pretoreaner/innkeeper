<script lang="ts">
	import Glyph from '$lib/components/Glyph.svelte';
	import OutingIcon from '$lib/components/OutingIcon.svelte';
	import { ROLES, ROLE_ICONS, ROLE_LABELS } from '$lib/roles';
	import { className, classColor, fullName, specName } from '$lib/labels';
	import { RAID_HELPER } from '$lib/game/forever';

	import { enhance } from '$app/forms';
	import { tick } from 'svelte';
	import { deadlineLabel, durationBetween, endsNextDay, formatDuration } from '$lib/time';
	import { keepValues } from '$lib/forms';

	let { data, form } = $props();
	const su = $derived(data.signup);
	let characterId = $state<number | null>(null);
	// Par défaut, le perso et le statut de l'inscription actuelle (sinon le main, présent).
	const chosen = $derived(
		su?.characters.find((c) => c.id === (characterId ?? (su.characters.find((k) => k.name === su.current?.name) ?? su.characters.find((k) => k.isMain))?.id)) ?? null
	);
	// Raid : un perso trop bas ne peut pas prendre de place.
	const tooLow = $derived(Boolean(su?.raidLevel && chosen && chosen.level < su.raidLevel));
	const statuses = $derived<Record<string, string>>((tooLow ? su?.underLevelStatuses : su?.statuses) ?? {});
	const spectating = $derived(su?.current?.category === 'Bench' && su.characters.some((c) => c.name === su.current?.name && su.raidLevel && c.level < su.raidLevel));
	let status = $derived(su?.current && su.current.category in statuses ? su.current.category : tooLow ? 'Bench' : 'present');
	const cfg = $derived(data.config);
	const comp = $derived(data.composition);
	const cmp = $derived(data.roster);

	// Petit groupe (donjon, quêtes…) : objectif 1 tank, 1 soigneur, le reste en DPS.
	const small = $derived(data.event.limit !== null && data.event.limit <= 5);
	const groupSlots = $derived.by(() => {
		const size = data.event.limit ?? 5;
		const dps = comp.byRole.melee.length + comp.byRole.ranged.length;
		return [
			{ label: 'Tank', role: 'tank', have: comp.byRole.tank.length, need: 1 },
			{ label: 'Heiler', role: 'healer', have: comp.byRole.healer.length, need: 1 },
			{ label: 'DPS', role: 'dps', have: dps, need: Math.max(size - 2, 0) }
		];
	});
	const missing = $derived(groupSlots.filter((g) => g.have < g.need).map((g) => `${g.need - g.have} ${g.label}${g.need - g.have > 1 && g.label === 'Tank' ? 's' : ''}`));
	// Peut-être / en retard : ils pourraient compléter le groupe.
	const pendingNote = $derived(
		comp.pending.map((s) => `${s.name} (${ROLE_LABELS[s.likelyRole!].toLowerCase()}, ${(RAID_HELPER.statuses[s.category] ?? s.category).toLowerCase()})`).join(', ')
	);
	const full = $derived(Boolean(data.event.limit && comp.presentCount >= data.event.limit));
	const free = $derived(data.event.limit ? Math.max(data.event.limit - comp.presentCount, 0) : null);

	// Remanier la composition (officiers, organisateur) : glisser-déposer, ou menu « Déplacer… ».
	const STATUS_TARGETS = [
		['Bench', 'Ersatz'],
		['Tentative', 'Vielleicht'],
		['Late', 'Verspätet'],
		['Absence', 'Abwesend']
	] as const;
	const targetLabel = (t: string) => ((ROLES as readonly string[]).includes(t) ? ROLE_LABELS[t as (typeof ROLES)[number]] : (STATUS_TARGETS.find(([k]) => k === t)?.[1] ?? t));
	let arranging = $state(false);
	let dragged = $state<{ id: number; from: string } | null>(null);
	let over = $state<string | null>(null);
	let moving = $state(false);
	let dialog = $state<HTMLDialogElement>();
	// Fenêtre ouverte : déplacement (avec motif facultatif) ou modification d'un motif.
	let pending = $state<{ kind: 'move'; id: number; name: string; target: string } | { kind: 'reason'; moveId: number; name: string; reason: string } | null>(null);
	const placeOf = (s: { role: string | null; category: string }) => s.role ?? s.category;
	const nameOf = (id: number) => [...ROLES.flatMap((r) => [...comp.byRole[r], ...comp.bench[r]]), ...comp.statuses.flatMap((g) => g.signups)].find((s) => s.id === id)?.name ?? '';

	async function open(p: NonNullable<typeof pending>) {
		pending = p;
		await tick();
		dialog?.showModal();
		dialog?.querySelector('textarea')?.focus();
	}
	const move = (id: number, target: string) => open({ kind: 'move', id, name: nameOf(id), target });
	const draggable = (s: { id: number; role: string | null; category: string }) =>
		arranging && !moving
			? {
					draggable: true,
					ondragstart: (e: DragEvent) => {
						e.dataTransfer?.setData('text/plain', String(s.id));
						if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
						dragged = { id: s.id, from: placeOf(s) };
					},
					ondragend: () => {
						dragged = null;
						over = null;
					}
				}
			: {};
	const dropzone = (target: string) =>
		arranging
			? {
					ondragover: (e: DragEvent) => {
						if (!dragged || dragged.from === target) return;
						e.preventDefault();
						over = target;
					},
					ondragleave: (e: DragEvent) => {
						if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) over = over === target ? null : over;
					},
					ondrop: (e: DragEvent) => {
						e.preventDefault();
						const d = dragged;
						dragged = null;
						over = null;
						if (d && d.from !== target) move(d.id, target);
					}
				}
			: {};

	// Formulaire « Modifier la sortie » : début et fin, pour afficher la durée.
	let editTime = $state('');
	let editEnd = $state('');
	$effect.pre(() => {
		editTime = data.edit?.values.time ?? '';
		editEnd = data.edit?.values.endTime ?? '';
	});

	function submit(e: Event) {
		(e.currentTarget as HTMLSelectElement).form?.requestSubmit();
	}
</script>

<a class="back" href="/sorties"><Glyph name="arrow-left" size={16} /> Termine</a>

<header class="head">
	{#if data.event.image}<img class="cover" src={data.event.image} alt="" />{/if}
	<div class="head-row">
		<div class="title-row">
			<OutingIcon activity={data.event.type?.activity} size={64} />
			<div>
				<p class="eyebrow">{[data.event.type?.label, data.event.limit && `${data.event.limit} places`].filter(Boolean).join(' · ') || 'Termin'}</p>
				<h1>{data.event.title}</h1>
				<p class="meta muted">
					{data.event.when}{#if data.event.leader}{' '}· organisiert von {data.event.leader}{/if}
				</p>
				{#if data.event.note}<p class="note">{data.event.note}</p>{/if}
				{#if !data.closing.started}
					<p class="closing small" class:shut={data.closing.closed}>
						<Glyph name={data.closing.closed ? 'warning' : 'check'} size={14} />
						{#if data.closing.closed}Anmeldung geschlossen{:else if data.closing.early}Anmeldung offen bis {data.closing.day}, {data.closing.at} Uhr{:else}Anmeldung offen bis zum Beginn des Termins{/if}
					</p>
				{/if}
			</div>
		</div>
		<div class="actions">
			<a class="button secondary small" href="https://raid-helper.dev/event/{data.event.id}" target="_blank" rel="noopener"><Glyph name="external" size={16} /> Raid-Helper</a>
			<a class="button secondary small" href="/sorties/{data.event.id}?actualiser" data-sveltekit-reload title="Anmeldungen bei Raid-Helper neu laden"><Glyph name="refresh" size={16} /> Aktualisieren</a>
			{#if data.canManage && !data.closing.started}
				<form method="POST" action={data.closing.closed ? '?/reopenSignups' : '?/closeSignups'} use:enhance>
					<button class="secondary small">{data.closing.closed ? 'Anmeldung wieder öffnen' : 'Anmeldung schließen'}</button>
				</form>
			{/if}
			{#if data.canDelete}
				<form
					method="POST"
					action="?/delete"
					use:enhance
					onsubmit={(e) => {
						const n = comp.presentCount + comp.benchCount + comp.spectatorCount;
						if (!window.confirm(`„${data.event.title}“ löschen? Die Nachricht verschwindet aus Discord${n ? ` und die ${n} Anmeldungen gehen verloren` : ''}.`)) e.preventDefault();
					}}
				>
					<button class="danger small"><Glyph name="trash" size={16} /> Löschen</button>
				</form>
			{/if}
		</div>
	</div>
	{#if form?.deleteError}<p class="notice bad"><Glyph name="warning" /> {form.deleteError}</p>{/if}
	{#if data.announceError}<p class="notice warn"><Glyph name="warning" /> Termin erstellt, aber der Bot konnte nicht alle benachrichtigen ({data.announceError}).</p>{/if}
	{#if form?.closeError}<p class="notice bad"><Glyph name="warning" /> {form.closeError}</p>{/if}
	{#if form?.closeDone}<p class="notice ok"><Glyph name="check" /> {form.closeDone}</p>{/if}
	{#if form?.edited}<p class="notice ok"><Glyph name="check" /> Termin geändert, auf der Seite wie auf Discord.</p>{/if}
</header>

{#if data.edit}
	{@const ev = data.edit.values}
	<details class="card edit" open={Boolean(form?.editError)}>
		<summary><Glyph name="pencil" size={16} /> Termin bearbeiten</summary>
		{#if form?.editError}<p class="error">{form.editError}</p>{/if}
		<form method="POST" action="?/edit" use:enhance={keepValues} class="edit-form">
			<div class="wide">
				<label for="edit-title">Titel</label>
				<input id="edit-title" name="title" required minlength="2" maxlength="100" value={ev.title} />
			</div>
			<div class="wide">
				<label for="edit-description">Description <span class="muted">(wird im Event auf Discord angezeigt)</span></label>
				<textarea id="edit-description" name="description" rows="4" maxlength="1500">{ev.description}</textarea>
			</div>
			<div>
				<label for="edit-date">Datum</label>
				<input id="edit-date" name="date" type="date" required value={ev.date} />
			</div>
			<div>
				<label for="edit-time">Beginn ({data.edit.timezone})</label>
				<input id="edit-time" name="time" type="time" required bind:value={editTime} />
			</div>
			<div>
				<label for="edit-end">Ende</label>
				<input id="edit-end" name="endTime" type="time" required bind:value={editEnd} />
				{#if editTime && editEnd}<p class="muted small">Dauer: {formatDuration(durationBetween(editTime, editEnd))}{endsNextDay(editTime, editEnd) ? ', endet am nächsten Tag' : ''}</p>{/if}
			</div>
			<div>
				<label for="edit-deadline">Anmeldeschluss</label>
				<select id="edit-deadline" name="deadline" value={ev.deadline}>
					{#each data.edit.deadlines as h (h)}<option value={h}>{deadlineLabel(h)}</option>{/each}
					{#if !(data.edit.deadlines as readonly number[]).includes(ev.deadline)}<option value={ev.deadline}>{deadlineLabel(ev.deadline)}</option>{/if}
				</select>
			</div>
			{#if data.edit.officers}
				<div>
					<label for="edit-leader">Organisator</label>
					<select id="edit-leader" name="leaderId" required value={ev.leaderId}>
						{#if ev.leaderId && !data.edit.officers.some((o) => o.id === ev.leaderId)}<option value={ev.leaderId}>{data.event.leader || ev.leaderId}</option>{/if}
						{#each data.edit.officers as o (o.id)}<option value={o.id}>{o.name}</option>{/each}
					</select>
				</div>
			{:else}
				<input type="hidden" name="leaderId" value={ev.leaderId} />
			{/if}
			<div class="wide row"><button>Änderungen speichern</button></div>
		</form>
	</details>
{/if}

<div class="layout" class:solo={!su && !(data.rosters.length && !small)}>
	<div class="comp">
		<div class="summary">
			<span class="serif num filled">{comp.presentCount}{#if data.event.limit}<small> / {data.event.limit}</small>{/if}</span>
			<div>
				{#if full}
					<span class="badge good"><Glyph name="check" size={14} /> Voll</span>
				{:else if free !== null}
					<span class="badge warn">{free} {free > 1 ? 'Plätze' : 'Platz'} frei</span>
				{:else}
					<span class="badge plain">Angemeldete</span>
				{/if}
				<p class="muted small">
					{#if comp.benchCount}{comp.benchCount} auf der Ersatzbank{:else}Niemand auf der Ersatzbank{/if}{#if comp.spectatorCount}{' · '}{comp.spectatorCount} Zuschauer{/if}
				</p>
			</div>
		</div>
		{#if comp.withoutAccount || comp.withoutCharacter || comp.underLevelCount}
			<p class="notice warn">
				<Glyph name="warning" />
				<span>
					{#if comp.withoutAccount}{comp.withoutAccount} {comp.withoutAccount > 1 ? 'Angemeldete' : 'Angemeldeter'} ohne Konto auf der Seite.{/if}
					{#if comp.withoutCharacter}{comp.withoutCharacter} ohne Charakter der angemeldeten Klasse.{/if}
					{#if comp.underLevelCount}{comp.underLevelCount} ohne die nötige Stufe für diesen Raid.{/if}
				</span>
			</p>
		{/if}

		{#if small}
			<section class="strip" aria-label="Gruppenaufstellung">
				{#each groupSlots as g (g.label)}
					<span class="slot" class:done={g.have >= g.need}>
						{#if g.role !== 'dps'}<span class="mark" style:color="var(--r-{g.role})"><Glyph name={ROLE_ICONS[g.role as 'tank' | 'healer']} size={16} /></span>{:else}<span class="mark" style:color="var(--r-melee)"><Glyph name="swords" size={16} /></span>{/if}
						{g.label} <strong class="num">{g.have}/{g.need}</strong>
					</span>
				{/each}
				<span class="strip-note" class:ok={!missing.length}>
					{missing.length ? `Es fehlt: ${missing.join(', ')}.` : 'Gruppe in allen Rollen vollständig.'}
					{#if pendingNote}<span class="pending muted">Ausstehend: {pendingNote}.</span>{/if}
				</span>
			</section>
		{:else}
			<section class="strip" aria-label="Vorhandene Klassen, nützlich für Raid-Buffs">
				{#each cfg.classes as c (c.id)}
					{@const n = comp.byClass[c.id] ?? 0}
					<span class="cover-class" class:none={!n} title={n ? `${n} ${c.name}` : `Kein ${c.name}: Seine Buffs werden fehlen`}>
						<span class="dot" style:--c={c.color}></span>{c.name}<strong class="num">{n}</strong>
					</span>
				{/each}
			</section>
		{/if}

		{#if data.canArrange}
			<div class="arrange" class:on={arranging}>
				<button type="button" class="secondary small" aria-pressed={arranging} onclick={() => (arranging = !arranging)}>
					<Glyph name={arranging ? 'check' : 'pencil'} size={16} />
					{arranging ? 'Fertig' : 'Aufstellung umbauen'}
				</button>
				{#if arranging}
					<p class="muted small">Zieh eine Anmeldung auf eine Rolle oder einen Status, oder wähle „Verschieben …“ in ihrer Zeile. Die Änderung geht sofort an Raid-Helper und Discord.</p>
					<div class="zones" aria-label="Statuts">
						{#each STATUS_TARGETS as [key, label] (key)}
							<span class="zone" class:over={over === key} {...dropzone(key)}>{label}</span>
						{/each}
					</div>
				{/if}
			</div>
		{/if}
		{#if data.canManage}
			{#if moving}<p class="notice"><Glyph name="refresh" /> Wird gespeichert …</p>{/if}
			{#if form?.moveError}<p class="notice bad"><Glyph name="warning" /> {form.moveError}</p>{/if}
			{#if form?.moved && !moving}<p class="notice ok"><Glyph name="check" /> {form.moved}</p>{/if}
			<dialog bind:this={dialog} class="card move-dialog" onclose={() => (pending = null)}>
				{#if pending}
					<form
						method="POST"
						action={pending.kind === 'move' ? '?/move' : '?/reason'}
						use:enhance={() => {
							moving = true;
							dialog?.close();
							return async ({ update }) => {
								await update();
								moving = false;
							};
						}}
					>
						<h2>{pending.kind === 'move' ? `${pending.name} verschieben nach ${targetLabel(pending.target)}` : `Grund für die Verschiebung von ${pending.name}`}</h2>
						{#if pending.kind === 'move'}
							<input type="hidden" name="signupId" value={pending.id} />
							<input type="hidden" name="target" value={pending.target} />
						{:else}
							<input type="hidden" name="moveId" value={pending.moveId} />
						{/if}
						<label for="move-reason">Grund <span class="muted">(freiwillig)</span></label>
						<textarea id="move-reason" name="reason" rows="3" maxlength="300" placeholder="z. B.: noch nicht Stufe 60, wir brauchen noch einen Heiler">{pending.kind === 'reason' ? pending.reason : ''}</textarea>
						<p class="muted small">Sichtbar für {pending.name} und die Organisatoren; der Bot schickt ihn {pending.name} auch als Direktnachricht.</p>
						<div class="row">
							<button>{pending.kind === 'move' ? 'Verschieben' : 'Grund speichern'}</button>
							<button type="button" class="link" onclick={() => dialog?.close()}>Abbrechen</button>
						</div>
					</form>
				{/if}
			</dialog>
		{/if}

		{#snippet moved(s: { userId: string; name: string }, withName = false)}
			{@const m = data.moves[s.userId]}
			{#if m}
				<span class="moved small">
					{withName ? `${s.name}: v` : 'V'}erschoben nach {m.to} von {m.movedBy}{#if m.reason}{' · '}„{m.reason}“{/if}
					{#if data.canManage}<button type="button" class="link small" onclick={() => open({ kind: 'reason', moveId: m.id, name: s.name, reason: m.reason ?? '' })}>{m.reason ? 'Grund ändern' : 'Grund hinzufügen'}</button>{/if}
				</span>
			{/if}
		{/snippet}

		{#snippet mover(s: { id: number; name: string; role: string | null; category: string })}
			{#if arranging}
				<select class="mover" aria-label="{s.name} verschieben" value="" disabled={moving} onchange={(e) => {
						const target = e.currentTarget.value;
						e.currentTarget.value = '';
						if (target) move(s.id, target);
					}}>
					<option value="">Verschieben …</option>
					{#each [...ROLES, ...STATUS_TARGETS.map(([k]) => k)] as t (t)}
						{#if t !== placeOf(s)}<option value={t}>{targetLabel(t)}</option>{/if}
					{/each}
				</select>
			{/if}
		{/snippet}

		<div class="roles" class:arranging>
			{#each ROLES as r (r)}
				<section class:over={over === r} {...dropzone(r)}>
					<h2>
						<span class="mark" style:color="var(--r-{r})"><Glyph name={ROLE_ICONS[r]} size={18} /></span>
						{ROLE_LABELS[r]} <span class="muted num">{comp.byRole[r].length}</span>
						{#if comp.backups[r].length}<span class="backup muted" title="Angemeldete mit anderer Rolle, die sie übernehmen können (Zweitspezialisierung oder Twink)">+{comp.backups[r].length} möglich</span>{/if}
					</h2>
					<ul>
						{#each comp.byRole[r] as s (s.id)}
							<li {...draggable(s)}>
								<span class="pos muted num">{s.position}</span>
								<span class="dot" style:--c={s.class ? classColor(cfg, s.class) : 'transparent'}></span>
								<div class="who">
									<strong>{s.name}</strong>
									<span class="muted small">
										{#if s.class}{className(cfg, s.class)}{#if s.spec}{' '}{specName(cfg, s.class, s.spec)}{/if}{:else}{s.rhSpec ?? '?'}{/if}
										{#if s.otherRoles.length}{' · '}kann auch {#each s.otherRoles as o, i (o.role)}{i ? ', ' : ''}{ROLE_LABELS[o.role].toLowerCase()} ({o.via}){/each}{/if}
									</span>
									{#if !s.player}
										<span class="flag small">Kein Konto auf der Seite</span>
									{:else if !s.character}
										<span class="flag small"><a href="/joueurs/{s.player.id}">{s.player.displayName}</a>: kein Charakter {s.class ? className(cfg, s.class) : ''} eingetragen</span>
									{:else if s.underLevel}
										<span class="flag small">Stufe {s.character.level}: zu niedrig für diesen Raid</span>
									{/if}
									{#if s.note}<span class="muted small">„{s.note}“</span>{/if}
									{@render moved(s)}
								</div>
								{#if s.player && s.character}
									<a class="site muted small" href="/joueurs/{s.player.id}" title="{fullName(s.character)}, {s.character.isMain ? 'Main' : 'Twink'}">
										{s.character.isMain ? '' : 'Twink · '}St. {s.character.level}
									</a>
								{/if}
								{@render mover(s)}
							</li>
						{:else}
							<li class="none muted small">Zurzeit niemand</li>
						{/each}
					</ul>
					{#if comp.bench[r].length}
						<p class="bench small">
							<span class="muted">Auf der Ersatzbank:</span>
							{#each comp.bench[r] as b, i (b.id)}{i ? ', ' : ' '}<span class="cls" {...draggable(b)}><span class="dot" style:--c={b.class ? classColor(cfg, b.class) : 'transparent'}></span>{b.name}</span>{@render mover(b)}{/each}
						</p>
						{#each comp.bench[r] as b (b.id)}{@render moved(b, true)}{/each}
					{/if}
				</section>
			{/each}
		</div>

		{#if comp.statuses.length || comp.unknown.length}
			<section class="others">
				{#each comp.statuses as g (g.key)}
					<div class="status-group">
						<p class="muted small">{g.label} <span class="num">({g.signups.length})</span></p>
						<ul>
							{#each g.signups as s (s.id)}
								<li {...draggable(s)}>
									<span class="dot" style:--c={s.class ? classColor(cfg, s.class) : 'transparent'}></span>
									<div class="who">
										<strong>{s.name}</strong>
										<span class="muted small">
											{#if s.likelyRole}<span class="mark" style:color="var(--r-{s.likelyRole})" title={ROLE_LABELS[s.likelyRole]}><Glyph name={ROLE_ICONS[s.likelyRole]} size={14} /></span>{/if}
											{#if s.class}{className(cfg, s.class)}{#if s.spec}{' '}{specName(cfg, s.class, s.spec)}{/if}{:else if !s.player}kein Konto auf der Seite{:else}kein Charakter im Eintrag{/if}
											{#if s.fromSheet}<span title="Raid-Helper hat keine Spezialisierung für diese Anmeldung: Es ist der Main aus dem Eintrag"> · laut Eintrag</span>{/if}
										</span>
										{@render moved(s)}
									</div>
									{#if s.player && s.character}
										<a class="site muted small" href="/joueurs/{s.player.id}" title="{fullName(s.character)}, {s.character.isMain ? 'Main' : 'Twink'}">
											{s.character.isMain ? '' : 'Twink · '}St. {s.character.level}
										</a>
									{/if}
									{@render mover(s)}
								</li>
							{/each}
						</ul>
					</div>
				{/each}
				{#if comp.unknown.length}
					<div>
						<p class="muted small">Nicht zugeordnet <span class="num">({comp.unknown.length})</span></p>
						<p>{comp.unknown.map((s) => `${s.name} (${s.category})`).join(', ')}</p>
					</div>
				{/if}
			</section>
		{/if}

		{#if cmp}
			<section class="compare-res">
				<h2>Vergleich mit „{cmp.name}“</h2>
				<div class="cmp-roles">
					{#each ROLES as r (r)}
						<div class:short={cmp.signed[r] < cmp.target[r]}>
							<span class="muted small"><span class="mark" style:color="var(--r-{r})"><Glyph name={ROLE_ICONS[r]} size={14} /></span> {ROLE_LABELS[r]}</span>
							<strong class="serif num">{cmp.signed[r]} / {cmp.target[r]}</strong>
						</div>
					{/each}
				</div>
				<p class="muted small">Angemeldete aus dem Roster / in „{cmp.name}“ eingeplante Charaktere, nach Rolle.</p>
				<div class="cmp-lists">
					<div>
						<h3>Angemeldete aus dem Roster <span class="muted num">({cmp.registered.length})</span></h3>
						<ul>
							{#each cmp.registered as m (m.id)}
								<li>
									<span class="cls"><span class="dot" style:--c={classColor(cfg, m.class)}></span>{m.name}</span>
									<span class="muted">· {m.player}</span>
									{#if m.otherCharacter}
										<span class="flag">mit einem anderen Charakter angemeldet ({m.signup.class ? className(cfg, m.signup.class) : m.signup.name})</span>
									{/if}
								</li>
							{/each}
						</ul>
					</div>
					<div>
						<h3>Fehlende aus dem Roster <span class="muted num">({cmp.missing.length})</span></h3>
						<ul>
							{#each cmp.missing as m (m.id)}
								<li>
									<span class="cls"><span class="dot" style:--c={classColor(cfg, m.class)}></span>{m.name}</span>
									<span class="muted">· {m.player} · {ROLE_LABELS[m.role]}</span>
									<span class={m.status ? 'muted' : 'flag'}>{m.status ?? 'nicht angemeldet'}</span>
								</li>
							{/each}
						</ul>
					</div>
					<div>
						<h3>Angemeldete außerhalb des Rosters <span class="muted num">({cmp.outsiders.length})</span></h3>
						<ul>
							{#each cmp.outsiders as s (s.id)}
								<li>
									{s.name}
									<span class="muted">· {s.class ? className(cfg, s.class) : (s.rhSpec ?? '?')}{s.role ? ` · ${ROLE_LABELS[s.role]}` : ''}</span>
								</li>
							{/each}
						</ul>
					</div>
				</div>
			</section>
		{/if}
	</div>

	{#if su || (data.rosters.length && !small)}
		<aside class="side">
			{#if su}
				<section class="card signup">
					<h2>Meine Anmeldung</h2>
					{#if su.current}
						<p>
							Angemeldet mit <strong>{su.current.name}</strong> ·
							{spectating ? 'Zuschauer' : RAID_HELPER.roles[su.current.category] ? ROLE_LABELS[RAID_HELPER.roles[su.current.category]] : (RAID_HELPER.statuses[su.current.category] ?? su.current.category)}{su.current.spec ? ` (${su.current.spec.replace(/1$/, '')})` : ''}
						</p>
						{@const m = data.moves[data.me ?? '']}
						{#if m}<p class="notice small">Verschoben nach {m.to} von {m.movedBy}{m.reason ? `: „${m.reason}“` : '.'}</p>{/if}
					{:else}
						<p class="muted small">Noch nicht angemeldet. Die Anmeldung erscheint auch in der Raid-Helper-Nachricht auf Discord.</p>
					{/if}
					{#if form?.signupError}<p class="error">{form.signupError}</p>{/if}
					{#if su.closed}
						<p class="muted small">Die Anmeldung ist geschlossen. Für Änderungen wende dich an den Organisator.</p>
					{:else if su.characters.length}
						<form method="POST" action="?/signup" use:enhance={keepValues} class="signup-form">
							<div>
								<label for="characterId">Charakter</label>
								<select id="characterId" name="characterId" value={chosen?.id ?? ''} onchange={(e) => (characterId = Number(e.currentTarget.value))}>
									{#each su.characters as c (c.id)}<option value={c.id}>{c.name} · {className(cfg, c.class)}{c.isMain ? ' (Main)' : ''}</option>{/each}
								</select>
							</div>
							<div>
								<label for="status">Status</label>
								<select id="status" name="status" bind:value={status}>
									{#each Object.entries(statuses) as [key, label] (key)}<option value={key}>{label}</option>{/each}
								</select>
								{#if tooLow && chosen}<p class="muted small">Raid nur für Stufe {su.raidLevel} ({chosen.name} ist Stufe {chosen.level}). Du kannst als Zuschauer dabei sein, ohne einen Platz zu belegen.</p>{/if}
							</div>
							{#if chosen && chosen.role2 && (status === 'present' || status === 'Bench')}
								<div>
									<label for="slot">Spez.</label>
									<select id="slot" name="slot">
										<option value="main">{chosen.spec ? specName(cfg, chosen.class, chosen.spec) : ROLE_LABELS[chosen.role]}</option>
										<option value="second">{chosen.spec2 ? specName(cfg, chosen.class, chosen.spec2) : ROLE_LABELS[chosen.role2]}</option>
									</select>
								</div>
							{/if}
							<button>{su.current ? 'Meine Anmeldung ändern' : 'Anmelden'}</button>
							{#if su.current}<button class="link quit" formaction="?/cancel" formnovalidate>Abmelden</button>{/if}
						</form>
					{:else}
						<p class="muted small">Erstelle zuerst deinen Charaktereintrag unter <a href="/persos/nouveau">Meine Charaktere</a>.</p>
					{/if}
				</section>
			{/if}

			{#if data.rosters.length && !small}
				<form method="GET" class="compare">
					<label for="roster">Mit einem Roster vergleichen</label>
					<select id="roster" name="roster" value={cmp?.id ?? ''} onchange={submit}>
						<option value="">Keine</option>
						{#each data.rosters as r (r.id)}<option value={r.id}>{r.name}</option>{/each}
					</select>
					<noscript><button>Vergleichen</button></noscript>
				</form>
			{/if}
		</aside>
	{/if}
</div>

<style>
	.closing {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		margin: 0.5rem 0 0;
		color: var(--muted);
	}
	.closing.shut {
		color: var(--gold);
		font-weight: 600;
	}
	.arrange {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1rem;
		margin-block: 1rem;
	}
	.arrange p {
		flex: 1 1 18rem;
		margin: 0;
	}
	.zones {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		flex-basis: 100%;
	}
	.zone {
		padding: 0.5rem 0.875rem;
		border: 1px dashed var(--border-strong);
		border-radius: var(--radius);
		font-size: 0.875rem;
	}
	.zone.over,
	.roles.arranging section.over {
		outline: 2px dashed var(--gold);
		outline-offset: 4px;
		background: color-mix(in srgb, var(--gold) 8%, transparent);
	}
	[draggable='true'] {
		cursor: grab;
	}
	.moved {
		display: block;
		color: var(--gold);
	}
	.moved .link {
		margin-left: 0.375rem;
	}
	.move-dialog {
		width: min(30rem, calc(100vw - 2rem));
		color: inherit;
	}
	.move-dialog::backdrop {
		background: rgb(0 0 0 / 0.6);
	}
	.move-dialog h2 {
		margin-top: 0;
		font-size: 1.25rem;
	}
	.move-dialog form {
		display: grid;
		gap: 0.625rem;
	}
	.mover {
		width: auto;
		max-width: 9rem;
		min-height: 0;
		padding: 0.25rem 0.5rem;
		font-size: 0.8125rem;
	}
	.title-row {
		display: flex;
		align-items: center;
		gap: 1rem;
		min-width: 0;
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		font-weight: 500;
		text-decoration: none;
	}
	.head {
		padding-block: 1.25rem 2.5rem;
	}
	.cover {
		display: block;
		width: 100%;
		max-height: 16rem;
		margin-bottom: 1.5rem;
		object-fit: cover;
		border-radius: var(--radius);
	}
	.head-row {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 1rem 1.5rem;
	}
	.head h1 {
		margin-top: 0.375rem;
	}
	.meta {
		margin: 0.75rem 0 0;
		font-size: 1.0625rem;
	}
	.note {
		margin: 0.4rem 0 0;
		color: var(--gold);
	}
	.meta::first-letter {
		text-transform: uppercase;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.head .notice {
		margin: 1.25rem 0 0;
	}
	.edit {
		margin-bottom: 2.5rem;
	}
	.edit summary {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-weight: 600;
	}
	.edit-form {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
		gap: 0.75rem 1rem;
		margin-top: 1rem;
	}
	.edit-form .wide {
		grid-column: 1 / -1;
	}
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 21rem;
		gap: 4rem;
		align-items: start;
	}
	.layout.solo {
		grid-template-columns: minmax(0, 1fr);
	}
	.summary {
		display: flex;
		align-items: center;
		gap: 1.25rem;
		margin-bottom: 1.5rem;
	}
	.filled {
		font-size: 3.5rem;
		line-height: 1;
	}
	.filled small {
		font-size: 1.5rem;
		color: var(--muted);
	}
	.summary p {
		margin: 0.25rem 0 0;
	}
	.mark {
		display: inline-flex;
	}
	.strip {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1.25rem;
		margin-bottom: 2.5rem;
		padding-block: 1rem;
		border-block: 1px solid var(--border);
		font-size: 0.9375rem;
	}
	.slot,
	.cover-class {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}
	.slot strong,
	.cover-class strong {
		font-weight: 600;
	}
	.slot:not(.done) strong {
		color: var(--warn);
	}
	.cover-class.none {
		color: var(--warn);
	}
	.strip-note {
		margin-left: auto;
		color: var(--warn);
	}
	.strip-note.ok {
		color: var(--good);
	}
	.roles {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 2.5rem 3rem;
	}
	.roles h2 {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin: 0 0 0.625rem;
		font-size: 1.25rem;
	}
	.backup {
		margin-left: auto;
		font-family: var(--font-body);
		font-size: 0.8125rem;
		font-weight: 500;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.roles li {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding-block: 0.625rem;
		border-top: 1px solid var(--border);
	}
	.roles li .dot {
		width: 12px;
		height: 12px;
	}
	.pos {
		min-width: 1.25rem;
		font-size: 0.8125rem;
		text-align: right;
	}
	.who {
		flex: 1;
		display: grid;
		min-width: 0;
		line-height: 1.35;
	}
	.who strong {
		font-weight: 600;
	}
	.site {
		white-space: nowrap;
		text-decoration: none;
	}
	.flag {
		color: var(--warn);
	}
	.flag a {
		color: inherit;
	}
	.none {
		padding-block: 0.75rem;
	}
	.bench {
		margin: 0.25rem 0 0;
		padding-top: 0.625rem;
		border-top: 1px dashed var(--border);
	}
	.others {
		display: flex;
		flex-wrap: wrap;
		gap: 1.5rem 4rem;
		margin-top: 2.5rem;
		padding-top: 1.5rem;
		border-top: 1px solid var(--border);
	}
	.others p {
		margin: 0;
	}
	.status-group {
		display: grid;
		gap: 0.375rem;
		min-width: min(16rem, 100%);
	}
	.status-group ul {
		display: grid;
		gap: 0.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.status-group li {
		display: flex;
		align-items: center;
		gap: 0.625rem;
	}
	.status-group li .dot {
		width: 12px;
		height: 12px;
	}
	.status-group .mark {
		display: inline-flex;
		vertical-align: -2px;
		margin-right: 0.125rem;
	}
	.pending {
		display: block;
	}
	.compare-res {
		display: grid;
		gap: 1rem;
		margin-top: 3rem;
		padding-top: 2rem;
		border-top: 1px solid var(--border);
	}
	.compare-res h2 {
		margin: 0;
	}
	.compare-res p {
		margin: 0;
	}
	.cmp-roles {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr));
		gap: 1rem;
	}
	.cmp-roles div {
		display: grid;
		gap: 0.25rem;
	}
	.cmp-roles span {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
	}
	.cmp-roles strong {
		font-size: 1.75rem;
		line-height: 1;
	}
	.cmp-roles .short strong {
		color: var(--warn);
	}
	.cmp-lists {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
		gap: 1.5rem;
	}
	.cmp-lists h3 {
		margin: 0 0 0.5rem;
		font-size: 1rem;
	}
	.cmp-lists ul {
		display: grid;
		gap: 0.375rem;
		font-size: 0.9375rem;
	}
	.side {
		position: sticky;
		top: 96px;
		display: grid;
		gap: 2rem;
	}
	.signup {
		display: grid;
		gap: 0.75rem;
	}
	.signup h2 {
		margin: 0;
		font-size: 1.25rem;
	}
	.signup p {
		margin: 0;
	}
	.signup-form {
		display: grid;
		gap: 0.75rem;
	}
	.quit {
		justify-self: center;
		color: var(--muted);
		font-size: 0.875rem;
	}
	.compare {
		padding-inline: 1.5rem;
	}
	@media (max-width: 960px) {
		.layout {
			display: flex;
			flex-direction: column-reverse;
			gap: 2rem;
			align-items: stretch;
		}
		.side {
			position: static;
		}
		.compare {
			padding-inline: 0;
		}
	}
	@media (max-width: 640px) {
		.roles {
			grid-template-columns: 1fr;
			gap: 2rem;
		}
		.head {
			padding-bottom: 1.5rem;
		}
		.strip-note {
			margin-left: 0;
		}
	}
</style>
