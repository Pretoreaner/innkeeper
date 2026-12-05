# Innkeeper (deutsche Fassung) installieren

Diese Anleitung führt eine Gilde Schritt für Schritt zu ihrem eigenen Gildenportal: vom leeren Server bis zum ersten Mitglied, das seine Charaktere synchronisiert. Sie richtet sich an Gildenleiter und Offiziere mit etwas Erfahrung auf der Kommandozeile – Programmierkenntnisse sind nicht nötig.

Die technischen Hintergründe stehen in der [README](../README.md), die Besonderheiten dieses Forks in [README.de.md](../README.de.md).

**Inhalt**

1. [Was du brauchst](#1-was-du-brauchst)
2. [Server vorbereiten](#2-server-vorbereiten)
3. [Innkeeper herunterladen und starten](#3-innkeeper-herunterladen-und-starten)
4. [HTTPS einrichten (Reverse Proxy)](#4-https-einrichten-reverse-proxy)
5. [Discord-Anwendung und Bot](#5-discord-anwendung-und-bot)
6. [Installationsassistent](#6-installationsassistent)
7. [Battle.net verbinden (empfohlen)](#7-battlenet-verbinden-empfohlen)
8. [Erste Einstellungen](#8-erste-einstellungen)
9. [Mitglieder einladen: Addon und App](#9-mitglieder-einladen-addon-und-app)
10. [Updates und Backups](#10-updates-und-backups)
11. [Fehlerbehebung](#11-fehlerbehebung)

---

## 1. Was du brauchst

| | Wofür | Hinweis |
|---|---|---|
| **Server** mit Linux | läuft rund um die Uhr | 1 CPU, 1–2 GB RAM, 10 GB Platz reichen. Ein kleiner VPS, ein Heimserver oder ein Webhosting mit Docker (z. B. KeyHelp, Plesk). |
| **Docker** mit Docker Compose | startet die Seite in einem Container | Anleitung in [Schritt 2](#2-server-vorbereiten). |
| **Domain** | Adresse der Seite, z. B. `gilde.example.de` | Eine Subdomain einer vorhandenen Domain genügt. |
| **HTTPS** | Discord verlangt eine verschlüsselte Adresse | Caddy, nginx, Traefik, das Webpanel oder Cloudflare. |
| **Discord-Server** der Gilde | Anmeldung der Spieler, Bot | Du brauchst dort Administratorrechte. |
| **Battle.net-Konto** (optional) | Gildenverzeichnis, Berufe, Auktionshaus | Kostenloser Entwickler-Zugang. |
| **Raid-Helper** (optional) | Termine und Anmeldungen | Bot [Raid-Helper](https://raid-helper.dev) auf dem Discord-Server. |

> **Tipp:** Lege dir für die Einrichtung eine Textdatei an, in der du die Adresse der Seite, die Discord-IDs und die Schlüssel notierst. Speichere sie sicher (z. B. im Passwortmanager).

---

## 2. Server vorbereiten

Auf einem frischen Debian- oder Ubuntu-Server installiert dieser Befehl Docker samt Compose:

```sh
curl -fsSL https://get.docker.com | sh
```

Prüfen:

```sh
docker --version
docker compose version
```

Beide Befehle müssen eine Versionsnummer ausgeben. Bei einem Webpanel (KeyHelp, Plesk …) ist Docker oft als Erweiterung verfügbar; die Befehle unten laufen dann per SSH als root.

Der **DNS-Eintrag** deiner Domain (A-Eintrag bzw. AAAA für IPv6) muss auf die IP-Adresse des Servers zeigen.

---

## 3. Innkeeper herunterladen und starten

```sh
# Ordner anlegen und den Quellcode holen
cd /opt
git clone https://github.com/Pretoreaner/innkeeper.git
cd innkeeper

# Öffentliche Adresse der Seite eintragen – genau so, wie man sie im Browser eintippt,
# mit https:// und ohne Schrägstrich am Ende
echo "ORIGIN=https://gilde.example.de" > .env

# Seite bauen (dauert beim ersten Mal 3–10 Minuten) und starten
docker compose build
docker compose up -d
```

Ob die Seite läuft:

```sh
docker compose ps                    # Status „running“ bzw. „healthy“
curl http://127.0.0.1:3000/healthz   # Antwort: ok
```

Die Seite hört jetzt nur auf `127.0.0.1:3000`, also nur auf dem Server selbst. Erst der Reverse Proxy im nächsten Schritt macht sie per HTTPS erreichbar – das ist Absicht, damit sie nie unverschlüsselt im Netz steht.

**Weitere Einstellungen in `.env`** (alle optional, Vorlage: [`.env.example`](../.env.example)):

| Variable | Bedeutung |
|---|---|
| `ADDRESS_HEADER=X-Forwarded-For` und `XFF_DEPTH=1` | Hinter einem Reverse Proxy setzen, damit die Seite die echte Adresse der Besucher sieht (Schutz der Admin-Anmeldung). Bei Cloudflare **und** eigenem Proxy: `XFF_DEPTH=2`. |
| `INNKEEPER_LANG=fr` | Seite auf Französisch statt Deutsch (danach neu bauen). |
| `BACKUP_KEEP=14` | Anzahl aufbewahrter Backups. |

> **Wenig Arbeitsspeicher?** Der Bau führt alle Tests aus. Bricht er mit „worker exited unexpectedly“ oder „Segmentation fault“ ab, baue ohne Tests: `docker compose build --build-arg RUN_TESTS=0`. Die Typprüfung läuft trotzdem.

---

## 4. HTTPS einrichten (Reverse Proxy)

Der Reverse Proxy nimmt die Anfragen auf Port 443 entgegen, kümmert sich um das Zertifikat und reicht sie an `127.0.0.1:3000` weiter. Wähle **eine** der Varianten.

### Variante A: Caddy (am einfachsten)

Caddy holt das Zertifikat von Let's Encrypt selbst.

```sh
apt install -y caddy
```

`/etc/caddy/Caddyfile`:

```
gilde.example.de {
	reverse_proxy 127.0.0.1:3000
	request_body {
		max_size 50MB
	}
}
```

```sh
systemctl reload caddy
```

### Variante B: nginx

```nginx
server {
	listen 443 ssl http2;
	server_name gilde.example.de;
	# ssl_certificate … / ssl_certificate_key … (z. B. von certbot)

	# Bilder und Auctionator-Dateien: großzügig erlauben
	client_max_body_size 50m;

	location / {
		proxy_pass http://127.0.0.1:3000;
		proxy_set_header Host $host;
		proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
		proxy_set_header X-Forwarded-Proto $scheme;
	}
}
```

Zertifikat mit certbot: `apt install -y certbot python3-certbot-nginx && certbot --nginx -d gilde.example.de`.

### Variante C: Webpanel (KeyHelp, Plesk …)

1. Domain bzw. Subdomain im Panel anlegen und ein Let's-Encrypt-Zertifikat aktivieren.
2. In den Einstellungen der Domain eine **Weiterleitung als Reverse Proxy** auf `http://127.0.0.1:3000` einrichten (bei KeyHelp: Domain bearbeiten → „Weiterleitung“ bzw. eigene Apache-/nginx-Direktiven). Für Apache:
   ```apache
   ProxyPreserveHost On
   ProxyPass / http://127.0.0.1:3000/
   ProxyPassReverse / http://127.0.0.1:3000/
   RequestHeader set X-Forwarded-Proto "https"
   LimitRequestBody 52428800
   ```

### Variante D: Traefik

Läuft Traefik schon auf demselben Docker-Host, nutze [`docker-compose.traefik.yml`](../docker-compose.traefik.yml) und die Traefik-Variablen aus `.env.example`.

### Mit Cloudflare davor

- SSL/TLS-Modus **„Vollständig (streng)“** – der Server braucht dazu selbst ein gültiges Zertifikat (z. B. Let's Encrypt oder ein Cloudflare-Origin-Zertifikat).
- Cloudflare begrenzt Uploads im kostenlosen Tarif auf 100 MB – das reicht.
- `XFF_DEPTH=2` in `.env`, falls zusätzlich ein eigener Proxy läuft.

**Test:** `https://gilde.example.de` im Browser öffnen. Es erscheint eine Seite, die auf die Installation verweist.

---

## 5. Discord-Anwendung und Bot

Öffne das [Discord-Entwicklerportal](https://discord.com/developers/applications) und klicke auf **New Application**.

### 5.1 Anwendung

- **Name:** z. B. „Portal von &lt;Gilde&gt;“ (die Spieler sehen ihn beim Anmelden).
- **App Icon:** das Gildenlogo.
- Reiter **OAuth2 → Redirects:** genau diese zwei Adressen eintragen und speichern:
  ```
  https://gilde.example.de/auth/callback/discord
  https://gilde.example.de/candidature/rejoindre
  ```
- **Client ID** und **Client Secret** (Reset Secret) notieren.

### 5.2 Bot

Reiter **Bot**:

1. **Reset Token** → Token notieren (wird nur einmal angezeigt).
2. **Username** des Bots setzen, z. B. „Gildenbote“ – anders als der Gildenname.
3. Unter **Privileged Gateway Intents** einschalten:
   - **Server Members Intent** – für die Standardrolle aller neuen Discord-Mitglieder.
   - **Message Content Intent** – für den Preiskanal (Gegenstandsname im Chat → Preis).

   Ohne diese beiden laufen die übrigen Funktionen trotzdem; die Seite meldet dann unter Admin → Discord, was fehlt.

### 5.3 Discord-Server-ID

In Discord: Einstellungen → Erweitert → **Entwicklermodus** einschalten. Dann Rechtsklick auf den Server → **Server-ID kopieren**.

Der Bot wird erst im Assistenten eingeladen – die Seite erzeugt den passenden Link mit allen nötigen Rechten und den Slash-Befehlen.

---

## 6. Installationsassistent

1. Den **Installationscode** aus den Logs holen:
   ```sh
   docker compose logs site | grep -i installationscode
   ```
2. `https://gilde.example.de/installation` öffnen und den Code eingeben.
3. Der Assistent fragt nacheinander:
   - **Lokales Admin-Konto** – Benutzername und Passwort. Es bleibt als Notfallzugang, falls Discord einmal nicht erreichbar ist.
   - **Discord** – Client ID, Client Secret, Server-ID und Bot-Token aus Schritt 5.
   - **Gildenprofil** – Name, Fraktion, Servertyp (PvE, PvP …), Logo, Banner, Farbe, Vorstellungstext, Spielzeiten, Rekrutierung.
4. Unter **Admin → Discord-Verbindung** auf **„Bot auf den Server einladen“** klicken und den Server bestätigen.
5. In Discord unter **Servereinstellungen → Rollen** die Rolle des Bots **nach oben** ziehen – über alle Rollen, die er vergeben soll (Gildenränge, Gast, Ankunftsrolle). Ein Bot kann nur Rollen unter seiner eigenen verwalten.
6. Private Kanäle, in die der Bot schreiben soll (Offiziere, Protokoll …): dort die Bot-Rolle ausdrücklich zulassen.

Alles aus dem Assistenten bleibt später unter **Admin** änderbar.

---

## 7. Battle.net verbinden (empfohlen)

Damit liest die Seite alle 3 Stunden das Gildenverzeichnis, die Berufe und die Arsenal-Daten, außerdem stündlich die Auktionshauspreise.

1. Auf [develop.battle.net/access/clients](https://develop.battle.net/access/clients) mit dem Battle.net-Konto anmelden und **Create Client** wählen.
   - Name: weltweit eindeutig, z. B. `innkeeper-gildenname`.
   - **„I do not have a service URL“** anhaken.
2. **Client ID** und **Client Secret** notieren.
3. Auf der Seite: **Admin → Spielimport → Battle.net** – Client ID, Secret, Region (EU) und den Gildennamen so, wie er in der Arsenal-Adresse steht (z. B. `bolvars-hand`). Die Seite testet die Verbindung sofort.
4. **Admin → Handwerksaufträge:** Auktionshaus wählen (Regeltyp und Fraktion) – für `/preis`, den Preiskanal und die Materialkosten.

---

## 8. Erste Einstellungen

Diese Punkte lohnen sich gleich nach der Installation – alle im Bereich **Admin**:

| Wo | Was |
|---|---|
| **Discord-Rollen** | Jeder Discord-Rolle eine Berechtigung geben: Offizier, Mitglied oder keine. Zugriffsmodus „nur festgelegte Rollen“, wenn auch Gäste auf dem Server sind. |
| **Discord-Rollen → Gildenränge** | Jedem Gildenrang eine Discord-Rolle zuordnen: Beförderungen im Spiel landen automatisch in Discord. Dazu Gastrolle (verknüpft, aber nicht in der Gilde), Ankunftsrolle für jeden neuen Discord-Beitritt, „Rang von Hand“ und „Rang dauerhaft“. |
| **Discord-Rollen → Protokoll** | Kanal, in dem der Bot jede seiner Änderungen festhält (Audit-Log). |
| **Newsfeeds** | RSS-Feeds (z. B. Wowhead-News zu WoW Forever) in Kanäle posten; Meldungen, wenn Server down oder wieder erreichbar sind; Kanal für die Nachricht des Tages aus dem Spiel. |
| **Handwerksaufträge** | Kanal für Aufträge, Preiskanal, Auctionator-Übersicht. |
| **Rekrutierung** | Fragen an Bewerber, Kanal für Meldungen an die Offiziere. |
| **Termine** | Raid-Helper-Kanäle und (optional) API-Schlüssel, Vorlagen, Terminbilder. |
| **Gilde** | Gildenregeln, empfohlene Addons, Klassensymbole. |

Die **Slash-Befehle** des Bots (`/suche`, `/wowhead`, `/preis`, `/status`, `/hilfe`) erscheinen automatisch, sobald der Bot online ist.

---

## 9. Mitglieder einladen: Addon und App

Schicke deinen Mitgliedern die Adresse der Seite und die [Anleitung für Spieler](ANLEITUNG-SPIELER.md) (auch in der Fußzeile jeder Seite verlinkt). Sie melden sich mit Discord an und legen unter **Meine Charaktere** ihre Charaktere an. Damit die Seite Rezepte, Berufe und die Daten aus dem Gildenfenster kennt, brauchen sie:

### Addon „Innkeeper Sync (Deutsch)“

- Über **CurseForge**: nach „Innkeeper Sync (Deutsch)“ suchen und installieren, **oder**
- direkt von deiner Seite: `https://gilde.example.de/addon/InnkeeperSync.zip` entpacken nach
  `C:\Program Files (x86)\World of Warcraft\_forever_\Interface\AddOns\`.

Im Spiel einmal jedes Berufsfenster öffnen, dann `/reload` oder ausloggen. Ein Offizier öffnet zusätzlich einmal die Gildenbank (2 Sekunden warten, dann `/reload`). Nicht zusammen mit dem Original „Innkeeper Sync“ installieren.

### App InnkeeperSync (Windows)

Die App lädt die Daten nach jedem Ausloggen automatisch hoch – auch die Preise des Addons Auctionator, falls installiert.

1. Auf der Seite: **Meine Charaktere → Automatische Synchronisierung** öffnen, dort „Lade InnkeeperSync für Windows herunter“ anklicken und installieren.
2. Auf derselben Seite **„InnkeeperSync verbinden“** klicken und in der App bestätigen.

Die App funktioniert mit jeder Innkeeper-Seite und aktualisiert sich selbst. Wer keine App möchte, lädt die Datei `…\WTF\Account\<KONTONAME>\SavedVariables\InnkeeperSync.lua` auf derselben Seite von Hand hoch.

---

## 10. Updates und Backups

### Update

```sh
cd /opt/innkeeper
git pull
docker compose build --pull
docker compose up -d
```

Die Datenbank wird beim Start automatisch angepasst. Was sich geändert hat, steht im [Changelog](../CHANGELOG.de.md).

### Backup

Sofortige Kopie der Datenbank (14 werden behalten):

```sh
docker compose exec site node scripts/backup.mjs
```

Täglich um 4 Uhr per cron (`crontab -e`):

```
0 4 * * * cd /opt/innkeeper && docker compose exec -T site node scripts/backup.mjs
```

Die Backups liegen im Container unter `/backups`. Um sie auf eine andere Platte zu legen, in `docker-compose.yml` unter `volumes:` des Dienstes `site` ergänzen: `- /pfad/zur/platte:/backups`.

---

## 11. Fehlerbehebung

| Problem | Lösung |
|---|---|
| Discord meldet beim Anmelden **„Invalid OAuth2 redirect_uri“** | Die Adressen unter OAuth2 → Redirects stimmen nicht genau mit `ORIGIN` überein (https, Schreibweise, kein Schrägstrich am Ende). |
| **Formulare** antworten mit „Cross-site POST form submissions are forbidden“ | `ORIGIN` in `.env` entspricht nicht der Adresse im Browser. Anpassen, dann `docker compose up -d`. |
| Bild- oder Datei-Upload bricht ab (**413**) | Upload-Grenze des Proxys erhöhen (`client_max_body_size`, `max_size`, `LimitRequestBody`). |
| **Slash-Befehle** fehlen oder Discord zeigt „nicht registriert“ | Bot unter Admin → Discord-Verbindung erneut einladen (der Link enthält `applications.commands`) und den Discord-Client neu starten. |
| Bot ist **offline** oder Admin → Discord meldet fehlende Intents | Im Entwicklerportal unter Bot die Privileged Gateway Intents einschalten (siehe 5.2). |
| Bot kann eine **Rolle nicht vergeben** | Bot-Rolle in Discord über die zu vergebende Rolle ziehen. |
| Browser warnt vor einer **„gefährlichen Website“** | Neue Domains mit Discord-Anmeldung sehen für Filter verdächtig aus. In der [Google Search Console](https://search.google.com/search-console) die Domain bestätigen und eine Überprüfung beantragen. |
| Seite aus dem **eigenen Heimnetz** nicht erreichbar, von außen schon | Router ohne „Hairpin-NAT“: lokalen DNS-Eintrag (Router, Pi-hole, AdGuard) auf die interne Adresse des Servers setzen. |
| Bau bricht ab (**Speicher**) | `docker compose build --build-arg RUN_TESTS=0` |
| App findet die Datei nicht | Im Spiel einmal ausloggen bzw. `/reload`: Erst dann schreibt WoW die Datei. In der App den Spielordner prüfen (`…\World of Warcraft`). |
| Addon wird im Spiel als **veraltet** angezeigt | Nach einem Patch: in der AddOn-Liste „Veraltete AddOns laden“ anhaken, bis die neue Version erscheint. |

Logs ansehen: `docker compose logs -f site` (Strg + C zum Beenden).

Fragen und Fehler: [Issues dieses Projekts](https://github.com/Pretoreaner/innkeeper/issues).
