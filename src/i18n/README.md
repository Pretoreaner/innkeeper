# Sprachen von Innkeeper

Die Seite und alle Nachrichten des Bots (Discord) erscheinen in **einer Sprache je Installation**.
Der Quellcode ist deutsch. Für jede andere Sprache gibt es hier einen Katalog `<sprache>.json`, der
den deutschen Texten ihre Übersetzung zuordnet. Beim Bauen ersetzt ein Vite-Plugin
(`scripts/i18n/vite-plugin.js`) die Texte; im Programm selbst gibt es keine Übersetzungsfunktion.

| Sprache     | Katalog   | Stand |
|-------------|-----------|-------|
| Deutsch     | (Quelltext) | vollständig |
| Französisch | `fr.json` | vollständig (Originaltexte des französischen Innkeeper) |

## Sprache einer Installation wählen

In der Datei `.env` neben `docker-compose.yml`:

```
INNKEEPER_LANG=fr
```

Danach neu bauen und starten:

```
docker compose build && docker compose up -d
```

Ohne Angabe ist die Sprache Deutsch. Die Sprache gilt ab dem Bauen für die ganze Seite. Bereits
gespeicherte Inhalte (Rezeptnamen, Rangnamen, Texte der Admins) wechseln dabei nicht die Sprache:
Die Sprache am besten bei der Einrichtung festlegen.

## Eine neue Sprache hinzufügen (Beispiel: Englisch `en`)

1. **Katalog anlegen:**
   ```
   node scripts/i18n/check.js en --template
   ```
   Das legt `src/i18n/en.json` an, mit allen Texten der Seite und leeren Übersetzungen.
2. **Übersetzen:** In `strings` zu jedem deutschen Text die Übersetzung eintragen. Leer gelassene
   Texte bleiben deutsch. Technische Texte (Adressen, Codes wie `pubDate`) einfach leer lassen.
3. **Prüfen:**
   ```
   node scripts/i18n/check.js en
   ```
   zeigt fehlende und unpassende Übersetzungen.
4. **Sprachangaben ergänzen:** In `src/lib/lang.ts` einen Eintrag in `LOCALES` anlegen
   (Datumsformat, Battle.net-Locale, Wowhead-Sprache, Arsenal-Pfad). Für `de`, `fr`, `en`, `es`
   und `it` sind sie schon da.
5. Mit `INNKEEPER_LANG=en` bauen (siehe oben).

## Regeln für Übersetzungen

- **Platzhalter übernehmen:** `${…}` in Texten aus TypeScript und `{…}` in Texten aus Svelte sind
  Programmcode. Sie müssen mit denselben Variablen in der Übersetzung stehen; Reihenfolge, Satzbau
  und Plural dürfen sich ändern. Beispiel:
  `"${n} Spieler angepasst."` → `"${n} players updated."`
- **HTML-Tags** (`<strong>`, `<code>` …) in Svelte-Texten müssen erhalten bleiben.
- **Anführungszeichen:** In einem Text, der im Code in `'…'` steht, kein `'` verwenden (stattdessen
  `’`), sonst wird die Übersetzung abgelehnt.
- **Gleicher Text, andere Bedeutung:** Unter `files` lässt sich für eine einzelne Datei eine
  abweichende Übersetzung angeben; sie hat Vorrang vor `strings`:
  ```json
  "files": { "src/routes/+page.svelte": { "Anmeldung": "sign-up" } }
  ```
- Passt eine Übersetzung nicht, bleibt beim Bauen der deutsche Text stehen und der Build meldet
  ihn als Warnung („Übersetzung … nicht ersetzt“).

## Nicht übersetzt

- Die Desktop-App **InnkeeperSync** (eigene Texte in `companion/`) bleibt deutsch.
- Schlüssel, die externe Dienste erwarten (z. B. die Raid-Helper-Klassen `Bench`, `Tentative`,
  `Late`, `Absence` oder englische Spezialisierungen), sind keine Texte und dürfen nicht übersetzt
  werden.
- Die automatischen Tests laufen immer mit dem deutschen Quelltext.
