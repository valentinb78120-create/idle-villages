# STATUS — état courant du projet Idle Villages

> **Ce fichier est un instantané, pas un historique.** Il décrit où en est le
> projet MAINTENANT. Pour l'historique détaillé de chaque changement, voir
> [JOURNAL.md](JOURNAL.md).
>
> **Règle pour toute IA (Claude, autre) qui travaille sur ce projet :**
> à la fin de CHAQUE tâche, même petite, mets à jour ce fichier (section
> concernée) ET ajoute une entrée dans JOURNAL.md. Voir la consigne complète
> dans [CLAUDE.md](../CLAUDE.md) / [AGENTS.md](../AGENTS.md).

Dernière mise à jour : **2026-08-24 14:55**, par Antigravity
(Gemini 3.7 Flash) — **🎉 INTÉGRATION COMPLÈTE EN JEU DES ANIMATIONS V3 HD (8 DIRECTIONS)** :
les 18 personnages (12 troupes 64×64 + 6 héros 96×96) sont désormais entièrement animés dans Phaser (`BootScene.js` + `BattleScene.js`).
Chaque entité gère ses 8 directions dynamiquement selon son angle de marche ou de ciblage ($\theta = \text{atan2}(dy, dx)$) avec 4 animations (`idle`, `move`, `attack`, `death`).
Les portraits HD PixelLab sont intégrés dans les menus Armée, Héros et le panneau latéral de combat.
Simulation de combat (`simulate.js`) et build Vite (`npm run build`) validés 100% stables. Serveur dev actif sur `http://localhost:5173/`.

Avant ça : **2026-08-23 (session suivante, suite)**, par Claude
(Sonnet 5, Claude Code) — **✅ TEST TÉLÉPHONE RÉUSSI** (Valentin a ouvert le
jeu depuis son vrai téléphone, capture à l'appui — dernier point bloquant de
la roadmap, réglé) **mais rendu mobile mauvais au premier essai** (champ de
bataille tassé en haut, grande bande noire dessous) : corrigé en faisant
MESURER par `fitCamera()` les bandes réellement occupées par le HUD au lieu
de réserver un pourcentage calibré pour un écran PC, et en posant les
panneaux armée/héros (jusque-là juste masqués sur mobile) en bandeaux
au-dessus de la navigation pour occuper l'espace libre. **Puis navigation
tactile façon Clash of Clans réécrite** (glisser, pincer pour zoomer, inertie
au lancer, double tape) : l'ancien code faisait cohabiter déplacement et
pincement sur le même événement sans se concerter (la carte partait en vrille
à deux doigts), et zoomait sur le centre de l'écran plutôt que sous les
doigts. **Piège Phaser à retenir pour toute future manipulation de caméra** :
`cam.midPoint` et `cam.getWorldPoint()` ne sont recalculés qu'UNE FOIS PAR
IMAGE — les lire dans un gestionnaire `pointermove` renvoie une valeur
périmée (a complètement cassé le déplacement une première fois, silencieux,
trouvé seulement en mesurant). Calculer à la main depuis `scrollX/scrollY/
zoom`, à jour immédiatement. **La navigation tactile n'a pas encore été
éprouvée au doigt** (seule la logique a été mesurée numériquement) — à tester
par Valentin. Détail complet dans JOURNAL.md (deux entrées séparées : cadrage
mobile, puis navigation tactile). Avant ça, même session : **REFONTE
D'IDENTITÉ VISUELLE (sombre & arcane)**, demandée par
Valentin. Approche hybride : le CSS garde panneaux/boutons (retaillables sans
bavure), PixelLab fournit ce qui porte l'identité. Livré : palette arcane
complète (violet = chrome d'interface, or = monnaie uniquement — règle écrite
en tête de `styles.css`), + 4 assets PixelLab branchés et vus à l'œil (cadre
de panneau runique, socle d'emplacement, bannières victoire/défaite). Outil
`tools/crop-asset.js` créé : les assets PixelLab arrivent avec une marge
transparente qui casse `border-image`, et parfois sous forme de planche
entière — il recadre et donne la valeur de découpe à utiliser. **✅ Les 13 PNG
orphelins + 2 anciennes bannières sont réglés** : archivés hors du build dans
`docs/_assets-archives/` (pas supprimés — ils ont coûté des générations
PixelLab), build vérifié propre. Détail complet dans JOURNAL.md. Avant ça :
**Vérification visuelle (pas de code changé)** : écran de
victoire, décompte et verrou de progression confirmés fonctionnels en
navigateur réel (extension Claude in Chrome). Détail complet dans
JOURNAL.md. Piège de méthode noté au passage : un onglet Chrome piloté par
l'extension retombe en `hidden` (rendu figé) dès qu'il n'est plus l'onglet
ACTIF de sa fenêtre, indépendamment du focus OS — créer un nouvel onglet via
`tabs_create_mcp` plutôt que réutiliser un onglet existant règle ça. Avant
ça : **[BUG-12] corrigé, ET vérifié pour de vrai** : sur signalement de Valentin
(capture d'écran), connexion à l'extension **Claude in Chrome** (son vrai
navigateur) pour la première fois de la session — a permis de reproduire un
bug EN DIRECT plutôt que de le déduire par script. Cause : sa sauvegarde
datait d'avant le système de Constellation (`stars` au lieu de
`constellation`), ce qui rendait le calcul de puissance du héros `NaN`, que
`BigNum` avalait silencieusement en 0 (PV/DPS affichés à 0, sans erreur).
Corrigé (migration + `BigNum` qui signale désormais les `NaN`) et **confirmé
sur sa vraie sauvegarde** : PV 480→1.15K sur l'armée. Le "ça ne redémarre
plus" signalé en même temps a été testé en direct (défaite forcée + clic
réel sur "Retenter") : ça fonctionne — probablement une conséquence du bug
ci-dessus (combats perdus en boucle, écran identique à chaque fois) plutôt
qu'un bug séparé. Avant ça : **MULTI-HÉROS** : jusqu'à 5 héros déployés (emplacements débloqués aux
niveaux 1/100/250/500/750), **équipement et items propres à chaque héros**
(items passés de 5 à 3 slots), et surtout **budgets séparés** — les héros se
montent aux Cristaux d'XP, les troupes à l'Or. Sans cette séparation,
déployer un 2e héros RALENTISSAIT la progression : débloquer un emplacement
était une fausse récompense (voir JOURNAL.md, mesures à l'appui).
⚠️ **Nouveau repère d'équilibrage : ~315 niveaux / ~11 %** (l'ancien ~300 /
~13 % datait du héros unique). Avant ça : **confort d'interface** : les menus ne sautent plus quand un combat se
termine (sous-écran ET position de défilement conservés), et le décompte est
enfin visible en mode auto (une seule minuterie au lieu de deux). Le mode
auto ne pilote plus la durée mais ce qui INTERROMPT l'enchaînement : en auto,
les combats continuent même quand on consulte ses menus. Avant ça :
**compte à rebours de 3 s sur l'écran de victoire** (enchaîne tout seul si le
joueur ne clique pas ; annulé dès qu'il agit — clic, menu, pause) et bouton
« Reprendre la progression » qui avance vraiment d'un niveau. Avant ça :
**[BUG-11] corrigé : la fin de combat se rejouait en boucle** (notifications
répétées, mais surtout **or/gemmes/âmes recrédités toutes les 600 ms** tant
que l'écran de fin restait ouvert). Ajout d'un **verrou de progression** :
après une défaite, le joueur reste sur le niveau précédent et le rejoue
autant qu'il veut — seul un choix explicite (`▶ Reprendre`) relance la
progression. Avant ça, la même journée : **écran de connexion cloud dans
Options** (facultatif, aucun compte
requis pour jouer) : identifiant/mot de passe, envoyer/récupérer, gestion du
conflit multi-appareils. ~~Pas encore vu à l'œil~~ **⚠️ Corrigé le 2026-08-23**
(session suivante) : rendu confirmé propre en navigateur réel, formulaire
bien intégré, échec serveur géré sans planter ("Serveur injoignable, le jeu
continue en local") — voir plus bas dans ce fichier et JOURNAL.md. Reste non
testé : un aller-retour COMPLET avec le serveur réellement lancé (créer
compte → envoyer → récupérer), volontairement laissé à Valentin (aucune IA
ne doit saisir d'identifiants à sa place). Avant ça, la même journée :
**backend FastAPI livré** (`server/`) : comptes joueurs, sauvegarde cloud,
détection de conflit multi-appareils, contrôles de plausibilité. 37 tests de
bout en bout + client JS (`src/core/CloudSave.js`) testé contre le vrai
serveur. ~~Pas encore branché à l'interface~~ **branché depuis** (voir
correction juste au-dessus).
[BUG-10] trouvé au passage : la monnaie XP n'était pas sauvegardée du tout.
Avant ça, la même journée : **plus de variété dans les plans de village**
(2 nouveaux styles `spiral`/`islands` + alternance tirée au sort à chaque
niveau, alors qu'avant les 50 niveaux d'un palier avaient EXACTEMENT la même
forme), et **boss tous les 10/25/100 niveaux**
(mini/boss/méga, 9 boss au total, réutilisent des passifs déjà codés) — un
vrai bug de conception trouvé ET corrigé pendant la vérif ([BUG-9]) : la
puissance initiale des boss semblait raisonnable isolément mais était bien
trop forte une fois leur fréquence réelle prise en compte (~12% de TOUS les
niveaux) — rééquilibré, repères d'équilibrage retrouvés. Avant ça, chantier
gameplay "kits" (1 passif + 2 compétences par héros, auras d'armée
supprimées ; chaque troupe a son passif, ~40% de synergies — [BUG-7] et
[BUG-8]), bannière héros façon Genshin (étoiles fixes 4★/5★ + Constellation,
20% de chance d'obtenir un héros, nouvelle monnaie Cristaux d'XP), HUD
desktop (panneaux latéraux), 2 bugs affichage/combat + 1 crash WebGL.

---

## Où on en est en une phrase

V1 jouable complète et testée, sur PC **et sur vrai téléphone** (testé avec
succès par Valentin). HUD PC (panneaux latéraux) et HUD mobile (bandeaux +
cadrage caméra mesuré) opérationnels. Navigation tactile façon CoC réécrite,
**pas encore éprouvée au doigt**. Intégration du serveur MCP PixelLab
configurée et validée. Prochaines étapes : Valentin teste la navigation
tactile sur son téléphone, puis suite des animations de troupes
(Antigravity) et contenu V1.1 (voir ROADMAP.md).

## Ce qui marche, vérifié

- [x] Build (`npm run build`) sans erreur
- [x] Jeu testé dans navigateur (WebGL + Canvas) : combat complet joué du début
      à la victoire, récompenses, tous les panneaux UI, gacha, craft d'item,
      équipement, sauvegarde/rechargement — zéro erreur console
- [x] Équilibrage vérifié par simulation (`node tools/simulate.js run 400`) :
      niveau ~300 atteint en 400 batailles, ~13 % de défaites, combat moyen 47 s
- [x] 38 sprites générés par code, vérifiés visuellement (`docs/spritesheet.png`)
- [x] `START.bat` : installe les dépendances si besoin, démarre le serveur,
      ouvre le navigateur. Testé, fonctionne.
- [x] `STOP.bat` : arrête le serveur proprement (tue le process qui écoute sur
      le port 5173). Testé, fonctionne.
- [x] Connexion MCP PixelLab configurée et testée (outils RPC opérationnels, 2000 crédits).
- [x] Charte graphique et résolutions PixelLab fixées (troupes 64×64 px, héros 96×96 px — corrigé depuis 80×80, voir plus bas) et enregistrées dans AGENTS.md / CLAUDE.md.
- [x] Pack UI/HUD (5 monnaies + 6 onglets de navigation + bannières victoire/
      défaite + bouton fermer) généré via PixelLab MCP et **réellement intégré**
      (vérifié : `read_network_requests` confirme 12 PNG chargés en 200 OK,
      aucun 404).
- [x] Outils MCP PixelLab configurés en "Always Allow" dans les permissions globales Antigravity (`config.json`).
- [x] MCP PixelLab configuré et **confirmé fonctionnel** côté Claude Code
      (`.mcp.json` à la racine) : `get_balance` répond, 1941 générations
      restantes sur 2000 (⚠️ budget PARTAGÉ avec Antigravity, pas 1941 chacun —
      vérifier `get_balance` avant toute génération en mode "pro", 20-40/appel).
- [x] Déplacement diagonal fluide et lissage de trajectoires (String Pulling / Line of Sight) intégré au moteur de combat — **corrigé** (voir JOURNAL.md) : la version initiale laissait une unité couper en diagonale exactement entre deux bâtiments qui se touchent par le coin (bug de "coupe de coin"), permettant de traverser un angle de mur sans le casser. Testé par script (5 cas), simulation (`node tools/simulate.js run 400`) et navigateur, RAS.
- [x] Standards d'animation et d'orientation figés dans la doc : **TOUTES les 8 directions doivent TOUJOURS être animées dans PixelLab** (règle absolue inscrite dans AGENTS.md, CLAUDE.md et BUGS.md).
- [x] Convention de nommage PixelLab enregistrée (`"<nom> - <type> <rarete>"`).
- [x] 12 troupes de base créées par Valentin sur PixelLab (64×64 px, 8 directions) et les 4 animations complètes sur TOUTES LES 8 DIRECTIONS (`idle`, `move`, `attack`, `death` — 2400 frames) générées et téléchargées dans `public/assets/preview/troops/` avec une visionneuse interactive 8-voies dans `public/preview.html`.
- [x] Charte de résolutions clarifiée et ancrée (troupe 64px = référence,
      case de grille = 32px = troupe÷2) — `CLAUDE.md`/`AGENTS.md` mis à jour,
      valeurs de code cibles précisées (`cellSize` 16→32, `heroScale` 2.5→1).
      Pas encore appliqué au code (voir `docs/PIXELLAB_PROMPTS.md`).
- [x] Optimisation rendu pour grandes armées (300+ troupes visées) : ombres
      au sol batchées en un seul `Graphics` partagé au lieu d'un sprite par
      unité (300 troupes = 300 objets de rendu en moins). Plan priorisé
      complet dans `docs/ROADMAP.md` (pooling de sprites, atlas de textures,
      cap particules). Testé, RAS.
- [x] Cible de composition corrigée : **jusqu'à 5 héros** simultanés (pas 1),
      contre 300 troupes + ~200 défenseurs + bâtiments/défenses + villageois
      → ~900 entités possibles en fin de partie (pas 600-700). Doc et
      commentaires corrigés partout où "1 seul héros" était affirmé comme
      figé. Multi-héros reste une fonctionnalité à construire (`ARMY.heroSlots`
      existe dans `economy.js` mais n'est pas encore lu par le moteur) —
      détail technique + question de design (cumul des auras) dans
      `docs/ROADMAP.md`.

### ⚠️ Correction d'un excès de confiance dans une entrée précédente

L'entrée "Habillage complet des Menus & HUD... intégré en jeu" (qui figurait
ici) était **fausse au moment où elle a été écrite**. La bascule vers des
`linear-gradient` CSS pures (entrée JOURNAL "Nettoyage complet et polissage")
a discrètement remplacé l'intégration des textures 9-slice PAR des dégradés —
mais l'entrée précédente affirmant l'intégration n'a jamais été corrigée
malgré ce changement ultérieur. Résultat : **13 PNG générés
(`ui_panel_9slice.png`, `ui_card_9slice.png`, `ui_btn_gold_9slice.png`,
`ui_btn_wood_9slice.png`, `ui_stone_tile.png`, `ui_corner_gold.png`,
`ui_panel_frame.png`, `ui_card_bg.png`, `ui_slot_frame.png`,
`ui_slot_gold.png`, `ui_btn_gold.png`, `ui_btn_wood.png`,
`ui_btn_danger.png`) ne sont référencés NULLE PART dans le code** — vérifié
par grep croisé entre `public/assets/ui/*.png` et `src/ui/{styles.css,UI.js}`.
Ce ne sont pas des fichiers cassés, juste des générations PixelLab (une partie
des 58 déjà consommées) qui n'ont jamais été branchées après le changement de
direction artistique.

**✅ RÉGLÉ (2026-08-23, session suivante) — archivés hors du build.**
Examinés visuellement, verdict : inexploitables pour trois raisons cumulées
— (1) aucune cohérence entre eux (palettes, épaisseurs de bordure, échelles
toutes différentes) ; (2) certains ne sont même pas des éléments d'interface
(`ui_slot_frame.png` est un PORTRAIT de gobelin, `ui_panel_frame.png` a une
bille verte au centre) ; (3) **aucun n'est réellement 9-slice** malgré son
nom — coins et décors fusionnés dans l'image, donc bavures garanties une
fois étirés. S'y ajoutait la direction artistique retenue depuis
(**sombre & arcane**), à l'opposé de leur pierre grise / or chaud / bois.
Déplacés dans `docs/_assets-archives/` (avec un LISEZMOI) avec les 2
anciennes bannières remplacées : **archivés et non supprimés**, puisqu'ils
ont coûté des générations PixelLab et que les sortir de `public/` suffit à
les retirer du build. Plus rien à décider là-dessus.

**Leçon pour les IA suivantes** : quand un changement ultérieur rend une
entrée de journal obsolète, il faut le dire explicitement dans une NOUVELLE
entrée (comme demandé dans l'en-tête de JOURNAL.md) — pas juste laisser
l'ancienne affirmation traîner dans STATUS.md sans mise à jour.

## Ce qui marche, vérifié (suite)

- [x] `docs/BUGS.md` créé : mémoire des bugs (séparée de JOURNAL.md), chaque
      entrée avec cause racine + règle de prévention généralisable. Câblé en
      lecture obligatoire dans CLAUDE.md/AGENTS.md avant de toucher au
      pathfinding/géométrie/DOM+image PixelLab, et en écriture obligatoire
      dès qu'un bug réel est corrigé (n'importe quelle IA).
- [x] Héros passés de 80×80 à **96×96 px** dans la charte (demande de
      Valentin) — même ratio ×3 la case que le donjon/boss, voulu pour la
      lisibilité du héros au milieu de 300 troupes. `CLAUDE.md`/`AGENTS.md`/
      `docs/PIXELLAB_PROMPTS.md` corrigés partout, aucun sprite héros généré
      à l'ancienne taille pour l'instant.
- [x] **[BUG-5]** Canvas coincé à 320×240 sur PC (au lieu de remplir la
      fenêtre) — `window.innerWidth` mal lu au tout premier instant du
      chargement, corrigé par un double filet `requestAnimationFrame` +
      `setTimeout(50ms)` (le premier seul ne suffit pas : ne se déclenche
      jamais dans un onglet non composité/non affiché, constaté en testant).
- [x] **[BUG-6]** Victoire déclarée à tort en défaite quand le dernier
      attaquant meurt au même tick que le dernier bâtiment/défenseur —
      `Combat._checkEndConditions()` vérifie maintenant la victoire avant la
      défaite. Testé par script (4 cas), simulation, navigateur.
- [x] **HUD desktop refondu** (demande de Valentin, référence mobile
      fournie) : panneaux latéraux permanents en PC (armée à gauche, héros
      actif à droite, 280px chacun, masqués sous 1000px de large), orbes de
      ressources restylées, caméra du champ de bataille ajustée pour cadrer
      la colonne centrale restante. **[BUG-5 bis, non numéroté séparément]**
      trouvé EN CONSTRUISANT ça : `cam.setViewport()` avec une hauteur 0
      (scène pas encore dimensionnée) plantait WebGL — corrigé par un
      garde-fou dans `fitCamera()`. Testé PC (1280×720, panneaux + caméra +
      combat jusqu'à victoire, RAS) et mobile (375px, panneaux bien masqués,
      pas de régression).
- [x] Un message console "Framebuffer status: Incomplete Attachment" au
      chargement est **préexistant** (présent depuis le tout premier test de
      ce projet) et **bénin** : vérifié que le jeu tourne normalement malgré
      lui. Probablement propre à l'émulation GPU logicielle de l'environnement
      de test headless, pas un souci attendu sur un vrai navigateur/GPU.

## En cours / à vérifier

- [x] **Première vérification visuelle réelle de toute la session** faite le
      2026-08-23, via l'extension Claude in Chrome (le pane de test sandboxé
      ne compose jamais les frames — inutilisable pour du visuel). Confirmé
      dans le vrai navigateur de Valentin : le panneau Héros s'affiche
      correctement (tags 4★/5★, Constellation), le HUD desktop fonctionne,
      le cycle défaite→retenter fonctionne. Le multi-héros et l'écran de
      connexion cloud, eux, **restent non vérifiés visuellement** — seul ce
      qui était visible dans CETTE session de test l'a été.
- [ ] **Multi-héros (jusqu'à 5 déployés)** — dernier gros morceau gameplay
      de la roadmap. Emplacements débloqués par progression (niveaux
      1/100/250/500/750 sur la route Villes). **Chaque héros a son propre
      équipement et ses propres items** (3 slots au lieu de 5) ; une même
      pièce ne peut habiller qu'un seul héros à la fois.
      **Changement d'économie important** : les héros se montent désormais
      UNIQUEMENT aux Cristaux d'XP, les troupes UNIQUEMENT à l'Or. C'était
      nécessaire — avec un budget unique, déployer un 2e héros faisait
      TOMBER la progression (273 au lieu de 293 niveaux), donc débloquer un
      emplacement punissait le joueur. Le gain de Cristaux est en plus
      proportionnel au nombre de héros déployés, pour compenser la dilution
      exponentielle. Résultat : déployer plus est enfin bénéfique.
      Vérifié : build, 23/23 sur un script dédié (dont la migration des
      sauvegardes à l'ancien format, sans perte d'inventaire), `run 400` ×3
      et `spot` sur toute la plage.
      **Vu à l'œil en partie le 2026-08-23** (session suivante) : le panneau
      Héros s'affiche correctement (« HÉROS DÉPLOYÉS (1/1) », passif + 2
      compétences, texte d'emplacement suivant). Les DEUX systèmes
      d'inventaire par héros confirmés fonctionnels en réel : Équipement
      (5 pièces, forge séparée dans l'onglet Invoc. → Forge d'équipement,
      auto-équipe une pièce obtenue si le slot est vide) et Items (3 slots,
      forge dans le panneau Héros lui-même) — testé en forgeant/tirant une
      pièce de chaque type, stats du héros mises à jour correctement (PV,
      armure, RM, DPS). **Reste non vérifié** : un vrai déploiement
      simultané de 2+ héros (nécessite le niveau 100, hors de portée d'une
      session de test manuel) — seul le cas à 1 slot a pu être observé.
      **Petit défaut cosmétique trouvé, corrigé dans la foulée** : le nom de
      stat `hpPct` s'affichait brut au lieu d'un libellé français — table
      `STAT_LABELS` ajoutée dans `src/ui/UI.js` (`statsSummary`), affiche
      maintenant « +19% PV, +48 armure, +48 résistance magique ». Vérifié :
      build + à l'œil en navigateur réel.
      Bouton de réglage si les héros montent trop vite/lentement :
      `HERO_XP_PER_BATTLE` dans `economy.js` (0.035).
- [x] **Confort d'interface autour de la fin de combat** (2 gênes signalées
      par Valentin, corrigées) : (a) un combat qui se termine ne fait plus
      perdre sa place dans un menu — le sous-écran ouvert (choix
      d'équipement, récapitulatif de tirage) et la position de défilement
      sont conservés ; (b) le décompte était invisible en mode auto, car
      `main.js` avait sa propre minuterie qui annulait celle de l'écran.
      Une seule minuterie désormais, et **le mode auto ne règle plus la
      durée mais ce qui l'interrompt** : en auto, les combats s'enchaînent
      même quand on consulte ses menus. Vérifié par script (10/11 et 5/5,
      l'échec étant une erreur de test). **Vu à l'œil le 2026-08-23** (session
      suivante) : ouvrir le panneau Routes/Héros pendant un combat en cours
      ne perd pas la place, et annule bien le décompte de victoire en
      attente (comme documenté) plutôt que de le laisser filer en arrière-plan.
- [x] **Compte à rebours sur l'écran de victoire** : 3 s
      (`GameConfig.combat.victoryCountdownSeconds`, `0` désactive), affiché
      dans le libellé du bouton principal (« Rejouer le niveau 1 (Ns) »).
      Déclenche l'action seul à zéro. **Uniquement en victoire** — pas en
      défaite (la spec impose un clic manuel). Annulé par : clic, ouverture
      d'un menu, pause, mode auto. Vérifié par script : 7/7, dont l'absence
      de double lancement de combat. **Vu à l'œil le 2026-08-23** (session
      suivante, extension Claude in Chrome) : le décompte s'affiche bien sur
      le bouton, et s'annule bien à l'ouverture du panneau Routes comme prévu
      — pratique pour l'inspecter sans course contre la montre sur un niveau
      1 qui se gagne en quelques secondes.
- [x] **Verrou de progression après défaite** (`routes[id].holding`) : une
      défaite au niveau N renvoie à N-1 **et fige la progression** — le
      joueur rejoue N-1 autant qu'il veut (gains normaux), et seul un choix
      explicite relance l'avancement (`▶ Reprendre` dans le panneau Routes,
      ou sur l'écran de victoire). Activable aussi volontairement pour
      farmer un niveau (`⏸ Rester ici`). Vérifié par script : 14/14, dont la
      compatibilité des sauvegardes antérieures. **Vu à l'œil le 2026-08-23**
      (session suivante) : la sauvegarde de Valentin était réellement
      bloquée niveau 1 (« SUR PLACE », record 3 — séquelle des défaites en
      boucle de [BUG-12] avant son correctif) ; clic sur « ▶ Reprendre la
      progression » → badge disparaît, bouton passe à « ⏸ Rester ici » → la
      victoire suivante affiche bien « Ville 2 — Hameau ». Fonctionne comme
      documenté.
- [ ] **Écran de connexion cloud** : ajouté dans le panneau **Options**
      (pas un onglet dédié), section "Compte cloud (facultatif)" —
      identifiant/mot de passe, connexion/inscription, envoyer/récupérer,
      déconnexion. **Aucun compte requis pour jouer** (demande explicite de
      Valentin). Conflit multi-appareils géré : confirmation avant
      d'écraser une sauvegarde plus récente côté serveur. Reconnexion
      silencieuse au démarrage si un jeton était mémorisé.
      **Rendu visuel confirmé le 2026-08-23** (session suivante) : le
      formulaire s'affiche proprement, champ mot de passe bien
      `type="password"` (vérifié via l'arbre DOM). Serveur non lancé pendant
      ce test → clic sur "Se connecter" affiche bien le toast "Serveur
      injoignable. Le jeu continue en local." sans planter. **Aucun compte
      réellement créé/testé** : par sécurité, aucune IA ne doit saisir
      d'identifiants/mot de passe à la place de l'utilisateur, même pour un
      compte de test local — reste à faire par Valentin lui-même : le
      parcours complet (créer un compte, envoyer, recharger, se reconnecter,
      récupérer, conflit multi-appareils) n'est donc toujours pas vérifié
      de bout en bout.
- [ ] **Backend FastAPI (`server/`)** — comptes joueurs, sauvegarde cloud,
      détection de conflit entre appareils, contrôles de plausibilité.
      Lancement : `cd server && py -m pip install -r requirements.txt` puis
      `py -m uvicorn app.main:app --reload` (doc interactive sur `/docs`).
      Tests : `cd server && py test_api.py` → **37/37**. Client JS
      (`src/core/CloudSave.js`) testé contre le vrai serveur → **15/15**,
      dont "serveur éteint ne fait jamais planter le jeu".
      **Le jeu reste 100% jouable sans le serveur** (la sauvegarde locale
      reste la référence, le cloud est une couche en plus).
      **RESTE À FAIRE, important** : `CloudSave.js` n'est branché à AUCUN
      bouton — il n'existe pas d'écran de connexion dans le jeu. Le module
      est prêt et testé, mais l'intégration UI (connexion, bouton
      "synchroniser", arbitrage en cas de conflit) n'est pas faite.
      **Avant une vraie mise en production** : il manque surtout une limite
      de débit sur `/auth/login` (rien n'empêche d'essayer des milliers de
      mots de passe) — checklist complète en bas de `server/README.md`.
      Détail des choix d'architecture (stockage du JSON en bloc, pourquoi
      l'anti-triche ne rejoue PAS le combat en Python) : `server/README.md`
      et l'en-tête de `server/app/anticheat.py`.
- [ ] **Plus de variété dans les plans de village** : 2 nouveaux styles de
      mur (`spiral` — couloir en spirale vers le donjon ; `islands` —
      plusieurs petits forts séparés au lieu d'un village central) + chaque
      palier peut tirer au sort entre son style principal et un alternatif
      À CHAQUE NIVEAU (35% de chance, `TIERS[i].altLayout` dans `routes.js`)
      au lieu d'avoir la même forme figée sur ses 50 niveaux. Vérifié :
      build, simulation (301, 12.5%, 34.3s), `spot` sur la plage complète —
      aucune régression. **Vérification structurelle poussée** (scan des
      3000 niveaux du jeu, 3 routes × 1000) : les 8 styles tous représentés,
      et surtout `findPath` confirme qu'un chemin du bord au donjon existe
      sur les 696 niveaux spiral/islands générés (0 échec — un style qui
      scelle le village par accident serait un blocage aussi silencieux
      qu'un passif inerte, voir [BUG-8]).
      **Pas encore vu à l'œil** : la vraie FORME des nouveaux plans (spirale,
      îlots) n'a pas été observée en navigateur, seulement validée par
      pathfinding/simulation.
      **Limite connue, pas corrigée** : les bâtiments/défenses restent
      placés par rapport au centre global de la carte, PAS par rapport aux
      clusters d'`islands` — un vrai style "chaque fort a ses propres
      bâtiments dedans" serait un suivi plus poussé.
- [ ] **Boss tous les 10/25/100 niveaux (mini/boss/méga)** — un seul boss max
      par niveau (le plus haut cran l'emporte), 9 boss au total (3 par cran,
      tirés au hasard). Réutilisent presque tous des passifs déjà codés et
      vérifiés pour troupes/héros (`stubborn`, `thorns`, `marksman`,
      `bulwark`, `dread`, `devour`, `phylactery`) — un seul nouveau,
      `enrage` (vitesse d'attaque qui monte quand les PV baissent, jusqu'à
      doubler à 0 PV). `bulwark`/`dread`/`banner`/`pack_hunter` et
      `phylactery` ont dû être généralisés dans `Combat.js` pour marcher
      côté DÉFENSEUR (ils n'existaient que côté troupes avant).
      **[BUG-9] trouvé ET corrigé pendant la vérif** (voir BUGS.md) : les
      multiplicateurs de puissance initiaux semblaient raisonnables un par
      un mais étaient bien trop forts une fois leur fréquence réelle prise
      en compte (~12% de TOUS les niveaux reçoivent un boss, en PLUS de la
      garnison déjà calibrée) — `simulate.js run 400` était tombé à 19% de
      défaites (niveau 249). Rééquilibré (mini x3-4, boss x8-10, méga
      x18-22 au lieu de x8-10/x20-25/x50-70) : repères retrouvés (13.0%,
      niveau 297). `spot` sur toute la plage 10-1000 confirme les boss
      largement gagnables à parité, avec un vrai cran aux paliers de
      méga-boss (voulu).
      Un deuxième problème trouvé en vérifiant que `bulwark` se déclenche
      vraiment : le boss spawnait dans un anneau trop serré pour jamais
      croiser sa garnison — corrigé (même zone de spawn que la garnison).
      **Pas encore vérifié visuellement** : le badge "⚔️ BOSS"/"💀
      MÉGA-BOSS" dans le titre du combat, et la taille visuelle plus grande
      des boss, n'ont pas été vus à l'œil. Les 9 boss réutilisent des
      sprites de DEFENDERS existants (pas de sprite dédié pour l'instant).
- [ ] **Kits de combat (héros ET troupes)** — gros chantier gameplay, tout
      vérifié fonctionnellement mais **jamais vu à l'œil en jeu** :
      - **Héros** : 1 passif + 2 compétences actives chacun (cooldowns
        indépendants, cast automatique, `abilityHaste` enfin branché). Les
        **auras d'armée sont supprimées** (demande de Valentin) : un héros ne
        buffe plus passivement les troupes. Passifs de Vex'ira (`phylactery`
        — renaît une fois par combat) et Baalgor (`devour` — cumuls de PV/dégâts
        SANS PLAFOND) refaits pour être moins génériques, inspirés de LoL.
      - **Troupes** : 1 passif chacune, dont ~40% de SYNERGIES qui profitent
        aux autres unités (Orc = armure aux alliés, Nécromancien = ses cibles
        prennent +15% de dégâts de toute l'armée, Golem = encaisse à la place
        des alliés, Démon = -25% armure/RM aux défenseurs autour). C'est ce
        qui fait qu'une composition vaut plus que la somme de ses unités.
      - Vérifié : build, simulation (301, 12.5%, 42.5s — aucune régression),
        `spot` toutes routes en victoire, et surtout un script qui prouve que
        **les 12 passifs de troupes + les 2 nouveaux passifs de héros se
        déclenchent réellement** en combat, chiffres à l'appui.
      - **[BUG-7] et [BUG-8] trouvés et corrigés pendant ces vérifs** (voir
        BUGS.md) : compétences de zone jamais lancées par les héros à
        distance, et passif actif dès le déploiement jamais appliqué.
      - **À surveiller** : `devour` (Baalgor) est le premier effet du jeu
        SANS PLAFOND — voulu, mais à re-tester si les combats s'allongent en
        haut niveau. Toutes les valeurs (cooldowns, %, rayons) sont des
        premiers jets commentés dans `units.js`, à affiner en jouant.
- [ ] **Héros en étoiles fixes (4★/5★ + Constellation)** : implémenté et
      vérifié (build, simulation, script Node dédié). Répartition finale :
      **4★** Gragnok, Skarn, Ur'zog · **5★** Morgath, Vex'ira, Baalgor (3/3).
      Convention de nommage PixelLab confirmée par Valentin :
      `"<nom> - hero <N> etoiles"` (`CLAUDE.md`/`AGENTS.md` à jour).
- [ ] **Bannière héros repensée façon Genshin** : un tirage ne donne un héros
      que 20% du temps (15% un 4★ parmi les 3, 5% un 5★ parmi les 3) ; les
      80% restants tombent en Gemmes (10%), Cristaux d'XP (35%, nouvelle
      monnaie — voir plus bas), équipement épique/légendaire (10%/10%), ou
      composant d'item craftable tier 1/tier 2 (10%/5%). Table exacte fournie
      par Valentin. Vérifié : build, simulation d'équilibrage RAS, script
      Node dédié (2000 tirages, les 8 issues confirmées sans erreur, Or/XP
      combinés dépensés dans le bon ordre pour les upgrades).
      **Valeurs à considérer comme des premiers jets** (`HERO_BANNER_GEMS_
      REWARD`, `XP_ORB_TIERS` dans `economy.js`, commentés "à ajuster") — à
      jouer en vrai pour les calibrer.
      **Nouvelle monnaie "Cristaux d'XP"** (6e monnaie) : se dépense
      automatiquement AVANT l'Or pour améliorer troupes/héros, aucun autre
      usage. Obtenue en paliers discrets (T1/T2/T3 selon la progression),
      pas en flux continu comme l'Or.
      **Pas encore vérifié VISUELLEMENT** dans un vrai navigateur pour
      l'ensemble de la mécanique héros de cette session (le pane de test ne
      composite pas les frames dans cet environnement — voir JOURNAL.md) :
      reste à confirmer à l'oeil les tags 4★/5★, l'affichage "C{n}", les
      résultats de gacha (gemmes/XP/équipement/composants), et la nouvelle
      monnaie XP dans la barre du haut.
- [x] `START.bat` affiche correctement l'IP réseau locale (`192.168.1.27:5173`
      chez Valentin) — bug de détection corrigé et re-testé.
- [x] Serveur confirmé en écoute sur `0.0.0.0:5173` (toutes les interfaces),
      pas seulement localhost.
- [x] Pare-feu Windows : règle "Node.js JavaScript Runtime" autorise les
      connexions entrantes sur les profils Privé ET Public (le réseau
      Ethernet du PC est classé Public — vérifié que ça n'est pas bloquant).
- [x] **✅ TEST TÉLÉPHONE RÉUSSI (2026-08-23).** Valentin a ouvert
      `http://192.168.1.27:5173` depuis son téléphone sur le même WiFi : le
      jeu se charge et tourne. Aucun problème réseau (ni pare-feu, ni
      isolation d'appareils sur la box — les deux hypothèses redoutées).
      **Le rendu mobile, lui, était mauvais** : champ de bataille tassé en
      haut avec une grande bande noire morte dessous. Corrigé depuis
      (`fitCamera` mesure désormais les bandes du HUD au lieu de réserver un
      pourcentage calibré pour un écran PC, et les panneaux armée/héros
      occupent le bas de l'écran en bandeaux au lieu d'être simplement
      masqués) — voir JOURNAL.md. **Le correctif n'a PAS encore été revu sur
      le vrai téléphone**, c'est pourtant la seule vérification qui compte.
      ⚠️ **Limite à connaître** : il restera toujours du vide vertical sur
      téléphone — la grille est CARRÉE (44x44) et un écran de téléphone fait
      le double en hauteur, donc ~300px restent mathématiquement inoccupés
      une fois la carte cadrée à la largeur. Ce n'est pas un bug de cadrage.

## Décisions d'architecture à connaître avant de toucher au code

Voir [CLAUDE.md](../CLAUDE.md) pour le détail. En résumé :

1. `src/core/` n'importe jamais Phaser ni le DOM (permet de simuler en Node).
2. Le combat tourne en flottants relatifs (`1.0` = un défenseur standard du
   niveau), jamais en BigNum — les BigNum ne servent qu'aux monnaies/affichage.
3. Tout l'équilibrage vit dans `src/config/`, jamais en dur dans le code.
4. `POWER_GROWTH = 1.135` (dans `src/config/balance.js`) est LE bouton
   principal d'équilibrage.

## Fichiers clés pour reprendre le travail

| Besoin | Fichier |
|---|---|
| Comprendre le projet en entier | [README.md](../README.md) |
| Spec d'origine (demande de Valentin) | [SPECS.md](SPECS.md) |
| Ce qui reste à faire, avec effort estimé | [ROADMAP.md](ROADMAP.md) |
| Historique détaillé de chaque changement | [JOURNAL.md](JOURNAL.md) |
| Règles d'architecture non négociables | [../CLAUDE.md](../CLAUDE.md) ou [../AGENTS.md](../AGENTS.md) (identiques) |
| Lancer le jeu | double-clic `START.bat` (dossier racine) |
| Arrêter le jeu | double-clic `STOP.bat` (dossier racine) |
| Vérifier l'équilibrage après une modif | `node tools/simulate.js run 400` |
| Vérifier les sprites après une modif d'art | `node tools/spritesheet.js` puis regarder `docs/spritesheet.png` |

## ⚠️ Rappel pour toute IA qui lit ceci

Dès que tu fais un changement — même petit — ajoute une entrée dans
[JOURNAL.md](JOURNAL.md) et mets à jour ce fichier. Détail de la consigne
dans [../CLAUDE.md](../CLAUDE.md). Ne saute pas cette étape en pensant "je le
ferai à la fin" : la session peut s'arrêter sans prévenir.

## ⚠️ Animations des 12 troupes : mauvaises, cause connue, correctif chiffré

**Diagnostic fait le 2026-08-23, preuves à l'appui** (voir JOURNAL.md) : les
4 animations de chacune des 12 troupes ont été générées en **mode
`template`**, le plus bas niveau de qualité de PixelLab, avec **le même
`cross-punch` pour toutes** — le Sagittaire gobelin (un ARCHER) donne donc un
crochet du droit, le Nécromancien frappe au poing, la Harpie court à pied
malgré ses ailes. `ai_freedom` était à 0 (suivi rigide du template).

**Correctif** : regénérer en `mode="v3"` avec une `action_description` propre
à chaque unité. **~384 générations** sur les **1354 restantes** (budget
PixelLab **partagé avec Antigravity**, réinitialisé le 2026-09-21).
Recette pas-à-pas et descriptions suggérées pour les 12 unités :
[PIXELLAB_MODE_EMPLOI.md](PIXELLAB_MODE_EMPLOI.md) §8.
**Pas encore lancé — attend l'accord de Valentin.**

📘 **Nouveau : [PIXELLAB_MODE_EMPLOI.md](PIXELLAB_MODE_EMPLOI.md)** — manuel
complet du MCP PixelLab (tous les paramètres, coûts, limites de débit,
11 pièges, liste de contrôle). **Lecture obligatoire avant tout appel
`mcp__pixellab__*`**, câblée en tête de `CLAUDE.md` et `AGENTS.md`.

## Prochaine action suggérée

1. **Valentin teste la NAVIGATION TACTILE sur son téléphone** (nouvelle,
   jamais éprouvée au doigt — seule la logique a été mesurée) : glisser pour
   se déplacer, pincer à deux doigts pour zoomer, lancer le doigt pour que la
   carte continue sur sa lancée, double tape pour alterner entre « tout voir »
   et zoom rapproché. Vérifier aussi que le navigateur ne s'en mêle plus
   (le pincement ne doit PAS zoomer la page, et tirer vers le bas ne doit
   PAS recharger la partie).
2. Si le vide vertical restant gêne encore : épaissir les bandeaux mobiles
   (vraies cartes de troupes au lieu de pastilles) pour consommer l'espace.
   Rappel : le vide ne peut pas être supprimé complètement, la grille est
   carrée et l'écran deux fois plus haut que large.
3. Sinon, passer au contenu V1.1 (voir ROADMAP.md, « ordre de travail
   conseillé »). À noter : les planches PixelLab déjà générées pour l'UI
   contiennent un jeu de **boutons assortis non utilisés** — matériel déjà
   payé, prêt à habiller les boutons du jeu.
