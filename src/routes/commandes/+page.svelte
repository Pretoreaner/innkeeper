<script lang="ts">
	import { LOCALE } from '$lib/lang';
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import MoneyInput from '$lib/components/MoneyInput.svelte';
	import { formatMoney } from '$lib/money';
	import RecipeLink from '$lib/components/RecipeLink.svelte';

	let { data, form } = $props();
	const cfg = $derived(data.config);
	type Order = (typeof data.orders)[number];

	const open = $derived(data.orders.filter((o) => o.status === 'open' || o.status === 'quoted'));
	const taken = $derived(data.orders.filter((o) => o.status === 'taken'));
	const closed = $derived(data.orders.filter((o) => o.status === 'delivered' || o.status === 'cancelled'));
	// Commandes ouvertes d'une recette que je connais : en tête, mises en avant.
	const mine = (o: Order) => o.artisans.some((a) => a.playerId === data.me);
	const openSorted = $derived(open.toSorted((a, b) => Number(mine(b)) - Number(mine(a))));
	const placed = $derived(page.url.searchParams.get('passee'));
	const discordFailed = $derived(page.url.searchParams.get('discord') === '0');

	const when = new Intl.DateTimeFormat(LOCALE.bcp47, { dateStyle: 'medium', timeStyle: 'short' });
	// Mes commandes dont un prix attend ma réponse : tout en haut.
	const toAnswer = $derived(data.orders.filter((o) => o.can.accept));
	const DONE_LABELS: Record<string, string> = {
		take: 'Auftrag angenommen: Der Auftraggeber sieht ihn unter deinem Namen.',
		quote: 'Preis vorgeschlagen: Der Auftraggeber wird benachrichtigt und muss zustimmen.',
		accept: 'Preis angenommen: Der Handwerker kümmert sich darum.',
		refuse: 'Preis abgelehnt: Der Auftrag ist wieder für andere Handwerker offen.', release: 'Auftrag zurückgegeben: Er ist wieder offen.', deliver: 'Auftrag geliefert.', cancel: 'Auftrag storniert.', self: 'Auftrag geschlossen: von dir selbst erledigt.',
		rateUp: 'Danke! Dein 👍 ist für den Handwerker vermerkt.',
		rateDown: 'Bewertung vermerkt: Nur der Handwerker und die Offiziere sehen sie.' };
</script>

<svelte:head><title>Aufträge · {cfg.guild.name}</title></svelte:head>

<div class="page-head">
	<div>
		<h1>Aufträge</h1>
		<p class="sub">Bitte die Handwerker der Gilde um etwas, oder nimm einen Auftrag an, den du herstellen kannst.</p>
	</div>
	<a class="button" href="/artisans">Ein Rezept bestellen</a>
</div>

{#if placed}
	<p class="notice ok">
		Auftrag aufgegeben.
		{#if discordFailed}Der Bot konnte ihn nicht auf Discord ankündigen: Sag einem Offizier Bescheid.{:else if data.announced}Er wurde auf Discord angekündigt.{/if}
	</p>
{/if}
{#if form?.error}<p class="notice bad">{form.error}</p>{/if}
{#if form?.done}<p class="notice ok">{DONE_LABELS[form.done]}</p>{/if}
{#each toAnswer as o (o.id)}
	<p class="notice warn">
		{o.quoter} schlägt vor <strong>{formatMoney(o.price)}</strong> für deinen Auftrag über {o.quantity} × {o.recipeName}.
		<a href="#commande-{o.id}">Antworten</a>
	</p>
{/each}

{#if data.me}
	<form method="POST" action="?/alerts" use:enhance class="alerts">
		<label class="choice">
			<input type="checkbox" name="craftAlerts" checked={form?.alerts ?? data.craftAlerts} onchange={(e) => e.currentTarget.form?.requestSubmit()} />
			Mich auf Discord erwähnen, wenn jemand ein Rezept bestellt, das ich kenne
		</label>
		<noscript><button class="secondary small">Speichern</button></noscript>
	</form>
{/if}

{#snippet card(o: Order)}
	<li class="card order" class:mine={o.status === 'open' && mine(o)} id="commande-{o.id}">
		<div class="top">
			<h3>
				<span class="qty num">{o.quantity} ×</span>
				<RecipeLink recipe={{ id: o.recipeId, name: o.recipeName, icon: o.icon }} />
			</h3>
			<span class="badge status {o.status}">
				{o.status === 'taken' ? `Angenommen von ${o.taker}` : o.status === 'open' ? 'Offen' : o.status === 'quoted' ? 'Preis vorgeschlagen' : o.status === 'delivered' ? 'Geliefert' : 'Storniert'}
			</span>
		</div>
		<p class="muted small">
			{o.professionName} · angefragt von <a href="/joueurs/{o.requesterId}">{o.requester}</a> am {when.format(o.createdAt)}
		</p>
		{#if o.comment}<p class="comment">« {o.comment} »</p>{/if}
		<p class="small">
			<strong>Materialien:</strong>
			{o.materials ? 'vom Auftraggeber gestellt' : 'vom Handwerker zu besorgen'}
			{#if o.artisan}· <strong>Gewünschter Handwerker:</strong> {o.artisan}{/if}
		</p>
		{#if o.reagents && o.status !== 'delivered' && o.status !== 'cancelled'}
			<p class="small">
				<strong>Zu besorgen:</strong>
				{o.reagents}{#if o.cost}<span class="muted">{` · ≈ ${formatMoney(o.cost.total)} im Auktionshaus${o.cost.missing.length ? ` (ohne ${o.cost.missing.join(', ')})` : ''}`}</span>{/if}
			</p>
		{/if}
		{#if o.commission || o.budget || o.price}
			<p class="money small">
				{#if o.commission}<span><strong>Angebotene Provision:</strong> {formatMoney(o.commission)}</span>{/if}
				{#if o.budget && o.status === 'open'}<span><strong>Maximales Budget:</strong> {formatMoney(o.budget)}</span>{/if}
				{#if o.price && o.status === 'quoted'}<span class="quote"><strong>{o.quoter} schlägt vor:</strong> {formatMoney(o.price)}, Materialien inklusive</span>{/if}
				{#if o.price && o.status !== 'quoted'}<span><strong>Vereinbarter Preis:</strong> {formatMoney(o.price)}</span>{/if}
			</p>
		{/if}
		{#if o.status === 'taken' && o.takenBy === data.me}
			<p class="muted small">
				Schicke den Auftrag per Post im Spiel, per <strong>Nachnahme</strong>{o.price || o.commission ? ` über ${formatMoney((o.price ?? 0) || (o.commission ?? 0))}` : ''}: Der Auftraggeber bezahlt beim Abholen.
			</p>
		{/if}
		{#if o.status !== 'delivered' && o.status !== 'cancelled'}
			<p class="muted small">
				{#if o.artisans.length}
					Kennen es: {#each o.artisans as a, i (a.playerId + a.name)}{i ? ', ' : ''}<a href="/joueurs/{a.playerId}">{a.name}</a>{/each}
				{:else}
					Niemand in der Gilde kennt dieses Rezept mehr.
				{/if}
			</p>
		{/if}
		{#if o.closedNote}<p class="muted small">{o.closedNote}</p>{/if}
		{#if o.rating === 'up'}
			<p class="rating up small">👍 Gut angekommen{o.taker ? `, danke ${o.taker}!` : '!'}</p>
		{:else if o.rating === 'down'}
			<p class="rating down small">👎 Problem gemeldet{o.ratingNote ? `: „${o.ratingNote}“` : ''} <span class="muted">(sichtbar für den Handwerker und die Offiziere)</span></p>
		{/if}
		{#if o.can.rate}
			<div class="rate">
				<span class="small">{o.rating ? 'Deine Bewertung ändern:' : 'Hat alles geklappt?'}</span>
				{#if o.rating !== 'up'}
					<form method="POST" action="?/rate" use:enhance>
						<input type="hidden" name="id" value={o.id} /><input type="hidden" name="rating" value="up" /><button class="small">👍 Ja, danke!</button>
					</form>
				{/if}
				<details class="down-form" open={form?.id === o.id && form && 'rating' in form && form.rating === 'down'}>
					<summary class="small">👎 Ein Problem</summary>
					<form method="POST" action="?/rate" use:enhance class="down-fields">
						<input type="hidden" name="id" value={o.id} /><input type="hidden" name="rating" value="down" />
						<label for="note-{o.id}" class="small">Was ist nicht gut gelaufen? Nur der Handwerker und die Offiziere sehen es.</label>
						<textarea id="note-{o.id}" name="note" maxlength="200" rows="2" required placeholder="Nie angekommen, falscher Gegenstand…">{o.rating === 'down' ? (o.ratingNote ?? '') : ''}</textarea>
						<button class="secondary small">Senden</button>
					</form>
				</details>
			</div>
		{/if}
		{#if o.can.quote}
			<details class="quote-form" open={form?.id === o.id}>
				<summary>Preis vorschlagen</summary>
				<form method="POST" action="?/quote" use:enhance class="quote-fields">
					<input type="hidden" name="id" value={o.id} />
					<MoneyInput name="price" label="Dein Preis, Materialien und Provision inklusive" hint={`${o.cost ? `Materialien ≈ ${formatMoney(o.cost.total)} im AH. ` : ''}${o.budget ? `Im Budget (höchstens ${formatMoney(o.budget)}) gehört der Auftrag sofort dir; darüber muss der Auftraggeber zustimmen.` : 'Der Auftraggeber muss deinem Preis zustimmen.'}`} />
					<button>Vorschlagen</button>
				</form>
			</details>
		{/if}
		{#if o.can.take || o.can.accept || o.can.refuse || o.can.release || o.can.deliver || o.can.self || o.can.cancel}
			<div class="row actions">
				{#if o.can.take}
					<form method="POST" action="?/take" use:enhance><input type="hidden" name="id" value={o.id} /><button>Ich kümmere mich darum</button></form>
				{/if}
				{#if o.can.accept}
					<form method="POST" action="?/accept" use:enhance><input type="hidden" name="id" value={o.id} /><button>{formatMoney(o.price)} annehmen</button></form>
				{/if}
				{#if o.can.refuse}
					<form method="POST" action="?/refuse" use:enhance><input type="hidden" name="id" value={o.id} /><button class="secondary">Ablehnen</button></form>
				{/if}
				{#if o.can.deliver}
					<form method="POST" action="?/deliver" use:enhance><input type="hidden" name="id" value={o.id} /><button class={o.takenBy === data.me ? '' : 'secondary'}>Geliefert</button></form>
				{/if}
				{#if o.can.release}
					<form method="POST" action="?/release" use:enhance>
						<input type="hidden" name="id" value={o.id} /><button class="secondary">{o.status === 'quoted' ? 'Meinen Preis zurückziehen' : 'Ich kann nicht mehr'}</button>
					</form>
				{/if}
				{#if o.can.self}
					<form method="POST" action="?/self" use:enhance><input type="hidden" name="id" value={o.id} /><button class="secondary" title="Schließt den Auftrag ohne Bewertung: Er zählt für keinen Handwerker">Ich habe es selbst gemacht</button></form>
				{/if}
				{#if o.can.cancel}
					<form method="POST" action="?/cancel" use:enhance={({ cancel }) => { if (!confirm('Diesen Auftrag stornieren?')) cancel(); }}>
						<input type="hidden" name="id" value={o.id} /><button class="secondary">Abbrechen</button>
					</form>
				{/if}
			</div>
		{/if}
	</li>
{/snippet}

<section>
	<h2>Offen <span class="muted">({open.length})</span></h2>
	{#if openSorted.length}
		<ul class="list">{#each openSorted as o (o.id)}{@render card(o)}{/each}</ul>
	{:else}
		<p class="empty">Keine offenen Aufträge. Um einen aufzugeben, suche das Rezept unter <a href="/artisans">Handwerker</a>.</p>
	{/if}
</section>

{#if taken.length}
	<section>
		<h2>In Bearbeitung <span class="muted">({taken.length})</span></h2>
		<ul class="list">{#each taken as o (o.id)}{@render card(o)}{/each}</ul>
	</section>
{/if}

{#if closed.length}
	<section>
		<h2>In den letzten 7 Tagen abgeschlossen <span class="muted">({closed.length})</span></h2>
		<ul class="list closed">{#each closed as o (o.id)}{@render card(o)}{/each}</ul>
	</section>
{/if}

{#if data.stats.length}
	<section class="leaders">
		<h2>Aktivste Handwerker</h2>
		<p class="muted small">An andere Mitglieder gelieferte Aufträge in den letzten 30 Tagen (und insgesamt).</p>
		<ol>
			{#each data.stats as s (s.playerId)}
				<li>
					<a href="/joueurs/{s.playerId}">{s.name}</a>
					<span class="num">{s.recent}</span>
					<span class="muted small">({s.delivered} insgesamt{s.up ? ` · ${s.up} 👍` : ''}{s.down ? ` · ${s.down} 👎` : ''})</span>
				</li>
			{/each}
		</ol>
	</section>
{/if}

<style>
	.rating {
		margin: 0;
	}
	.rating.up {
		color: var(--good);
	}
	.rate {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.75rem;
	}
	.rate form {
		margin: 0;
	}
	.down-form summary {
		cursor: pointer;
	}
	.down-fields {
		display: grid;
		gap: 0.375rem;
		margin-top: 0.5rem;
		max-width: 28rem;
	}
	.down-fields button {
		justify-self: start;
	}
	.leaders ol {
		display: grid;
		gap: 0.25rem;
		margin: 0.5rem 0 0;
		padding-left: 1.5rem;
	}
	.leaders li .num {
		margin-left: 0.375rem;
		color: var(--gold);
		font-weight: 600;
	}
	.alerts {
		margin-top: 1rem;
	}
	section {
		margin-top: 2rem;
	}
	h2 {
		margin: 0 0 0.75rem;
	}
	.list {
		display: grid;
		gap: 0.75rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.order {
		display: grid;
		gap: 0.5rem;
		scroll-margin-top: 6rem;
	}
	.order:target {
		border-color: var(--accent);
	}
	.order.mine {
		border-color: color-mix(in oklab, var(--gold) 60%, var(--border));
	}
	.order p {
		margin: 0;
	}
	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.5rem;
	}
	h3 {
		margin: 0;
		font-size: 1.0625rem;
	}
	h3 :global(a.name) {
		color: var(--text);
	}
	h3 :global(a.name:hover) {
		color: var(--accent-ink);
	}
	.qty {
		color: var(--gold);
	}
	.status.open {
		border-color: var(--gold);
		color: var(--gold);
	}
	.comment {
		white-space: pre-line;
		font-style: italic;
	}
	.actions {
		gap: 0.5rem;
	}
	.money {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1.25rem;
	}
	.quote {
		color: var(--gold);
	}
	.quote-form summary {
		cursor: pointer;
		color: var(--accent-ink);
		font-size: 0.875rem;
	}
	.quote-fields {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 0.75rem;
		margin-top: 0.5rem;
	}
	.closed .order {
		opacity: 0.75;
	}
	.small {
		font-size: 0.875rem;
	}
</style>
