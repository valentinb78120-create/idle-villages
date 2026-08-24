/* =============================================================================
 *  LevelGen.js — Générateur de villages / villes / donjons
 * =============================================================================
 *  GUIDE
 *  Un niveau est TOUJOURS le même pour un couple (route, niveau, NG+) : la
 *  graine est déterministe (RNG.levelSeed). Rejouer le niveau 137 des Villages
 *  redonne exactement le même plan.
 *
 *  CE QUI CHANGE AVEC LE NIVEAU
 *    - le style de plan : donné par le palier de 50 (routes.js -> TIERS.layout,
 *      + TIERS.altLayout tiré au sort 35% du temps pour varier au sein d'un
 *      même palier — voir routes.js)
 *    - la densité : plus de bâtiments, de murs et de défenseurs vers la fin
 *      d'un palier (Balance.tierProgress) et à chaque palier (tierDensity)
 *    - le catalogue de défenses/défenseurs : les tours de mage, balistes,
 *      paladins... n'apparaissent qu'à partir de leur minTier
 *    - la puissance : PAS ici. Les PV/dégâts sont RELATIFS (1.0 = standard du
 *      niveau) ; c'est refPower(niveau) qui fait exploser les vrais nombres.
 *
 *  STYLES DE PLAN (TIERS[i].layout / altLayout)
 *    scatter  : bâtiments éparpillés, aucun mur — hameaux des premiers niveaux
 *    ring     : un anneau de murs avec quelques ouvertures
 *    quarters : anneau + murs en croix découpant 4 quartiers
 *    fortress : double anneau + tours aux angles
 *    citadel  : triple anneau, donjon central très protégé
 *    maze     : anneau + segments internes formant un labyrinthe
 *    spiral   : un unique couloir de murs en spirale vers le donjon
 *    islands  : plusieurs petits forts murés séparés (pas un village central)
 * ========================================================================== */

import { Grid, CELL } from './Pathfinding.js';
import { Entity, KIND, SIDE } from './Entity.js';
import { makeStats } from './Stats.js';
import { RNG, levelSeed } from './RNG.js';
import { GameConfig } from '../config/gameConfig.js';
import { Balance } from '../config/balance.js';
import { ROUTES_BY_ID, tierTheme } from '../config/routes.js';
import { DEFENDERS, BUILDINGS, VILLAGER, BOSSES, bossTierForLevel } from '../config/units.js';

/** Conversion "points de config" -> valeur relative de combat.
 *  units.js exprime les PV/dégâts en points où 100 = 1.0 x refPower. */
const POINTS_PER_REF = 100;

/** Construit un bloc de stats de combat depuis une définition de config :
 *  les stats scalantes (hp/ad/ap) passent en relatif, le reste est inchangé. */
function combatStats (def) {
  const s = makeStats(def);
  s.hp /= POINTS_PER_REF;
  s.ad /= POINTS_PER_REF;
  s.ap /= POINTS_PER_REF;
  return s;
}

/**
 *  Génère un niveau complet.
 *  @param {object} o { routeId, level, ngPlus }
 *  @returns {{
 *    routeId, level, tier, theme, grid,
 *    structures: Entity[],  // murs + bâtiments
 *    soldiers: Entity[],    // défenseurs mobiles
 *    villagers: Entity[],   // civils
 *    keep: Entity,
 *    stats: { buildings, walls, defenses, garrison, villagers }
 *  }}
 */
export function generateLevel ({ routeId, level, ngPlus = 0 }) {
  const rng = new RNG(levelSeed(routeId, level, ngPlus));
  const route = ROUTES_BY_ID[routeId];
  const tier = Balance.tierOf(level);
  const theme = tierTheme(level);
  const progress = Balance.tierProgress(level);   // 0..1 dans le palier
  const density = route.density;                  // multiplicateurs de route
  const tierDens = Balance.tierDensity(level);    // 1.0 -> ~2.6 sur 20 paliers

  const W = GameConfig.grid.width;
  const H = GameConfig.grid.height;
  const grid = new Grid(W, H);

  const structures = [];
  const soldiers = [];
  const villagers = [];

  const cx = Math.floor(W / 2);
  const cy = Math.floor(H / 2);

  // --------------------------------------------------------------- HELPERS

  /** Toutes les cases de la zone sont-elles libres et dans la carte ? */
  function areaFree (x, y, size) {
    const m = GameConfig.grid.margin;
    if (x < m || y < m || x + size > W - m || y + size > H - m) return false;
    for (let dy = 0; dy < size; dy++) {
      for (let dx = 0; dx < size; dx++) {
        if (grid.get(x + dx, y + dy) !== CELL.FREE) return false;
      }
    }
    return true;
  }

  /** Pose un bâtiment (ou un mur) et crée son Entity. x,y = coin haut-gauche. */
  function place (def, x, y) {
    const size = def.footprint ?? 1;
    if (!areaFree(x, y, size)) return null;

    const isWall = def.kind === 'wall';
    const e = new Entity({
      def,
      side: SIDE.DEFENDER,
      kind: isWall ? KIND.WALL : KIND.BUILDING,
      stats: combatStats(def),
      x: x + size / 2,
      y: y + size / 2,
      footprint: size,
      size,
    });
    e.cellX = x; e.cellY = y; // mémorisé pour libérer la grille à la destruction

    const cell = isWall ? CELL.WALL : CELL.BUILDING;
    for (let dy = 0; dy < size; dy++) {
      for (let dx = 0; dx < size; dx++) grid.set(x + dx, y + dy, cell, e);
    }
    structures.push(e);
    return e;
  }

  /** Tente de poser un bâtiment dans un anneau [rMin, rMax] autour du centre. */
  function placeInRing (def, rMin, rMax, attempts = 40) {
    const size = def.footprint ?? 1;
    for (let i = 0; i < attempts; i++) {
      const a = rng.next() * Math.PI * 2;
      const r = rng.range(rMin, rMax);
      const x = Math.round(cx + Math.cos(a) * r) - Math.floor(size / 2);
      const y = Math.round(cy + Math.sin(a) * r) - Math.floor(size / 2);
      const placed = place(def, x, y);
      if (placed) return placed;
    }
    return null;
  }

  /** Trace un anneau carré de murs de demi-côté `half`, avec `gaps` ouvertures
   *  par côté (les portes : sans elles le village serait une boîte fermée).
   *  `ccx`/`ccy` (par défaut le centre de la carte) permettent de tracer un
   *  anneau ailleurs qu'au centre — utilisé par le style 'islands' pour poser
   *  plusieurs petits forts séparés. */
  function drawWallRing (half, gaps = 1, ccx = cx, ccy = cy) {
    const x0 = ccx - half, x1 = ccx + half;
    const y0 = ccy - half, y1 = ccy + half;
    const side = half * 2 + 1;
    // Positions d'ouverture tirées au sort, une par côté au minimum.
    const openings = new Set();
    for (let g = 0; g < gaps * 4; g++) openings.add(rng.int(0, side * 4 - 1));

    let index = 0;
    const wallDef = BUILDINGS.wall;
    const put = (x, y) => {
      const skip = openings.has(index) || openings.has(index + 1);
      index++;
      if (skip) return;
      place(wallDef, x, y);
    };
    for (let x = x0; x <= x1; x++) put(x, y0);
    for (let y = y0 + 1; y <= y1; y++) put(x1, y);
    for (let x = x1 - 1; x >= x0; x--) put(x, y1);
    for (let y = y1 - 1; y > y0; y--) put(x0, y);
  }

  /** Trace un segment de mur droit (utilisé par 'quarters' et 'maze'). */
  function drawWallLine (x0, y0, x1, y1, holeChance = 0.12) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= steps; i++) {
      const t = steps === 0 ? 0 : i / steps;
      const x = Math.round(x0 + (x1 - x0) * t);
      const y = Math.round(y0 + (y1 - y0) * t);
      if (rng.chance(holeChance)) continue; // trou = passage
      place(BUILDINGS.wall, x, y);
    }
  }

  // ------------------------------------------------------- 1) DONJON CENTRAL
  const keep = place(BUILDINGS.keep, cx - 1, cy - 1);

  // ------------------------------------------------------------- 2) LES MURS
  //  Le rayon des anneaux grandit légèrement avec la progression dans le palier.
  const ringBase = 6 + Math.round(progress * 2);
  // Variété : un palier peut définir un style alternatif (routes.js). Tiré au
  // sort PAR NIVEAU (déterministe, la graine du niveau) : évite que les 50
  // niveaux d'un palier soient tous la même forme sans multiplier les paliers.
  const layout = (theme.altLayout && rng.chance(0.35)) ? theme.altLayout : theme.layout;
  switch (layout) {
    case 'scatter':
      // Hameau : aucun mur. Les troupes vont droit au but.
      break;
    case 'ring':
      drawWallRing(ringBase + 3, 2);
      break;
    case 'quarters':
      drawWallRing(ringBase + 5, 2);
      // Deux murs en croix qui découpent l'intérieur en 4 quartiers.
      drawWallLine(cx, cy - ringBase - 5, cx, cy + ringBase + 5, 0.10);
      drawWallLine(cx - ringBase - 5, cy, cx + ringBase + 5, cy, 0.10);
      break;
    case 'fortress':
      drawWallRing(ringBase + 6, 2);
      drawWallRing(ringBase + 2, 1);
      break;
    case 'citadel':
      drawWallRing(ringBase + 8, 3);
      drawWallRing(ringBase + 5, 2);
      drawWallRing(ringBase + 2, 1);
      break;
    case 'maze': {
      drawWallRing(ringBase + 8, 3);
      // Segments internes aléatoires : couloirs et impasses.
      const segments = 6 + Math.floor(tier / 4);
      for (let i = 0; i < segments; i++) {
        const horizontal = rng.chance(0.5);
        const len = rng.int(5, 11);
        const sx = rng.int(cx - ringBase - 6, cx + ringBase + 6 - (horizontal ? len : 0));
        const sy = rng.int(cy - ringBase - 6, cy + ringBase + 6 - (horizontal ? 0 : len));
        drawWallLine(sx, sy, horizontal ? sx + len : sx, horizontal ? sy : sy + len, 0.08);
      }
      break;
    }
    case 'spiral': {
      // Un unique couloir de murs en spirale du bord vers le donjon : pas
      // d'anneau à "percer" quelque part, il faut suivre (ou casser à travers)
      // toute la volute pour atteindre le centre.
      const turns = 2.2 + progress * 0.6;
      const rOuter = ringBase + 9;
      const rInner = 2.5;
      const steps = Math.round(turns * 50); // résolution : ~1 case entre deux points
      const gapEvery = 8;                   // une porte tous les 8 segments
      for (let i = 0; i <= steps; i++) {
        if (i % gapEvery === 0) continue;
        const t = i / steps;
        const angle = t * turns * Math.PI * 2;
        const r = rOuter - (rOuter - rInner) * t;
        place(BUILDINGS.wall, Math.round(cx + Math.cos(angle) * r), Math.round(cy + Math.sin(angle) * r));
      }
      break;
    }
    case 'islands': {
      // Plusieurs petits forts murés séparés au lieu d'UN village central :
      // change complètement la lecture tactique (plusieurs cibles à choisir,
      // pas un seul anneau à percer).
      const clusterCount = 3 + Math.floor(tier / 6);
      const spots = [];
      for (let i = 0; i < clusterCount; i++) {
        let px, py, tries = 0;
        do {
          const a = rng.next() * Math.PI * 2;
          const r = rng.range(ringBase + 2, ringBase + 12);
          px = Math.round(cx + Math.cos(a) * r);
          py = Math.round(cy + Math.sin(a) * r);
          tries++;
        } while (tries < 20 && spots.some(s => Math.hypot(s.x - px, s.y - py) < 7));
        spots.push({ x: px, y: py });
        drawWallRing(3, 1, px, py);
      }
      break;
    }
  }

  // --------------------------------------------------------- 3) LES DEFENSES
  //  Catalogue filtré par palier : les tours puissantes arrivent plus tard.
  const defenseTypes = Object.values(BUILDINGS)
    .filter(b => b.kind === 'defense' && (b.minTier ?? 0) <= tier);

  const defenseCount = Math.round((3 + tier * 0.5) * density.defenses * (0.85 + 0.35 * progress));
  for (let i = 0; i < defenseCount; i++) {
    // Les défenses sont réparties entre le coeur (protégé) et la périphérie.
    const inner = rng.chance(0.55);
    const def = rng.pick(defenseTypes);
    placeInRing(def, inner ? 3 : ringBase + 3, inner ? ringBase + 2 : ringBase + 9);
  }

  // ------------------------------------------------- 4) MAISONS ET FERMES
  const houseCount = Math.round((7 + tier * 0.35) * density.buildings * (0.85 + 0.3 * progress));
  let villagerBudget = 0;
  for (let i = 0; i < houseCount; i++) {
    // Fermes en périphérie, maisons plutôt à l'intérieur.
    const isFarm = rng.chance(0.35);
    const def = isFarm ? BUILDINGS.farm : BUILDINGS.house;
    const placed = isFarm
      ? placeInRing(def, ringBase + 4, ringBase + 11)
      : placeInRing(def, 3, ringBase + 6);
    if (placed) villagerBudget += def.villagers ?? 0;
  }

  // ---------------------------------------------------------- 5) GARNISON
  const soldierTypes = DEFENDERS.filter(d => (d.minTier ?? 0) <= tier);
  const garrisonCount = Math.round((5 + tier * 0.45) * density.garrison * tierDens);
  for (let i = 0; i < garrisonCount; i++) {
    const def = rng.weighted(soldierTypes);
    const spot = findFreeSpot(grid, rng, cx, cy, 2, ringBase + 10, W, H);
    if (!spot) continue;
    const e = new Entity({
      def, side: SIDE.DEFENDER, kind: KIND.SOLDIER,
      stats: combatStats(def),
      x: spot.x + 0.5, y: spot.y + 0.5,
      size: def.size ?? 1,
    });
    // Poste de garde : le défenseur y retourne s'il n'a pas de cible proche.
    e.homeX = e.x; e.homeY = e.y;
    soldiers.push(e);
  }

  // ------------------------------------------------------------- 5bis) BOSS
  //  Un boss tous les 10/25/100 niveaux (mini/boss/méga, voir units.js) — un
  //  seul par niveau, placé près du coeur pour bien le protéger. Absent des
  //  niveaux « normaux » (bossTierForLevel renvoie null la plupart du temps).
  const bossTier = bossTierForLevel(level);
  if (bossTier) {
    const roster = BOSSES[bossTier];
    const def = roster[rng.int(0, roster.length - 1)];
    // Même zone que la garnison normale (2 à ringBase+10, section 5 ci-dessus)
    // et PAS un anneau plus serré : sinon un boss "protecteur" (bulwark) ne
    // croise jamais personne à protéger, sa moitié de kit reste inerte.
    const spot = findFreeSpot(grid, rng, cx, cy, 2, ringBase + 8, W, H);
    if (spot) {
      const e = new Entity({
        def, side: SIDE.DEFENDER, kind: KIND.SOLDIER,
        stats: combatStats(def),
        x: spot.x + 0.5, y: spot.y + 0.5,
        size: def.size ?? 1.6,
      });
      e.homeX = e.x; e.homeY = e.y;
      if (def.passive) e.passives = [def.passive];
      e.isBoss = true;
      e.bossTier = bossTier;
      soldiers.push(e);
    }
  }

  // -------------------------------------------------------- 6) VILLAGEOIS
  const villagerCount = Math.round(villagerBudget * density.villagers);
  for (let i = 0; i < villagerCount; i++) {
    const spot = findFreeSpot(grid, rng, cx, cy, 1, ringBase + 8, W, H);
    if (!spot) continue;
    const e = new Entity({
      def: VILLAGER, side: SIDE.DEFENDER, kind: KIND.VILLAGER,
      stats: combatStats(VILLAGER),
      x: spot.x + 0.5, y: spot.y + 0.5, size: 1,
    });
    villagers.push(e);
  }

  return {
    routeId, level, tier, theme, grid, structures, soldiers, villagers, keep,
    layout, // style de plan RÉELLEMENT tiré ce niveau (theme.layout ou .altLayout)
    bossTier, // null | 'mini' | 'boss' | 'mega' — lu par l'UI pour la bannière d'annonce
    stats: {
      buildings: structures.filter(s => s.kind === KIND.BUILDING).length,
      walls: structures.filter(s => s.kind === KIND.WALL).length,
      defenses: structures.filter(s => s.def.kind === 'defense').length,
      garrison: soldiers.length,
      villagers: villagers.length,
    },
  };
}

/** Cherche une case libre dans un anneau autour du centre (pour poser une unité). */
function findFreeSpot (grid, rng, cx, cy, rMin, rMax, W, H) {
  for (let i = 0; i < 60; i++) {
    const a = rng.next() * Math.PI * 2;
    const r = rng.range(rMin, rMax);
    const x = Math.round(cx + Math.cos(a) * r);
    const y = Math.round(cy + Math.sin(a) * r);
    if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue;
    if (grid.get(x, y) === CELL.FREE) return { x, y };
  }
  return null;
}

export default generateLevel;
