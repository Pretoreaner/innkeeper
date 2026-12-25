<script lang="ts">
	let { data } = $props();
	const guild = $derived(data.config.guild?.name ?? 'die Gilde');
</script>

<svelte:head><title>Datenschutz · {guild}</title></svelte:head>

<article class="card privacy">
	<h1>Datenschutz</h1>
	<p class="lead">
		Diese Seite ist das Werkzeug von {guild}, einer Gilde in World of Warcraft Forever. Sie wird ehrenamtlich von Mitgliedern
		der Gilde betrieben, ohne Werbung und ohne Tracking{data.config.wowheadTooltips ? ' (siehe „Wowhead-Tooltips“ weiter unten)' : ''}. Sie steht weder mit Blizzard noch mit Discord in Verbindung.
	</p>

	<h2>Anmeldung mit Discord</h2>
	<ul>
		<li>
			Du meldest dich <strong>auf discord.com</strong> an, der offiziellen Seite von Discord: Die Seite sieht
			<strong>nie dein Passwort</strong> und wird dich nie danach fragen.
		</li>
		<li>
			Discord übermittelt uns nur deine ID, deinen Benutzernamen und deinen Avatar sowie deine Rollen auf dem Server
			der Gilde, um zu wissen, ob du Mitglied oder Offizier bist.
		</li>
		<li>
			Wenn deine Bewerbung angenommen wird und du „Dem Server beitreten“ wählst, fragt Discord zusätzlich nach
			der Erlaubnis, dich hinzuzufügen. Sie wird nur einmal genutzt, für diesen Beitritt.
		</li>
		<li>Du kannst den Zugriff jederzeit in Discord entziehen: Einstellungen → Autorisierte Apps.</li>
	</ul>

	<h2>Was die Seite speichert</h2>
	<ul>
		<li>Die Einträge deiner Charaktere und was du dort schreibst (Stufe, Spezialisierungen, Berufe, Interessen, Notizen).</li>
		<li>Eine Pause, wenn du oder ein Offizier eine einträgt (Daten und Notiz), sichtbar für dich und die Offiziere.</li>
		<li>Deine Bewerbung, falls du eine einreichst, und die Meinungen der Offiziere.</li>
		<li>Deine Handwerksaufträge (Rezept, Menge, Kommentar), sichtbar für die Mitglieder und im Discord der Gilde angekündigt.</li>
		<li>
			Die Daten aus dem Spiel: Stufe, Berufe, letzte Anmeldung im Spiel und Rezepte. Sie stammen vom Addon
			der Gilde und aus dem öffentlichen Blizzard-Arsenal (Battle.net-API), falls die Gilde es verbunden hat.
		</li>
		<li>
			Aus dem Gildenfenster im Spiel: Rang, öffentliche Notiz, Offiziersnotiz und die Zone, in der du bei der letzten
			Synchronisierung online warst, dazu die Nachricht des Tages und die Gildeninformationen. Öffentliche Notizen und Zone
			sehen alle Mitglieder der Seite, Offiziersnotizen nur die Offiziere – wie im Spiel.
		</li>
		<li>Ein Protokoll der Aktionen der Offiziere, 1 Jahr aufbewahrt, nur bei Streitfällen eingesehen.</li>
	</ul>
	<p>
		Die Daten bleiben auf dem Server der Gilde, mit Backups, die höchstens 60 Tage aufbewahrt werden. Sie werden weder
		verkauft noch weitergegeben. Einzige Ausnahme, ohne Daten über dich: Um die Rezepte auf Deutsch und mit ihrem Symbol anzuzeigen, fragt der
		Server bei Wowhead ihren Namen und ihr Symbol ab und sendet dabei nur die Nummer des Rezepts.
	</p>

	{#if data.config.wowheadTooltips}
		<h2>Wowhead-Tooltips</h2>
		<p>
			Um die Infos eines Rezepts beim Überfahren und das kleine Symbol jedes Rezepts anzuzeigen, lädt die Seite ein Skript und
			Bilder von <strong>Wowhead</strong>, der Spieldatenbank. Dein Browser kontaktiert dann die Server von Wowhead, die deine IP-Adresse und die aufgerufene
			Seite erhalten, gemäß ihrer eigenen Datenschutzerklärung.
		</p>
	{/if}

	<h2>Cookies</h2>
	<p>
		Nur die für die Anmeldung nötigen (deine Sitzung). Keine Cookies für Reichweitenmessung, Werbung oder soziale
		Netzwerke.
	</p>

	<h2>Deine Daten</h2>
	<p>
		Um deine Daten einzusehen, zu korrigieren oder zu löschen, wende dich auf Discord an einen Offizier der Gilde. Deine
		Charaktereinträge kannst du direkt unter „Meine Charaktere“ ändern und löschen.
	</p>
</article>

<style>
	.privacy {
		max-width: 46rem;
		margin: 0 auto;
		display: grid;
		gap: 0.6rem;
	}
	.privacy h1 {
		margin: 0 0 0.25rem;
	}
	.privacy h2 {
		margin: 0.9rem 0 0;
		font-size: 1.1rem;
		color: var(--gold);
	}
	.privacy p,
	.privacy ul {
		margin: 0;
	}
	.privacy ul {
		padding-left: 1.2rem;
		display: grid;
		gap: 0.35rem;
	}
	.lead {
		font-size: 1.02rem;
	}
</style>
