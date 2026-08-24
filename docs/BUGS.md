# BUGS — bugs trouvés, corrigés, et comment ne pas les refaire

> **Différence avec JOURNAL.md** : JOURNAL.md liste TOUS les changements
> (features, docs, config...). Ce fichier ne liste QUE les bugs réels — et
> pour chacun, une **règle de prévention généralisable**, pas juste "ce bug
> précis est corrigé". L'objectif : qu'une IA qui s'apprête à écrire un code
> similaire (pathfinding, géométrie, DOM+asset, doc partagée...) le consulte
> AVANT d'introduire la même classe d'erreur, pas seulement après.
>
> **Obligatoire pour toute IA** : avant de toucher à un fichier mentionné
> ci-dessous, ou d'écrire un code de nature similaire à un bug listé, lis
> l'entrée correspondante. Après avoir trouvé ET corrigé un bug (le tien ou
> celui d'une autre IA), ajoute une entrée ici — même règle que JOURNAL.md :
> jamais à la fin de la session, dès que c'est corrigé. Format ci-dessous.

## Format d'une entrée

```
### [BUG-N] Titre court

- **Où** : fichier(s)/fonction(s)
- **Trouvé par** : IA + date
- **Symptôme** : ce qui se passait concrètement (observable en jeu ou en test)
- **Cause racine** : pourquoi ça arrivait (pas juste "le code était faux" — LE mécanisme)
- **Correctif** : ce qui a été changé
- **Règle de prévention** : la leçon généralisable — à quoi faire attention
  la prochaine fois qu'on écrit un code de cette nature, même dans un autre fichier
```

---

### [BUG-12] Héros à 0 PV/0 DPS après migration d'une sauvegarde ancienne — et un piège dans BigNum qui l'a rendu silencieux

- **Où** : `src/core/GameState.js` (`loadJSON`), `src/core/BigNum.js` (`normalize`)
- **Trouvé par** : Valentin (capture d'écran : "PV 0 / DPS 0" sur la fiche
  héros), confirmé et corrigé par Claude (Sonnet 5, Claude Code), 2026-08-23
  — **première vérification visuelle réelle de toute la session**, via
  l'extension Claude in Chrome connectée au vrai navigateur de Valentin
  (le pane de test sandboxé, lui, ne compose jamais les frames — limite
  documentée plus haut dans ce fichier).
- **Symptôme** : le panneau Héros affichait PV 0, DPS 0 pour un héros
  pourtant bien défini (armure/RM/critique corrects), et la puissance totale
  de l'armée dans le panneau latéral ignorait complètement sa contribution.
- **Cause racine, en deux temps** :
  1. La sauvegarde de Valentin datait d'avant le système de Constellation
     (voir l'entrée "Héros : rareté remplacée..." plus haut) : ses héros
     avaient un champ `stars` (ancien format) au lieu de `constellation`
     (nouveau). `loadJSON` copiait `data.heroes` tel quel, sans migrer ce
     champ. `owned.constellation` valait donc `undefined`.
  2. `unitPowerFactor()` calcule `1 + owned.constellation * CONSTELLATION_BONUS`
     → `1 + undefined * 0.20` → `NaN`. Ce `NaN` se propage dans un
     `BigNum.mulNum(NaN)`, et `BigNum.normalize()` traitait `NaN` exactement
     comme `0` (`!isFinite(NaN)` est vrai, au même titre qu'`Infinity`) : le
     résultat retombait silencieusement à 0, **sans la moindre erreur
     console**. Un bug de migration devenait donc invisible pour qui ne
     regarde que les logs.
- **Correctif** :
  1. `loadJSON` force `owned.constellation` à exister sur CHAQUE héros
     restauré (repli sur l'ancien `owned.stars`, sinon `0`) — voir le
     commentaire dans `GameState.js`.
  2. `BigNum.normalize()` distingue maintenant `NaN` d'`Infinity` : le
     résultat final reste 0 dans les deux cas (aucun changement de
     comportement en jeu), mais un `NaN` déclenche un `console.error` explicite
     avec la pile d'appel. Le but n'est pas de changer le résultat, juste
     de rendre visible ce qui était silencieux.
- **Règle de prévention** : **une fonction de normalisation/clamp qui traite
  plusieurs cas invalides (0, NaN, Infinity) de la même façon cache des bugs
  de nature complètement différente derrière un seul comportement silencieux.**
  `Infinity` est souvent un dépassement bénin à écrêter ; `NaN` est presque
  toujours le symptôme d'un calcul qui a reçu une valeur manquante quelque
  part en amont — les deux ne devraient jamais partager le même traitement
  silencieux. Corollaire pour les migrations de sauvegarde : **quand un champ
  change de nom ou de sens (`stars` → `constellation`), une simple
  réassignation (`this.x = data.x ?? this.x`) ne suffit PAS** — il faut un
  passage de migration explicite qui répare chaque enregistrement, pas
  seulement le conteneur.

---

### [BUG-11] Fin de combat rejouée en boucle : notifications répétées + ressources créditées à l'infini

- **Où** : `src/scenes/BattleScene.js` (`update`, `finishBattle`)
- **Trouvé par** : Valentin, 2026-08-22 — signalé comme « des notifs de
  défaite qui s'affichent pour rien ». L'affichage n'était que la partie
  visible : le vrai problème était bien plus grave.
- **Symptôme** : après la fin d'un combat, tant que le joueur ne relançait
  pas, l'écran de fin se redéclenchait **toutes les 600 ms**. Conséquences
  mesurées : les défaites/victoires étaient comptées plusieurs fois, et
  surtout **l'or, les gemmes et les Âmes de Héros étaient recrédités à
  chaque répétition** — laisser l'écran de fin ouvert donnait des ressources
  gratuites en boucle. Le niveau, lui, ne dérivait pas (le calcul
  `level ± 1` part du niveau du combat, il est donc idempotent), ce qui
  rendait le bug d'autant moins visible.
- **Cause racine** : `update()` détecte la fin avec
  `if (state !== RUNNING && !this.ended)` puis programme
  `delayedCall(600, finishBattle)`. Or `finishBattle()` se terminait par
  `this.ended = false`. Le combat restant dans un état terminal (le joueur
  n'a pas relancé), la condition redevenait vraie au tick suivant → nouvelle
  fin programmée → boucle sans fin. Le flag était remis à zéro dans la
  fonction censée clore le cycle, alors que seul le DÉMARRAGE d'un nouveau
  combat doit le faire (`startBattle()` le remet déjà à false).
- **Correctif** : (1) suppression du `this.ended = false` dans
  `finishBattle()` — le flag reste vrai jusqu'au prochain `startBattle()` ;
  (2) le timer différé est mémorisé (`this.endTimer`) et **annulé dans
  `clearBattle()`**, sinon une fin programmée survivait au changement de
  bataille et attribuait le résultat de la précédente à la suivante (relance
  manuelle en moins de 600 ms) ; (3) garde-fou `if (!this.combat) return` en
  tête de `finishBattle()`.
- **Règle de prévention** : **un drapeau anti-répétition (« déjà fait ») ne
  doit JAMAIS être remis à zéro par l'action qu'il protège** — seulement par
  l'évènement qui ouvre légitimement un nouveau cycle. Ici, remettre `ended`
  à false à la fin de `finishBattle` revenait à dire « la fin est terminée,
  on peut donc re-finir », alors que la condition de déclenchement était
  toujours vraie. Se méfier particulièrement quand la condition de
  déclenchement est un ÉTAT PERSISTANT (`state === DEFEAT`) et non un
  évènement ponctuel : l'état reste vrai indéfiniment, donc le drapeau est
  la seule chose qui empêche la répétition. Corollaire : **toute action
  différée (`delayedCall`, `setTimeout`) qui manipule un état de jeu doit
  être annulable et effectivement annulée** quand cet état est détruit —
  sinon elle s'applique au contexte suivant.

---

### [BUG-10] Nouvelle monnaie ajoutée mais jamais sauvegardée

- **Où** : `src/core/GameState.js` (`toJSON` / `loadJSON`), monnaie `xp`
- **Trouvé par** : Claude (Sonnet 5, Claude Code), 2026-08-22 — trouvé en
  relisant le format de sauvegarde pour construire le backend, PAS par un
  test ni par un joueur.
- **Symptôme** : les Cristaux d'XP (monnaie ajoutée le même jour, obtenue au
  gacha héros dans 35% des tirages) étaient **perdus à chaque rechargement de
  la page**. Aucune erreur, aucun avertissement : la monnaie s'accumulait
  normalement en jeu puis revenait simplement à zéro.
- **Cause racine** : ajouter une monnaie demande de toucher DEUX endroits
  très éloignés l'un de l'autre — la définition (`CURRENCIES` +
  `resources` dans `reset()`) et la **sérialisation** (`toJSON`/`loadJSON`,
  ~900 lignes plus bas). Le premier suffit à faire fonctionner la monnaie en
  jeu, donc tous les tests passent : le manque ne devient visible qu'après un
  rechargement, ce qu'aucun test automatisé ne faisait. `toJSON` liste ses
  champs UN PAR UN au lieu de partir de la liste des monnaies existantes,
  donc un oubli y est silencieux par construction.
- **Correctif** : `xp` ajoutée dans `toJSON` et dans `loadJSON` (avec repli
  sur 0 pour les sauvegardes antérieures, sinon `BigNum.fromJSON(undefined)`
  produirait un NaN). Vérifié par un cycle complet sauvegarde → rechargement,
  et depuis une vieille sauvegarde sans le champ.
- **Règle de prévention** : **quand une donnée persistante est ajoutée
  (monnaie, compteur, déblocage), vérifier IMMÉDIATEMENT le cycle complet
  sauvegarde → rechargement, pas seulement que la donnée fonctionne en
  mémoire.** Le test qui compte est « je gagne la ressource, je recharge,
  est-elle toujours là ? ». Se méfier des sérialiseurs qui énumèrent leurs
  champs à la main (`gold: ..., gear: ..., villagers: ...`) : ils ne peuvent
  pas signaler un oubli. Une piste durable serait de faire boucler `toJSON`
  sur `Object.keys(CURRENCIES)` pour que toute nouvelle monnaie soit
  sauvegardée automatiquement.

---

### [BUG-9] Boss trop forts : la FRÉQUENCE d'un ajout compte autant que sa PUISSANCE

- **Où** : `src/config/units.js` (`BOSSES`)
- **Trouvé par** : Claude (Sonnet 5, Claude Code), 2026-08-22 — trouvé par
  `node tools/simulate.js spot` sur toute la plage de niveaux, pas signalé
  par un joueur (le système venait d'être écrit).
- **Symptôme** : avec un joueur calibré "à parité" (censé gagner de façon
  fiable), les niveaux de boss (multiples de 10/25/100) perdaient
  systématiquement, sur les 3 routes. Le run complet (`simulate.js run 400`)
  confirmait : 19% de défaites au lieu des ~13% habituels, niveau atteint
  249 au lieu de ~300.
- **Cause racine** : les multiplicateurs de puissance (mini x8-10, boss
  x20-25, mega x50-70 par rapport à un défenseur standard) semblaient
  raisonnables PRIS ISOLÉMENT — mais un boss n'est pas un remplacement d'un
  défenseur normal, c'est un AJOUT à une garnison déjà calibrée pour le
  niveau. Et surtout : avec un mini-boss tous les 10 niveaux, un boss tous
  les 25 et un méga tous les 100, environ **12% de TOUS les niveaux** du jeu
  reçoivent un boss (8+3+1 sur 100). Un multiplicateur pensé pour "un
  évènement rare et mémorable" devient, à cette fréquence, un tirage
  aléatoire de fin de partie sur plus d'un niveau sur dix.
- **Correctif** : multiplicateurs redescendus à mini x3-4, boss x8-10, méga
  x18-22 (grossièrement divisés par 2.5-3). `node tools/simulate.js run 400`
  revient à 13.0% de défaites, niveau 297 — repères retrouvés. `spot` sur
  toute la plage 10-1000 : la plupart des niveaux de boss redeviennent
  gagnables à parité, les défaites restantes sont concentrées sur les paliers
  de méga-boss (voulu : "net cran de difficulté", pas un mur).
- **Règle de prévention** : **avant de fixer la puissance d'un contenu qui va
  se répéter, calculer sa FRÉQUENCE RÉELLE sur l'ensemble du jeu, pas juste
  se demander "est-ce que CE multiplicateur a l'air raisonnable pour CET
  évènement".** Un multiplicateur x50 peut être parfait pour un évènement
  qui arrive 1 fois sur 1000 niveaux et catastrophique pour un évènement qui
  en touche 1 sur 10 — le même chiffre, deux résultats opposés selon
  combien de fois il s'applique. Se méfier particulièrement quand un
  contenu s'AJOUTE à un système déjà équilibré (ici : la garnison normale
  de LevelGen) plutôt que de le remplacer : l'équilibrage existant ne
  "sait" pas qu'un extra va arriver, donc chaque ajout doit être testé en
  contexte (`simulate.js run`/`spot`), jamais en isolation.

---

### [BUG-8] Passif actif "dès le départ" jamais appliqué (pas de calcul initial)

- **Où** : `src/core/Combat.js` (`_deploy`), passif `charge` du Gobelin
- **Trouvé par** : Claude (Sonnet 5, Claude Code), 2026-08-22 — trouvé en
  vérifiant systématiquement que chaque passif se déclenche (méthode héritée
  de [BUG-7]), pas signalé par un joueur.
- **Symptôme** : le passif `charge` du Gobelin (+35% de vitesse tant qu'il
  n'a pas frappé) n'avait aucun effet : la vitesse mesurée en début de
  combat était exactement celle de repos.
- **Cause racine** : les stats effectives d'une unité sont reconstruites par
  `_rebuildStats()`, mais celui-ci n'était appelé QUE sur événement (recalcul
  d'aura, mort d'une cible, fin d'un buff). Une unité fraîchement déployée
  gardait donc ses stats de repos jusqu'au premier de ces événements. Pour
  un passif qui agit dès l'apparition ET s'arrête au premier coup, la
  fenêtre d'effet se refermait avant même qu'un recalcul ait lieu : le bonus
  n'était jamais appliqué une seule fois.
- **Correctif** : `_rebuildStats(e)` appelé une fois au déploiement pour
  chaque entité qui porte des passifs (coût négligeable : une fois par
  bataille).
- **Règle de prévention** : **un système de "stats recalculées à la demande"
  doit toujours faire un calcul INITIAL au moment de la création de
  l'entité, jamais seulement sur événement.** Sinon tout effet actif dès le
  départ (ou dont la fenêtre d'activité est plus courte que l'intervalle
  entre deux recalculs) est silencieusement perdu. Se poser la question à
  chaque fois qu'on écrit un cache ou un recalcul périodique : « que vaut
  cette valeur AVANT le premier recalcul ? » — si la réponse est « la valeur
  brute, sans les effets », il manque une initialisation.

---

### [BUG-7] Compétences de zone jamais déclenchées par les héros à distance

- **Où** : `src/core/Combat.js` (`_castAbility`, branche `case 'nuke'`)
- **Trouvé par** : Claude (Sonnet 5, Claude Code), 2026-08-22 — trouvé en
  vérifiant le travail que je venais d'écrire, PAS signalé par un joueur.
- **Symptôme** : Morgath (portée 6) et Vex'ira (portée 7) ne lançaient
  JAMAIS leur compétence de zone (0 cast sur un combat complet joué jusqu'à
  la victoire), alors que les 4 héros de mêlée lançaient bien les leurs.
  Deux des six héros avaient donc la moitié de leur kit morte.
- **Cause racine** : l'explosion était centrée sur le LANCEUR, et ne partait
  que si au moins un ennemi se trouvait dans son rayon (`radius` 3 à 4
  cases) — un garde-fou volontaire pour ne pas gaspiller le cooldown dans le
  vide. Mais un héros à distance se tient par construction à 6-7 cases de sa
  cible : la condition ne pouvait structurellement jamais être vraie pour
  lui. Le garde-fou et la portée de l'unité se contredisaient sans que rien
  ne le signale — pas d'erreur, pas de warning, juste une compétence
  silencieusement inerte.
- **Correctif** : l'explosion est centrée sur la CIBLE du héros
  (`hero.target`) au lieu du héros lui-même, avec repli sur le héros s'il
  n'a pas de cible. Comportement inchangé pour un héros de mêlée (sa cible
  est collée à lui). Vérifié : les 6 héros castent maintenant leurs 2
  compétences dans un vrai combat.
- **Règle de prévention** : **quand une capacité a une portée propre
  (rayon, zone, distance de déclenchement), vérifier qu'elle est cohérente
  avec la PORTÉE D'ATTAQUE de chaque unité qui la possède — une valeur
  correcte pour une unité de mêlée peut être structurellement impossible à
  satisfaire pour une unité à distance.** Plus généralement : une condition
  de déclenchement qui échoue silencieusement (ici `return false` = "on
  retentera plus tard") ne produit ni erreur ni log, donc elle ne se voit
  PAS dans un test qui ne vérifie que "ça n'a pas planté". Pour toute
  mécanique déclenchée par condition, tester qu'elle se déclenche VRAIMENT
  (compter les déclenchements sur un combat réel, pour CHAQUE unité qui la
  porte), pas seulement que le code s'exécute sans erreur. C'est exactement
  ce comptage qui a révélé ce bug.

---

### [BUG-6] Victoire déclarée à tort en défaite (ordre de vérification)

- **Où** : `src/core/Combat.js` (`_checkEndConditions`)
- **Trouvé par** : Claude (Opus 5, Claude Code), 2026-08-21 — signalé par
  Valentin via capture d'écran (village détruit à 94%+, puis "DÉFAITE").
- **Symptôme** : un combat où le village était entièrement détruit se
  terminait parfois en défaite au lieu de victoire.
- **Cause racine** : la fonction vérifiait la défaite (`aliveAttackers.length
  === 0`) AVANT la victoire, avec un `return` immédiat. Si le dernier
  attaquant meurt EXACTEMENT au même tick que le dernier bâtiment/défenseur
  (échange mutuel, sort de zone qui finit les deux camps en même temps), le
  `return` sur la défaite empêchait la fonction d'atteindre le test de
  victoire, qui aurait pourtant été vrai lui aussi.
- **Correctif** : victoire vérifiée en premier ; défaite seulement si la
  victoire n'est pas déjà acquise. Testé avec 4 cas (mort simultanée +
  village fini → VICTORY ; anéantissement + village pas fini → DEFEAT
  inchangé ; victoire normale + troupes restantes → VICTORY ; combat en
  cours → pas de state fixé), les 4 passent.
- **Règle de prévention** : **quand une fonction vérifie plusieurs
  conditions de fin mutuellement énumérées avec des `return` anticipés,
  vérifie toujours la condition la plus "positive"/prioritaire EN PREMIER
  si deux conditions peuvent devenir vraies au même instant.** Ici, "le
  village est détruit" doit l'emporter sur "l'armée est anéantie" quand les
  deux arrivent le même tick, parce que détruire le village EST l'objectif
  du jeu — la défaite ne devrait s'appliquer que si la victoire n'a pas déjà
  été atteinte. Se méfier particulièrement des boucles à pas fixe (`update`
  appelée à intervalle constant) où PLUSIEURS événements indépendants
  (ici : dégâts de plusieurs unités différentes) peuvent atterrir dans le
  MÊME tick — un ordre de vérification qui semblait correct sur un cas isolé
  peut cacher une course entre deux conditions.

---

### [BUG-5] Canvas coincé à 320×240 sur grand écran (PC)

- **Où** : `src/main.js` (configuration `Phaser.Game`, section `scale`)
- **Trouvé par** : Claude (Opus 5, Claude Code), 2026-08-21 — signalé par
  Valentin via capture d'écran (jeu confiné dans un coin de l'écran, reste
  de la fenêtre vide/noir).
- **Symptôme** : sur un écran large, le canvas du jeu ne remplissait qu'une
  petite zone (320×240, les dimensions par défaut de Phaser) au lieu de la
  fenêtre entière — reproductible, pas juste un cas isolé.
- **Cause racine** : `main.js` lit `window.innerWidth`/`innerHeight` de façon
  SYNCHRONE au moment de `new Phaser.Game(...)`. Cette lecture peut renvoyer
  une valeur trop petite/nulle à cet instant précis (constaté reproductible
  en test), et le canvas hérite alors des dimensions par défaut de Phaser.
  Comme la fenêtre ne change pas forcément de taille APRÈS ce moment dans
  une session normale, l'écouteur `window.addEventListener('resize', ...)`
  déjà présent ne se déclenche jamais pour corriger le tir — le mauvais
  instantané reste figé toute la session.
- **Correctif** : un second appel correctif `game.scale.resize(...)`
  programmé après le démarrage, qui ne dépend PAS d'un `resize` futur.
  Implémenté en double filet : `requestAnimationFrame` (idéal, corrige dès
  la frame suivante) ET `setTimeout(..., 50)` (fiable même si `rAF` ne se
  déclenche pas — constaté que `requestAnimationFrame` ne se déclenche
  JAMAIS dans un onglet non composité/non affiché, ce qui a fait échouer le
  premier correctif rAF-seul dans les tests automatisés de ce projet).
- **Règle de prévention** : **ne jamais lire une dimension de fenêtre
  (`window.innerWidth`/`innerHeight`, ou équivalent) une seule fois de façon
  synchrone au chargement et considérer que c'est fiable pour toujours.**
  Toujours prévoir une correction différée qui ne dépend PAS d'un événement
  qui pourrait ne jamais se reproduire (comme `resize`, qui ne se déclenche
  que si la fenêtre change de taille APRÈS coup). Pour ce genre de filet de
  sécurité temporisé, ne pas se fier uniquement à `requestAnimationFrame` :
  il peut ne jamais se déclencher dans un contexte non composité/en
  arrière-plan — préférer un double filet (`rAF` + `setTimeout`) plutôt
  qu'un seul mécanisme.

---

### [BUG-4] Génération d'une seule direction d'animation au lieu des 8 directions complètes

- **Où** : `tools/generate_rpg_ui.js`, génération PixelLab
- **Trouvé par** : Valentin, 2026-08-21
- **Symptôme** : dans l'interface PixelLab, chaque animation (`idle`, `move`, `attack`, `death`) n'avait qu'une seule case remplie (`south-east`), laissant les 7 autres directions vides.
- **Cause racine** : l'IA précédente a passé `directions: ['south-east']` dans les paramètres d'animation en croyant économiser des appels, ignorant que l'utilisateur a créé des personnages 8-directions et souhaite que toutes les directions soient pleinement animées et peuplées sur son dashboard PixelLab.
- **Correctif** : suppression du filtre de direction unique ; lancement de la génération pour les 8 directions complètes (`south`, `south-east`, `east`, `north-east`, `north`, `north-west`, `west`, `south-west`) sur chaque groupe d'animation.
- **Règle de prévention** : **RÈGLE ABSOLUE POUR TOUTES LES IA** : Lors de tout appel à `animate_character` dans PixelLab, il faut TOUJOURS animer TOUTES les directions du personnage (ne pas fournir de sous-ensemble `directions: ['south-east']` qui laisserait des cases vides dans l'éditeur).

---

### [BUG-3] STATUS.md affirmait une intégration devenue fausse, jamais corrigée

- **Où** : `docs/STATUS.md`
- **Trouvé par** : Claude (Opus 5, Claude Code), 2026-08-21
- **Symptôme** : STATUS.md affirmait "Habillage complet des Menus & HUD...
  intégré en jeu". Faux : 13 PNG générés par PixelLab (textures 9-slice,
  cadres, boutons) n'étaient référencés nulle part dans le code — un
  changement de direction artistique ultérieur (retour aux `linear-gradient`
  CSS pures) avait abandonné leur usage sans que quiconque mette à jour cette
  ligne.
- **Cause racine** : une entrée de JOURNAL/STATUS décrit l'état au moment où
  elle est écrite. Quand un changement PLUS TARD rend cette description
  fausse, rien ne force automatiquement sa correction — sauf la discipline de
  l'IA qui fait ce changement plus tard de vérifier "est-ce que ça contredit
  une affirmation déjà écrite dans STATUS.md ?".
- **Correctif** : STATUS.md corrigé avec la liste exacte des fichiers
  orphelins (vérifiée par `grep` croisé entre fichiers générés dans
  `public/assets/` et fichiers référencés dans le code).
- **Règle de prévention** : **quand tu modifies un système déjà décrit comme
  "fait" dans STATUS.md (redesign CSS, remplacement d'un algorithme, changement
  de format...), relis la ligne existante et corrige-la ou ajoute une note qui
  la contredit explicitement — ne te contente pas d'ajouter TA nouvelle
  entrée sans toucher à l'ancienne affirmation.** Un STATUS.md qui ment est
  pire qu'un STATUS.md absent : il fait perdre du temps en confiance mal
  placée. Avant d'écrire "X est intégré/terminé", vérifie par une méthode
  objective (grep, build, test) plutôt que de décrire l'intention.

---

### [BUG-2] Icône "fermer" dédoublée (texte + PNG superposés)

- **Où** : `src/ui/styles.css` (`.close`), `index.html` (`#modal-close`)
- **Trouvé par** : Claude (Opus 5, Claude Code), 2026-08-21
- **Symptôme** : le bouton fermer des modales affichait le glyphe texte `✕`
  ET l'icône PixelLab générée (`ui_btn_close.png`) superposés au même endroit.
- **Cause racine** : le bouton HTML garde son texte `✕` (utile pour
  l'accessibilité — lecteurs d'écran, et filet de sécurité si l'image ne
  charge pas). Quand on ajoute une image de fond en CSS SANS explicitement
  masquer ce texte, le texte reste rendu par-dessus l'image.
- **Correctif** : `.close { color: transparent; text-shadow: none;
  font-size: 0; }` — le texte reste dans le DOM (accessibilité) mais devient
  invisible ; seule l'icône s'affiche.
- **Règle de prévention** : **chaque fois qu'un bouton/élément a du texte ET
  qu'on lui ajoute une image de fond qui doit le REMPLACER visuellement, il
  faut explicitement masquer le texte** (`color: transparent` + `font-size: 0`,
  ou `text-indent`, ou `overflow:hidden` avec dimensions fixes — plusieurs
  techniques marchent). Ne jamais supposer qu'ajouter un `background-image`
  fait disparaître le texte existant. Vérifier avec `getComputedStyle()` dans
  le navigateur, pas juste à l'œil sur un screenshot (le screenshot peut ne
  pas être disponible selon l'environnement — voir aussi cette limite dans ce
  projet, la Browser pane ne compose pas toujours de frames).

---

### [BUG-1] Pathfinding : coupe de coin dans `hasLineOfSight` (bug de gameplay)

- **Où** : `src/core/Pathfinding.js` (`hasLineOfSight`, utilisée par
  `_moveAlongPath` dans `Combat.js` pour le déplacement diagonal fluide)
- **Trouvé par** : Claude (Opus 5, Claude Code), 2026-08-21 — introduit par
  Antigravity (Gemini 3.7 Flash) le même jour, lors de l'ajout du "String
  Pulling" / lissage de trajectoire.
- **Symptôme** : une unité pouvait se déplacer en ligne diagonale directe
  EXACTEMENT entre deux bâtiments/murs qui se touchent par le coin (comme
  passer par la pointe d'un carrefour en X), sans jamais casser ni contourner
  aucun des deux. Ça cassait l'invariant central du jeu : "il faut détruire
  un mur pour entrer dans le village".
- **Cause racine** : `findPath()` (l'A* existant) interdisait déjà cette
  coupe de coin via une règle explicite :
  ```js
  if (dx !== 0 && dy !== 0) {
    if (grid.cost(cx + dx, cy) === Infinity && grid.cost(cx, cy + dy) === Infinity) continue;
  }
  ```
  Mais la NOUVELLE fonction `hasLineOfSight()`, ajoutée séparément pour un
  besoin différent (vérifier si une ligne droite est dégagée), réimplémentait
  sa propre logique de parcours de grille SANS reprendre cette règle. Deux
  fonctions qui répondent à "peut-on aller en ligne droite d'ici à là" sur la
  MÊME grille avaient des définitions différentes de "bloqué" — la classique
  désynchronisation entre deux implémentations censées être cohérentes.
- **Correctif** : ajout de la même vérification de coin dans
  `hasLineOfSight`, en comparant la cellule de chaque échantillon à la
  précédente (`prevGx`/`prevGy`) ; densité d'échantillonnage montée de x2.5 à
  x4 cases pour garantir qu'aucune cellule n'est jamais sautée entre deux
  points consécutifs (condition nécessaire pour que la comparaison
  cellule-précédente / cellule-courante ait un sens). Nettoyé au passage un
  appel `smoothPath()` en double dans le chemin de repli de `findPath`.
- **Règle de prévention** : **quand un fichier a déjà une règle géométrique
  ou une invariant physique (ici : "pas de coupe de coin entre deux
  obstacles"), toute NOUVELLE fonction qui parcourt la même grille/le même
  espace doit soit RÉUTILISER la même vérification, soit avoir une raison
  documentée de ne pas le faire.** Avant d'ajouter une fonction de type
  raycast/ligne-de-vue/collision sur une grille existante, grep le fichier
  pour les mots-clés `corner`/`coin`/`diagonal` afin de voir si une règle
  équivalente existe déjà ailleurs — et la dupliquer intentionnellement,
  jamais par oubli. Tester ce genre de fonction avec un cas géométrique
  explicite ("deux obstacles qui se touchent par le coin, la diagonale
  doit-elle passer ?") avant de la brancher dans le jeu, pas seulement avec
  des cas "chemin libre" ou "obstacle direct" qui ne révèlent pas ce bug.

---

## Pièges connus (pas des bugs corrigés, mais des contraintes à ne pas casser)

Ces trois points sont documentés depuis la création du projet — pas des bugs
trouvés en session, mais des pièges qui EN DEVIENDRAIENT si quelqu'un les
"simplifiait" sans comprendre pourquoi ils sont là. Détail dans
[../CLAUDE.md](../CLAUDE.md) section "Pièges connus" :

1. `Phaser.Scale.RESIZE` mesure le conteneur parent avant que le CSS soit
   appliqué → canvas 0×0 → erreur WebGL trompeuse. D'où `Scale.NONE` + resize
   manuel dans `main.js`.
2. Les textures de bâtiments ont un suffixe `_t<palier>` car leurs couleurs
   dépendent du thème du palier (`ensureThemeTextures` dans `BootScene.js`).
3. La graine d'un niveau est déterministe (`RNG.levelSeed`) — ne jamais
   introduire `Math.random()` dans le générateur de niveau (`LevelGen.js`),
   ça casserait la garantie "même niveau = même village".
