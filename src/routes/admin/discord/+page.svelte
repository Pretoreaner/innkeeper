<script lang="ts">
	import DiscordForm from '$lib/components/DiscordForm.svelte';

	let { data, form } = $props();
	const bot = $derived(data.bot);
</script>

<h1>Discord-Verbindung</h1>
{#if form?.saved}
	<p class="notice ok">
		Zugangsdaten geprüft und gespeichert.
		{#if form.synced !== null && form.synced !== undefined}{form.synced} Rollen vom Bot übernommen.{/if}
	</p>
{/if}
{#if !data.values.clientId && !form}
	<p class="notice warn">Discord ist noch nicht eingerichtet: Die Spieler können sich nicht anmelden.</p>
{/if}

{#if bot}
	<section class="card bot">
		<div class="head">
			<h2>Gilden-Bot</h2>
			{#if bot.guildName}
				<span class="status on">Vorhanden auf „{bot.guildName}“</span>
			{:else if bot.configured}
				<span class="status off">Token gespeichert, aber der Bot ist nicht auf dem Server</span>
			{:else}
				<span class="status off">Nicht eingerichtet</span>
			{/if}
		</div>
		{#if bot.configured}
			<p class="muted">
				Status in Discord:
				{#if bot.presence.state === 'online'}<strong>online</strong>
				{:else if bot.presence.state === 'connecting'}verbindet …
				{:else}offline{/if}
				{#if bot.presence.error}· {bot.presence.error}{/if}
			</p>
			{#if bot.slash}
				<p class="muted">
					Slash-Befehle (/wowhead, /suche, /preis, /status, /hilfe):
					{#if bot.slash.ok}<strong>registriert</strong>{:else}nicht registriert · {bot.slash.message}{/if}
				</p>
			{/if}
		{/if}
		<p class="muted">
			Der Bot übernimmt die echten Rollennamen, holt angenommene Bewerber auf den Server, meldet den
			Offizieren Bewerbungen und erkennt Raid-Helper-Termine in den Kanälen (er liest nur die ID der Nachrichten, nie ihren
			Inhalt). Er moderiert nichts.
		</p>
		<ol>
			<li>
				Öffne im <a href="https://discord.com/developers/applications" target="_blank" rel="noopener">Entwicklerportal</a>
				die Anwendung der Seite, Tab <strong>Bot</strong>: <strong>Reset Token</strong>, kopiere das Token und füge es
				unten bei „Bot-Token“ ein, dann speichern. Gib ihm im selben Tab einen eigenen <strong>Benutzernamen</strong>
				(„Wirt“, ein Name, der die Gilde schmunzeln lässt…): Diesen sieht man in der Mitgliederliste.
			</li>
			<li>
				<a class="button secondary" href={bot.inviteUrl} target="_blank" rel="noopener">Bot auf den Server einladen</a>
				<span class="muted small">Du brauchst auf Discord die Berechtigung „Server verwalten“.</span>
			</li>
			<li>
				Setze auf Discord unter Servereinstellungen → Rollen die Bot-Rolle <strong>direkt über die Rolle der neuen
				Bewerber</strong>: Er kann nur Rollen vergeben, die unter seiner eigenen stehen. Diese Rolle trägt beim Einladen den Namen
				der Anwendung: Benenne sie wie den Bot, damit man sie nicht mit einem Gildenrang verwechselt.
			</li>
			<li>
				<strong>Private Kanäle</strong> (Offizierskanal, Terminkanäle…): Füge die Bot-Rolle zu den Berechtigungen des
				Kanals hinzu (Kanal ansehen, Verlauf lesen und dort schreiben, wo er Ankündigungen macht). Achtung: Ein Verbot auf
				<code>@everyone</code> gilt auch für Bots, wenn sie nicht ausdrücklich erlaubt sind.
			</li>
			<li>Lade diese Seite neu: Der Status muss anzeigen, dass der Bot vorhanden ist, und die Rollen erscheinen unter „Discord-Rollen“.</li>
		</ol>
	</section>
{/if}

<DiscordForm values={form?.values ?? data.values} errors={form?.errors} redirectUrl={data.redirectUrl} guildName={data.guildName} submitLabel="Prüfen und speichern" />

<style>
	.ok,
	.warn {
		border-color: var(--gold);
		margin-bottom: 1rem;
	}
	.warn {
		color: var(--gold);
	}
	.bot {
		display: grid;
		gap: 0.75rem;
		margin-bottom: 1.5rem;
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1rem;
		align-items: center;
		justify-content: space-between;
	}
	h2 {
		margin: 0;
		font-size: 1.15rem;
	}
	.bot p {
		margin: 0;
	}
	ol {
		margin: 0;
		padding-left: 1.25rem;
		display: grid;
		gap: 0.6rem;
	}
	.status {
		padding: 0.2rem 0.7rem;
		border-radius: 999px;
		font-size: 0.85rem;
		font-weight: 600;
		background: var(--surface-2);
		color: var(--muted);
	}
	.status.on {
		background: color-mix(in srgb, var(--good) 20%, transparent);
		color: var(--good);
	}
	.small {
		font-size: 0.85rem;
		margin-left: 0.5rem;
	}
</style>
