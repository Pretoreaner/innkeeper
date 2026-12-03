<script lang="ts">
	import { LOCALE } from '$lib/lang';
	import { formatMoney } from '$lib/money';
	import { enhance } from '$app/forms';
	import { keepValues } from '$lib/forms';
	import { housesForGuild } from '$lib/auction-houses';

	let { data, form } = $props();
	const when = new Intl.DateTimeFormat(LOCALE.bcp47, { dateStyle: 'medium', timeStyle: 'short' });
	const day = new Intl.DateTimeFormat(LOCALE.bcp47, { dateStyle: 'medium', timeZone: 'UTC' });
	// Vorauswahl nach dem Gildenprofil (Servertyp, Fraktion); „alle anzeigen“ hebt sie auf.
	// Das gewählte Haus bleibt immer in der Liste.
	let showAll = $state(false);
	const suitable = $derived(housesForGuild(data.houses, data.guildFilter));
	const filtered = $derived(!showAll && suitable.length > 0);
	const shown = $derived(filtered ? data.houses.filter((h) => suitable.includes(h) || `${h.ruleset}:${h.house}` === data.auction) : data.houses);
	const FACTION_LABELS = { alliance: 'Allianz', horde: 'Horde', both: 'beide Fraktionen' } as const;
	const filterLabel = $derived(
		[data.guildFilter.serverLabel, data.guildFilter.faction ? FACTION_LABELS[data.guildFilter.faction] : null].filter(Boolean).join(', ')
	);
	// Liste des HV groupée par type de règles (JcE, JcJ…).
	const rulesets = $derived([...new Set(shown.map((h) => h.rulesetName))]);
	const prices = $derived(form && 'prices' in form ? form.prices : null);
	const comparison = $derived(form && 'comparison' in form ? form.comparison : null);
</script>

<h1>Handwerksaufträge</h1>
<p class="muted intro">
	Die Mitglieder bestellen ein Rezept über die Seite <a href="/artisans">Handwerker</a> und verfolgen ihre Aufträge unter
	<a href="/commandes">Aufträge</a>. Der Bot kündigt jeden Auftrag im gewählten Kanal an und aktualisiert seine Nachricht, wenn er angenommen,
	geliefert oder storniert wird.
</p>

{#if form && 'saved' in form && form.saved}<p class="notice ok">Einstellungen gespeichert.</p>{/if}
{#if prices}<p class="notice {prices.ok ? 'ok' : 'bad'}">{prices.message}</p>{/if}
{#if form && 'error' in form && form.error}<p class="notice bad">{form.error}</p>{/if}
{#if data.channelsError}<p class="notice warn">{data.channelsError}</p>{/if}

<form method="POST" action="?/save" use:enhance={keepValues} class="card form">
	<div>
		<label for="channelId">Kanal für Aufträge</label>
		<select id="channelId" name="channelId" value={data.channelId ?? ''}>
			<option value="">— Keiner: Die Aufträge bleiben auf der Seite —</option>
			{#each data.channels as ch (ch.id)}<option value={ch.id}># {ch.name}</option>{/each}
			{#if data.channelId && !data.channels.some((ch) => ch.id === data.channelId)}<option value={data.channelId}>Kanal {data.channelId}</option>{/if}
		</select>
		<p class="hint muted">
			Empfohlen: ein Kanal, in dem nur der Bot schreibt; die Mitglieder besprechen einen Auftrag in einem Thread unter der Ankündigung. Der Bot muss
			den Kanal sehen, Nachrichten senden, Links einbetten und den Verlauf lesen können.
		</p>
	</div>

	<div>
		<label for="auction">Auktionshaus (Materialpreise)</label>
		{#if !data.battlenet}
			<p class="muted">Verbinde zuerst Battle.net unter <a href="/admin/import">Spielimport</a>: Es liefert die Preise.</p>
			<input type="hidden" name="auction" value={data.auction} />
		{:else if data.housesError}
			<p class="notice warn">{data.housesError}</p>
			<input type="hidden" name="auction" value={data.auction} />
		{:else}
			<select id="auction" name="auction" value={data.auction}>
				<option value="">— Keines: keine Preisschätzung —</option>
				{#each rulesets as name (name)}
					<optgroup label={name}>
						{#each shown.filter((h) => h.rulesetName === name) as h (`${h.ruleset}:${h.house}`)}
							<option value="{h.ruleset}:{h.house}">{h.name} (n° {h.house})</option>
						{/each}
					</optgroup>
				{/each}
			</select>
			{#if filterLabel}
				<label class="check muted small">
					<input type="checkbox" bind:checked={showAll} />
					Alle Auktionshäuser anzeigen
					{#if filtered}(gezeigt: {suitable.length} von {data.houses.length}, passend zum Gildenprofil: {filterLabel}){:else if suitable.length === 0}(keines passt erkennbar zum Gildenprofil: {filterLabel}){/if}
				</label>
			{:else}
				<p class="hint muted">Tipp: Mit Servertyp und Fraktion im <a href="/admin/guilde">Gildenprofil</a> zeigt die Liste nur die passenden Auktionshäuser.</p>
			{/if}
			<p class="hint muted">
				Forever hat mehrere Auktionshäuser pro Fraktion; wähle das der Gilde. Um es zu erkennen, vergleiche den Preis eines seltenen
				Gegenstands im Spiel mit dem, den die Seite nach dem Speichern anzeigt. Die Preise werden stündlich neu gelesen; für jedes Material
				nimmt die Seite den Durchschnitt der 20 günstigsten Angebote.
			</p>
		{/if}
	</div>
	<div class="row">
		<button>Speichern</button>
		{#if data.battlenet && !data.housesError}
			<button class="secondary" formaction="?/compare" formnovalidate>Vergleichsgegenstände vorschlagen</button>
		{/if}
	</div>
</form>

{#if comparison}
	<section class="card status">
		<h2>Welches Auktionshaus ist eures?</h2>
		<p class="muted">
			Such im Spiel im Auktionshaus nach einem dieser Gegenstände und vergleiche den günstigsten Preis: Das Haus mit demselben Preis
			ist eures. Die Preise sind von gerade eben; ein neues Angebot kann sie ändern.
		</p>
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th>Auktionshaus</th>
						{#each comparison.items as item (item.id)}<th>{item.name}</th>{/each}
						<th></th>
					</tr>
				</thead>
				<tbody>
					{#each comparison.houses as h (h.key)}
						<tr>
							<td>{h.name} <span class="muted small">({h.rulesetName})</span></td>
							{#each comparison.items as item (item.id)}
								{@const p = item.prices[h.key]}
								<td>{#if p}{formatMoney(p.min)} <span class="muted small">({p.quantity}×)</span>{:else}<span class="muted">nicht im Angebot</span>{/if}</td>
							{/each}
							<td>
								<form method="POST" action="?/save" use:enhance>
									<input type="hidden" name="channelId" value={data.channelId ?? ''} />
									<input type="hidden" name="auction" value={h.key} />
									<button class="secondary small">{h.key === data.auction ? 'Gewählt' : 'Übernehmen'}</button>
								</form>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>
{/if}

<section class="card status">
	<h2>Preisabfrage im Discord</h2>
	{#if form && 'priceChannelSaved' in form && form.priceChannelSaved}<p class="notice ok">Gespeichert.</p>{/if}
	<p class="muted">
		Wer in diesen Kanal den Namen eines Gegenstands schreibt (z. B. „Seidenstoff“ oder „[Silberblatt]“), bekommt vom Bot die
		Preise im gewählten Auktionshaus: Tiefstpreis, Marktpreis, Durchschnitt und Höchstpreis, dazu den Verlauf der letzten 7 Tage.
		Am besten ein eigener Kanal, etwa #auktionshaus. Von Battle.net kommen nur stapelbare Waren (Materialien, Tränke, Essen …);
		alles andere kennt der Bot aus hochgeladenen Auctionator-Scans (unten).
	</p>
	<p class="muted small">
		Voraussetzungen: Battle.net verbunden und Auktionshaus gewählt (oben), und im
		<a href="https://discord.com/developers/applications" target="_blank" rel="noopener">Entwicklerportal</a> im Tab
		<strong>Bot</strong> den <strong>Message Content Intent</strong> einschalten, damit der Bot die Nachrichten lesen darf.
		Der Bot braucht im Kanal die Rechte „Nachrichten senden“ und „Links einbetten“.
	</p>
	<form method="POST" action="?/priceChannel" use:enhance={keepValues} class="row">
		<select name="priceChannel" value={data.priceChannel} aria-label="Kanal für die Preisabfrage">
			<option value="">— aus —</option>
			{#each data.channels as c (c.id)}<option value={c.id}>#{c.name}</option>{/each}
		</select>
		<button class="secondary">Speichern</button>
	</form>
</section>

<section class="card status">
	<h2>Auctionator-Scans</h2>
	<p class="muted">
		Spieler mit dem Addon Auctionator können ihre Scans hochladen (Meine Charaktere → Synchronisation, oder automatisch mit der
		App InnkeeperSync). Damit kennt der Bot auch Preise von Ausrüstung, Rezepten und allem, was Battle.net nicht liefert. Bei
		Gegenständen mit beiden Quellen zeigt er beide.
	</p>
	{#if data.auctionator.length}
		{#if form && 'auctionatorSaved' in form && form.auctionatorSaved}<p class="notice ok">Gespeichert.</p>{/if}
		<table>
			<thead><tr><th>Realm im Spiel</th><th>Gegenstände</th><th>Letzter Scan</th><th>Hochgeladen</th></tr></thead>
			<tbody>
				{#each data.auctionator as r (r.name)}
					<tr class:active={r.active}>
						<td>{r.name}{#if r.active} <span class="muted small">(gilt)</span>{/if}</td>
						<td>{r.items.toLocaleString(LOCALE.bcp47)}</td>
						<td>{day.format(r.scanAt)}</td>
						<td>{when.format(r.uploadedAt)} von {r.by}</td>
					</tr>
				{/each}
			</tbody>
		</table>
		{#if data.auctionator.length > 1 || data.auctionatorRealm}
			<form method="POST" action="?/auctionatorRealm" use:enhance={keepValues} class="row">
				<select name="realm" value={data.auctionatorRealm} aria-label="Realm der Auctionator-Preise">
					<option value="">Automatisch (passend zum Gildenprofil, sonst der neueste)</option>
					{#each data.auctionator as r (r.name)}<option value={r.name}>{r.name}</option>{/each}
				</select>
				<button class="secondary">Speichern</button>
			</form>
		{/if}
	{:else}
		<p class="muted small">Noch keine Datei hochgeladen.</p>
	{/if}
</section>

{#if data.auction}
	<section class="card status">
		<h2>Auktionshauspreise</h2>
		{#if data.auctionStatus}
			<p class:bad={!data.auctionStatus.ok}>
				Zuletzt gelesen am {when.format(data.auctionStatus.at)}: {data.auctionStatus.message}
			</p>
		{:else}
			<p class="muted">Noch nicht gelesen.</p>
		{/if}
		<p class="muted small">{data.pricedItems} Gegenstände haben einen bekannten Preis.</p>
		<form method="POST" action="?/prices" use:enhance>
			<button class="secondary small">Preise jetzt neu lesen</button>
		</form>
	</section>
{/if}

<style>
	.intro {
		max-width: 75ch;
	}
	.status {
		display: grid;
		gap: 0.5rem;
		margin-top: 1.5rem;
	}
	.status h2,
	.status p {
		margin: 0;
	}
	.status .bad {
		color: var(--bad, #e5534b);
	}
	.small {
		font-size: 0.875rem;
	}
	tr.active td:first-child {
		color: var(--gold);
	}
	.check {
		display: flex;
		gap: 0.4rem;
		align-items: baseline;
		margin-top: 0.4rem;
	}
</style>
