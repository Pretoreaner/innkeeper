> **Hinweis zu diesem Fork:** Dies ist die **deutsche Fassung** von **Innkeeper**. Das Original-Projekt stammt von
> **[fmplaw](https://github.com/fmplaw)** und wird auf Französisch entwickelt:
> **[github.com/fmplaw/innkeeper](https://github.com/fmplaw/innkeeper)**. Alle Rechte und der Dank für die Entwicklung
> gehören dem Original-Autor. Dieser Fork übersetzt Weboberfläche, Server- und Bot-Texte sowie diese README ins Deutsche
> (Basis: Version 0.17.1) und ergänzt eigene Funktionen (Discord-Bot, Auktionspreise, Rang-Rollen …). Was im Fork
> geändert wurde, steht in [README.de.md](README.de.md). **Fehler bitte hier melden**
> ([Issues dieses Forks](https://github.com/Pretoreaner/innkeeper/issues), für das Addon auch auf
> [CurseForge](https://www.curseforge.com/wow/addons/innkeeper-sync-deutsch)): Was den Code des Originals betrifft, geben
> wir an das [Original-Projekt](https://github.com/fmplaw/innkeeper/issues) weiter. So landen keine Fehler aus
> Fork-Funktionen beim Original-Autor.
>
> **Eigene Gilde einrichten:** Schritt-für-Schritt-Anleitung in [docs/INSTALLATION.md](docs/INSTALLATION.md). **Für Spieler:** [docs/ANLEITUNG-SPIELER.md](docs/ANLEITUNG-SPIELER.md).

<p align="center">
  <img src="docs/images/innkeeper.svg" alt="" width="112">
</p>

<h1 align="center">Innkeeper</h1>

<p align="center"><em>Setz deinen Ruhestein: der Treffpunkt deiner Gilde.</em></p>

<p align="center">
  <a href="LICENSE">Lizenz AGPL v3</a> ·
  <a href="docs/GUIDE.md">Benutzerhandbuch (Französisch)</a> ·
  <a href="CHANGELOG.md">Änderungsprotokoll (Französisch)</a>
</p>

<p align="center">
  <img src="docs/images/accueil.png" alt="Startseite einer Demo-Gilde: Vorstellung, offene Rekrutierung und Verteilung der Rollen und Klassen" width="820">
</p>

**Innkeeper** ist ein selbst hostbares Gildenportal für **World of Warcraft: Forever**, aufgebaut rund um Discord und Raid-Helper. Eine Instanz entspricht einer Gilde (Allianz, Horde oder fraktionsübergreifend, auf einem PvP-, PvE-, RP- oder Hardcore-Server). Die Spieler melden sich mit Discord an; ihre Rechte ergeben sich aus ihren Rollen auf dem Discord-Server der Gilde.

> Die Screenshots stammen aus dem Original und zeigen die französische Oberfläche.

- **Charaktereinträge**, die jeder Spieler selbst pflegt: Main und Twinks, Doppelspezialisierung, Berufe mit Stufe, PvE-/PvP-Interessen.
- **Roster**, filter- und sortierbar, Verteilung nach Klasse und Rolle, von den Offizieren zusammengestellte **Roster** (Raidteam, PvP…).
- **Termine**, gesteuert über [Raid-Helper](https://raid-helper.dev): Erstellung über die Seite (offizielle und von Mitgliedern vorgeschlagene), Symbol je Typ (Quests, Dungeon, Raid, PvP, Farmen), Anmeldung über die Seite, Aufstellung, Vergleich mit einem Roster, Ersatzbank; Raids nur ab Stufe 60, darunter Anmeldung als Zuschauer.
- **Handwerksaufträge**: Ein Mitglied bestellt ein Rezept, das ein Handwerker kennt (angebotene Provision oder vom Handwerker vorgeschlagener und vom Auftraggeber angenommener Preis). Der Bot kündigt den Auftrag in einem Discord-Kanal an und aktualisiert seine Nachricht, wenn er angenommen, geliefert oder storniert wird; Erwähnung auf Discord für Handwerker, die das möchten. Bewertung durch den Auftraggeber nach der Lieferung (👍 öffentlich, 👎 mit Erklärung, sichtbar für den Handwerker und die Offiziere) und aktivste Handwerker (gelieferte Aufträge der letzten 30 Tage). Materialien jedes Rezepts (Addon) und geschätzte Kosten im Auktionshaus der Gilde, stündlich über die Battle.net-API gelesen.
- **Handwerker**: Charaktere nach Beruf mit ihren bekannten Rezepten (vom Addon exportiert, nach Unterabschnitten sortiert wie im Berufsfenster im Spiel), Suche „Wer kennt dieses Rezept?“, ein Klick auf ein Rezept öffnet den Auftrag (von seiner Seite aus direkt an den Handwerker), Symbol mit Link zu Wowhead; optional Tooltips beim Überfahren und Spielsymbol vor jedem Rezept. Rezeptnamen in diesem Fork auf Deutsch, auch wenn sie aus einem anderssprachigen Spiel exportiert wurden (Übersetzung über Wowhead auf dem Server).
- **Gildenbank**: Inhalt für Mitglieder sichtbar, im Spiel vom Addon erfasst, wenn ein Offizier sie öffnet, mit Spielsymbolen, falls Battle.net verbunden ist.
- **Abklingzeiten** auf der Handwerkerseite: wer Transmutationen, Mondstoff oder den Salzstreuer gerade herstellen kann und wann die anderen wieder bereit sind.
- **Gildenregeln und Satzung**, in der Verwaltung verfasst, für alle veröffentlicht und für eine Bewerbung zu akzeptieren.
- **Von der Gilde empfohlene Addons**: unverzichtbar, für Raids nötig, empfohlen, Komfort, mit Zielgruppe (Klassen, Rollen) und Links zu CurseForge und Wago.
- **Rekrutierung**: Online-Bewerbung, Meinungen der Offiziere, Beitritt zum Discord-Server und Ankunftsrolle durch den Bot, Begleitung neuer Mitglieder.
- **Import der Spieldaten**: über die **Battle.net-API** alle 3 Stunden (Gildenverzeichnis mit vollständigen Namen, Stufen, Berufe, letzte Anmeldung) und über ein Addon für die Rezepte, von Hand oder automatisch mit der PC-App InnkeeperSync.
- **Statistiken für die Offiziere**: Aufstellung nach Klasse und Rolle im Vergleich zur Rekrutierung, Berufe und beste Handwerker, Stufen, Interessen, Aktivität, unvollständige Einträge.
- **Verwaltung** ohne Dateien zu bearbeiten: Installationsassistent, Gildenprofil, Rollen, Protokoll der Aktionen.
- **In den Farben der Gilde**: Hintergrundpalette je nach Fraktion (warme Brauntöne für die Horde, Nachtblau für die Allianz, Anthrazit für eine fraktionsübergreifende Gilde), Akzentfarbe, Logo, Banner und Klassensymbole nach Wahl (es werden keine Bilder von Blizzard mitgeliefert).

Das Benutzerhandbuch (Mitglieder und Offiziere) liegt in [docs/GUIDE.md](docs/GUIDE.md) (nur auf Französisch).

### Vorschau

Screenshots einer fiktiven Demo-Gilde (Originalversion, französische Oberfläche).

| | |
|---|---|
| ![Gilden-Roster mit Filtern und Verteilung nach Rolle und Klasse](docs/images/roster.png) | ![Liste der offiziellen und der von Mitgliedern vorgeschlagenen Termine](docs/images/sorties.png) |
| **Roster**: Filter, Verteilung, Abzeichen „im Spiel“ aus dem Addon. | **Termine**: offizielle und von Mitgliedern vorgeschlagene, aus Raid-Helper. |
| ![Aufstellung eines 10er-Raids: Angemeldete nach Rolle, vorhandene Klassen, Ersatzbank, Verspätungen und Abwesenheiten](docs/images/sortie.png) | ![Bewerbung mit den Antworten des Bewerbers, den Meinungen der Offiziere und der Entscheidung](docs/images/candidature.png) |
| **Ein Termin**: Aufstellung nach Rolle und Klasse, Ersatzbank, Anmeldung über die Seite. | **Eine Bewerbung**: Antworten, Meinungen der Offiziere, Entscheidung. |

<p align="center">
  <img src="docs/images/statistiques.png" alt="Statistiken der Offiziere: Rollen der Mains, Stufen, Interessen, Tabelle der Klassen nach Rolle, Berufe und beste Handwerker" width="820"><br>
  <em>Statistiken der Offiziere: Lücken fallen sofort auf (Klassen ohne Main, Berufe ohne Handwerker, gesuchte Rollen).</em>
</p>

<p align="center">
  <img src="docs/images/mobile.png" alt="Seite eines Termins auf dem Handy, mit dem Anmeldeformular" width="260"><br>
  <em>Auf dem Handy</em>
</p>

---

## Inhalt

1. [Architektur](#architektur)
2. [Technische Entscheidungen](#technische-entscheidungen)
3. [Installation](#installation)
4. [Discord-Konfiguration](#discord-konfiguration)
5. [Raid-Helper und Termine](#raid-helper-und-termine)
6. [Battle.net](#battlenet)
7. [Addon InnkeeperSync](#addon-innkeepersync)
8. [Sicherheit und personenbezogene Daten](#sicherheit-und-personenbezogene-daten)
9. [Betrieb](#betrieb)
10. [Demo-Modus](#demo-modus)
11. [Entwicklung](#entwicklung)
12. [Bekannte Einschränkungen](#bekannte-einschränkungen)
13. [Lizenz](#lizenz)

---

## Architektur

```
                      Browser der Spieler
                               │ HTTPS
                     ┌─────────▼──────────┐
                     │  Reverse Proxy     │  (Traefik, Caddy, nginx…)
                     └─────────┬──────────┘
                               │ HTTP :3000
┌──────────────────────────────▼───────────────────────────────┐
│ Container „site“ (Node 22, SvelteKit + adapter-node)         │
│                                                              │
│  Seiten und Formulare ── Auth.js (Discord-OAuth, JWT-Sitzung)│
│  Servermodule ────────── Drizzle ORM ── SQLite (/data)       │
│     │            │                │                          │
└─────┼────────────┼────────────────┼──────────────────────────┘
      │            │                │
      ▼            ▼                ▼
 Discord-API   Raid-Helper-API    Datei des Addons (von einem
 (OAuth + Bot   (öffentliches      Offizier hochgeladen, gelesen,
  per REST)      Lesen + Server-    ohne ausgeführt zu werden)
                 schlüssel)
```

### Stack

| Element | Wahl |
|---|---|
| Anwendung | SvelteKit 2 (Svelte 5, Runes), TypeScript, `adapter-node` |
| Datenbank | SQLite (`better-sqlite3`) über Drizzle ORM, versionierte Migrationen in `drizzle/` |
| Authentifizierung | Auth.js (`@auth/sveltekit`), Anbieter Discord, JWT-Sitzung |
| Validierung | zod |
| Tests | Vitest |
| Auslieferung | Ein einziges Docker-Image (amd64 und arm64), im Original von der GitHub-CI auf GHCR veröffentlicht |

### Code-Aufbau

```
src/
├── hooks.server.ts         Installationsassistent, Auth.js, Sitzung (Spieler, Bewerber, lokaler Admin)
├── auth.ts                 Auth.js-Konfiguration, aus der Datenbank gelesen (Discord ohne Neustart konfigurierbar)
├── lib/
│   ├── game/forever.ts     Forever-Spieldaten (Völker, Klassen, Spezialisierungen, Berufe, Instanzen, Raid-Helper)
│   ├── activities.ts       Termintypen (Dungeon, Raid, Quests…) und Standardeinstellungen
│   ├── components/         gemeinsame Komponenten
│   └── server/             Serverlogik
│       ├── db/schema.ts    Datenbankschema
│       ├── settings.ts     Einstellungen der Instanz (Tabelle settings)
│       ├── bot.ts          REST-Aufrufe des Discord-Bots
│       ├── raidhelper.ts   Raid-Helper-API
│       ├── outings.ts      Termine: Vorlagen, Regeln, Daten, Liste
│       ├── signups.ts      Anmeldungen über die Seite
│       ├── polls.ts        Umfragen: Fragen, Antworten, Ergebnisse
│       ├── recruitment.ts  Bewerbungen, Ankunft der Neulinge
│       ├── game-import.ts  Import des Addon-Exports
│       ├── stats.ts        öffentliche Zahlen der Startseite, Statistiken der Offiziere
│       └── …
└── routes/                 Seiten (URL-Pfade französisch): /persos, /roster, /sorties, /admin/…
addon/InnkeeperSync/        Export-Addon für das Spiel (Lua)
drizzle/                    SQL-Migrationen
scripts/backup.mjs          Live-Sicherung der Datenbank
```

### Zwei Datenebenen

- **Forever-Spieldaten** (`src/lib/game/forever.ts`): Völker und Fraktionen, Servertypen, Kombinationen Volk × Klasse, Spezialisierungen und Rollen, Berufe, Dungeons und Raids, Zuordnung zur Raid-Helper-Vorlage `wowforever`. **Gemeinsam für alle Instanzen**, im Repository versioniert, vom Projekt aktualisiert, wenn Blizzard das Spiel ändert.
- **Konfiguration der Gilde** (Tabelle `settings`): Discord-Verbindung, Rollen und Berechtigungen, Profil, Rekrutierung, Raid-Helper. **Eigen für jede Instanz**, über die Verwaltungsoberfläche geändert.

---

## Technische Entscheidungen

| Entscheidung | Grund |
|---|---|
| **Eine Instanz pro Gilde**, kein Multi-Gilden-Betrieb | Einfachheit, getrennte Daten, jede Gilde hat ihr Hosting selbst in der Hand. |
| **SQLite** | Nur eine Datei zu sichern, keine Datenbank zu verwalten; für eine Gilde mehr als ausreichend. |
| **SvelteKit 2** (nicht 3) | `@auth/sveltekit` 1.x unterstützt SvelteKit 3 noch nicht. |
| **Konfiguration in der Datenbank**, `.env` auf `ORIGIN` reduziert | Eine Gilde lässt sich ohne Dateibearbeitung installieren; Discord lässt sich ohne Neustart umkonfigurieren. |
| **Anmeldung nur über Discord** (+ ein lokales Notfall-Admin-Konto) | Gilden leben ohnehin auf Discord; die Rechte folgen den Rollen des Servers. |
| **Bot nur per REST**, ohne dauerhafte Verbindung | Nichts muss online gehalten werden; der Bot erscheint offline, das ist normal. Die Seite ruft ihn nur auf, wenn sie ihn braucht. |
| **Raid-Helper bleibt die Quelle der Anmeldungen** | Die Spieler nutzen es bereits; die Seite steuert es (Erstellung, Anmeldung, Änderung), statt es nachzubauen. |
| **Erneutes Lesen nach jedem Schreiben in Raid-Helper** | Seine Antworten sind nicht verlässlich (200 mit unerwartetem Status, 400, obwohl die Änderung erfolgt ist): Die Seite prüft den tatsächlichen Zustand. |
| **Export-Addon statt der Blizzard-API** | Unklar, ob und wie Forever ohne Realms in der öffentlichen API erscheint; die Classic-API liefert keine Berufe. |
| **Offizielle Instanzbilder, ersetzbar** | Von Blizzard veröffentlichte Illustrationen (Dungeonkompendium, Artikel zu Forever), wie auf Fanseiten; eine Gilde kann eigene Bilder verwenden. |
| **Tests bei jedem Image-Build** | Ein Image entsteht nicht, wenn ein Test fehlschlägt. |

---

## Installation

> **Schritt-für-Schritt-Anleitung** für Gilden, die das Portal selbst betreiben wollen: [docs/INSTALLATION.md](docs/INSTALLATION.md). Die folgenden Abschnitte sind die technische Kurzfassung.

### Voraussetzungen

- Docker (und Docker Compose).
- Ein Domainname und ein HTTPS-Reverse-Proxy vor dem Container.
- Ein Discord-Server, auf dem du Administrator bist (oder die Hilfe seines Administrators).

### Start

> **Dieser Fork:** Es gibt kein fertiges Image der deutschen Fassung. `docker-compose.yml` baut das Image direkt aus dem Quellcode.

1. Repository klonen und eine `.env` mit der öffentlichen Adresse der Seite anlegen, ohne Schrägstrich am Ende:
   ```sh
   git clone https://github.com/Pretoreaner/innkeeper.git
   cd innkeeper
   echo "ORIGIN=https://gilde.meinedomain.de" > .env
   ```
   Im Original lädt man nur die `docker-compose.yml` herunter und nutzt das veröffentlichte Image `ghcr.io/fmplaw/innkeeper:X.Y.Z` (französische Oberfläche).
2. Image bauen und den Container starten:
   ```sh
   docker compose build
   docker compose up -d
   ```
3. Den **Installationscode** aus den Logs holen:
   ```sh
   docker compose logs site
   ```
4. `<ORIGIN>/installation` öffnen und dem Assistenten folgen:
   - **lokales Admin-Konto**: Es richtet die Instanz ein und bleibt als Notfallzugang verfügbar, falls Discord nicht mehr antwortet. Weitere Admins lassen sich später hinzufügen (Admin → Admin-Konto): lokale Konten (vorläufiges Passwort, das bei der ersten Anmeldung geändert werden muss) oder **Discord-Admins**, also bereits angemeldete Spieler, die dann mit ihrer Discord-Anmeldung Admin-Rechte haben; das lokale Konto bleibt der Notfallzugang;
   - **Discord-Anwendung**: siehe [Discord-Konfiguration](#discord-konfiguration);
   - **Gildenprofil**: Name, Fraktion, Servertyp, Logo, Banner, Farbe, Vorstellung, Ziele, Spielzeiten, Rekrutierung.

Alles bleibt danach unter **Admin** änderbar. Die Datenbank liegt im Volume `data`; die Migrationen werden beim Start angewendet.

### Hinter einem Reverse Proxy

- `ORIGIN` muss die öffentliche `https://`-Adresse sein, genau die, die im Browser eingegeben wird. Die Seite sendet dann den HSTS-Header: Der Browser akzeptiert für diese Domain ein Jahr lang nur noch HTTPS.
- `docker-compose.yml` veröffentlicht Port 3000 nur auf `127.0.0.1`: Der Proxy muss auf demselben Rechner laufen. Proxy auf einem anderen Rechner: durch `"3000:3000"` ersetzen und den Port dem Proxy vorbehalten (Docker umgeht die Firewall des Hosts, sonst ist die Seite unverschlüsselt per HTTP erreichbar).
- `ADDRESS_HEADER=X-Forwarded-For` und `XFF_DEPTH=1` sorgen dafür, dass die Begrenzung der Admin-Anmeldeversuche die echte Adresse der Besucher sieht. Ohne sie haben alle Besucher die Adresse des Proxys: Zehn falsche Passwörter, egal woher, sperren die Admin-Anmeldung für eine Viertelstunde. `XFF_DEPTH` zählt die Proxys, die eine Adresse hinzufügen (1 für einen einzigen Proxy); ist der Wert zu groß, kann ein Besucher seine Adresse fälschen.
- Traefik auf demselben Docker-Host: `docker-compose.traefik.yml` konfiguriert ihn über Labels (siehe `.env.example`).
- Das Hochladen von Bildern (Banner, Terminbilder) braucht Anfragen bis 6 MB: Das Image setzt `BODY_SIZE_LIMIT=6M`, prüfe, ob dein Proxy das zulässt.
- **Router ohne „Hairpin-NAT“** (beim Selbsthosten häufig): Aus deinem lokalen Netz antwortet die öffentliche Domain eventuell nicht. Lege eine lokale DNS-Umschreibung (AdGuard, Pi-hole…) auf die Adresse des Proxys an und ein `extra_hosts` für Container, die die Seite erreichen müssen (Monitoring…).

### Dynamische IP-Adresse

Hat dein Anschluss keine feste IP, nutze dynamisches DNS (z. B. DynHost bei OVH), aktualisiert von einem Client wie ddclient. Vermeide einen CNAME auf den Namen deines Providers, wenn er deinen Namen enthält: Er ist für alle sichtbar.

### Erster Start einer neuen Domain

Eine frisch registrierte Domain, deren Startseite zu einer Discord-Anmeldung führt, sieht für automatische Filter aus wie ein Betrug zum Diebstahl von Discord-Konten. Google Safe Browsing kann dann „Gefährliche Website“ anzeigen. In dem Fall: Domain in der [Google Search Console](https://search.google.com/search-console) bestätigen und eine Überprüfung beantragen (Sicherheit → Sicherheitsprobleme), mit einer Erklärung der Seite. Die Seite `/confidentialite` dient als Beleg. Warte, bis die Warnung aufgehoben ist, bevor du die Adresse bekannt gibst.

---

## Discord-Konfiguration

### 1. OAuth-Anwendung

Erstelle im [Discord-Entwicklerportal](https://discord.com/developers/applications) eine Anwendung.

- **Name**: der Name der Seite, zum Beispiel „Portal von <Gilde>“ (höchstens 32 Zeichen). Die Spieler lesen ihn auf dem Autorisierungsbildschirm („… möchte auf dein Konto zugreifen“); nur der Gildenname lässt glauben, man autorisiere die Gilde, und die verwaltete Rolle des Bots bekäme diesen Namen auf dem Server.
- **Icon**: das Gildenlogo, angezeigt auf dem Autorisierungsbildschirm. **Description**: ein Satz und die Adresse der Seite, sichtbar im Profil des Bots.

- **OAuth2 → Redirects**: genau diese zwei Adressen eintragen (der Assistent zeigt sie an):
  ```
  <ORIGIN>/auth/callback/discord      Anmeldung der Spieler
  <ORIGIN>/candidature/rejoindre      Beitritt der Neulinge zum Server
  ```
- **Client-ID** und **Client-Secret** in den Assistenten kopieren (oder Admin → Discord-Verbindung).
- Von den Spielern angeforderte Scopes: `identify` und `guilds.members.read` (ID, Benutzername, Avatar, Rollen auf dem Gildenserver). Ein angenommener Neuling erteilt zusätzlich einmalig `guilds.join`, damit der Bot ihn auf den Server holen kann.

### 2. Bot

Der Bot ist für Rekrutierung und Termine nötig. Er hält keine Verbindung offen.

1. Tab **Bot** im Portal: **Reset Token**, dann das Token unter Admin → Discord-Verbindung einfügen. Gib dem Bot einen **Benutzernamen**, der sich von der Gilde unterscheidet: Diesen sieht man in der Mitgliederliste.
2. Auf derselben Seite auf **„Bot auf den Server einladen“** klicken. Der Link fordert diese Berechtigungen an, sonst nichts:

   | Berechtigung | Zweck |
   |---|---|
   | Einladung erstellen | Ersatzeinladung für einen Neuling |
   | Kanäle ansehen | Ankündigungen, Erkennen von Terminen |
   | Nachrichten senden, Links einbetten | Bewerbungsmeldungen an die Offiziere |
   | Nachrichtenverlauf lesen | Raid-Helper-Termine erkennen (nur Nachrichten-IDs) |
   | Rollen verwalten | Neulingen die Ankunftsrolle geben |

3. Unter **Servereinstellungen → Rollen** die Bot-Rolle **über die Ankunftsrolle** der Neulinge setzen: Ein Bot kann nur Rollen vergeben, die unter seiner eigenen stehen. Diese verwaltete Rolle trägt beim Einladen den Namen der Anwendung: Benenne sie wie den Bot, damit man sie nicht mit einem Rang verwechselt.
4. In einem **privaten Kanal** (Offizierskanal, Terminkanäle…) die Bot-Rolle ausdrücklich zu den Berechtigungen des Kanals hinzufügen: Ein Verbot auf `@everyone` gilt auch für Bots, die nicht namentlich erlaubt sind.

Was der Bot macht:

- die echten Rollennamen synchronisieren (Admin → Discord-Rollen);
- Bewerbungen im Offizierskanal ankündigen;
- einen angenommenen Neuling auf den Server holen, inklusive Ankunftsrolle, und ihm dann die Entscheidung per Privatnachricht schicken;
- die Servermitglieder ohne Konto auf der Seite auflisten (Admin → Spieler);
- beim Austritt eines Mitglieds, wenn die Gilde das gewählt hat (Admin → Rekrutierung), seine Mitgliederrollen entfernen und ihm eine andere Rolle geben. Er kann nur Rollen entfernen, die unter seiner eigenen stehen: Setze die Bot-Rolle daher über alle Mitgliederrollen;
- Raid-Helper-Termine in den Kanälen erkennen, wenn kein API-Schlüssel eingerichtet ist.

### 3. Rollen und Zugriff

Admin → **Discord-Rollen** (nur für **Instanz-Admins**: Diese Einstellungen entscheiden, wer Offizier ist und wer auf die Seite kommt):

- jede Rolle erhält eine Berechtigung: **Offizier**, **Mitglied** oder **Keine** (zum Beispiel externe Gäste);
- **Zugriffsmodus**: jedes Mitglied des Servers oder nur die festgelegten Rollen (empfohlen, sobald der Server auch Personen außerhalb der Gilde aufnimmt).

Ein angemeldetes Discord-Konto ohne Zugriff wird zum **Bewerber**: Es sieht nur die Startseite und seine Bewerbung.

### 4. Rekrutierung

Admin → **Rekrutierung**: Ankunftsrolle, Kanal für Meldungen an die Offiziere und zu erwähnende Rolle, Kanal für Ersatzeinladungen, Wartezeit bis zur erneuten Bewerbung nach einer Ablehnung, Prüfzeitraum für neue Mitglieder, Fragen an die Bewerber.

---

## Raid-Helper und Termine

### Nur lesen (ohne Konfiguration)

Die Raid-Helper-Events des Servers sind ohne Schlüssel lesbar: Aufstellung nach Rolle und Klasse, Vergleich mit einem Roster, Ersatzbank. Der Bot erkennt Termine in den Kanälen, die er sieht.

### API-Schlüssel (Erstellen, Anmelden, Ändern)

1. Ein Administrator des Servers tippt in Discord `/apikey`: Raid-Helper antwortet privat. Füge diesen Schlüssel nie in einen Kanal ein.
2. Admin → **Termine** (als Instanz-Admin angemeldet): Schlüssel einfügen, er wird vor dem Speichern geprüft.
3. **Kanal für offizielle Termine** und **Kanal für Mitglieder-Termine** wählen.

### Empfohlene Terminkanäle

**Schreibgeschützte** Kanäle, in denen nur Raid-Helper schreibt, bleiben übersichtlich (die Anmeldungen laufen über die Buttons) und helfen der Seite, die Termine zu finden. Am einfachsten: eine **Kategorie** einrichten und ihre Kanäle synchronisieren.

| Zeile | Berechtigungen |
|---|---|
| `@everyone` | Kanal ansehen ✅, Verlauf lesen ✅, Reaktionen hinzufügen ✅, Externe Emojis verwenden ✅; Nachrichten senden ❌, Threads ❌, Anwendungsbefehle verwenden ❌ |
| Raid-Helper | Ansehen ✅, Nachrichten senden ✅, Links einbetten ✅, Dateien anhängen ✅, Reaktionen hinzufügen ✅, **Externe Emojis verwenden ✅**, Nachrichten verwalten ✅, Verlauf lesen ✅, Threads ✅, @everyone erwähnen ✅; **kein ❌** |
| Bot der Seite | Kanal ansehen ✅, Verlauf lesen ✅ |

> Ein Verbot auf `@everyone` gilt auch für Bots, außer sie sind in ihrer eigenen Zeile ausdrücklich erlaubt. Ohne „Externe Emojis verwenden“ weigert sich Raid-Helper, einen Termin zu erstellen.

### Discord-Events

Damit die **offiziellen** Termine auch in der Eventliste des Servers erscheinen (mit Erinnerungen), gib der Raid-Helper-Rolle die Berechtigung **Events verwalten** und setze dann den entsprechenden Haken unter Admin → Termine. Mitglieder-Termine erzeugen nie ein Event.

### Regeln für Termine

- **Offiziell**: von den Offizieren und den **Terminleitern** erstellt (Mitglieder, ernannt unter Admin → Termine, Spalte `users.outing_lead`, ohne Zugang zur Verwaltung), offizieller Kanal, wiederverwendbare Vorlagen, Organisator frei wählbar, Discord-Event, falls aktiviert.
- **Mitglieder**: von jedem Mitglied vorgeschlagen (kein Raid), eigener Kanal, der Ersteller ist der Organisator und kann ihn ändern oder löschen; höchstens drei anstehende Termine pro Spieler.
- **Aufstellung umbauen**: Offiziere (und der Organisator eines Mitgliedertermins) verschieben eine Anmeldung per Drag & Drop oder über das Menü „Verschieben …“ in eine andere Rolle oder einen Status (`PATCH /api/v4/events/<id>/signups/<signupId>` bei Raid-Helper); optional mit Grund, den der Spieler auf der Seite sieht und per Direktnachricht vom Bot bekommt.
- **Beginn und Ende** frei wählbar (Dauer geht an Raid-Helper), **Anmeldeschluss** (zu Beginn oder 1–48 Std. vorher, jederzeit von Hand schließen/wieder öffnen), **@everyone-Ankündigung** des Bots beim Erstellen (abwählbar).
- Plätze, Dauer und Bild ergeben sich aus Termintyp und Instanz; der Titel wird immer ohne Zierschrift gesendet (die von Raid-Helper entfernt Akzente/Umlaute).
- Instanzbilder: Jeder Dungeon und jeder Raid hat ein offizielles Bild von Blizzard in `static/instances/<id>.jpg`; Admin → Termine → Terminbilder ersetzt es durch ein eigenes, „Zum offiziellen Bild zurück“ entfernt das eigene wieder.
- Besondere Zugänge: Das Feld `note` einer Instanz (`src/lib/game/forever.ts`) erscheint beim Erstellen und auf der Terminseite (Drachenfeueramulett für Onyxia).
- Klassensymbole: Admin → Gilde → Klassensymbole, neben jedem Charakter angezeigt (ohne Symbol ein Wappen in der Farbe der Klasse).

---

## Battle.net

Die offizielle API von Blizzard deckt WoW Forever ab: der Namespace `profile-forever-<region>` und Charaktere ohne Realm (`/profile/wow/character/vorname-nachname`). Die Seite liest damit alle 3 Stunden das Gildenverzeichnis und das Profil jedes Mitglieds.

- **Konfiguration**: Admin → Spielimport → Battle.net. Ein Offizier erstellt einen Client auf [develop.battle.net](https://develop.battle.net/access/clients) (weltweit eindeutiger Name, „I do not have a service URL“ angehakt) und gibt dann Client-ID, Client-Secret, den Gildennamen wie in der Arsenal-Adresse (`der-pakt-der-alten`) und die Region ein. Die Seite macht sofort einen ersten Test. Das Client-Secret bleibt auf dem Server: Die Seite zeigt nur an, dass es gespeichert ist.
- **Gelesene Daten**: das Verzeichnis (`/data/wow/guild/<gilde>/roster`) mit Vorname, Nachname, Stufe, Klasse und Rangnummer. Dann für jedes Mitglied sein Profil (letzte Anmeldung) und seine Berufe mit Punkten (`/professions`). Das sind 2 Aufrufe pro Mitglied, 6 gleichzeitig: etwa 2 Sekunden für 60 Mitglieder.
- **Anwendung**: gleicher Ablauf wie beim Addon-Import (`planImport`). Die Berufe von Battle.net sind vollständig, ein fehlender Beruf verschwindet also aus dem Eintrag. Die Daten jedes Charakters sind auf seine letzte Abmeldung datiert (das Arsenal ändert sich nur dann): Ein seitdem erstellter Addon-Export hat Vorrang. Ein Charakter, der im Arsenal fehlt (seit dessen Eröffnung nicht mehr eingeloggt), behält seine Daten, ohne erfundenes Anmeldedatum.
- **Charaktere außerhalb der Gilde** (`refreshOutsideGuild`): Nach dem Verzeichnis werden geprüfte Einträge (`armory_status = 'found'`, Spieler nicht ausgetreten), die dort fehlen, einzeln neu gelesen (`/profile/wow/character/<slug>` und seine Berufe, 60 pro Durchlauf, die ältesten zuerst): Stufe, Berufe (falls Battle.net welche liefert), `last_online_at` und `game_exported_at` = letzte Abmeldung. Ein neuerer Addon-Export hat ebenfalls Vorrang; kein `game_synced_at`, also kein Abzeichen „im Spiel“. Das Ergebnis der Synchronisierung zählt sie gesondert („Außerhalb der Gilde: N Einträge aktualisiert“). Ein Eintrag, der nicht mehr im Arsenal ist (umbenannt, gelöscht) oder dort eine andere Klasse hat, geht zurück auf `missing` / `mismatch`, wodurch der Arsenal-Link entfällt.
- **Ränge**: Battle.net liefert nur ihre Nummer. Die Seite merkt sich die Namen aus dem vom Addon gesendeten Verzeichnis (`rankIndex`); bis dahin zeigt sie „Rang 1“, „Rang 2“…
- **Prüfung der Charaktere**: Das Charakterformular (Meine Charaktere, Bewerbung) sucht den Charakter im Arsenal (`/api/armurerie`, nur für angemeldete Personen, 30 Suchen pro Minute, Antworten 10 Minuten zwischengespeichert) und bietet an, Volk, Klasse, Stufe und Berufe auszufüllen. Jeder Eintrag behält seinen Status (`armory_status`: gefunden, andere Klasse, nicht gefunden), geprüft beim Speichern und bei jeder Synchronisierung: Charaktere aus dem Gildenverzeichnis werden immer geprüft, die anderen höchstens 40 pro Durchlauf. Der Spieler kann einen Charakter angeben, der im Spiel noch nicht erstellt ist. Eine Bewerbung zeigt den Charakter so, wie das Arsenal ihn kennt. Nichts davon blockiert: Das Arsenal kennt keine Charaktere, die seit seiner Eröffnung nicht eingeloggt waren.
- **Links zum Arsenal**: `$lib/armory.ts` baut die Adresse der Seite eines Charakters (in diesem Fork `worldofwarcraft.blizzard.com/de-de/forever/<region>/armory/character/vorname-nachname`), als Symbol neben dem Namen angezeigt, nur für einen gefundenen Charakter (`armory_status` `found` oder `mismatch`).
- **Rezepte**: Die API liefert sie, aber auf Englisch und mit Rezeptnummern, die nicht denen der Zauber (Wowhead) entsprechen. Sie bleiben Sache des Addons.
- **Synchronisierung**: beim Start (nach 1 Minute), dann alle 3 Stunden und auf Anforderung („Jetzt synchronisieren“). Das Ergebnis des letzten Durchlaufs wird angezeigt; das Protokoll vermerkt Durchläufe, die Einträge ändern.
- **Austritte** (`departures.ts`): Nach jeder Synchronisierung gilt ein bereits in der Gilde gesehener Spieler, von dem kein Charakter mehr im Verzeichnis ist, als verdächtig (`users.absent_since`). Mindestens 5 Stunden später wird der Austritt bestätigt, wenn das Arsenal einen seiner Charaktere in einer anderen Gilde oder ohne Gilde zeigt (`left_at`, `left_by = 'Battle.net'`, `left_for_guild`). Nie automatisch für einen Offizier oder einen Instanz-Admin. Ein leeres Verzeichnis zählt nicht. Ein ehemaliges Mitglied hat keine Berechtigung mehr (`permissionFor`), und seine Charaktere sind aus Roster, Handwerkern, Rostern und Statistiken ausgeschlossen. Taucht er wieder im Verzeichnis auf, wird ein von Battle.net erkannter Austritt aufgehoben; ein von einem Offizier vermerkter nicht. Optionale Discord-Herabstufung (`recruitment.demoteFormer`, `formerRoleId`): Der Bot entfernt die Rollen mit Berechtigung Mitglied und die Ankunftsrolle und gibt dann die gewählte Rolle. **Archivierung** (`archive()`, Aktion `archive` unter Admin → Spieler): ebenfalls `left_at`, dazu `users.archived`; keine Rolle für Ehemalige, keine Ankündigung, kein Zähler; Mitglieds- und Ankunftsrolle werden entfernt, wenn der Offizier es wünscht, unabhängig von `demoteFormer`. Für Offiziere und Instanz-Admins nicht möglich. Ein archiviertes Konto, von dem ein Charakter im Verzeichnis auftaucht, wird wiederhergestellt und angekündigt.
- **Demo-Modus**: Battle.net wird anhand der Demo-Charaktere simuliert. Corwen hat die Gilde verlassen, und Maelis ist nicht mehr im Verzeichnis.

---

## Addon InnkeeperSync

Der Client von WoW Forever ist ein Retail-artiger Client (Interface `16001`) mit Classic-Inhalten: Das Addon nutzt die moderne API.

- **Download**: auf CurseForge („Innkeeper Sync (Deutsch)“, Installation und Updates über die CurseForge-App) oder `<ORIGIN>/addon/InnkeeperSync.zip`, zum Entpacken in `Interface/AddOns`.
- **TOC-Dateien**: `InnkeeperSync.toc` und `InnkeeperSync_Camelot.toc` (Spieltyp von Forever), identisch (Test `src/lib/addon.test.ts`), Interface `16001`.
- **Im Spiel**: `/innkeeper` (oder `/ik`), dann `/reload` (oder Ausloggen), damit das Spiel die Datei schreibt. Das Öffnen eines Berufsfensters exportiert dessen Rezepte.
- **Hochzuladende Datei**: `WTF/Account/<KONTO>/SavedVariables/InnkeeperSync.lua`, unter Admin → Spielimport.

| Daten | Quelle im Spiel |
|---|---|
| Gildenverzeichnis: Stufe, Klasse, Rang, letzte Anmeldung | `GetGuildRosterInfo`, `GetGuildRosterLastOnline` |
| Berufe der ganzen Gilde, mit Stufe | Tab Gildenberufe (`GetGuildTradeSkillInfo`) |
| Berufe des eingeloggten Charakters | `GetProfessions`, `GetProfessionInfo` |
| Bekannte Rezepte | `C_TradeSkillUI` |

Das Addon sendet nichts ins Internet (das übernimmt die App weiter unten, wenn der Spieler sie installiert). Die Seite liest die Datei **ohne sie auszuführen** (eigener Parser für das SavedVariables-Format), verknüpft die Charaktere über ihren vollständigen Namen, Vor- und Nachname (Forever hat keine Realms: Das Gildenverzeichnis liefert „Vorname Nachname“, der exportierende Charakter wird im Verzeichnis gefunden; ein Eintrag ohne Nachname wird über den Vornamen verknüpft) und die Berufe über ihre Fertigkeits-ID, unabhängig von der Sprache. Eine Vorschau listet die Änderungen, die Mitglieder ohne Eintrag und die im Spiel nicht gefundenen Einträge auf, bevor etwas angewendet wird.

### Veröffentlichung des Addons (CurseForge, Wago, WoWInterface)

Das Addon hat eigene Versionen (`## Version` im TOC, Änderungsprotokoll `addon/InnkeeperSync/CHANGELOG.md`) und eigene Tags: `InnkeeperSync-v1.2.0` oder `InnkeeperSync-v1.2.0-beta1` für eine Beta. Ein Tag startet `.github/workflows/addon.yml`, das prüft, ob der Tag zum TOC passt, das Addon in ein temporäres Git-Repository kopiert (der BigWigs Packager will das Addon im Stammverzeichnis) und es mit dem Packager veröffentlicht, der Forever erkennt („Camelot“, Spielversion 1.60.x).

- **Repository-Variablen** (Projekt-IDs; eine Plattform ohne ID wird übersprungen): `CURSEFORGE_PROJECT_ID`, `WAGO_PROJECT_ID`, `WOWI_PROJECT_ID`.
- **Secrets**: `CF_API_TOKEN`, `WAGO_API_TOKEN`, `WOWI_API_TOKEN`.
- **Kein GitHub-Token** für den Packager: Ein GitHub-Release des Addons würde zum neuesten Release des Repositorys und den Download-Link der App sowie ihre Updates (`releases/latest`) kaputt machen.

> **Dieser Fork:** Addon und App sind übersetzt und werden aus diesem Repository veröffentlicht: das Addon als „Innkeeper Sync (Deutsch)“ auf CurseForge (Workflow von Hand startbar, Secret `CF_API_KEY`), die App über die Releases dieses Forks.

### App InnkeeperSync (automatische Synchronisierung)

Ein WoW-Addon hat keinen Netzwerkzugriff, und das Spiel schreibt seine Datei nur beim Ausloggen oder bei `/reload`. Die App in `companion/` schließt die Lücke: Sie überwacht `WTF/Account/*/SavedVariables/InnkeeperSync.lua` (im Stammordner des Spiels oder in einem Versions-Unterordner) und sendet die Datei an die Seite, sobald sie sich ändert. Sie sitzt neben der Uhr, startet mit Windows und aktualisiert sich selbst.

- **Technik**: [Tauri 2](https://tauri.app) (Installer mit etwa 5 MB, nutzt WebView2, vorhanden in Windows 10 und 11). Die ganze Logik ist in TypeScript: `companion/src/core` (Dateisuche, Erkennung von Schreibvorgängen, Übertragungen, ohne Systemabhängigkeit, mit dem Rest des Projekts getestet) und `companion/src/app` (Fenster und Anbindung an die Tauri-Module). `companion/src-tauri` ist nur eine Rust-Hülle, die diese Module aktiviert (Dateien nur lesen, HTTP, Benachrichtigungen, Start mit der Sitzung, `innkeeper://`-Links, Einzelinstanz, Updates).
- **Verbindung**: Auf der Seite erstellt Meine Charaktere → Automatische Synchronisierung → „InnkeeperSync verbinden“ einen Schlüssel und öffnet `innkeeper://connect?site=…&token=…`; die App prüft den Schlüssel und **bittet um Bestätigung**, wobei sie die Seite anzeigt, damit keine andere Seite sie umlenken kann. Einen Schlüssel einzufügen ist weiterhin möglich.
- **Schlüssel**: höchstens 5 pro Spieler, widerrufbar; gespeichert wird nur ihr SHA-256-Fingerabdruck.
- **Adresse**: `GET /api/sync` (prüft den Schlüssel), `POST /api/sync` (Rohdatei, höchstens 5 MB), Header `Authorization: Bearer iks_…`.
- **Rechte**: Offiziersschlüssel = der ganze Export, inklusive Gildenverzeichnis (Referenz „im Spiel gesehen“); Mitgliedsschlüssel = nur die eigenen Charaktere. Die Rechte folgen den aktuellen Discord-Rollen des Spielers.
- **Schutzmechanismen**: Eine Datei, die mit der vorherigen identisch ist, wird nicht erneut importiert; zwei Übertragungen desselben Kontos innerhalb von 10 s werden abgelehnt (die App versucht es erneut); ein Import, der Charaktere ändert, wird im Protokoll vermerkt (`game.sync`).
- **Veröffentlichung**: Die App hat eine eigene Versionsnummer in `companion/package.json` (und `companion/package-lock.json`). Bei jedem Tag `vX.Y.Z` baut `.github/workflows/companion.yml` sie nur neu, wenn sich diese Nummer geändert hat: Windows-Installer und Linux-AppImage, gebaut mit `tauri-action`, an das Release angehängt, mit `latest.json` (Updates) und einer Kopie `InnkeeperSync-Setup.exe` (fester Link der Seite). Andernfalls übernimmt das Release die Dateien des vorherigen unverändert: keine unnötigen Updates bei den Mitgliedern und dieselbe ausführbare Datei, die Windows Defender schon kennt. Eine Änderung in `companion/` ohne neue Nummer lässt die Veröffentlichung scheitern. Die Updates sind signiert: Das Repository-Secret `TAURI_SIGNING_PRIVATE_KEY` enthält den privaten Schlüssel, der öffentliche steht in `companion/src-tauri/tauri.conf.json`. Ein Fork muss ein eigenes Schlüsselpaar erzeugen (`npx tauri signer generate`) und `endpoints` ändern. Noch keine Mac-Version (Apple-Signatur nötig).
- **Entwicklung**: `cd companion && npm install && npx tauri dev`.

`addon/test/simulate.lua` führt das Addon außerhalb des Spiels mit einer Fake-WoW-API aus; es erzeugt die Datei, die von den Import-Tests verwendet wird.

---

## Sicherheit und personenbezogene Daten

- **Kein Discord-Passwort** läuft über die Seite (offizielles OAuth).
- **Lokaler Admin**: Passwort gehasht (scrypt), signiertes Sitzungscookie, 10 Anmeldeversuche pro Adresse.
- **Geheimnisse** (Discord-Secret, Bot-Token, Raid-Helper-Schlüssel, Sitzungsgeheimnis) in der Datenbank gespeichert, nie an den Browser zurückgegeben; der Raid-Helper-Schlüssel kann nur von einem Instanz-Admin geändert werden.
- **Protokoll der Aktionen** der Offiziere (Admin → Protokoll, nur für Instanz-Admins), ein Jahr aufbewahrt.
- **Sichtbarkeit**: Notizen in Einträgen und Begleitung neuer Mitglieder nur für Offiziere; Bewerber sehen nur ihre eigene Bewerbung.
- **Cookies**: nur Sitzungscookies; kein Tracking und keine Werbung. Öffentliche Details unter `/confidentialite`.

---

## Betrieb

- **Zustand**: `GET /healthz` antwortet `ok`; das Image hat einen Docker-Healthcheck.
- **Backups**: Live-Kopie der Datenbank, 14 Kopien werden behalten (`BACKUP_KEEP`):
  ```sh
  docker compose exec site node scripts/backup.mjs
  ```
  Binde `/backups` auf eine andere Platte ein und plane den Befehl (cron, systemd-Timer).
- **Updates**: Lies das [CHANGELOG](CHANGELOG.md). Im Original ersetzt man die Versionsnummer in der Zeile `image:` der `docker-compose.yml` (oder holt die aktuelle Datei) und führt `docker compose pull && docker compose up -d` aus; die Migrationen laufen von selbst. Aus dem Quellcode – und damit in diesem Fork – mit `git pull` und `docker compose build --pull` (holt auch die Sicherheitsupdates des Node-Basis-Images), dann `docker compose up -d`. Die Sitzungen bleiben erhalten, außer bei einem Domainwechsel.
- **Empfohlenes Monitoring**: `/healthz` und, bei dynamischer IP, eine Prüfung, ob der DNS-Eintrag noch auf die öffentliche IP zeigt.

---

## Demo-Modus

Um Innkeeper auszuprobieren, einen Branch vorzuschauen oder Screenshots zu machen, ohne Discord und Raid-Helper:

```sh
docker run --rm -p 3000:3000 -e INNKEEPER_DEMO=1 -e ORIGIN=http://localhost:3000 ghcr.io/fmplaw/innkeeper:latest
```

Das ist das Original-Image (französisch). Für die deutsche Demo das Image dieses Forks verwenden (`docker compose build`, dann `innkeeper-de:0.17.1-de` statt `ghcr.io/fmplaw/innkeeper:latest`).

Dann <http://localhost:3000/connexion> öffnen und ein Profil wählen: Instanz-Admin, Offizier, Mitglied, Neuling oder Bewerber. Ein Banner erinnert auf jeder Seite daran, dass es eine Demo ist, mit einem Link zum Profilwechsel.

- **Daten**: die fiktive Gilde „Die Hüter der Morgenröte“ (Allianz; im Original „Les Gardiens de l'Aube“), 14 Spieler und ihre Charaktere, 2 Bewerbungen, ein Roster, die Gildenregeln, empfohlene Addons und 4 Termine. Ohne Volume beginnt nach einem Neustart alles von vorn.
- **Discord und Raid-Helper simuliert**: Die Seite spricht wie gewohnt mit ihnen, aber eine Simulation antwortet an ihrer Stelle anhand der Demo-Datenbank (Rollen, Mitglieder, Kanäle, Termine, Anmeldungen). Kein anderer Aufruf geht nach außen.
- **Schutz**: Der Demo-Modus startet nur auf einer leeren Datenbank (er befüllt und markiert sie) oder einer bereits als Demo markierten. Auf einer echten Datenbank verweigert er den Start: Sonst könnte jeder unter der Identität eines Spielers hinein.
- **Einschränkungen**: keine echte Discord-Anmeldung; der Serverbeitritt eines angenommenen Neulings (Discord-Link) funktioniert nicht.

In der Entwicklung: `INNKEEPER_DEMO=1 DATABASE_PATH=./data/demo.db npm run dev`.

---

## Entwicklung

Node 22.12 oder neuer.

**Ein Branch pro Änderung**: `feat/…` (Funktion), `fix/…` (Fehlerbehebung), `docs/…`, dann ein Pull Request nach `main`. `main` bekommt nur zusammengeführte PRs mit grünen Tests; dieser Stand wird ausgerollt.

```sh
npm install
echo "ORIGIN=http://localhost:5173" > .env
npm run dev
```

| Befehl | Aufgabe |
|---|---|
| `npm run check` | TypeScript- und Svelte-Prüfung |
| `npm test` | Vitest-Tests; jede Testdatei hat ihre eigene temporäre SQLite-Datenbank mit den echten Migrationen |
| `npm run build` | Produktions-Build |
| `npm run db:generate` | Migration nach einer Änderung an `src/lib/server/db/schema.ts` |

**Zwei Branches mit je einer Migration** bekommen dieselbe Nummer (`0020_a`, `0020_b`). Beim Zusammenführen des zweiten nicht beide behalten: Lösche seine Migration (`.sql`-Datei, Snapshot `meta/0020_snapshot.json`, Journaleintrag), übernimm Snapshot und Journal von `main` und starte `npm run db:generate` erneut. Ein Test (`migrations.test.ts`) lehnt doppelte Nummern ab, und die CI (`.github/workflows/migrations.yml`) prüft, dass `db:generate` nichts mehr erzeugt.

**Neue Seite oder Formularaktion**: Trage ihre Zugriffsebene in `PAGES` in `src/test/acces.test.ts` ein (Besucher, Spieler, Offizier, Admin…). Der Test ruft jede Seite und jede Aktion mit sechs Profilen auf und schlägt fehl, solange eine Seite nicht eingetragen ist oder ein Profil eine Schranke passiert, die es aufhalten sollte.

Typprüfung (`npm run check`) und Tests laufen auch bei jedem `docker build` und in der GitHub-CI (`.github/workflows/docker.yml`), die im Original das Multi-Architektur-Image (amd64, arm64) auf `ghcr.io/fmplaw/innkeeper` veröffentlicht: `latest` folgt `main`, jede Version hat ihr eigenes Tag (`0.9.1`…).

**Eine Version veröffentlichen**: `node scripts/version.mjs X.Y.Z` ändert die Nummer in `package.json`, `package-lock.json`, den Compose-Dateien (den Gilden angebotenes Image) und benennt den Abschnitt „Non publié“ in [CHANGELOG.md](CHANGELOG.md) um. Ein Test prüft, dass alles zusammenpasst. Die Nummer von InnkeeperSync (`companion/package.json`) bleibt unberührt: Ändere sie von Hand, wenn sich die App selbst geändert hat. Committen, dann das Tag setzen und **getrennt** vom Branch pushen (zusammen gepusht startet GitHub nur den Build des Branches):

```sh
node scripts/version.mjs 0.9.2
git commit -am "Version 0.9.2"
git tag -a v0.9.2 -m "Innkeeper 0.9.2"
git push origin main
git push origin v0.9.2
```

**Spieldaten aktualisieren**: `src/lib/game/forever.ts` (Kombinationen Volk × Klasse, Spezialisierungen, Berufe und ihre Fertigkeits-IDs, Instanzen mit Größe, Stufen und Eröffnungsdatum, Raid-Helper-Zuordnung).

---

## Bekannte Einschränkungen

- Oberfläche nur in einer Sprache: im Original Französisch, in diesem Fork Deutsch.
- Nur SQLite (Postgres später geplant).
- Spieldaten: Die französischen Instanznamen des Originals wurden zum Start im Spiel erfasst. Die deutschen Namen in diesem Fork (Instanzen, Raids, Völker, Berufe, Händlermaterialien, Demo-Rezepte) sind mit Wowhead (`wowhead.com/forever/de`) und den deutschen Blizzard-Artikeln abgeglichen (Stand 30.11.2026). Raids für 2027 sind noch nicht angekündigt.
- Der Tab Gildenberufe von Forever listet zwar die Berufe jedes Mitglieds, aber mit Stufe 1 für alle: Er fügt Berufe hinzu, senkt aber nie eine bekannte Stufe. Die echten Stufen kommen von Battle.net oder aus dem Export des Charakters selbst.

---

## Lizenz

Innkeeper ist freie Software unter der Lizenz [GNU AGPL v3](LICENSE). Du darfst sie nutzen, ändern und weitergeben. Wenn du eine geänderte Fassung für andere Spieler hostest, musst du ihnen Zugang zu ihrem Quellcode geben, einschließlich deiner Änderungen. Dafür sorgt der Link „Betrieben mit Innkeeper“ in der Fußzeile: Im Original zeigt man dazu `SOURCE_URL` (`src/lib/project.ts`) auf das eigene Repository; in diesem Fork genügt die Variable `PUBLIC_SOURCE_URL` in der `.env`.

Original-Projekt und Urheber: [fmplaw/innkeeper](https://github.com/fmplaw/innkeeper). Deutsche Übersetzung: [Pretoreaner/innkeeper](https://github.com/Pretoreaner/innkeeper).

World of Warcraft ist eine Marke von Blizzard Entertainment; die Bilder der Instanzen (`static/instances/`) sind © Blizzard Entertainment. Innkeeper ist ein Projekt von Spielern, ohne Verbindung zu Blizzard, Discord oder Raid-Helper.
