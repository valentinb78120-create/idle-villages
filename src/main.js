/* =============================================================================
 *  main.js — Point d'entrée : démarre Phaser, l'UI et la boucle de jeu
 * =============================================================================
 *  ENCHAINEMENT
 *    1. charge la sauvegarde (ou crée une partie neuve)
 *    2. crédite les gains hors-ligne si le joueur était en mode auto
 *    3. démarre Phaser (BootScene génère les sprites, puis BattleScene)
 *    4. branche l'UI DOM sur les événements de bataille
 *    5. enchaîne les batailles (manuel ou auto)
 * ========================================================================== */

import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene.js';
import { BattleScene } from './scenes/BattleScene.js';
import { gameState } from './core/GameState.js';
import { loadGame, saveGame, startAutoSave } from './core/Save.js';
import { cloudSave } from './core/CloudSave.js';
import { GameConfig } from './config/gameConfig.js';
import { initUI, updateBattleBar, setBattleTitle, showResult, hideResult, toast } from './ui/UI.js';

// ---------------------------------------------------------------------------
//  1) SAUVEGARDE
// ---------------------------------------------------------------------------
const saved = loadGame();
if (saved) gameState.loadJSON(saved);

// Reconnexion silencieuse si un jeton était mémorisé d'une session
// précédente (voir CloudSave.js) : purement optionnel, ne bloque jamais le
// démarrage (backend éteint => échoue en silence, le jeu tourne pareil).
if (cloudSave.isLoggedIn) cloudSave.refresh();

// ---------------------------------------------------------------------------
//  2) CONFIGURATION PHASER
// ---------------------------------------------------------------------------
/** Choix du moteur de rendu.
 *  AUTO = WebGL si disponible, sinon Canvas. Certains environnements (vieux
 *  téléphones, navigateurs embarqués, machines virtuelles sans GPU) ont un
 *  WebGL cassé : ajouter ?renderer=canvas à l'URL force le rendu Canvas 2D,
 *  plus lent mais toujours fonctionnel. */
const forcedRenderer = new URLSearchParams(location.search).get('renderer');
const rendererType = forcedRenderer === 'canvas' ? Phaser.CANVAS
  : forcedRenderer === 'webgl' ? Phaser.WEBGL
  : Phaser.AUTO;

const game = new Phaser.Game({
  type: rendererType,
  parent: 'game',
  backgroundColor: GameConfig.renderer.backgroundColor,
  /** pixelArt: true => filtrage "nearest", indispensable pour du pixel art net. */
  pixelArt: true,
  roundPixels: true,
  scale: {
    /** NONE + resize manuel (voir le listener plus bas) : le mode RESIZE de
     *  Phaser mesure le conteneur parent, ce qui donne 0x0 quand le canvas est
     *  créé avant que la mise en page CSS soit calculée (canvas 0x0 => erreur
     *  WebGL "Framebuffer Incomplete Attachment"). On fixe donc explicitement
     *  la taille de la fenêtre au démarrage. */
    mode: Phaser.Scale.NONE,
    width: Math.max(320, window.innerWidth),
    height: Math.max(240, window.innerHeight),
  },
  // Pas de moteur physique : tout le mouvement est géré par Combat.js.
  scene: [BootScene, BattleScene],
});

// ---------------------------------------------------------------------------
//  3) ORCHESTRATION DES BATAILLES
// ---------------------------------------------------------------------------
let battleScene = null;

/** Objet de commande passé à l'UI (boutons "attaquer", "retenter"...). */
const battleControl = {
  get scene () { return battleScene; },

  /** Lance l'assaut du niveau courant de la route (par défaut : route active). */
  start (routeId = gameState.activeRoute) {
    if (!battleScene) return;
    hideResult();
    const prog = gameState.routes[routeId];
    // Après une défaite, la route reste bloquée jusqu'à une relance manuelle
    // (spec) : ce clic la débloque justement.
    if (prog.blocked) gameState.unblockRoute(routeId);
    gameState.activeRoute = routeId;
    battleScene.startBattle(routeId, prog.level);
  },

  /** Relance manuelle après défaite. */
  retry () { this.start(gameState.activeRoute); },
};

game.events.on('scene-ready', (scene) => {
  battleScene = scene;
  initUI(battleControl);

  // Re-cadrage APRÈS le remplissage du HUD. `fitCamera()` mesure les bandes
  // occupées par la barre du haut et la navigation du bas (voir BattleScene) ;
  // tant qu'`initUI` ne les a pas remplies, elles font 0 de haut et le calcul
  // porterait sur une zone libre fausse (trop grande). Deux filets comme pour
  // le redimensionnement initial : `requestAnimationFrame` corrige dès la
  // frame suivante quand il tourne, `setTimeout` reste le filet fiable dans un
  // onglet non composité où rAF ne se déclenche jamais (voir docs/BUGS.md).
  requestAnimationFrame(() => scene.fitCamera());
  setTimeout(() => scene.fitCamera(), 50);

  // Gains hors-ligne : crédités uniquement si le joueur avait laissé l'auto.
  const offline = gameState.claimOfflineGains();
  if (offline) {
    const h = Math.floor(offline.seconds / 3600);
    const m = Math.floor((offline.seconds % 3600) / 60);
    toast(`Absence de ${h}h${String(m).padStart(2, '0')} : ${offline.battles} batailles automatiques rapportées.`, 5000);
  }

  battleControl.start();
  startAutoSave(gameState);
});

// --- pendant le combat : mise à jour du bandeau ------------------------------
game.events.on('battle-tick', (info) => updateBattleBar(info));

game.events.on('battle-start', ({ routeId, level, levelData }) => {
  setBattleTitle(routeId, level, levelData);
  hideResult();
});

// --- fin de combat : récompenses, enchaînement -------------------------------
game.events.on('battle-end', (payload) => {
  saveGame(gameState);

  // L'écran de victoire pose lui-même son compte à rebours (voir showResult) :
  // l'action principale se déclenche seule au bout de quelques secondes.
  // Une seule minuterie pour les deux modes — en avoir deux en parallèle
  // lancerait deux combats simultanés.
  //
  // Le mode auto ne change PAS la durée, seulement ce qui l'interrompt :
  //   - auto OFF : le moindre geste du joueur (ouvrir un menu, mettre en
  //     pause) annule l'enchaînement — il reprend la main.
  //   - auto ON  : l'enchaînement continue même s'il consulte ses menus,
  //     ce qui est justement l'intérêt d'un jeu idle (gérer son armée
  //     pendant que les combats défilent).
  // Après une défaite : ni rebours ni relance, la spec impose un clic manuel.
  showResult(payload);
});

// --- redimensionnement (rotation d'écran mobile) -----------------------------
window.addEventListener('resize', () => {
  game.scale.resize(window.innerWidth, window.innerHeight);
});

/** Correctif : `window.innerWidth/innerHeight` lus au tout premier instant
 *  (ligne ~53) peuvent être faux (0 ou une valeur incomplète selon le
 *  moment exact où le script s'exécute vs le premier layout du navigateur).
 *  Le canvas hérite alors des dimensions par défaut de Phaser (320x240),
 *  bien plus petit que la fenêtre réelle — le jeu reste alors coincé dans un
 *  coin, tout le reste de l'écran vide. Comme la fenêtre ne "resize" pas
 *  forcément après coup, l'écouteur ci-dessus ne suffit pas à corriger ce
 *  premier instantané raté. On force donc un second redimensionnement un peu
 *  plus tard (layout garanti stable à ce moment) : sans effet si le premier
 *  était déjà bon (resize vers la même taille = no-op), corrige
 *  silencieusement le cas contraire.
 *  DEUX filets en parallèle, pas un seul : `requestAnimationFrame` ne se
 *  déclenche pas dans un onglet non composité/en arrière-plan (constaté en
 *  testant — l'onglet de test du pane navigateur ne le déclenche jamais tant
 *  qu'il n'est pas affiché). `setTimeout` reste le filet fiable dans tous les
 *  cas ; rAF reste utile pour corriger dès la frame suivante quand il tourne.
 *  Voir docs/BUGS.md. */
requestAnimationFrame(() => {
  game.scale.resize(window.innerWidth, window.innerHeight);
});
setTimeout(() => {
  game.scale.resize(window.innerWidth, window.innerHeight);
}, 50);

// Expose l'état en console pour le debug (F12 : `state.resources.gold.toString()`).
window.state = gameState;
window.game = game;
