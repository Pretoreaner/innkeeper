# Anleitung für Spieler

Diese Anleitung erklärt, wie du das Gildenportal deiner Gilde nutzt: anmelden, Charaktere eintragen, das Addon und die App einrichten und die Funktionen des Discord-Bots verwenden. Du brauchst dafür nur einen Discord-Account und World of Warcraft: Forever.

Die Adresse der Seite bekommst du von deiner Gilde (zum Beispiel im Discord). In dieser Anleitung steht dafür `gilde.example.de`.

**Inhalt**

1. [Anmelden](#1-anmelden)
2. [Charaktere eintragen](#2-charaktere-eintragen)
3. [Addon installieren](#3-addon-installieren)
4. [Automatisch synchronisieren mit der App](#4-automatisch-synchronisieren-mit-der-app)
5. [Was das Addon wann erfasst](#5-was-das-addon-wann-erfasst)
6. [Auktionspreise mit Auctionator](#6-auktionspreise-mit-auctionator)
7. [Die Seite im Überblick](#7-die-seite-im-überblick)
8. [Der Discord-Bot](#8-der-discord-bot)
9. [Häufige Fragen](#9-häufige-fragen)

---

## 1. Anmelden

1. Öffne die Seite deiner Gilde und klicke auf **Mit Discord anmelden**.
2. Discord fragt, ob die Seite deinen Namen, dein Bild und deine Rollen auf dem Gilden-Server sehen darf. Bestätige mit **Autorisieren**.

Die Seite bekommt dabei **kein Passwort** und kann **keine Nachrichten** in deinem Namen schreiben.

- Bist du **Mitglied** der Gilde (passende Rolle auf dem Discord-Server), siehst du sofort alle Bereiche.
- Bist du **noch nicht in der Gilde**, kannst du dich unter **Meine Bewerbung** bewerben. Die Offiziere bekommen deine Bewerbung und melden sich.

---

## 2. Charaktere eintragen

Unter **Meine Charaktere → Neuer Charakter**:

- **Name** und **Nachname** genau wie im Spiel.
- Volk, Klasse, Spezialisierung (auch eine zweite), Stufe, Berufe und deine Interessen (Dungeons, Raids, PvP …).
- Markiere deinen **Main**. Alle anderen gelten als Twinks.

Ist die Seite mit Battle.net verbunden, sucht sie deinen Charakter im Arsenal und bietet an, Volk, Klasse, Stufe und Berufe auszufüllen. Ein Charakter, der im Spiel noch nicht existiert, lässt sich trotzdem eintragen.

Neben jedem Charakter zeigt ein Abzeichen, woher die Daten stammen:

- ✅ **im Spiel**: aus dem Addon, also aktuell.
- ❌ **im Arsenal**: nur aus dem Arsenal von Blizzard, bis du einmal synchronisierst.

---

## 3. Addon installieren

Das Addon **„Innkeeper Sync (Deutsch)“** liest im Spiel deine Berufe, Rezepte und Daten der Gilde aus und speichert sie in einer Datei. Es sendet selbst nichts ins Internet.

**Variante 1: CurseForge-App (empfohlen, aktualisiert sich selbst)**

1. In der CurseForge-App **World of Warcraft** wählen und oben die Spielversion **Forever** einstellen.
2. Nach **„Innkeeper Sync (Deutsch)“** suchen und installieren.

**Variante 2: von Hand**

1. Auf der Seite deiner Gilde unter **Meine Charaktere → Automatische Synchronisierung** das Addon herunterladen (oder direkt `https://gilde.example.de/addon/InnkeeperSync.zip`).
2. Das Zip entpacken und den Ordner `InnkeeperSync` kopieren nach:
   ```
   C:\Program Files (x86)\World of Warcraft\_forever_\Interface\AddOns\
   ```
   Danach muss es `…\AddOns\InnkeeperSync\InnkeeperSync.toc` geben.

**Im Spiel:** In der Charakterauswahl unter **AddOns** prüfen, ob **„Innkeeper Sync (Deutsch)“** angehakt ist.

> Installiere nicht zusätzlich das Original-Addon „Innkeeper Sync“. Beide nutzen denselben Ordner.

---

## 4. Automatisch synchronisieren mit der App

World of Warcraft schreibt die Datei des Addons nur beim **Ausloggen** oder nach **`/reload`**. Die App **InnkeeperSync** wartet darauf und schickt die Datei dann sofort an die Seite. Sie läuft unauffällig neben der Uhr und startet mit Windows.

1. Auf der Seite **Meine Charaktere → Automatische Synchronisierung** öffnen.
2. **„Lade InnkeeperSync für Windows herunter“** anklicken und die Installation starten. Falls Windows warnt („Der Computer wurde durch Windows geschützt“): **Weitere Informationen → Trotzdem ausführen**.
3. Zurück auf der Seite **„InnkeeperSync verbinden“** klicken. Die App öffnet sich und fragt, ob sie sich mit deiner Gildenseite verbinden soll. Bestätige.

Fertig. Ab jetzt landet jede Änderung nach dem Ausloggen auf der Seite. Die App aktualisiert sich selbst.

**Ohne App:** Auf derselben Seite unter **„Ohne App: Datei hochladen“** die Datei von Hand hochladen:

```
C:\Program Files (x86)\World of Warcraft\_forever_\WTF\Account\<KONTONAME>\SavedVariables\InnkeeperSync.lua
```

`<KONTONAME>` ist ein Ordner mit deinem Kontonamen in Großbuchstaben oder mit einer Nummer wie `12345678#1`.

---

## 5. Was das Addon wann erfasst

| Was | Wann | Was du tun musst |
|---|---|---|
| Deine **Berufe** | beim Einloggen | nichts |
| Deine **Rezepte** mit Materialien | wenn du ein Berufsfenster öffnest | jedes Berufsfenster einmal öffnen, bei neuen Rezepten erneut |
| **Abklingzeiten** (Transmutationen, Mondstoff, Salzstreuer) | mit den Rezepten und nach jeder Herstellung | Berufsfenster öffnen; nach dem Salzstreuer das Lederverarbeitungsfenster neu öffnen |
| **Gildenverzeichnis** (Ränge, Stufen, zuletzt online, Notizen, Zone) | beim Einloggen und bei Änderungen | nichts |
| **Offiziersnotizen** | wie oben | nur wenn du sie im Spiel sehen darfst; die Seite zeigt sie nur Offizieren |
| **Nachricht des Tages** und Gildeninformationen | wie oben | nichts |
| **Gildenbank** | wenn du sie öffnest | Bank öffnen, 2 Sekunden warten; nur Offiziere aktualisieren sie auf der Seite |

Danach immer: **ausloggen oder `/reload`**, damit das Spiel die Datei schreibt.

Mit `/innkeeper` (oder `/ik`) zeigt das Addon im Chat, was es gerade gespeichert hat.

---

## 6. Auktionspreise mit Auctionator

Nutzt du das Addon **Auctionator**? Dann kann die Gilde von deinen Scans profitieren: Der Bot kennt damit auch Preise für Ausrüstung, Rezepte und alles andere, was Blizzard nicht liefert.

1. Im Spiel im Auktionshaus mit Auctionator einen **vollständigen Scan** machen.
2. Ausloggen oder `/reload`.
3. Die **App** sendet die Datei automatisch mit. Ohne App lädst du unter **Meine Charaktere → Automatische Synchronisierung → Auktionspreise aus Auctionator** diese Datei hoch:
   ```
   …\WTF\Account\<KONTONAME>\SavedVariables\Auctionator.lua
   ```

Die Datei enthält nur Auktionspreise. Öffne und speichere sie vorher nicht in einem Texteditor, sonst geht sie kaputt.

---

## 7. Die Seite im Überblick

| Menü | Was du dort findest |
|---|---|
| **Startseite** | Nachricht des Tages aus dem Spiel, nächster Termin, Vorstellung der Gilde |
| **Termine** | Raids, Dungeons, PvP und andere Termine: anmelden (mit Charakter und Rolle), Aufstellung ansehen. Raids sind Charakteren ab Stufe 60 vorbehalten, darunter kannst du dich als **Zuschauer** anmelden. |
| **Roster** | alle Mitglieder mit Klasse, Rolle, Stufe, Berufen; Notizen aus dem Gildenfenster; Filter nach Klasse und Rolle |
| **Handwerker** | wer welchen Beruf hat und welche Rezepte kennt; Suche „Wer kann das herstellen?“; **Abklingzeiten**: wer gerade transmutieren kann |
| **Aufträge** | bei einem Handwerker etwas bestellen: Rezept anklicken, Provision anbieten oder seinen Preis annehmen. Der Bot kündigt den Auftrag in Discord an. Nach der Lieferung bewertest du ihn. |
| **Gildenbank** | was in der Gildenbank liegt, mit Suche. Für Gegenstände frag einen Offizier. |
| **Meine Charaktere** | deine Charaktere, Synchronisierung, App und Uploads |
| **Gildenregeln**, **Addons** | Regeln der Gilde und empfohlene Addons, falls die Gilde sie eingetragen hat |

---

## 8. Der Discord-Bot

Im Discord der Gilde kannst du **`/`** eintippen und einen Befehl wählen:

| Befehl | Was er macht |
|---|---|
| `/suche begriff:Arkanit` | sucht in der Wowhead-Datenbank von WoW: Forever: Gegenstände, Zauber, Quests, NPCs. Schon beim Tippen erscheinen Vorschläge. |
| `/wowhead suche:…` | dasselbe, mit längerem Namen |
| `/preis gegenstand:Silberblatt` | Preis im Auktionshaus der Gilde: aktuell sowie tiefster, höchster und Durchschnittspreis der letzten 7 Tage |
| `/status` | ob die Server von WoW: Forever laufen |
| `/hilfe` | Überblick über alle Befehle |

**Preiskanal:** Hat die Gilde einen Preiskanal eingerichtet (z. B. #auktionshaus), schreibst du dort einfach den Namen eines Gegenstands und der Bot antwortet mit dem Preis.

**Rollen:** Deine Discord-Rolle folgt deinem Gildenrang. Wirst du im Spiel befördert, ändert sich die Rolle nach der nächsten Synchronisierung von selbst. Das kann ein paar Stunden dauern; ein Offizier kann den Rang auch sofort von Hand setzen.

---

## 9. Häufige Fragen

**Meine Rezepte erscheinen nicht auf der Seite.**
Öffne das Berufsfenster im Spiel, dann `/reload`. Mit der App sind sie Sekunden später da, sonst die Datei von Hand hochladen.

**Die App meldet, dass sie keine Datei findet.**
Das Spiel schreibt die Datei erst nach dem ersten Ausloggen oder `/reload` mit dem Addon. Prüfe in der App auch den Spielordner, z. B. `C:\Program Files (x86)\World of Warcraft`.

**Im Spiel steht das Addon als „veraltet“.**
Nach einem Patch von Blizzard: In der AddOn-Liste **„Veraltete AddOns laden“** anhaken, bis die neue Version erscheint.

**Mein Charakter zeigt den falschen Rang.**
Blizzard meldet Beförderungen oft erst Stunden später. Melde dich einmal im Spiel an und wieder ab (mit Addon und App), oder bitte einen Offizier um „Rang von Hand“.

**Wer sieht meine Daten?**
Nur angemeldete Mitglieder der Gilde. Notizen aus Charaktereinträgen und Offiziersnotizen sehen nur Offiziere. Details stehen auf der Seite unter **Datenschutz**.

**Ich habe einen Fehler gefunden.**
Sag einem Offizier Bescheid, oder melde ihn [hier auf GitHub](https://github.com/Pretoreaner/innkeeper/issues) bzw. beim Addon auf CurseForge.
