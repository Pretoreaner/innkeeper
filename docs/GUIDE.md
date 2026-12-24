# Guide d'utilisation d'Innkeeper

Ce guide explique comment utiliser au quotidien le site de ta guilde, propulsé par Innkeeper.

- [Pour tous les membres](#pour-tous-les-membres)
  - [Se connecter](#se-connecter)
  - [Créer ses fiches de persos](#créer-ses-fiches-de-persos)
  - [Synchronisation automatique (application pour PC)](#synchronisation-automatique-application-pour-pc)
  - [Le roster et les pages joueurs](#le-roster-et-les-pages-joueurs)
  - [La banque de guilde](#la-banque-de-guilde)
  - [Les sorties](#les-sorties)
  - [Proposer une sortie](#proposer-une-sortie)
  - [Les sondages](#les-sondages)
- [Pour les candidats](#pour-les-candidats)
- [Pour les officiers](#pour-les-officiers)
- [Pour l'admin du site](#pour-ladmin-du-site)
- [En cas de problème](#en-cas-de-problème)

---

## Pour tous les membres

### Se connecter

1. Sur le site, clique sur **« Se connecter avec Discord »**.
2. Tu arrives sur **discord.com**, la page officielle de Discord. Vérifie le compte affiché : ce doit être **celui que tu utilises sur le serveur de la guilde**.
3. Clique sur **Autoriser**. Tu reviens sur le site, connecté.

Sur téléphone, les pages du site sont dans la barre d'onglets en bas de l'écran ; **Plus** donne le reste des pages, ton nom et le bouton de déconnexion.

Le site ne voit jamais ton mot de passe. Discord lui transmet seulement ton identifiant, ton pseudo, ton avatar et tes rôles sur le serveur de la guilde. Ce sont ces rôles qui déterminent ce que tu vois : membre ou officier.

> **Pas reconnu comme membre ?** Ton navigateur est probablement connecté à un autre compte Discord que celui de ton appli. Voir [En cas de problème](#en-cas-de-problème).

### Créer ses fiches de persos

Menu **Mes persos** → **Ajouter un perso**.

| Champ | Conseil |
|---|---|
| **Nom** | **Exactement comme en jeu**, accents compris : il sert à relier ta fiche aux données importées du jeu. Le site le met en forme tout seul (une majuscule, le reste en minuscules). |
| Nom de famille | **Obligatoire**, comme dans Forever. Même mise en forme que le nom. |
| Race, classe | La liste ne propose que les combinaisons possibles dans Forever. |
| Spé et rôle | Ta spécialisation principale ; la **spé secondaire** (double spé) à partir du niveau 40. |
| Niveau | 1 par défaut. À mettre à jour de temps en temps, ou automatiquement après un import du jeu. |
| Métiers | Deux métiers principaux au plus, plus les secondaires (cuisine, secourisme, pêche). Un métier coché démarre au niveau 1. |
| Recettes | Texte libre pour tes spécialités (« flacons », « cape de résistance au feu »…). |
| Intérêts | PvE et PvP : pas intéressé, détente ou compétitif. |
| Notes | Visibles seulement par toi et les officiers. |

**Vérification dans l'Armurerie** (si la guilde a connecté Battle.net) : dès que tu as tapé le prénom et le nom de famille, le site cherche ton perso dans l'Armurerie de Blizzard.

- **Trouvé** : race, classe, niveau et guilde s'affichent. **« Remplir avec ces infos »** recopie la race, la classe, le niveau et les métiers. Si ta saisie ne correspond pas au jeu (autre classe, autre race), un message te le signale.
- **Introuvable** : vérifie l'orthographe exacte. L'Armurerie ne connaît que les persos qui se sont déconnectés du jeu récemment. Si le perso n'existe pas encore, coche **« Ce perso n'existe pas encore en jeu »** : la fiche s'enregistre normalement, et la vérification se refait toute seule à chaque synchronisation.

Rien n'est bloqué : c'est une aide à la saisie, et un repère pour les officiers.

**Lien vers l'Armurerie** : un perso trouvé dans l'Armurerie a une petite icône ↗ à côté de son nom (Mes persos, fiches des joueurs, roster, Artisans, candidatures). Elle ouvre sa page Blizzard dans un nouvel onglet : équipement, talents, métiers, réputations. Si le perso disparaît de l'Armurerie (renommé, supprimé en jeu), l'icône disparaît à la synchronisation Battle.net suivante.

**Absent quelque temps ?** En bas de Mes persos, **« Mets-toi en pause »**, avec une date de retour et une note si tu veux (vacances, examens…). Les officiers sauront que tu n'as pas arrêté de jouer. La pause s'arrête toute seule après la date, ou avec **« Terminer la pause »**.

**Main et rerolls** : ton premier perso devient ton **main**. Les suivants sont des rerolls rattachés à ton main. Pour changer de main, clique sur **« Définir comme main »** sous le reroll concerné, dans Mes persos. Un main qui a encore des rerolls ne peut pas être supprimé.

**Le badge « en jeu »** : après chaque import du registre de guilde par un officier, tes persos affichent :

- **✔ en jeu** : le perso a été trouvé dans la guilde en jeu ;
- **⚠ pas trouvé en jeu** : aucun perso de ce nom dans la guilde. Vérifie l'orthographe du nom sur ta fiche ;
- **« pas encore vérifié »** : la fiche a été créée après le dernier import.

Survoler un badge (ou le toucher sur téléphone) affiche une infobulle qui l'explique.

Avec Battle.net, un perso qui n'est pas (encore) dans la guilde peut aussi afficher **✔ existe en jeu** (trouvé dans l'Armurerie), **nouveau perso, pas encore créé** (case cochée par le joueur) ou **⚠ autre classe en jeu** (la classe de la fiche n'est pas celle du jeu).

**Nom en double** : dans Forever, seul le nom complet (prénom et nom de famille) est unique ; plusieurs persos peuvent porter le même prénom. L'import du jeu relie les fiches par le nom complet : écris ton nom de famille **exactement comme en jeu**. Si deux fiches ont le même prénom et le même nom de famille, ou le même prénom et pas de nom de famille, l'import ne sait pas laquelle mettre à jour et n'en met à jour aucune. Un encadré l'explique sous le perso concerné ; corrige le nom de famille de ta fiche, ou préviens un officier si quelqu'un a créé une fiche à ton nom (les officiers voient un badge « nom en double » dans Admin → Joueurs).

### Synchronisation automatique (application pour PC)

Mes persos → **Synchronisation automatique** : la petite application **InnkeeperSync**, sur ton PC, envoie au site les données de l'addon chaque fois que le jeu les enregistre (à la déconnexion ou après un `/reload`). Plus de fichier à déposer à la main.

1. Installe l'addon **Innkeeper Sync** dans le jeu : le plus simple est de le chercher dans l'application CurseForge ou Wago (version de jeu : World of Warcraft: Forever), qui le tiendra à jour. Sinon, le lien de la page donne un zip à décompresser dans `Interface/AddOns`.
2. Télécharge et installe **InnkeeperSync pour Windows** (lien sur la page). Si Windows affiche un avertissement (application non signée) : « Informations complémentaires », puis « Exécuter quand même ».
3. Sur la page, clique sur **Connecter InnkeeperSync** : l'application s'ouvre et te montre le site de ta guilde ; vérifie-le et confirme. Elle trouve toute seule le dossier du jeu (sinon : « Choisir le dossier »).
4. En jeu, tape `/innkeeper` de temps en temps, et ouvre tes fenêtres de métier pour envoyer tes recettes.

Ensuite, InnkeeperSync se fait oublier : elle démarre avec Windows et reste près de l'horloge (fermer sa fenêtre ne l'arrête pas). Quand une nouvelle version sort, la fenêtre l'annonce avec un bouton **Mettre à jour** ; au démarrage de Windows, elle s'installe toute seule. « Rechercher une mise à jour », en bas de la fenêtre, vérifie à la demande. Un clic sur son icône montre l'état et les derniers envois.

Une clé de **membre** met à jour tes persos seulement ; une clé d'**officier** met à jour toute la guilde. Chaque connexion crée une clé, visible dans « Mes clés » et révocable d'un clic (PC changé, application désinstallée).

### Le roster et les pages joueurs

- **Roster** : la liste des persos de la guilde, avec des filtres par classe, rôle, faction, intérêts, niveau du perso (« Niveau 60 », « Niveau 50 et plus »…), métier et niveau de métier. Par défaut, **seuls les mains** sont affichés, pour une vue juste de l'effectif ; choisis « Mains et rerolls » pour tout voir. Un clic sur une carte de rôle (Tank, Soigneur…) ou sur une pastille de classe filtre la liste, un second clic retire le filtre ; chaque compteur montre ce que donnerait ce choix, sans tenir compte de son propre filtre. Un clic sur l'en-tête d'une colonne trie le tableau, un second clic inverse l'ordre ; le tri reste en place quand tu changes de filtre. Les onglets en haut montrent les **rosters** composés par les officiers (équipe de raid…). Chaque perso a son emblème de classe, avec son rôle dans le coin, et son prénom dans la couleur de sa classe. Couleurs des rôles, comme dans le jeu : tank bleu, soigneur vert, mêlée rouge, distance violet.
- **Charte** : la charte et le règlement de la guilde, dans le menu dès que les officiers l'ont publiée. Elle est lisible par tous, même sans connexion.
- **Addons** : le tableau des addons que conseille la guilde, du plus important (indispensables, recommandés en raid) au confort, avec pour chacun pourquoi la guilde le conseille et son lien de téléchargement. Filtres : recherche, statut, usage, et « Pour mon main », qui ne garde que ce qui concerne la classe et le rôle de ton main.
- **Page joueur** : un clic sur un nom affiche ses persos, ses métiers, ses recettes connues et ses rosters. Les recettes sont rangées par métier, puis par sous-section comme dans la fenêtre du métier en jeu (« Bandages », « Remèdes »…). Les sous-sections viennent de l'addon Innkeeper Sync 1.3.0 ou plus récent : les recettes exportées avec une version plus ancienne restent dans « Autres » jusqu'à ce que l'artisan rouvre ses fenêtres de métier.
- **Artisans** : les persos de la guilde regroupés par métier, du plus haut niveau au plus bas, avec leur nombre de recettes connues. Un clic sur le perso ou sur « N recettes → » ouvre sa page joueur directement sur ce métier, avec toutes ses recettes rangées comme en jeu. La recherche (« bandage », « potion »…) montre qui connaît une recette, sans tenir compte des accents. Les recettes viennent de l'addon Innkeeper Sync : chaque artisan exporte les siennes en ouvrant ses fenêtres de métier en jeu. Sur la page d'un autre joueur, cliquer sur une recette ouvre directement sa commande, adressée à cet artisan ; la petite icône à côté du nom ouvre sa page Wowhead (base de Forever, en français). Dans Mes persos, et pour un visiteur, le nom mène à Wowhead. Si la guilde a activé les bulles Wowhead, chaque recette a sa petite icône du jeu devant son nom, et la survoler affiche sa fiche du jeu (sur téléphone, appuie sur la petite icône ↗). Les recettes s'affichent en français même pour un membre qui joue en anglais : le site reprend les noms des exports faits en français et demande les autres à Wowhead (seul le numéro de la recette est envoyé), quelques secondes après l'import. À partir de 20 recettes, un champ permet de filtrer la liste.
- **Recharges** (en haut de la page Artisans) : les fabrications qu'un artisan ne peut refaire qu'au bout d'un ou plusieurs jours (arcanite, légionite, échanges d'essences, étoffe lunaire, tamis à sel), avec qui est **disponible** ou dans combien de temps. L'addon Innkeeper Sync 1.5 les relève quand l'artisan ouvre sa fenêtre de métier et à chaque fabrication ; le site les reçoit après un `/reload` ou une déconnexion, puis le décompte continue tout seul. La date du relevé est affichée : une fabrication faite depuis n'y est pas encore. Après avoir utilisé le Tamis à sel, rouvre la fenêtre de Travail du cuir.
- **Recettes dans Mes persos** : sous les métiers de chaque perso, « Recettes connues en jeu » liste par métier les recettes exportées par l'addon.

### Commandes de craft

Pour demander un craft à un artisan de la guilde :

1. Dans **Artisans**, cherche la recette (« bandage », « potion »…) et clique sur son nom ou sur **Commander**. Tu peux aussi ouvrir la page d'un artisan et cliquer sur une de ses recettes : la commande lui est alors adressée. Seules les recettes connues d'au moins un artisan, exportées avec l'addon, peuvent être commandées.
2. Indique la quantité, un commentaire si besoin (pour quand ?), et éventuellement l'artisan ; sinon, n'importe lequel peut la prendre. Puis :
   - **tu fournis les composants** : tu peux offrir une **commission** (en po, pa, pc), affichée sur la commande ;
   - **l'artisan doit les trouver** : tu peux indiquer un **budget maximum**. L'artisan propose son prix, composants compris. S'il tient dans ton budget, il prend la commande aussitôt ; sinon, elle passe à **Prix proposé** : tu es mentionné sur Discord et tu cliques **Accepter** ou **Refuser** (elle redevient alors ouverte aux autres artisans).
3. La commande apparaît dans **Commandes**, et le bot l'annonce dans le salon des commandes sur Discord si les officiers l'ont choisi.

Côté artisan, **Commandes** liste en tête les commandes des recettes que tu connais, et le menu affiche leur nombre. **Je m'en occupe** la met à ton nom (composants fournis) ; pour une commande sans composants, **Proposer un prix** ; **Je ne peux plus** (ou **Retirer mon prix**) la rend ; **Livrée** la termine (le demandeur peut aussi la marquer livrée). Le paiement se fait en jeu : envoie la commande par courrier en **contre-remboursement** du prix convenu ou de la commission, le demandeur paie en la récupérant. Le message Discord se met à jour à chaque étape. Coche **Me mentionner sur Discord** en haut de la page pour être mentionné quand quelqu'un commande une recette que tu connais.

**Composants et prix** : avec l'addon Innkeeper Sync 1.4, chaque recette exportée garde ses composants. Artisans, le formulaire de commande et chaque commande affichent alors ce qu'il faut réunir et son coût estimé à l'hôtel des ventes de la guilde (moyenne des 20 moins chers en vente, prix relus toutes les heures). Les composants vendus par les marchands (fioles, fils, teintures, épices, eau de source, sel, catalyseurs, charbon, bois simple…) comptent au prix du marchand, donné par Battle.net, ou à celui de l'HV s'il est moins cher. Un composant sans aucun prix connu est signalé. Ce n'est qu'un repère, l'artisan fixe son prix.

**Ton avis** : une fois la commande livrée, tu as 7 jours pour dire si tout s'est bien passé. **👍 Oui, merci !** s'affiche sur la commande et sur son message Discord, et compte pour l'artisan. **👎 Un souci** demande quelques mots d'explication (« jamais reçue », « il en manquait »…) ; seuls l'artisan et les officiers le voient. Tu peux changer d'avis pendant ces 7 jours.

**Artisans les plus actifs** : en bas de **Commandes**, les cinq artisans qui ont livré le plus de commandes sur les 30 derniers jours, avec leur total et leurs 👍. La page **Artisans** indique aussi, sous chaque artisan, ses commandes livrées. Les commandes qu'on se livre à soi-même ne comptent pas, et les 👎 ne sont comptés que pour les officiers et l'artisan concerné.

Chacun a 5 commandes en cours au plus. Le demandeur peut annuler la sienne, ou cliquer **Je l'ai faite moi-même** s'il l'a fabriquée lui-même avant qu'un artisan la prenne : elle est fermée comme livrée, sans avis, et ne compte pour personne ; une commande que personne ne prend est fermée au bout de 14 jours. Les commandes terminées restent affichées 7 jours.

### La banque de guilde

Menu **Banque** (visible dès le premier relevé) : les objets de la banque de guilde rangés par famille, leurs quantités, l'or en caisse et le prix du prochain onglet, avec une recherche. Le contenu date du dernier relevé, indiqué en haut de la page : il peut avoir changé depuis. Pour obtenir un objet, demande à un officier.

Les boutons **Liste** et **Icônes** changent l'affichage : le nom à côté de l'icône, ou les icônes seules avec leur quantité, comme en jeu. Les icônes demandent la connexion à Battle.net (Admin → Import du jeu) ; sans elle, la page reste une liste de noms.

**Officiers, pour mettre la page à jour** : avec l'addon Innkeeper Sync 1.5, ouvre la banque de guilde en jeu, attends deux secondes, ferme-la (un message confirme), puis tape `/reload`. L'application InnkeeperSync envoie le contenu ; sinon, dépose le fichier dans Admin → Import du jeu. Les membres voient tous les onglets que tu vois en jeu, y compris ceux qui leur sont fermés.

### Les sorties

Menu **Sorties** : deux listes, **sorties officielles** et **sorties des membres**, avec la date, l'organisateur et le nombre d'inscrits. Le médaillon devant chaque sortie en donne le type, comme sur la carte du jeu : « ! » jaune pour les quêtes, vortex bleu pour un donjon, vortex vert pour un raid, épées croisées pour le PvP, pelle pour le farm, « … » pour le reste ou pour une sortie créée directement sur Discord (« Événement Discord »).

Sur la page d'une sortie :

- **Mon inscription** : choisis ton perso, ta spé (principale ou secondaire) et ton statut :

  | Statut | Signification |
  |---|---|
  | Présent | Tu viens, dans le rôle de ta spé. |
  | Remplaçant | Disponible si besoin : tu es mis sur le banc avec ta spé, les organisateurs savent quel rôle tu peux tenir. |
  | Peut-être | Pas encore sûr. |
  | En retard | Tu arriveras après le début. |
  | Absent | Tu ne viens pas. |

  Ton inscription apparaît aussi sur le message Raid-Helper dans Discord, sous le nom de ton perso. Tu peux la **modifier** ou te **désinscrire** à tout moment.
- **Raids : niveau 60 pour prendre une place.** Avec un perso plus bas, tu peux t'inscrire en **spectateur** pour suivre la soirée en stream, répondre « Peut-être » si tu comptes monter d'ici là, ou « Absent ». Les spectateurs sont affichés à part des remplaçants. Le contrôle ne s'applique qu'aux raids créés depuis le site ; une inscription faite avec les boutons de Discord n'est pas bloquée, mais signalée (« trop bas pour ce raid »).
- **Groupe complet** : si toutes les places sont prises, une nouvelle inscription « Présent » passe automatiquement sur le banc.
- **Composition** : les inscrits par rôle, les remplaçants de chaque rôle, et ce qui manque (« Il manque : 1 tank »). « Peut aussi » ne cite que les rerolls qui ont le niveau de l'instance. Pour un raid, la répartition par classe et la comparaison avec un roster.
- **Peut-être, en retard, absents** : chacun avec sa classe, sa spé et le rôle qu'il tiendrait, d'après la spé gardée par Raid-Helper ou, à défaut (« Peut-être » cliqué directement sur Discord), d'après le main de sa fiche (« d'après sa fiche »). Pour un petit groupe, « En attente » rappelle sous « Il manque » qui pourrait encore venir, et dans quel rôle.
- **Actualiser** : une inscription faite sur Discord apparaît sur le site en une minute au plus ; ce bouton la fait apparaître tout de suite.

Tu peux aussi t'inscrire directement sur Discord avec les boutons de Raid-Helper : c'est la même liste.

### Proposer une sortie

Bouton **Proposer une sortie** (page Sorties).

1. **Type de sortie** : donjon, quêtes, farm/métiers, PvP ou autre. Les raids sont organisés par les officiers et les animateurs des sorties officielles.
2. Pour un donjon : choisis-le dans la liste. Le titre, le nombre de places (5) et la tranche de niveau se remplissent tout seuls ; les nouveautés de Forever sont signalées.
3. **Description** : rendez-vous, prérequis, consommables…
4. **Date, heure de début et heure de fin**, puis **Proposer la sortie**. L'heure de fin suit la durée habituelle du type de sortie (3 h pour un raid, 2 h sinon) tant que tu ne la changes pas. La durée s'affiche en dessous (« Durée : 3 h, finit le lendemain »). Une sortie dure 12 heures au plus.

La case **« Prévenir tout le monde »**, cochée par défaut, fait répondre le bot sous la sortie avec un @everyone, le titre, la date, les horaires et le lien du site. Décoche-la pour une petite sortie entre amis.

La sortie est publiée dans le salon des sorties des membres, avec toi comme organisateur. Depuis sa page, tu peux la **modifier** (titre, description, date, heures de début et de fin) ou la **supprimer**. Tu peux avoir **trois sorties à venir** au plus en même temps.

### Les sondages

Les officiers demandent parfois l'avis de la guilde, par exemple sur le nombre de raids par semaine ou les horaires. Tant qu'un sondage est ouvert, un bandeau l'annonce sur l'**accueil** : clique sur **Répondre**. Le lien est aussi dans l'annonce du bot sur Discord.

- Coche tes réponses (une seule par question, ou plusieurs quand c'est indiqué), ajoute un commentaire si tu veux, puis **Envoyer ma réponse**.
- Tant que le sondage est ouvert, tu peux revenir **changer ta réponse** ou la **retirer**.
- Selon le choix de l'officier, les résultats s'affichent une fois ta réponse envoyée (et pour tout le monde à la clôture), ou restent réservés aux officiers.

Les officiers voient ta réponse avec ton nom. Il faut un compte sur le site pour répondre.

---

## Pour les candidats

Si tu n'es pas encore membre de la guilde, tu peux postuler depuis le site, même sans être sur le serveur Discord.

1. Connecte-toi avec Discord : le site te propose de **postuler**.
2. Remplis la fiche de ton perso et réponds aux questions de la guilde. Si la guilde a publié une **charte**, elle s'affiche en bas du formulaire : lis-la et coche « J'ai lu la charte et je m'engage à la respecter », sans quoi la candidature ne part pas.
3. Suis ta candidature dans **Ma candidature**. Si tu es déjà sur le serveur Discord, le bot te prévient aussi en message privé de la décision.
4. **Acceptée** : clique sur **« Rejoindre le serveur Discord »** et autorise Discord. Le bot te fait entrer directement, avec ton rôle de nouveau membre, sans questionnaire.
5. **Refusée** : tu pourras repostuler après le délai fixé par la guilde.

---

## Pour les officiers

Les officiers ont accès au menu **Admin**. Le compteur du menu signale les candidatures en attente et les nouveaux membres à revoir.

### Candidatures

Admin → **Candidatures** :

- donne ton avis **+1 ou −1** (un −1 doit être justifié) ; chaque officier a un avis, modifiable ;
- **n'importe quel officier peut accepter ou refuser**, avec un message facultatif au candidat. Accepter malgré des avis défavorables demande une confirmation ;
- à l'acceptation, le perso de la candidature devient le main de la recrue, et le bot lui donne le rôle d'arrivée ;
- chaque candidature porte un badge qui situe la spé présentée dans les besoins actuels du recrutement : **Spé recherchée en priorité**, **Spé ouverte** ou **Spé fermée au recrutement** (et la spé secondaire si le candidat en a une). L'annonce du bot dans le salon des officiers l'indique aussi ;
- avec Battle.net, la candidature indique ce que l'Armurerie sait du perso présenté : **✔** race, classe, niveau et guilde actuelle (en orange si la classe diffère), ou **introuvable** (normal si le candidat a indiqué un perso pas encore créé).

### Progression des nouveaux membres

Admin → **Progression** : les porteurs du rôle d'arrivée dans un tableau, du plus ancien au plus récent : main, niveau, activité en jeu (voir **Joueurs** ci-dessous), ancienneté et dernière revue. **« ≈ »** devant l'ancienneté : la vraie date d'arrivée n'est pas connue, c'est la première connexion au site.

- **« À revoir »** : au-delà du délai de revue (réglable dans Admin → Recrutement).
- **« Anciens et actifs »** : ceux qui dépassent ce délai et jouent vraiment, donc les candidats naturels à une promotion.
- **« Suivi »** ouvre une ligne : **« Revu, on garde le rôle »** (avec une note) repousse le rappel de 30 jours, **« Corriger l'arrivée »** change la date.

La promotion se fait sur Discord. **Aucune promotion n'est automatique.**

### Joueurs

Admin → **Joueurs** :

- tous les joueurs connectés au moins une fois, dans un tableau à trier et à filtrer (recherche, ancienneté) : main, niveau, dernière connexion en jeu, ancienneté, rang Discord, rerolls. **« Détail »** déplie la ligne sur leurs fiches et leur pause ;
- **« Mettre en pause »** (dans « Détail », et dans « Suivi » côté Progression) : pour un joueur absent un moment, avec une date de retour et une note facultatives, que le joueur voit aussi. Il n'est plus compté parmi les inactifs, et son rappel de revue attend son retour. Le joueur peut aussi se mettre en pause lui-même depuis Mes persos ;
- **activité en jeu** : cinq compteurs cliquables, **Actifs** (vus il y a 7 jours ou moins), **Peu actifs** (jusqu'à 21 jours), **Inactifs**, **En pause** et **Inconnus** (aucune date connue). Un joueur est classé d'après son perso vu le plus récemment, main ou reroll. Les dates viennent de Battle.net ou de l'addon. **« Seuils d'activité »**, en bas de page, change ces durées ;
- **« Archiver ce compte »** (dans « Détail ») : pour un compte jamais vu dans la guilde, ou que personne ne connaît. Il n'a plus accès au site et disparaît de toutes les pages, comme un ancien membre, mais sans le rôle des anciens membres ni annonce de départ. Case cochée par défaut : le bot lui retire ses rôles de membre (Sang-Neuf compris) et le rôle d'arrivée sur Discord. On le retrouve dans Anciens membres → **Comptes archivés**, avec **« Désarchiver »**. S'il a un perso qui apparaît un jour dans la guilde en jeu, il est désarchivé tout seul et les officiers sont prévenus. Les officiers ne s'archivent pas ;
- **« Sur Discord, sans compte sur le site »** : les membres du serveur qui ont accès au site mais ne s'y sont jamais connectés. Le bouton **« Copier les mentions »** prépare un message de relance à coller sur Discord.

### Anciens membres

Admin → **Anciens membres** (un compteur s'affiche dans le menu tant qu'un départ n'a pas été vu) :

- un ancien membre n'a plus accès au site, et ses persos n'apparaissent plus dans le roster, la page Artisans, les rosters ni les statistiques. Ses fiches sont gardées : **« Réintégrer »** le fait revenir ;
- **départ repéré tout seul** (avec Battle.net) : quand aucun de ses persos n'est plus dans le registre de la guilde en jeu, il passe d'abord dans « Plus dans la guilde en jeu ». Au moins 5 heures plus tard, si l'Armurerie montre un de ses persos dans une autre guilde ou sans guilde, le départ est confirmé. Un officier, ou un perso introuvable (renommé, par exemple), reste à confirmer à la main avec **« Confirmer le départ »** ;
- **« Noter un départ »** : pour un membre parti sans que le jeu le montre encore ;
- **comptes archivés** : les comptes mis de côté depuis Joueurs (voir plus haut), avec qui les a archivés, ce qu'a fait le bot sur Discord, un commentaire et **« Désarchiver »** (les rôles Discord se rendent sur Discord) ;
- **commentaire des officiers** : la raison du départ (« rejoint des amis », « pause »…). L'enregistrer, ou cliquer sur **« Vu »**, retire le départ du compteur ;
- chaque départ est annoncé dans le salon des officiers (celui des candidatures) et noté dans le journal ;
- **rôles Discord** : dans Admin → Recrutement, « Le bot retire ses rôles de membre » retire au partant les rôles qui donnent la permission Membre, ainsi que le rôle d'arrivée. Le bot peut aussi lui donner un autre rôle, par exemple celui des invités. Le rôle du bot doit être placé au-dessus de ces rôles sur Discord ; sinon, la page indique les rôles qu'il n'a pas pu retirer. Les rôles d'officier ne sont jamais retirés. Si le joueur revient dans la guilde en jeu, le site le réintègre, et ses rôles se rendent sur Discord.

### Statistiques

Admin → **Statistiques** : une vue d'ensemble pour repérer les manques. Seuls les joueurs qui ont encore accès au site sont comptés.

- **Rôles des mains** : répartition, mains capables de passer à un rôle avec leur spé secondaire, rerolls. Les rôles et les classes dont au moins une spé est ouverte au recrutement sont marqués « recherché ».
- **Classes** : mains par rôle pour chaque classe jouable par la guilde (un tiret quand la classe ne peut pas tenir ce rôle), rerolls en clair, classes sans aucun main signalées.
- **Métiers** : nombre de persos (rerolls compris), meilleur niveau et les trois artisans les plus avancés ; un métier que personne n'a est signalé.
- **Niveaux** des mains par tranches, plus fines près du maximum (1-19, 20-39, 40-49, 50-54, 55-59, 60). « Niveau par niveau » déplie les mains de 50 à 59 avec leurs noms : qui sera bientôt prêt pour les raids.
- **Intérêts** PvE/PvP des mains.
- **Activité en jeu** : joueurs actifs, peu actifs, inactifs, en pause ou inconnus, avec les mêmes seuils que dans **Joueurs**, et, après un import du jeu, mains trouvés dans le registre de guilde. La liste des inactifs se déplie.
- **Fiches à compléter** : joueurs sans perso, ou à qui il manque un nom de famille, la spé, les métiers ou les intérêts du main. **« Copier les mentions »** prépare la relance sur Discord.

### Rosters

Admin → **Rosters** : crée des équipes nommées (« Roster raid principal »…), visibles par les membres ou réservées aux officiers. Les persos s'ajoutent depuis la page **Roster** : un par un dans l'onglet de l'équipe, ou **plusieurs d'un coup**. Pour un roster des niveaux 60, par exemple : clique sur « Ajouter plusieurs persos depuis toute la guilde » dans l'onglet du roster, la liste s'ouvre sur les persos de niveau 60, mains et rerolls ; ajuste les filtres si besoin (une classe, un rôle…), puis « Ajouter ces N persos au roster ». Les persos déjà présents ne sont pas ajoutés deux fois. Dans l'onglet d'un roster, filtre la liste puis « Retirer ces N persos du roster » pour faire le ménage (les rerolls, par exemple). Chaque ajout ou retrait groupé fait une seule ligne dans le journal. Sur une sortie de raid, compare les inscrits avec un roster : inscrits, absents, persos hors roster.

### Sorties officielles

Bouton **Nouvelle sortie** (page Sorties), en choisissant **« Sortie officielle »** :

- type de sortie et instance (les raids indiquent leur date d'ouverture), titre, description, date, heures de début et de fin, salon et organisateur (pas forcément un participant) ;
- un **modèle** préremplit tout (Admin → Sorties → Modèles : « Raid du mercredi 21h », avec un roster à comparer) ;
- si l'option est activée, un **événement Discord** est créé en plus, avec rappels.

Les officiers peuvent modifier ou supprimer **toutes** les sorties, et proposer aussi des sorties membres.

**Animateurs des sorties officielles** : dans Admin → Sorties, un officier peut nommer « animateur » un membre de confiance qui n'est pas officier, par exemple un joueur niveau 60 qui mène les raids. Un animateur :

- crée des sorties officielles, raids compris, avec les modèles ;
- modifie, remanie ou supprime toutes les sorties officielles, et peut en changer l'organisateur ;
- peut être choisi comme organisateur d'une sortie officielle.

Il n'a pas accès à l'administration du site, et ne gère pas les sorties proposées par les autres membres. Un officier lui retire ce rôle d'un clic (« Retirer »). Les nominations et les retraits sont notés dans le journal.

**Fermer les inscriptions** : à la création ou dans « Modifier la sortie », « Fermeture des inscriptions » choisit quand les inscriptions ferment. Par défaut, c'est au début de la sortie, sinon 1, 2, 6, 12, 24 ou 48 h avant. Sur la page de la sortie, « Fermer les inscriptions » les ferme tout de suite, et « Rouvrir les inscriptions » les rouvre jusqu'au début. Une fois fermées, plus personne ne s'inscrit ni ne change son inscription, ni sur le site ni sur Discord. Les organisateurs peuvent toujours remanier la composition. La page indique à tous « Inscriptions ouvertes jusqu'au… » ou « Inscriptions fermées ».

**Remanier la composition** : sur la page d'une sortie à venir, « Remanier la composition » permet de déplacer un inscrit. Glisse-le vers un autre rôle (tank, soigneur, mêlée, distance) ou vers un statut (remplaçant, peut-être, en retard, absent). Sur téléphone, utilise le menu « Déplacer… » de sa ligne. Exemple : un druide sans le niveau passe sur le banc, et un paladin remplaçant prend sa place en soigneur.

- Vers un rôle, le site garde la spé inscrite si elle tient ce rôle. Sinon il prend une spé de la fiche du joueur : celle du perso inscrit, puis celle d'un de ses autres persos au niveau demandé (comme les « peut aussi » de la page). Sans spé de ce rôle sur sa fiche, le site refuse et le dit.
- Vers le banc, l'inscrit garde sa spé : on sait toujours quel rôle il peut tenir.
- À chaque déplacement, une fenêtre propose un **motif** facultatif (« pas encore niveau 60 »…). Le joueur reçoit un message privé du bot avec le motif, et le voit sur la page de la sortie. Seuls le joueur et les organisateurs voient le motif. « Modifier le motif » (ou « Ajouter un motif ») le change après coup, et le joueur reçoit un nouveau message. Si le joueur change lui-même son inscription ensuite, le motif disparaît de la page.
- Le changement part tout de suite sur Raid-Helper, donc sur le message Discord, et il est noté dans le journal. L'organisateur d'une sortie membre peut aussi remanier la sienne.

Admin → **Sorties** contient aussi :

- les **salons** des sorties officielles et des sorties membres ;
- les **images des sorties** : affichées sur Discord et sur le site. Chaque donjon et chaque raid a déjà son image officielle de Blizzard. Tu peux la remplacer par la tienne, ou donner une image à un type de sortie (quêtes, farm, JcJ…) : vrai fichier PNG, JPEG ou WebP, dont l’extension correspond au contenu ; 2 Mo au plus, format 16:9 conseillé. N'utilise que des images que la guilde a le droit de diffuser. Le bouton **Revenir à l’image officielle** retire ton image d'une instance.

### Sondages

Admin → **Sondages** → **Nouveau sondage** (officiers seulement). Les membres n'ont pas de lien dans le menu : un sondage ouvert est mis en avant sur leur accueil.

1. **Titre** et présentation facultative.
2. **Questions** : pour chacune, le texte, « une seule réponse » ou « plusieurs réponses possibles », et de 2 à 12 réponses proposées (20 questions au plus). Les flèches changent l'ordre.
3. **Champ libre** « Autre chose à dire ? » (coché par défaut).
4. **Résultats** : visibles par chaque membre après sa réponse et par tous à la clôture, ou seulement par les officiers.
5. **Clôture** facultative, à l'heure de la guilde. Sans date, le sondage reste ouvert jusqu'à ce qu'un officier le clôture.
6. **Annonce sur Discord** (si le bot est configuré) : choisis un salon, et coche « Prévenir tout le monde » pour un @everyone. Le bot doit pouvoir écrire dans ce salon, et avoir « Mentionner @everyone » pour que la mention notifie.

**Publier le sondage** le met tout de suite en ligne. **Enregistrer en brouillon** le crée sans le montrer aux membres : sa page sert d'**aperçu** (le formulaire de réponse tel que les membres le verront), visible des seuls officiers, qui peuvent se partager le lien pour relire. Corrige-le avec « Modifier le sondage » (les questions restent modifiables tant qu'il est en brouillon), puis clique sur **Publier le sondage** en haut de la page, en choisissant éventuellement le salon de l'annonce Discord. Les brouillons sont rangés à part dans Admin → Sondages ; un membre qui ouvrirait le lien tombe sur une page introuvable.

Sur la page du sondage, les officiers voient les résultats, **qui a répondu quoi** (les commentaires sont listés sous le tableau) et **qui n'a pas encore répondu**, parmi les membres qui ont un compte sur le site. Le bouton **Copier les mentions pour Discord** permet de les relancer. **Croiser les réponses** ne garde que les membres qui ont donné une réponse précise (choisis la question et la réponse, ou clique directement sur une réponse dans les résultats) ; les filtres s'additionnent, et les résultats comme le tableau suivent : par exemple « Rôle principal : Heal » puis « Soirs réguliers : Vendredi » pour compter les soigneurs disponibles le vendredi. **Exporter en CSV** télécharge toutes les réponses nominatives (une ligne par membre, une colonne par question) pour un tableur ; le fichier s'ouvre directement dans Excel. **Publier**, **Clore maintenant**, **Rouvrir**, **Modifier** et **Supprimer** sont notés dans le journal. Les questions ne changent plus dès la première réponse ; le titre, la présentation, la visibilité des résultats et la clôture restent modifiables.

### Commandes de craft (salon Discord)

Admin → **Commandes de craft** : choisis le salon où le bot annonce les commandes. Conseillé : un salon où seul le bot écrit, les membres discutant d'une commande dans un fil sous son annonce. Le bot doit pouvoir y voir le salon, envoyer des messages, intégrer des liens et lire l'historique. Sans salon, les commandes restent sur le site. Un officier peut annuler n'importe quelle commande (noté dans le journal).

Même page, **Hôtel des ventes** (avec Battle.net connecté) : choisis l'HV de la guilde. Forever en a plusieurs par faction et par type de règles (JcE, JcJ…) : prends celui du type de règles de votre serveur. Pour reconnaître le bon, compare le prix d'un objet rare en jeu avec ce qu'affiche le site. Les prix sont relus toutes les heures, et sur demande (« Relire les prix maintenant »).

### Import du jeu

**Le plus simple : Battle.net.** Admin → **Import du jeu** → **Battle.net**. Une fois connecté, le site lit l'Armurerie de Forever toutes les 3 heures : registre de la guilde avec les noms complets, niveaux, métiers et dernière connexion de chaque perso. Personne n'a rien à installer pour ça.

1. Sur [develop.battle.net](https://develop.battle.net/access/clients), connecte-toi avec ton compte Battle.net et clique sur **Create Client**. Le nom doit être unique au monde (par exemple « Innkeeper - Le Pacte des Anciens » ; avec un nom déjà pris, le site de Blizzard affiche seulement « 500 INTERNAL_SERVER_ERROR »). Coche « I do not have a service URL » ; usage : « Guild website ».
2. Copie le **Client ID** et le **Client Secret** dans la page, vérifie le nom de la guilde (celui de l'adresse de l'Armurerie, par exemple `le-pacte-des-anciens`) et clique sur **Enregistrer et synchroniser**. Le résultat s'affiche aussitôt.

Bon à savoir :
- l'Armurerie se met à jour quand un perso **se déconnecte** du jeu. Un perso qui ne s'est pas reconnecté depuis l'ouverture de l'Armurerie n'y figure pas encore : sa fiche garde ses données ;
- les métiers donnés par Battle.net sont complets : un métier abandonné quitte la fiche ;
- les persos inscrits sur le site mais **pas (encore) dans la guilde en jeu** (une recrue qui n'a pas encore reçu son invitation, un reroll hors guilde) sont aussi mis à jour : niveau, métiers et dernière connexion d'après leur fiche dans l'Armurerie. Seulement s'ils y ont été trouvés avec la même classe que sur le site, et sans le badge « en jeu », réservé aux membres du registre ;
- un export de l'addon fait en jeu depuis la dernière déconnexion d'un perso reste prioritaire : Battle.net ne fait pas revenir son niveau en arrière ;
- Battle.net ne donne pas le nom des rangs : le site le retient du dernier registre envoyé par l'addon (« Rang 1 », « Rang 2 »… en attendant) ;
- les **recettes** viennent de l'addon (voir ci-dessous).

**Avec l'addon**, à la main (la synchronisation automatique par l'application est décrite plus bas) :

1. Télécharge l'**addon InnkeeperSync** et décompresse-le dans `Interface/AddOns` du jeu.
2. En jeu, avec un perso de la guilde : tape **`/innkeeper`** (ou `/ik`). Pour exporter tes recettes, ouvre la fenêtre de chacun de tes métiers. Puis tape **`/reload`**.
3. Dépose le fichier `WTF/Account/<TON COMPTE>/SavedVariables/InnkeeperSync.lua`.
4. Vérifie l'**aperçu** :
   - niveaux et métiers qui changent. Les métiers du perso qui exporte sont ceux du jeu : un métier abandonné (par exemple Alchimie remplacée par Forge) quitte sa fiche, avec ses recettes. Pour les autres membres, l'onglet des métiers de guilde ajoute et met à jour sans rien retirer, ni faire baisser un niveau (le jeu y affiche le niveau 1 pour tout le monde) ; chacun remet ses métiers à jour en exportant lui-même ;
   - **membres de la guilde sans fiche** (à relancer) ;
   - **fiches introuvables en jeu** (prénom ou nom de famille différent de celui du jeu ?) ;
   - fiches déjà à jour d'après un **export plus récent** : un vieux fichier ne fait pas revenir un perso en arrière (seules ses recettes encore inconnues s'ajoutent).
5. **Appliquer l'import**.

L'addon n'envoie rien sur Internet ; il écrit seulement ce fichier. Il n'exporte ni les notes du registre (publiques et d'officier) ni la zone des membres.

**Plus simple : la synchronisation automatique.** Avec l'application InnkeeperSync pour PC, connectée par un officier (voir plus haut), le registre de la guilde est envoyé tout seul à chaque déconnexion, sans aperçu à valider. Le haut de la page Import du jeu montre alors la **dernière synchronisation** (quand, par qui, combien de persos reconnus) avec les **fiches introuvables** et les **membres sans fiche**. Ces listes sont comparées aux fiches du moment : un nom de famille corrigé sur une fiche la fait sortir de la liste tout de suite, sans attendre le prochain envoi.

### Recrutement et rôles

- Admin → **Recrutement** : rôle d'arrivée, salons des annonces et des invitations, questions aux candidats, délais, et ce que fait le bot au départ d'un membre (voir Anciens membres).
- Admin → **Rôles Discord** (admins de l'instance seulement) : permission de chaque rôle (Officier, Membre, Aucune) et mode d'accès au site. Un officier ne peut donc ni nommer d'autres officiers ni ouvrir le site : pour un nouveau rang, demande à un admin de l'instance.
- Admin → **Charte** : la charte et le règlement de la guilde, avec un aperçu en direct. Mise en forme : `# Titre`, `## Sous-titre`, `- élément de liste`, `**gras**`, `*italique*`, ligne vide entre les paragraphes. Sur la page, chaque `## Sous-titre` devient un encadré : regroupe par exemple les valeurs de la guilde sous un `# Titre`, une valeur par `##`. Une dernière ligne entièrement en gras, comme une devise, s'affiche en bandeau tout en bas. Une fois publiée, elle apparaît dans le menu de tous et les candidats doivent l'accepter pour postuler ; la candidature l'indique par une pastille verte « ✔ Charte acceptée le … » (orange si la charte a été modifiée depuis). La laisser vide la retire. Chaque modification est notée dans le journal.
- Admin → **Addons** : la liste des addons conseillés, publiée sur la page Addons (visible de tous, même sans connexion ; le lien apparaît dans le menu dès qu'il y a un addon). Pour chacun : importance (Indispensable, Recommandé en raid, Recommandé, Utile, Confort), usage, public visé (classes, rôles ; rien de coché = tout le monde), une phrase sur ce qu'il fait et pourquoi la guilde le conseille, liens CurseForge, Wago ou autre. ▲▼ pour l'ordre dans chaque niveau. Un bouton ajoute **Innkeeper Sync** en un clic. Gardez peu d'indispensables : un nouveau doit voir l'essentiel d'un coup d'œil.
- Admin → **Guilde** : **type de serveur** (JcJ, JcE, JdR ou Hardcore), affiché sur l'accueil et en bas de chaque page ; présentation, logo (au moins 600 × 600 px), bannière (grande image de fond de l'accueil : au moins 2400 × 1000 px, sujet au centre, les bords étant recadrés selon l'écran), ambitions, horaires, recrutement affiché sur l'accueil. Dans **Recrutement**, chaque spé de chaque classe est **Recherchée en priorité**, **Ouverte** ou **Fermée** (une spé hybride, comme le druide farouche, se règle par rôle : tank ou mêlée). « Tout mettre » règle toutes les spés d'un coup. L'accueil affiche d'abord les spés prioritaires, puis les autres spés ouvertes, regroupées par classe ; une spé fermée n'apparaît pas, mais une candidature reste possible. La **faction** choisie donne aussi l'ambiance du site (fond chaud pour la Horde, bleu nuit pour l'Alliance, neutre pour une guilde mixte) ; la couleur d'accent reste au choix. En bas de la page, **Icônes de classe** : une image par classe (carrée ou ronde sur fond transparent, PNG, au moins 128 × 128 px), affichée à côté de chaque perso dans Mes persos, le roster, les fiches et les candidatures. Sans icône, la classe garde un blason à sa couleur. Innkeeper ne fournit aucune image de Blizzard : envoie des images que tu as le droit de diffuser. Tout en bas, **Bulles Wowhead** (désactivées par défaut) : survoler une recette affiche sa fiche Wowhead, et chaque recette a sa petite icône du jeu. Le script et les icônes viennent de Wowhead, qui reçoit alors l'adresse IP des visiteurs ; la page Confidentialité le mentionne automatiquement quand les bulles sont activées.

---

## Pour l'admin du site

Les **admins de l'instance** gèrent ce qui touche à l'instance : le compte **admin local** (créé à l'installation, il peut y en avoir plusieurs) et les **admins Discord** qu'il désigne (voir plus bas) :

- **Connexion Discord** : application, serveur, jeton et invitation du bot ;
- **clé API Raid-Helper** (Admin → Sorties) ;
- **Journal** : toutes les actions des officiers (fiches modifiées, décisions, sorties…), avec filtres, conservées un an ;
- **Rôles Discord** : permissions des rôles et mode d'accès au site ;
- **Compte admin** (compte local seulement) : mot de passe, comptes admin locaux et admins Discord.

Le compte admin local reste utilisable si Discord ne répond plus : `<adresse du site>/admin/connexion`.

**Admins Discord** (Admin → Compte admin, section « Admins Discord ») : le compte local nomme admin un joueur qui s'est déjà connecté au site. Ce joueur a alors les droits d'admin avec sa connexion Discord habituelle, même s'il n'est pas officier, sans passer par le compte local au quotidien : Connexion Discord, Rôles Discord, Journal, clé Raid-Helper, et tout ce que fait un officier. Seul un compte local nomme ou retire un admin Discord et gère les comptes locaux : si un compte Discord était piraté, il ne pourrait pas s'en prendre à l'accès de secours.

**Comptes admin locaux** (Admin → Compte admin) : pour ne pas être seul à tenir le site, ajoute un autre admin. Choisis son identifiant : le site génère un **mot de passe provisoire**, affiché une seule fois, à lui transmettre par un moyen privé. À sa première connexion sur `/admin/connexion`, il doit le remplacer avant d'accéder au reste. Chacun a son compte, et le journal dit qui a fait quoi. Un admin a **tous les droits**, même s'il n'est pas officier (candidatures et votes, notes des officiers, journal, Discord, Raid-Helper, rôles) : préviens les officiers. On peut retirer un admin (ses sessions sont fermées aussitôt), jamais soi-même ni le dernier.

---

## En cas de problème

| Problème | Cause probable et solution |
|---|---|
| **« Site dangereux » en rouge** dans le navigateur | Faux positif fréquent sur un site neuf avec une connexion Discord. Préviens l'admin du site, qui demande un réexamen à Google. |
| **Connecté, mais vu comme candidat** | Ton navigateur est connecté à un autre compte Discord. Déconnecte-toi du site, va sur discord.com/app, vérifie le compte en bas à gauche (déconnecte-le si ce n'est pas le bon), puis reconnecte-toi au site. |
| **Ton inscription faite sur Discord n'apparaît pas** | Délai d'une minute : clique sur **Actualiser** sur la page de la sortie. |
| **« Raid-Helper a refusé l'opération : missing permissions »** | Un droit manque à Raid-Helper dans le salon de la sortie (souvent « Utiliser des émojis externes »). Préviens un officier. |
| **« Tu as déjà 3 sorties à venir »** | Supprime une de tes sorties, ou attends qu'une soit passée. |
| **Ton perso est marqué « pas trouvé en jeu »** | Le nom de ta fiche ne correspond pas à celui du jeu : corrige-le dans Mes persos. |
| **Une sortie n'apparaît pas dans la liste** | La liste se rafraîchit toutes les quelques minutes ; une sortie créée hors du site n'apparaît que si le bot voit son salon. |

Pour toute autre question, contacte un officier de la guilde sur Discord.
