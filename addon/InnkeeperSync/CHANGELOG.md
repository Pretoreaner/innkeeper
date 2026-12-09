# Innkeeper Sync

Exports your guild roster, professions and recipes from World of Warcraft: Forever for [Innkeeper](https://github.com/fmplaw/innkeeper), a self-hosted guild portal. Nothing is sent anywhere by the addon: the game writes the export to `WTF/Account/<ACCOUNT>/SavedVariables/InnkeeperSync.lua`, and the InnkeeperSync desktop app (or an officer) uploads it to the guild site.

Exporte le registre de guilde, les métiers et les recettes pour Innkeeper, le portail de la guilde. L'addon n'envoie rien : le jeu écrit l'export dans `SavedVariables/InnkeeperSync.lua`, que l'application InnkeeperSync (ou un officier) envoie au site de la guilde.

## 1.6.1

- Behoben: Die Abklingzeit des Salzstreuers wurde nach einem Neustart des Computers manchmal mit etwa 50 Tagen zu viel exportiert.
- Fixed the salt shaker cooldown, sometimes exported about 50 days too long after a computer restart.
- Corrigé : la recharge du tamis à sel était parfois exportée avec environ 50 jours de trop après un redémarrage de l'ordinateur.

## 1.6.0

- Die Gildenbank (Gold, Gegenstände und Mengen der Fächer, die du sehen darfst) wird beim Öffnen exportiert, damit die Seite der Gilde ihren Inhalt anzeigt.
- Lange Abklingzeiten der Berufe (Transmutationen, Mondstoff, Salzstreuer) werden mit den Rezepten exportiert, damit die Seite zeigt, wer bereit ist. Öffne dazu jedes Berufsfenster einmal.
- The guild bank (gold, items and quantities of the tabs you can see) is exported when you open it, so the guild site can list its contents.
- La banque de guilde (or, objets et quantités des onglets que tu peux voir) est exportée quand tu l'ouvres, pour que le site de la guilde affiche son contenu.
- Long profession cooldowns (transmutes, mooncloth, salt shaker) are exported with your recipes, so the guild site can show who is ready to craft. Open each profession window once to send them.
- Les longues recharges des métiers (transmutations, étoffe lunaire, tamis à sel) sont exportées avec tes recettes, pour que le site de la guilde montre qui est prêt à fabriquer. Ouvre une fois chaque fenêtre de métier pour les envoyer.

## 1.5.0

- Exportiert zusätzlich aus dem Gildenfenster: öffentliche Notizen, Offiziersnotizen (nur wenn du sie im Spiel sehen darfst), die Zone der Mitglieder, die gerade online sind, sowie die Nachricht des Tages und die Gildeninformationen. Die Seite der Gilde zeigt Offiziersnotizen nur Offizieren.
- Also exports from the guild window: public notes, officer notes (only if you can see them in game), the zone of online members, the message of the day and the guild information.

## 1.4.1

- Chat messages follow the game's language: German (deDE), French (frFR), English otherwise.
- Les messages suivent la langue du jeu : allemand (deDE), français (frFR), anglais sinon.
- Die Meldungen im Chat folgen der Sprache des Spiels: Deutsch (deDE), Französisch (frFR), sonst Englisch.

## 1.4.0

- Recipes are exported with their reagents (item and quantity), so the guild site can estimate their cost at the auction house. Open each profession window once to send them.
- Les recettes sont exportées avec leurs composants (objet et quantité), pour que le site de la guilde estime leur coût à l'hôtel des ventes. Ouvre une fois chaque fenêtre de métier pour les envoyer.

## 1.3.0

- Recipes are exported with their section of the profession window ("Bandages", "Remedies"…), in the game's order, so the guild site can list them the same way. Open each profession window once to send them.
- Les recettes sont exportées avec leur sous-section de la fenêtre du métier (« Bandages », « Remèdes »…), dans l'ordre du jeu, pour que le site de la guilde les range de la même façon. Ouvre une fois chaque fenêtre de métier pour les envoyer.

## 1.2.2

- No more repeated "N recipes saved" message while crafting: it now appears only when the number of known recipes changes.
- Plus de message « N recettes enregistrées » répété pendant la fabrication : il n'apparaît que si le nombre de recettes connues change.

## 1.2.1

- Guild roster notes (public and officer) and zones are no longer exported: the site does not use them, and the file is uploaded to the Internet.
- Les notes du registre de guilde (publiques et d'officier) et la zone ne sont plus exportées : le site ne s'en sert pas, et le fichier part sur Internet.
- Each character login starts a fresh export: if the game reloads saved variables, recipes or the guild roster of another character on the same account are no longer sent with the current one.
- Chaque connexion d'un perso repart d'un export vierge : si le jeu relit les SavedVariables, les recettes ou le registre de guilde d'un autre perso du même compte ne sont plus envoyés avec celui du perso connecté.

## 1.2.0

- Forever-specific TOC (`InnkeeperSync_Camelot.toc`), English description with a French translation, published on CurseForge and Wago.
- Fichier TOC propre à Forever, description anglaise avec traduction française, publication sur CurseForge et Wago.

## 1.1.0

- Renamed from GuildSiteSync to InnkeeperSync (`/innkeeper` or `/ik`).
- Renommé de GuildSiteSync en InnkeeperSync (`/innkeeper` ou `/ik`).

## 1.0.0

- Guild roster (level, class, rank, last online), guild professions, own professions and known recipes.
- Registre de guilde (niveau, classe, rang, dernière connexion), métiers de la guilde, métiers et recettes du perso.
