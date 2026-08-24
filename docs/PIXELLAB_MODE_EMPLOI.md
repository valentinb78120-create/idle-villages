# PixelLab MCP — mode d'emploi pour les IA

> **À lire AVANT tout appel à un outil `mcp__pixellab__*`.**
> Ce fichier est le manuel de référence. Les *prompts* de contenu (quoi
> générer pour ce jeu) vivent dans [PIXELLAB_PROMPTS.md](PIXELLAB_PROMPTS.md) ;
> les dimensions imposées par la charte graphique vivent dans
> [../CLAUDE.md](../CLAUDE.md). Ce fichier-ci explique **comment l'outil
> fonctionne** et **comment ne pas gâcher le budget**.
>
> Rédigé le 2026-08-23 par Claude (Opus 5, Claude Code), à partir des schémas
> réels des outils MCP et de l'agent de documentation officiel PixelLab
> (`agent_help`), pas de souvenirs. Si un paramètre décrit ici contredit le
> schéma que tu as sous les yeux, **le schéma a raison** : PixelLab fait
> évoluer son API, mets alors ce fichier à jour.

---

## 0. Le problème qui a motivé ce fichier (lis ça en premier)

Valentin : « les animations qu'Antigravity a faites avec PixelLab sont
vraiment pas dingue ». Ce n'est pas une impression, la cause est
**identifiable et prouvée**.

**Ce qui a été fait** (vérifié via `get_character` sur les 12 troupes) — les
4 animations de CHAQUE unité sont en **mode `template`** :

| Animation | Template utilisé | Images |
|---|---|---|
| `idle` | `breathing-idle` | 4 |
| `move` | `running-8-frames` | 8 |
| `attack` | **`cross-punch`** | 6 |
| `death` | `falling-back-death` | 7 |

**Trois erreurs, cumulées :**

1. **Le mode `template` est le PLUS BAS niveau de qualité de PixelLab.** Ce
   n'est pas un avis : la documentation officielle le classe explicitement
   ainsi (« template uses rigid skeleton, lowest quality »). Il plaque un
   squelette d'animation figé sur le sprite. C'est le mode le moins cher
   (1 génération/direction), et c'est tout ce qu'il a pour lui.

2. **Le même `cross-punch` a été appliqué aux 12 unités.** Vérifié : le
   **Sagittaire gobelin (un ARCHER)** exécute un crochet du droit au lieu de
   tirer à l'arc. Le **Nécromancien** donne un coup de poing au lieu de
   lancer un sort. La **Harpie**, qui a des ailes, court à pied avec un
   squelette humanoïde. Aucune unité n'a d'animation qui corresponde à ce
   qu'elle fait réellement en jeu.

3. **`ai_freedom` est resté à 0** (sa valeur par défaut) — c'est-à-dire
   « suivre le squelette du template de façon rigide », le réglage le plus
   raide possible.

**Ce qu'il fallait faire** : `mode="v3"` avec une `action_description` propre
à chaque unité. Voir §4 et la recette de réparation en §8.

**Et la bonne nouvelle : c'est abordable.** Tout refaire en v3 coûte
**~384 générations** pour les 12 troupes (calcul détaillé en §5), sur les
**1354 restantes**. Ce n'est pas un chantier hors budget.

---

## 1. Le modèle mental : générations, jobs, asynchrone

### 1.1 La monnaie s'appelle « génération »

Tout se paie en **générations**, prélevées sur un abonnement mensuel.
État au 2026-08-23 :

| | |
|---|---|
| Abonnement | Tier 1 « Pixel Apprentice » |
| Générations restantes | **1354 / 2000** |
| Réinitialisation | **2026-09-21** |
| Crédits $ | 0.00 (donc **aucune** réserve si l'abonnement est épuisé) |

> ⚠️ **LE BUDGET EST PARTAGÉ ENTRE TOUTES LES IA** (Claude Code, Antigravity,
> le site web…). Ces 1354 ne sont PAS 1354 pour chacun. **Appelle
> `get_balance` avant toute campagne de génération**, jamais après.

### 1.1 bis — Le budget n'est pas un mur : Valentin peut passer au palier supérieur

**Valentin a indiqué (2026-08-23) qu'il est prêt à prendre l'abonnement
au-dessus, à ~5000 générations, si une tâche le justifie.**

Ce que ça change concrètement :

| | Tier 1 (actuel) | Palier supérieur |
|---|:---:|:---:|
| Générations / mois | 2000 | **~5000** |
| Jobs d'arrière-plan simultanés | 8 | **10** |
| Jobs synchrones | 5 | **8** |

Le gain n'est donc pas seulement le volume : la **concurrence** monte aussi,
ce qui raccourcit les campagnes sur plusieurs unités.

**Comment s'en servir correctement :**

- ✅ **Si une tâche de qualité manifestement supérieure ne tient pas dans le
  budget restant, le dire et proposer le palier** — ne pas rabattre
  silencieusement la qualité (choisir `template` au lieu de `v3` « pour
  économiser ») sans prévenir. C'est exactement ce qui a produit les
  animations ratées.
- ❌ **Ne jamais présumer de l'abonnement.** On ne planifie pas un chantier
  qui dépasse le budget en comptant sur une montée en gamme non validée :
  on annonce le coût, on laisse Valentin trancher.

**Les seuils qui décident, calculés :**

| Chantier | Coût | Tient dans 1354 ? | Tient dans 5000 ? |
|---|---:|:---:|:---:|
| 12 troupes × 4 animations **v3** | ~384 | ✅ | ✅ |
| 6 héros × 4 animations **v3** | ~384 | ✅ | ✅ |
| **Les deux** | ~768 | ✅ (serré) | ✅ |
| 6 héros × **1** animation en **`pro`** | ~1440 | ❌ | ✅ |
| 12 troupes × 4 animations en **`pro`** | **7680-15360** | ❌ | ❌ **même au palier supérieur** |

> 📌 **Le dernier cas est le point à retenir** : refaire toutes les
> animations des troupes en mode `pro` est **hors de portée même avec 5000
> générations**. `v3` n'est pas un compromis budgétaire, c'est **le** mode
> de travail pour une campagne à grande échelle. `pro` se réserve à quelques
> animations vitrines (un héros, une pose clé).

### 1.1 ter — 🚫 RÈGLE : ne pas utiliser `mode="pro"`, sauf cas précis

**Consigne de Valentin (2026-08-23) : éviter `pro`, sauf cas précis.**

Ce n'est pas seulement une question de prix. **La documentation de PixelLab
elle-même déconseille `pro` pour les animations** :

> *« Prefer `v3` (default) — it usually produces higher quality results than
> `pro`, and is cheaper. Use `pro` only when its different stylistic output
> is specifically needed. »* (schéma de `animate_object`)

Autrement dit `pro` est, la plupart du temps, **plus cher ET moins bon**.
Ce n'est pas « la version premium », c'est un pipeline différent, plus
ancien, au rendu stylistiquement particulier.

| | `v3` | `pro` |
|---|---|---|
| Animation | **meilleure qualité**, ~1 gen/direction | 20-40 gens **par direction** |
| Personnage | **la plus haute qualité**, 2-9 gens | 20-40 gens |
| `frame_count` | **respecté (4-16)** | **ignoré** (imposé par la taille) |
| Image de référence | **✓** | ✗ |

**Les seuls cas où `pro` se justifie :**

1. **`style_character_id`** — copier le style d'un personnage existant sur
   toutes ses directions n'existe qu'en `pro` (mais la référence v3 est
   jugée **plus fiable** par la doc officielle, §3.3).
2. **Un rendu stylistique particulier de `pro`** qu'on a vu et voulu
   explicitement — pas « au cas où ce serait mieux ».
3. **Une pièce vitrine unique** (un héros, une pose clé) où le coût est
   assumé et validé par Valentin.

Dans les trois cas : **annoncer le coût et attendre l'accord** (protocole
`confirm_cost`, §4.4).

> ⚠️ **NE PAS CONFONDRE avec les outils dont le NOM contient « pro ».**
> `create_image_pro`, `create_tiles_pro`, `get_tiles_pro` sont des outils
> **différents**, pas le `mode="pro"` visé par cette règle.
> `create_image_pro` est même un **très bon rapport qualité/prix** : il est
> facturé **par appel, pas par candidat**, et rend jusqu'à **64 propositions**
> en une fois sur un petit canevas (§6). La règle ci-dessus vise uniquement
> le **paramètre** `mode="pro"` de `create_character`, `animate_character` et
> `animate_object`.
>
> Et à l'inverse, `create_1_direction_object` / `create_8_direction_object` /
> `create_character_state` / `inpaint_image` / `edit_image` coûtent 20-40
> générations **par nature** : il n'existe pas d'équivalent moins cher, ce
> n'est donc pas un choix à éviter, juste un coût à connaître.

### 1.2 Les coûts, par ordre de grandeur

| Coût | Outils concernés |
|---|---|
| **1 génération** | `create_image_pixflux`, `create_image_pixen`, animation `template` (par direction) |
| **1-9 générations** | `create_character(mode="v3")`, animation `v3` (dépend de la taille × images) |
| **20-40 générations** | `create_image_pro`, `create_character(mode="pro")`, `create_1_direction_object`, `create_8_direction_object`, `create_character_state`, `create_object_state`, `inpaint_image`, `edit_image`, `create_ui_asset`, **et animation `pro` PAR DIRECTION** |
| **25 générations** | `create_font` |
| **20 ou 25** | `create_portrait_character` (20 jusqu'à 64px, 25 en 128/160px) |

> 💣 **Le piège budgétaire le plus grave** : `animate_character(mode="pro")`
> et `animate_object(mode="pro")` coûtent 20-40 générations **PAR
> DIRECTION**. Une animation 8 directions en `pro` = **160 à 320
> générations** — soit près d'un quart du budget mensuel pour UNE animation
> d'UNE unité. C'est pour ça que ces deux outils exigent un `confirm_cost`
> en deux temps (voir §4.4).

### 1.3 Tout est asynchrone

Aucun outil de création ne rend l'image directement. Il rend un **id**
immédiatement, et le travail se fait en arrière-plan.

```
create_character(...)        → character_id
   ... 2-5 minutes ...
get_character(character_id)  → status: processing | completed | failed
```

Outils de suivi : `get_character`, `get_object`, `get_image`,
`get_topdown_tileset`, `get_tiles_pro`, `get_ui_asset`, `get_font`… et
`list_jobs` pour voir tout ce qui tourne (`cancel_job` pour libérer un
créneau bloqué).

### 1.4 Limites de débit (Tier 1)

| | Tier 1 | Tier 2 | Tier 3 |
|---|:---:|:---:|:---:|
| Jobs d'arrière-plan simultanés | **8** | 10 | 20 |
| Jobs synchrones | **5** | 8 | 10 |

**Règles de rythme :**
- **Espacer les appels de plus de 2 secondes**, sinon un anti-spam se
  déclenche.
- Un `animate_character` sur 8 directions = **8 jobs d'un coup** : ça remplit
  à lui seul tout le quota Tier 1. **N'enchaîne pas deux unités en
  parallèle.**
- Si tu reçois `rate_limited` : **attends qu'un job finisse**, ne réessaie
  pas immédiatement.
- ⚠️ Conséquence vécue : un appel rate-limité peut ne poser que 5 directions
  sur 8. Pour compléter, voir le piège n°3 en §9 (`animation_group_id`).

---

## 2. Choisir le bon outil

```
Un PERSONNAGE qui tourne sur 8 directions   → create_character
   ... puis ses animations                  → animate_character
Une variante du MÊME personnage             → create_character_state
   (même visage, autre tenue/état)

Un DÉCOR / accessoire sur 8 directions      → create_8_direction_object
Un accessoire vu d'un seul angle            → create_1_direction_object
Un objet assorti au style d'une carte       → create_map_object

Une simple IMAGE (icône, item, fond)        → create_image_pixen (propre, 1 gen)
   ... avec img2img / palette imposée       → create_image_pixflux
   ... qualité maximale, plusieurs choix    → create_image_pro (20-40 gens)

RÉPARER une zone précise d'une image        → inpaint_image
MODIFIER toute une image (ou N frames)      → edit_image
ANIMER une image quelconque                 → animate_image

Terrain qui se raccorde (herbe↔eau)         → create_topdown_tileset
Routes / chemins connectables               → create_path_tiles
Murs, sols, portes, escaliers               → create_building_kit
Tuiles hexagonales / isométriques           → create_tiles_pro
Plateformes de jeu de plateforme            → create_sidescroller_tileset

Panneau d'interface                         → create_ui_asset
Police de caractères (.ttf)                 → create_font
Portrait ⇄ sprite                           → create_portrait_character
```

**Deux confusions classiques** (documentées par PixelLab) :
- ❌ `create_8_direction_object` pour un **personnage** : le transfert
  d'identité y est peu fiable, la référence « perd le concours de
  saillance » et tu récupères un personnage générique. ✅ Utilise
  `create_character(mode="v3", reference_image_url=...)`.
- ❌ `create_map_object(background_image=...)` en croyant faire de la
  retouche : ce paramètre sert au **style**, et l'outil rend un découpage
  transparent, pas ton image modifiée. ✅ Pour réparer, `inpaint_image`.

---

## 2.1 Les 4 catégories de l'interface web, et leurs sous-catégories

L'interface web de PixelLab range tout en 4 onglets — **Characters, Objects,
UI, Maps**. Voici la correspondance complète avec les outils MCP, pour savoir
tout de suite quoi appeler.

### 🧍 Characters

| Sous-catégorie | Outils | Détail |
|---|---|---|
| **Rotations** (le personnage lui-même) | `create_character` | §3 |
| **Animations** | `animate_character`, `delete_animation` | **§4 — le point critique** |
| **États / variantes** | `create_character_state` | Même individu, autre tenue/état |
| **Portraits** | `create_portrait_character`, `set_character_portrait` | Portrait ⇄ sprite, dans les deux sens |
| **Voix / lip-sync** | `create_vocal_animation`, `create_talking_gif`, `get_vocal_animation`, `get_lip_sync` | Voir ci-dessous |
| **Rangement** | `list_characters`, `get_character`, `update_character_tags`, `delete_character` | |

> 💰 **L'astuce voix, à connaître** : `create_vocal_animation` génère **une
> fois** le jeu de positions de bouche (visèmes) d'un personnage — c'est ça
> qui coûte des générations. Ensuite, `create_talking_gif` transforme
> **n'importe quel texte** en GIF parlant… **gratuitement, à volonté**. Une
> dépense unique par expression, puis tous les dialogues que tu veux.
> `viseme_count` : 3 (minimal) / 5 / **7 (recommandé)** / 12 (gros plans).
> `mood` : `neutral`, `happy`, `angry`, `sad`, `surprised` — un appel par
> humeur, et il faut le **même `viseme_count`** pour toutes les humeurs d'un
> même personnage. Exige un abonnement payant (tier 1+, ce qui est le cas
> ici) et un portrait déjà défini.

### 📦 Objects

| Sous-catégorie | Outils | Détail |
|---|---|---|
| **1 direction** | `create_1_direction_object` | Rend plusieurs candidats → **statut `review` à finaliser** |
| **8 directions** | `create_8_direction_object` | ⚠️ **Jamais pour un personnage** (§2) |
| **Animations** | `animate_object` | `v3` par défaut ; `pro` = 20-40 gens **par direction** |
| **États / variantes** | `create_object_state` | « couvert de mousse », « doré »… |
| **Tri des candidats** | `select_object_frames`, `dismiss_review` | **Étape obligatoire** après un `create_1_direction_object` |
| **Rangement** | `list_objects`, `get_object`, `update_object_tags`, `delete_object` | |

### 🖼️ UI

| Sous-catégorie | Outils | Détail |
|---|---|---|
| **Panneaux / boutons** | `create_ui_asset` | §6. `elements` (button, tab, health_bar, avatar…) ou `pieces` sur mesure |
| **Polices** | `create_font` | 25 gens → atlas + vrai `.ttf` |
| **Rangement** | `list_ui_assets`, `get_ui_asset`, `delete_ui_asset` | |

### 🗺️ Maps

C'est un **éditeur de carte complet**, pas un simple générateur d'images —
et c'est la partie la moins évidente. Le principe :

> **Tu peins des RÉGIONS, pas des tuiles.** Le tileset choisit tout seul
> l'image de chaque coin et insère les rangées de transition entre deux
> terrains.

| Sous-catégorie | Outils |
|---|---|
| **Créer / lister** | `create_map(name, tileset_id)`, `list_maps` |
| **Peindre le terrain** | `edit_map(map_id, ops)` |
| **Regarder** | `get_map` (grille ASCII) et `view_map` (**image rendue**) |
| **Poser des objets** | `place_map_object`, `move_map_object`, `remove_map_object`, `list_map_objects` |
| **Objet assorti au décor** | `create_map_object` |

**Le déroulé type :**

```
1) create_topdown_tileset(...)        → un tileset (ex. herbe ↔ eau)
2) create_map(name, tileset_id, project_id=...)
      ⚠️ sans project_id, la carte existe mais AUCUN jeu ne peut la charger
3) edit_map(map_id, ops=[
      {"op":"rect","terrain":"grass","x":0,"y":0,"width":40,"height":30},
      {"op":"path","terrain":"water","points":[[5,0],[12,15],[20,30]],"width":3}
   ])
4) view_map(map_id)                   → REGARDER le résultat
5) place_map_object(map_id, x, y, object_id=... | character_id=...)
```

**Les quatre choses à savoir sur les cartes :**

1. **`get_map` ≠ `view_map`.** `get_map` rend une grille ASCII : elle dit
   *où* est le terrain, jamais *à quoi il ressemble*. Pour juger l'aspect,
   c'est `view_map` (image réelle). Ne conclus jamais qu'une carte est jolie
   à partir de l'ASCII.
2. **Un tileset habille une SURFACE.** Tout ce qui a une silhouette — arbre,
   maison, rocher, PNJ — doit être un **objet posé** (`place_map_object`),
   jamais du terrain.
3. **⚠️ Le piège des tuiles noires** : deux terrains peuvent appartenir à la
   même famille sans savoir se raccorder. S'il n'existe pas de tileset pour
   *cette paire précise*, la bordure entre eux **rend en tuiles noires**.
   `view_map` nomme les paires non appariées **et donne l'appel
   `create_topdown_tileset` qui corrige** — le lire au lieu de chercher.
4. **Les coordonnées peuvent être négatives**, et la carte **s'agrandit
   toute seule** quand tu peins au-delà de ses bords. `terrain: "none"`
   efface. `dry_run: true` prévisualise sans enregistrer.

> 📌 **Pertinence pour CE projet : faible.** Idle Villages génère ses
> villages **par code** (`LevelGen.js`, graine déterministe — un même niveau
> doit toujours regénérer le même village). L'éditeur de cartes de PixelLab
> produit des cartes *fixes, dessinées à la main*, ce qui est incompatible
> avec cette contrainte. À ne considérer que pour un décor unique et figé
> (écran-titre, carte du monde). **Ne remplace pas `LevelGen`.**

---

## 3. `create_character` — tous les paramètres

### 3.1 Les trois modes

| | `standard` | `pro` | `v3` |
|---|---|---|---|
| Coût | **1 gen** | 20-40 gens | **2-9 gens** |
| Qualité | basse | haute | **la plus haute** |
| Directions | 4 ou 8 | 8 (forcé) | 8 (forcé) |
| Image de référence | ✗ | ✗ | **✓ (seul mode)** |
| Durée | ~2-5 min | ~2-5 min | ~2-5 min |

**Recommandation officielle de PixelLab pour un rendu commercial : `v3`.**
Rapport qualité/prix nettement supérieur à `pro` (2-9 générations contre
20-40 pour une qualité jugée supérieure).

> 🚫 **Rappel de la règle du §1.1 ter** : `pro` est à éviter sauf cas précis
> (consigne de Valentin). Il est le plus souvent **plus cher ET moins bon**
> que `v3` — ce n'est pas la « version premium ».

⚠️ **`pro` IGNORE en silence** : `n_directions`, `outline`, `shading`,
`detail`, `text_guidance_scale`, `proportions`.
⚠️ **`v3` IGNORE en silence** : `n_directions`, `shading`, `proportions`,
`text_guidance_scale` (`outline` et `detail` n'y sont que des suggestions).

C'est un piège coûteux : tu passes des paramètres soignés, l'appel réussit,
et rien n'en est appliqué — **sans le moindre avertissement**.

### 3.2 Paramètres

| Paramètre | Valeurs | Notes |
|---|---|---|
| `description` | texte | **Obligatoire.** L'apparence. |
| `mode` | `standard` \| `pro` \| `v3` | Voir ci-dessus. |
| `name` | texte | Suivre la convention de nommage du projet (CLAUDE.md). |
| `size` | 16-128 (256 en v3) | Défaut 48. **Le canvas fait ~40% de plus** pour laisser la place aux animations (48px → canvas ~68px). |
| `n_directions` | 4 \| 8 | Ignoré en pro/v3. |
| `view` | `low top-down` (~20°, 3/4 RPG classique) \| `high top-down` (~35°) \| `side` \| `oblique` | `oblique` est en BÊTA : max 128px, 4 directions, mode standard uniquement. **Ce projet utilise `low top-down`.** |
| `body_type` | `humanoid` \| `quadruped` | `quadruped` **exige** `template`. |
| `template` | `bear` \| `cat` \| `dog` \| `horse` \| `lion` | Uniquement pour les quadrupèdes. |
| `outline` | `single color black outline` \| `single color outline` \| `selective outline` \| `lineless` | Suggestion douce. Ignoré en pro. |
| `shading` | `flat` \| `basic` \| `medium` \| `detailed shading` | Suggestion douce. **Ignoré en pro ET v3.** |
| `detail` | `low` \| `medium` \| `high detail` | Suggestion douce. Ignoré en pro. |
| `proportions` | JSON | Humanoïdes seulement. Préréglages : `default`, `chibi`, `cartoon`, `stylized`, `realistic_male`, `realistic_female`, `heroic`. Ou sur mesure : `head_size`, `arms_length`, `legs_length`, `shoulder_width`, `hip_width` (0.5-2.0). **Ignoré en pro ET v3.** |
| `text_guidance_scale` | 1-20 (défaut 8) | Plus haut = plus littéral. Ignoré en pro/v3. |
| `reference_image_url` / `_base64` | PNG | **v3 uniquement.** Sprite orienté SUD, max 256x256. Fait pivoter TON sprite en 8 directions. |
| `style_character_id` | uuid | **pro uniquement.** Copie le style d'un personnage 8-directions existant. |

> 📌 **Toujours préférer `reference_image_url` à `reference_image_base64`.**
> Les clients MCP tronquent régulièrement les gros base64 en plein milieu, ce
> qui corrompt l'image **sans erreur claire**. Vaut pour TOUS les outils.

### 3.3 Garder 12 unités dans le même style

Méthode recommandée par PixelLab, par ordre de fiabilité :

1. **La meilleure** : générer (ou dessiner) UN sprite de référence sud, puis
   `create_character(mode="v3", reference_image_url=<ce sprite>)` pour chaque
   unité. La référence impose identité ET style.
2. **Variante du MÊME individu** (même visage, autre tenue/état) :
   `create_character_state`. ⚠️ Ça ne crée PAS un personnage différent — le
   visage est délibérément conservé, même pour « vieilli » ou « blessé ».
3. **`style_character_id`** (pro seulement) : jugé **moins fiable** que la
   référence v3 par la documentation officielle.
4. **À défaut** : mêmes `size`/`view`/`outline`/`shading`/`detail` partout —
   mais en v3 la moitié de ces paramètres est ignorée, donc c'est faible.

---

## 4. `animate_character` — LE point critique

C'est ici que la qualité se joue, et c'est ici que la session précédente a
échoué.

### 4.1 Les trois modes

| | `template` | `v3` ⭐ | `pro` |
|---|---|---|---|
| Coût / direction | 1 gen | **~1 gen** (≤96px) | **20-40 gens** |
| Qualité | **la plus basse** | bonne à très bonne | la plus haute |
| Mouvement | squelette figé imposé | **libre, décrit par toi** | libre, très détaillé |
| `frame_count` | fixé par le template | **4-16, au choix** | **IGNORÉ** (fixé par la taille) |
| Directions par défaut | **toutes** | **`south` seulement** ⚠️ | toutes |
| Sélection | auto si `template_animation_id` | **défaut sinon** | explicite + `confirm_cost` |

**Règle par défaut pour ce projet : `v3`.** `template` uniquement pour un
prototype jetable ; **`pro` à ÉVITER** (consigne de Valentin, §1.1 ter) —
il est le plus souvent plus cher **et** moins bon que `v3`, et il **ignore
`frame_count`** : un personnage de plus de 64 px n'y rend que **4 images**,
quoi qu'on demande. Réservé à un cas précis, coût annoncé et validé.

⚠️ **Le piège n°1 de v3** : il n'anime **que `south`** si tu ne passes pas
`directions`. La charte du projet impose les 8 directions — il faut donc
**toujours** passer explicitement les 8 :

```
directions=["south","south-east","east","north-east",
            "north","north-west","west","south-west"]
```

### 4.2 Écrire une bonne `action_description`

Consigne officielle : **décrire le MOUVEMENT et la POSE, rien d'autre.**

✅ « drawing a bow and releasing an arrow »
✅ « swinging a heavy axe downward with both hands »
✅ « raising both arms to cast a spell, robes billowing »
✅ « flapping wings while hovering in place »

❌ « in a dark forest at night » (décor — n'a rien à faire là)
❌ « an orc with green skin » (apparence — déjà fixée par le personnage)
❌ « attack » (trop vague pour que le modèle produise quoi que ce soit de
   caractérisé — c'est exactement le niveau d'information d'un template)

**Et surtout : une description PAR UNITÉ.** C'est la leçon du `cross-punch`
appliqué à un archer. Une harpie ne se déplace pas comme un golem d'os.

### 4.3 Paramètres

| Paramètre | Valeurs | Notes |
|---|---|---|
| `character_id` | uuid | **Obligatoire.** |
| `mode` | `template` \| `v3` \| `pro` | Auto-détecté : `template` si `template_animation_id` est fourni, sinon `v3`. |
| `action_description` | texte | Le mouvement. Voir §4.2. |
| `directions` | tableau | ⚠️ **v3 n'anime que `south` par défaut.** Toujours lister les 8. |
| `frame_count` | 4-16, **pair** | **Honoré uniquement en v3.** 4 = boucle d'attente, 8 = marche/course, 12-16 = action complexe. |
| `animation_name` | texte | Nom affiché. ⚠️ Voir le piège n°3 en §9. |
| `animation_group_id` | uuid | Pour COMPLÉTER une animation existante (directions manquantes). |
| `template_animation_id` | voir §4.5 | Bascule en mode `template`. |
| `ai_freedom` | 0-900 | **TEMPLATE UNIQUEMENT** (ignoré en v3/pro). 0 = suit le squelette rigidement. Monter cette valeur assouplit — c'est le seul levier de qualité du mode template, et il était à 0. |
| `keep_first_frame` | booléen (défaut vrai) | v3 seulement. À vrai, l'image de référence est conservée comme image 0 : `frame_count=8` **stocke 9 images**. Mettre à faux pour en avoir exactement 8. |
| `custom_start_frame_url` | PNG | v3, **une seule direction**. Impose la pose de départ. |
| `end_frame_url` | PNG | v3, **une seule direction**. Interpole vers cette pose d'arrivée. |
| `confirm_cost` | booléen | **pro uniquement.** Voir §4.4. |

### 4.4 Le protocole `confirm_cost` (obligatoire, mode pro)

`pro` coûte 20-40 générations **par direction**. Le protocole imposé :

1. Appeler **SANS** `confirm_cost` → l'outil répond avec le coût.
2. **Montrer ce coût à Valentin** et attendre son accord explicite.
3. Rappeler avec `confirm_cost=true`.

> **Ne mets JAMAIS `confirm_cost=true` au premier appel.** Sur 8 directions
> tu engagerais jusqu'à 320 générations — près d'un quart du budget mensuel —
> sans que personne ait vu le prix.

⚠️ En `pro`, `frame_count` est **ignoré** : le nombre d'images est imposé par
la taille du personnage (≤64px → 16 images ; >64px → **4 images seulement**).
Un personnage de 96px en `pro` te rend donc une animation à 4 images, quoi
que tu demandes.

### 4.5 Templates disponibles (mode `template`)

Pour mémoire — à n'utiliser qu'en prototypage.

**Marche/course** : `walk`, `walk-1`, `walk-2`, `walking`, `walking-2` … `walking-10`,
`walking-4-frames`, `walking-6-frames`, `walking-8-frames`, `running-4-frames`,
`running-6-frames`, `running-8-frames`, `crouched-walking`, `sad-walk`, `scary-walk`, `running-slide`

**Attente** : `breathing-idle`, `fight-stance-idle-8-frames`, `crouching`

**Combat** : `cross-punch`, `lead-jab`, `high-kick`, `roundhouse-kick`, `flying-kick`,
`hurricane-kick`, `leg-sweep`, `surprise-uppercut`, `taking-punch`, `fireball`

**Saut/acrobatie** : `jumping-1`, `jumping-2`, `two-footed-jump`, `running-jump`,
`backflip`, `front-flip`

**Divers** : `falling-back-death`, `getting-up`, `drinking`, `picking-up`,
`pushing`, `pull-heavy-object`, `throw-object`

Les quadrupèdes ont leurs propres templates : les lister avec
`get_character()`.

---

## 5. Calculer le coût d'une animation v3 AVANT de lancer

Formule officielle, par direction :

```
coût = plafond( largeur × hauteur × nb_images / 65536 )
```

Appliquée à ce projet :

| Cible | Calcul | Coût/direction | × 8 directions |
|---|---|---:|---:|
| **Troupe 64×64**, 8 images | 64·64·8 / 65536 = 0,5 | **1 gen** | **8 gens** |
| **Troupe 64×64**, 16 images | 64·64·16 / 65536 = 1,0 | **1 gen** | **8 gens** |
| **Héros 96×96**, 8 images | 96·96·8 / 65536 = 1,125 | **2 gens** | **16 gens** |
| **Héros 96×96**, 16 images | 96·96·16 / 65536 = 2,25 | **3 gens** | **24 gens** |

**Budget pour tout refaire proprement en v3 :**

| Chantier | Calcul | Total |
|---|---|---:|
| 12 troupes × 4 animations × 8 dir | 12 × 4 × 8 | **384 gens** |
| 6 héros × 4 animations × 8 dir | 6 × 4 × 16 | **384 gens** |
| **Les deux** | | **768 gens** |

Sur **1354 restantes**, refaire les 12 troupes est confortable ; faire les
deux chantiers passe mais ne laisse plus grand-chose. **Vérifier
`get_balance` avant de commencer, et procéder unité par unité** (8 jobs
simultanés max, cf. §1.4).

> 💡 À 64×64, passer de 8 à 16 images **ne coûte rien de plus** (le plafond
> arrondit 0,5 et 1,0 à 1 génération). Pour les troupes de ce projet,
> **`frame_count=16` est gratuit** sur les animations qui gagnent à être
> fluides. Ne pas s'en priver.

---

## 6. Les autres outils, en bref

### Images libres

| Outil | Coût | Canvas | Pour quoi |
|---|---|---|---|
| `create_image_pixen` | 1 | 16-768/côté, **multiple de 4** ; carré obligatoire sous 32px | Le plus propre sur petits sprites. **Défaut recommandé.** |
| `create_image_pixflux` | 1 | 16-400/côté, aire ≥ 32×32 (donc 16×16 refusé, 16×64 accepté) | Le seul avec **img2img**, **palette imposée** (`color_image`), `isometric`, `shading`. |
| `create_image_pro` | 20-40 | 512×512 carré, 688×384 en 16:9 | Rend **plusieurs candidats** : 64 si ≤42px, 16 si ≤85px, 4 si ≤170px, 1 au-delà. Accepte 4 **références étiquetées**. |

> ⚠️ **`init_image_strength` de pixflux est INVERSÉ** par rapport aux autres
> API d'img2img : c'est ce qui est **CONSERVÉ**. 500 = ne bouge presque pas,
> 300 = retouche subtile, **150 (défaut) = vraie modification**, 50 = ne garde
> que la composition.

> 💡 `create_image_pro` est **facturé par appel, pas par candidat**. À 42px
> tu obtiens 64 propositions pour le prix d'une. C'est l'outil le plus
> rentable pour chercher une direction artistique sur des icônes.

### Objets

- `create_1_direction_object` (20-40 gens, 16-256px) — à ≤170px, rend
  **plusieurs candidats** en statut `review` → inspecter avec `get_object`,
  puis `select_object_frames(indices=[...])` pour garder, ou
  `dismiss_review` pour tout jeter. **Ne pas oublier cette étape** : tant
  qu'elle n'est pas faite, rien n'est finalisé.
- `create_8_direction_object` (20-40 gens, 24-168px) — **jamais pour un
  personnage** (cf. §2).
- `create_object_state` — variante d'un objet (« couvert de mousse »).
- `animate_object` — **`v3` par défaut et recommandé** ; `pro` coûte 20-40
  **par direction**. `replace_existing=true` pour régénérer une direction
  déjà animée.

### Retouche

- `inpaint_image` (20-40 gens, 32×32 à 512×512) — régénère **une zone**, le
  reste reste identique au pixel près. Zone en rectangle
  (`mask_x/y/width/height`) ou masque sur mesure (**BLANC = régénérer,
  NOIR = conserver**).
- `edit_image` (20-40 gens) — réécrit **toute** l'image depuis une consigne,
  en préservant pose et composition. Accepte **plusieurs images d'un coup**,
  avec la même modification appliquée uniformément.
  > 💡 **Facturé sur la grille entière** : modifier 1 frame coûte autant que
  > 16. **Toujours regrouper** les frames d'une animation en un seul appel.
- `animate_image` — anime un sprite quelconque (sans id PixelLab).
  Contrainte : `largeur × hauteur × frames ≤ 524288`.

### Tuiles et décor

- `create_topdown_tileset` — Wang tileset avec autotuilage par coins.
  16 tuiles (4×4) ou 25 (4×8) selon `transition_size` et le mode.
  **Chaînage** : récupérer l'id de tuile de base d'un tileset et le passer en
  `lower_base_tile_id` du suivant pour que océan→plage→herbe se raccordent.
- `create_path_tiles` — 18 configurations de routes avec règles de bordure.
- `create_building_kit` — sols, murs (1 à 3 tuiles de haut), portes, piliers,
  escaliers assortis.
- `create_tiles_pro` — hexagones, isométrique, oblique. Astuce de prompt :
  **numéroter** les tuiles (`"1). grass tile 2). dirt tile 3). stone tile"`).
- `create_isometric_tile`, `create_sidescroller_tileset`.

### Interface

- `create_ui_asset` (20-40 gens, 192-688px) — ⚠️ **les dimensions max sont
  liées au format** : carré ≤512×512, 16:9 ≤688×384, 9:16 ≤384×688,
  4:3 ≤600×448, 3:4 ≤448×600. `688×512` est **refusé** (il tombe en 4:3,
  plafonné à 600×448) — prendre 688×384 ou 512×512.
  - `elements` : éléments nommés, positionnés automatiquement — `button`,
    `icon_button`, `toolbar`, `tab`, `panel`, `window`, `health_bar`,
    `avatar`, `triangle`, `pentagon`, `hexagon`, `octagon`.
  - `pieces` : formes sur mesure (`rounded_rect`, `circle`, `polygon`).
    ⚠️ Les coordonnées sont sur un **canevas virtuel** (grand côté 0-512,
    petit côté mis à l'échelle du format), **pas** sur la taille de sortie :
    un panneau 16:9 se dessine sur une grille 512×288.
  - `style_image_base64` : le levier **le plus fort** pour coller à un jeu
    existant (palette, échelle de pixel, contours, ombrage). Seul le style
    est copié, jamais le contenu ni la disposition.
- `create_font` (25 gens) — atlas + vrai fichier `.ttf`. `glyph_px` : 8, 16,
  32 ou 64.

#### ⚠️ Les deux pièges UI que ce projet a déjà payés

Ils ne sont **pas** dans la documentation PixelLab — ils viennent de la
session du 2026-08-23 sur ce dépôt.

**1. Marge transparente qui casse le 9-slice.** Les assets d'interface
arrivent **centrés dans un canevas, avec une marge transparente autour**
(mesuré : **~54 px sur un 512×512**). En CSS, `border-image` mesure sa
découpe **depuis le bord de l'IMAGE** : la découpe tombe donc dans le vide
au lieu de tomber sur le décor, et le cadre s'affiche comme **une bande
sombre sans motif**. Rien n'indique l'erreur — ça a juste l'air raté.

**2. PixelLab renvoie parfois une PLANCHE.** Au lieu de l'élément demandé,
tu peux recevoir une planche de plusieurs éléments (une bannière **plus**
une série de boutons) dans une seule image.

✅ **Le correctif est déjà outillé dans le dépôt** :

```bash
# Recadre sur le contenu visible, et affiche l'épaisseur de bande
# décorative détectée (à reporter dans border-image-slice)
node tools/crop-asset.js entree.png sortie.png

# Si l'image est une planche : découper d'abord la zone voulue
node tools/crop-asset.js planche.png bouton.png --region 0,320,512,120
```

> 📌 **Toujours passer un asset d'interface PixelLab par `crop-asset.js`
> avant de le brancher en `border-image`.** Et ne pas oublier que la charte
> visuelle du projet (violet = interface, or = monnaie) est définie en tête
> de `src/ui/styles.css` — la respecter en décrivant l'asset.
- `create_portrait_character` — portrait ⇄ sprite, dans les deux sens.

---

## 7. Récupérer les fichiers

- `get_character` / `get_object` rendent les URL de chaque rotation et de
  chaque image d'animation, plus un lien `download`.
- **Les UUID font office de clé d'accès** : les URL de téléchargement ne
  demandent aucune authentification.
- Les assets sont **permanents**, inutile de régénérer ce qui existe déjà —
  `list_characters` / `list_objects` avant de créer quoi que ce soit.
- `add_to_project(project_id, asset_id)` autorise un projet Game Builder à
  utiliser un asset créé ailleurs, **sans le régénérer ni le repayer**.

Convention locale de ce projet : les animations téléchargées vivent dans
`public/assets/preview/troops/<unite>/animations/<anim>/<direction>/frame_N.png`,
avec la visionneuse `public/preview.html`.

---

## 8. Recette : réparer les animations ratées

Ordre imposé, parce que **il n'existe aucun paramètre d'écrasement** : une
animation déjà présente sur une direction est simplement **sautée en
silence** si tu relances dessus.

```
1) get_character(character_id)
      → relever le [group: <uuid>] de l'animation à refaire

2) delete_animation(character_id, animation_group_id="<uuid>")
      → sans direction : supprime les 8 d'un coup

3) animate_character(
      character_id      = "...",
      mode              = "v3",
      action_description= "<le geste PROPRE à cette unité>",
      animation_name    = "attack",
      frame_count       = 16,          # gratuit en 64x64, cf. §5
      directions        = ["south","south-east","east","north-east",
                           "north","north-west","west","south-west"])

4) attendre (~2-4 min), puis get_character pour vérifier les 8 directions

5) REGARDER LE RÉSULTAT À L'ŒIL avant de passer à l'unité suivante
```

**Descriptions suggérées pour les 12 troupes** (à ajuster) :

| Unité | `attack` |
|---|---|
| Gobelin | `stabbing forward quickly with a short dagger` |
| Squelette | `slashing with a rusty sword, bones rattling` |
| Orc | `heavy overhead axe swing with both hands` |
| **Sagittaire gobelin** | **`drawing a bow and releasing an arrow`** |
| Goule | `lunging forward and clawing with both hands` |
| Troll | `wide sweeping club smash` |
| Ogre briseur | `slow heavy two-handed hammer slam` |
| **Nécromancien** | **`raising a staff and casting a dark spell`** |
| **Harpie** | **`diving forward with talons extended, wings spread`** |
| Golem d'os | `smashing down with a massive bone fist` |
| Liche | `raising both arms, channelling necrotic energy` |
| Démon | `swiping with clawed arms, wings flaring` |

Et pour `move`, la charte du projet demande un **trot d'assaut** (mi-marche
mi-course, façon Clash of Clans), pas une course générique :
`"jogging forward in a determined combat trot"` — en adaptant : la harpie
vole (`"flying forward, wings beating steadily"`), le golem d'os est lourd
(`"lumbering forward with heavy stomping steps"`).

> ⚠️ **Procéder unité par unité**, jamais 12 en parallèle : 8 directions =
> 8 jobs = tout le quota Tier 1 (§1.4). Et **regarder chaque résultat** avant
> d'enchaîner — relancer 12 unités d'un coup sur un prompt qui ne marche pas,
> c'est exactement l'erreur qui a produit le problème d'origine.

---

## 9. Les pièges, en un coup d'œil

1. **Le mode `pro` ignore silencieusement la moitié de tes paramètres**
   (`n_directions`, `outline`, `shading`, `detail`, `text_guidance_scale`,
   `proportions`). `v3` en ignore aussi plusieurs. **Aucune erreur n'est
   levée.** Vérifie le résultat, ne fais pas confiance à l'absence d'erreur.

2. **`animate_character(mode="v3")` n'anime que `south`** si `directions`
   n'est pas passé. La charte du projet impose les 8 → toujours les lister.

3. **`animation_name` n'est PAS hérité** quand tu complètes un groupe via
   `animation_group_id`. Si tu l'omets, les nouvelles directions se
   retrouvent sans nom et le groupe **semble renommé** (« attack » devient
   « cross-punch-6-frames »). **Repasse toujours le nom existant.**

4. **Impossible d'écraser une animation.** Relancer sur une direction déjà
   animée est **ignoré sans erreur**. → `delete_animation` d'abord.

5. **Le base64 est tronqué par les clients MCP** sur les grosses images, ce
   qui corrompt l'entrée sans message clair. **Préférer systématiquement les
   variantes `_url`.**

6. **`init_image_strength` (pixflux) est inversé** : c'est ce qui est
   conservé, pas ce qui est modifié.

7. **`create_1_direction_object` laisse un statut `review`** à finaliser
   (`select_object_frames` ou `dismiss_review`). Oublier cette étape laisse
   l'objet inachevé.

8. **`create_ui_asset` : les dimensions max dépendent du format**, elles ne
   se combinent pas librement (`688×512` refusé). Et **tout asset
   d'interface doit passer par `node tools/crop-asset.js`** avant d'être
   branché en `border-image` : la marge transparente (~54 px sur un 512×512)
   casse le 9-slice en silence, et PixelLab renvoie parfois une planche
   entière au lieu de l'élément demandé. Voir §6.

9. **En mode `pro`, `frame_count` est ignoré** — un personnage >64px ne
   donnera que **4 images**, quoi que tu demandes.

10. **Le budget est partagé entre toutes les IA.** `get_balance` d'abord.

11. **`create_character_state` conserve délibérément le visage** : c'est une
    variante du même individu, jamais un nouveau personnage.

---

## 10. Liste de contrôle avant de lancer une campagne

- [ ] `get_balance` — assez de générations ? (budget **partagé**)
- [ ] Coût estimé avec la formule du §5, et annoncé à Valentin si conséquent
- [ ] Si le budget bloque une vraie montée en qualité : **le dire et proposer
      le palier supérieur (~5000 générations, §1.1 bis)** — plutôt que de
      rabattre la qualité en silence
- [ ] `list_characters` — l'asset n'existe pas déjà ?
- [ ] Mode choisi **explicitement** : **`v3` par défaut**, jamais `template`
      pour du définitif, et **`pro` évité** sauf cas précis validé (§1.1 ter)
- [ ] `directions` : les 8 listées explicitement (règle absolue du projet)
- [ ] `action_description` propre à CETTE unité, mouvement seulement
- [ ] Dimensions conformes à la charte (troupes 64×64, héros 96×96, murs
      32×32… voir CLAUDE.md)
- [ ] Nom conforme (`"<nom> - <type> <rarete>"`, voir CLAUDE.md)
- [ ] Une unité à la fois (8 jobs simultanés max en Tier 1)
- [ ] **Résultat regardé à l'œil** avant d'enchaîner
- [ ] Entrée ajoutée dans JOURNAL.md + STATUS.md mis à jour

---

## 11. Leçons de terrain récupérées ailleurs

> Ces points viennent d'un skill PixelLab tiers (plugin « mcpmarket-me »,
> analysé le 2026-08-23 puis **écarté** — voir la note en fin de section).
> Seuls les enseignements **vérifiables et applicables ici** ont été gardés,
> et corrigés au passage.

### 11.1 Ne JAMAIS écrire une image avec l'outil Write

L'outil `Write` est **texte uniquement** (UTF-8). Y passer des octets PNG
décodés depuis du base64 produit un fichier qui *ressemble* à une image mais
ne contient que des octets nuls. Le retour d'expérience cité mentionne
**145 fichiers cassés** produits ainsi, tous d'apparence normale.

✅ Toujours passer par un téléchargement binaire, puis **vérifier** :

```bash
curl -L --fail -o sprite.png "<url_pixellab>"
file sprite.png      # DOIT afficher "PNG image data", pas "data"
```

### 11.2 `curl -L` obligatoire sur les téléchargements PixelLab

L'API répond par une **redirection 302** vers le stockage. Sans `-L`, tu
récupères un fichier de **0 octet** sans erreur visible. Toujours
`curl -L --fail`.

### 11.3 Ne pas utiliser `create_character` pour une créature sans jambes

`create_character` s'appuie sur un squelette **humanoïde ou quadrupède**.
Pour une créature amorphe (blob, slime, champignon, nuée), le squelette
**force des jambes et des bras** qui n'ont aucun sens.
→ Passer par `create_1_direction_object` / `create_map_object`, ou par
`create_character(mode="v3", reference_image_url=...)` avec une référence qui
impose la silhouette.

*Applicable ici :* aucune troupe actuelle n'est concernée, mais la **Harpie**
(ailes) et le **Golem d'os** sont des cas limites — c'est probablement une des
raisons pour lesquelles leur animation en mode `template` rend mal.

### 11.4 Un petit objet de jeu ne doit pas être une tuile

Une tuile 16×16 utilisée comme minuscule objet en jeu (gemme d'XP, orbe de
soin, projectile) rend **blocaille**. Des formes tracées par code (cercles,
triangles via l'API Graphics de Phaser) rendent mieux à cette échelle.
Réserver les tuiles générées aux éléments affichés à leur taille réelle
(décor, interface).

### 11.5 Vérifier l'orientation des tuiles d'angle

Les noms des tuiles d'angle ne correspondent pas toujours à ce qu'elles
montrent (« corner south to east » pouvant représenter ouest→sud).
**Regarder à fort zoom avant d'intégrer.** Un tileset Wang
(`create_topdown_tileset`) évite complètement le problème, puisque le
placement est déduit des coins et non d'un nom.

### 11.6 ⚠️ Ce qu'il ne fallait PAS reprendre de ce skill

Consigné pour qu'une IA suivante ne réintroduise pas ces erreurs si elle
retombe sur ce skill ou un équivalent :

- **`n_tiles` n'existe pas.** Le skill affirme « `n_tiles` must match
  description count » pour `create_tiles_pro` ; ce paramètre est **absent du
  schéma réel** (le nombre de tuiles est déduit de `tile_size`).
- **« Toujours `outline: lineless` »** y est présenté comme une règle, avec
  la mention « user preference! ». C'est la préférence artistique **d'un
  autre projet**. Ici, la direction artistique est fixée par
  [CLAUDE.md](../CLAUDE.md) et [STATUS.md](STATUS.md).
- **« West = sprite East retourné (`setFlipX`) »** : contraire à la règle
  absolue de ce projet, qui impose de générer **les 8 directions**.
  Retourner l'est donne un personnage dont l'équipement change de main.
- **« Le chaînage par `lower_base_tile_id` peut échouer, générer
  indépendamment »** : contredit la documentation officielle, qui décrit ce
  chaînage comme le mécanisme prévu pour raccorder des terrains.
- Tout le bloc « API v2 en REST direct » : il contourne le MCP et impose de
  gérer une clé API séparée. Inutile ici, le MCP couvre le besoin.

---

## 12. Index EXHAUSTIF des 79 outils

> Vérifié par audit automatique le 2026-08-23 : **les 79 outils du serveur
> MCP PixelLab figurent dans ce fichier.** Si tu ajoutes un outil ici,
> relance l'audit (script en fin de section).

### Le schéma qui se répète

Presque toute famille d'assets suit le même quatuor :

```
create_<truc>   → lance la génération, rend un id TOUT DE SUITE
get_<truc>      → état d'avancement, puis URLs quand c'est fini
list_<truc>s    → retrouver ce qui existe déjà (À FAIRE AVANT DE CRÉER)
delete_<truc>   → supprimer
```

⚠️ **Deux exceptions** : `create_path_tiles` et `create_building_kit` se
suivent avec **`get_tiles_pro`**, pas avec un `get_` à leur nom.

### 🧍 Characters

| Outil | Rôle |
|---|---|
| `create_character` | Le personnage et ses rotations (§3) |
| `animate_character` | **Les animations (§4 — le point critique)** |
| `delete_animation` | Supprimer une animation (**obligatoire avant de refaire**, §8) |
| `create_character_state` | Variante du MÊME individu (tenue, état) |
| `create_portrait_character` | Portrait ⇄ sprite, dans les deux sens |
| `get_portrait_character` | Suivi de la conversion ci-dessus |
| `set_character_portrait` | Attacher un portrait à un personnage (prérequis de la voix) |
| `create_vocal_animation` | Jeu de positions de bouche — **payant une seule fois** |
| `get_vocal_animation` | Suivi / récupération des visèmes |
| `create_talking_gif` | Texte → GIF parlant, **GRATUIT et illimité** |
| `get_lip_sync` | Récupérer un lip-sync produit |
| `list_characters` / `get_character` | Retrouver, inspecter (animations, URLs) |
| `update_character_tags` | Ranger par étiquettes |
| `delete_character` | Supprimer |

### 📦 Objects

| Outil | Rôle |
|---|---|
| `create_1_direction_object` | Objet vu d'un angle — **rend des candidats à trier** |
| `create_8_direction_object` | Objet sur 8 angles (⚠️ jamais pour un personnage) |
| `animate_object` | Animer (`v3` par défaut ; `pro` = 20-40 gens **par direction**) |
| `create_object_state` | Variante (« couvert de mousse ») |
| `select_object_frames` | **Garder** certains candidats → objets finalisés |
| `dismiss_review` | **Tout jeter** — l'autre issue possible du tri |
| `list_objects` / `get_object` | Retrouver, inspecter |
| `update_object_tags` / `delete_object` | Ranger, supprimer |

### 🖼️ UI

| Outil | Rôle |
|---|---|
| `create_ui_asset` | Panneaux, boutons, barres (§6 + **les 2 pièges**) |
| `list_ui_assets` / `get_ui_asset` / `delete_ui_asset` | Gestion |
| `create_font` | Police pixel → atlas + vrai `.ttf` (25 gens) |
| `get_font` | Récupérer l'atlas et le `.ttf` |

### 🗺️ Maps

| Outil | Rôle |
|---|---|
| `create_map` | Carte vide, amorcée par un tileset (§2.1) |
| `edit_map` | **Peindre** le terrain (`rect`, `path`, `"none"` efface) |
| `get_map` | Grille ASCII — dit **où**, jamais **à quoi ça ressemble** |
| `view_map` | **Image rendue** — le seul moyen de juger l'aspect |
| `list_maps` / `delete_map` | Gestion |
| `create_map_object` | Objet assorti au style d'un décor |
| `place_map_object` | Poser un objet **ou un personnage** sur une case |
| `move_map_object` / `remove_map_object` | Déplacer, retirer une pose |
| `list_map_objects` / `get_map_object` | Ce qui est posé sur la carte |

### 🧱 Tuiles et tilesets (la matière première des Maps)

| Outil | Rôle |
|---|---|
| `create_topdown_tileset` | **Wang tileset** vu de dessus, raccords automatiques |
| `create_sidescroller_tileset` | Plateformes de jeu de plateforme |
| `create_isometric_tile` | Une tuile isométrique |
| `create_tiles_pro` | Hexagones / isométrique / oblique, plusieurs tuiles d'un coup |
| `create_path_tiles` | Routes et chemins connectables (18 configurations) |
| `create_building_kit` | Sols, murs, portes, piliers, escaliers assortis |
| `get_topdown_tileset` / `list_topdown_tilesets` / `delete_topdown_tileset` | Gestion |
| `get_sidescroller_tileset` / `list_sidescroller_tilesets` / `delete_sidescroller_tileset` | Gestion |
| `get_isometric_tile` / `list_isometric_tiles` / `delete_isometric_tile` | Gestion |
| `get_tiles_pro` / `list_tiles_pro` / `delete_tiles_pro` | Gestion — **et suivi de `create_path_tiles` et `create_building_kit`** |

### 🎨 Images libres (hors des 4 catégories)

| Outil | Rôle |
|---|---|
| `create_image_pixen` | Image depuis du texte — **le plus propre, 1 gen** |
| `create_image_pixflux` | Idem + img2img, palette imposée, isométrique |
| `create_image_pro` | Qualité max, **rend plusieurs candidats** (20-40 gens) |
| `inpaint_image` | Réparer **une zone**, le reste intact |
| `edit_image` | Modifier toute l'image (**regrouper les frames !**) |
| `animate_image` | Animer un sprite quelconque, sans id PixelLab |
| `get_image` | Suivi commun à tous les outils d'image ci-dessus |

### ⚙️ Compte, tâches, projets

| Outil | Rôle |
|---|---|
| `get_balance` | **Générations restantes — À APPELER EN PREMIER** |
| `list_jobs` | Ce qui tourne (utile quand le quota semble bloqué) |
| `cancel_job` | Libérer un créneau pris par un job coincé |
| `list_projects` | Projets Game Builder + URL de clone git |
| `add_to_project` | Autoriser un projet à utiliser un asset **déjà payé** (évite de le regénérer) |

### 🤖 Agents déployés — *sans rapport avec la génération d'assets*

PixelLab permet aussi de **déployer des agents conversationnels**. Rien à
voir avec les sprites : à ignorer pour ce projet, listé pour que personne ne
perde de temps à chercher à quoi ça sert.

| Outil | Rôle |
|---|---|
| `agent_list` | Lister ses agents déployés |
| `agent_talk` | Leur parler pour tester leurs réponses |
| `agent_inspect` | Déboguer un agent en fonctionnement (traces, mémoire) |
| `agent_feedback` | **Signaler un souci sur un outil MCP à PixelLab** (bug, confusion, manque) |

### 📚 Aide en ligne

| Outil | Rôle |
|---|---|
| `agent_help` | Documentation officielle PixelLab, en direct |
| `search_knowledge` | Base de connaissances Phaser / TypeScript / Vite |

### Refaire l'audit après une évolution de l'API

```bash
# Lister les outils réellement exposés, puis vérifier que chacun
# est cité dans ce fichier. Toute ligne affichée = trou à combler.
while read t; do
  grep -q "\b$t\b" docs/PIXELLAB_MODE_EMPLOI.md || echo "MANQUANT: $t"
done < liste_des_outils.txt
```

---

## 13. S'informer plus loin

Deux outils interrogent la documentation officielle en direct — **les
préférer à un souvenir approximatif**, l'API bouge :

- `agent_help(question=...)` — documentation PixelLab (outils, workflows,
  facturation, limites). C'est la source de la moitié de ce fichier.
- `search_knowledge(query=...)` — base de connaissances Phaser / TypeScript /
  Vite (patterns de jeu, caméra, collisions). Utile au-delà de PixelLab,
  ce projet étant justement en Phaser + Vite.
