<script lang="ts">
	import { enhance } from '$app/forms';

	let {
		values = {},
		errors = {},
		redirectUrl,
		submitLabel,
		skippable = false,
		guildName = null
	}: {
		values?: { clientId?: string; guildId?: string; hasSecret?: boolean; hasBot?: boolean };
		errors?: Record<string, string>;
		redirectUrl: string;
		submitLabel: string;
		skippable?: boolean;
		/** Nom de la guilde s'il est déjà connu, pour proposer le nom de l'application. */
		guildName?: string | null;
	} = $props();

	// Nom conseillé : celui du site de la guilde, pas de la guilde elle-même (32 caractères au plus).
	const suggestedName = $derived(guildName ? `Portal ${ofName(guildName)}`.slice(0, 32) : 'Portal von <deiner Gilde>');

	/** Deutscher Fork: „Portal von <Gildenname>“, ohne französische Artikel-Logik. */
	function ofName(name: string): string {
		return `von ${name.trim()}`;
	}

	let submitting = $state(false);
</script>

<form
	method="POST"
	action="?/save"
	class="card form"
	use:enhance={() => {
		submitting = true;
		return async ({ update }) => {
			// Pas de remise à zéro : les identifiants affichés restent ceux enregistrés.
			await update({ reset: false });
			submitting = false;
		};
	}}
>
	<ol class="steps muted">
		<li>
			Erstelle eine Anwendung im
			<a href="https://discord.com/developers/applications" target="_blank" rel="noopener">Discord-Entwicklerportal</a>,
			und fülle dann den Tab <strong>General Information</strong>:
			<ul class="naming">
				<li>
					<strong>Name</strong>: zum Beispiel <code>{suggestedName}</code>. Das lesen die Spieler bei der Anmeldung
					(„… möchte auf dein Konto zugreifen“): Benenne <em>die Seite</em>, nicht nur die Gilde, sonst glaubt man, die Gilde
					zu autorisieren, und die Bot-Rolle trägt den Gildennamen mitten in euren Rängen.
				</li>
				<li><strong>Icon</strong>: das Gildenlogo, angezeigt auf dem Autorisierungsbildschirm.</li>
				<li><strong>Description</strong>: ein Satz und die Adresse der Seite, sichtbar im Profil des Bots.</li>
			</ul>
		</li>
		<li>
			Unter <strong>OAuth2 → Redirects</strong> trägst du genau diese zwei Adressen ein: <code>{redirectUrl}</code> (Anmeldung)
			und <code>{new URL(redirectUrl).origin}/candidature/rejoindre</code> (Beitritt der Bewerber zum Server).
		</li>
		<li>Kopiere hier die Client-ID und das Client-Secret (OAuth2).</li>
		<li>
			Server-ID: Aktiviere in Discord den Entwicklermodus (Einstellungen → Erweitert), dann Rechtsklick auf den
			Server → Server-ID kopieren.
		</li>
	</ol>

	{#if errors.form}<p class="error">{errors.form}</p>{/if}

	<div class="grid">
		<div>
			<label for="clientId">Client-ID *</label>
			<input id="clientId" name="clientId" required inputmode="numeric" value={values.clientId ?? ''} />
			{#if errors.clientId}<p class="error">{errors.clientId}</p>{/if}
		</div>
		<div>
			<label for="clientSecret">Client-Secret {values.hasSecret ? '' : '*'}</label>
			<input
				id="clientSecret"
				name="clientSecret"
				type="password"
				autocomplete="off"
				required={!values.hasSecret}
				placeholder={values.hasSecret ? 'Unverändert (leer lassen)' : ''}
			/>
			{#if errors.clientSecret}<p class="error">{errors.clientSecret}</p>{/if}
		</div>
		<div>
			<label for="guildId">Discord-Server-ID *</label>
			<input id="guildId" name="guildId" required inputmode="numeric" value={values.guildId ?? ''} />
			{#if errors.guildId}<p class="error">{errors.guildId}</p>{/if}
		</div>
	</div>

	<details open={values.hasBot || Boolean(errors.botToken)}>
		<summary>Gilden-Bot (nötig für Rekrutierung und Termine)</summary>
		<p class="muted small">
			Der Bot übernimmt die echten Rollennamen, holt angenommene Bewerber auf den Server, meldet den Offizieren neue
			Bewerbungen und erkennt Raid-Helper-Termine. Erstelle ihn im Tab „Bot“ des Entwicklerportals,
			füge sein Token hier ein und lade ihn dann über Admin → Discord-Verbindung ein (Link mit den nötigen
			Berechtigungen wird angezeigt). Zum Einladen musst du Administrator des Discord-Servers sein.
		</p>
		<label for="botToken">Bot-Token</label>
		<input
			id="botToken"
			name="botToken"
			type="password"
			autocomplete="off"
			placeholder={values.hasBot ? 'Unverändert (leer lassen)' : ''}
		/>
		{#if errors.botToken}<p class="error">{errors.botToken}</p>{/if}
		{#if values.hasBot}
			<label class="choice"><input type="checkbox" name="removeBot" /> Bot entfernen</label>
		{/if}
	</details>

	<div class="row">
		<button disabled={submitting}>{submitting ? 'Prüfung bei Discord…' : submitLabel}</button>
		{#if skippable}
			<button class="secondary" formaction="?/skip" formnovalidate>Später einrichten</button>
		{/if}
	</div>
</form>

<style>
	.form {
		display: grid;
		gap: 1rem;
	}
	.naming {
		margin: 0.35rem 0 0;
		padding-left: 1.1rem;
		display: grid;
		gap: 0.25rem;
	}
	.steps {
		margin: 0;
		padding-left: 1.25rem;
		display: grid;
		gap: 0.35rem;
		font-size: 0.92rem;
	}
	code {
		background: var(--surface-2);
		padding: 0.1rem 0.35rem;
		border-radius: 4px;
		color: var(--text);
		word-break: break-all;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
		gap: 1rem;
	}
	details {
		border: 1px solid var(--border);
		border-radius: 6px;
		padding: 0.75rem;
		display: grid;
		gap: 0.5rem;
	}
	summary {
		cursor: pointer;
	}
	.small {
		font-size: 0.85rem;
	}
	.choice {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		color: var(--text);
	}
</style>
