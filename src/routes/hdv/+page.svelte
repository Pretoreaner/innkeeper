<script lang="ts">
	import AuctionSearch from '$lib/components/AuctionSearch.svelte';
	import { LOCALE } from '$lib/lang';
	import { formatMoney } from '$lib/money';
	import { itemUrl } from '$lib/wowhead';

	let { data } = $props();
	const item = $derived(data.item);

	const date = (ms: number, time = true) => new Date(ms).toLocaleString(LOCALE.bcp47, time ? { dateStyle: 'short', timeStyle: 'short' } : { dateStyle: 'short', timeZone: 'UTC' });
	const money = (copper: number) => formatMoney(copper) || '—';
	let iconFailed = $state(false);
	$effect(() => {
		void item?.id;
		iconFailed = false;
	});
</script>

<svelte:head><title>Auktionshaus · {data.config.guild.name}</title></svelte:head>

<header class="head">
	<h1>Auktionshaus</h1>
	<p class="muted">
		Preise aus dem Auktionshaus der Gilde: stapelbare Waren stündlich von Battle.net, alles andere aus hochgeladenen
		Auctionator-Scans. Tippe einen Teil des Namens ein.
	</p>
</header>

{#if !data.available}
	<p class="notice warn">
		Noch keine Preise: Ein Offizier verbindet Battle.net und wählt ein Auktionshaus (Admin → Handwerksaufträge), oder jemand lädt
		einen Auctionator-Scan hoch (Meine Charaktere → Automatische Synchronisierung).
	</p>
{:else}
	<AuctionSearch />

	{#if item}
		<article class="card item">
			<header>
				{#if !iconFailed}<img class="icon" src="/images/objets/{item.id}" alt="" onerror={() => (iconFailed = true)} />{/if}
				<h2><a href={itemUrl(item.id)} target="_blank" rel="noopener">{item.name}</a></h2>
			</header>

			{#if item.battlenet}
				{@const b = item.battlenet}
				<section>
					<h3>Auktionshaus <span class="muted small">Battle.net, Stand {date(b.at)}</span></h3>
					<dl class="facts">
						<div><dt>Tiefstpreis</dt><dd>{money(b.min)}</dd></div>
						<div><dt>Marktpreis <span class="muted small">(Ø {b.cheapestUnits} günstigste)</span></dt><dd>{money(b.market)}</dd></div>
						<div><dt>Höchstpreis</dt><dd>{money(b.max)}</dd></div>
						<div><dt>Ø aller Angebote</dt><dd>{money(b.avg)}</dd></div>
						<div><dt>Im Angebot</dt><dd>{b.quantity.toLocaleString(LOCALE.bcp47)} Stück</dd></div>
					</dl>
					{#if b.week}
						<p class="small">
							<strong>{b.week.days === 1 ? 'Letzte Stunden' : `Letzte ${b.week.days} Tage`}:</strong>
							Ø Marktpreis {money(b.week.market)} · tiefster {money(b.week.low)} · höchster {money(b.week.high)}
						</p>
					{/if}
				</section>
			{/if}

			{#if item.scan}
				{@const s = item.scan}
				<section>
					<h3>Auctionator-Scan <span class="muted small">gesehen am {date(s.seenAt, false)}, {s.realm}, hochgeladen von {s.by}</span></h3>
					<dl class="facts">
						<div><dt>Tiefstpreis</dt><dd>{money(s.min)}</dd></div>
						{#if s.listed}<div><dt>Angebote</dt><dd>{s.listed.toLocaleString(LOCALE.bcp47)}</dd></div>{/if}
						{#if s.days > 1}
							<div><dt>Ø Tagestief ({s.days} Tage)</dt><dd>{money(s.avg)}</dd></div>
							<div><dt>Tiefster / höchster</dt><dd>{money(s.low)} / {money(s.high)}</dd></div>
						{/if}
					</dl>
				</section>
			{/if}

			{#if item.vendor}<p class="small"><strong>Beim Händler:</strong> {money(item.vendor)}</p>{/if}
			<p class="muted small">Auch in Discord: <code>/preis gegenstand:{item.name}</code></p>
		</article>
	{:else if data.asked}
		<p class="muted">Für diesen Gegenstand gibt es keinen Preis.</p>
	{/if}
{/if}

<style>
	.head {
		margin-bottom: 1rem;
	}
	.item {
		margin-top: 1.25rem;
		max-width: 44rem;
		display: grid;
		gap: 1rem;
	}
	.item header {
		display: flex;
		gap: 0.75rem;
		align-items: center;
	}
	.item h2 {
		margin: 0;
	}
	.icon {
		width: 40px;
		height: 40px;
		border-radius: 6px;
	}
	.item h3 {
		margin: 0 0 0.5rem;
		font-size: 1rem;
	}
	.facts {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
		gap: 0.5rem 1rem;
		margin: 0;
	}
	.facts dt {
		font-size: 0.85rem;
		color: var(--muted, #a89f94);
	}
	.facts dd {
		margin: 0;
		font-weight: 600;
	}
	.item p {
		margin: 0;
	}
</style>
