# Innkeeper – deutsche Fassung (Fork)

Dieser Fork ist eine deutsche Übersetzung von [Innkeeper](https://github.com/fmplaw/innkeeper)
(Version 0.17.1, Stand 15.11.2026). Die Weboberfläche, Fehlermeldungen, Discord-Bot-Nachrichten und
Spieldaten (Klassen, Völker, Berufe, Instanzen) sind auf Deutsch.

## Was geändert wurde

- Alle Texte der Weboberfläche und des Servers ins Deutsche übersetzt („du“-Form).
- `lang="de"`, Datums- und Zahlenformate, Sortierung: `de-DE`.
- Rezeptnamen: Wowhead-Abfrage auf Deutsch (`locale=3`), Exporte aus einem deutschen
  Spielclient (`deDE`) werden als Rezeptnamen übernommen. Tooltips/Links: `wowhead.com/forever/de`.
- Battle.net-API mit `locale=de_DE`, Arsenal-Links auf `/de-de/`.
- Footer-Link „Betrieben mit Innkeeper“ zeigt auf `PUBLIC_SOURCE_URL` (AGPL, siehe unten).
- `docker-compose.yml` baut das Image aus diesem Quellcode statt das Original-Image zu laden.

Auch die Begleit-App InnkeeperSync ist übersetzt. Sie wird über GitHub Actions in diesem Fork gebaut
(eigener Signaturschlüssel, Updates aus den Releases dieses Forks); die Seite verlinkt sie dort.

Nicht übersetzt: Code-Kommentare, die URL-Pfade (`/sorties`, `/persos` …) und das Ingame-Addon
(kommt weiter vom Original-Projekt).

## Installation

```bash
git clone https://github.com/Pretoreaner/innkeeper.git /opt/innkeeper
cd /opt/innkeeper
cat > .env <<'EOF'
ORIGIN=https://innkeeper.deinedomain.de
ADDRESS_HEADER=X-Forwarded-For
XFF_DEPTH=1
BODY_SIZE_LIMIT=6M
PUBLIC_SOURCE_URL=https://github.com/Pretoreaner/innkeeper
EOF
docker compose build
docker compose up -d
docker compose logs site   # Installationscode
```

Falls `docker compose build` an einem Test scheitert, der noch einen französischen Text erwartet,
kann man die Tests überspringen (die Typprüfung läuft trotzdem):

```bash
docker compose build --build-arg RUN_TESTS=0
```

## Lizenz (AGPL-3.0)

Wer eine geänderte Fassung öffentlich betreibt, muss den Besuchern den geänderten Quellcode
anbieten. Deshalb: diesen Branch öffentlich hosten (GitHub/Gitea) und die Adresse in
`PUBLIC_SOURCE_URL` eintragen.

## Updates vom Original übernehmen

```bash
git remote add upstream https://github.com/fmplaw/innkeeper.git
git fetch upstream
git merge upstream/main   # Konflikte in übersetzten Texten von Hand lösen
docker compose build && docker compose up -d
```

## Zusatz im Fork: Discord-Rollen nach Gildenrang

Unter **Admin → Discord-Rollen → Gildenrang → Discord-Rolle** lässt sich jedem Rang im Spiel eine Discord-Rolle zuordnen. Nach jeder Synchronisierung mit dem Spiel (InnkeeperSync, Battle.net alle 3 Stunden, Import von Hand) passt der Bot die Rollen an: Wer im Spiel befördert oder herabgestuft wird, bekommt die passende Rolle, die anderen zugeordneten Rangrollen werden entfernt. Maßgeblich ist der Rang des Mains (sonst der höchste Rang seiner Charaktere). Alle übrigen Rollen bleiben unberührt. Voraussetzung: Bot mit „Rollen verwalten“, Bot-Rolle in Discord oberhalb der Rangrollen.

## Zusatz im Fork: Bot online und Newsfeeds

- **Bot online:** Ist ein Bot-Token hinterlegt, hält die Seite eine Gateway-Verbindung zu Discord. Der Bot erscheint dadurch als „online“ und zeigt die Adresse der Seite als Status. Der Verbindungsstatus steht unter Admin → Discord-Verbindung.
- **Newsfeeds:** Unter Admin → Newsfeeds lassen sich bis zu 5 Feeds einem Discord-Kanal zuordnen: ein Wowhead-Thema (z. B. WoW: Forever) mit Sprache oder eine beliebige RSS-/Atom-Adresse. Neue Artikel postet der Bot alle 15 Minuten; beim ersten Abruf wird nichts gepostet.

## Mehrsprachigkeit

Alle Änderungen des Forks stehen in [CHANGELOG.de.md](CHANGELOG.de.md).

Die Sprache wird je Installation beim Bauen gewählt: `INNKEEPER_LANG=fr` in `.env`, dann `docker compose build && docker compose up -d`. Ohne Angabe: Deutsch. Mitgeliefert sind Deutsch (Quelltext) und Französisch (`src/i18n/fr.json`). Wie man eine weitere Sprache hinzufügt, steht in [src/i18n/README.md](src/i18n/README.md).

## Zusatz im Fork: Preisabfrage im Discord

Unter **Admin → Handwerksaufträge → Preisabfrage im Discord** einen Kanal wählen. Wer dort den Namen eines Gegenstands schreibt, bekommt vom Bot Tiefstpreis, Marktpreis (Ø der 20 günstigsten), Durchschnitt aller Angebote, Höchstpreis, Menge und den Verlauf der letzten 7 Tage im gewählten Auktionshaus. Voraussetzung: Battle.net verbunden, Auktionshaus gewählt, im Discord-Entwicklerportal (Tab Bot) „Message Content Intent“ eingeschaltet. Nur stapelbare Waren (Battle.net liefert für Forever nur diese).

Unter Admin → Handwerksaufträge zeigt die Auswahl des Auktionshauses nur die Häuser, die zu Servertyp und Fraktion im Gildenprofil passen („Alle Auktionshäuser anzeigen“ hebt die Vorauswahl auf). Forever hat keine Realms und mehrere Häuser je Fraktion: Das richtige wählt man weiterhin selbst.

## Zusatz im Fork: Gastrolle und Hochladen ohne App

- **Gastrolle:** Unter Admin → Discord-Rollen → „Nicht in der Gilde“ eine Rolle wählen. Der Bot gibt sie jedem verknüpften Konto, dessen Charaktere nicht im Gildenverzeichnis stehen, und nimmt sie wieder weg, sobald ein Charakter in der Gilde ist (nach jeder Synchronisierung oder mit „Jetzt abgleichen“).
- **Ohne App:** Unter Meine Charaktere → Synchronisierung lässt sich die Datei `WTF\Account\<Konto>\SavedVariables\InnkeeperSync.lua` von Hand hochladen.

## Zusatz im Fork: Slash-Befehle (wie der Wowhead-Bot)

Der Bot registriert auf dem Server der Gilde `/wowhead suche` bzw. kurz `/suche begriff` (Wowhead-Datenbank für WoW: Forever mit Tooltip, Symbol und Link, in der Sprache der Installation), `/preis gegenstand` (Auktionshaus, mit Autovervollständigung) und `/hilfe`. Bots, die vor diesem Update eingeladen wurden, brauchen eventuell eine neue Einladung über Admin → Discord-Verbindung (Recht „Befehle erstellen“).

## Zusatz im Fork: Protokollkanal des Bots

Unter Admin → Discord-Rollen → „Protokollkanal des Bots“ einen Kanal wählen: Der Bot schreibt dort jede Änderung mit, die er auf dem Server vornimmt (Rollen samt Grund, aufgenommene Bewerber, Einladungen, auch Fehlschläge), gesammelt und ohne Benachrichtigungen.

## Zusatz im Fork: Serverstatus

Unter Admin → Newsfeeds → „Serverstatus“ einen Kanal wählen (und optional Regeltypen): Der Bot prüft alle 3 Minuten bei Battle.net den Status der Forever-Regeltypen (Forever hat keine Realms) und meldet Ausfall und Rückkehr, jeweils nach zwei gleichen Prüfungen. `/status` zeigt den aktuellen Stand.
