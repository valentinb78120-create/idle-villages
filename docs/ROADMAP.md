# Roadmap — ce qui reste après la V1

État au 21/08/2026. La V1 jouable est complète (voir le tableau du README) ;
ce document liste ce qui n'est PAS fait, avec le niveau d'effort estimé et
l'endroit exact du code où ça se branche.

---

## 1. Points laissés ouverts par la spec, tranchés en V1

Ces choix sont modifiables : ils sont tous isolés dans `src/config/`.

| Point ouvert (spec) | Choix fait en V1 | Où le changer |
|---|---|---|
| Formules exactes de scaling PV/dégâts | `POWER_GROWTH = 1.135` par niveau + `TIER_JUMP = 2.2` tous les 50 | `config/balance.js` |
| Stats/forge des 5 pièces d'équipement | 1 stat principale par slot + 0 à 3 stats secondaires selon la rareté, +15 %/niveau | `config/items.js` (`GEAR_STAT_POOL`) |
| Liste des items LoL à porter | 9 composants + 9 items complets + 3 légendaires, 6 passifs gérés par le moteur | `config/items.js` (`ITEMS`) |
| Thème visuel par palier de 50 | 20 thèmes (Hameau → Dernier Rempart) avec palette + style de plan | `config/routes.js` (`TIERS`) |
| Générateur de niveaux intermédiaires | même style de plan dans un palier, densité qui monte avec la progression, graine déterministe | `core/LevelGen.js` |
| Monétisation | gemmes uniquement, convertibles, jamais de puissance directe | `config/economy.js` (`GEMS`) |

---

## 2. Fonctionnalités prévues mais pas encore faites

> **⚠️ Corrigé le 2026-08-22** : deux entrées de cette section ont été
> réalisées depuis la dernière relecture de ce fichier — voir
> [JOURNAL.md](JOURNAL.md) pour le détail. Ne pas laisser une roadmap
> obsolète faire perdre du temps à la prochaine IA (même règle que
> [BUG-3] pour STATUS.md).

### Gameplay

- ~~**Compétences actives des héros**~~ **FAIT** (2026-08-22) : chaque héros a
  1 passif + 2 compétences actives (cooldowns indépendants, cast automatique,
  `abilityHaste` branché). Les auras d'armée des héros ont été SUPPRIMÉES au
  passage (décision de Valentin) — un héros ne buffe plus les troupes, il a
  son propre kit. Voir `config/units.js` (`HEROES[i].passive`/`.abilities`)
  et `core/Combat.js`.
- ~~**Boss tous les 100 niveaux**~~ **FAIT, et élargi** (2026-08-22) : 3 crans
  au lieu d'1 seul — mini-boss/10 niveaux, boss/25, méga-boss/100 (demande de
  Valentin, pas juste l'idée d'origine). Voir `config/units.js` (`BOSSES`,
  `bossTierForLevel`) et `core/LevelGen.js`.
- **Remparts montables** (explicitement « pas V1 » dans la spec) : les défenseurs
  montent sur les murs pour tirer. Prévoir un champ `mountable` sur `BUILDINGS.wall`
  et un état `onWall` dans `Entity` ; le pathfinding doit autoriser la case de mur
  aux défenseurs. Effort : moyen.
- **Placement manuel des troupes** avant l'assaut (façon CoC) : aujourd'hui le
  déploiement est automatique en arc de cercle (`Combat._deploy`). Effort : moyen
  (surtout de l'UI tactile).
- ~~**Plusieurs héros déployés**~~ **FAIT** (2026-08-22) : jusqu'à 5,
  emplacements débloqués par progression (`ARMY.heroSlotUnlocks`). Chaque
  héros a son propre équipement et ses propres items (3 slots), et les
  passifs/compétences de tous les héros déployés se cumulent librement.
  **Leçon d'équilibrage à retenir** (détail dans JOURNAL.md) : il a fallu
  séparer les budgets (héros = Cristaux d'XP, troupes = Or) ET rendre le
  gain d'XP proportionnel au nombre de héros. Sans ça, déployer un héros de
  plus RALENTISSAIT la progression — la puissance croissant de façon
  exponentielle avec le niveau, répartir un budget fixe entre plusieurs
  unités est toujours perdant. À garder en tête pour toute future mécanique
  qui répartit des ressources entre plusieurs entités.

### Contenu

- Plus de troupes/héros (le gacha en a 12 + 6 ; viser 25 + 12).
- Deuxième palette d'items LoL (soins, boucliers, réductions de dégâts).
- Variantes de défenses par palier (tour à foudre, tour d'inferno...).

### Technique

- ~~**Backend FastAPI**~~ **FAIT** (2026-08-22) : comptes, sauvegarde cloud,
  détection de conflit multi-appareils, contrôles de plausibilité. Voir
  `server/` et son README. **⚠️ Corrigé le 2026-08-23** : l'écran de
  connexion EST intégré (panneau Options → section « Compte cloud »,
  identifiant/mot de passe, connexion/inscription) — vérifié visuellement en
  navigateur réel, voir STATUS.md/JOURNAL.md. Ce qui reste non vérifié : un
  aller-retour complet avec le serveur `server/` réellement lancé (créer
  compte → envoyer → recharger → récupérer). **Une réserve reste valable** :
  l'anti-triche
  vérifie la PLAUSIBILITÉ, il ne rejoue PAS le combat. Le rejeu reste
  possible mais **surtout pas en réimplémentant le moteur en Python** (deux
  moteurs qui divergent = des joueurs honnêtes rejetés) : il faudrait appeler
  le moteur JS existant en sous-processus, comme le fait `tools/simulate.js`.
  Ça n'a de sens que le jour où un classement/compétitif existera.
- **Son** : aucun son en V1 (`settings.sound` existe mais n'est pas branché).
- **Pubs rewarded + IAP** : plugins Capacitor à ajouter au moment du build store.
- **Tests automatisés** : `tools/simulate.js` sert de test d'intégration mais il
  n'y a pas de tests unitaires (BigNum et Stats seraient les premiers à couvrir).

---

## 3. Dettes techniques connues

| Sujet | Détail | Gravité |
|---|---|---|
| Rendu des grandes batailles | scénario de fin de partie visé par Valentin : 5 héros + 300 troupes contre ~200 défenseurs + bâtiments + défenses (canons, tours...) + villageois + ~270 murs (palier 20) — jusqu'à ~900 entités simultanées. Voir la section dédiée ci-dessous : plan d'optimisation priorisé. | moyenne |
| Ciblage O(n²) | `Combat._nearest` parcourt toutes les cibles. Atténué par `retargetIntervalSeconds` (0.5 s). Une grille spatiale serait le prochain gain si ça devient un problème mesuré (pas encore le cas). | faible |
| UI reconstruite en entier | `UI.js` re-rend le panneau ouvert à chaque changement d'état. Suffisant pour des listes de quelques dizaines de lignes. | faible |
| Pas de migration de sauvegarde | `Save.migrate()` est un squelette vide : à remplir dès le premier changement cassant du format. | à surveiller |
| Équilibrage haut niveau | vérifié jusqu'au niveau ~640 par simulation ; au-delà, les combats s'allongent (60-90 s). Surveiller `timeLimitSeconds`. | moyenne |

### Rendu à grande échelle (jusqu'à ~900 entités) — plan priorisé

Scénario de fin de partie visé par Valentin : **5 héros + 300 troupes**
contre **~200 défenseurs**, les bâtiments, les défenses (canons, tours
d'archers/mage, balistes...) et les villageois, plus les ~270 murs des
hauts paliers. Total possible de l'ordre de **~900 entités simultanées**
(300 attaquants + 5 héros + 200 défenseurs + villageois + ~340 structures).
Le vrai coût n'est PAS le calcul JS par entité (900 itérations/frame, largement dans les
capacités d'un moteur JS moderne) mais le **nombre d'objets de rendu**
(appels de dessin GPU) et le **churn mémoire** (créer/détruire des centaines
d'objets à chaque bataille, plusieurs fois par minute en mode auto).

1. **[FAIT le 2026-08-21]** Ombres au sol : chaque unité avait SA PROPRE
   sprite d'ombre (`fx_shadow`), doublant le nombre d'objets de rendu pour
   rien (300 troupes = 300 sprites d'ombre en plus). Remplacé par un seul
   `Graphics` partagé (`gfxShadows`), même pattern que les barres de vie
   (`gfxBars`) qui étaient déjà bien conçues ainsi. Zéro changement visuel,
   testé en navigateur et par simulation.
2. **Pooling des sprites d'entité** : `clearBattle()` détruit tous les
   objets Phaser à chaque fin de combat, `createSprite()` les recrée tous au
   suivant. En mode auto (dizaines de combats/minute), ça fait beaucoup de
   création/destruction d'objets GPU — source probable de saccades au
   démarrage/fin de chaque combat, surtout sur mobile où le GC coûte plus
   cher. Fix : garder un pool réutilisable d'Image, repositionner/retexturer
   au lieu de détruire+recréer. Effort moyen, gain surtout sensible en mode
   auto prolongé.
3. **Atlas de textures** : une fois le roster PixelLab complet (~50 sprites
   individuels), les packer en un seul atlas (spritesheet + JSON de frames)
   plutôt que charger 50 PNG séparés. Réduit le nombre de bascules de
   texture pendant le rendu (chaque bascule casse le batching WebGL) et la
   mémoire GPU dupliquée. PixelLab ne fait pas ça pour toi : c'est une étape
   de build à ajouter (un outil similaire à `tools/spritesheet.js` mais qui
   produit un atlas chargeable par Phaser, pas juste une planche de contrôle
   visuelle). Pas la peine avant d'avoir le roster complet.
4. **Cap sur les particules de mort** : `spawnParticles` crée 5-10 sprites
   éphémères par mort. Une zone (sort de zone, canon) peut tuer 10-20 unités
   d'un coup = 100-200 particules créées dans la même frame. Petit plafond
   global (façon `maxDamageNumbers` qui existe déjà pour les nombres de
   dégâts) éviterait les pics. Effort faible, à faire si ça se voit en test.
5. **Grille spatiale pour le ciblage** — déjà listé plus haut, seulement si
   `_nearest` devient mesurablement un problème (pas le cas aujourd'hui,
   `retargetIntervalSeconds` limite déjà la fréquence des recherches).

Priorité : 1 fait, 2 avant de tester sérieusement le mode auto sur mobile,
3 seulement une fois le roster d'assets complet, 4-5 seulement si un test
réel montre un ralentissement (ne pas optimiser à l'aveugle).

---

## 4. Ordre de travail conseillé pour la V1.1

> **⚠️ Corrigé le 2026-08-23** : cette liste datait d'avant plusieurs gros
> chantiers déjà livrés depuis — les items 2 et 3 d'origine (boss tous les
> 100 niveaux, compétences actives de héros) sont **FAITS**, voir section 2
> plus haut et JOURNAL.md. Le test téléphone réel a aussi eu lieu (réussi).
> Liste refaite ci-dessous avec ce qui reste réellement.

1. ~~Boss tous les 100 niveaux~~ **FAIT**, ~~Compétences actives de héros~~
   **FAIT** — voir section 2.
2. ~~Test sur vrai téléphone~~ **FAIT (2026-08-23), réussi.** Cadrage caméra
   mobile corrigé et navigation tactile (façon CoC) réécrite dans la foulée —
   cette dernière reste à éprouver au doigt par Valentin (voir STATUS.md).
3. Son + retours haptiques (impact ressenti immédiat, effort faible,
   `settings.sound` existe déjà mais rien n'est branché).
4. Plus de contenu gacha (12→25 troupes, 6→12 héros) ou remparts
   montables/placement manuel des troupes (voir section 2, Gameplay) — au
   choix de Valentin selon l'envie du moment.
5. Optimisation du rendu des murs, si un vrai ralentissement est constaté
   (ne pas optimiser à l'aveugle — voir section 3).
5. Backend FastAPI si le jeu part en production.
