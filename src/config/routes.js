/* =============================================================================
 *  routes.js — Les 3 routes parallèles et les 20 paliers visuels
 * =============================================================================
 *  GUIDE
 *  Trois routes indépendantes (Villes / Villages / Donjons), même rythme de
 *  difficulté, chacune donnant TOUTES les ressources (sauf gemmes) mais avec un
 *  bonus dominant. Seule la route "Villes" débloque du contenu et donne des
 *  Âmes de Héros (spec).
 *
 *  Les multiplicateurs de récompense (rewardMult) s'appliquent à la récompense
 *  de base du niveau (Balance.levelReward). Un 1.0 = taux plein, 0.35 = taux
 *  réduit. Le total par route est volontairement proche pour qu'aucune route ne
 *  soit "la bonne" : on farme celle dont on a besoin.
 * ========================================================================== */

export const ROUTES = [
  {
    id: 'cities',
    name: 'Villes',
    short: 'Ville',
    icon: '🏰',
    /** Route principale : la seule qui débloque des systèmes et donne des Âmes. */
    isMain: true,
    unlocksContent: true,
    color: 0xffcc66,
    desc: 'Route principale. Or dominant, seule source d\'Âmes de Héros, seule route qui débloque du contenu.',
    rewardMult: {
      gold:      1.00, // dominant
      gear:      0.35,
      villagers: 0.35,
      heroSouls: 1.00, // exclusif à cette route
    },
    /** Densité relative de bâtiments/défenses par rapport au générateur de base.
     *  Les villes sont grosses et très défendues. */
    density: { buildings: 1.25, defenses: 1.25, garrison: 1.15, villagers: 0.9 },
  },
  {
    id: 'villages',
    name: 'Villages',
    short: 'Village',
    icon: '🏘️',
    isMain: false,
    unlocksContent: false,
    color: 0x8fd05a,
    desc: 'Route secondaire. Beaucoup de maisons et d\'habitants : monnaie Villageois dominante.',
    rewardMult: {
      gold:      0.35,
      gear:      0.35,
      villagers: 1.00, // dominant
      heroSouls: 0,    // aucune âme hors route Villes
    },
    density: { buildings: 1.15, defenses: 0.75, garrison: 0.9, villagers: 2.2 },
  },
  {
    id: 'dungeons',
    name: 'Donjons',
    short: 'Donjon',
    icon: '⛏️',
    isMain: false,
    unlocksContent: false,
    color: 0xb08bff,
    desc: 'Route secondaire. Peu d\'habitants, garnison lourde : Matos d\'équipement dominant.',
    rewardMult: {
      gold:      0.35,
      gear:      1.00, // dominant
      villagers: 0.20,
      heroSouls: 0,
    },
    density: { buildings: 0.85, defenses: 1.35, garrison: 1.35, villagers: 0.15 },
  },
];

export const ROUTES_BY_ID = Object.fromEntries(ROUTES.map(r => [r.id, r]));

// ---------------------------------------------------------------------------
//  PALIERS VISUELS — un thème tous les 50 niveaux (20 thèmes pour 1000 niveaux)
// ---------------------------------------------------------------------------
/** Chaque palier définit :
 *    name       nom affiché du palier (progression esthétique de la spec)
 *    ground     couleur du sol
 *    ground2    couleur du damier de sol (variation légère)
 *    wall       teinte des murs / bâtiments de ce palier
 *    roof       teinte des toits
 *    layout     style de plan PRINCIPAL utilisé par LevelGen.js :
 *               'scatter'  bâtiments éparpillés, pas de mur (hameau)
 *               'ring'     un anneau de murs autour du centre
 *               'quarters' village découpé en 4 quartiers murés
 *               'fortress' double anneau + tours d'angle
 *               'citadel'  triple anneau, couloirs, donjon central massif
 *               'maze'     labyrinthe de murs (paliers très hauts)
 *               'spiral'   un unique couloir de murs en spirale vers le donjon
 *               'islands'  plusieurs petits forts murés séparés (pas un seul
 *                          village central) — casse la lecture "un anneau à
 *                          percer" des autres styles
 *    altLayout  style SECONDAIRE (optionnel) : LevelGen.js tire au sort à
 *               chaque niveau entre `layout` et `altLayout` (35% de chance
 *               d'avoir l'alternatif) — évite que les 50 niveaux d'un même
 *               palier se ressemblent tous, sans multiplier les paliers. */
export const TIERS = [
  { name: 'Hameau',              ground: 0x5a7a3a, ground2: 0x547336, wall: 0x8a6b46, roof: 0xa0522d, layout: 'scatter'  },
  { name: 'Village',             ground: 0x557a38, ground2: 0x4f7334, wall: 0x8f7050, roof: 0xb35c33, layout: 'scatter'  },
  { name: 'Bourg fortifié',      ground: 0x527638, ground2: 0x4c6f34, wall: 0x9a8060, roof: 0xa85030, layout: 'ring',     altLayout: 'spiral'  },
  { name: 'Comté',               ground: 0x4f7238, ground2: 0x496b34, wall: 0x9b8465, roof: 0x9e4a2e, layout: 'ring',     altLayout: 'spiral'  },
  { name: 'Cité marchande',      ground: 0x6b7a42, ground2: 0x64733e, wall: 0xb0a080, roof: 0xc06a3a, layout: 'quarters', altLayout: 'islands' },
  { name: 'Ville royale',        ground: 0x6f7d46, ground2: 0x687640, wall: 0xc0b490, roof: 0xcf7a44, layout: 'quarters', altLayout: 'islands' },
  { name: 'Bastion',             ground: 0x6a6f4a, ground2: 0x636844, wall: 0x9fa0a4, roof: 0x6f7f9a, layout: 'fortress', altLayout: 'islands' },
  { name: 'Forteresse',          ground: 0x64684a, ground2: 0x5d6144, wall: 0x9aa0aa, roof: 0x627596, layout: 'fortress', altLayout: 'spiral'  },
  { name: 'Citadelle',           ground: 0x5e6350, ground2: 0x575c4a, wall: 0xaab0bc, roof: 0x566a92, layout: 'citadel',  altLayout: 'maze'    },
  { name: 'Capitale',            ground: 0x5a5f52, ground2: 0x53584c, wall: 0xc2c8d4, roof: 0x4a5f90, layout: 'citadel',  altLayout: 'islands' },
  { name: 'Sanctuaire elfique',  ground: 0x3f6b52, ground2: 0x3a644c, wall: 0xd8e0cc, roof: 0x59a07a, layout: 'quarters', altLayout: 'spiral'  },
  { name: 'Cité sylvestre',      ground: 0x386850, ground2: 0x336148, wall: 0xdde6d0, roof: 0x4d9a72, layout: 'citadel',  altLayout: 'islands' },
  { name: 'Halls nains',         ground: 0x4a4038, ground2: 0x443a33, wall: 0x8b7f74, roof: 0xa2662f, layout: 'maze',     altLayout: 'spiral'  },
  { name: 'Forge souterraine',   ground: 0x453a32, ground2: 0x3f352e, wall: 0x94867a, roof: 0xc07830, layout: 'maze',     altLayout: 'islands' },
  { name: 'Bastion céleste',     ground: 0x5c6a86, ground2: 0x556280, wall: 0xe0e6f0, roof: 0xf0c860, layout: 'fortress', altLayout: 'citadel' },
  { name: 'Citadelle d\'ivoire', ground: 0x60708c, ground2: 0x596786, wall: 0xf0f2f8, roof: 0xffd070, layout: 'citadel',  altLayout: 'fortress'},
  { name: 'Bastion de cristal',  ground: 0x4a5c7e, ground2: 0x445676, wall: 0xa8d8f0, roof: 0x70b0e0, layout: 'citadel',  altLayout: 'spiral'  },
  { name: 'Trône de lumière',    ground: 0x6e6a54, ground2: 0x67634e, wall: 0xfff0c0, roof: 0xffb040, layout: 'maze',     altLayout: 'citadel' },
  { name: 'Cité éternelle',      ground: 0x4a4460, ground2: 0x443e58, wall: 0xd8c8ff, roof: 0x9a70e0, layout: 'maze',     altLayout: 'islands' },
  { name: 'Dernier Rempart',     ground: 0x3a3448, ground2: 0x342f42, wall: 0xf0e0ff, roof: 0xc060ff, layout: 'citadel',  altLayout: 'maze'    },
];

/** Renvoie le thème visuel correspondant à un niveau (1..1000, et au-delà en NG+). */
export function tierTheme (level) {
  const index = Math.min(TIERS.length - 1, Math.floor((level - 1) / 50));
  return TIERS[index];
}

export default ROUTES;
