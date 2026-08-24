# Idle Villages — V1

> 🚧 **Projet perso en développement actif.** Le cœur de jeu (combat, progression,
> gacha, équipement) est jouable, le reste (backend multi-appareil, export mobile
> finalisé) est en cours — voir [docs/ROADMAP.md](docs/ROADMAP.md) pour l'état exact.

Idle mobile+PC type « Clash of Clans en solo ». Le joueur attaque des villages,
villes et donjons en séquence (niveau 1 → 1000, puis NG+). Armée + héros
visibles qui combattent en temps réel, pathfinding sur grille, gacha,
équipement, grands nombres (duodécillions).

**Stack** : Phaser 3.90 + Vite 7 (JS pur, aucun asset externe — tous les sprites
sont dessinés en pixel art procédural au démarrage). Export mobile via Capacitor.

---

## Démarrage rapide

```bash
npm install
```

```bash
npm run dev
```

Puis ouvrir http://localhost:5173.

| Commande | Effet |
|---|---|
| `npm run dev` | serveur de dev avec rechargement à chaud |
| `npm run build` | build de production dans `dist/` |
| `npm run preview` | sert le build de production en local |
| `node tools/simulate.js run 400` | rejoue 400 batailles automatiquement (équilibrage) |
| `node tools/simulate.js spot` | teste des combats isolés à des niveaux clés |
| `node tools/spritesheet.js` | exporte tous les sprites dans `docs/spritesheet.png` |

Options d'URL utiles :

- `?renderer=canvas` force le rendu Canvas 2D (si le WebGL de l'appareil est cassé)
- `?renderer=webgl` force le WebGL

Debug console : `state` (l'état de la partie) et `game` (l'instance Phaser) sont
exposés sur `window`. Exemple : `state.resources.gold.toString()`.

---

## Ce qui est implémenté (spec V1)

| Élément de la spec | État |
|---|---|
| 3 routes parallèles (Villes / Villages / Donjons) | ✅ avec bonus dominants et densités différentes |
| Niveaux 1 → 1000, palier tous les 50 | ✅ 20 thèmes visuels, 6 styles de plan |
| Victoire = destruction totale / défaite = armée anéantie | ✅ retour au niveau précédent + blocage jusqu'au clic manuel |
| Modes manuel et auto | ✅ + vitesse x1 / x2 / x4 + gains hors-ligne |
| Combat visuel temps réel, pathfinding A* | ✅ murs « cassables » façon CoC |
| Villages immersifs (gardes, villageois qui fuient, défenses fixes) | ✅ |
| Stats complètes façon LoL | ✅ voir `src/config/balance.js` (STAT_CAPS) |
| Seuls PV et dégâts scalent, réduction `stat/(stat+100)` | ✅ |
| 5 monnaies | ✅ Or, Matos, Villageois, Âmes de Héros, Gemmes |
| Gacha troupes / héros / équipement (+ pitié, doublons → étoiles) | ✅ |
| Équipement héros : 5 slots pièces + 5 slots items LoL | ✅ 9 items de base + 9 tier 2 + 3 tier 3 avec passifs |
| Big numbers | ✅ `src/core/BigNum.js` (mantisse + exposant, façon break_infinity) |
| NG+ façon Souls | ✅ conserve tout, ×10⁶ d'inflation + 30 % de puissance permanente |
| Héros 2.5× la taille des troupes | ✅ |
| Pixel art petit format | ✅ généré par code (`src/art/PixelArt.js`) |

Reste à faire : voir [docs/ROADMAP.md](docs/ROADMAP.md).

---

## Reprendre le travail (mémoire partagée entre IA)

Ce projet est conçu pour être repris par n'importe quelle IA (Claude ou autre)
sans perte de contexte d'une session à l'autre :

- **[docs/STATUS.md](docs/STATUS.md)** — instantané de l'état actuel, à lire en premier
- **[docs/JOURNAL.md](docs/JOURNAL.md)** — historique détaillé de chaque changement
- **[docs/BUGS.md](docs/BUGS.md)** — bugs déjà trouvés, cause racine, et règle
  de prévention pour ne pas refaire la même classe d'erreur
- **[CLAUDE.md](CLAUDE.md)** / **[AGENTS.md](AGENTS.md)** — règles d'architecture
  et consigne obligatoire de mise à jour de ces trois fichiers après chaque tâche

---

## Démarrer/arrêter en un clic

- `START.bat` (double-clic) : installe les dépendances si besoin, démarre le
  serveur, ouvre le jeu dans le navigateur, affiche l'adresse réseau locale
  pour tester depuis un téléphone (même WiFi).
- `STOP.bat` (double-clic) : arrête le serveur proprement.

---

## Structure du projet

```
src/
  main.js                 point d'entrée : Phaser + UI + enchaînement des batailles
  config/                 TOUT l'équilibrage et le contenu (fichiers très commentés)
    gameConfig.js         grille, rendu, vitesse de simulation, sauvegarde
    balance.js            courbes de puissance, caps de stats, formules  ← le fichier clé
    units.js              troupes, héros, défenseurs, bâtiments (le bestiaire)
    routes.js             les 3 routes + les 20 paliers visuels
    economy.js            monnaies, gacha, améliorations globales, idle
    items.js              5 slots d'équipement + 5 slots d'items LoL
  core/                   logique pure, testable sans navigateur
    BigNum.js             grands nombres
    Stats.js              bloc de stats LoL + calcul de dégâts
    Entity.js             une unité / un bâtiment en combat
    Pathfinding.js        grille + A* avec murs cassables
    LevelGen.js           générateur de villages déterministe
    Combat.js             moteur de bataille temps réel
    GameState.js          progression, ressources, armée, gacha, sauvegarde
    Save.js               localStorage + export/import
    RNG.js                aléatoire déterministe (mulberry32)
  art/PixelArt.js         dessin procédural de tous les sprites
  scenes/                 BootScene (textures) + BattleScene (rendu du combat)
  ui/                     UI.js (HUD et menus en DOM) + styles.css
tools/
  simulate.js             banc d'essai d'équilibrage en ligne de commande
  spritesheet.js          export PNG de tous les sprites (mini-canvas maison)
```

**Principe d'architecture** : `core/` ne connaît ni Phaser ni le DOM. C'est ce
qui permet de simuler des milliers de batailles en Node pour équilibrer le jeu
(`tools/simulate.js`) et, plus tard, de faire tourner la même logique côté
serveur pour l'anti-triche.

---

## Les 3 boutons d'équilibrage à connaître

Tout est dans `src/config/balance.js` :

| Constante | Effet |
|---|---|
| `POWER_GROWTH` (1.135) | croissance de puissance par niveau. Pilote les ennemis, les troupes, les coûts ET les récompenses en même temps : le jeu reste auto-équilibré quoi qu'il arrive. |
| `TIER_JUMP` (2.2) | le « mur » tous les 50 niveaux. Plus haut = plus de farm à chaque palier. |
| `levelReward` (×2.2) | générosité. Plus haut = progression plus rapide. |

Après toute modification, relancer :

```bash
node tools/simulate.js run 400
```

Repères actuels (robot qui joue « correctement », sans équipement ni étoiles) :
niveau ~300 en 400 batailles (≈5 h de jeu simulé), ~13 % de défaites,
combat moyen 47 s.
Un vrai joueur avec équipement, items et étoiles est nettement au-dessus.

---

## Export mobile (Capacitor)

Le projet est prêt (chemins relatifs dans `vite.config.js`, `capacitor.config.json`
fourni). Il faut Android Studio (et Xcode pour iOS) :

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
```

```bash
npm run build && npx cap add android && npx cap sync
```

```bash
npx cap open android
```

Ensuite, build du `.apk`/`.aab` depuis Android Studio comme n'importe quel projet.

---

## Sauvegarde

100 % locale (`localStorage`), automatique toutes les 15 s et à chaque passage en
arrière-plan. Export/import par code base64 dans l'onglet Options.
Le backend FastAPI prévu dans la spec viendra se brancher dans `src/core/Save.js`
(même objet JSON, juste un push/pull en plus).
