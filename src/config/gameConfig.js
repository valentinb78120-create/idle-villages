/* =============================================================================
 *  gameConfig.js — Constantes globales du jeu
 * =============================================================================
 *  GUIDE
 *  Ce fichier regroupe tout ce qui touche au "contenant" : taille de la grille,
 *  taille des sprites, vitesse de simulation, durée max d'un combat, sauvegarde.
 *  Rien ici ne concerne l'équilibrage des chiffres (voir balance.js) ni le
 *  contenu (voir units.js / routes.js / economy.js / items.js).
 *
 *  Tu peux modifier n'importe quelle valeur : chaque champ dit ce qu'il fait,
 *  son unité, et l'effet concret en jeu.
 * ========================================================================== */

export const GameConfig = {

  // ------------------------------------------------------------------ GRILLE
  grid: {
    /** Largeur du terrain de bataille, en cases. Façon Clash of Clans (44x44).
     *  Plus grand = villages plus étalés, combats plus longs (déplacements). */
    width: 44,
    /** Hauteur du terrain, en cases. Garder carré pour des layouts symétriques. */
    height: 44,
    /** Taille d'une case en pixels "monde". Les sprites troupes font 1 case,
     *  les héros 2.5 cases (voir renderer.heroScale). 16 px = pixel art net. */
    cellSize: 16,
    /** Marge intérieure en cases : bande vide autour du village où les troupes
     *  se déploient. Trop petit = unités qui spawnent collées aux défenses. */
    margin: 4,
  },

  // ------------------------------------------------------------------ RENDU
  renderer: {
    /** Zoom de base de la caméra. 1 = 1 pixel art = 1 pixel écran (illisible
     *  sur mobile). 2 par défaut, ajusté automatiquement à la taille d'écran. */
    baseZoom: 2,
    /** Multiplicateur de taille du héros vs une troupe (spec : 2.5x). */
    heroScale: 2.5,
    /** Taille en pixels des sprites d'unité source (avant zoom). */
    unitSpriteSize: 16,
    /** Couleur de fond hors terrain (bordure de la carte). */
    backgroundColor: 0x1a1410,
    /** Affiche les barres de vie au-dessus des unités/bâtiments. */
    showHealthBars: true,
    /** Affiche les nombres de dégâts flottants (coûteux si beaucoup d'unités). */
    showDamageNumbers: true,
    /** Nombre max de textes de dégâts affichés simultanément (pool réutilisé). */
    maxDamageNumbers: 40,
  },

  // ------------------------------------------------------------- SIMULATION
  combat: {
    /** Fréquence de la simulation logique, en ticks/seconde. Le rendu tourne à
     *  60 fps mais la logique (ciblage, dégâts, path) tourne à ce rythme fixe :
     *  garantit le même résultat quel que soit le framerate.
     *  20 = bon compromis fluidité/CPU sur mobile. Monter à 30 = plus précis. */
    ticksPerSecond: 20,
    /** Nombre max de ticks rattrapés en une frame (anti "spirale de la mort"
     *  si l'onglet a laggé). 5 ticks = 250 ms de rattrapage max. */
    maxCatchUpTicks: 5,
    /** Durée maximale d'un combat en secondes de jeu. Au-delà => défaite.
     *  Empêche les combats infinis quand l'armée est trop faible pour finir. */
    timeLimitSeconds: 180,
    /** Vitesses de jeu proposées au joueur (bouton x1 / x2 / x4).
     *  Multiplie le nombre de ticks simulés par seconde réelle. */
    speedOptions: [1, 2, 4],
    /** Délai (secondes réelles) avant relance automatique en mode auto. */
    autoRestartDelay: 1.2,
    /** Compte à rebours (secondes réelles) affiché sur l'écran de VICTOIRE :
     *  passé ce délai, l'action principale se déclenche toute seule (niveau
     *  suivant, ou rejouer le même si la progression est verrouillée après
     *  une défaite — voir GameState.holding).
     *  Le joueur garde la main : cliquer un bouton, ouvrir un menu ou mettre
     *  en pause annule le compte à rebours.
     *  Volontairement ABSENT de l'écran de défaite : la spec impose un clic
     *  manuel après une défaite (on ne relance pas le joueur dans un combat
     *  qu'il vient de perdre sans qu'il le demande).
     *  0 = désactivé (l'écran attend indéfiniment un clic). */
    victoryCountdownSeconds: 3,
    /** Rayon d'agression des défenseurs mobiles, en cases : au-delà, ils
     *  restent en garde près de leur poste au lieu de courir sur la carte. */
    defenderAggroRange: 12,
    /** Distance (cases) à laquelle un villageois commence à fuir un attaquant. */
    villagerPanicRange: 7,
    /** Une unité qui n'a pas de chemin vers sa cible tape le mur le plus proche
     *  sur sa route. Recalcul du chemin toutes les N secondes de jeu. */
    repathIntervalSeconds: 0.75,
    /** Recalcul de cible : toutes les N secondes (et immédiatement si la cible
     *  meurt). Eviter 0 : le ciblage est la partie la plus coûteuse en CPU. */
    retargetIntervalSeconds: 0.5,
    /** Recalcul des auras de passifs de troupes (Étendard de l'Orc, Terreur du
     *  Démon, Horde du Squelette...) : ces effets doivent regarder QUI est à
     *  proximité, donc leur coût est proportionnel au nombre de porteurs
     *  d'aura MULTIPLIÉ par le nombre d'unités — à 300 troupes, le faire à
     *  chaque tick coûterait très cher pour rien (personne ne traverse une
     *  aura en 50 ms). 0.25 s = 4 recalculs/seconde, imperceptible en jeu et
     *  5x moins cher qu'à chaque tick. Monter cette valeur si un profilage
     *  montre que les auras coûtent trop ; la baisser rend les entrées/sorties
     *  de zone plus réactives. */
    auraIntervalSeconds: 0.25,
    /** CONDITIONS DE VICTOIRE (spec : "plus rien ne reste debout")
     *  requireBuildings : tous les bâtiments non-murs doivent tomber (donjon,
     *                     maisons, tours). C'est la condition principale.
     *  requireGarrison  : tous les défenseurs mobiles doivent mourir.
     *  requireWalls     : les murs comptent aussi (false par défaut, comme CoC :
     *                     un mur isolé ne doit pas bloquer une victoire). */
    requireBuildings: true,
    requireGarrison: true,
    requireWalls: false,
    /** Les villageois ne sont JAMAIS requis pour gagner : ils fuient et
     *  rapportent de la monnaie si on les attrape. */
  },

  // ------------------------------------------------------------- SAUVEGARDE
  save: {
    /** Clé localStorage. Changer cette clé = repartir de zéro (utile en test). */
    key: 'idle-villages-save-v1',
    /** Sauvegarde automatique toutes les N secondes. */
    autoSaveSeconds: 15,
    /** Version du format de sauvegarde : incrémenter en cas de changement
     *  cassant, pour déclencher la migration dans Save.js. */
    version: 1,
  },

  // -------------------------------------------------------------------- DEBUG
  debug: {
    /** Affiche la grille de collision et les chemins A* calculés. */
    showGrid: false,
    /** Affiche les stats détaillées (fps, ticks, nb d'entités). */
    showStats: false,
    /** Donne des ressources de départ massives pour tester le contenu. */
    richStart: false,
  },
};

export default GameConfig;
