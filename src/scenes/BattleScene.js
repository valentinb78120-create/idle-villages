/* =============================================================================
 *  BattleScene.js — Rendu Phaser de la bataille
 * =============================================================================
 *  GUIDE
 *  Cette scène ne contient AUCUNE règle de jeu : elle affiche l'état calculé
 *  par Combat.js et transmet les commandes du joueur.
 *
 *  BOUCLE HYBRIDE (important pour la fluidité)
 *    - la logique tourne à pas fixe (GameConfig.combat.ticksPerSecond)
 *    - le rendu tourne à 60 fps et suit simplement les positions des entités
 *    - la vitesse x1/x2/x4 multiplie le nombre de pas logiques par frame
 *
 *  EVENEMENTS EMIS (écoutés par l'UI dans src/ui/UI.js)
 *    'battle-start'  { routeId, level }
 *    'battle-end'    { victory, result, combatStats }
 *    'battle-tick'   { progress, time, alive }   ~4 fois par seconde
 * ========================================================================== */

import Phaser from 'phaser';
import { ensureThemeTextures } from './BootScene.js';
import { generateLevel } from '../core/LevelGen.js';
import { Combat, BATTLE } from '../core/Combat.js';
import { KIND, SIDE } from '../core/Entity.js';
import { GameConfig } from '../config/gameConfig.js';
import { gameState } from '../core/GameState.js';
import { ROUTES_BY_ID } from '../config/routes.js';
import { ANIMATIONS_MANIFEST } from '../art/animations_manifest.js';

const CS = GameConfig.grid.cellSize;

/** Détermine l'une des 8 directions selon le vecteur (dx, dy). */
function vectorTo8Dir (dx, dy) {
  const deg = Math.atan2(dy, dx) * (180 / Math.PI);
  if (deg >= -22.5 && deg < 22.5) return 'east';
  if (deg >= 22.5 && deg < 67.5) return 'south-east';
  if (deg >= 67.5 && deg < 112.5) return 'south';
  if (deg >= 112.5 && deg < 157.5) return 'south-west';
  if (deg >= 157.5 || deg < -157.5) return 'west';
  if (deg >= -157.5 && deg < -112.5) return 'north-west';
  if (deg >= -112.5 && deg < -67.5) return 'north';
  return 'north-east';
}

/** Doivent rester synchronisés avec le breakpoint et la largeur des
 *  panneaux latéraux dans src/ui/styles.css (@media min-width, .side-panel
 *  width) : fitCamera() doit cadrer la colonne centrale RESTANTE une fois
 *  les panneaux posés, pas tout l'écran, sinon le village se retrouve à
 *  moitié caché derrière eux sur PC. */
const DESKTOP_BREAKPOINT = 1000;
const SIDE_PANEL_WIDTH = 280;

export class BattleScene extends Phaser.Scene {
  constructor () { super('Battle'); }

  create () {
    const worldW = GameConfig.grid.width * CS;
    const worldH = GameConfig.grid.height * CS;

    this.cameras.main.setBackgroundColor(GameConfig.renderer.backgroundColor);
    this.cameras.main.setBounds(-40, -40, worldW + 80, worldH + 80);

    // --- couches d'affichage (ordre de profondeur) --------------------------
    this.layerGround = this.add.container(0, 0).setDepth(0);
    // Ombres au sol : UN SEUL Graphics partagé (comme gfxBars plus bas), pas
    // un sprite par entité. À 300+ troupes, un sprite d'ombre par unité
    // doublait le nombre d'objets de rendu pour rien — voir docs/BUGS.md.
    this.gfxShadows = this.add.graphics().setDepth(1);
    this.layerEntities = this.add.container(0, 0).setDepth(2);
    this.layerFx = this.add.container(0, 0).setDepth(3);
    this.gfxBars = this.add.graphics().setDepth(4);   // barres de vie
    this.gfxDebug = this.add.graphics().setDepth(5);  // grille de debug

    /** sprites indexés par id d'entité */
    this.sprites = new Map();
    /** pool de textes de dégâts réutilisés (évite de créer/détruire en boucle) */
    this.damagePool = [];
    this.projectiles = [];

    this.accumulator = 0;     // reste de temps non simulé (pas fixe)
    this.combat = null;
    this.paused = false;
    this.ended = false;         // évite de déclencher deux fois la fin de combat
    this.endTimer = null;       // fin de combat programmée (annulable, voir clearBattle)
    this.tickEmitTimer = 0;

    this.setupInput();
    this.scale.on('resize', () => this.fitCamera());

    // Signale à l'UI que la scène est prête à recevoir des ordres.
    this.game.events.emit('scene-ready', this);
  }

  // =============================================================== CAMERA

  /** Navigation tactile façon Clash of Clans : glisser pour se déplacer,
   *  pincer pour zoomer, inertie après un lancer, double tape pour recadrer.
   *
   *  CE QUI NE MARCHAIT PAS AVANT (et qu'il ne faut pas réintroduire)
   *  Le déplacement ET le pincement écoutaient tous les deux `pointermove`,
   *  sans se concerter. À deux doigts, le gestionnaire de déplacement se
   *  déclenchait donc AUSSI, une fois par doigt : la carte partait en vrille
   *  pendant qu'on essayait de zoomer. D'où l'état explicite `this.geste`
   *  ci-dessous — un seul geste est actif à la fois.
   *
   *  Le zoom se faisait par ailleurs sur le centre de l'écran, alors que
   *  l'attendu (et ce que fait CoC) est de zoomer sur le point tenu entre les
   *  doigts : sans ça, la zone qu'on cherche à agrandir s'échappe de l'écran
   *  pendant qu'on l'agrandit. */
  setupInput () {
    // Deux doigts simultanés (Phaser n'en suit qu'un par défaut).
    this.input.addPointer(1);

    /** Geste en cours : null | 'deplacement' | 'pincement'. Un seul à la fois. */
    this.geste = null;
    /** Vitesse de défilement en monde/ms, pour l'inertie après un lancer. */
    this.inertie = { x: 0, y: 0 };
    this._pincementDist = null;
    this._derniereTape = 0;

    this.input.on('pointerdown', () => {
      // Toute nouvelle prise en main coupe l'inertie : sinon la carte
      // continuerait de filer sous le doigt qui vient de se poser dessus.
      this.inertie.x = 0; this.inertie.y = 0;
      this._detecterDoubleTape();
    });

    this.input.on('pointerup', () => {
      const p1 = this.input.pointer1, p2 = this.input.pointer2;
      // On ne repasse en déplacement que quand il ne reste qu'un doigt, et on
      // oublie la distance de référence pour que le prochain pincement
      // reparte proprement.
      if (!p1.isDown || !p2.isDown) this._pincementDist = null;
      if (!p1.isDown && !p2.isDown) this.geste = null;
    });

    this.input.on('pointermove', (p) => {
      const p1 = this.input.pointer1, p2 = this.input.pointer2;
      const deuxDoigts = p1.isDown && p2.isDown;

      if (deuxDoigts) {
        this.geste = 'pincement';
        this._pincer(p1, p2);
        return;                       // JAMAIS de déplacement en même temps
      }

      if (!p.isDown) return;
      // Un doigt reposé après un pincement ne doit pas faire sauter la carte :
      // on attend que le geste de pincement soit clos (pointerup ci-dessus).
      if (this.geste === 'pincement') return;

      this.geste = 'deplacement';
      const cam = this.cameras.main;
      const dx = (p.x - p.prevPosition.x) / cam.zoom;
      const dy = (p.y - p.prevPosition.y) / cam.zoom;
      cam.scrollX -= dx;
      cam.scrollY -= dy;
      // Mémorise la vitesse pour prolonger le mouvement au relâchement.
      this.inertie.x = -dx;
      this.inertie.y = -dy;
      this.clampCamera();
    });

    // Molette = zoom (PC), centré sur le curseur pour la même raison qu'au
    // pincement : on agrandit ce qu'on vise, pas le centre de l'écran.
    this.input.on('wheel', (p, _o, _dx, dy) => {
      this.zoomAutourDe(dy > 0 ? 0.9 : 1.1, p.x, p.y);
    });
  }

  /** Zoom du pincement : facteur donné par l'écartement des doigts, appliqué
   *  autour de leur milieu. Le déplacement de ce milieu sert aussi à faire
   *  glisser la carte — comme sur CoC, on peut zoomer et se déplacer d'un
   *  seul geste. */
  _pincer (p1, p2) {
    const dist = Phaser.Math.Distance.Between(p1.x, p1.y, p2.x, p2.y);
    const mx = (p1.x + p2.x) / 2;
    const my = (p1.y + p2.y) / 2;

    if (this._pincementDist) {
      this.zoomAutourDe(dist / this._pincementDist, mx, my);
      if (this._milieu) {
        const cam = this.cameras.main;
        cam.scrollX -= (mx - this._milieu.x) / cam.zoom;
        cam.scrollY -= (my - this._milieu.y) / cam.zoom;
        this.clampCamera();
      }
    }
    this._pincementDist = dist;
    this._milieu = { x: mx, y: my };
  }

  /** Double tape = alterner entre « tout voir » et un zoom rapproché sur
   *  l'endroit tapé. Raccourci attendu sur mobile, où atteindre un zoom précis
   *  au pincement est fastidieux. */
  _detecterDoubleTape () {
    const p = this.input.activePointer;
    const t = this.time.now;
    if (t - this._derniereTape < 300) {
      const cam = this.cameras.main;
      // Seuil à mi-chemin entre le zoom « tout voir » et le zoom rapproché :
      // évite d'hésiter quand on est déjà à peu près à l'un des deux.
      if (cam.zoom > this.zoomMin * 1.5) this.fitCamera();
      else this.zoomAutourDe((this.zoomMin * 2.5) / cam.zoom, p.x, p.y);
      this._derniereTape = 0;
    } else {
      this._derniereTape = t;
    }
  }

  /** Applique un facteur de zoom en gardant FIXE le point du monde situé sous
   *  (ecranX, ecranY). C'est ce qui donne la sensation de « tirer » la carte
   *  vers soi plutôt que de la voir se dérober. */
  zoomAutourDe (facteur, ecranX, ecranY) {
    const cam = this.cameras.main;
    // On n'utilise PAS `cam.getWorldPoint` : il s'appuie sur la matrice de
    // transformation de la caméra, que Phaser ne reconstruit qu'une fois par
    // image. Appelée deux fois de suite dans la même image (avant/après le
    // changement de zoom), elle renverrait deux fois le MÊME résultat, et la
    // correction de recentrage serait donc nulle — c'est le même piège que
    // `cam.midPoint` dans clampCamera().
    const avant = this._mondeDepuisEcran(ecranX, ecranY);
    cam.setZoom(Phaser.Math.Clamp(cam.zoom * facteur, this.zoomMin, this.zoomMax));
    const apres = this._mondeDepuisEcran(ecranX, ecranY);
    cam.scrollX += avant.x - apres.x;
    cam.scrollY += avant.y - apres.y;
    this.clampCamera();
  }

  /** Convertit un point de l'écran en point du monde, à partir des valeurs
   *  courantes de la caméra (donc valide même en plein milieu d'une image).
   *
   *  Relation mesurée dans le navigateur, pas supposée :
   *    centre du monde visible = scroll + taille_viewport / 2
   *    largeur du monde visible = taille_viewport / zoom
   *  d'où le bord gauche, puis la position dans ce monde visible. */
  _mondeDepuisEcran (ecranX, ecranY) {
    const cam = this.cameras.main;
    const gauche = (cam.scrollX + cam.width / 2) - (cam.width / cam.zoom) / 2;
    const haut = (cam.scrollY + cam.height / 2) - (cam.height / cam.zoom) / 2;
    return {
      x: gauche + (ecranX - cam.x) / cam.zoom,
      y: haut + (ecranY - cam.y) / cam.zoom,
    };
  }

  /** Prolonge le déplacement après un lancer du doigt, puis l'amortit.
   *
   *  Sans ça, la carte s'arrête net au relâchement : parcourir un grand
   *  village demande alors une série de petits glissements, là où un seul
   *  lancer devrait suffire (c'est la sensation qu'on attend d'une carte
   *  tactile, CoC compris).
   *
   *  Appelé depuis `update()` AVANT le test `if (!this.combat)` : la caméra
   *  doit continuer de glisser même entre deux batailles, sinon le mouvement
   *  se figerait brutalement à la fin d'un combat.
   *
   *  L'amortissement est exprimé PAR MILLISECONDE puis élevé à la puissance du
   *  temps écoulé : la décélération est ainsi identique à 30 ou à 144 images
   *  par seconde. Un simple `vitesse *= 0.9` par image donnerait une carte
   *  bien plus glissante sur un écran rapide. */
  _appliquerInertie (deltaMs) {
    const v = this.inertie;
    if (!v || this.geste) return;                  // doigt encore posé
    if (Math.abs(v.x) < 0.01 && Math.abs(v.y) < 0.01) return;

    const cam = this.cameras.main;
    // v est exprimé en unités de monde par image de déplacement ; on le rejoue
    // à cadence comparable (16 ms = une image à 60 fps).
    const pas = deltaMs / 16;
    cam.scrollX += v.x * pas;
    cam.scrollY += v.y * pas;

    const amortissement = Math.pow(0.92, pas);
    v.x *= amortissement;
    v.y *= amortissement;
    this.clampCamera();
  }

  /** Empêche de perdre le village hors de l'écran.
   *
   *  Deux cas distincts, et c'est le second qui compte le plus sur téléphone :
   *  quand le village est plus PETIT que la zone visible (ce qui arrive dès
   *  qu'on dézoome au maximum sur un écran haut), il n'y a rien à limiter — on
   *  le recentre, sinon il pourrait dériver dans un coin avec du vide autour. */
  clampCamera () {
    const cam = this.cameras.main;
    const worldW = GameConfig.grid.width * CS;
    const worldH = GameConfig.grid.height * CS;

    // PIÈGE : ne PAS lire `cam.midPoint` ici. Phaser ne le recalcule qu'une
    // fois par image (dans preRender) : appelé depuis un `pointermove`, il
    // renvoie donc la position de l'image PRÉCÉDENTE. On recentrait alors la
    // caméra sur son ancienne position à chaque mouvement du doigt, ce qui
    // annulait purement et simplement le déplacement — la carte restait
    // collée au centre, impossible à faire glisser.
    //
    // Le centre se déduit du défilement, qui lui est à jour immédiatement.
    // Relation vérifiée dans le navigateur (et non supposée) :
    //   centre = scroll + taille_du_viewport / 2      <- le zoom n'intervient PAS
    //   largeur du monde visible = taille_du_viewport / zoom
    const centreX = cam.scrollX + cam.width / 2;
    const centreY = cam.scrollY + cam.height / 2;
    const demiL = (cam.width / cam.zoom) / 2;
    const demiH = (cam.height / cam.zoom) / 2;

    const cx = worldW <= demiL * 2
      ? worldW / 2
      : Phaser.Math.Clamp(centreX, demiL, worldW - demiL);
    const cy = worldH <= demiH * 2
      ? worldH / 2
      : Phaser.Math.Clamp(centreY, demiH, worldH - demiH);
    cam.centerOn(cx, cy);
  }

  /** Cadre la carte entière à l'écran (appelé au début de chaque bataille et
   *  à chaque redimensionnement). Sur PC large, réserve la colonne centrale
   *  restée libre entre les deux panneaux latéraux (armée/héros, voir
   *  styles.css) au lieu de cadrer sur toute la largeur — sinon la moitié du
   *  village se retrouverait rendue derrière eux, invisible. */
  fitCamera () {
    // Garde-fou (voir docs/BUGS.md, BUG-5) : si cette méthode est appelée
    // avant que la scène ait une taille valide (le tout premier instant du
    // chargement, avant que le correctif de resize dans main.js ait tourné),
    // this.scale.height peut valoir 0. cam.setViewport() avec une hauteur 0
    // crée un framebuffer WebGL de taille nulle et fait planter le rendu
    // ("Framebuffer status: Incomplete Attachment") — l'ancien code (juste
    // setZoom+centerOn, sans setViewport) ne créait aucune ressource GPU et
    // ne plantait donc jamais dans ce cas, il affichait juste une mauvaise
    // taille silencieusement. On ignore l'appel : le prochain resize légitime
    // (déclenché par le correctif de main.js) rappellera fitCamera() avec de
    // vraies dimensions.
    if (this.scale.width <= 0 || this.scale.height <= 0) return;

    const cam = this.cameras.main;
    const worldW = GameConfig.grid.width * CS;
    const worldH = GameConfig.grid.height * CS;

    const isDesktop = this.scale.width >= DESKTOP_BREAKPOINT;
    const vx = isDesktop ? SIDE_PANEL_WIDTH : 0;
    const vw = Math.max(1, this.scale.width - vx * 2);

    // Bandes RÉELLEMENT masquées par le HUD, mesurées dans le DOM au lieu
    // d'être estimées.
    //
    // POURQUOI MESURER PLUTÔT QUE DEVINER
    // L'ancien code réservait `vh * 0.82` en dur, une proportion calibrée sur
    // un écran PC. Sur un téléphone en portrait, la barre de ressources + le
    // bandeau de combat + la navigation du bas occupent une part BIEN plus
    // grande de la hauteur, et surtout une part qui varie avec la taille de
    // l'écran — un pourcentage fixe ne peut pas coller aux deux. Résultat
    // constaté sur un vrai téléphone : le village se tassait en haut de
    // l'écran avec une énorme bande noire morte en dessous.
    //
    // Le HUD est un overlay DOM au-dessus du canvas : on lui demande donc sa
    // hauteur réelle. Toucher au DOM est permis ICI (c'est une scène Phaser) ;
    // la règle qui l'interdit ne vise que `src/core/`.
    // PIÈGE : ne PAS tester `offsetParent === null` pour savoir si un élément
    // est masqué. C'est vrai aussi pour tout élément en `position: fixed`,
    // ce qui est précisément le cas des bandeaux armée/héros sur mobile — ils
    // étaient donc comptés comme masqués alors qu'ils recouvrent bel et bien
    // le canvas. On regarde `display` et la hauteur réelle à la place.
    const hauteurDe = (id) => {
      const n = document.getElementById(id);
      if (!n) return 0;
      if (getComputedStyle(n).display === 'none') return 0;
      return n.getBoundingClientRect().height;
    };
    const bandeHaut = hauteurDe('topbar') + hauteurDe('battlebar');
    // Sur mobile, les panneaux armée/héros sont des bandeaux posés au-dessus
    // de la navigation : ils masquent donc eux aussi du canvas et doivent être
    // comptés. Sur PC ils sont en colonnes latérales, déjà pris en compte par
    // SIDE_PANEL_WIDTH — d'où le test sur la disposition plutôt qu'une somme
    // aveugle qui retrancherait leur hauteur deux fois.
    const bandeauxLateraux = isDesktop
      ? 0
      : hauteurDe('side-army') + hauteurDe('side-hero');
    const bandeBas = hauteurDe('nav') + bandeauxLateraux;

    // Zone de canvas réellement visible entre les deux bandes du HUD.
    // Le `max(...)` protège le cas où le HUD serait plus haut que l'écran
    // (très petit écran, ou HUD pas encore dimensionné) : sans lui, on
    // repasserait à une hauteur nulle ou négative, donc au plantage WebGL
    // décrit dans BUG-5.
    const vy = Math.round(bandeHaut);
    const vh = Math.max(1, Math.round(this.scale.height - bandeHaut - bandeBas));
    cam.setViewport(vx, vy, vw, vh);

    // Plus besoin de marge arbitraire : le viewport EST déjà la zone libre,
    // donc on cadre simplement le village dedans.
    const zoom = Math.min(vw / worldW, vh / worldH);

    // Bornes de zoom de la navigation tactile, DÉDUITES de ce cadrage plutôt
    // qu'écrites en dur :
    //  - minimum = le zoom « tout voir ». Dézoomer au-delà n'ajouterait que du
    //    vide autour du village, et sur un écran haut il y en a déjà (voir le
    //    commentaire de la disposition mobile dans styles.css).
    //  - maximum = 4x ce cadrage, de quoi observer une mêlée de près sans
    //    tomber dans une bouillie de pixels.
    // Recalculées à chaque redimensionnement : une rotation d'écran change le
    // zoom « tout voir », donc la borne basse doit suivre.
    this.zoomMin = Phaser.Math.Clamp(zoom, 0.4, 4);
    this.zoomMax = this.zoomMin * 4;

    cam.setZoom(this.zoomMin);
    cam.centerOn(worldW / 2, worldH / 2);
  }

  // ======================================================== LANCEMENT D'UNE
  //                                                                BATAILLE

  /** Démarre un assaut sur (route, niveau). Détruit la bataille précédente. */
  startBattle (routeId = gameState.activeRoute, level = null) {
    const lvl = level ?? gameState.routes[routeId].level;

    this.clearBattle();

    // 1) Génération déterministe du village.
    const levelData = generateLevel({ routeId, level: lvl, ngPlus: gameState.ngPlus });
    this.levelData = levelData;
    this.routeId = routeId;
    this.level = lvl;

    // 2) Textures du palier (couleurs des bâtiments et du sol).
    this.themeSuffix = ensureThemeTextures(this, levelData.theme, levelData.tier);

    // 3) Fond de terrain.
    const ground = this.add.image(0, 0, `ground${this.themeSuffix}`).setOrigin(0, 0);
    this.layerGround.add(ground);
    this.addScenery(levelData);

    // 4) Armée du joueur + moteur de combat.
    const { army, hero } = gameState.buildBattleLoadout(lvl);
    this.combat = new Combat({ level: levelData, army, hero });

    // 5) Sprites de toutes les entités.
    for (const e of this.combat.allEntities()) this.createSprite(e);

    this.fitCamera();
    this.accumulator = 0;
    this.paused = false;
    this.ended = false;
    this.game.events.emit('battle-start', { routeId, level: lvl, levelData });
  }

  /** Décor purement visuel (arbres, rochers) posé sur les cases libres. */
  addScenery (levelData) {
    const { grid } = levelData;
    const props = ['tree', 'rock', 'bush'];
    for (let i = 0; i < 90; i++) {
      const x = Phaser.Math.Between(1, grid.width - 2);
      const y = Phaser.Math.Between(1, grid.height - 2);
      if (grid.get(x, y) !== 0) continue;
      // On évite le centre : c'est là que se trouve le village.
      const dx = x - grid.width / 2, dy = y - grid.height / 2;
      if (Math.hypot(dx, dy) < 14) continue;
      const key = `prop_${props[Phaser.Math.Between(0, props.length - 1)]}${this.themeSuffix}`;
      const img = this.add.image(x * CS + CS / 2, y * CS + CS / 2, key);
      this.layerGround.add(img);
    }
  }

  /** Supprime tous les objets de la bataille précédente. */
  clearBattle () {
    // Une fin de combat peut être programmée mais pas encore déclenchée
    // (délai de 600 ms). Sans cette annulation, elle s'appliquerait à la
    // bataille SUIVANTE et lui attribuerait le résultat de la précédente.
    if (this.endTimer) { this.endTimer.remove(false); this.endTimer = null; }
    this.layerGround.removeAll(true);
    this.gfxShadows.clear();
    this.layerEntities.removeAll(true);
    this.layerFx.removeAll(true);
    this.gfxBars.clear();
    this.sprites.clear();
    this.damagePool = [];
    this.projectiles = [];
    this.combat = null;
  }

  // ================================================================ SPRITES

  createSprite (e) {
    const charKey = e.def.id;
    const isTroopAnim = !!ANIMATIONS_MANIFEST.troops[charKey];
    const isHeroAnim = !!ANIMATIONS_MANIFEST.heroes[charKey];
    const hasPixelLabAnim = isTroopAnim || isHeroAnim;

    let sprite;

    if (hasPixelLabAnim) {
      const textureKey = isHeroAnim
        ? ANIMATIONS_MANIFEST.heroes[charKey].textureKey
        : ANIMATIONS_MANIFEST.troops[charKey].textureKey;

      sprite = this.add.sprite(e.x * CS, e.y * CS, textureKey);
      sprite.setOrigin(0.5, 0.85);

      // Echelle des sprites PixelLab : 64px troop -> 32px (scale 0.5), 96px hero -> 48px (scale 0.5)
      // Une troupe 64px à scale 0.5 occupe 32px soit 2x2 cases de 16px (façon Clash of Clans)
      const baseScale = (e.def.size ?? 1) * 0.5;
      sprite.setScale(baseScale);

      e.hasPixelLabAnim = true;
      e.animCharKey = charKey;
      e.currentDir = 'south-east';
      e.currentAnimState = 'idle';
      e.prevX = e.x;
      e.prevY = e.y;

      const idleKey = `anim_${charKey}_idle_south-east`;
      if (this.anims.exists(idleKey)) {
        sprite.play(idleKey, true);
      }
    } else {
      const key = e.isStructure
        ? `bld_${e.def.id}${this.themeSuffix}`
        : (e.def.sprite ?? 'unit_goblin');

      sprite = this.add.image(e.x * CS, e.y * CS, key);

      if (e.isStructure) {
        sprite.setOrigin(0.5, 0.5);
      } else {
        sprite.setOrigin(0.5, 0.85);
        const scale = e.kind === KIND.HERO ? GameConfig.renderer.heroScale : (e.def.size ?? 1);
        sprite.setScale(scale);
      }
    }

    if (!e.isStructure && !hasPixelLabAnim) {
      sprite.setTint(e.side === SIDE.ATTACKER ? 0xffe8e8 : 0xe8f0ff);
    }

    this.layerEntities.add(sprite);
    this.sprites.set(e.id, sprite);
    e.sprite = sprite;
    return sprite;
  }

  // ================================================================= BOUCLE

  update (_time, deltaMs) {
    this._appliquerInertie(deltaMs);

    if (!this.combat) return;

    const cfg = GameConfig.combat;
    const speed = gameState.settings.speed ?? 1;
    const step = 1 / cfg.ticksPerSecond;

    if (!this.paused && this.combat.state === BATTLE.RUNNING) {
      this.accumulator += (deltaMs / 1000) * speed;
      let ticks = 0;
      // Le nombre de pas rattrapés est plafonné : si l'appareil rame, le jeu
      // ralentit au lieu de partir en vrille.
      const maxTicks = cfg.maxCatchUpTicks * speed;
      while (this.accumulator >= step && ticks < maxTicks) {
        this.combat.update(step);
        this.accumulator -= step;
        ticks++;
        if (this.combat.state !== BATTLE.RUNNING) break;
      }
    }

    this.syncSprites(deltaMs / 1000);
    this.processEvents();
    this.updateProjectiles(deltaMs / 1000);
    this.drawShadows();
    this.drawHealthBars();

    // Signal périodique vers l'UI (progression de destruction, chrono).
    this.tickEmitTimer -= deltaMs / 1000;
    if (this.tickEmitTimer <= 0) {
      this.tickEmitTimer = 0.25;
      this.game.events.emit('battle-tick', {
        progress: this.combat.destructionRatio,
        time: this.combat.time,
        alive: this.combat.aliveAttackers.length,
        state: this.combat.state,
      });
    }

    if (this.combat.state !== BATTLE.RUNNING && !this.ended) {
      this.ended = true;
      // Le timer est MÉMORISÉ pour pouvoir être annulé si un nouveau combat
      // démarre avant son déclenchement (voir clearBattle) : sans ça, il
      // s'appliquerait à la bataille suivante, qui vient à peine de commencer.
      this.endTimer = this.time.delayedCall(600, () => this.finishBattle());
    }
  }

  /** Recopie les positions logiques vers les sprites + animations PixelLab 8 directions. */
  syncSprites (dt) {
    for (const e of this.combat.allEntities()) {
      const sprite = this.sprites.get(e.id);
      if (!sprite) continue;

      if (!e.alive) {
        if (sprite.active) this.killSprite(e, sprite);
        continue;
      }

      sprite.x = e.x * CS;
      sprite.y = e.y * CS;

      if (e.hasPixelLabAnim) {
        const dx = e.x - (e.prevX ?? e.x);
        const dy = e.y - (e.prevY ?? e.y);
        const isMoving = (Math.abs(dx) > 0.0005 || Math.abs(dy) > 0.0005);

        let nextDir = e.currentDir || 'south-east';
        let nextAnim = 'idle';

        if (e.attackAnim > 0) {
          nextAnim = 'attack';
          if (e.target && e.target.alive) {
            const tdx = e.target.x - e.x;
            const tdy = e.target.y - e.y;
            if (Math.hypot(tdx, tdy) > 0.01) {
              nextDir = vectorTo8Dir(tdx, tdy);
            }
          }
        } else if (isMoving) {
          nextAnim = 'move';
          nextDir = vectorTo8Dir(dx, dy);
        } else {
          nextAnim = 'idle';
        }

        e.currentDir = nextDir;
        e.currentAnimState = nextAnim;
        e.prevX = e.x;
        e.prevY = e.y;

        const targetAnimKey = `anim_${e.animCharKey}_${nextAnim}_${nextDir}`;
        if (sprite.anims && sprite.anims.currentAnim?.key !== targetAnimKey) {
          if (this.anims.exists(targetAnimKey)) {
            sprite.play(targetAnimKey, true);
          }
        }
      } else if (!e.isStructure) {
        // Orientation gauche/droite pour les sprites procéduraux.
        const baseScale = e.kind === KIND.HERO ? GameConfig.renderer.heroScale : (e.def.size ?? 1);
        sprite.scaleX = baseScale * (e.facing < 0 ? -1 : 1);

        // Petit rebond de marche : purement cosmétique, très lisible en pixel art.
        if (e.canMove) {
          e.bobPhase = (e.bobPhase ?? Math.random() * 6) + dt * e.stats.moveSpeed * 3;
          sprite.y -= Math.abs(Math.sin(e.bobPhase)) * 1.2;
        }

        // Animation d'attaque : l'unité avance d'un cheveu vers sa cible.
        if (e.attackAnim > 0) {
          e.attackAnim -= dt;
          sprite.x += e.facing * 2;
        }
      }

      // Flash rouge quand l'entité vient d'être touchée.
      if (e.hurtAnim > 0) {
        e.hurtAnim -= dt;
        sprite.setTintFill(0xffffff);
        if (e.hurtAnim <= 0) {
          sprite.clearTint();
          if (!e.isStructure && !e.hasPixelLabAnim) {
            sprite.setTint(e.side === SIDE.ATTACKER ? 0xffe8e8 : 0xe8f0ff);
          }
        }
      }
    }
  }

  /** Animation de mort : joue l'animation death ou écrase le sprite. */
  killSprite (e, sprite) {
    this.spawnParticles(e);
    if (e.hasPixelLabAnim) {
      const dir = e.currentDir || 'south-east';
      const deathAnimKey = `anim_${e.animCharKey}_death_${dir}`;
      if (this.anims.exists(deathAnimKey)) {
        sprite.play(deathAnimKey, true);
      }
      this.tweens.add({
        targets: sprite,
        alpha: 0,
        delay: 450,
        duration: 250,
        onComplete: () => sprite.destroy(),
      });
    } else {
      this.tweens.add({
        targets: sprite,
        alpha: 0,
        scaleY: e.isStructure ? sprite.scaleY * 0.6 : 0.2,
        y: sprite.y + (e.isStructure ? 4 : 2),
        duration: e.isStructure ? 320 : 220,
        onComplete: () => sprite.destroy(),
      });
    }
    sprite.active = false;
  }

  /** Petite gerbe de particules à la mort (débris pour les bâtiments). */
  spawnParticles (e) {
    const color = e.isStructure ? 0xb0a090 : (e.side === SIDE.ATTACKER ? 0xa02020 : 0x3050a0);
    const count = e.isStructure ? 10 : 5;
    for (let i = 0; i < count; i++) {
      const p = this.add.image(e.x * CS, e.y * CS, 'fx_particle').setTint(color);
      this.layerFx.add(p);
      this.tweens.add({
        targets: p,
        x: p.x + Phaser.Math.Between(-14, 14),
        y: p.y + Phaser.Math.Between(-16, 6),
        alpha: 0,
        duration: 380,
        onComplete: () => p.destroy(),
      });
    }
  }

  // ============================================================ EVENEMENTS

  /** Consomme les événements produits par le moteur pendant les derniers ticks. */
  processEvents () {
    const events = this.combat.events;
    if (events.length === 0) return;

    for (const ev of events) {
      switch (ev.type) {
        case 'damage':
          if (GameConfig.renderer.showDamageNumbers) this.showDamage(ev);
          break;
        case 'projectile':
          this.spawnProjectile(ev);
          break;
        case 'shield':
          this.showShield(ev);
          break;
        case 'ability':
          this.showAbility(ev);
          break;
        case 'blast':
          this.showBlast(ev);
          break;
        case 'revive':
          this.showRevive(ev);
          break;
        case 'death':
          // L'animation est gérée par syncSprites (l'entité passe à alive=false).
          break;
      }
    }
    events.length = 0; // vidé après consommation
  }

  /** Texte de dégâts flottant, avec pool pour éviter les allocations. */
  showDamage (ev) {
    if (this.damagePool.length > GameConfig.renderer.maxDamageNumbers) return;
    // Les dégâts affichés sont convertis en "vrais" nombres (BigNum) : c'est
    // ce qui donne la sensation Cookie Clicker demandée dans la spec.
    const real = gameState.refPower(this.level).mulNum(ev.amount);
    const text = this.add.text(ev.x * CS, ev.y * CS - 6, real.toString(), {
      fontFamily: 'monospace',
      fontSize: ev.crit ? '11px' : '8px',
      color: ev.crit ? '#ffd050' : '#ffffff',
      stroke: '#000000',
      strokeThickness: 2,
    }).setOrigin(0.5, 1);
    this.layerFx.add(text);
    this.damagePool.push(text);

    this.tweens.add({
      targets: text,
      y: text.y - 14,
      alpha: 0,
      duration: 700,
      onComplete: () => {
        const i = this.damagePool.indexOf(text);
        if (i >= 0) this.damagePool.splice(i, 1);
        text.destroy();
      },
    });
  }

  /** Effet visuel du bouclier (item Soif-de-sang). */
  showShield (ev) {
    const ring = this.add.image(ev.x * CS, ev.y * CS, 'fx_orb').setScale(4).setAlpha(0.8);
    this.layerFx.add(ring);
    this.tweens.add({ targets: ring, scale: 8, alpha: 0, duration: 400, onComplete: () => ring.destroy() });
  }

  /** Explosion d'un passif de troupe (Déflagration de l'Ogre) : plus discrète
   *  qu'un cast de héros — ça peut arriver souvent, ça ne doit pas saturer
   *  l'écran ni voler la vedette aux compétences. */
  showBlast (ev) {
    const ring = this.add.image(ev.x * CS, ev.y * CS, 'fx_orb')
      .setScale(1).setAlpha(0.7).setTint(0xffb347);
    this.layerFx.add(ring);
    this.tweens.add({
      targets: ring, scale: ev.radius * 2, alpha: 0, duration: 320,
      onComplete: () => ring.destroy(),
    });
  }

  /** Résurrection par phylactère : c'est un moment fort et rare (une fois par
   *  combat au maximum), donc il a droit à un effet appuyé — onde violette
   *  large + libellé, pour que le joueur comprenne ce qui vient de se passer. */
  showRevive (ev) {
    const ring = this.add.image(ev.x * CS, ev.y * CS, 'fx_orb')
      .setScale(1).setAlpha(0.95).setTint(0xc45cff);
    this.layerFx.add(ring);
    this.tweens.add({
      targets: ring, scale: ev.radius * 2.4, alpha: 0, duration: 600,
      onComplete: () => ring.destroy(),
    });

    const label = this.add.text(ev.x * CS, ev.y * CS - 26, 'PHYLACTÈRE', {
      fontFamily: 'monospace', fontSize: '11px', color: '#e0a0ff',
      stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5, 1);
    this.layerFx.add(label);
    this.tweens.add({
      targets: label, y: label.y - 16, alpha: 0, duration: 1100,
      onComplete: () => label.destroy(),
    });
  }

  /** Cast d'une compétence de héros : onde de choc + nom de la compétence.
   *  Un 'nuke' pousse EN PLUS ses propres événements 'damage' (un par cible
   *  touchée), donc rien à dessiner de plus ici pour les dégâts eux-mêmes. */
  showAbility (ev) {
    const isNuke = ev.ability.type === 'nuke';
    const color = isNuke ? 0xff7a3c : 0x7ad7ff;
    // Le rayon de l'onde suit celui de la compétence quand elle en a un,
    // pour que le joueur voie exactement la zone qui vient d'être frappée.
    const targetScale = isNuke ? ev.ability.radius * 2.2 : 7;

    const ring = this.add.image(ev.x * CS, ev.y * CS, 'fx_orb')
      .setScale(1.5).setAlpha(0.9).setTint(color);
    this.layerFx.add(ring);
    this.tweens.add({
      targets: ring, scale: targetScale, alpha: 0, duration: 480,
      onComplete: () => ring.destroy(),
    });

    const label = this.add.text(ev.x * CS, ev.y * CS - 22, ev.ability.name, {
      fontFamily: 'monospace', fontSize: '10px',
      color: isNuke ? '#ffb070' : '#a8e4ff',
      stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5, 1);
    this.layerFx.add(label);
    this.tweens.add({
      targets: label, y: label.y - 14, alpha: 0, duration: 900,
      onComplete: () => label.destroy(),
    });
  }

  /** Projectile visuel entre deux points (le dégât est déjà appliqué). */
  spawnProjectile (ev) {
    const sprite = this.add.image(ev.from.x * CS, ev.from.y * CS, ev.magic ? 'fx_orb' : 'fx_bolt');
    sprite.setRotation(Phaser.Math.Angle.Between(ev.from.x, ev.from.y, ev.to.x, ev.to.y));
    this.layerFx.add(sprite);
    this.projectiles.push({
      sprite,
      fromX: ev.from.x * CS, fromY: ev.from.y * CS,
      toX: ev.to.x * CS, toY: ev.to.y * CS,
      t: 0,
      speed: 6, // fraction du trajet par seconde... (voir updateProjectiles)
    });
  }

  updateProjectiles (dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.t += dt * p.speed * (gameState.settings.speed ?? 1);
      if (p.t >= 1) {
        p.sprite.destroy();
        this.projectiles.splice(i, 1);
        continue;
      }
      p.sprite.x = p.fromX + (p.toX - p.fromX) * p.t;
      p.sprite.y = p.fromY + (p.toY - p.fromY) * p.t;
    }
  }

  // ================================================================ OMBRES

  /** Ombres au sol de toutes les unités, en un seul appel Graphics (voir le
   *  commentaire sur gfxShadows dans create()). Reproduit l'ellipse
   *  translucide de l'ancienne texture fx_shadow (12x5, ellipse 5.5x2.2). */
  drawShadows () {
    const g = this.gfxShadows;
    g.clear();
    g.fillStyle(0x000000, 0.28);
    for (const e of this.combat.allEntities()) {
      if (!e.alive || e.isStructure) continue;
      const scale = (e.kind === KIND.HERO ? GameConfig.renderer.heroScale : (e.def.size ?? 1)) * 0.9;
      g.fillEllipse(e.x * CS, e.y * CS + 2, 11 * scale, 4.4 * scale);
    }
  }

  // =========================================================== BARRES DE VIE

  drawHealthBars () {
    const g = this.gfxBars;
    g.clear();
    if (!GameConfig.renderer.showHealthBars) return;

    for (const e of this.combat.allEntities()) {
      if (!e.alive || e.kind === KIND.VILLAGER) continue;
      if (e.hp >= e.maxHp && e.kind !== KIND.HERO) continue; // barre cachée à PV pleins

      const isBig = e.kind === KIND.HERO || e.def.kind === 'keep';
      const w = e.isStructure ? e.footprint * CS * 0.8 : (isBig ? 26 : 14);
      const h = isBig ? 3 : 2;
      const x = e.x * CS - w / 2;
      const y = e.y * CS - (e.isStructure ? e.footprint * CS * 0.55 : (isBig ? 26 : 13));

      g.fillStyle(0x000000, 0.55);
      g.fillRect(x - 1, y - 1, w + 2, h + 2);
      g.fillStyle(0x301010, 1);
      g.fillRect(x, y, w, h);
      const color = e.side === SIDE.ATTACKER ? 0x40d060 : 0xd04040;
      g.fillStyle(color, 1);
      g.fillRect(x, y, w * Math.max(0, e.hpRatio), h);
      if (e.shield > 0) {
        g.fillStyle(0x60c0ff, 1);
        g.fillRect(x, y - h - 1, w * Math.min(1, e.shield / e.maxHp), 1);
      }
    }
  }

  // ================================================================== FIN

  /** Applique le résultat au GameState et prévient l'UI. */
  finishBattle () {
    // Garde-fou : le combat a pu être détruit entre la programmation du
    // timer et son déclenchement (relance manuelle très rapide).
    if (!this.combat) return;

    const victory = this.combat.state === BATTLE.VICTORY;
    const result = gameState.applyBattleResult(
      this.routeId, this.level, victory, this.combat.stats,
    );
    this.game.events.emit('battle-end', {
      victory, result, combatStats: this.combat.stats,
      routeId: this.routeId, level: this.level,
      routeName: ROUTES_BY_ID[this.routeId].name,
    });
    // `this.ended` reste VRAI jusqu'au prochain startBattle(), qui le remet
    // à false. Le remettre ici relancerait la détection de fin au tick
    // suivant (le combat est toujours dans un état terminé), donc une
    // nouvelle fin toutes les 600 ms tant que le joueur ne relance pas :
    // récompenses recréditées en boucle et notifications à répétition.
    // Voir [BUG-11] dans docs/BUGS.md.
  }

  /** Pause/reprise (bouton de l'UI). */
  setPaused (v) { this.paused = v; }
}

export default BattleScene;
