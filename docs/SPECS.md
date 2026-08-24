# Idle Game — Specs V1 (concept complet)

## Pitch
Idle mobile+PC type "Clash of Clans en solo idle". Le joueur attaque des villages/villes/donjons en séquence (niveau 1, 2, 3...), armée + héros visibles combattant en temps réel, façon replay CoC. Gacha pour débloquer troupes/héros/équipement.

## Tech stack
- **Frontend/jeu** : Phaser.js (JS, réutilise stack habituel du dev)
- **Export mobile/PC** : Capacitor (wrap web → .apk/.aab Android, .ipa iOS, publiable stores normalement)
- **Backend (optionnel V1)** : FastAPI (comptes, sauvegarde cloud, anti-triche) — indépendant du store, communique via API
- **Big numbers** : lib type `break_infinity.js` obligatoire dès que scaling NG+ dépasse limite float JS (~2^53)

## Direction artistique
- Pixel art petit format très détaillé, référence **Fort King God** (sprites combat pixel, PAS de portraits illustrés grand format)
- Héros = 2.5x taille des troupes (différenciation visuelle), taille de l'arme du héros scale avec les améliorations
- Échelle générale (proportions bâtiments/troupes) calquée sur Clash of Clans
- Villages/villes structurés en grille façon CoC

## Boucle de jeu — 3 routes parallèles
Structure séquentielle (niveau 1, 2, 3... jusqu'à 1000), même rythme/difficulté sur les 3 routes. Chaque route donne toutes les ressources (sauf gemmes) mais avec un bonus dominant :

1. **Villes** (route principale)
   - Bonus dominant : Or
   - Seule route qui débloque du nouveau contenu/systèmes de jeu
   - Seule route qui donne des Âmes de Héros (monnaie la plus rare)
2. **Villages** (route secondaire)
   - Bonus dominant : Villageois
3. **Donjons** (route secondaire)
   - Bonus dominant : Matos équipement

### Victoire / défaite
- Victoire = plus rien ne reste debout dans la ville (destruction totale, façon CoC)
- Défaite = plus aucune troupe/héros restant → retour au niveau précédent de la route, reste bloqué dessus jusqu'à clic manuel pour retenter

### Modes
- Manuel (joueur déclenche/participe)
- Auto (relance automatique)

## Composition armée
- Départ : 1 héros + 10 troupes (exemple, évolutif)
- Combat visuel temps réel (unités se déplacent et combattent à l'écran, pas de calcul caché)
- Pathfinding troupes sur grille (A* ou équivalent)
- Ciblage IA défenseurs : cible le plus proche

## Villages "immersifs" (différenciateur clé)
- **Soldats/gardes** — unités mobiles avec IA active (attaquent, se déplacent vers la menace)
- **Villageois** — pas combattants, fuient/paniquent visuellement (ambiance), donnent la monnaie "Villageois" quand éliminés
- **Défenses fixes** — tourelles, murs (destruction façon CoC)
- **Feature future (pas V1)** : remparts montables — soldats défenseurs peuvent monter dessus pour tirer, prévu comme mécanique de difficulté ajoutée plus tard

## Système de progression — Niveaux 1 à 1000
- Difficulté augmente en continu, mais saut fort tous les 50 niveaux (nouveau palier majeur = nouvelles défenses, nouveau thème visuel de village)
- ~20 layouts de base uniques à designer (un par palier de 50), variantes intermédiaires = scaling de stats sur la même structure (pas de nouveau layout dessiné à la main)

## Prestige — NG+ façon Souls
- À niveau 1000 : le joueur peut farmer sur place, ou lancer un NG+
- NG+ = retour niveau 1, garde tous les boosts permanents, l'ordre de grandeur des nombres change (objectif visuel façon Cookie Clicker — duodécillions etc.)
- Pas de prestige classique avec reset de collection (héros/troupes/équipement gacha restent acquis)

## Système de monnaies (5)
| Monnaie | Source principale | Usage |
|---|---|---|
| Or | Toutes routes (dominant sur Villes) | Upgrade troupes/héros + améliorations globales (ex. taille max armée) |
| Matos équipement | Toutes routes (dominant sur Donjons) | Gacha/forge équipement |
| Villageois | Toutes routes (dominant sur Villages) | Gacha troupes |
| Âme de Héros | Villes uniquement | Gacha héros (monnaie la plus rare) |
| Gemmes | Achat/drop rare | Monnaie premium universelle, substituable à toutes les autres |

## Système de stats — Full League of Legends dès V1
Toutes les stats LoL actives dès le niveau 1 pour tous les personnages (pas de déblocage progressif) :
- AD (attaque physique), AP (attaque magique)
- Armure, Résistance magique
- PV
- Critique %, dégâts critiques
- Vol de vie, omnivamp
- Accélération de compétence
- Vitesse d'attaque
- Pénétration (armure/magique)
- etc. (stack complet LoL)

### Règle de scaling — clé pour l'équilibrage
- **Seuls PV et dégâts (AD/AP) scalent à l'infini** avec le niveau (nécessite big number lib)
- **Toutes les autres stats restent plafonnées** (armure, RM, crit, vol de vie, etc. gardent des valeurs bornées façon LoL classique, même à très haut niveau ex. 30000)
- Formule de réduction universelle, indépendante du niveau : `Réduction% = Stat/(Stat+100)` — ex. 300 armure = 75% réduction de dégâts physiques, peu importe le niveau
- Pénétration (flat ou %) s'applique selon la même logique avant calcul de réduction

## Équipement héros — 2 couches distinctes (10 slots total)
- **5 slots équipement** — structure façon Fort King God (anneaux, bracelets, amulettes...), stats brutes/passives, upgrade niveau par pièce, forgé avec Matos équipement
- **5 slots items** — façon LoL, effets passifs actifs, craft progressif. V1 : partir des items de base LoL simplifiés (ex. Tome d'amplification +AP, Épée longue +AD, Bouclier en cuir naissant +Armure...), pas de portage complet de l'arbre LoL

## Bestiaire
- **Camp du joueur** (méchants classiques fantasy) : gobelins, orcs, squelettes, goules, etc.
- **Camp adverse** (défenseurs villages/villes/donjons, gentils classiques fantasy) : humains, elfes, nains, etc.

## Points encore ouverts / à trancher en développant
- Formules exactes de scaling PV/dégâts par niveau (courbe précise)
- Détail stats/forge précis des 5 slots équipement (référence Fort King God à approfondir)
- Liste exacte des items de base à porter depuis LoL et leurs passifs
- Thème visuel par palier de 50 (progression esthétique village → forteresse → citadelle...)
- Structure exacte du générateur de niveaux intermédiaires (variation de layout dans un palier de 50)
- Monétisation : pub rewarded + IAP (packs gemmes, cosmétiques) — jamais pay-to-win pur
