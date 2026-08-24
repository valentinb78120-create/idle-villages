# Idle Villages — instructions projet (AGENTS.md)

> Miroir de CLAUDE.md, pour les IA qui lisent la convention AGENTS.md plutôt
> que le fichier propre à Claude Code. **Contenu identique — si tu modifies
> l'un, reporte le même changement dans l'autre.**

Jeu idle Phaser 3 + Vite. Spec d'origine : [docs/SPECS.md](docs/SPECS.md).
Vue d'ensemble, commandes et structure : [README.md](README.md).
Ce qui reste à faire : [docs/ROADMAP.md](docs/ROADMAP.md).

## ⚠️ Mémoire partagée entre IA — règle obligatoire, avant tout le reste

**Ce projet est travaillé par plusieurs IA différentes dans le temps**
(Claude aujourd'hui, potentiellement une autre IA demain si Valentin change
d'outil ou n'a plus de crédit sur celui-ci). Aucune IA n'a de mémoire d'une
session à l'autre — ces fichiers SONT la mémoire du projet. Sans eux, chaque
IA repart de zéro et refait les erreurs déjà corrigées.

**Avant de commencer à travailler**, lis dans cet ordre :
1. [docs/STATUS.md](docs/STATUS.md) — où en est le projet MAINTENANT
2. [docs/JOURNAL.md](docs/JOURNAL.md) — au moins les 3-4 dernières entrées,
   pour comprendre ce qui vient d'être fait et pourquoi
3. [docs/BUGS.md](docs/BUGS.md) — bugs déjà trouvés et LEUR RÈGLE DE
   PRÉVENTION généralisée. Obligatoire avant de toucher au pathfinding, à la
   géométrie de grille, ou à un élément DOM habillé d'une image PixelLab —
   des classes d'erreurs précises y sont documentées, pas juste "ça a planté".
4. Ce fichier (règles d'architecture, ci-dessous)

**Dès qu'un changement est fait — livré, testé ou non — même petit :**
1. Ajoute une entrée en haut de [docs/JOURNAL.md](docs/JOURNAL.md) (format
   expliqué en tête de ce fichier : quoi, fichiers touchés, comment c'est
   vérifié, ce qu'il reste à faire). Ne réécris jamais une entrée passée.
2. Mets à jour [docs/STATUS.md](docs/STATUS.md) pour que l'instantané reste
   exact (coche/décoche des cases, ajuste "prochaine action suggérée").
   **Si ton changement rend une affirmation précédente de STATUS.md fausse
   (redesign, algorithme remplacé...), corrige-la ou contredis-la
   explicitement — ne laisse jamais une vieille affirmation fausse traîner
   à côté de la nouvelle réalité (voir [BUG-3] dans docs/BUGS.md, ça a déjà
   induit en erreur une session).**
3. **Si le changement corrige un bug réel** (pas juste une feature) :
   ajoute aussi une entrée dans [docs/BUGS.md](docs/BUGS.md) avec la cause
   racine et une règle de prévention généralisable — pas juste "corrigé".

Ne remets jamais ça à "à la fin de la session" — une session peut s'arrêter
sans prévenir (crédits épuisés, coupure). L'entrée doit exister dès que le
changement existe. Documenter un échec ou un blocage compte aussi : "j'ai
essayé X, ça ne marche pas parce que Y" fait gagner du temps à la suivante.

Si tu es Claude Code, le même contenu existe dans [CLAUDE.md](CLAUDE.md)
(fichier propre à cet outil) — les deux fichiers doivent rester synchronisés.

## Règles à respecter dans ce projet

1. **`src/core/` ne doit JAMAIS importer Phaser ni toucher au DOM.**
   C'est ce qui permet à `tools/simulate.js` de rejouer des milliers de
   batailles en Node (équilibrage) et, plus tard, de revalider un combat côté
   serveur. Si un module de `core/` a besoin d'afficher quelque chose, il
   pousse un événement dans `combat.events` et la scène s'en occupe.

2. **Le combat n'utilise jamais de BigNum.**
   Toutes les PV/dégâts manipulés par `Combat.js` sont *relatifs* : `1.0` = un
   défenseur standard du niveau. La conversion se fait une seule fois, dans
   `GameState.unitPowerFactor()` / `LevelGen.combatStats()`. Les BigNum servent
   aux monnaies et à l'affichage. Ne pas casser cette règle : c'est ce qui tient
   les 60 fps avec 300 entités.

3. **Tout chiffre d'équilibrage vit dans `src/config/`**, jamais en dur dans le
   code, et chaque champ est commenté (ce qu'il fait, son unité, son effet).

4. **Après toute modification d'équilibrage**, relancer :
   `node tools/simulate.js run 400` et vérifier : progression **~315 niveaux**,
   taux de défaite **~11 %**, durée moyenne de combat 30-50 s.
   ⚠️ **La simulation a une variance naturelle de ±12 niveaux** d'un run à
   l'autre (aléatoire du gacha, du déploiement, des tirages de combat) : un
   écart inférieur à ça ne prouve RIEN. Lancer 2-3 fois avant de conclure
   qu'un changement a amélioré ou dégradé l'équilibrage.
   *(Repère précédent : ~300 niveaux / ~13 %. Il datait de l'époque où un
   seul héros était déployable ; le multi-héros rend le joueur légitimement
   plus fort — ce n'est pas une dérive à corriger.)*

5. **Après toute modification de `src/art/PixelArt.js`**, régénérer la planche :
   `node tools/spritesheet.js` puis regarder `docs/spritesheet.png`.

6. **Langue** : tout le code, les commentaires et l'UI sont en français.

7. **Les passifs et compétences doivent être ORIGINAUX, pas des
   multiplicateurs.** Référence assumée : **les passifs de League of
   Legends**. Un bon passif change la *façon de jouer* l'unité ; un mauvais
   ajoute juste un pourcentage.
   - ❌ à éviter : « +50% de dégâts contre les bâtiments », « +30% de dégâts
     sous 40% PV ». Ça se résume à un chiffre, c'est interchangeable d'une
     unité à l'autre et ça ne se remarque pas en jeu.
   - ✅ visé : Vex'ira `phylactery` (renaît une fois par combat, façon
     Anivia), Baalgor `devour` (cumuls de PV/dégâts SANS plafond, façon
     Festin de Cho'Gath), Golem `bulwark` (encaisse les dégâts à la place de
     ses alliés), Nécromancien `curse` (ses cibles subissent plus de dégâts
     de TOUTE l'armée).
   - **La puissance ET l'originalité montent avec la rareté** : une commune a
     droit à un effet simple, une légendaire doit changer la donne.
   - **Pour les troupes, viser des SYNERGIES** (effets qui profitent aux
     autres unités ou pénalisent l'ennemi pour tout le monde). Un passif qui
     n'affecte que son porteur crée de la diversité, pas des compositions :
     sans synergies, le joueur empile simplement les 3 meilleures unités.
   - S'inspirer de LoL est encouragé (Cho'Gath, Nasus, Anivia, Sion, Senna,
     Darius, Rammus...), en adaptant au format : ici tout est automatique,
     donc pas d'effet qui suppose une décision du joueur en plein combat.

8. **Vérifier qu'un passif/une compétence se DÉCLENCHE vraiment**, pas
   seulement que le code tourne sans erreur. Une condition de déclenchement
   jamais satisfaite ne produit ni erreur ni log — voir [BUG-7] et [BUG-8]
   dans [docs/BUGS.md](docs/BUGS.md), deux effets totalement inertes qui
   n'avaient déclenché aucun message. Méthode : un script Node qui joue un
   vrai combat et COMPTE les déclenchements, pour chaque unité porteuse.
   Attention aux faux négatifs dus au scénario de test (unité qui meurt
   avant d'agir, seuil de PV jamais atteint, héros qui n'attaque jamais
   parce que ses troupes finissent le travail) : c'est le test qu'il faut
   alors corriger, pas le code.

## PixelLab (MCP) — lire le mode d'emploi AVANT tout appel

**[docs/PIXELLAB_MODE_EMPLOI.md](docs/PIXELLAB_MODE_EMPLOI.md)** est le manuel
de référence : tous les paramètres de toutes les fonctions, les coûts, les
limites de débit et les pièges. **Obligatoire avant d'appeler un outil
`mcp__pixellab__*`.**

Les trois points qui coûtent le plus cher si on les ignore :
1. **Le budget est PARTAGÉ entre toutes les IA** (Claude, Antigravity…) et ne
   se recharge qu'une fois par mois. `get_balance` avant toute campagne.
   ⚠️ **Si le budget empêche une vraie montée en qualité, LE DIRE** :
   Valentin est prêt à passer au palier supérieur (~5000 générations) si une
   tâche le justifie. Ne jamais rabattre la qualité en silence pour tenir
   dans le budget — c'est ce qui a produit les animations ratées. Mais ne
   jamais présumer non plus : annoncer le coût, le laisser trancher.
2. **🚫 `mode="pro"` est à ÉVITER** (consigne de Valentin). Ce n'est pas la
   « version premium » : la doc de PixelLab dit elle-même que **`v3` rend
   généralement mieux que `pro` tout en coûtant moins**, et `pro` ignore
   `frame_count` (un sprite >64px n'y donne que 4 images). En plus il coûte
   **20-40 générations PAR DIRECTION** (jusqu'à 320 pour une animation 8
   directions). N'y recourir que pour un cas précis, coût annoncé et validé,
   et ne jamais passer `confirm_cost=true` au premier appel.
   ⚠️ Ne pas confondre avec les OUTILS nommés « pro » (`create_image_pro`,
   `create_tiles_pro`) — ce sont autre chose, et `create_image_pro` est même
   un très bon rapport qualité/prix (facturé par appel, rend jusqu'à 64
   propositions).
3. **Le mode `template` est le plus bas niveau de qualité** — c'est ce qui a
   produit les animations ratées des 12 troupes (un archer qui donne des
   coups de poing). Utiliser **`mode="v3"`** avec une `action_description`
   propre à chaque unité, et lister explicitement les 8 directions (v3
   n'anime que `south` par défaut).

## Charte graphique & Dimensions PixelLab (MCP)

**Ancrage** : la troupe de base fait **64×64 px** et c'est la référence de tout
le système. La case de grille vaut **32 px** (= troupe ÷ 2) — les troupes/héros
débordent volontairement de leur case (style Clash of Clans, plus de poids
visuel), alors que les murs/bâtiments remplissent leur case exactement (ce
sont des structures, pas des personnages). Toute génération d'asset via
PixelLab MCP DOIT respecter ces dimensions :

| Catégorie | Résolution | ×case (32px) | ×troupe (64px) | Empreinte grille | Détails |
|---|:---:|:---:|:---:|:---:|---|
| **Troupes du joueur** | **64×64 px** | ×2 | ×1 (référence) | 1×1 case (déborde) | 12 unités HD |
| **Défenseurs & Gardes** | **64×64 px** | ×2 | ×1 | 1×1 case (déborde) | Garde, Archer, Nain, Paladin, Mage... |
| **Villageois (fuyards)** | **64×64 px** | ×2 | ×1 | 1×1 case (déborde) | Civils non combattants |
| **Héros** | **96×96 px** | ×3 | ×1.5 | 1×1 case (déborde plus) | 6 héros majeurs. Même ratio ×3 que le donjon/boss, mais un personnage et un bâtiment ne se lisent pas pareil à l'œil — le héros reste bien identifiable comme "le plus gros perso à l'écran", voulu pour le repérer dans une mêlée à 300 troupes. |
| **Murs & Dalles de sol** | **32×32 px** | ×1 | ×0.5 | 1×1 case (exact) | Remparts, briques |
| **Maisons & Fermes** | **64×64 px** | ×2 | ×1 | 2×2 cases (exact) | Bâtiments civils |
| **Tourelles de défense** | **64×64 px** | ×2 | ×1 | 2×2 cases (exact) | Archers, Canon, Mage, Baliste |
| **Donjon central / Château** | **96×96 px** | ×3 | ×1.5 | 3×3 cases (exact) | Keep central |
| **Boss majeurs (paliers 100, futur)** | **96×96 px** | ×3 | ×1.5 | 3×3 cases (exact) | Titans de donjon |
| **Items LoL & Équipement** | **32×32 px** | — | — | Hors grille (icône UI) | 21 items + 5 pièces d'armure |
| **Icônes HUD & Monnaies** | **24×24 px** | — | — | Hors grille (icône UI) | Or, Matos, Villageois, Âmes, Gemmes |

**Code à jour au moment de brancher les premiers vrais assets** (voir
`docs/PIXELLAB_PROMPTS.md`, section dédiée) : `gameConfig.js` →
`grid.cellSize` 16→32, `renderer.heroScale` 2.5→**1** (le ratio ×3 est
maintenant dans la résolution du sprite lui-même — 96px÷32px de case — plus
besoin de le remultiplier au runtime, sinon le héros serait bien trop gros).

## Standards d'Animation & Orientations (Règles PixelLab)

1. **Génération complète de TOUTES les directions (8 directions)** :
   - ⚠️ **RÈGLE ABSOLUE POUR TOUTES LES IA** : Lors de la génération d'animations dans PixelLab, il faut **TOUJOURS animer TOUTES les directions du personnage** (les 8 directions pour un modèle 8-dir : `south`, `south-east`, `east`, `north-east`, `north`, `north-west`, `west`, `south-west`). **Ne JAMAIS restreindre à une seule direction.** Tous les côtés doivent être remplis dans PixelLab.

2. **Animation de déplacement unique (Style Clash of Clans)** :
   - Pas de séparation marche / course.
   - Une seule animation de déplacement universelle : **`move` (ou `walk`)** = foulée dynamique d'assaut / trot mi-marche mi-course (*combat jog*).

3. **Pack d'animations standard par personnage (4 états)** :
   - `idle` : Respiration / posture de garde
   - `move` : Trot d'assaut dynamique (mi-marche mi-course)
   - `attack` : Coup de mêlée / tir d'arc / lancer de sort
   - `death` : Effondrement au sol

## Convention de Nommage des Assets PixelLab

Tous les assets créés dans PixelLab (personnages, héros, bâtiments...) DOIVENT suivre rigoureusement la convention suivante :

`"<nom> - <type> <rarete>"`

- **Types valides** : `troop`, `hero`, `defenseur`, `villageois`, `batiment`, `item`
- **Raretés valides (troop/defenseur/villageois/item)** : `commun`, `RARE`, `epique`, `legendaire` (omis si non applicable)
- **Héros — convention différente** : pas de rareté commun/RARE/epique/legendaire.
  Les héros utilisent un système d'étoiles fixe façon Genshin (voir
  `src/config/units.js`, `HERO_STAR_TIERS` : `fourStar`/`fiveStar`) →
  `"<nom> - hero <N> etoiles"` avec N = `4` ou `5`.

**Exemples de référence :**
- `goblin - troop commun`
- `Sagittaire gobelin - troop RARE`
- `Ogre briseur - troop epique`
- `demon - troop legendaire`
- `Gragnok - hero 4 etoiles`
- `Morgath le Nécromant - hero 5 etoiles`
- `Tour d'archers - batiment`

## Pièges connus

- `Phaser.Scale.RESIZE` mesure le conteneur parent : si le CSS n'est pas encore
  appliqué, le canvas fait 0×0 et WebGL plante (« Framebuffer Incomplete
  Attachment »). On utilise donc `Scale.NONE` + un `resize` manuel dans
  `main.js`. Ne pas « simplifier » ça.
- Les textures de bâtiments dépendent du thème du palier : leurs clés portent un
  suffixe `_t<palier>` (`ensureThemeTextures` dans `BootScene.js`).
- La graine d'un niveau est déterministe (`RNG.levelSeed`) : un même niveau doit
  toujours regénérer le même village. Ne pas y introduire `Math.random()`.

Liste complète et détaillée des bugs déjà rencontrés (cause racine + règle de
prévention pour chacun) : **[docs/BUGS.md](docs/BUGS.md)**.
