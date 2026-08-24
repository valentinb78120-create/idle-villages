# Prompts PixelLab — tous les assets à générer

> **Usage** : Valentin génère ces assets lui-même dans l'interface web PixelLab
> (pixellab.ai), à son rythme. Une fois les sprites statiques validés, il
> demandera à une IA de faire les **animations** (idle/move/attack/death) via
> le MCP PixelLab, qui a besoin d'un `character_id` — donc génère bien ces
> personnages avec l'outil **Character** (pas Image simple), même si on
> n'utilise qu'une seule direction en jeu (voir réglages ci-dessous).
>
> Cases à cocher pour suivre l'avancement — coche au fur et à mesure. Une IA
> qui reprend ce fichier plus tard doit voir d'un coup d'œil ce qui est fait.
>
> **Rappel important sur les coûts** : le compte PixelLab est **partagé**
> entre Claude Code et Antigravity (voir `docs/STATUS.md`) — vérifie le solde
> restant avant une grosse session de génération. Le mode "standard" (1
> génération/personnage) est largement suffisant en V1 ; réserve "pro"/"v3"
> (20-40 générations) aux cas où le rendu standard déçoit vraiment.

---

## Réglages communs — PERSONNAGES (troupes, héros, défenseurs, villageois)

À appliquer à **chaque** personnage ci-dessous (les noms de champs peuvent
varier légèrement dans l'UI web vs l'API, mais représentent les mêmes options) :

| Réglage | Valeur | Pourquoi |
|---|---|---|
| Type de génération | **Character** (pas Image/Object) | Nécessaire pour pouvoir animer ensuite (`animate_character` a besoin d'un `character_id`) |
| Vue (View) | **Low top-down** (~20° du dessus) | Vue 3/4 classique RPG, celle utilisée par tout le reste du jeu |
| Directions | **8 directions** | Coûte le même prix qu'1 seule direction en mode standard (1 génération). On ne UTILISERA que la direction **Sud-Est** en jeu (flip horizontal automatique pour aller à gauche — voir charte d'orientation dans `CLAUDE.md`), mais générer les 8 permet d'animer proprement plus tard. |
| Contour (Outline) | **Single color black outline** | Cohérent avec les sprites déjà en jeu (silhouette lisible sur fond de jeu) |
| Détail (Detail) | **High detail** | Densité de détails façon King God Castle demandée dans la spec |
| Ombrage (Shading) | **Basic shading** | Reste lisible/plat, évite un ombrage trop lourd qui casse le style |
| Mode | **Standard** (1 génération) | Suffisant en V1 ; passer en "pro"/"v3" seulement si le rendu déçoit |
| Taille (Size) | **voir tableau par catégorie ci-dessous** | Charte figée dans `CLAUDE.md` — respecter exactement pour la cohérence de grille |

**Taille par catégorie** (rappel de la charte, `CLAUDE.md`) :
- Troupes, défenseurs, villageois → **64×64 px**
- Héros → **96×96 px** (même résolution que le donjon/boss — c'est voulu,
  le héros doit rester le plus gros personnage visible même au milieu de
  300 troupes)
- Boss (palier 100, optionnel/futur — voir tout en bas) → **96×96 px**

---

## 1. Troupes du joueur (12) — camp "méchants"

Un seul héros est actif à la fois, mais toutes les troupes peuvent être
déployées ensemble. Couleurs/poses tirées du pixel art procédural actuel
(`src/art/PixelArt.js`) pour rester cohérent visuellement.

- [ ] **Gobelin** (`unit_goblin`, commun)
  > Small wiry goblin warrior, moss-green mottled skin, pointed ears, ragged
  > brown leather tunic, dull gray short sword, hunched sneaky posture,
  > barefoot, dark fantasy RPG pixel art

- [ ] **Squelette** (`unit_skeleton`, commun)
  > Animated skeleton warrior, bleached bone-white skull and ribs visible
  > through tattered dark gray cloth armor, rusty short sword, hollow dark
  > eye sockets, undead, dark fantasy RPG pixel art

- [ ] **Orc** (`unit_orc`, commun)
  > Stocky green-skinned orc soldier, pointed ears, dark brown leather
  > armor, gray battle axe, tusked jaw, standard grunt of an evil horde,
  > dark fantasy RPG pixel art

- [ ] **Sagittaire gobelin** (`unit_goblin_archer`, rare)
  > Small goblin archer, moss-green skin, pointed ears, dark green ragged
  > cloak, wooden longbow with drawn string, quiver on back, sneaky ranged
  > attacker, dark fantasy RPG pixel art

- [ ] **Goule** (`unit_ghoul`, rare)
  > Undead ghoul, sickly pale gray-green rotting skin, ragged dark tattered
  > rags, sharp white claws instead of hands, dark matted hair, hunched
  > feral predatory stance, dark fantasy RPG pixel art

- [ ] **Troll** (`unit_troll`, rare)
  > Large hulking troll, mottled dark green skin, pointed ears, tattered
  > brown loincloth, holding a massive wooden club, regenerating flesh,
  > brutish and tanky, dark fantasy RPG pixel art

- [ ] **Ogre briseur** (`unit_ogre`, épique)
  > Massive brutish ogre, tan-brown thick skin, wearing dark leather straps,
  > wielding an enormous wooden club/tree trunk, built for smashing walls
  > and buildings, dark fantasy RPG pixel art

- [ ] **Nécromancien** (`unit_necromancer`, épique)
  > Undead-summoning necromancer, pale gaunt skin, dark purple hooded robe,
  > glowing violet runes, wielding a bone staff topped with a purple gem,
  > sinister spellcaster, dark fantasy RPG pixel art

- [ ] **Harpie** (`unit_harpy`, épique)
  > Winged harpy monster, dusky pink-mauve skin, feathered dark magenta
  > wings, sharp claws, dive-bombing predator built to swoop over walls,
  > dark fantasy RPG pixel art

- [ ] **Golem d'os** (`unit_bone_golem`, légendaire)
  > Massive golem constructed of bleached bones and skulls, pale bone-white
  > coloring, wielding a giant bone club, slow lumbering colossus, undead
  > construct, dark fantasy RPG pixel art

- [ ] **Liche** (`unit_lich`, légendaire)
  > Powerful undead lich sorcerer, pale blue-white skin, skull face, dark
  > navy hooded robe, glowing cyan runes, ornate bone crown, wielding a
  > staff with a teal glowing crystal, dark fantasy RPG pixel art

- [ ] **Démon** (`unit_demon`, légendaire)
  > Fearsome demon warrior, deep red scaled skin, black leather straps,
  > curved horns, dark bat-like wings, wielding a glowing orange-hot blade,
  > elite hellish assassin, dark fantasy RPG pixel art

---

## 2. Héros (6) — jusqu'à 5 déployés simultanément (prévu), taille imposante (96×96)

> Le moteur ne gère aujourd'hui qu'un seul héros à la fois (voir
> `docs/ROADMAP.md`, "Plusieurs héros déployés" — pas encore implémenté).
> Ça ne change rien pour la génération des sprites : chaque héros reste une
> entité indépendante, 96×96, avec ses 4 animations. C'est juste qu'en
> combat, jusqu'à 5 pourront être présents en même temps une fois la
> fonctionnalité codée.

- [ ] **Gragnok le Brise-Crâne** (`hero_gragnok`, commun)
  > Large muscular orc warchief, moss-green skin, pointed ears, wearing a
  > closed steel helmet, dark red cape, chrome-gray battle axe, imposing
  > warlord leading an army, dark fantasy RPG pixel art, epic hero scale

- [ ] **Skarn le Boucher** (`hero_skarn`, rare)
  > Enormous hulking ghoul-flesh brute, sickly grayish-green skin, tattered
  > dark red cape, wielding massive bloody claws instead of hands,
  > unstoppable frontline monster, dark fantasy RPG pixel art, epic hero scale

- [ ] **Ur'zog, Roi Gobelin** (`hero_urzog`, rare)
  > Goblin king, moss-green skin, pointed ears, ornate golden crown, dark
  > gold ceremonial cape, wielding a gleaming golden shortsword, fast and
  > cunning ruler, dark fantasy RPG pixel art, epic hero scale

- [ ] **Morgath le Nécromant** (`hero_morgath`, épique)
  > Elite necromancer lord, pale gaunt skin, dark purple hooded robe with
  > a flowing cape, glowing violet runes, ornate staff topped with a large
  > purple gem, master of undead magic, dark fantasy RPG pixel art, epic hero scale

- [ ] **Vex'ira, Reine Liche** (`hero_vexira`, épique)
  > Regal lich queen, pale blue-white skin, skull-like face, dark navy
  > hooded robe and cape, ornate bone crown, wielding a staff with a large
  > glowing teal crystal, commanding aura, dark fantasy RPG pixel art, epic hero scale

- [ ] **Baalgor, Seigneur Démon** (`hero_baalgor`, légendaire)
  > Towering demon lord, deep crimson-red scaled skin, large curved black
  > horns, massive dark bat wings, flowing dark cape, wielding a huge
  > glowing molten-orange greatsword, the final boss-like champion, dark
  > fantasy RPG pixel art, epic hero scale

---

## 3. Défenseurs (8) — camp "gentils", générés par palier (`minTier` dans units.js)

- [ ] **Milicien** (`def_militia`, palier 1+)
  > Peasant militia, tan skin, patched brown tunic, wielding a simple
  > wooden club or pitchfork, unremarkable farmer forced into battle,
  > light fantasy RPG pixel art

- [ ] **Garde** (`def_guard`, palier 1+)
  > Town guard soldier, tan skin, blue chainmail tunic, closed steel
  > helmet, wooden shield with metal rim, gray shortsword, standard human
  > defender, light fantasy RPG pixel art

- [ ] **Archer elfe** (`def_elf_archer`, palier 2+)
  > Elven archer, fair skin, pointed ears, forest-green cloak, golden
  > blonde hair, wooden longbow, agile ranged defender of the woods,
  > light fantasy RPG pixel art

- [ ] **Nain à la hache** (`def_dwarf`, palier 3+)
  > Stout dwarven warrior, tan skin, bushy reddish-brown beard, closed
  > steel helmet, heavy chrome armor, wielding a broad battle axe, short
  > and heavily armored, light fantasy RPG pixel art

- [ ] **Chevalier** (`def_knight`, palier 5+)
  > Human knight, tan skin, dark red tabard over gleaming white-silver
  > full plate armor, closed helmet with plume, kite shield, longsword,
  > flowing cape, noble elite soldier, light fantasy RPG pixel art

- [ ] **Mage** (`def_mage`, palier 6+)
  > Human battle mage, fair skin, deep blue hooded robe, glowing blue
  > runes, wielding a staff with a bright blue orb, area-damage spellcaster,
  > light fantasy RPG pixel art

- [ ] **Paladin** (`def_paladin`, palier 9+)
  > Holy paladin, tan skin, golden ornate full plate armor, glowing pale
  > gold accents, white-gold cape, wielding a radiant longsword and shield,
  > sacred tanky defender, light fantasy RPG pixel art

- [ ] **Gardien sylvestre** (`def_warden`, palier 13+)
  > Elite elven warden, fair skin, pointed ears, deep forest-green and
  > gold armor, flowing green cape, wielding an ornate longbow with glowing
  > green fletching, elite ranged high-tier defender, light fantasy RPG pixel art

---

## 4. Villageois (1) — non-combattant, fuit, 64×64

- [ ] **Villageois** (`villager`)
  > Frightened unarmed villager, tan skin, simple brown tunic, disheveled
  > brown hair, panicked fleeing pose, arms raised in fear, ordinary
  > civilian, light fantasy RPG pixel art

---

## 5. Bâtiments & murs — objets STATIQUES (1 seule direction, pas d'animation)

> Réglages différents des personnages : type **Object** (pas Character),
> **1 direction seulement** (top-down), pas besoin d'animation. Taille selon
> le tableau charte. Le thème visuel change avec le palier dans le jeu
> (couleurs générées à la volée par le code) — génère ici la version "pierre
> grise / bois brun" de base, qui sert de référence.

| Réglage objets | Valeur |
|---|---|
| Type de génération | **Object** |
| Directions | **1 seule** (top-down) |
| Vue | **Top-down** |
| Contour | **Single color black outline** |
| Détail | **High detail** |

- [ ] **Mur** (`bld_wall`, 32×32)
  > Stone castle wall segment, weathered gray stone brick texture with
  > crenellations on top, dark fantasy RPG pixel art, top-down game asset

- [ ] **Maison** (`bld_house`, 64×64)
  > Small medieval peasant house, brown timber frame, thatched or wood
  > shingle roof, single door and window, civilian dwelling, dark fantasy
  > RPG pixel art, top-down game asset

- [ ] **Ferme** (`bld_farm`, 64×64)
  > Rustic wooden barn/farmhouse, weathered brown wood planks, hay bales
  > outside, rural civilian building, dark fantasy RPG pixel art, top-down
  > game asset

- [ ] **Tour d'archers** (`bld_arrow_tower`, 64×64)
  > Stone watchtower with archer slits near the top, gray stone brick,
  > crenellated battlements, tall defensive tower, dark fantasy RPG pixel
  > art, top-down game asset

- [ ] **Canon** (`bld_cannon`, 64×64)
  > Heavy siege cannon mounted on a wooden and stone platform, dark iron
  > barrel, ground-based area-damage defense, dark fantasy RPG pixel art,
  > top-down game asset

- [ ] **Tour de mage** (`bld_mage_tower`, 64×64)
  > Mystic stone tower with a conical purple-crystal-topped roof, glowing
  > arcane runes on the walls, magical defense structure, dark fantasy RPG
  > pixel art, top-down game asset

- [ ] **Baliste** (`bld_ballista`, 64×64)
  > Large wooden ballista siege weapon mounted on a stone platform, taut
  > rope and large bolt loaded, long-range sniper defense, dark fantasy RPG
  > pixel art, top-down game asset

- [ ] **Donjon** (`bld_keep`, 96×96)
  > Massive central castle keep, twin towers flanking a fortified gate,
  > gray stone brick with a red banner, crenellated battlements, the heart
  > of the village, dark fantasy RPG pixel art, top-down game asset

---

## 6. Équipement — 5 slots génériques (icônes 32×32, façon Fort King God)

> Réglage : type **Image** (icône simple, pas de rig personnage/objet),
> fond transparent, vue de face/¾ légère type icône d'inventaire, contour
> noir fin. Une seule icône générique par SLOT (les pièces réelles sont
> tirées aléatoirement en jeu avec un nom/préfixe généré, mais partagent
> toutes l'icône de leur slot).

- [ ] **Arme** (slot `weapon`)
  > Ornate fantasy sword icon, glowing blade edge, ornate ancient hilt,
  > dark fantasy RPG item icon, transparent background, inventory icon style

- [ ] **Amulette** (slot `amulet`)
  > Mystic pendant amulet with a glowing purple gem on a chain, dark
  > fantasy RPG item icon, transparent background, inventory icon style

- [ ] **Anneau** (slot `ring`)
  > Ornate golden ring with a small glowing red gemstone, dark fantasy RPG
  > item icon, transparent background, inventory icon style

- [ ] **Bracelet** (slot `bracelet`)
  > Engraved leather and metal bracer/bracelet, glowing blue rune accents,
  > dark fantasy RPG item icon, transparent background, inventory icon style

- [ ] **Cape** (slot `cloak`)
  > Folded dark hooded cloak with a clasp, tattered edges, dark fantasy RPG
  > item icon, transparent background, inventory icon style

---

## 7. Items (21) — façon LoL, icônes 32×32

> Mêmes réglages que la section 6 (Image, fond transparent, style icône
> d'inventaire). Regroupés par tier.

### Tier 1 — composants de base
- [ ] **Épée longue** (`long_sword`) — *Simple steel longsword icon, plain hilt*
- [ ] **Tome d'amplification** (`amp_tome`) — *Glowing arcane spellbook icon, purple energy*
- [ ] **Cristal de rubis** (`ruby_crystal`) — *Faceted glowing red ruby crystal icon*
- [ ] **Armure de tissu** (`cloth_armor`) — *Folded padded cloth armor vest icon*
- [ ] **Cape de négation** (`null_mantle`) — *Simple dark blue-gray cloak icon with faint ward runes*
- [ ] **Dague** (`dagger`) — *Small sharp curved dagger icon*
- [ ] **Gant de bagarreur** (`brawler_glove`) — *Studded leather brawling glove icon*
- [ ] **Sceptre vampirique** (`vamp_scepter`) — *Dark scepter icon dripping with a drop of blood*
- [ ] **Bottes** (`boots`) — *Simple leather traveler's boots icon*

### Tier 2 — items complets
- [ ] **Lame d'infini** (`infinity_edge`) — *Radiant golden-edged legendary sword icon*
- [ ] **Soif-de-sang** (`bloodthirster`) — *Ornate crimson vampiric sword icon with a blood-red gem*
- [ ] **Coiffe de Rabadon** (`rabadon`) — *Ornate purple wizard hat icon with a glowing skull emblem*
- [ ] **Bâton du Vide** (`void_staff`) — *Dark void-purple staff icon with a swirling black gem*
- [ ] **Dernier Souffle** (`last_whisper`) — *Serrated armor-piercing dagger/bow icon, sharp gray blade*
- [ ] **Cuirasse solaire** (`sunfire`) — *Glowing molten-orange ornate breastplate icon, fire aura*
- [ ] **Force de la Nature** (`force_nature`) — *Living wooden bark armor icon with green leaves*
- [ ] **Danseur fantôme** (`phantom_dancer`) — *Ethereal glowing blue twin daggers icon, speed lines*
- [ ] **Hydre titanesque** (`titanic_hydra`) — *Massive serrated hydra-fang axe icon*

### Tier 3 — légendaires
- [ ] **Marteau de siège** (`siege_hammer`) — *Massive iron siege warhammer icon, cracked stone effect*
- [ ] **Lame du bourreau** (`executioner`) — *Dark executioner's axe icon dripping blood, skull motif*
- [ ] **Couronne du Vide** (`void_crown`) — *Dark ornate crown icon crackling with void-purple energy*

---

## 8. Déjà fait (ne pas refaire) — pack UI/HUD

Généré par Antigravity le 2026-08-21, déjà intégré et vérifié fonctionnel
(voir `docs/JOURNAL.md`) : les 5 icônes de monnaies (24×24), les 6 icônes de
navigation (24×24), le bouton fermer. Pas besoin d'y retoucher sauf si tu
veux changer le style.

**⚠️ Corrigé le 2026-08-23** : les bannières victoire/défaite listées
ci-dessus ont depuis été REMPLACÉES par `arcane_banner_win.png` /
`arcane_banner_lose.png` (refonte d'identité sombre & arcane — voir
`docs/STATUS.md`/`JOURNAL.md`). Les anciennes (`ui_banner_win`/`ui_banner_lose`)
ainsi que 13 autres fichiers PNG jamais branchés (cadres 9-slice, dalles de
pierre, boutons dorés/bois — style pierre/or abandonné) sont **archivés**
dans `docs/_assets-archives/` (voir son `LISEZMOI.md`) : décision prise et
exécutée, plus rien à trancher là-dessus.

---

## 9. Optionnel / futur — Boss (paliers 100+, 96×96)

**Pas encore codé dans le jeu** (voir `docs/ROADMAP.md`) — génère seulement
si tu veux prendre de l'avance. Un boss par palier majeur (tous les 100
niveaux, donc 10 dans le jeu actuel qui va jusqu'à 1000) :

- [ ] Titan de pierre (palier 100) — *Colossal stone golem titan, cracked
      rocky hide, glowing molten cracks, boss-scale, dark fantasy RPG pixel art*
- [ ] (autres boss à définir plus tard, un par palier majeur — pas urgent)

---

## ⚠️ À FAIRE avant de brancher le premier sprite dans le jeu

**Ancrage confirmé** (voir la charte mise à jour dans `CLAUDE.md`) : la
troupe de base fait 64px, la case de grille vaut 32px (= troupe ÷ 2 — les
troupes/héros débordent volontairement de leur case, les bâtiments la
remplissent exactement). Vérifié en traçant tous les usages de `cellSize`
dans le code (3 seulement, tous des conversions cases→pixels pures) : le
changement est isolé et sûr, pas une refonte.

`src/config/gameConfig.js` a encore `grid.cellSize: 16`, hérité des sprites
procéduraux 16×16 d'origine. Sans le changement ci-dessous, chaque sprite
fraîchement généré s'affichera 4× trop grand par rapport à la grille dès
qu'on branchera les clés de texture.

À faire en une fois, quand les premiers vrais sprites seront prêts à être
intégrés (pas avant — voir pourquoi juste en dessous) :
1. `gameConfig.js` : `grid.cellSize` **16 → 32**. Suffit tel quel pour
   murs/bâtiments/donjon/sol ET pour les troupes (un sprite 64px sur une
   grille à 32px/case déborde naturellement de ~2 cases, exactement l'effet
   volontaire "unité plus grosse que sa case" — rien d'autre à toucher pour
   les troupes).
2. `gameConfig.js` : `renderer.heroScale` **2.5 → 1**. Le ratio ×3 est
   maintenant dans la RÉSOLUTION du sprite (96px ÷ 32px de case = déjà
   ×3 tout seul) — garder le multiplicateur runtime en plus
   agrandirait le héros bien trop. La barre d'ombre
   (`fx_shadow` dans `BattleScene.js`) suit automatiquement puisqu'elle
   est calculée à partir de ce même `scale` — pas de changement séparé.
3. `renderer.unitSpriteSize` (16) devient obsolète pour toute unité dont la
   texture est une vraie image PixelLab chargée (elle garde sa résolution
   native, ce réglage ne s'applique qu'aux sprites encore dessinés par le
   code dans `PixelArt.js`). Pas besoin d'y toucher : il continuera de
   servir pour les unités pas encore remplacées.
4. Toutes les tailles de canvas générées par le code (fond de terrain dans
   `BootScene.ensureThemeTextures`, cadres des dégâts, particules...) sont
   calculées à partir de `cellSize` : elles suivront automatiquement.
5. Relancer `node tools/simulate.js run 400` après coup (purement pour
   vérifier qu'aucun calcul de gameplay ne dépendait implicitement de
   `cellSize` — a priori non, la simulation tourne sans rendu).

**Pourquoi pas maintenant** : tant qu'aucun vrai sprite n'est chargé, TOUT
le jeu (bâtiments, murs, sol) tourne encore sur les sprites procéduraux
dessinés par le code à 16px (`unitSpriteSize`, une constante SÉPARÉE de
`cellSize`, non touchée par ce changement). Bumper `cellSize` à 32 tout de
suite ferait paraître ces placeholders deux fois trop petits sur la
nouvelle grille — un recul visuel pour rien, tant qu'il n'y a pas de vrai
asset pour en profiter. Dès le premier sprite réel prêt à intégrer, faire
les 2 changements ensemble et tester tout de suite en navigateur (combat,
zoom, plusieurs unités groupées).

## Rappel : quand tu as fini une génération

Coche la case correspondante dans ce fichier, et si tu veux que je (ou une
autre IA) branche le résultat dans le jeu ou lance les animations, dis-le en
précisant quels assets sont prêts — je lirai ce fichier pour savoir
exactement où on en est (voir la consigne de mémoire partagée dans
`CLAUDE.md`).
