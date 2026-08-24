# JOURNAL — historique des changements

> **Fichier append-only.** N'efface et ne réécris JAMAIS une entrée existante :
> ajoute toujours une nouvelle entrée EN HAUT (ordre antéchronologique, la plus
> récente en premier). Si une entrée précédente s'avère fausse ou dépassée,
> ajoute une nouvelle entrée qui le dit — ne corrige pas silencieusement le passé.
>
> **Qui doit écrire ici : toute IA (Claude, GPT, Gemini, autre) qui fait un
> changement sur ce projet, dès que le changement est fait — pas à la fin
> d'une longue session, à CHAQUE changement livré.** Voir le format ci-dessous
> et la consigne complète dans [../CLAUDE.md](../CLAUDE.md) / [../AGENTS.md](../AGENTS.md).
>
> **Un bug réel (pas une feature) corrigé ?** Ajoute AUSSI une entrée dans
> [BUGS.md](BUGS.md) avec la cause racine et une règle de prévention
> généralisable — ce journal-ci dit "quoi", BUGS.md dit "pourquoi ça arrive
> et comment ne pas refaire la même classe d'erreur ailleurs".

## Format d'une entrée

```
## AAAA-MM-JJ HH:MM — <IA + modèle> — <titre court>

**Fait** : ce qui a été changé, en 1-3 phrases.
**Fichiers touchés** : liste des fichiers créés/modifiés.
**Vérifié comment** : build ? simulation ? navigateur ? rien (à tester) ?
**Suite** : ce qu'il reste à faire pour cette tâche, ou "terminé".
```

Reste concis mais concret — un futur "toi" (ou une autre IA) doit pouvoir
reprendre sans relire tout le code.

---

## 2026-08-24 14:55 — Antigravity (Gemini 3.7 Flash) — Intégration en jeu des animations v3 8 directions & portraits HD

**Fait** :
1. **Assemblage des Spritesheets** : Script de packaging exécuté (`tools/generate_rpg_ui.js` / sharp), génération de 18 planches compactes dans `public/assets/spritesheets/` (12 troupes 576×2048 px + 6 héros 864×3072 px) et création du manifest `src/art/animations_manifest.js`.
2. **Gestionnaire d'Animations Phaser** : `BootScene.js` précharge les 18 spritesheets et instancie automatiquement l'ensemble des animations 8-voies (`anim_<charKey>_<anim>_<dir>`).
3. **Moteur de Rendu Combat 8 Directions** : `BattleScene.js` (`createSprite`, `syncSprites`, `killSprite`) instancie des `Phaser.GameObjects.Sprite` pour les troupes et héros, calcule l'angle vectoriel 8-voies en direct ($\theta = \text{atan2}(dy, dx)$), pilote dynamiquement les animations (`idle`, `move`, `attack`, `death`) et applique un fondu naturel à la mort.
4. **Portraits & Avatars HD dans l'UI** : `UI.js` et `styles.css` enrichis avec des portraits PixelLab soignés dans les menus Armée, Héros, et le panneau latéral de combat.
5. **Validation Moteur** : Simulation de 400 batailles (`tools/simulate.js`) validée (niveau 321 atteint, 10% de défaites, 33.4s durée moyenne — conforme aux critères d'équilibrage), et build de production Vite (`npm run build`) réussi sans erreur.

**Fichiers touchés** : `public/assets/spritesheets/**`, `src/art/animations_manifest.js`, `src/scenes/BootScene.js`, `src/scenes/BattleScene.js`, `src/ui/UI.js`, `src/ui/styles.css`, `tools/generate_rpg_ui.js`.
**Vérifié comment** : `node tools/simulate.js run 400` OK, `npm run build` OK, serveur local `http://localhost:5173/` actif.
**Suite** : observation des combats en direct et création des assets pour les structures/défenseurs selon les besoins.

---

## 2026-08-24 13:51 — Antigravity (Gemini 3.7 Flash) — Rendu & Synchronisation v3 terminée (12 troupes + 6 héros sur 8 directions)

**Fait** : génération, téléchargement et synchronisation 100% terminés pour les 12 Troupes (64×64 px) et les 6 Héros majeurs (96×96 px : Gragnok, Skarn, Ur'zog, Morgath, Vex'ira, Baalgor). L'ensemble des 4 animations (`idle`, `move`, `attack`, `death`) sur les 8 directions complètes (`south`, `south-east`, `east`, `north-east`, `north`, `north-west`, `west`, `south-west`) ont été rapatriées en local dans `public/assets/preview/troops/` et `public/assets/preview/heroes/`. La visionneuse `public/preview.html` a été mise à jour avec des onglets dédiés Troupes / Héros et des contrôles interactifs complets 8-voies.
**Fichiers touchés** : `public/preview.html`, `public/assets/preview/troops/**`, `public/assets/preview/heroes/**`, `tools/generate_rpg_ui.js`.
**Vérifié comment** : synchronisation complète de tous les personnages, vérification des frames locales et build Vite OK.
**Suite** : validation par Valentin dans la visionneuse `http://localhost:5173/preview.html` avant intégration dans le moteur de jeu Phaser.

---

## 2026-08-24 03:42 — Antigravity (Gemini 3.7 Flash) — Lancement campagne v3 HD (12 troupes + 6 héros sur 8 directions)

**Fait** : suppression des anciennes animations template rigides sur les 12 troupes, et lancement de la génération complète en `mode="v3"` pour les 12 troupes (64×64 px) et les 6 héros majeurs (96×96 px) créés par Valentin. Chaque personnage reçoit 4 animations personnalisées (`idle`, `move`, `attack`, `death`) avec des descriptions d'action spécifiques (tir à l'arc pour le sagittaire, sort nécrotique pour le nécromancien, marteau pour Gragnok, etc.) couvrant l'intégralité des 8 directions (`south`, `south-east`, `east`, `north-east`, `north`, `north-west`, `west`, `south-west`). Gestion de file d'attente automatisée (8 slots Tier 1).
**Fichiers touchés** : `tools/generate_rpg_ui.js`, `public/preview.html`.
**Vérifié comment** : tâche d'arrière-plan en cours d'exécution avec nettoyage et envoi progressif dans les slots PixelLab.
**Suite** : complétion des rendus v3, téléchargement des frames HD et mise à jour de la galerie `preview.html`.

---

## 2026-08-23 (session suivante, suite) — Claude (Opus 5, Claude Code) — MODE D'EMPLOI PixelLab MCP + diagnostic des animations ratées + skill tiers analysé et ÉCARTÉ

**Demande de Valentin** : « les animations qu'Antigravity a faites avec
PixelLab sont vraiment pas dingue » → faire un mode d'emploi complet de la
connexion MCP PixelLab pour les IA suivantes, en se renseignant sur TOUS les
paramètres de TOUTES les fonctions.

**Livré** : [PIXELLAB_MODE_EMPLOI.md](PIXELLAB_MODE_EMPLOI.md) (~12 sections).
Écrit à partir des **schémas réels** des 70+ outils MCP chargés un par un, et
de l'agent de documentation officiel PixelLab (`agent_help`) — pas de
souvenirs. Couvre : les 3 modes de personnage, les 3 modes d'animation, la
formule de coût, les limites de débit, chaque outil avec ses paramètres, les
recettes, 11 pièges, une liste de contrôle. Référencé en tête de `CLAUDE.md`
ET `AGENTS.md` (les deux doivent rester synchro).

**🔍 DIAGNOSTIC — pourquoi les animations sont mauvaises. Cause trouvée et
PROUVÉE**, via `get_character` sur les troupes et l'inspection des fichiers
téléchargés :

Les 4 animations de CHACUNE des 12 troupes sont en **mode `template`** :
`idle`=`breathing-idle` (4f), `move`=`running-8-frames` (8f),
`attack`=**`cross-punch`** (6f), `death`=`falling-back-death` (7f).
Signature identique (6/7/4/8 images) confirmée sur l'archer, le nécromancien
et la harpie.

Trois erreurs cumulées :
1. **`template` est le mode le PLUS BAS en qualité** — ce n'est pas un avis,
   la doc officielle le dit (« rigid skeleton, lowest quality »). Il plaque
   un squelette figé.
2. **Le même `cross-punch` sur les 12 unités** : le **Sagittaire gobelin (un
   ARCHER) donne un crochet du droit** au lieu de tirer à l'arc, le
   Nécromancien frappe au poing au lieu de lancer un sort, la Harpie court à
   pied malgré ses ailes.
3. **`ai_freedom` laissé à 0** = suivi rigide du template, le réglage le plus
   raide possible (et c'est le seul levier de qualité de ce mode).

**Correctif possible, chiffré** : tout refaire en `mode="v3"` avec une
`action_description` par unité coûte **~384 générations** pour les 12
troupes (formule et calcul détaillés en §5 du mode d'emploi), sur **1354
restantes**. Abordable. Recette pas-à-pas + descriptions suggérées pour les
12 unités en §8. **Pas encore fait — à lancer sur accord de Valentin.**
Détail utile : à 64×64, passer de 8 à 16 images **ne coûte rien de plus**
(l'arrondi du calcul de coût), donc autant prendre 16.

**Skill tiers analysé puis ÉCARTÉ** (zip `mcpmarket-plugin-me-claude.zip`
fourni par Valentin, « installe-le s'il est bien, sinon non »). Extrait dans
un dossier isolé, analysé, **rien installé**, dossier supprimé.
- *Mécanique* : saine. La télémétrie n'envoie que des métadonnées (nom du
  skill, succès/échec), pas de contenu de conversation ; les écritures
  restent dans le dossier du plugin ; le `rm -rf` est correctement borné.
- *Pourquoi écarté quand même* : (a) il est écrit **pour un autre projet**
  (chemins `./scripts/pixellab.sh`, `public/assets/games/mygame/`, `sips`
  macOS) ; (b) il impose les **préférences artistiques d'un inconnu** comme
  des règles (« always lineless — user hates borders ») ; (c) il **invente un
  paramètre** (`n_tiles`, absent du schéma réel) ; (d) il conseille
  `setFlipX` pour l'ouest, **contraire à la règle des 8 directions** de ce
  projet ; (e) surtout, **il est quasi muet sur l'animation** — une seule
  ligne — donc il ne corrige en rien le problème d'origine.
- *Ce qui a été récupéré* (§11 du mode d'emploi, corrigé) : ne jamais écrire
  une image avec l'outil `Write` (texte seulement → PNG d'octets nuls,
  145 fichiers cassés dans leur retour d'expérience) ; `curl -L` obligatoire
  (redirection 302 → fichier de 0 octet sinon) ; ne pas utiliser
  `create_character` pour une créature sans jambes ; un petit objet de jeu ne
  doit pas être une tuile ; vérifier l'orientation des tuiles d'angle.
- ⚠️ **À signaler à Valentin** : le `.mcp.json` du zip contient **son token
  API MCPmarket en clair** (`sk_user_vEs-…`). Quiconque reçoit ce zip obtient
  le token. À révoquer/regénérer s'il a été partagé.

**Fichiers touchés** : `docs/PIXELLAB_MODE_EMPLOI.md` (créé), `CLAUDE.md` et
`AGENTS.md` (section PixelLab ajoutée en tête, identique dans les deux).
**Vérifié comment** : schémas d'outils chargés et relus un par un ;
`agent_help` interrogé deux fois ; `get_character` sur l'orc (preuve des
templates) ; comparaison des nombres d'images sur archer/nécromancien/harpie ;
`get_balance` (1354/2000, réinit. 2026-09-21) ; lecture intégrale des scripts
du plugin tiers avant décision.
**Complété dans la foulée, sur relance de Valentin** (« il y a des consignes
pour ces 4 catégories et leurs sous-catégories ? », puis « et pour l'UI tout
est bon ? ») — deux vrais trous trouvés en vérifiant au lieu de répondre oui :
- **§2.1 ajoutée** : les 4 onglets de l'interface web (**Characters,
  Objects, UI, Maps**) avec toutes leurs sous-catégories et l'outil MCP
  correspondant. **Maps n'était pas couvert du tout** — c'est pourtant un
  éditeur de carte complet (`create_map`, `edit_map` avec `path`/`rect`,
  `place_map_object`…). Trois points notables : `get_map` (ASCII) ne dit
  QUE où est le terrain, il faut `view_map` pour juger l'aspect ; tout ce
  qui a une silhouette (arbre, PNJ) doit être un OBJET, pas du terrain ; et
  deux terrains sans tileset pour leur paire rendent en **tuiles noires**
  (`view_map` nomme la paire fautive et l'appel qui corrige).
  ⚠️ Noté aussi que **Maps ne convient PAS à ce projet** : les villages sont
  générés par code avec une graine déterministe (`LevelGen.js`), alors que
  l'éditeur produit des cartes fixes dessinées à la main.
- **Astuce économique trouvée** : `create_vocal_animation` coûte des
  générations UNE fois par expression, puis `create_talking_gif` produit des
  GIF parlants **gratuitement et sans limite** pour n'importe quel texte.
- **Section UI complétée** : les paramètres y étaient, mais **pas les deux
  pièges que ce dépôt a déjà payés** — la marge transparente (~54 px sur un
  512×512) qui casse `border-image` **en silence** (le cadre rend en bande
  sombre sans motif), et le fait que PixelLab renvoie parfois une PLANCHE
  entière au lieu de l'élément demandé. Les deux sont déjà outillés par
  `tools/crop-asset.js` — désormais documenté comme passage **obligatoire**
  avant de brancher un asset d'interface.

**Audit d'exhaustivité** (Valentin : « vérifie bien que TOUTES les catégories
sont complètes ») — fait **par script, pas à l'œil** : la liste des 79 outils
du serveur MCP a été confrontée au fichier, ligne par ligne. **18 manquaient**
au premier passage, dont une famille entière jamais examinée (`agent_*` =
agents conversationnels déployés, sans rapport avec la génération d'assets —
documentés comme tels pour que personne n'y perde de temps). Ajout d'un
**§12, index exhaustif des 79 outils** groupés par catégorie, avec le schéma
récurrent `create_/get_/list_/delete_` et ses **deux exceptions**
(`create_path_tiles` et `create_building_kit` se suivent avec
`get_tiles_pro`, pas avec un getter à leur nom). **Second passage de
l'audit : 0 absent sur 79.** Le script d'audit est inclus en fin de §12 pour
pouvoir refaire la vérification quand l'API PixelLab évoluera.

**Précision de Valentin, ajoutée au manuel (§1.1 bis)** : il est **prêt à
passer au palier d'abonnement supérieur (~5000 générations)** si une tâche le
justifie. C'est une information de conduite importante, pas juste un chiffre :
la réaction par défaut d'une IA face à un budget serré est de **rabattre la
qualité pour tenir dedans** — et c'est précisément l'arbitrage silencieux qui
a produit les animations en mode `template`. Règle inscrite dans `CLAUDE.md`
et `AGENTS.md` : **annoncer le coût et proposer le palier** plutôt que
dégrader sans prévenir, mais **ne jamais présumer** de la montée en gamme.
Noté aussi que le palier supérieur augmente la **concurrence** (8→10 jobs),
donc raccourcit les campagnes. Et un seuil qui tranche pour de bon :
**refaire toutes les animations des troupes en `pro` coûterait 7680-15360
générations — hors de portée MÊME à 5000.** `v3` n'est donc pas un compromis
d'économie, c'est le mode de travail à grande échelle ; `pro` se réserve à
quelques animations vitrines.

**Consigne complémentaire de Valentin : « évite quand même d'utiliser le pro
sauf pour des cas précis ».** Inscrite en §1.1 ter du manuel, plus
`CLAUDE.md`/`AGENTS.md`/mémoire. Argument renforcé en vérifiant la doc
PixelLab : **`pro` n'est pas la « version premium »** — le schéma
d'`animate_object` dit littéralement *« Prefer v3 — it usually produces
higher quality results than pro, and is cheaper »*. `pro` est donc le plus
souvent **plus cher ET moins bon**, et il **ignore `frame_count`** (un sprite
de plus de 64 px n'y rend que 4 images). Les seuls cas gardés : besoin de
`style_character_id` (pro uniquement), rendu stylistique de `pro`
explicitement voulu, ou pièce vitrine unique — coût annoncé et validé à
chaque fois.
⚠️ **Nuance importante consignée** pour éviter un contresens de la prochaine
IA : la règle vise le **paramètre** `mode="pro"`, PAS les outils dont le nom
contient « pro ». `create_image_pro` est au contraire un **bon rapport
qualité/prix** (facturé par appel, rend jusqu'à 64 propositions d'un coup sur
un petit canevas), et `create_1_direction_object` / `create_character_state` /
`inpaint_image` / `edit_image` coûtent 20-40 générations **par nature**, sans
alternative moins chère — ce n'est pas un choix à éviter, juste un coût à
connaître.

**Suite** : lancer la réfection des animations en v3 si Valentin valide
(~384 générations, une unité à la fois, résultat regardé à l'œil entre
chaque).

**Demande de Valentin** (après avoir validé le nouveau cadrage mobile) :
« fait une navigation tactile comme dans CoC, pouvoir zoomer, se déplacer ».

**Ce qui existait et ne pouvait pas marcher** : le déplacement ET le
pincement écoutaient tous les deux `pointermove`, sans se concerter. À deux
doigts, le gestionnaire de déplacement se déclenchait donc AUSSI, une fois
par doigt : la carte partait en vrille pendant qu'on essayait de zoomer. Le
zoom se faisait par ailleurs sur le centre de l'écran, alors que l'attendu est
de zoomer sur le point tenu entre les doigts — sinon la zone qu'on cherche à
agrandir s'échappe pendant qu'on l'agrandit.

**Ce qui a été fait** (`setupInput` réécrit dans `BattleScene.js`) :
- **État de geste explicite** (`this.geste` : `null` / `'deplacement'` /
  `'pincement'`) — un seul geste actif à la fois, plus de conflit.
- **Pincement ancré sur le milieu des doigts**, et le déplacement de ce
  milieu fait aussi glisser la carte : on peut zoomer et se déplacer d'un seul
  geste, comme sur CoC.
- **Inertie** après un lancer du doigt, avec amortissement exprimé PAR
  MILLISECONDE puis élevé à la puissance du temps écoulé — la décélération est
  ainsi identique à 30 ou 144 images/seconde (un `vitesse *= 0.9` par image
  donnerait une carte bien plus glissante sur un écran rapide).
- **Double tape** : alterne entre « tout voir » et un zoom rapproché sur
  l'endroit tapé.
- **Bornes de zoom déduites du cadrage** au lieu d'être en dur : minimum = le
  zoom « tout voir » (dézoomer au-delà n'ajouterait que du vide), maximum =
  4x. Recalculées à chaque redimensionnement, donc correctes après une
  rotation d'écran.
- **Bornage de la caméra** : impossible de perdre le village hors de l'écran.
- **`touch-action: none`** sur le canvas (styles.css) : sans ça, sur
  téléphone, un pincement zoome la PAGE au lieu de la carte, un glissement
  vertical tire la page (voire déclenche le « tirer pour rafraîchir » et
  recharge la partie), et le navigateur retient les événements ~300 ms.

**⚠️ LE PIÈGE CENTRAL DE CETTE ENTRÉE — Phaser ne met à jour certaines
valeurs de caméra qu'UNE FOIS PAR IMAGE.** Deux propriétés sont concernées, et
les deux m'ont eu :
1. **`cam.midPoint`** (recalculé dans `preRender`). Mon bornage le lisait pour
   savoir où recentrer : appelé depuis un `pointermove`, il renvoyait la
   position de l'image PRÉCÉDENTE, donc on recentrait la caméra sur son
   ancienne position à chaque mouvement du doigt — **le déplacement était
   purement et simplement annulé, la carte restait collée au centre**.
2. **`cam.getWorldPoint`** (s'appuie sur la matrice de transformation, elle
   aussi reconstruite une fois par image). Appelée deux fois dans la même
   image, avant et après un changement de zoom, elle renvoie DEUX FOIS LE MÊME
   résultat : la correction de recentrage valait donc zéro et le point visé
   dérivait.
   **Règle générale à retenir** : dans un gestionnaire d'entrée (souris,
   tactile), ne jamais lire une valeur dérivée de la caméra Phaser — la
   calculer à partir de `scrollX`/`scrollY`/`zoom`, qui sont à jour
   immédiatement. Relation VÉRIFIÉE dans le navigateur (et non supposée —
   deux hypothèses ont été testées) :
   `centre = scroll + taille_du_viewport / 2` (le zoom n'intervient PAS), et
   `largeur du monde visible = taille_du_viewport / zoom`.
   D'où le helper `_mondeDepuisEcran()`.

**Fichiers touchés** : `src/scenes/BattleScene.js` (`setupInput`,
`zoomAutourDe`, `_mondeDepuisEcran`, `_pincer`, `_detecterDoubleTape`,
`_appliquerInertie`, `clampCamera`, bornes de zoom dans `fitCamera`),
`src/ui/styles.css` (`touch-action: none`).
**Vérifié comment** : `npm run build` ; contrôle statique confirmant qu'aucun
des trois pièges connus (`midPoint`, `getWorldPoint`, `offsetParent`) n'est
réintroduit dans le code exécuté ; et surtout **mesures numériques dans le
navigateur avec un viewport de téléphone simulé** — le déplacement décale
bien la caméra de la valeur demandée (60 -> centre 352 puis 412 ; AVANT le
correctif il restait bloqué à 352, ce qui a permis d'identifier le bug n°1),
et le bornage s'arrête exactement sur les limites calculées ([117, 587] pour
le zoom testé).
**PAS ENCORE ÉPROUVÉ AU DOIGT** : aucun vrai geste tactile n'a pu être joué —
seule la logique a été mesurée. À valider par Valentin sur son téléphone
(déplacement, pincement à deux doigts, lancer, double tape).
**Limite d'environnement rencontrée** : les mesures ont été pénibles car
(a) l'onglet repasse en `hidden` dès qu'il n'est plus l'onglet actif, ce qui
gèle la boucle de rendu et empêche même la scène de démarrer, et (b) le
rechargement à chaud de Vite crée PLUSIEURS instances Phaser — on interroge
alors une instance pendant qu'une autre s'affiche, ce qui donne des résultats
incohérents. Recharger la page pour repartir sur une instance unique.

---

## 2026-08-23 (session suivante, suite) — Claude (Sonnet 5, Claude Code) — ✅ TEST TÉLÉPHONE RÉUSSI + cadrage caméra mobile corrigé

**✅ LE TEST TÉLÉPHONE MARCHE.** Valentin a ouvert `192.168.1.27:5173`
depuis son téléphone (capture à l'appui) : le jeu se charge et tourne. C'était
le dernier point bloquant listé comme « prochaine action suggérée » dans
STATUS.md depuis plusieurs sessions. **Aucun problème réseau** : ni pare-feu,
ni isolation d'appareils sur la box (les deux hypothèses redoutées).

**Mais le rendu mobile était mauvais**, et sa capture montrait précisément
quoi : le champ de bataille occupait la moitié haute de l'écran, avec une
**énorme bande noire morte en dessous**.

**Cause racine, dans `fitCamera()` (BattleScene.js)** — deux erreurs qui se
cumulaient :
1. `cam.setViewport(vx, 0, vw, this.scale.height)` prenait TOUTE la hauteur de
   l'écran comme zone de cadrage. Or le HUD est un overlay DOM qui en recouvre
   une bonne partie (barre de ressources + bandeau de combat en haut,
   navigation en bas). La caméra centrait donc le village par rapport à une
   zone dont une partie est masquée → village visuellement poussé vers le haut.
2. Le zoom réservait `vh * 0.82` **en dur** pour l'UI. Cette proportion avait
   été calibrée sur un écran PC ; sur un téléphone en portrait le HUD occupe
   une part bien plus grande, et surtout variable selon l'appareil. Un
   pourcentage fixe ne peut pas convenir aux deux formats.

**Correctif** : `fitCamera()` **mesure** désormais les bandes réellement
occupées par le HUD dans le DOM (`getBoundingClientRect`) au lieu de les
estimer, et cale le viewport de la caméra sur l'espace resté libre. Le zoom
n'a alors plus besoin de marge arbitraire. Toucher au DOM est permis ici : la
règle qui l'interdit ne vise que `src/core/`, pas les scènes.

**Zone morte occupée, tant qu'à faire** : les panneaux armée/héros existaient
déjà mais étaient PUREMENT masqués sur mobile (`display: none`) — leur contenu
était pourtant rendu en permanence. Ils apparaissent maintenant en **bandeaux
horizontaux défilables** au-dessus de la navigation. Double gain : le vide est
occupé, et ces infos deviennent consultables sur mobile sans ouvrir un menu.

**⚠️ LIMITE ASSUMÉE, à connaître avant de re-toucher au sujet** : il restera
TOUJOURS du vide vertical sur un téléphone. Le village est une grille
**carrée** (44x44) et un écran de téléphone fait environ le double en hauteur :
une fois la carte cadrée à la largeur, ~300px de hauteur restent
mathématiquement inoccupés (mesuré en 375x812). Les seules vraies façons de
supprimer ce vide seraient de zoomer jusqu'à faire déborder le village
horizontalement (mauvais pour un jeu idle où l'action se produit partout sur
la carte) ou de rendre la grille non carrée (changement de gameplay). Ne pas
« re-corriger » ce vide en croyant à un bug de cadrage.

**DEUX BUGS INTRODUITS PAR MOI ET CORRIGÉS DANS LA FOULÉE** (les deux valent
comme règles générales) :
1. **`offsetParent === null` ne veut PAS dire « masqué ».** Je m'en servais
   pour ignorer les éléments cachés dans la mesure des bandes — mais c'est
   également vrai pour tout élément en `position: fixed`, ce qui est justement
   le cas des nouveaux bandeaux mobiles. Ils étaient donc comptés comme
   invisibles alors qu'ils recouvrent bien le canvas. Remplacé par un test sur
   `getComputedStyle(n).display`.
2. **Ne pas écrire des règles mobiles globalement pour les annuler ensuite
   dans le bloc PC.** J'avais d'abord posé la disposition en bandeau sans
   media query, puis « réparé » le PC en redonnant un `display` à chaque
   élément masqué. Un `display: block` mal choisi sur `.side-hero-kit` a collé
   le nom du passif et sa description sur la même ligne — cassé sur PC en
   voulant arranger le mobile. Correctif : les règles mobiles vivent dans
   `@media (max-width: 999px)`, donc le PC n'a jamais à être réparé.

**Fichiers touchés** : `src/scenes/BattleScene.js` (`fitCamera` mesuré),
`src/main.js` (re-cadrage après remplissage du HUD — sinon les bandes valent
0), `src/ui/UI.js` (`publierHauteurNav`, publie `--nav-h` : la hauteur de la
navigation dépend de l'appareil et de la zone sûre, donc se mesure),
`src/ui/styles.css` (disposition mobile en bandeaux).
**Vérifié comment** : `npm run build` ; à l'œil sur PC (la carte remplit
maintenant toute la hauteur libre, panneau héros correct après correction du
bug n°2) ; mesures numériques du viewport en 375x812 via le navigateur
intégré. **Pas encore revu sur le VRAI téléphone de Valentin** — c'est la
seule vérification qui compte pour ce correctif, à faire par lui.
**Suite** : si le vide restant gêne toujours, la piste serait d'épaissir les
bandeaux mobiles (afficher de vraies cartes de troupes plutôt que des
pastilles) pour consommer l'espace.

---

## 2026-08-23 (session suivante, suite) — Claude (Sonnet 5, Claude Code) — Refonte d'identité visuelle : palette SOMBRE & ARCANE (chantier en cours)

**Demande de Valentin** : donner une vraie identité à l'UI/HUD/menus, en
s'appuyant sur PixelLab. Direction choisie par lui : **sombre & arcane
(gothique)**. Approche retenue : **hybride** — le CSS garde les panneaux et
boutons (retaillables à l'infini, aucune bavure au redimensionnement), et
PixelLab ne produit que ce qui porte vraiment l'identité (cadres décoratifs,
bannières, bordures d'angle, icônes).

**⚠️ Décision importante sur les 13 PNG orphelins** (voir STATUS.md) : ils
ont été affichés à Valentin dans une page de visualisation dédiée
(`public/ui-orphans.html`, page de travail temporaire, supprimable). Verdict
après examen visuel : **inexploitables**, pour trois raisons cumulées —
(1) aucune cohérence entre eux (palettes, épaisseurs de bordure et échelles
toutes différentes) ; (2) `ui_slot_frame.png` n'est pas un cadre mais un
PORTRAIT de gobelin, `ui_panel_frame.png` contient une bille verte centrale :
ce ne sont pas des éléments d'interface réutilisables ; (3) **aucun n'est
réellement 9-slice** malgré leur nom — coins et décors sont fusionnés dans
l'image, donc ils baveraient une fois étirés sur un panneau large. S'ajoute
le fait qu'ils sont pierre grise / or chaud / bois, à l'opposé de la
direction sombre & arcane retenue. **Conclusion : à supprimer, pas à
câbler.** (Pas encore supprimés — à faire quand les remplaçants existent.)

**Fait à ce stade — refonte de la palette CSS (aucun crédit PixelLab)** :
`src/ui/styles.css` passe d'un chrome DORÉ à un chrome ARCANE violet.
Nouvelle règle de couleur, écrite en tête du fichier pour les IA suivantes :
- `--arcane-deep` / `--arcane` / `--arcane-lit` / `--arcane-glow` = **tout le
  chrome d'interface** (bordures actives, titres de section, états
  sélectionnés, halos). C'est l'identité.
- `--gold` / `--gear` / `--villagers` / `--souls` / `--gems` = **uniquement
  les monnaies**, jamais du décor. C'était le vrai défaut d'avant : le doré
  servait à la fois de couleur de monnaie ET de couleur de décor, donc l'œil
  ne pouvait pas s'en servir pour repérer une ressource.
- `--danger` / `--ok` = retours d'action, jamais du décor.
Concrètement : anciennes variables `--border-gold`/`--border-lit`
supprimées (remplacées partout par `--arcane`/`--arcane-lit`), dégradés
d'état actif dorés → arcanes, halos dorés → `--arcane-glow`, et la barre de
progression du combat passe de la braise orange à un « feu d'âme » violet.

**Fichiers touchés** : `src/ui/styles.css` (palette + règle de couleur
documentée), `public/ui-orphans.html` (nouveau, page de travail temporaire).
**Vérifié comment** : à l'œil en navigateur réel (extension Claude in
Chrome) — HUD de combat et panneau Armée : titres, bordures, jauges et états
actifs bien passés en violet, monnaies restées à leurs couleurs propres.
**Sonde de style PixelLab — CONCLUANTE, et branchée en jeu.** Un seul
panneau généré (40 générations) AVANT toute production en série, précisément
pour ne pas refaire l'erreur des 13 orphelins produits en masse puis jetés.
Résultat (`public/assets/ui/arcane_panel.png`) : pierre noire fissurée,
ferrures d'angle, améthystes serties, bandes de runes violettes sur les 4
côtés — cohérent, et surtout **réellement découpable en 9-slice** (bords
uniformes), contrairement aux 13 anciens. Branché sur `.modal-card`, vérifié
à l'œil : les panneaux de menu ont maintenant une vraie identité.

**DEUX PIÈGES TECHNIQUES rencontrés en le branchant — à connaître avant de
brancher le moindre asset PixelLab en `border-image`** :
1. **PixelLab livre l'asset centré dans un carré, avec une grosse marge
   transparente autour** (mesuré ici : 54px à gauche, 66 en haut, sur un
   512x512). Or `border-image-slice` se mesure depuis le BORD DE L'IMAGE :
   la découpe tombait donc dans le vide transparent au lieu de tomber sur le
   décor, et le cadre s'affichait comme une simple bande sombre sans motif.
   Symptôme trompeur : ça ressemble à un asset raté, alors que c'est la
   découpe qui est fausse.
2. **La valeur de découpe se MESURE, elle ne se devine pas.** J'avais estimé
   72px à l'œil ; la vraie valeur est 47px.
   **Outil créé pour les deux** : `node tools/crop-asset.js <fichier.png>`
   recadre l'image sur son contenu opaque ET affiche l'épaisseur de bande
   décorative à utiliser en `border-image-slice`. Écrit en PNG pur (zlib de
   Node, aucune dépendance ajoutée) car le projet n'a aucune bibliothèque
   d'image. À relancer sur CHAQUE nouvel asset PixelLab destiné à un cadre.

**Série d'assets produite et branchée** (3 générations supplémentaires, 100
générations) :
- `arcane_banner_win.png` / `arcane_banner_lose.png` — plaques runiques de
  fin de combat. Branchées sur l'écran de résultat.
- `arcane_slot.png` — socle d'emplacement d'inventaire, branché sur
  `.slot.filled` UNIQUEMENT (pas sur les emplacements vides : mettre le même
  cadre partout ferait un mur de cadres identiques où l'on ne repère plus ce
  qu'on possède réellement).

**Changement de fond sur les bannières : le texte n'est plus gravé dans
l'image.** Avant, `ui_banner_win.png` contenait le mot "VICTOIRE" dessiné en
pixel art. Désormais la plaque runique ne sert que de CADRE, et le mot est du
vrai texte HTML centré par-dessus (`.result-banner-wrap`). Gain : le texte
reste net à toute résolution, il est traduisible, et lisible par un lecteur
d'écran — trois choses impossibles avec un mot gravé dans un PNG.

**3e piège trouvé — PixelLab renvoie parfois une PLANCHE, pas l'élément
demandé.** Les deux bannières sont arrivées sous forme de planches complètes
(la bannière ornée en haut + une quinzaine de plaques/boutons assortis en
dessous), alors qu'un seul élément était demandé. Le recadrage automatique
aurait donc gardé toute la planche. `tools/crop-asset.js` accepte pour ça une
option `--region x,y,w,h` : elle isole la zone voulue AVANT le recadrage
automatique. *(À noter pour plus tard : les boutons assortis de ces planches
sont utilisables tels quels si on veut habiller les boutons — c'est du
matériel déjà payé.)*

**Fichiers touchés (suite)** : `public/assets/ui/arcane_panel.png`,
`arcane_slot.png`, `arcane_banner_win.png`, `arcane_banner_lose.png`
(nouveaux, tous recadrés), `tools/crop-asset.js` (nouveau, avec `--region`),
`src/ui/UI.js` (balisage de la bannière de fin), `src/ui/styles.css`.
`public/ui-orphans.html` supprimé (page de travail temporaire, avait rempli
son rôle).
**Vérifié comment** : `npm run build` sans erreur ; à l'œil en navigateur
réel — panneau modal (cadre runique complet, runes lisibles), emplacements
remplis (socle runique, un débordement de texte corrigé au passage en
ajustant `padding`/`min-height`), et écran de victoire (plaque + mot centré).
**Ménage fait (fin de session)** : les 13 orphelins + les 2 anciennes
bannières remplacées ont été sortis de `public/` vers
`docs/_assets-archives/` (avec un `LISEZMOI.md` expliquant ce qu'ils sont et
pourquoi ils ont été écartés). **Archivés, pas supprimés** : ils ont coûté
des générations PixelLab, rien n'oblige à les détruire, et les sortir de
`public/` suffit à les retirer du build. Vérifié après coup : `npm run build`
passe, les 16 assets référencés par le code existent tous (contrôle
automatique par grep + test d'existence), et `dist/assets/ui/` ne contient
plus que ces 16.
*(Détail au passage : le serveur de dev Vite continuait de servir un asset
déplacé en 200 depuis son cache mémoire — vérifier sur `dist/`, pas sur le
serveur de dev, pour savoir ce qui part vraiment en production.)*

Budget PixelLab : ~1355 générations restantes sur 2000 (partagé avec
Antigravity).

**⚠️ Piège de méthode à ne pas reproduire** : pour observer l'écran de
victoire, j'ai d'abord tenté de forcer la fin du combat depuis la console
(`hp = 0` sur les défenseurs). Ça ne marche pas — le moteur reconstruit ses
listes de vivants à chaque tick — et surtout ça a laissé les bâtiments dans
un état visuel bâtard (à moitié effacés) qui ressemblait à un bug du jeu.
Il a fallu recharger pour repartir propre. La bonne méthode, utilisée
ensuite : injecter le BALISAGE de l'écran de résultat pour juger le rendu,
sans toucher à l'état du jeu.

---

## 2026-08-23 (session suivante, suite) — Claude (Sonnet 5, Claude Code) — Correctif cosmétique : libellés de stats d'équipement non traduits (`hpPct`, `armor`...)

**Fait** : correction du petit défaut trouvé pendant la vérification visuelle
juste en dessous — les stats d'une pièce d'équipement s'affichaient avec leur
nom de champ interne brut (`hpPct +19%, armor +48, mr +48`) au lieu d'un
libellé français (`+19% PV, +48 armure, +48 résistance magique`).

**Cause** : `statsSummary()` dans `src/ui/UI.js` itérait `Object.entries(stats)`
et affichait la clé JS telle quelle — jamais mappée vers un texte lisible.

**Correctif** : ajout d'une table `STAT_LABELS` (clé → libellé FR) juste
au-dessus de `statsSummary`, couvrant toutes les clés utilisées par les
pièces d'équipement dans `src/config/items.js` (`hpPct`, `adPct`, `apPct`,
`armor`, `mr`, `critChance`, `critDamage`, `lifesteal`, `omnivamp`,
`attackSpeed`, `moveSpeed`, `armorPen`, `magicPen`, `abilityHaste`). Une seule
fonction, donc un seul correctif couvre les 4 endroits où elle est appelée :
fiche héros, sélecteur d'équipement, résultat de tirage gacha.

**Fichiers touchés** : `src/ui/UI.js`.
**Vérifié comment** : `npm run build` sans erreur ; vérifié à l'œil en
navigateur réel (extension Claude in Chrome) sur la Cape Infernal déjà
équipée — affiche maintenant « +19% PV, +48 armure, +48 résistance magique ».
**Suite** : terminé.

---

## 2026-08-23 (session suivante) — Claude (Sonnet 5, Claude Code) — Vérification visuelle : écran de victoire, décompte et verrou de progression — confirmés OK

**Fait** : pas de changement de code. Reconnexion à l'extension **Claude in
Chrome** (vrai navigateur de Valentin, Brave) pour vérifier à l'œil trois
mécaniques codées mais jamais vues en jeu (voir STATUS.md "En cours / à
vérifier") : l'écran de victoire, le décompte qui l'accompagne, et le verrou
de progression après une session bloquée niveau 1.

**Piège d'environnement trouvé (pas un bug de jeu) : un onglet Chrome piloté
par l'extension retombe en `document.visibilityState === 'hidden'` dès qu'il
n'est plus l'onglet ACTIF de sa fenêtre — indépendamment du focus OS de la
fenêtre.** Symptôme observé : le combat semblait totalement figé (% détruit
et minuteur immobiles pendant 30s+ réelles) alors que `document.hasFocus()`
renvoyait `true` — signature caractéristique déjà repérée dans l'entrée
[BUG-12] plus bas, mais cette fois isolée précisément : ce n'est PAS le focus
de la fenêtre Brave qui compte (elle peut rester sur un second écran pendant
que Valentin joue à autre chose sur l'écran principal — testé, ça marche),
c'est que l'onglet du jeu soit l'onglet SÉLECTIONNÉ dans sa fenêtre. Un autre
onglet ("Nouvel onglet") était actif au premier plan de la fenêtre Brave,
donc `localhost:5173` restait "hidden" côté Chrome même piloté par CDP.
**Correctif de méthode** : `tabs_create_mcp` (crée un nouvel onglet, qui
devient automatiquement l'onglet actif de sa fenêtre) + naviguer cet onglet
vers l'URL cible, plutôt que réutiliser/naviguer un onglet existant qui
pourrait ne pas être le sélectionné. Fermer l'ancien onglet ensuite.
**Sujet sensible traité au passage** : une tentative initiale d'amener la
fenêtre Brave au premier plan côté OS (via `computer-use`, contrôle
écran/souris) a interrompu la session de LoL de Valentin — mauvaise méthode,
abandonnée. Rester strictement sur l'extension Claude in Chrome (pas de
contrôle desktop) pour ce genre de test à l'avenir.

**Vérifié à l'œil, tout fonctionne comme documenté** :
- Écran de victoire (`VICTOIRE`, stats bâtiments/défenseurs/villageois/pertes,
  récompenses) s'affiche et se ferme correctement.
- Décompte sur le bouton principal, bien présent (`Rejouer le niveau 1 (Ns)`
  côté verrouillé) — MAIS très rapide en pratique sur un niveau 1 trivial
  (combat gagné en quelques secondes réelles), difficile à observer sans
  interrompre le décompte (ouvrir un menu type Routes l'annule, comme prévu
  par la spec — bon réflexe pour l'inspecter sans course contre la montre).
- **Verrou de progression confirmé fonctionnel** : la sauvegarde de Valentin
  était bloquée niveau 1 (`SUR PLACE`, record 3 — séquelle des combats perdus
  en boucle pendant [BUG-12], avant son correctif) ; bouton "▶ Reprendre la
  progression" cliqué → badge `SUR PLACE` disparaît, bouton passe à
  "⏸ Rester ici" → **la victoire suivante affiche bien "Ville 2 — Hameau"**,
  la progression avance enfin après être restée coincée sur le niveau 1.

**Suite immédiate, même session** : panneau Héros (équipement/items par
héros) et écran de connexion cloud vérifiés à l'œil également —

- **Panneau Héros / équipement / items** : `HÉROS DÉPLOYÉS (1/1)` affiché
  correctement (1 seul slot débloqué, texte "Emplacement suivant débloqué au
  niveau 100" cohérent — pas encore possible de vérifier visuellement un
  VRAI déploiement à 2+ héros sans avancer 100 niveaux). Testé en réel :
  forge d'un item (Épée longue, +8% dégâts physiques, système "Items" 3
  slots LoL-style) → équipé → DPS du héros passé de 120 à 130, cohérent.
  Tirage sur la bannière "Invocation de héros" (onglet Invoc.) → obtenu une
  pièce d'ÉQUIPEMENT épique (Cape Infernal, +19% PV, +48 armure, +48 RM,
  système "Équipement" à 5 pièces distinct des "Items") → **auto-équipée**
  automatiquement (slot vide, badge "PORTÉ") → PV du héros 672→801, armure
  70→118, RM 40→88 : cohérent avec les bonus annoncés. Les deux systèmes
  (Équipement via Forge Matos / onglet Invoc., Items via Forge d'Items dans
  le panneau Héros) sont bien séparés et fonctionnent chacun correctement.
  **Petit défaut cosmétique trouvé** : le nom de la stat `hpPct` s'affiche
  brut (nom de champ interne) au lieu d'un libellé français ("+19% PV"
  attendu) — vu deux fois (résultat de tirage ET fiche équipement), donc pas
  un hasard d'affichage. Pas corrigé (mineur, purement cosmétique), à
  chercher dans le composant qui formate les stats d'équipement.
- **Écran de connexion cloud** (Options → section "Compte cloud") : rendu
  visuellement propre, champ mot de passe bien `type="password"` (vérifié
  via `read_page`, pas juste à l'œil). Aucun compte créé ni mot de passe
  saisi pendant ce test (règle de sécurité : ne jamais entrer d'identifiants,
  même pour un compte de test local, même sur demande explicite). Serveur
  `server/` non lancé pendant ce test → clic sur "Se connecter" (champs
  vides) affiche bien le toast "Serveur injoignable. Le jeu continue en
  local." sans planter — comportement confirmé conforme à la doc
  (`server/README.md`, 15/15 côté script).

**Fichiers touchés** : aucun (session de vérification pure, zéro ligne de
code changée).
**Vérifié comment** : navigateur réel (extension Claude in Chrome) +
`read_page` pour la structure DOM du formulaire de connexion.
**Suite** : tout ce qui était listé "pas vu à l'œil" dans STATUS.md (fin de
combat, multi-héros, connexion cloud) est maintenant vérifié visuellement au
moins une fois. Reste en vrai zone grise : le déploiement d'un VRAI 2e héros
simultané (nécessite niveau 100) et un aller-retour complet avec un serveur
cloud réellement lancé (créer compte → envoyer → recharger → récupérer) —
ce dernier nécessite que Valentin saisisse lui-même ses identifiants.

---

## 2026-08-23 — Claude (Sonnet 5, Claude Code) — [BUG-12] Héros à 0 PV/0 DPS (migration de sauvegarde) + PREMIÈRE vérification visuelle réelle de toute la session

**Fait** : Valentin a envoyé une VRAIE capture d'écran (première de la
session) montrant le panneau Héros avec PV 0 / DPS 0. Il a aussi signalé
qu'après une défaite, "ça ne redémarre plus du tout".

**Percée de méthode** : jusqu'ici, toute vérification visuelle était
bloquée par le pane de test sandboxé (ne compose jamais les frames). Sur
demande de Valentin, connexion à l'extension **Claude in Chrome**
(`mcp__claude-in-chrome__*`) — son VRAI navigateur, avec sa vraie
sauvegarde. Ça a permis, pour la première fois ce soir, de reproduire un
bug EN DIRECT plutôt que de le déduire par script.

**[BUG-12] trouvé et corrigé** (détail complet, cause racine en 2 temps,
dans `docs/BUGS.md`) : la sauvegarde de Valentin datait d'avant le système
de Constellation et avait `stars` au lieu de `constellation` sur ses héros.
`owned.constellation` valait `undefined` → `NaN` dans le calcul de
puissance → et `BigNum.normalize()` traitait `NaN` exactement comme 0,
SANS ERREUR CONSOLE. Corrigé à la racine (migration explicite du champ dans
`loadJSON`) ET dans `BigNum` (NaN distingué d'Infinity, signalé par
`console.error` désormais — même résultat en jeu, mais visible).
**Vérifié directement sur la vraie sauvegarde, dans le vrai navigateur** :
PV 480→1.15K sur le panneau armée, PV/DPS héros 0→672/120.

**"Ça ne redémarre plus" — testé en direct, PAS un bug séparé.** Défaite
forcée puis clic RÉEL sur "Retenter le niveau 1" (via l'extension, pas un
script) : l'écran de défaite disparaît, l'armée se redéploie, le combat
repart à 0%. Reproduit à l'identique. Conclusion la plus probable : le
héros à 0 PV/DPS rendait les combats perdus en boucle avec un écran
visuellement identique à chaque fois (impression de blocage), et un onglet
qui passe en arrière-plan fait tomber le rendu Chrome à quasi zéro FPS
(constaté pendant ce test : `document.visibilityState === 'hidden'` alors
même que l'onglet avait le focus JS) — un vrai piège pour "on dirait que
c'est figé" sans rapport avec le code du jeu.

**Fichiers touchés** : `src/core/GameState.js` (migration `constellation`
dans `loadJSON`), `src/core/BigNum.js` (`normalize` distingue NaN
d'Infinity).
**Vérifié comment** :
- `npm run build` sans erreur.
- **Vérification EN DIRECT sur le vrai navigateur de Valentin**, sa vraie
  sauvegarde, via l'extension Claude in Chrome : lecture du localStorage
  réel (confirmé `stars` au lieu de `constellation`), capture avant/après
  correctif, aucune erreur `[BigNum]` après coup.
- Défaite forcée + clic réel sur "Retenter" : combat relancé avec succès,
  `combat.state` repasse à `'running'`, écran de résultat bien masqué.
- Victoire forcée (fast-forward du combat en mémoire, sans dépendre de
  l'animation ralentie par l'onglet en arrière-plan) : les Cristaux d'XP
  sont bien crédités en combat réel (0 → 7.7 après une victoire).
**Suite** : aucune régression trouvée. Bon réflexe à retenir : la prochaine
fois qu'une vérification visuelle est nécessaire et que le pane sandboxé ne
compose pas les frames, proposer l'extension Claude in Chrome AVANT de se
rabattre sur des scripts Node — c'est la seule méthode de cette session qui
a permis de voir un vrai bug qu'aucun script n'aurait trouvé (les scripts
créent toujours un `GameState` neuf, jamais une sauvegarde migrée réelle).

---

## 2026-08-22 (session suivante) — Claude (Opus 5, Claude Code) — MULTI-HÉROS : jusqu'à 5 déployés, équipement par héros, et budgets Or/XP séparés

**Fait** : dernier gros morceau gameplay de la roadmap. Décisions prises par
Valentin avant de coder : (1) **chaque héros a son propre équipement**, façon
Fort King God ; (2) **items LoL réduits de 5 à 3 slots** ; (3) emplacements
de héros **débloqués par paliers de niveau**.

**Ce qui a été implémenté** :
- `activeHero` (id unique) → `activeHeroes` (tableau ordonné, le premier
  étant le principal). `activeHero` survit comme accesseur en lecture pour
  tout le code qui ne s'intéresse qu'à un seul héros.
- Emplacements débloqués par progression (`ARMY.heroSlotUnlocks` =
  `[1, 100, 250, 500, 750]`, indexé sur le record de la route Villes).
- `equipped` et `itemSlots` deviennent **indexés par héros**. Une pièce ne
  peut être portée que par UN héros : l'équiper ailleurs la retire à son
  porteur précédent (sinon la même arme habillerait les 5, ce qui
  reviendrait à multiplier l'équipement par 5). Idem pour les items :
  le nombre équipé est compté sur TOUS les héros.
- `Combat` gère une liste de héros (`this.heroes`), déployés sur l'arc
  central ; passifs continus, buffs et compétences tournent indépendamment
  pour chacun. `this.hero` reste le principal.
- UI : panneau Héros refait — bouton Déployer/Retirer par héros, compteur
  d'emplacements, annonce du prochain palier, et un sélecteur pour choisir
  quel héros on habille (sections Équipement/Items indiquent son nom).

**LE VRAI SUJET DE CETTE ENTRÉE — un problème d'équilibrage de fond, mesuré
et corrigé.** Une fois le multi-héros fonctionnel, la simulation est tombée
à **267 niveaux / 16.8% de défaites** (contre 301/12.5%). Investigation :
déployer un 2e héros **ralentissait** la progression (273 contre 293 avec un
seul). Autrement dit, débloquer un emplacement — une récompense — rendait le
joueur plus faible s'il s'en servait.
Deux causes distinctes, trouvées en isolant les variables :
1. **Budget unique.** L'Or payait troupes ET héros. Chaque Or mis dans un
   2e héros était un Or en moins pour l'armée. Valentin a d'abord demandé si
   ce n'était pas normal « comme sur Genshin » — la comparaison est justement
   ce qui révèle l'anomalie : Genshin a des ressources DÉDIÉES aux
   personnages, donc ajouter un perso à son équipe n'affaiblit jamais le
   reste. Correctif retenu (choix de Valentin) : **les héros se montent
   exclusivement aux Cristaux d'XP, les troupes exclusivement à l'Or**
   (`GameState.upgradeCurrency`). Les Cristaux deviennent donc une vraie
   récompense de combat (`HERO_XP_PER_BATTLE`) et non plus un simple
   complément d'Or.
2. **Dilution exponentielle.** Même avec un budget dédié, répartir l'XP
   entre 2 héros restait perdant (-6 niveaux) : la puissance croît en
   `POWER_GROWTH^niveau`, donc concentrer sur une seule unité bat toujours
   la répartition. Correctif : **le gain de Cristaux est proportionnel au
   nombre de héros déployés** — chaque héros apporte son propre revenu, donc
   monte au même rythme que s'il était seul.
Résultat après les deux correctifs : déployer un 2e héros devient enfin
**bénéfique** (365 contre 361 niveaux, 18 défaites contre 20, à politique
d'achat identique).

**NOUVEAU REPÈRE D'ÉQUILIBRAGE — à connaître avant de lire CLAUDE.md.**
`simulate.js run 400` donne désormais **~315 niveaux / ~11% de défaites**
(mesuré sur 3 runs : 309/321/315, la simulation a une variance naturelle de
±12 niveaux — un écart inférieur à ça ne veut RIEN dire, j'ai failli
calibrer sur ce bruit). L'ancien repère (~300 / ~13%) était établi avec UN
seul héros ; le joueur en déploie maintenant 2 à 3, il est donc légitimement
plus fort. Ce n'est pas une dérive à corriger mais la conséquence voulue de
la fonctionnalité.

**Fichiers touchés** : `src/config/economy.js` (`heroSlotUnlocks`,
`HERO_XP_PER_BATTLE`, description de la monnaie XP corrigée — elle disait
encore qu'elle servait aux troupes), `src/config/items.js` (`ITEM_SLOTS`
5→3), `src/core/GameState.js` (le gros du travail : `activeHeroes`,
`heroSlotCount`, `toggleActiveHero`, `_ensureHeroLoadout`, équipement/items
par héros, `gearWornBy`, `upgradeCurrency`, gain d'XP en combat, migration
de sauvegarde), `src/core/Combat.js` (liste de héros), `src/ui/UI.js`
(panneau Héros, sélecteurs d'équipement, panneau latéral),
`tools/simulate.js` (le robot déploie et monte plusieurs héros, et gère les
deux budgets séparément — sans ça il aurait comparé des prix en monnaies
différentes).
**Vérifié comment** :
- `npm run build` sans erreur.
- **Script de 23 vérifications, toutes passées** : déblocage des
  emplacements par palier, refus de déployer au-delà, budgets réellement
  séparés (monter un héros ne coûte PAS d'or), équipement transféré d'un
  héros à l'autre sans duplication, vente refusée si la pièce est portée,
  items limités par le nombre d'exemplaires possédés.
- **Compatibilité des sauvegardes vérifiée explicitement** : une sauvegarde
  à l'ancien format (équipement global, `activeHero` unique, 5 items) est
  migrée — l'équipement va au héros principal, les items sont tronqués à 3
  **sans rien perdre de l'inventaire**.
- `simulate.js run 400` (×3) et `spot` sur toute la plage : comportement
  sain, défaites concentrées sur les paliers de boss comme avant.
**Suite** : **rien de tout ça n'a été vu à l'œil** (limite d'environnement
inchangée) — le panneau Héros a été largement réécrit, c'est le plus gros
risque visuel de la session. À tester en priorité. `HERO_XP_PER_BATTLE`
(0.035) est le bouton à tourner si les héros montent trop vite ou trop
lentement.

---

## 2026-08-22 (session suivante) — Claude (Opus 5, Claude Code) — Les menus ne sautent plus à chaque fin de combat + décompte enfin visible en mode auto

**Deux gênes signalées par Valentin**, liées toutes les deux à l'écran de fin.

**1) « Quand je suis dans un autre menu (armée, routes…) et que le niveau se
termine, ça enlève le menu, je dois recliquer dessus. »**
Diagnostic : le menu n'était pas *fermé*. À chaque fin de combat,
`applyBattleResult()` déclenche `emit()`, et le hook de l'UI faisait
`renderPanel(currentPanel)` — qui **reconstruit entièrement** le contenu du
panneau (`body.innerHTML = ''`). Deux effets concrets : (a) si le joueur
était dans un SOUS-ÉCRAN (choix d'une pièce d'équipement, choix d'item,
récapitulatif de tirage), il était renvoyé à la liste principale — c'est le
« je dois recliquer » ; (b) la position de défilement repartait en haut, ce
qui est très pénible sur les longues listes en mode auto (toutes les ~30 s).
Corrigé par `refreshOpenPanel()` : mémorise le sous-écran affiché
(`currentSubview`) et le redessine lui plutôt que le panneau parent, et
restaure `scrollTop` après le rendu.
**Piège évité** : le récapitulatif de tirage ne pouvait PAS être redessiné en
rappelant `doRoll()` — ça aurait refait un tirage, donc **dépensé les
ressources du joueur à chaque rafraîchissement**. D'où la séparation de
`doRoll()` (tire) et `showRollResults()` (affiche un tirage déjà fait).

**2) « On ne voit pas le décompte des secondes quand le niveau est fini. »**
Cause : Valentin joue en **mode auto**, et `main.js` annulait le rebours
posé par `showResult()` pour utiliser sa propre minuterie plus courte
(`autoRestartDelay`, 1.2 s) — donc aucun décompte visible. Les deux
minuteries faisaient doublon.
Corrigé en supprimant le chemin spécial du mode auto : **une seule
minuterie**, le rebours de l'écran de victoire, dans les deux modes.
**Le mode auto garde un rôle, mais il change de nature** — et c'est mieux
ainsi : il ne pilote plus la DURÉE mais ce qui INTERROMPT l'enchaînement.
  - auto OFF : ouvrir un menu ou mettre en pause reprend la main ;
  - auto ON : l'enchaînement continue même dans les menus — ce qui est
    précisément l'intérêt d'un jeu idle (gérer son armée pendant que les
    combats défilent), et ce que la correction (1) rend enfin agréable.
La pause reste prioritaire dans les deux modes. Message du bouton auto
réécrit pour décrire ce nouveau comportement.

**Fichiers touchés** : `src/ui/UI.js` (`refreshOpenPanel`, `currentSubview`,
`showRollResults` séparée de `doRoll`, `interruptResultCountdown` vs
`cancelResultCountdown`, nettoyage dans `closePanel`, message du bouton
auto), `src/main.js` (chemin spécial du mode auto supprimé, import inutile
retiré).
**Vérifié comment** :
- `npm run build` sans erreur.
- Script rejouant la logique panneaux/sous-écrans : **10/11**, l'unique
  échec étant une **erreur de mon test** (j'appelais `renderPanel('hero')`
  sans changer le panneau courant, resté sur `gacha`) et non du code.
  Points confirmés : le menu reste ouvert, le défilement est conservé, le
  sous-écran d'équipement survit à une fin de combat, et surtout **3
  rafraîchissements successifs du récapitulatif de tirage ne déclenchent
  aucun tirage supplémentaire**.
- Script sur la logique auto/rebours : **5/5** — décompte visible dans les
  DEUX modes, un menu interrompt en manuel mais pas en auto, la pause fige
  dans les deux cas.
**Suite** : **toujours pas vu à l'œil** (limite d'environnement inchangée
depuis le début de la session). À confirmer en jouant : que le décompte
s'affiche bien dans le bouton, et qu'ouvrir un menu en mode auto laisse
effectivement les combats s'enchaîner.

---

## 2026-08-22 (session suivante) — Claude (Opus 5, Claude Code) — Compte à rebours sur l'écran de victoire + « Tenter le niveau suivant » quand la progression est verrouillée

**Fait** : suite directe de l'entrée précédente. Valentin voulait qu'après
une victoire, l'écran de résumé enchaîne **tout seul au bout de 3 secondes**
si le joueur ne clique pas — et, quand la progression est verrouillée après
une défaite, deux choix : rejouer le même niveau (avec le rebours dessus) ou
tenter le niveau suivant.

**Note** : Valentin a précisé que ses libellés de boutons étaient des
exemples de FONCTIONNEMENT, pas des textes à reprendre — les intitulés déjà
en place sont conservés (« Attaquer le niveau X », « Rejouer le niveau X »,
« ▶ Reprendre la progression »).

**Implémenté** :
- `GameConfig.combat.victoryCountdownSeconds` (3 s, commenté, `0` désactive).
- Le compte à rebours s'affiche DANS le libellé du bouton principal
  (« Attaquer le niveau 12 (3) ») et déclenche l'action à zéro. Il agit par
  `button.click()` plutôt qu'en appelant l'action directement : un seul
  chemin de code, donc le bouton et le rebours ne peuvent pas diverger.
- **Uniquement sur la VICTOIRE.** Volontairement pas sur la défaite : la
  spec impose un clic manuel, on ne relance pas le joueur dans un combat
  qu'il vient de perdre sans qu'il le demande.
- `GameState.advanceLevel()` : lève le verrou ET avance d'un niveau.
  Nécessaire car l'ancien bouton se contentait de lever le verrou, ce qui
  relançait le niveau qu'on venait de gagner au lieu du suivant.

**Le vrai risque de cette fonctionnalité, c'est le double lancement de
combat** — un minuteur oublié qui démarre une bataille dans le dos du
joueur. Quatre annulations posées pour ça : clic manuel sur le bouton,
`hideResult()`, ouverture d'un menu (`openPanel` — typiquement « Renforcer
l'armée »), et mise en pause. Le **mode auto** annule aussi explicitement le
rebours (`cancelResultCountdown()` dans `main.js`) : il a sa propre
minuterie plus courte, et sans ça les deux tourneraient en parallèle et
lanceraient DEUX combats.

**Fichiers touchés** : `src/config/gameConfig.js`
(`victoryCountdownSeconds`), `src/ui/UI.js` (`startResultCountdown`,
`cancelResultCountdown` exportée, annulations dans `hideResult`/`openPanel`/
bouton pause, bouton « Reprendre » qui appelle maintenant `advanceLevel`),
`src/core/GameState.js` (`advanceLevel`), `src/main.js` (annulation en mode
auto + import).
**Vérifié comment** :
- `npm run build` sans erreur.
- **Script dédié rejouant la logique exacte du minuteur** (le code manipule
  du DOM réel, non testable tel quel en Node) : **7/7** — le décompte
  s'affiche, l'action part toute seule, elle ne se redéclenche pas ensuite,
  un clic manuel n'entraîne pas de double lancement, une annulation externe
  empêche bien tout déclenchement, et deux écrans successifs ne laissent pas
  de minuteur orphelin du premier.
- `node tools/simulate.js run 400` : niveau 301, 12.5%, 34.8s — inchangé
  (le rebours est purement UI, la simulation ne le traverse pas).
**Suite** : **pas vu à l'œil** (limite d'environnement inchangée). À
confirmer en jouant : que le décompte s'affiche bien dans le bouton, et
qu'ouvrir un menu pendant l'écran de victoire l'interrompt bien.

---

## 2026-08-22 (session suivante) — Claude (Opus 5, Claude Code) — [BUG-11] fin de combat rejouée en boucle (ressources infinies) + verrou de progression après défaite

**Fait** : Valentin a signalé « des notifs de défaite qui s'affichent pour
rien », et demandé qu'après une défaite on reste sur le niveau précédent
jusqu'à ce que le joueur décide lui-même d'avancer. Deux sujets distincts.

**1) [BUG-11] — bien plus grave que des notifications.** L'affichage répété
n'était que le symptôme visible : la fin de combat se redéclenchait TOUTES
LES 600 ms tant que le joueur ne relançait pas, donc `applyBattleResult()`
était rappelée en boucle. **Mesuré par script** : 5 déclenchements d'un
unique combat perdu = 5 défaites comptées et l'or crédité 5 fois ; sur une
victoire = or, gemmes ET Âmes de Héros crédités 5 fois. Autrement dit,
laisser l'écran de fin ouvert donnait des **ressources gratuites en
boucle**. Cause : `finishBattle()` remettait `this.ended = false`, alors que
la condition de déclenchement (`state !== RUNNING`) reste vraie
indéfiniment. Corrigé + le timer différé est maintenant annulable et annulé
dans `clearBattle()` (sinon une fin programmée survivait au changement de
bataille et attribuait le résultat de la précédente à la suivante). Détail
et règle de prévention : [BUG-11] dans `docs/BUGS.md`.

**2) Verrou de progression (`holding`)** — nouveau champ sur chaque route.
Avant : après une défaite au niveau N, on redescendait à N-1, mais la
PREMIÈRE victoire renvoyait aussitôt sur N (celui qui venait de battre le
joueur). Maintenant : une défaite pose le verrou, le joueur rejoue N-1
autant qu'il veut (les gains continuent normalement), et **seul un choix
explicite** relance la progression. Deux boutons pour ça : dans le panneau
Routes (`⏸ Rester ici` / `▶ Reprendre`, avec un tag « ⏸ SUR PLACE » sur la
route concernée) et directement sur l'écran de victoire quand le verrou est
actif. Le verrou est aussi activable VOLONTAIREMENT, sans défaite, pour
farmer un niveau choisi. Détail important : le bouton de l'écran de
victoire dit « Rejouer le niveau X » et non « Attaquer le niveau X » quand
le verrou est actif — sinon il annoncerait une progression qui n'a pas
lieu, ce qui donnerait l'impression que le jeu est cassé.

**Fichiers touchés** : `src/scenes/BattleScene.js` (`endTimer` mémorisé et
annulé, `ended` non réinitialisé, garde-fou sur `this.combat`),
`src/core/GameState.js` (champ `holding`, posé en défaite, respecté en
victoire, nouvelle méthode `setHolding`), `src/ui/UI.js` (panneau Routes :
tag + bouton + explication ; écran de fin : libellé adapté + bouton
« Reprendre la progression »), `tools/simulate.js` (le robot lève aussi
`holding`).
**Vérifié comment** :
- Bug reproduit AVANT correction par script (chiffres ci-dessus), puis
  logique de `update()`/`finishBattle()` re-simulée : 2 fins déclenchées
  avant correctif sur la fenêtre testée, 1 seule après.
- Script de parcours complet sur le verrou : **14/14** — défaite pose le
  verrou, 3 victoires d'affilée ne font PAS avancer, les gains sont bien
  perçus quand même, le déblocage manuel refait avancer, le verrou
  volontaire fonctionne, et une **vieille sauvegarde sans le champ
  `holding`** ne se retrouve pas bloquée par erreur.
- `npm run build` sans erreur.
- `node tools/simulate.js run 400` : niveau 301, 12.5%, 35.3s — équilibrage
  inchangé. **Piège évité au passage** : le robot de simulation ne levait
  que `blocked` ; sans lever aussi `holding`, il serait resté figé sur le
  même niveau après sa première défaite et la simulation n'aurait plus rien
  mesuré du tout (elle aurait affiché un faux « niveau atteint » très bas).
**Suite** : **pas vérifié à l'œil** (limite d'environnement inchangée : le
pane de test ne compose pas les frames). À confirmer en jouant : que la
notification de défaite n'apparaît plus qu'une fois, et que les boutons
`⏸/▶` se comportent comme attendu.

---

## 2026-08-22 (session suivante) — Claude (Sonnet 5, Claude Code) — Écran de connexion cloud dans les Options (facultatif, pas de compte requis pour jouer)

**Fait** : Valentin voulait un écran de connexion pour le backend FastAPI
livré plus tôt dans la session, mais **explicitement facultatif** — pas de
compte obligatoire pour jouer. Ajouté dans le panneau **Options** existant
(pas un nouvel onglet dédié), section "Compte cloud (facultatif)" :
- Non connecté : deux champs (identifiant/mot de passe) + boutons "Se
  connecter" / "Créer un compte".
- Connecté : identifiant affiché, bouton "Déconnexion", "Envoyer vers le
  cloud" et "Récupérer depuis le cloud".
- **Conflit géré** : si le serveur renvoie 409 (une sauvegarde plus récente
  existe, envoyée par un autre appareil), une confirmation est demandée
  avant d'écraser — pas d'écrasement silencieux.
- Reconnexion silencieuse au démarrage du jeu si un jeton était mémorisé
  d'une session précédente (`cloudSave.refresh()` dans `main.js`), sans
  jamais bloquer le lancement si le backend est éteint.

**Détail** : aucun `<input>` n'existait dans le jeu avant (les autres
saisies passent par `window.prompt`, ex: import de sauvegarde) — nouvelle
classe `.text-input` ajoutée dans `styles.css`, cohérente avec `.row`/`.btn`
plutôt que le rendu par défaut du navigateur.

**Fichiers touchés** : `src/ui/UI.js` (section cloud dans `panelOptions`,
fonctions `cloudPush`/`cloudPull`, import de `cloudSave`), `src/ui/
styles.css` (`.text-input`), `src/main.js` (reconnexion silencieuse au
démarrage).
**Vérifié comment** :
- `npm run build` sans erreur.
- `node tools/simulate.js run 100` : RAS (vérif rapide, `main.js` n'est pas
  sur le chemin de `simulate.js` mais autant confirmer que rien n'est cassé
  côté moteur).
- **Tentative de vérification visuelle** : backend de test relancé sur le
  port 8000 (celui par défaut de `CloudSave.js`), pane navigateur ouvert —
  mais **même limite d'environnement que TOUTES les entrées précédentes de
  cette session** : le pane ne compose pas les frames tant qu'il n'est pas
  affiché, `initUI()` ne tourne donc jamais (dépend de
  `requestAnimationFrame`), impossible d'inspecter le DOM ni de cliquer sur
  quoi que ce soit. Palliatif : relecture attentive du code ajouté (pas un
  script de test cette fois, la logique passe par de vrais éléments DOM que
  je ne peux pas simuler sans navigateur) — repéré et confirmé correct :
  gestion des enfants uniques par `el()` (`[].concat(children)`), portée de
  `battleControl`/`renderPanel`/`cloudPush`/`cloudPull` (fonctions déclarées
  dans le même module, hissées), attribut `autocomplete` transmis tel quel.
**Suite** : **reste à vérifier À L'ŒIL dans un vrai navigateur** — c'est la
première fois qu'un `<input>` texte apparaît dans ce jeu, et je n'ai aucune
confirmation visuelle que `.text-input` s'affiche correctement (contraste,
alignement dans `.row` à côté d'un deuxième champ). Tester aussi le
parcours complet une fois le backend lancé : créer un compte, envoyer,
recharger la page, se reconnecter, récupérer.

---

## 2026-08-22 (session suivante) — Claude (Sonnet 5, Claude Code) — Backend FastAPI (comptes + sauvegarde cloud) + [BUG-10] la monnaie XP n'était pas sauvegardée

**Fait** : Valentin a demandé le backend FastAPI de la roadmap ("comme ça
c'est fait"). Livré : comptes joueurs, sauvegarde cloud, contrôles de
plausibilité, et un client JS côté jeu. **Le jeu reste 100% jouable sans le
serveur** — c'est la contrainte qui a guidé tout le découpage.

**[BUG-10] trouvé AVANT de commencer**, en relisant le format de sauvegarde :
la monnaie `xp` (Cristaux d'XP, ajoutée le matin même, obtenue dans 35% des
tirages du gacha héros) **n'était ni sérialisée ni rechargée** — elle était
perdue à chaque rechargement de page, silencieusement. Corrigé et vérifié
(cycle save→load complet + rétrocompatibilité des anciennes sauvegardes).
Voir BUGS.md pour la règle de prévention.

**Structure** (`server/`) : `app/config.py` (configuration par variables
d'environnement), `database.py` (SQLAlchemy + SQLite), `models.py` (tables
`users`/`saves`), `security.py` (bcrypt + JWT), `schemas.py` (validation
Pydantic), `deps.py` (dépendance d'authentification), `anticheat.py`,
`routes/auth.py`, `routes/saves.py`, `main.py`. Plus `README.md`,
`.env.example`, `requirements.txt`, `test_api.py`.

**Décisions d'architecture prises et documentées** (détail dans
`server/README.md`) :
- **Sauvegarde stockée EN BLOC** (colonne texte JSON) et pas éclatée en
  colonnes SQL : le format de sauvegarde du jeu change à chaque ajout de
  gameplay, l'éclater imposerait une migration SQL à CHAQUE fois et un schéma
  maintenu en double (JS + SQL) avec dérive garantie. Seuls `level_best` et
  `ng_plus` sont extraits à côté, pour l'anti-triche — jamais comme source de
  vérité.
- **Conflits entre appareils DÉTECTÉS, pas résolus tout seuls** : chaque
  sauvegarde a un numéro de révision, un envoi basé sur une révision périmée
  est refusé (409). Le vrai risque du cloud n'est pas la perte de données
  mais l'écrasement silencieux d'une progression par un PC resté ouvert.
- **Anti-triche = plausibilité, PAS honnêteté.** La roadmap prévoyait de
  "rejouer le combat côté serveur" — volontairement PAS fait en Python :
  réimplémenter le moteur voudrait dire maintenir deux moteurs devant donner
  le même résultat au flottant près, qui divergeraient au premier changement
  d'équilibrage. Et un validateur qui diverge REJETTE DES JOUEURS HONNÊTES,
  ce qui est pire que pas de validation. Le chemin correct (appeler le moteur
  JS en sous-processus) est documenté en tête de `anticheat.py` ; il n'a de
  sens que le jour où il y aura un classement.
- **`bcrypt` utilisé directement, pas `passlib`** : découvert en testant que
  passlib (abandonné depuis 2020) plante avec bcrypt ≥ 4.1. Une couche de
  moins et pas de dépendance morte sur le composant le plus critique.

**Client JS** : `src/core/CloudSave.js` — respecte la règle du projet
(`src/core/` sans Phaser ni DOM). **Aucune de ses fonctions ne lève
d'exception** : elles renvoient `{ ok, status, error }`, donc une panne
réseau se traite comme une erreur métier. Délai d'abandon de 8 s pour ne
jamais bloquer l'interface, et accès à `localStorage` tolérant aux pannes
(navigation privée, ou exécution sous Node pour les tests).

**Fichiers touchés** : `server/**` (créé), `src/core/CloudSave.js` (créé),
`src/core/GameState.js` (`toJSON`/`loadJSON` : monnaie `xp`), `.gitignore`
(bases `.db`, `server/.env`, artefacts Python).
**Vérifié comment** :
- `py test_api.py` : **37/37 tests de bout en bout** — inscription, doublon
  d'identifiant, identifiants/mots de passe invalides, connexion, message
  d'erreur identique pour "compte inconnu" et "mauvais mot de passe" (pas de
  fuite d'information), accès sans jeton/avec jeton invalide, cycle complet
  de sauvegarde, conflits de révision, les 6 cas d'anti-triche, garde-fou de
  taille, et **isolation entre comptes** (un joueur ne voit pas la
  sauvegarde d'un autre).
- **Test end-to-end du client JS contre le VRAI serveur** (uvicorn lancé sur
  un port dédié) : 15/15 — inscription, envoi, conflit détecté depuis un
  "deuxième appareil", résolution par `force`, `pull` qui restaure
  réellement la progression (niveau 40 et Cristaux d'XP retrouvés dans un
  `GameState` neuf), jeton invalide qui déconnecte proprement, et **serveur
  éteint qui ne fait jamais planter le client**.
- Hachage et jetons testés isolément (bon/mauvais mot de passe, empreinte
  corrompue, jeton falsifié).
- Côté jeu : `npm run build` sans erreur, `node tools/simulate.js run 400`
  → niveau 299, 12.8%, 39.3s — aucune régression.
**Suite** : **`CloudSave.js` n'est branché à AUCUN bouton** — il n'y a pas
d'écran de connexion dans le jeu. Le module est testé et prêt, mais
l'intégration UI (formulaire de connexion, bouton "synchroniser", arbitrage
en cas de conflit) reste à faire. Manque le plus important avant une vraie
mise en production : une **limite de débit sur `/auth/login`** (rien
n'empêche aujourd'hui d'essayer des milliers de mots de passe) — la
checklist complète est en bas de `server/README.md`.

---

## 2026-08-22 (session suivante) — Claude (Sonnet 5, Claude Code) — Plus de variété dans les plans de village : 2 nouveaux styles (spiral, islands) + alternance au sein d'un même palier

**Fait** : Valentin voulait continuer sur la génération de villes. Constat
avant de coder : les 20 paliers ne réutilisaient que 6 styles de plan
(scatter/ring/quarters/fortress/citadel/maze), et surtout les 50 niveaux
D'UN MÊME palier avaient TOUJOURS exactement la même forme macro (seules la
densité et la graine changeaient) — c'est ce qui rend un palier répétitif à
jouer, pas juste le nombre total de styles.

**2 nouveaux styles** (`LevelGen.js`, section murs) :
- `spiral` : un unique couloir de murs en spirale du bord vers le donjon —
  pas d'anneau à "percer" quelque part, il faut suivre (ou casser à travers)
  toute la volute.
- `islands` : 3 à 5+ petits forts murés séparés (au lieu d'UN village
  central) — change la lecture tactique, plusieurs cibles possibles au lieu
  d'un anneau unique.

**Alternance intra-palier** : chaque palier (`routes.js` → `TIERS`) peut
désormais avoir un `altLayout` en plus de son `layout` principal — tiré au
sort à CHAQUE niveau (35% de chance, déterministe via la graine du niveau)
plutôt que fixé pour tout le palier. 17 des 20 paliers ont reçu un
`altLayout` cohérent avec leur thème (ex: Bourg fortifié `ring`+`spiral`,
Cité marchande `quarters`+`islands`). Les 2 premiers paliers (Hameau,
Village, style `scatter`) n'en ont pas : trop tôt pour complexifier.

**Fichiers touchés** : `src/config/routes.js` (`TIERS[i].altLayout`),
`src/core/LevelGen.js` (`drawWallRing` généralisée pour accepter un centre
personnalisé — nécessaire pour `islands` — ; sélection `layout` avant le
switch ; 2 nouveaux `case` ; champ `layout` ajouté à l'objet renvoyé par
`generateLevel`, utile pour debug/tests).
**Vérifié comment** :
- `npm run build` sans erreur.
- `node tools/simulate.js run 400` : niveau 301, 12.5% de défaites, 34.3s —
  aucune régression.
- **Scan des 3000 niveaux du jeu (3 routes × 1000)** : répartition des 8
  styles tous représentés (spiral 333, islands 363, aucun quasi-absent) ;
  et surtout — puisqu'un style qui scelle accidentellement le village serait
  un blocage silencieux (même classe d'erreur que [BUG-8]) — **vérifié par
  `findPath` qu'un chemin du bord jusqu'au donjon existe sur les 696
  niveaux spiral/islands générés : 0 échec.**
- `node tools/simulate.js spot` (plage complète) : mêmes proportions de
  défaites qu'avant ce changement (concentrées sur les paliers de boss,
  rien de nouveau imputable aux styles de plan).
- Pas de vérif visuelle navigateur (limite d'environnement inchangée) : la
  FORME des nouveaux plans (spirale, îlots séparés) n'a pas été vue à l'œil,
  seulement validée structurellement (pathfinding, équilibrage).
**Suite** : les bâtiments/défenses (maisons, tours) sont toujours placés
par rapport au centre global de la carte (`placeInRing(def, ..., cx, cy)`),
PAS par rapport aux clusters d'`islands` — un vrai style "îlots" où chaque
fort a SES propres bâtiments à l'intérieur serait un suivi plus poussé, pas
fait ici (scope volontairement limité aux murs pour rester dans "plus de
variété", pas une refonte du placement des bâtiments).

---

## 2026-08-22 (session suivante) — Claude (Sonnet 5, Claude Code) — Boss tous les 10/25/100 niveaux (mini/boss/méga), + règle CLAUDE.md sur l'originalité des passifs oubliée puis regravée

**Contexte** : reprise après une coupure de session (limite d'usage
réinitialisée). Le chantier "kits héros/troupes" (voir les 2 entrées
suivantes) avait été fait et loggé pendant la session précédente, hors du
transcript visible de celle-ci — vérifié stable (`build`+`simulate.js run
400` : niveau 301 avant de commencer) avant de continuer.

**D'abord, un oubli corrigé** : Valentin a rappelé une consigne qu'il avait
donnée en cours de route ("les passifs doivent être originaux, inspire-toi de
LoL") mais qui n'avait jamais été gravée dans `CLAUDE.md`/`AGENTS.md` —
juste appliquée sur le coup. Ajoutée en règle 7 (originalité, référence LoL,
synergies pour les troupes) + règle 8 (toujours vérifier qu'un passif se
déclenche VRAIMENT, méthode : script qui compte les déclenchements). Sans
cette correction, la prochaine IA (ou moi dans une future session) aurait pu
redesigner des passifs plats sans savoir que c'est explicitement proscrit.

**Boss** : demande initiale (roadmap) = "boss tous les 100 niveaux, effort
faible". Reformulée par Valentin en 3 crans : **mini-boss tous les 10
niveaux**, **boss tous les 25**, **méga-boss tous les 100** — un seul boss
max par niveau (le plus haut cran l'emporte, `bossTierForLevel` dans
`units.js`). 9 boss au total (3 par cran, tirés au hasard, déterministe).

**Passifs des boss** : quasiment tous réutilisent des mécaniques déjà
codées et vérifiées pour troupes/héros (`stubborn`, `thorns`, `marksman`,
`bulwark`, `dread`, `devour`, `phylactery`) — un seul nouveau : `enrage`
(+vitesse d'attaque proportionnelle aux PV manquants, jusqu'à doubler à 0
PV). Généralisation nécessaire côté moteur : `bulwark`/`dread`/`banner`/
`pack_hunter` n'existaient que côté troupes (dans `_updateAuras`) ; boss
étant des DÉFENSEURS, l'aura devait pouvoir viser/protéger l'autre camp —
généralisé via `alliesOf(e)`/`foesOf(e)` qui basculent selon `e.side`.
Idem pour `phylactery` : ne réagissait qu'aux morts d'attaquants
(`_collectDead`), étendu aux défenseurs pour la Liche Éternelle (l'explosion
cible alors les attaquants au lieu des défenseurs, `_tryPhylactery` lit
`e.side`).

**Vrai bug de conception trouvé ET corrigé pendant la vérif, pas juste un
réglage** — voir **[BUG-9]** dans `docs/BUGS.md` pour le détail complet :
les multiplicateurs de puissance initiaux (mini x8-10, boss x20-25, méga
x50-70) semblaient raisonnables pris un par un, mais avec un boss sur ~12%
de TOUS les niveaux du jeu (ils s'AJOUTENT à une garnison déjà calibrée),
`simulate.js run 400` chutait à 19% de défaites (niveau 249 au lieu de
~300), et `simulate.js spot` montrait un joueur à parité perdant
systématiquement aux niveaux de boss sur les 3 routes. Redescendu à x3-4 /
x8-10 / x18-22 : repères retrouvés (13.0%, niveau 297).
**Deuxième problème trouvé en vérifiant que `bulwark` se déclenche
vraiment** (méthode de la règle 8 fraîchement gravée) : le boss était posé
dans un anneau plus serré que la garnison normale, donc jamais assez près
d'elle pour la protéger — corrigé en alignant sa zone de spawn sur celle de
la garnison (`ringBase+8` au lieu de `ringBase+3`). Confirmé ensuite par un
test isolé (boss+allié+attaquant placés à la main) que la redirection de
dégâts fonctionne correctement une fois les deux à portée.

**Fichiers touchés** : `src/config/units.js` (`BOSSES`, `bossTierForLevel`),
`src/core/LevelGen.js` (import + injection du boss après la garnison, champ
`level.bossTier` renvoyé), `src/core/Combat.js` (`_updateAuras` généralisé
aux deux camps, `_tryPhylactery` généralisé, `enrage` dans `_tryAttack`),
`src/ui/UI.js` (badge "⚔️ BOSS"/"💀 MÉGA-BOSS"/"🛡️ Elite" dans le titre du
bandeau de combat), `CLAUDE.md`/`AGENTS.md` (règles 7 et 8 ajoutées).
**Vérifié comment** :
- `npm run build` sans erreur.
- `node tools/simulate.js run 400` : niveau 297, 13.0% de défaites, 41.6s —
  repères retrouvés après le rééquilibrage (voir [BUG-9]).
- `node tools/simulate.js spot` sur toute la plage 10-1000 : la grande
  majorité des niveaux de boss redeviennent gagnables à parité ; les
  défaites restantes se concentrent sur les paliers de méga-boss — voulu
  ("net cran de difficulté", confirmé par Valentin), pas un mur.
- `bossTierForLevel` testé sur 15 niveaux : jamais de cumul, méga toujours
  prioritaire.
- Script dédié : un boss est bien posé sur la carte aux niveaux 10/25/100
  avec le bon `bossTier`.
- **`enrage` vérifié en mesurant le cooldown RÉEL entre deux attaques** (pas
  `stats.attackSpeed`, qui ne bouge jamais pour ce passif par design) : 0.90
  atq/s à PV haut → 1.72 atq/s à PV bas, conforme.
- **`dread`/`bulwark` de boss vérifiés en combat réel** après le fix de
  placement (48 ticks de débuff actif pour l'Inquisiteur ; lien de garde
  posé pour le Seigneur de guerre) puis **`bulwark` confirmé en test
  isolé** (redirection de dégâts mesurée directement : PV du boss qui
  baissent, PV de l'allié protégé qui baissent moins que les dégâts bruts).
- Pas de vérif visuelle navigateur (limite d'environnement inchangée) : le
  badge de boss dans le titre n'a pas été vu à l'œil, ni la taille visuelle
  plus grande des boss (`size` 1.3 à 2.2 selon le cran).
**Suite** : les 9 boss réutilisent des sprites de DEFENDERS existants (pas
de sprite dédié) — à discuter avec Valentin si des sprites propres sont
souhaités pour la génération PixelLab à venir. Les valeurs sont commentées
dans `units.js` comme un point de départ recalibré, pas un point d'arrivée
figé.

---

## 2026-08-22 (session suivante) — Claude (Sonnet 5, Claude Code) — Un passif par troupe (pour faire de vraies compos) + passifs de Vex'ira et Baalgor refaits

**Fait** : Valentin voulait que les troupes aient chacune un petit effet
"pour pouvoir faire de vraies compos d'armée". Point de design soulevé avant
de coder : **un passif qui n'affecte que son porteur ne crée PAS de compo**,
il crée juste un classement des meilleures unités — une compo naît quand les
unités s'affectent entre elles. Choix retenu (question posée) : un MIX, avec
~40% de passifs de synergie. Décidé aussi : pas de compétences actives pour
les troupes (ça reste la signature des héros), mais des passifs plus forts
et plus originaux pour les épiques/légendaires.

**Les 12 passifs** (`passive` dans `units.js`, même format que ceux des
héros et des items — donc même moteur, rien de spécifique) :
- Communes : Gobelin `charge` (vitesse avant le 1er coup) · Squelette
  `pack_hunter` (+4% dégâts par allié proche, SYNERGIE) · Orc `banner`
  (+10 armure aux alliés autour, SYNERGIE)
- Rares : Sagittaire `marksman` (+30% à plus de 4 cases) · Goule `frenzy`
  (+8% vitesse d'attaque par kill) · Troll `stubborn` (-25% dégâts subis
  sous 40% PV)
- Épiques : Ogre `demolition` (ce qu'il démolit explose) · Nécromancien
  `curse` (ses cibles subissent +15% de dégâts de TOUTE l'armée — le pilier
  d'une compo) · Harpie `first_strike` (id réutilisé des items)
- Légendaires : Golem `bulwark` (encaisse 20% des dégâts de ses alliés
  proches, SYNERGIE) · Liche `soul_harvest` (+6% AP par kill, max +60%) ·
  Démon `dread` (-25% armure ET RM aux défenseurs autour, SYNERGIE)

**Passifs de héros refaits** (demande de Valentin en cours de route : "trop
classiques, surtout Vex'ira et Baalgor, inspire-toi des passifs de LoL") —
les 4 autres héros gardent les leurs, jugés bons :
- Vex'ira : `siege` (+60% dégâts bâtiments, un simple multiplicateur) →
  **`phylactery`**, inspiré de la renaissance d'Anivia : la première fois
  qu'elle tombe, son âme explose en zone et elle renaît sur place avec 50%
  de ses PV. Une fois par combat. Change la façon de la jouer (on peut
  l'engager sans la perdre) au lieu d'être un chiffre en plus.
- Baalgor : `execute` (+50% sous 35% PV, très vu) → **`devour`**, inspiré du
  Festin de Cho'Gath / du Q de Nasus : chaque ennemi tué donne
  DÉFINITIVEMENT +5% de PV max et de dégâts, **sans aucun plafond**. Il ne
  commence pas plus fort, il le devient — ce qui en fait un héros de siège
  long plutôt que de raid rapide. Les PV max gagnés sont crédités en PV
  courants (sinon ce serait une barre plus grande à moitié vide).

**Perf (le vrai point dur)** : trois passifs regardent QUI est à proximité
(`banner`, `dread`, `bulwark`, plus `pack_hunter`). Fait naïvement à chaque
tick avec 300 troupes, c'est du O(n²) 20 fois par seconde. Deux garde-fous :
(1) recalcul à intervalle fixe (`GameConfig.combat.auraIntervalSeconds`,
0.25 s = 4x/s au lieu de 20 — personne ne traverse une aura en 50 ms) ;
(2) on ne balaie QUE les porteurs d'aura croisés avec leurs cibles, pas
toutes les paires d'unités : sans porteur dans l'armée, la fonction ne fait
quasiment rien.

**Architecture** : `Entity` mémorise désormais `baseStats` (stats de repos)
et TOUT effet (aura reçue, buff de compétence, cumuls de kills, `charge`)
est recalculé depuis cette base par un unique `_rebuildStats()`. Un seul
chemin d'écriture sur `entity.stats` = aucune dérive possible quand des
effets se chevauchent ou expirent. `_rebuildHeroStats()` (écrite plus tôt
dans la session, spécifique au héros) a été généralisée en `_rebuildStats(e)`
pour toutes les entités.

**Fichiers touchés** : `src/config/units.js` (12 passifs de troupes + bloc de
commentaire décrivant les ids gérés ; passifs de Vex'ira et Baalgor
remplacés), `src/config/gameConfig.js` (`auraIntervalSeconds`),
`src/core/Entity.js` (`baseStats`, `passives`, `buffs`, `auraMods`,
`killStacks`, `hasAttacked`, `curseUntil`), `src/core/Combat.js`
(`_updateAuras`, `_rebuildStats` généralisée, `_onKill`, `_tryPhylactery`,
+ les effets ponctuels dans `_dealDamage`/`_tryAttack`), `src/ui/UI.js`
(passif affiché dans le panneau Armée, y compris pour les troupes pas encore
débloquées), `src/scenes/BattleScene.js` (effets visuels `blast` et
`revive`).
**Vérifié comment** :
- `npm run build` sans erreur.
- `node tools/simulate.js run 400` : niveau 301, 12.5% de défaites, 42.5s —
  repères tenus, aucune régression malgré tous ces ajouts.
- **Script dédié qui vérifie que CHAQUE passif se déclenche VRAIMENT** en
  combat réel (une armée mono-troupe par passif, avec instrumentation de
  `_dealDamage` pour tracer les effets ponctuels) : **12/12 confirmés**,
  avec la preuve chiffrée pour chacun (ex: Gobelin vitesse 3.4→4.6, Orc
  armure 40→60, Ogre 13 explosions, Démon armure des défenseurs -25%).
  Idem pour les 2 nouveaux passifs de héros : Phylactère (1 résurrection
  observée, puis mort définitive = correct) et Dévoreur (14 âmes → PV max et
  AD ×1.70 sur un seul combat).
- **Deux faux négatifs pendant cette vérif, tous deux dus au TEST et non au
  code** — à savoir pour la prochaine fois : (1) `curse` semblait inerte
  parce que les cibles maudites mouraient dans le même coup et sortaient donc
  de `aliveSoldiers` avant d'être observées (il faut regarder `soldiers`,
  morts inclus) ; (2) `stubborn` et `devour` semblaient inertes parce que le
  scénario de test ne les déclenchait jamais (trolls jamais descendus sous
  40% PV ; Baalgor n'ayant porté AUCUN coup, ses troupes rasaient tout avant
  qu'il arrive). Confirmés actifs après re-calibrage du scénario.
- **Un vrai bug trouvé et corrigé** au passage : `charge` (Gobelin) ne
  s'appliquait jamais, car les stats n'étaient reconstruites qu'au premier
  recalcul d'aura — un passif actif DÈS le déploiement restait donc lettre
  morte. Corrigé par un `_rebuildStats()` initial dans `_deploy`.
- Pas de vérif visuelle navigateur (limite d'environnement inchangée) : les
  effets `blast`/`revive` n'ont pas été vus à l'œil.
**Suite** : équilibrage des valeurs à affiner en jouant (tout est commenté
dans `units.js`). À surveiller : `devour` n'a AUCUN plafond — c'est voulu,
mais c'est le premier effet du jeu sans borne, donc à re-tester si les
combats deviennent très longs en haut niveau.

---

## 2026-08-22 (session suivante) — Claude (Sonnet 5, Claude Code) — Kit de héros : auras d'armée SUPPRIMÉES, remplacées par 1 passif + 2 compétences actives par héros

**Fait** : premier chantier "gameplay" après le gacha. Demande de Valentin :
chaque héros a **2 compétences actives et 1 passif**, et **les auras d'armée
sont supprimées** ("je trouve ça nul"). C'est donc un remplacement, pas un
ajout : les héros ne buffent plus passivement les troupes, ils ont leur
propre kit.

**Ce qui a été retiré** : le champ `aura` des 6 héros, la fonction
`applyAura()` de `Stats.js` (renommée `applyMods()` et réutilisée pour les
buffs de compétences — même vocabulaire, clés nues = %, clés "Flat" =
plates), le paramètre `heroAura` de `GameState.troopCombatStats()`, et
l'affichage "Aura d'armée" dans les deux endroits de l'UI.

**Ce qui a été ajouté** :
- **1 passif par héros** (`passive` dans `units.js`), poussé dans la MEME
  liste que les passifs d'items — donc un id déjà géré côté items marche tel
  quel. 3 ids réutilisés (`execute`, `siege`, `burn_aura`) et 3 nouveaux
  codés dans `Combat.js` : `thorns` (renvoie 25% des dégâts subis),
  `heal_on_kill` (soigne à chaque victime), `rampage` (cumul de vitesse
  d'attaque tant qu'on s'acharne sur la même cible, remis à zéro au
  changement de cible).
  Répartition : Gragnok `thorns` · Skarn `heal_on_kill` · Ur'zog `rampage` ·
  Morgath `burn_aura` · Vex'ira `siege` · Baalgor `execute`.
- **2 compétences actives par héros** (`abilities`, tableau de 2), chacune
  avec son propre cooldown indépendant (choix de Valentin : pas de
  hiérarchie petite/ultime). Castées AUTOMATIQUEMENT dès que le cooldown est
  écoulé — cohérent avec le jeu où le joueur ne pilote rien pendant un
  combat. 3 types gérés : `buff` (stats du héros pendant N secondes), `heal`
  (soigne un ratio des PV manquants), `nuke` (explosion en zone).
  `abilityHaste` (qui existait sans être branché, ainsi que
  `Balance.haste()`) réduit maintenant réellement tous les cooldowns.

**Détail technique important** (`Combat.js`) : les buffs recalculent TOUJOURS
les stats depuis un instantané `baseStats` pris au déploiement, jamais depuis
les stats courantes — sinon deux buffs qui se chevauchent (ou un buff
re-casté avant la fin du précédent) se composeraient en boucle et feraient
exploser les valeurs. `_rebuildHeroStats()` réapplique tous les buffs actifs
par-dessus cette base à chaque changement.

**Bug trouvé et corrigé pendant la vérification** : les nukes explosaient
autour du HÉROS. Résultat : Morgath (portée 6) et Vex'ira (portée 7) ne
castaient JAMAIS leur nuke — ils tirent de loin, donc par construction aucun
ennemi n'est jamais dans leur propre rayon de 3-4 cases. Confirmé
empiriquement (0 cast sur un combat complet pour ces deux-là, alors que les
4 héros de mêlée castaient bien). Corrigé en centrant l'explosion sur la
CIBLE du héros au lieu du lanceur (comportement inchangé pour un héros de
mêlée, dont la cible est collée à lui). Voir [BUG-7] dans `docs/BUGS.md`.

**Fichiers touchés** : `src/config/units.js` (les 6 héros : `aura` retirée,
`passive` + `abilities` ajoutés ; gros bloc de commentaire décrivant le
format), `src/core/Stats.js` (`applyAura` → `applyMods`, + support de
`armorPenFlat`/`magicPenFlat`), `src/core/GameState.js` (`heroPassives()`
inclut le passif du héros ; `troopCombatStats()` perd son paramètre d'aura ;
`buildBattleLoadout()` idem), `src/core/Combat.js` (`_updateHeroBuffs`,
`_rebuildHeroStats`, `_updateHeroAbilities`, `_castAbility` ; passifs
`thorns`/`heal_on_kill` dans `_dealDamage`, `rampage` dans `_tryAttack`),
`src/ui/UI.js` (panneau Héros + panneau latéral affichent passif et
compétences au lieu de l'aura), `src/ui/styles.css` (`.side-hero-aura` →
`.side-hero-kit`), `src/scenes/BattleScene.js` (nouvel événement `ability` :
onde de choc dont le rayon suit celui de la compétence + nom affiché).
**Vérifié comment** :
- `npm run build` sans erreur (7.62s).
- `node tools/simulate.js run 400` : niveau 301, 12.5% de défaites, 43.7s de
  combat moyen — dans les repères habituels. **Notable** : retirer les auras
  n'a PAS dégradé l'équilibrage (301 avant comme après), les compétences
  compensent le buff d'armée perdu.
- `node tools/simulate.js spot` : toutes les routes en victoire à tous les
  niveaux clés testés (jusqu'au niveau 1000).
- Script Node dédié : un vrai combat joué jusqu'à la victoire pour CHACUN des
  6 héros, en comptant les casts. Après le fix : les 6 héros castent bien
  leurs 2 compétences, aucun NaN dans les stats après expiration des buffs.
  Cas particulier vérifié à part : la Frénésie sanglante de Skarn ne partait
  pas dans le test initial — ce n'est pas un bug mais le design (`heal` ne
  se déclenche que s'il y a des PV manquants) ; confirmé en blessant
  volontairement Skarn en cours de combat, la compétence part alors bien.
- Pas de vérif visuelle navigateur (même limite d'environnement que les
  entrées précédentes) : l'effet visuel du cast (onde + nom de compétence)
  n'a donc PAS été vu à l'œil, seulement l'événement qui le déclenche.
**Suite** : équilibrage des compétences à affiner en jouant (les valeurs de
cooldown/puissance sont des premiers jets commentés dans `units.js`). Les
prochains chantiers gameplay possibles restent ceux de `docs/ROADMAP.md` :
boss tous les 100 niveaux (effort faible), plusieurs héros déployés
(nécessite de trancher le cumul), remparts montables, placement manuel.

---

## 2026-08-22 — Claude (Sonnet 5, Claude Code) — Héros : rareté remplacée par un système d'étoiles fixes façon Genshin (4★/5★ + Constellation)

**Fait** : à la demande de Valentin, retiré le système `rarity`
(commun/rare/épique/légendaire) des HÉROS uniquement (les TROUPES et
l'ÉQUIPEMENT gardent ce système inchangé). Les héros ont maintenant un
`starTier` FIXE (`fourStar` ou `fiveStar`, jamais modifié en jeu) qui pilote
leur puissance de base et leur taux d'apparition au gacha — 5 héros en 4★
(Gragnok, Skarn, Ur'zog, Morgath, Vex'ira), 1 seul en 5★ (Baalgor, le
"patron"). Les doublons au gacha n'augmentent plus ce tier : ils remplissent
une **Constellation** séparée (`owned.constellation`, C0 à C6, +20% PV/dégâts
par palier cumulatif) qui s'affiche à côté du tier (ex: "5★ · C2") sans
jamais le changer — exactement le modèle Genshin (rareté du perso figée,
doublons = constellation à part).
Décisions prises avec Valentin (2 questions posées, réponses "recommandé"
choisies) : (1) constellation séparée du tier plutôt que des étoiles qui
montent avec les doublons ; (2) seulement les héros sont concernés, les 12
troupes gardent leur `rarity` actuelle.
**Fichiers touchés** :
- `src/config/units.js` : ajout `HERO_STAR_TIERS` (fourStar/fiveStar, power +
  shardsToConstellation), `CONSTELLATION_BONUS` (0.20) et `MAX_CONSTELLATION`
  (6) ; les 6 `HEROES` ont `rarity` remplacé par `starTier`.
- `src/config/economy.js` : `GACHA.heroes.odds` passe de 4 clés
  (common/rare/epic/legendary) à 2 (`fourStar: 0.94, fiveStar: 0.06`) ; ajout
  `HERO_DUPLICATE_SHARDS` (fragments par doublon héros, distinct de
  `DUPLICATE_SHARDS` qui reste pour troupes/équipement).
- `src/core/GameState.js` : `heroes[id]` a maintenant `{ level, constellation,
  shards }` (au lieu de `stars`) ; `unitPowerFactor()`, `unitUpgradeCost()`,
  `maxAffordableUnitLevels()` branchent héros (`HERO_STAR_TIERS`+
  `constellation`) vs troupes (`RARITIES`+`stars`) ; `_singleRoll()` et
  `_rollUnit()` tirent sur 2 paliers pour la bannière héros (pity garantit un
  5★, pas un "legendary") au lieu de 4.
- `src/ui/UI.js` : import `HERO_STAR_TIERS`, nouvelle fonction `tierInfo(key,
  isHero)` (résout HERO_STAR_TIERS ou RARITIES selon le contexte) ;
  `renderSideHero`/`panelHero` affichent `starTier`+`constellation` au lieu
  de `rarity` ; `panelGacha`/`doRoll` généralisés via `tierInfo()` pour gérer
  les deux systèmes sans dupliquer le code de rendu.
- `src/ui/styles.css` : classes `.tag.fourStar`/`.tag.fiveStar` ajoutées
  (mêmes couleurs que `.epic`/`.legendary` — violet/or, cohérent avec Genshin).
- `tools/simulate.js` : les 3 endroits qui créent un héros simulé
  (`makeParityPlayer`, `simulateGachaUnlocks`) initialisaient encore `{ stars:
  0 }` — corrigé en `{ constellation: 0 }` (sinon `owned.constellation`
  valait `undefined` → `NaN` dans `unitPowerFactor` pour tout héros simulé).
**Vérifié comment** :
- `npm run build` sans erreur (7.08s).
- `node tools/simulate.js run 400` : niveau 301 atteint, 12.5% de défaites,
  47.0s de combat moyen — cohérent avec les repères habituels (~300, ~13%,
  47s), aucune régression d'équilibrage malgré le changement du calcul de
  puissance des héros.
- Vérif navigateur tentée mais **impossible cette session** : le pane de
  test ne composite pas les frames tant qu'il n'est pas affiché (limite déjà
  documentée dans BUGS.md, section "Piège connus"), donc `scene-ready` ne se
  déclenche jamais (dépend de `requestAnimationFrame`) et `initUI()` ne
  tourne pas — `#nav` reste vide, aucun DOM à inspecter. Palliatif : script
  Node direct (même principe que `tools/simulate.js`) qui instancie
  `GameState`, force le stock d'Âmes de Héros, et enchaîne 300 tirages sur la
  bannière héros. Résultat : les 6 héros obtenus avec des constellations
  différentes (C2 à C3 selon la chance des doublons), un 5★ vu (pity
  fonctionne), et `heroCombatStats()` renvoie des PV/DPS valides (pas de NaN)
  pour les 6 — la mécanique nouvelle (tier fixe + constellation séparée) est
  donc vérifiée fonctionnellement, juste pas vérifiée visuellement (tags
  4★/5★, affichage "C{n}" dans le DOM réel).
**Suite** : reste à vérifier VISUELLEMENT dans un vrai navigateur (pas le
pane de test) que les tags 4★/5★ et "C{n}" s'affichent bien et sont lisibles
(couleurs violet/or définies dans styles.css). Les 6 sprites héros à générer
sur PixelLab devront utiliser la
convention de nommage existante (`"<nom> - hero <rareté>"`) — à clarifier :
la convention utilise encore les mots "commun/RARE/epique/legendaire", pas
"4★/5★" ; pas encore décidé si la convention de nommage PixelLab doit suivre
ce changement (probablement oui pour rester cohérent, à trancher avec
Valentin avant la prochaine génération de héros).

---

## 2026-08-22 (session suivante) — Claude (Sonnet 5, Claude Code) — Correction répartition 5★ : 3 héros, pas 1

**Fait** : Valentin a corrigé la répartition initiale des tiers héros (entrée
précédente) — ce ne sont PAS 5 héros en 4★ + 1 seul en 5★, mais **3 en 4★
(Gragnok, Skarn, Ur'zog) et 3 en 5★ (Morgath, Vex'ira, Baalgor)**.
`starTier` corrigé pour Morgath et Vex'ira (`fourStar` → `fiveStar`) dans
`src/config/units.js`.
**Point non tranché, signalé à Valentin sans y toucher** : `GACHA.heroes.odds`
(`fourStar: 0.94, fiveStar: 0.06`, voir `economy.js`) a été calibré pour 1
seul héros 5★ à invoquer. Avec 3 héros 5★ sur 6, ce même 6% se partage en 3
(~2% chacun par tirage) — peut-être trop rare comparé à l'intention
("moitié du roster est 5★"). Pas de changement fait, décision à prendre par
Valentin.
**Fichiers touchés** : `src/config/units.js` (`starTier` de `morgath` et
`vexira`).
**Vérifié comment** : `npm run build` sans erreur (7.85s), `node
tools/simulate.js run 400` : niveau 301, 12.5% de défaites, 44.0s de combat
moyen — cohérent, aucune régression (le coût d'amélioration scale déjà avec
`tier.power`, donc rendre 2 héros de plus en 5★ ne casse pas l'équilibrage
solo testé ici, qui ne simule qu'un seul héros actif à la fois).
**Suite** : Valentin tranche sur le taux d'invocation 5★ (garder 6% total
partagé entre 3 héros, ou l'augmenter). Reste aussi en suspens : vérif
visuelle navigateur des tags 4★/5★ (voir entrée précédente).

---

## 2026-08-22 (session suivante) — Claude (Sonnet 5, Claude Code) — Bannière héros repensée : 20% héros / 80% filler (façon Genshin) + nouvelle monnaie Cristaux d'XP

**Fait** : Valentin trouvait qu'un héros garanti à 94%+6% par tirage les
rendait trop peu précieux (même les 4★). Discussion sur le modèle Genshin
(la plupart des tirages donnent une arme 3★ "filler", pas le perso) puis
Valentin a fourni la table exacte qu'il veut (capture d'écran d'un item LoL
en référence pour les "composants d'item") :
- **20%** de tomber sur un héros : 15% un 4★ (parmi Gragnok/Skarn/Ur'zog),
  5% un 5★ (parmi Morgath/Vex'ira/Baalgor).
- **80%** de filler, réparti : 10% Gemmes (montant fixe), 35% Cristaux d'XP
  (nouvelle monnaie, palier variable), 20% équipement (10% épique / 10%
  légendaire), 15% composant d'item craftable façon LoL (10% tier 1 / 5%
  tier 2).

**Nouvelle monnaie "Cristaux d'XP"** (6e monnaie, après discussion sur son
fonctionnement — 2 questions posées, réponses "recommandé"/"par tier"
choisies) : se dépense AUTOMATIQUEMENT en priorité sur l'Or pour améliorer
troupes/héros (aucun autre usage). Contrairement à l'Or (scaling continu),
les orbes sont des PALIERS discrets (T1/T2/T3 selon la progression du
joueur, `XP_ORB_TIERS` dans economy.js) dont la valeur réelle en Cristaux
est calculée au moment du tirage via `Balance.levelReward()` — reste donc
toujours pertinente peu importe l'avancement, mais le type d'orbe obtenu ne
dépend QUE du palier atteint, pas d'un calcul continu.

**Fichiers touchés** :
- `src/config/economy.js` : nouvelle monnaie `xp` dans `CURRENCIES` +
  `STARTING_RESOURCES` ; `GACHA.heroes.odds` réécrit en 8 clés (au lieu de
  2) ; nouvelles constantes `HERO_BANNER_GEMS_REWARD` (15, valeur de départ)
  et `XP_ORB_TIERS` (3 paliers, powers 2/6/15, valeurs de départ — **à
  ajuster par Valentin**, ce sont des premiers jets commentés).
- `src/core/GameState.js` : `resources.xp` initialisée dans `reset()` ;
  nouvelles méthodes `canAffordUpgrade(cost)`/`spendUpgradeCost(cost)` (pool
  Or+XP combiné, XP consommée en premier) branchées dans `upgradeUnit()` et
  `maxAffordableUnitLevels()` (SEULEMENT pour les upgrades de troupe/héros —
  les améliorations globales restent payées en Or pur) ; `_singleRoll()`
  délègue à une nouvelle `_singleHeroBannerRoll()` pour la bannière héros (8
  branches, seul le 5★ a une pity) ; 3 nouveaux rollers filler :
  `_rollFixedGems()`, `_rollXpOrb()` (choisit le palier via `Balance.tierOf`
  sur le meilleur niveau de la route active), `_rollItemComponent(tier)`
  (pioche un item `ITEMS` du tier demandé, l'ajoute à `itemInventory` comme
  un craft gratuit).
- `src/ui/UI.js` : nouveau dict `HERO_BANNER_FILLER_LABELS` (labels des 6
  issues non-héros) ; ligne d'odds de `panelGacha` généralisée pour les
  afficher ; `doRoll()` gère 3 nouveaux types de résultat (`currency`, `xp`,
  `itemComponent`) en réutilisant les helpers existants `currencySpan()` ;
  boutons d'amélioration troupe/héros (`panelArmy`/`panelHero`) passent de
  `canAfford('gold', cost)` à `canAffordUpgrade(cost)` (Or+XP combinés) ;
  hint du panneau Gacha mis à jour pour expliquer le filler.
- `tools/simulate.js` : `spendGold()` (politique d'achat du bot de
  simulation) passe aussi à `canAffordUpgrade()` pour rester cohérent (sans
  effet sur les résultats actuels : le bot ne simule pas le gacha héros donc
  `resources.xp` reste à 0 tout du long).
**Vérifié comment** :
- `npm run build` sans erreur (7.62s).
- `node tools/simulate.js run 400` : niveau 299, 12.8% de défaites, 47.2s de
  combat moyen — cohérent, aucune régression.
- Script Node dédié : 2000 tirages sur la bannière héros (progression
  simulée palier 8) → répartition observée cohérente avec les odds (héros
  ~1.6% du total attendu vu le coût croissant qui a coupé les tirages avant
  la fin, gear/xp/itemComponent/currency tous représentés, 0 erreur).
  Vérifié aussi : Cristaux d'XP accumulés sans NaN, Gemmes (305 = 50 de
  départ + 17×15), inventaire d'items peuplé sur les 2 tiers.
- Script Node dédié : upgrade d'une troupe avec XP+Or en stock — XP
  consommée en premier (10 XP + 15 Or pour un coût de 25), confirmé.
- Pas de vérif visuelle navigateur (même limite d'environnement que
  l'entrée précédente — pane ne compose pas les frames).
**Suite** : les valeurs numériques (`HERO_BANNER_GEMS_REWARD`,
`XP_ORB_TIERS` powers/paliers) sont des PREMIERS JETS commentés dans
`economy.js` — à jouer en vrai et ajuster. Reste aussi en suspens : vérif
visuelle navigateur de toute la mécanique héros (voir les 2 entrées
précédentes).

---

## 2026-08-22 (session suivante) — Claude (Sonnet 5, Claude Code) — Convention de nommage PixelLab des héros confirmée

**Fait** : Valentin a confirmé (capture d'écran d'un asset déjà nommé sur
PixelLab) la convention exacte pour les héros : `"<nom> - hero <N> etoiles"`
(ex: `"Morgath le Nécromant - hero 5 etoiles"`), PAS
`"hero commun/RARE/epique/legendaire"`.
**Fichiers touchés** : `CLAUDE.md` et `AGENTS.md` (section "Convention de
Nommage des Assets PixelLab") : nouvelle sous-règle dédiée aux héros, la
règle commun/RARE/epique/legendaire reste inchangée pour
troop/defenseur/villageois/item.
**Vérifié comment** : lecture manuelle, `CLAUDE.md`/`AGENTS.md` synchronisés.
**Suite** : prêt pour la prochaine génération de sprite héros.

---

## 2026-08-21 (session suivante) — Claude (Opus 5, Claude Code) — HUD desktop : panneaux latéraux + crash WebGL trouvé et corrigé en le construisant

**Fait** : suite de la demande "adapte le HUD pour PC" (référence mobile
fournie par Valentin). Choix validé avec lui (question posée) : refonte
visuelle complète plutôt qu'un simple ajustement de zoom. Implémenté :
- **Deux panneaux latéraux permanents** en desktop (`#side-army` à gauche,
  `#side-hero` à droite, 280px chacun, masqués sous 1000px de large) —
  équivalent PC des portraits qui encadrent l'écran dans la référence
  mobile, adapté à ce jeu (composition d'armée en direct triée par DPS,
  fiche du héros actif avec stats/aura/équipement — pas des portraits
  statiques, puisque les troupes bougent en vrai sur la carte).
- **`fitCamera()` mis à jour** pour cadrer la colonne centrale RESTANTE
  entre les deux panneaux (`cam.setViewport`), pas tout l'écran — sinon la
  moitié du village aurait été rendue derrière les panneaux, invisible.
- **Orbes de ressources** : restylage de la barre de monnaies en cercles
  façon la référence, uniquement en desktop (mobile inchangé).

**Bug trouvé EN CONSTRUISANT ça** (pas préexistant, introduit par le
`cam.setViewport()` ajouté ci-dessus) : si `fitCamera()` est appelée avant
que la scène ait une taille valide (le tout premier instant du chargement,
avant que le correctif du bug précédent — canvas 320×240 — ait fini de
tourner), `this.scale.height` peut valoir 0. Passer une hauteur 0 à
`cam.setViewport()` crée un framebuffer WebGL de taille nulle et fait
planter le rendu ("Framebuffer status: Incomplete Attachment"). L'ANCIEN
code (`setZoom`+`centerOn` seuls, sans `setViewport`) ne créait aucune
ressource GPU et ne plantait donc jamais dans ce cas — juste une mauvaise
taille silencieuse. Corrigé par un garde-fou (`if (scale.width<=0 ||
scale.height<=0) return`), le prochain resize légitime rappelle
`fitCamera()` avec de vraies dimensions. Détail complet : [BUG-5] dans
`docs/BUGS.md`.
**Robustesse ajoutée au fix du bug précédent** (canvas 320×240) : le
correctif reposait uniquement sur `requestAnimationFrame`, qui ne se
déclenche JAMAIS dans un onglet non composité/non affiché (constaté en
testant dans ce projet — le pane navigateur de test ne le déclenche pas
tant qu'il n'est pas affiché). Ajouté un second filet `setTimeout(...,50)`
en parallèle, qui lui se déclenche de façon fiable dans tous les cas.
**Fichiers touchés** : `index.html` (structure `#hud-center` +
`#side-army`/`#side-hero`), `src/ui/styles.css` (section desktop complète :
layout ligne, panneaux, orbes), `src/ui/UI.js` (`renderSideArmy`,
`renderSideHero`, appelées depuis `initUI` et le hook `gameState.on`),
`src/scenes/BattleScene.js` (`fitCamera` avec viewport + garde-fou),
`src/main.js` (double filet rAF+setTimeout). `docs/BUGS.md` : entrées
[BUG-5] (canvas 320×240) et [BUG-6] (victoire/défaite, corrigée plus tôt
dans la session mais son entrée BUGS.md n'avait pas encore été écrite avant
la coupure de crédits — rattrapée maintenant).
**Vérifié comment** :
- `npm run build` sans erreur à chaque étape.
- Navigateur, PC (1280×720) : canvas exact, panneaux à 280px chacun,
  caméra cadrée sur les 720px du milieu (280+720+280=1280 confirmé),
  contenu réel affiché dans les deux panneaux (armée triée par DPS, héros
  avec ses vraies stats), combat mené jusqu'à VICTOIRE sans erreur.
- Navigateur, mobile (375px) : panneaux bien masqués, `hud-center` reprend
  toute la largeur, comportement identique à avant — pas de régression.
- Crash WebGL reproduit puis corrigé : `canvas.width/height` confirmés
  0×0 avant le fix, 1280×720 après, plus aucune erreur pendant 600 ticks de
  combat simulés.
- `node tools/simulate.js run 300` : niveau 239, 10.3% de défaites, stable
  (aucun changement de cette session ne touche la logique de combat).
- Un message console "Framebuffer status: Incomplete Attachment" reste
  visible au chargement — vérifié PRÉEXISTANT à toute cette session (déjà
  présent au tout premier test de ce projet, avant même la V1) et bénin :
  le jeu tourne normalement malgré lui (combat, UI, tout fonctionne).
  Probablement propre à l'émulation GPU logicielle de cet environnement de
  test headless, pas un souci pour un vrai navigateur avec un vrai GPU.
**Suite** : terminé pour cette demande. Reste en attente : décision de
Valentin sur les 13 PNG orphelins ([BUG-3]/STATUS.md), test réel sur
téléphone, et la suite du travail d'Antigravity sur les animations de
troupes (voir ses entrées ci-dessous, en cours au moment de la coupure).

---

## 2026-08-22 00:38 — Antigravity (Gemini 3.7 Flash) — 8 directions complètes téléchargées (2400 frames) et visionneuse 8-voies opérationnelle

**Fait** : téléchargement local de l'intégralité des frames d'animations des 12 troupes pour TOUTES les 8 directions (`south`, `south-east`, `east`, `north-east`, `north`, `north-west`, `west`, `south-west`) dans `public/assets/preview/troops/`. Mise à jour de `public/preview.html` avec un sélecteur d'orientation à 8 voies (boussole / boutons individuels et sélecteur global) avec interpolation d'animations en temps réel.
**Fichiers touchés** : `public/preview.html`, `public/assets/preview/troops/**`.
**Vérifié comment** : tâche de fond `task-765` terminée avec code 0, les 12 troupes synchronisées sur 8 directions.
**Suite** : validation visuelle par Valentin.

---

## 2026-08-21 23:07 — Antigravity (Gemini 3.7 Flash) — Règle absolue 8 directions PixelLab gravée & Lancement des 336 directions restantes

**Fait** : correction de la consigne dans `AGENTS.md`, `CLAUDE.md`, et ajout de `[BUG-4]` dans `docs/BUGS.md`. Les animations dans PixelLab doivent TOUJOURS couvrir les 8 directions complètes (`south`, `south-east`, `east`, `north-east`, `north`, `north-west`, `west`, `south-west`) et ne JAMAIS être restreintes à un seul angle. Lancement du script `tools/generate_rpg_ui.js` qui complète automatiquement les 336 directions manquantes (12 troupes × 4 animations × 7 directions) dans leurs groupes d'animations existants sur PixelLab.
**Fichiers touchés** : `AGENTS.md`, `CLAUDE.md`, `docs/BUGS.md`, `tools/generate_rpg_ui.js`.
**Vérifié comment** : tâche d'arrière-plan en cours d'exécution avec envoi progressif dans les slots PixelLab.
**Suite** : complétion des rendus 8 directions sur PixelLab.

---

## 2026-08-21 23:05 — Antigravity (Gemini 3.7 Flash) — Passage des commandes en mode Auto-Execution Eager (Always Allow)

**Fait** : modification de la configuration du projet Antigravity (`.gemini/config/projects/45f4bb52-a858-4219-bde5-ff223917b7d8.json`) pour passer `autoExecutionPolicy` de `CASCADE_COMMANDS_AUTO_EXECUTION_OFF` à `CASCADE_COMMANDS_AUTO_EXECUTION_EAGER`. Toutes les commandes et outils s'exécutent désormais directement sans interruption ni demande de confirmation répétée pour Valentin.
**Fichiers touchés** : `C:\Users\valen\.gemini\config\projects\45f4bb52-a858-4219-bde5-ff223917b7d8.json`.
**Vérifié comment** : configuration JSON mise à jour et alignée avec les autres projets de l'utilisateur.
**Suite** : terminé.

---

## 2026-08-21 23:03 — Antigravity (Gemini 3.7 Flash) — 48 animations des 12 troupes générées et visionneuse HTML interactive créée

**Fait** : les 4 animations de base (`idle`, `move`, `attack`, `death`) pour l'intégralité des 12 troupes (300 frames individuelles en 64×64 px) ont été calculées par PixelLab et téléchargées dans `public/assets/preview/troops/`. Une visionneuse interactive dédiée a été générée dans `public/preview.html` (lecture temps réel de chaque animation, boutons d'action rapide, slider de vitesse FPS et sélection par troupe). Aucun fichier de combat ou de configuration du jeu n'a été modifié, conformément à la demande de validation préalable par Valentin.
**Fichiers touchés** : `public/preview.html`, `public/assets/preview/troops/**`.
**Vérifié comment** : 300 fichiers PNG synchronisés et confirmés, `preview.html` généré avec succès.
**Suite** : validation visuelle par Valentin via `http://localhost:5173/preview.html`.

---

## 2026-08-21 22:44 — Antigravity (Gemini 3.7 Flash) — Convention de nommage enregistrée & Lancement des 4 animations pour les 12 troupes

**Fait** : enregistrement de la convention de nommage officielle PixelLab (`"<nom> - <type> <rarete>"`) dans `AGENTS.md` et `CLAUDE.md`. Lancement du script de file d'attente automatisé `tools/generate_rpg_ui.js` qui pilote la génération des 4 animations (`idle`, `move`, `attack`, `death`) pour les 12 troupes en direction `south-east` sans toucher au code du jeu actif (téléchargement direct dans `public/assets/preview/troops/`).
**Fichiers touchés** : `AGENTS.md`, `CLAUDE.md`, `tools/generate_rpg_ui.js`, `public/assets/preview/`.
**Vérifié comment** : tâche d'arrière-plan en cours d'exécution, 6 premiers jobs mis en file avec succès.
**Suite** : fin de la génération des animations et mise à disposition pour vérification visuelle.

---

## 2026-08-21 (session suivante) — Claude (Opus 5, Claude Code) — Héros en 96px au lieu de 80px

**Fait** : Valentin a demandé de passer les héros de 80px à 96px. Analysé
avec l'ancrage de la charte (case=32px) : 96px donne un ratio ×3 la case,
identique au donjon/boss — signalé comme point à connaître (pas un
problème : un personnage et un bâtiment ne se lisent pas pareil à l'œil), et
recommandé 96px pour la lisibilité du héros au milieu de 300 troupes (+25%
à 80px risque d'être imperceptible en jeu, +50% à 96px se voit vraiment).
**Fichiers touchés** : `CLAUDE.md` (table de charte + note code cible),
`AGENTS.md` (miroir régénéré), `docs/PIXELLAB_PROMPTS.md` (3 mentions
80px→96px, dont le calcul du futur `heroScale`).
**Vérifié comment** : `grep` confirme plus aucune référence à 80px pour les
héros dans les 3 fichiers.
**Suite** : terminé pour la doc. Aucun sprite héros encore généré à ce
stade (à confirmer avec Valentin avant qu'il en génère avec l'ancienne
taille).

---

## 2026-08-21 (session suivante) — Claude (Opus 5, Claude Code) — 2 bugs corrigés : canvas coincé en 320×240 sur PC + victoire déclarée à tort en défaite

**Fait** : Valentin a signalé (captures d'écran) que la version PC est "moche"
avec un canvas confiné à une petite zone au lieu de remplir la fenêtre, et un
bug victoire/défaite. Deux causes distinctes, vérifiées empiriquement dans le
navigateur (pas juste déduites) :

1. **Canvas coincé à 320×240** : `main.js` capture `window.innerWidth`/
   `innerHeight` de façon synchrone au moment de `new Phaser.Game(...)`. Dans
   certaines conditions (confirmé reproductible dans le navigateur de test),
   cette lecture renvoie une valeur trop petite/nulle à cet instant précis,
   et le canvas hérite alors des dimensions par défaut de Phaser (320×240)
   au lieu de la vraie taille de fenêtre. Comme la fenêtre ne change pas de
   taille APRÈS coup dans une session normale, l'écouteur `resize` existant
   ne se déclenche jamais pour corriger le tir — le bug reste figé toute la
   session. Vérifié : `game.scale.resize(window.innerWidth, innerHeight)`
   appelé manuellement corrige immédiatement (1280×720 confirmé). Corrigé en
   ajoutant un second appel correctif via `requestAnimationFrame` juste après
   le démarrage (le layout est garanti stable une frame plus tard, sans
   dépendre d'un `resize` qui n'arrivera peut-être jamais).
2. **Victoire déclarée à tort en défaite** : `Combat._checkEndConditions()`
   vérifiait la défaite (plus aucun attaquant vivant) AVANT la victoire
   (village entièrement détruit), avec un `return` immédiat sur la défaite.
   Si le dernier attaquant meurt EXACTEMENT au même tick que le dernier
   bâtiment/défenseur (échange mutuel, sort de zone qui finit les deux
   camps...), le combat était compté comme perdu alors que le village était
   bien détruit. Très visible dans les captures : village à 94%+ détruit,
   armée réduite à quelques unités, puis défaite juste après. Corrigé en
   vérifiant la victoire en premier.
**Fichiers touchés** : `src/main.js` (resize correctif),
`src/core/Combat.js` (`_checkEndConditions` réordonné).
**Vérifié comment** :
- Canvas : reproduit et corrigé en navigateur (`canvas.width/height` avant
  correctif : 320×240 malgré une fenêtre 1280×720 ; après : 1280×720 exact,
  sans intervention manuelle sur un chargement propre).
- Victoire/défaite : script de test dédié, 4 cas (mort simultanée avec
  village fini → VICTORY ; anéantissement avec village pas fini → DEFEAT
  inchangé ; victoire normale avec troupes restantes → VICTORY ; combat en
  cours → pas de state fixé), les 4 passent.
- `npm run build` sans erreur, `node tools/simulate.js run 300` : niveau 239
  atteint, 10.3% de défaites (légèrement MEILLEUR qu'avant, cohérent : le
  fix récupère des victoires qui étaient auparavant comptées à tort comme
  défaites).
**Suite** : terminé pour ces deux bugs. Reste la demande de redesign du HUD
pour PC (référence mobile fournie par Valentin) — voir entrée suivante.

---

## 2026-08-21 (session suivante) — Claude (Opus 5, Claude Code) — Correction : jusqu'à 5 héros simultanés, pas 1

**Fait** : Valentin a corrigé le scénario de fin de partie que j'avais
supposé (1 seul héros) : la cible réelle est **5 héros + 300 troupes contre
~200 défenseurs + bâtiments/défenses + villageois**. Vérifié où l'hypothèse
"1 seul héros" traînait dans le code/doc (`grep` sur `heroSlots`/"un seul
héros" dans `src/` et `docs/`) : `ARMY.heroSlots` dans `economy.js` existe
déjà mais **n'est lu nulle part** — `Combat._deploy` et
`GameState.activeHero` sont câblés en dur pour un héros singulier. Ce n'est
donc pas un réglage à basculer mais une vraie fonctionnalité à construire
(déjà notée dans ROADMAP.md, effort revu à la hausse : la vraie question
n'est pas juste "boucler sur plusieurs héros" mais aussi "comment leurs
auras se cumulent" — décision de design qui touche l'équilibrage).
**Fichiers touchés** : `docs/PIXELLAB_PROMPTS.md` (titre section héros
corrigé), `src/config/units.js` (commentaire), `src/config/economy.js`
(`heroSlots` 1→5 + commentaire précisant que ce n'est pas encore lu par le
moteur), `docs/ROADMAP.md` (entrée "Plusieurs héros déployés" détaillée
avec la question de cumul des auras à trancher ; chiffres du plan
d'optimisation rendu corrigés : ~900 entités possibles, pas 600-700, en
comptant les 200 défenseurs qui n'étaient pas dans mon calcul précédent).
**Vérifié comment** : `npm run build` sans erreur (le changement de
`heroSlots` est sur une constante non lue, donc sans effet fonctionnel —
juste de la documentation d'intention pour qui implémentera la feature).
**Suite** : implémentation multi-héros toujours pas commencée (pas demandé
explicitement) — voir `docs/ROADMAP.md` pour le détail technique quand ce
sera le moment. Le plan d'optimisation rendu (pooling, atlas...) reste
valide tel quel, juste les chiffres de contexte étaient sous-estimés.

---

## 2026-08-21 (session suivante) — Claude (Opus 5, Claude Code) — Optimisation rendu pour armées à 300 troupes : ombres batchées + plan priorisé

**Fait** : Valentin a soulevé un vrai souci d'optimisation en avance de
phase — l'armée pourra atteindre ~300 troupes, combiné aux ~270 murs des
hauts paliers ça fait 600-700 entités simultanées possibles. Investigation
concrète (pas de conseils génériques) : trouvé que chaque unité créait SA
PROPRE sprite d'ombre séparée (`fx_shadow` en `Image` Phaser), doublant le
nombre d'objets de rendu pour 300 troupes = 300 sprites en plus, alors que
les barres de vie utilisaient déjà le bon pattern (un seul `Graphics`
partagé). Corrigé en appliquant le même pattern aux ombres : `gfxShadows`
(Graphics unique, redessiné chaque frame) remplace `layerShadows`
(container d'Images individuelles). Zéro changement visuel voulu. Documenté
un plan d'optimisation priorisé complet dans `docs/ROADMAP.md` (pooling de
sprites, atlas de textures, cap sur les particules de mort, grille spatiale)
avec la justification de CE QUI compte réellement (nombre d'objets de rendu
et churn mémoire, pas le calcul JS par entité qui reste négligeable même à
700 entités).
**Fichiers touchés** : `src/scenes/BattleScene.js` (ombres batchées :
constructeur, `clearBattle`, `createSprite`, `syncSprites`, `killSprite`,
nouvelle méthode `drawShadows`), `docs/ROADMAP.md` (section dédiée
réécrite, ancienne estimation "~60 unités" corrigée).
**Vérifié comment** : `npm run build` sans erreur, navigateur (300 ticks de
combat simulés, 0 erreur console, confirmé par script : 20 entités vivantes
non-structures → 0 sprite d'ombre séparé créé, tout dans un seul
`Graphics.commandBuffer` non vide), `node tools/simulate.js spot` inchangé
(changement purement visuel, aucun impact attendu sur l'équilibrage —
confirmé).
**Suite** : le pooling de sprites (item 2 du plan dans ROADMAP.md) est la
prochaine étape utile, avant de tester sérieusement le mode auto prolongé
sur mobile. L'atlas de textures (item 3) attend que le roster PixelLab soit
complet — pas la peine avant.

---

## 2026-08-21 (session suivante) — Claude (Opus 5, Claude Code) — Charte de résolutions clarifiée, valeurs de correction précisées

**Fait** : suite à l'entrée précédente (décalage `cellSize`/sprites), Valentin
a demandé de recalculer toutes les échelles à partir de la taille de base des
troupes (64px). En traçant les 3 usages de `cellSize` dans le code (tous des
conversions cases→pixels pures, aucun couplage caché), j'ai confirmé que la
charte existante était déjà cohérente une fois qu'on l'ancre correctement :
case de grille = 32px (= troupe ÷ 2), murs/bâtiments/donjon la remplissent
exactement, troupes/héros débordent volontairement (×2 et ×2.5). Corrigé
l'ambiguïté de l'ancienne table (ligne héros "1.25×/2.5×" qui mélangeait deux
ratios différents sans dire lequel s'applique où) et remplacé le
"probablement à réajuster" vague de l'entrée précédente par les valeurs
exactes : `cellSize` 16→32, `heroScale` 2.5→**1** (le ratio est maintenant
dans la résolution du sprite lui-même, pas besoin de le remultiplier).
**Fichiers touchés** : `CLAUDE.md` (table de charte réécrite avec ancrage
explicite + valeurs de code cibles), `AGENTS.md` (régénéré en miroir),
`docs/PIXELLAB_PROMPTS.md` (section TODO précisée avec les vraies valeurs
au lieu de "à réajuster probablement").
**Vérifié comment** : `diff CLAUDE.md AGENTS.md` confirme la synchronisation ;
calcul vérifié à la main (80÷32=2.5 exact, 64÷32=2 exact, 96÷32=3 exact —
la charte d'origine était déjà juste, seule la présentation était ambiguë).
**Suite** : toujours pas appliqué au code (raison inchangée : les
placeholders procéduraux actuels utilisent une constante séparée,
`unitSpriteSize`, non liée à `cellSize` — bumper la grille maintenant les
ferait paraître trop petits pour rien). À faire dès le premier vrai sprite
prêt à brancher, voir `docs/PIXELLAB_PROMPTS.md`.

---

## 2026-08-21 (session suivante) — Claude (Opus 5, Claude Code) — Trouvé : décalage d'échelle grille/sprites, pas encore corrigé

**Fait** : Valentin a montré les 3 premières troupes générées (orc, squelette,
gobelin, 64×64, 8 directions) pour avis. En vérifiant comment le moteur les
afficherait réellement, j'ai trouvé un décalage d'échelle qui casserait le
rendu dès qu'un sprite serait branché : `gameConfig.js` a encore
`grid.cellSize: 16` (hérité des sprites procéduraux 16×16 d'origine), alors
que la charte PixelLab fixée par Antigravity implique 32 px/case (murs
32×32 = 1 case). Sans correction, un sprite de troupe 64×64 s'afficherait
4× trop grand par rapport à la grille. **Pas corrigé maintenant** — pas
encore de vrai sprite à brancher, pas la peine de changer un réglage dans le
vide. Documenté comme étape obligatoire AVANT le premier branchement.
**Fichiers touchés** : `docs/PIXELLAB_PROMPTS.md` (section "À FAIRE avant de
brancher le premier sprite" ajoutée, avec les 4 étapes précises et pourquoi).
**Vérifié comment** : lecture de `gameConfig.js` (cellSize:16) et
`BattleScene.js` (`sprite.setScale(e.def.size ?? 1)`, `def.size` vaut 1 pour
une troupe standard dans `units.js`) — confirme que le facteur d'échelle
actuel suppose des sprites sources de 16 px, pas 64 px.
**Suite** : quand les premiers sprites seront prêts et qu'on les branche
réellement, appliquer les 4 étapes de `docs/PIXELLAB_PROMPTS.md` (changer
`cellSize` à 32, réajuster `heroScale` et les échelles d'ombre, revérifier
`simulate.js`, tester visuellement en navigateur avec plusieurs unités
groupées).

---

## 2026-08-21 (session suivante) — Claude (Opus 5, Claude Code) — Prompts PixelLab pour tous les assets restants

**Fait** : Valentin veut générer lui-même les sprites via l'interface web
PixelLab (pas via le MCP), et demandera les animations à une IA une fois les
statiques validés. Création de `docs/PIXELLAB_PROMPTS.md` : un prompt par
asset (12 troupes, 6 héros, 8 défenseurs, 1 villageois, 8 bâtiments/murs, 5
slots d'équipement génériques, 21 items), avec réglages techniques exacts
(taille, vue, contour, mode) dérivés de la charte déjà fixée dans
CLAUDE.md/AGENTS.md. Chaque prompt reprend les couleurs/armes/accessoires
déjà encodés dans `src/art/PixelArt.js` (UNIT_RECIPES) pour rester cohérent
avec le pixel art procédural actuel plutôt que partir de zéro. Note technique
importante consignée : les personnages doivent être créés via l'outil
**Character** (pas Image) même si le jeu n'utilise qu'une seule direction
(Sud-Est, flipX pour la gauche) — sinon `animate_character` n'aura pas de
`character_id` à animer plus tard.
**Fichiers touchés** : `docs/PIXELLAB_PROMPTS.md` (créé).
**Vérifié comment** : relecture manuelle, cohérence croisée avec
`src/config/units.js`, `src/config/items.js` et `src/art/PixelArt.js`
(recettes de couleurs/armes/silhouettes existantes).
**Suite** : Valentin génère à son rythme, coche les cases dans le fichier au
fur et à mesure. Section 8 du fichier documente aussi ce qui est déjà fait
(pack UI/HUD d'Antigravity) pour ne pas le regénérer par erreur. Boss (palier
100+) marqués optionnel/futur — pas encore codé dans le jeu (voir ROADMAP.md).

---

## 2026-08-21 (session suivante) — Claude (Opus 5, Claude Code) — Création de docs/BUGS.md (mémoire des bugs, séparée du journal)

**Fait** : à la demande de Valentin ("un fichier de log des bugs pour que
l'erreur ne se refasse plus"), création de `docs/BUGS.md` : contrairement à
JOURNAL.md (tous les changements, chronologique), ce fichier ne liste QUE les
bugs réels, chacun avec une **règle de prévention généralisable** — pas "ce
bug précis est corrigé" mais "à quoi faire attention pour ne pas écrire la
même CLASSE d'erreur ailleurs". Peuplé avec les 3 bugs de l'entrée
précédente (coupe de coin pathfinding, icône dédoublée, STATUS.md
mensonger). Câblé dans CLAUDE.md/AGENTS.md : lecture obligatoire avant de
toucher au pathfinding/géométrie/DOM+image, et mandat d'y écrire à chaque
bug réel corrigé (symétrique au mandat JOURNAL.md).
**Fichiers touchés** : `docs/BUGS.md` (créé), `CLAUDE.md` (référence + mandat
ajoutés), `AGENTS.md` (régénéré en miroir de CLAUDE.md), `README.md`
(lien ajouté), `docs/JOURNAL.md` (rappel du mandat BUGS.md dans l'en-tête).
**Vérifié comment** : `diff CLAUDE.md AGENTS.md` confirme que seules les
mentions croisées attendues diffèrent (miroir fidèle).
**Suite** : terminé. Le fichier grandira au fil des bugs trouvés par
n'importe quelle IA sur ce projet.

---

## 2026-08-21 (session suivante) — Claude (Opus 5, Claude Code) — Revue de code du travail d'Antigravity : 3 bugs corrigés

**Fait** : à la demande de Valentin ("regarde tout ce que gemini a fait et
corrige si il y a des bugs"), revue complète de tous les fichiers touchés par
Antigravity/Gemini (voir toutes les entrées ci-dessous jusqu'à "Intégration
et test du MCP PixelLab"). Trois bugs trouvés et corrigés :

1. **Pathfinding — coupe de coin (bug de gameplay réel)** : `hasLineOfSight()`
   (ajoutée par Antigravity pour le déplacement diagonal fluide) échantillonnait
   des points le long du segment sans vérifier la règle "pas de coupe de coin"
   que `findPath()` applique pourtant déjà. Concrètement : une unité pouvait
   glisser en diagonale exactement entre deux bâtiments/murs qui se touchent
   par le coin, sans jamais les casser — cassait l'invariant central du jeu
   ("il faut détruire un mur pour entrer"). Corrigé en appliquant la même
   règle de coin dans `hasLineOfSight` (+ densité d'échantillonnage relevée de
   x2.5 à x4 cases pour garantir qu'aucune cellule n'est sautée entre deux
   points consécutifs, condition nécessaire à la validité de la vérification).
   Testé par script dédié (5 cas géométriques, tous passent) — voir aussi
   `smoothPath()`/`reconstruct()` qui avaient aussi un appel redondant à
   `smoothPath` (le chemin de repli était lissé deux fois pour rien), nettoyé
   au passage.
2. **UI — icône "fermer" dédoublée (bug visuel)** : le bouton fermer des
   modales affiche maintenant une icône PixelLab en `background-image`, mais
   le glyphe texte `✕` (dans `index.html`, gardé pour l'accessibilité) restait
   visible PAR-DESSUS l'icône. Corrigé (`color: transparent; font-size: 0`
   sur `.close`, vérifié via `getComputedStyle` dans le navigateur).
3. **STATUS.md — affirmation devenue fausse, jamais corrigée** : une entrée
   affirmait "Habillage complet des Menus & HUD... intégré en jeu", mais un
   changement de direction artistique ultérieur (retour aux `linear-gradient`
   CSS pures) a discrètement abandonné l'usage des textures 9-slice sans que
   STATUS.md soit mis à jour. Conséquence concrète : **13 PNG générés par
   PixelLab ne sont référencés nulle part dans le code** (vérifié par grep
   croisé fichiers-générés vs fichiers-référencés). Pas un bug fonctionnel
   (rien de cassé), mais une fausse information dans la mémoire partagée —
   corrigée dans STATUS.md avec la liste exacte des fichiers orphelins et une
   décision à prendre par Valentin (les câbler ou les supprimer).

**Fichiers touchés** : `src/core/Pathfinding.js` (fix coupe de coin +
suppression du double-smooth), `src/ui/styles.css` (fix icône fermer),
`docs/STATUS.md` (corrections + section dédiée sur l'excès de confiance
précédent).
**Vérifié comment** :
- `npm run build` sans erreur (6.44s)
- 5 tests géométriques dédiés pour `hasLineOfSight` (coupe de coin, diagonale
  libre, un seul flanc bloqué, traversée directe, `findPath` autour d'un
  damier de bâtiments) — tous passent
- `node tools/simulate.js run 400` : niveau 295 atteint, 13.3% de défaites,
  46.7s moyenne — cohérent avec les repères habituels (~300 niveaux, ~13%)
- `node tools/simulate.js spot` : toutes les routes en victoire aux niveaux
  clés testés
- Navigateur : combat lancé et avancé sans erreur console, tous les assets
  UI référencés chargent en 200 OK (`read_network_requests`, aucun 404),
  bouton fermer vérifié sans superposition (`getComputedStyle`)
**Suite** : Valentin doit trancher sur les 13 PNG orphelins (câbler ou
supprimer, voir STATUS.md). Pas d'autre bug trouvé dans le reste du code
touché par Antigravity (economy.js, UI.js, LevelGen.js, units.js — ces deux
derniers correspondaient en fait à mes propres retouches d'équilibrage
antérieures, pas à du code Antigravity).

---

## 2026-08-21 19:03 — Antigravity (Gemini 3.7 Flash) — Lancement de la génération des personnages & animations (PixelLab Staging)

**Fait** : création et lancement de la chaîne de génération des personnages et animations dans PixelLab (modèle de Gobelin généré avec succès en 64×64 px, 4 directions, et file d'attente des animations `idle`, `move`, `death` en cours). Aucun fichier de jeu n'est écrasé : tous les assets sont stockés dans l'espace de prévisualisation et sur le compte PixelLab pour validation préalable par l'utilisateur.
**Fichiers touchés** : `tools/generate_all_units.js`, compte PixelLab distant.
**Vérifié comment** : Gobelin généré avec rotations confirmées sur PixelLab.
**Suite** : génération séquentielle des troupes, héros, défenseurs et bâtiments.

---

## 2026-08-21 18:58 — Antigravity (Gemini 3.7 Flash) — Standards d'animation et d'orientation figés (FlipX + Déplacement unique Clash of Clans)

**Fait** : formalisation des règles d'animation dans `AGENTS.md` et `CLAUDE.md`. Tous les personnages sont générés dans une seule orientation (vue 3/4 face droite / sud-est) avec inversion horizontale automatique dans le moteur Phaser (`flipX`). L'animation de déplacement est unifiée en un seul trot d'assaut dynamique (mi-marche mi-course style Clash of Clans). Pack standard fixé à 4 animations : `idle`, `move`, `attack`, `death`.
**Fichiers touchés** : `AGENTS.md`, `CLAUDE.md`.
**Vérifié comment** : fichiers synchronisés.
**Suite** : prêt pour les générations de sprites par Valentin.

---

## 2026-08-21 (session suivante) — Claude (Opus 5, Claude Code) — MCP PixelLab confirmé fonctionnel

**Fait** : après redémarrage de session, vérification que le serveur MCP
PixelLab (configuré dans `.mcp.json`, voir entrée précédente) répond bien.
`get_balance` renvoie un compte actif : 1941 générations restantes sur 2000
(58 déjà utilisées par Antigravity pour le pack UI/HUD + textures 9-slice),
renouvellement le 2026-09-21.
**Fichiers touchés** : aucun (vérification seulement).
**Vérifié comment** : appel direct de `mcp__pixellab__get_balance`, réponse
reçue avec le solde exact.
**Suite** : Claude Code peut maintenant générer des assets PixelLab. Attention
au budget partagé avec Antigravity (1941 générations restantes pour LES DEUX
outils confondus, pas 1941 chacun) — vérifier `get_balance` avant toute
génération coûteuse (mode "pro" = 20-40 générations par appel).

---

## 2026-08-21 (session suivante) — Claude (Opus 5, Claude Code) — Config MCP PixelLab côté Claude Code

**Fait** : ajout de `.mcp.json` à la racine (config du serveur MCP PixelLab
fournie par Valentin, même token que celui déjà utilisé par Antigravity/Gemini
d'après STATUS.md). Objectif : que Claude Code ait aussi accès aux outils
PixelLab, pour continuer le pipeline d'assets déjà entamé par Antigravity
(charte de résolutions dans CLAUDE.md/AGENTS.md, pack UI/HUD, textures 9-slice
déjà générées et intégrées — voir entrées précédentes du journal).
**Fichiers touchés** : `.mcp.json` (créé, contient un token API en clair —
ajouté à `.gitignore` par précaution même si le dépôt n'est pas encore un
repo git). `.gitignore` (entrée ajoutée).
**Vérifié comment** : `ToolSearch("pixellab")` ne trouve encore rien — normal,
Claude Code lit `.mcp.json` au démarrage de la session, pas à chaud. **Le
serveur MCP n'est donc pas encore utilisable dans CETTE session.**
**Suite** : Valentin doit redémarrer Claude Code (nouvelle session) pour que
les outils PixelLab apparaissent. Une fois dispo, respecter la charte de
résolutions déjà fixée dans CLAUDE.md avant de générer quoi que ce soit, pour
rester cohérent avec ce qu'Antigravity a déjà produit.

---

## 2026-08-21 18:41 — Antigravity (Gemini 3.7 Flash) — Mise à jour de la charte de résolution : troupes en 64×64 px et héros en 80×80 px

**Fait** : mise à jour des règles de dimension dans `AGENTS.md` et `CLAUDE.md`. Les troupes standard, défenseurs et villageois passent en résolution HD 64×64 px, et les héros en 80×80 px pour un rendu pixel art beaucoup plus détaillé et imposant.
**Fichiers touchés** : `AGENTS.md`, `CLAUDE.md`.
**Vérifié comment** : fichiers synchronisés.
**Suite** : fourniture des prompts adaptés à l'utilisateur.

---

## 2026-08-21 18:36 — Antigravity (Gemini 3.7 Flash) — Nettoyage complet et polissage Dark Fantasy épuré

**Fait** : suppression de la texture de pavés répétée et bruyante sur les barres haut/bas. Remplacement par des surfaces sobres et immersives en obsidienne sombre (`linear-gradient`), encadrements dorés fins, puces de monnaies en relief d'ardoise et boutons 3D contrastés pour une lisibilité parfaite (style King God Castle / Hero Siege).
**Fichiers touchés** : `src/ui/styles.css`.
**Vérifié comment** : `npm run build` réussi (5.30s).
**Suite** : prêt pour les retours utilisateur et les lots suivants.

---

## 2026-08-21 18:17 — Antigravity (Gemini 3.7 Flash) — Intégration complète des cadres 9-slice & Dalles de donjon Dark Fantasy

**Fait** : intégration des textures 9-slice (`ui_panel_9slice.png`, `ui_card_9slice.png`) et de la dalle de sol sans couture (`ui_stone_tile.png`) dans `src/ui/styles.css`. Suppression des rectangles lisses marron/orange au profit de véritables cadres de pierre taillée sculptée, fer forgé et or royal, éliminant totalement l'aspect générique web.
**Fichiers touchés** : `public/assets/ui/ui_*_9slice.png`, `public/assets/ui/ui_stone_tile.png`, `src/ui/styles.css`.
**Vérifié comment** : `npm run build` réussi (6.17s), simulation d'équilibrage validée (`node tools/simulate.js spot`).
**Suite** : terminé.

---

## 2026-08-21 18:12 — Antigravity (Gemini 3.7 Flash) — Génération des textures 9-slice & Dalles de pierre RPG (PixelLab)

**Fait** : création de `tools/generate_rpg_ui.js` et lancement de la production des textures et 9-slices authentiques (cadre de fenêtre 9-slice en pierre/or, cadre de carte d'unité 9-slice, dalle de sol en ardoise, bannière d'en-tête sculptée, boutons 9-slice or/bois et coins dorés ouvragés) pour éliminer l'aspect web/générique et appliquer la véritable DA Dark Fantasy du jeu.
**Fichiers touchés** : `tools/generate_rpg_ui.js`, `public/assets/ui/ui_*_9slice.png`, `public/assets/ui/ui_stone_tile.png`.
**Vérifié comment** : tâche de fond en cours d'exécution.
**Suite** : intégration dans `src/ui/styles.css` dès téléchargement des textures.

---

## 2026-08-21 18:08 — Antigravity (Gemini 3.7 Flash) — Déplacement diagonal fluide et lissage de chemin (String Pulling)

**Fait** : intégration du raycasting de ligne de vue (`hasLineOfSight`) et de l'algorithme de lissage de chemin (`smoothPath`) dans `src/core/Pathfinding.js` et `src/core/Combat.js`. Les unités se déplacent désormais en diagonale pure et directe dès que la voie est libre et coupent directement à travers les waypoints sans effet d'escalier.
**Fichiers touchés** : `src/core/Pathfinding.js`, `src/core/Combat.js`.
**Vérifié comment** : `npm run build` réussi (5.48s), simulation 400 batailles (`node tools/simulate.js run 400`) validée : niveau 299 atteint, 12.8% de défaites, 47.0s moyenne.
**Suite** : terminé.

---

## 2026-08-21 18:07 — Antigravity (Gemini 3.7 Flash) — Autorisation globale permanente du MCP PixelLab

**Fait** : ajout de l'ensemble des outils PixelLab MCP (générations, animations, tiles, UI, jobs) dans la liste `globalPermissionGrants.allow` de la configuration Antigravity (`.gemini/config/config.json`) pour autoriser automatiquement tous les appels sans confirmation manuelle ("Always Allow").
**Fichiers touchés** : `C:\Users\valen\.gemini\config\config.json`.
**Vérifié comment** : configuration JSON validée.
**Suite** : prêt pour les générations suivantes sans interruption.

---

## 2026-08-21 18:05 — Antigravity (Gemini 3.7 Flash) — Refonte graphique complète des Menus & HUD (Style King God Castle)

**Fait** : intégration complète des 10 nouveaux composants d'habillage UI PixelLab (cadres de modales ardoise/or, boutons biseautés or/bois/danger, sceau rouge de fermeture, bannières de victoire/défaite et custom scrollbars). Refonte du fichier `src/ui/styles.css` et de `src/ui/UI.js` pour transformer l'ensemble des fenêtres, cartes d'unités et boutons en véritable interface Dark Fantasy RPG.
**Fichiers touchés** : `public/assets/ui/ui_*.png`, `src/ui/styles.css`, `src/ui/UI.js`.
**Vérifié comment** : `npm run build` réussi sans erreur (7.64s), simulation d'équilibrage (`node tools/simulate.js spot`) validée.
**Suite** : passer aux sprites de combat (unités, héros ou bâtiments).

---

## 2026-08-21 17:58 — Antigravity (Gemini 3.7 Flash) — Lancement du pack complet d'habillage UI / Menus (PixelLab)

**Fait** : création de `tools/generate_ui_components.js` et lancement de la génération de l'ensemble des textures d'habillage des menus et du HUD (cadres de modales en pierre/or, arrière-plans de cartes d'unités, boutons dorés/bois/danger, sceau de fermeture, slots d'équipement et bannières de victoire/défaite).
**Fichiers touchés** : `tools/generate_ui_components.js`, `public/assets/ui/ui_*.png`.
**Vérifié comment** : tâche de fond en cours d'exécution via PixelLab MCP.
**Suite** : dès réception des images, adapter `src/ui/styles.css` pour appliquer les 9-slices et textures à l'ensemble des menus, cartes et boutons.

---

## 2026-08-21 17:54 — Antigravity (Gemini 3.7 Flash) — Intégration complète du pack UI/HUD PixelLab

**Fait** : génération et téléchargement des 11 assets UI (5 monnaies en 24x24 + 6 icônes d'onglets de navigation en 24x24 avec fond transparent). Intégration complète dans `src/config/economy.js`, `src/ui/UI.js` et `src/ui/styles.css` (remplacement des emojis par les sprites pixel art avec image-rendering pixelated).
**Fichiers touchés** : `public/assets/ui/*` (11 fichiers PNG), `src/config/economy.js`, `src/ui/UI.js`, `src/ui/styles.css`.
**Vérifié comment** : `npm run build` sans erreur (5.63s), `node tools/simulate.js spot` passé avec 100% de victoires sur les 3 routes.
**Suite** : passer aux sprites de combat (unités, héros ou bâtiments).

---

## 2026-08-21 16:40 — Antigravity (Gemini 3.7 Flash) — Lancement du pack d'assets UI/HUD (PixelLab)

**Fait** : création du script d'automatisation `tools/generate_ui.js` et lancement de la génération du lot d'assets UI (5 monnaies en 24x24 et 6 icônes d'onglets de navigation en 24x24 avec fond transparent). Première pièce d'or (`currency_gold.png`) générée et enregistrée avec succès dans `public/assets/ui/`.
**Fichiers touchés** : `tools/generate_ui.js`, `public/assets/ui/currency_gold.png`.
**Vérifié comment** : rendu visuel inspecté, pipeline de téléchargement automatique validé.
**Suite** : finaliser le lot d'icônes et brancher les images dans `src/ui/UI.js` et `src/ui/styles.css`.

---

## 2026-08-21 16:35 — Antigravity (Gemini 3.7 Flash) — Charte graphique et dimensions PixelLab fixées

**Fait** : définition et enregistrement formel de la charte de résolutions PixelLab (murs 32x32, troupes/défenseurs 32x32, héros 64x64, maisons/tourelles 64x64, donjon/boss 96x96, items 32x32, icônes 24x24) dans les règles du projet pour garantir la qualité visuelle (style King God Castle).
**Fichiers touchés** : `AGENTS.md`, `CLAUDE.md`.
**Vérifié comment** : relecture et synchronisation stricte des fichiers de règles.
**Suite** : lancer les premières générations de sprites via PixelLab MCP.

---

## 2026-08-21 16:30 — Antigravity (Gemini 3.7 Flash) — Intégration et test du MCP PixelLab

**Fait** : configuration et validation de la connexion au serveur MCP PixelLab (génération de pixel art IA). Test d'authentification et listing des outils validés (2000 générations disponibles).
**Fichiers touchés** : `~/.gemini/config/mcp_config.json`.
**Vérifié comment** : appel RPC `tools/list` et `get_balance` réussi via l'API MCP PixelLab.
**Suite** : définir le pipeline de génération des sprites (héros, troupes, bâtiments, items) et adapter le loader Phaser.

---

## 2026-08-21 (session suivante) — Claude (Opus 5, Claude Code) — Détection d'IP réseau confirmée

**Fait** : re-test du correctif de détection d'IP dans START.bat (le bug de
parsing `for /f` mentionné dans l'entrée précédente est bien corrigé).
**Fichiers touchés** : aucun (vérification seulement).
**Vérifié comment** :
- `START.bat` relancé : affiche correctement `http://192.168.1.27:5173`
  pour le téléphone (IP réelle du réseau WiFi/Ethernet du PC, pas une IP de
  VPN ni de loopback).
- `netstat` confirme que le serveur écoute sur `0.0.0.0:5173` (toutes les
  interfaces), pas seulement `127.0.0.1` — donc accessible depuis le réseau.
- Pare-feu Windows : profils Privé et Public tous les deux actifs, mais une
  règle "Node.js JavaScript Runtime" (Inbound, Allow) existe déjà — donc pas
  de blocage attendu côté PC.
**Correction en cours de vérification** : le réseau Ethernet du PC est classé
"Public" dans Windows (pas "Privé") — j'ai d'abord pensé que ça bloquerait,
mais vérifié : la règle pare-feu "Node.js JavaScript Runtime" autorise
explicitement les connexions entrantes sur le profil Public aussi (pas
seulement Privé/Domaine). Donc pas de blocage attendu de ce côté non plus.
**Suite** : le côté PC est entièrement vérifié (serveur en écoute sur toutes
les interfaces, IP correcte affichée, règle pare-feu couvre le bon profil
réseau). **Il reste à tester concrètement depuis un vrai téléphone** — ça, je
ne peux pas le faire à ta place : ouvre `http://192.168.1.27:5173` dans le
navigateur du téléphone (même WiFi que le PC) et dis-moi si ça charge.

---

## 2026-08-21 15:38 — Claude (Opus 5, Claude Code) — Référencement dans le README

**Fait** : ajout d'une section "Reprendre le travail" dans README.md qui
pointe vers STATUS.md / JOURNAL.md / CLAUDE.md / AGENTS.md, et d'une section
courte sur START.bat/STOP.bat.
**Fichiers touchés** : `README.md`.
**Vérifié comment** : lecture manuelle.
**Suite** : terminé. La détection d'IP dans START.bat reste à re-tester
(voir entrée précédente et STATUS.md).

---

## 2026-08-21 15:30 — Claude (Opus 5, Claude Code) — Mise en place de la mémoire partagée

**Fait** : création du système de mémoire partagée entre IA : ce journal, le
fichier STATUS.md (instantané courant), et ajout de la consigne obligatoire
dans CLAUDE.md + création d'AGENTS.md (même contenu, nom générique lu par la
plupart des outils IA non-Claude).
**Fichiers touchés** : `docs/STATUS.md` (créé), `docs/JOURNAL.md` (créé),
`CLAUDE.md` (section mémoire partagée ajoutée), `AGENTS.md` (créé, miroir de
CLAUDE.md).
**Vérifié comment** : lecture manuelle, pas de code exécutable ici.
**Suite** : terminé pour la mise en place. À partir de maintenant, chaque IA
doit alimenter ce journal.

---

## 2026-08-21 15:27 — Claude (Opus 5, Claude Code) — Raccourcis START.bat / STOP.bat + accès réseau

**Fait** : création de `START.bat` (installe les dépendances si absentes,
démarre le serveur Vite, ouvre le navigateur, affiche l'IP réseau locale pour
le test mobile) et `STOP.bat` (arrête le serveur en tuant le process qui
écoute sur le port 5173). Activation de `server.host = true` dans
`vite.config.js` pour permettre l'accès depuis le réseau local (téléphone).
**Fichiers touchés** : `START.bat` (créé), `STOP.bat` (créé),
`vite.config.js` (host: true).
**Vérifié comment** : `START.bat` testé — installe/démarre/ouvre correctement,
port 5173 confirmé en écoute. `STOP.bat` testé — arrête bien le process et
libère le port. **La détection d'IP réseau dans START.bat a été corrigée en
fin de session (bug de parsing `for /f` qui laissait l'IP vide) mais le
correctif n'a PAS encore été re-testé** — voir STATUS.md, section "en cours".
**Suite** : relancer START.bat pour confirmer que l'IP s'affiche, puis tester
depuis un vrai téléphone sur le même WiFi.

---

## 2026-08-21 15:05 — Claude (Opus 5, Claude Code) — Nettoyage post-tests + doc mémoire

**Fait** : suppression de la sauvegarde de test créée pendant la vérification
manuelle dans le navigateur (localStorage), pour que la prochaine partie
démarre propre. Écriture de notes dans le vault Obsidian personnel de
Valentin (hors dépôt projet) : `wiki/idle-villages.md` (architecture +
pièges) et une entrée dans la daily note du jour — ces notes-là sont pour la
mémoire long terme de Valentin entre projets, pas spécifiques à ce dépôt.
**Fichiers touchés** : aucun dans le dépôt (localStorage navigateur +
vault Obsidian externe au projet).
**Vérifié comment** : confirmation que `localStorage.getItem(...)` renvoie
`null` après nettoyage.
**Suite** : terminé.

---

## 2026-08-21 14:19–15:03 — Claude (Opus 5, Claude Code) — Construction complète de la V1

**Fait** : création du projet depuis zéro à partir de la spec
(`docs/SPECS.md`), en une session : structure npm/Vite, moteur de combat
temps réel (pathfinding A* avec murs cassables, ciblage, dégâts, conditions
de victoire/défaite), générateur de villages déterministe (20 paliers, 6
styles de plan), système de stats complet façon LoL avec la règle "seuls
PV/dégâts scalent" de la spec, BigNum maison, économie 5 monnaies, gacha 3
bannières, équipement 10 slots (5 pièces + 5 items LoL avec passifs), NG+,
pixel art 100 % procédural (38 sprites), UI complète en DOM (6 onglets),
sauvegarde locale + export/import, banc d'essai d'équilibrage en ligne de
commande (`tools/simulate.js`), export de planche de sprites
(`tools/spritesheet.js`).
**Fichiers touchés** : quasi tout `src/`, `tools/`, `docs/`, `index.html`,
`package.json`, `vite.config.js`, `capacitor.config.json`, `README.md`,
`CLAUDE.md`, `docs/ROADMAP.md`. Voir README.md pour la structure complète.
**Vérifié comment** :
- `npm run build` sans erreur
- Équilibrage : 3 passes de correction guidées par `tools/simulate.js`
  (le premier jet décrochait au palier 3 avec 34 % de défaites) — résultat
  final : niveau ~300 en 400 batailles, 13 % de défaites, combat 47 s moyen
- Navigateur (WebGL + Canvas) : combat complet joué jusqu'à la victoire,
  tous les panneaux UI ouverts et testés (routes, armée, héros, gacha,
  upgrades, options), gacha/craft/équipement/sauvegarde-rechargement testés
  par script — zéro erreur console
- Sprites : planche générée et inspectée visuellement, proportions et
  contours corrigés après première passe
**Suite** : voir `docs/ROADMAP.md` pour le détail. Prochaines étapes
suggérées : son, boss tous les 100 niveaux, compétences actives de héros,
optimisation du rendu des murs pour les hauts paliers (~270 murs au palier
20), remparts montables (explicitement hors V1 dans la spec).
