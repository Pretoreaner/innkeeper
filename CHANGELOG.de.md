# Änderungen des deutschen Forks

Ergänzungen gegenüber dem französischen Original ([fmplaw/innkeeper](https://github.com/fmplaw/innkeeper)). Die Versionsnummer folgt dem Original, ergänzt um `-de.N`.

## [Unveröffentlicht]

### Hinzugefügt (Fork)

- **Auktionshaussuche** (Menü „Auktionshaus“ und Startseite, für Mitglieder): Teil des Namens eintippen, Vorschläge mit Symbol erscheinen sofort; zeigt Battle.net-Preise (aktuell und letzte Tage), den letzten Auctionator-Scan und den Händlerpreis.

### Aus dem Original übernommen (fmplaw/innkeeper 0.18.0 bis 0.21.0 und danach)

- **Aktivität im Spiel** statt Anmeldung auf der Seite: Spieler gelten als aktiv, wenig aktiv oder inaktiv nach ihrem zuletzt im Spiel gesehenen Charakter (Battle.net oder Addon). Die Schwellen stellt man unter Admin → Spieler ein; sie gelten auch für Fortschritt und Statistik.
- **Spieler- und Fortschrittsseite als Tabelle**: sortierbar, mit Suche, Filter nach Aktivität und Zugehörigkeit, Details zum Aufklappen. Im Fortschritt gibt es die Schnellfilter „Zu prüfen“ und „Lange dabei und aktiv“.
- **Pause**: Mitglieder tragen unter „Meine Charaktere“ eine Abwesenheit mit Rückkehrdatum und Notiz ein (oder ein Offizier tut es). Wer pausiert, zählt nicht als inaktiv; die Pause endet automatisch.
- **Konten archivieren** (Admin → Spieler): für Konten, die nie in der Gilde gesehen wurden. Sie verlieren den Zugriff, optional entfernt der Bot die Mitgliedsrollen. Sie stehen unter „Ehemalige Mitglieder“ und werden automatisch wiederhergestellt, wenn ein Charakter in der Gilde auftaucht.
- **Umfragen**: Kommentare stehen jetzt unter der Tabelle; lange Antworten überlappen die Balken nicht mehr.

- **Umfragen** (Admin → Umfragen): Offiziere befragen die Gilde mit bis zu 20 Fragen (eine oder mehrere Antworten), optional mit Freitextfeld, Enddatum und Ankündigung auf Discord (auch @everyone). Entwürfe sind nur für Offiziere sichtbar. Jedes Mitglied antwortet einmal und kann seine Antwort bis zum Ende ändern; offene Umfragen stehen auf der Startseite. Ergebnisse für alle oder nur für Offiziere, Antworten kombinieren (z. B. nur die Heiler), Liste „Noch nicht geantwortet“ mit Discord-Erwähnungen, CSV-Export für Excel.
- **Rekrutierungsbedarf je Spezialisierung** (Admin → Gilde): „bevorzugt gesucht“, „offen“ oder „geschlossen“ statt nur Klassen und Rollen. Die Startseite zeigt „Bevorzugt gesucht“ und „Ebenfalls willkommen“, jede Bewerbung ein Abzeichen und der Discord-Post den Bedarf. Alte Einstellungen werden übernommen.
- **Terminleiter** (Admin → Termine): vertrauenswürdige Mitglieder ohne Offiziersrang erstellen und verwalten offizielle Termine (auch Raids), ohne Zugang zur Verwaltung.
- **Ende eines Termins** frei wählbar (Dauer geht an Raid-Helper, bis 12 Stunden, auch über Mitternacht), **Anmeldeschluss** (zu Beginn oder Stunden vorher) und Anmeldung von Hand schließen/wieder öffnen.
- **@everyone-Ankündigung**: Beim Erstellen eines Termins antwortet der Bot auf Wunsch unter dem Raid-Helper-Event mit Titel, Datum, Uhrzeit und Link.
- **Statistik**: Mains knapp unter der Höchststufe, Stufe für Stufe mit Namen.

- **Aufstellung eines Termins umbauen**: Auf der Seite eines anstehenden Termins klickt ein Offizier (oder der Organisator eines Mitgliedertermins) auf „Aufstellung umbauen“ und zieht eine Anmeldung in eine andere Rolle oder einen Status (Ersatz, Vielleicht, Verspätet, Abwesend); am Handy über das Menü „Verschieben …“. Die Spezialisierung folgt dem Eintrag des Spielers, die Änderung geht an Raid-Helper und ins Audit-Log. Optional mit Grund, den der Spieler auf der Seite sieht und als Direktnachricht vom Bot bekommt.
- **Behoben: Abklingzeit des Salzstreuers** zeigte nach einem Neustart des Computers manchmal rund 50 Tage. Die Seite korrigiert auch bereits gespeicherte Werte; Addon Innkeeper Sync 1.6.1 exportiert den richtigen Wert.

- **Roster auf einmal zusammenstellen**: Die Roster-Seite filtert nach Mindeststufe („Stufe 60“, „Stufe 50 und höher“ …). Aus „Ganze Gilde“ fügt ein Offizier alle angezeigten Charaktere mit einem Klick einem Roster hinzu, in einem Roster entfernt er die angezeigten. „Mehrere Charaktere aus der ganzen Gilde hinzufügen“ öffnet die Gilde auf Höchststufe mit diesem Roster vorgewählt.

- **Offizielle Bilder der Dungeons und Raids** von Blizzard: beim Erstellen eines Termins, auf der Seite und im Raid-Helper-Event. Ein eigenes Bild der Gilde hat Vorrang; „Zum offiziellen Bild zurück“ unter Admin → Termine entfernt es.
- **Zugang zu Onyxias Hort**: Erstellen und Terminseite erinnern an das Drachenfeueramulett.
- **„Hab ich selbst gemacht“**: Der Auftraggeber eines noch nicht angenommenen Auftrags kann ihn schließen, wenn er ihn selbst hergestellt hat.

- **Gildenbank**: neue Seite mit Inhalt, Gold und Suche; das Addon liest die Bank, wenn ein Offizier sie öffnet (nur Offiziere aktualisieren sie über die App).
- **Abklingzeiten** auf der Handwerkerseite (Transmutationen, Mondstoff, Salzstreuer).
- **Raids ab Stufe 60**: Charaktere darunter melden sich als Zuschauer, „Vielleicht“ oder „Abwesend“ an; Organisator statt Raidleiter.
- **Addon Innkeeper Sync 1.6.0** mit Gildenbank und Abklingzeiten (zusätzlich zu den Notizen aus 1.5.0).

### Hinzugefügt

- **Daten aus dem Gildenfenster** (Addon Innkeeper Sync 1.5.0): öffentliche Notizen, Offiziersnotizen (nur für Offiziere sichtbar), Zone der Mitglieder, die online sind, im Roster; „Twink von …“ in der Notiz ordnet Mitglieder ohne Eintrag ihrem Main zu.
- **Rang dauerhaft** (Admin → Discord-Rollen): Discord-Mitgliedern ohne Konto auf der Seite einen Gildenrang zuweisen; der Bot vergibt die Rolle und behält sie bei jedem Abgleich bei, bis sie aufgehoben wird.
- **Nachricht des Tages und Gildeninformationen** auf der Startseite (nur angemeldet) und als Discord-Meldung bei Änderung (Admin → Newsfeeds → Nachricht des Tages).

## [0.17.1-de.3] - 2026-12-04

### Hinzugefügt

- **Auktionspreise aus Auctionator:** Datei `Auctionator.lua` hochladen (Synchronisierungsseite) oder von der App mitsenden lassen. `/preis` und der Preiskanal kennen damit auch Ausrüstung und alles, was Battle.net nicht liefert. Übersicht und Wahl des Realms unter Admin → Handwerksaufträge.
- **Rang von Hand** (Admin → Discord-Rollen): Rang eines Charakters sofort setzen, der Bot passt die Discord-Rolle gleich an. Gilt, bis das Spiel die Änderung selbst meldet, höchstens 14 Tage.
- **App InnkeeperSync 0.14.2:** sendet `Auctionator.lua` mit, wenn das Addon installiert ist (gzip-gepackt).

## [0.17.1-de.2] - 2026-12-03

### Hinzugefügt

- **Mehrsprachigkeit:** Sprache je Installation (`INNKEEPER_LANG` in `.env`), Deutsch und Französisch mitgeliefert, weitere Sprachen über Kataloge in `src/i18n` (siehe `src/i18n/README.md`).
- **Discord-Rollen nach Gildenrang:** Zuordnung Rang → Rolle, Abgleich nach jeder Synchronisierung.
- **Gastrolle** für verknüpfte Konten ohne Charakter in der Gilde, **Beitrittsrolle** für jedes neue Discord-Mitglied (auch nachträglich).
- **Protokollkanal:** Der Bot schreibt jede seiner Änderungen auf dem Server mit.
- **Bot online** (Gateway-Verbindung) mit Statustext.
- **Slash-Befehle:** `/wowhead` bzw. `/suche` (Wowhead-Datenbank für Forever mit Tooltip), `/preis`, `/status`, `/hilfe`.
- **Preisabfrage im Discord:** Gegenstandsname im Preiskanal → Tiefst-, Markt-, Durchschnitts- und Höchstpreis mit 7-Tage-Verlauf.
- **Newsfeeds:** Wowhead-Themen (z. B. WoW: Forever) mit Sprache oder eigene RSS-/Atom-Adressen in Discord-Kanäle.
- **Serverstatus:** Meldung bei Ausfall und Rückkehr der Forever-Regeltypen.
- **Auktionshaus:** Vorauswahl nach Gildenprofil und Vergleichsgegenstände zum Erkennen des richtigen Hauses.
- **Arsenal:** Gildenmitglieder ohne Eintrag erscheinen im Roster (✖ „im Arsenal“), in den Statistiken und auf der Handwerker-Seite, mit Berufen und Stufen aus Battle.net.
- **Ohne App:** Datei `InnkeeperSync.lua` von Hand hochladen (Meine Charaktere → Synchronisierung).
- **Addon 1.4.1:** Meldungen im Chat in der Sprache des Spiels (Deutsch, Französisch, sonst Englisch), deutsche Beschreibung in der Addon-Liste.

### Geändert

- Beträge in Gold, Silber und Kupfer statt po, pa, pc.

## [0.17.1-de.1] - 2026-12-01

### Hinzugefügt

- Deutsche Übersetzung der Seite und der App InnkeeperSync (0.14.1), eigener Update-Kanal der App, deutsche Spielnamen nach Wowhead.
