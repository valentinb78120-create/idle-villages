/* =============================================================================
 *  Pathfinding.js — A* sur grille avec murs "cassables"
 * =============================================================================
 *  GUIDE
 *  Le terrain est une grille de 44x44 cases (gameConfig.js). Chaque case a un
 *  coût de traversée :
 *      0 (libre)        -> coût 1
 *      mur              -> coût WALL_COST (traversable mais très cher)
 *      bâtiment/obstacle-> infranchissable
 *
 *  L'astuce "mur cassable" reproduit le comportement de Clash of Clans :
 *  l'unité contourne le mur si le détour est court, et le CASSE si contourner
 *  coûte plus cher que WALL_COST. Quand le chemin renvoyé traverse une case de
 *  mur, Combat.js fait attaquer ce mur à l'unité au lieu d'avancer.
 *
 *  Les unités volantes (flying) n'utilisent pas A* du tout : ligne droite.
 * ========================================================================== */

/** Coût de traversée d'une case de mur. 14 = l'unité accepte un détour de
 *  14 cases avant de préférer casser le mur. Monter => les troupes contournent
 *  davantage (combats plus longs). Descendre => elles cassent tout. */
export const WALL_COST = 14;

/** Valeurs possibles d'une case dans la grille de collision. */
export const CELL = {
  FREE: 0,      // sol libre
  WALL: 1,      // mur : traversable en cassant
  BUILDING: 2,  // bâtiment plein : infranchissable, doit être détruit
  BLOCKED: 3,   // décor infranchissable (rocher, eau...)
};

/** Petit tas binaire (min-heap) — évite un tri O(n log n) à chaque itération. */
class MinHeap {
  constructor () { this.items = []; this.scores = []; }
  get size () { return this.items.length; }
  push (item, score) {
    this.items.push(item); this.scores.push(score);
    let i = this.items.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.scores[p] <= this.scores[i]) break;
      this.swap(i, p); i = p;
    }
  }
  pop () {
    const top = this.items[0];
    const lastItem = this.items.pop(), lastScore = this.scores.pop();
    if (this.items.length > 0) {
      this.items[0] = lastItem; this.scores[0] = lastScore;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < this.items.length && this.scores[l] < this.scores[m]) m = l;
        if (r < this.items.length && this.scores[r] < this.scores[m]) m = r;
        if (m === i) break;
        this.swap(i, m); i = m;
      }
    }
    return top;
  }
  swap (a, b) {
    [this.items[a], this.items[b]] = [this.items[b], this.items[a]];
    [this.scores[a], this.scores[b]] = [this.scores[b], this.scores[a]];
  }
}

export class Grid {
  /** @param {number} width @param {number} height */
  constructor (width, height) {
    this.width = width;
    this.height = height;
    /** Tableau plat (Uint8Array) : index = y * width + x. Rapide et compact. */
    this.cells = new Uint8Array(width * height);
    /** Référence vers l'entité occupant la case (mur/bâtiment) pour savoir
     *  QUOI attaquer quand on veut passer. null si libre. */
    this.occupants = new Array(width * height).fill(null);
  }

  inBounds (x, y) { return x >= 0 && y >= 0 && x < this.width && y < this.height; }
  idx (x, y) { return y * this.width + x; }
  get (x, y) { return this.inBounds(x, y) ? this.cells[this.idx(x, y)] : CELL.BLOCKED; }
  set (x, y, value, occupant = null) {
    if (!this.inBounds(x, y)) return;
    const i = this.idx(x, y);
    this.cells[i] = value;
    this.occupants[i] = occupant;
  }
  occupantAt (x, y) { return this.inBounds(x, y) ? this.occupants[this.idx(x, y)] : null; }

  /** Libère une case (appelé quand un mur/bâtiment est détruit). */
  clear (x, y) { this.set(x, y, CELL.FREE, null); }

  /** Coût de traversée d'une case, ou Infinity si infranchissable. */
  cost (x, y) {
    const c = this.get(x, y);
    if (c === CELL.FREE) return 1;
    if (c === CELL.WALL) return WALL_COST;
    return Infinity;
  }
}

/** 8 directions : mouvement en diagonale autorisé (rendu plus naturel).
 *  Le coût diagonal est ~1.414 pour éviter les trajectoires en escalier. */
const DIRS = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414],
];

/** Heuristique octile (adaptée au déplacement 8 directions). */
function heuristic (dx, dy) {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  return (ax + ay) + (1.414 - 2) * Math.min(ax, ay);
}

/**
 *  Calcule un chemin de (sx,sy) vers (tx,ty).
 *  @param {Grid} grid
 *  @param {number} sx,sy  départ (cases)
 *  @param {number} tx,ty  arrivée (cases)
 *  @param {object} opts
 *      stopDistance : on s'arrête dès qu'on est à cette distance de la cible
 *                     (portée de l'unité : un archer n'a pas besoin de coller)
 *      maxNodes     : sécurité anti-freeze (par défaut toute la grille)
 *  @returns {Array<{x,y}>|null} chemin (hors case de départ), null si aucun.
 *
 *  Le chemin PEUT contenir des cases de mur : c'est volontaire (voir en-tête).
 */
export function findPath (grid, sx, sy, tx, ty, opts = {}) {
  const stopDistance = opts.stopDistance ?? 0;
  const maxNodes = opts.maxNodes ?? grid.width * grid.height;

  const size = grid.width * grid.height;
  const startIdx = grid.idx(sx, sy);
  const gScore = new Float32Array(size).fill(Infinity);
  const cameFrom = new Int32Array(size).fill(-1);
  const closed = new Uint8Array(size);

  gScore[startIdx] = 0;
  const open = new MinHeap();
  open.push(startIdx, heuristic(tx - sx, ty - sy));

  let nodes = 0;
  let bestIdx = -1, bestH = Infinity;

  while (open.size > 0 && nodes < maxNodes) {
    const current = open.pop();
    if (closed[current]) continue;
    closed[current] = 1;
    nodes++;

    const cx = current % grid.width;
    const cy = (current / grid.width) | 0;
    const dist = Math.max(Math.abs(cx - tx), Math.abs(cy - ty)); // distance Chebyshev

    // Mémorise la meilleure approche au cas où la cible soit inatteignable.
    if (dist < bestH) { bestH = dist; bestIdx = current; }

    if (dist <= stopDistance) return reconstruct(cameFrom, current, grid);

    for (const [dx, dy, stepCost] of DIRS) {
      const nx = cx + dx, ny = cy + dy;
      if (!grid.inBounds(nx, ny)) continue;
      const ni = grid.idx(nx, ny);
      if (closed[ni]) continue;

      const cellCost = grid.cost(nx, ny);
      if (cellCost === Infinity) continue;

      // Interdit de "couper un coin" entre deux obstacles en diagonale.
      if (dx !== 0 && dy !== 0) {
        if (grid.cost(cx + dx, cy) === Infinity && grid.cost(cx, cy + dy) === Infinity) continue;
      }

      const tentative = gScore[current] + stepCost * cellCost;
      if (tentative < gScore[ni]) {
        gScore[ni] = tentative;
        cameFrom[ni] = current;
        open.push(ni, tentative + heuristic(tx - nx, ty - ny));
      }
    }
  }

  // Cible inatteignable : on renvoie le chemin vers la case la plus proche
  // trouvée. L'unité avancera au maximum puis attaquera ce qui la bloque.
  // (reconstruct() lisse déjà le chemin en interne, pas besoin de le refaire ici.)
  if (bestIdx >= 0 && bestIdx !== startIdx) return reconstruct(cameFrom, bestIdx, grid);
  return null;
}

function reconstruct (cameFrom, endIdx, grid) {
  const path = [];
  let cur = endIdx;
  while (cur !== -1) {
    path.push({ x: cur % grid.width, y: (cur / grid.width) | 0 });
    cur = cameFrom[cur];
  }
  path.reverse();
  path.shift(); // on retire la case de départ (l'unité y est déjà)
  return path.length ? smoothPath(grid, path) : null;
}

/**
 * Vérifie si une ligne droite directe (y compris en diagonale) entre
 * (x0, y0) et (x1, y1) est libre de tout mur ou bâtiment bloquant.
 *
 * BUG CORRIGÉ (coupe de coin) : la version précédente se contentait
 * d'échantillonner des points le long du segment et de vérifier la cellule
 * de chacun. Ça permettait à une diagonale de se faufiler exactement entre
 * deux bâtiments qui se touchent par le coin (comme passer par la pointe
 * d'un carrefour en X), alors que findPath() interdit explicitement cette
 * coupe de coin. Résultat : une unité pouvait "glisser" à travers un angle
 * de mur sans jamais le casser. On applique donc ici la MÊME règle que
 * findPath : dès que deux échantillons consécutifs changent de cellule en
 * diagonale, les deux cellules orthogonales adjacentes doivent avoir au
 * moins l'une des deux praticable, sinon la ligne de vue est bloquée.
 * L'échantillonnage est aussi resserré (x4 au lieu de x2.5 cases) pour
 * garantir que deux points consécutifs ne sautent jamais une cellule entière
 * (condition nécessaire pour que la comparaison "cellule précédente vs
 * cellule courante" ci-dessous reste valide).
 */
export function hasLineOfSight (grid, x0, y0, x1, y1) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const distVal = Math.hypot(dx, dy);
  if (distVal < 0.1) return true;

  const steps = Math.ceil(distVal * 4);
  const stepX = dx / steps;
  const stepY = dy / steps;

  let cx = x0;
  let cy = y0;
  let prevGx = Math.floor(cx);
  let prevGy = Math.floor(cy);

  for (let i = 1; i < steps; i++) {
    cx += stepX;
    cy += stepY;
    const gx = Math.floor(cx);
    const gy = Math.floor(cy);
    if (!grid.inBounds(gx, gy)) return false;

    // Coupe de coin : on change de cellule en diagonale (gx ET gy changent).
    // Interdit si les deux cellules orthogonales flanquantes sont bloquées.
    if (gx !== prevGx && gy !== prevGy) {
      if (grid.cost(gx, prevGy) === Infinity && grid.cost(prevGx, gy) === Infinity) return false;
    }

    const cost = grid.cost(gx, gy);
    if (cost > 1) return false; // Bloqué par mur (14) ou bâtiment (Infinity)

    prevGx = gx;
    prevGy = gy;
  }

  return true;
}

/**
 * Lisse le chemin (String Pulling) :
 * Supprime les étapes intermédiaires lorsqu'une trajectoire directe en
 * diagonale est dégagée.
 */
export function smoothPath (grid, path) {
  if (!path || path.length <= 2) return path;
  const smoothed = [path[0]];
  let currentIdx = 0;

  while (currentIdx < path.length - 1) {
    let furthest = currentIdx + 1;
    for (let testIdx = path.length - 1; testIdx > currentIdx + 1; testIdx--) {
      const from = path[currentIdx];
      const to = path[testIdx];
      if (hasLineOfSight(grid, from.x + 0.5, from.y + 0.5, to.x + 0.5, to.y + 0.5)) {
        furthest = testIdx;
        break;
      }
    }
    smoothed.push(path[furthest]);
    currentIdx = furthest;
  }

  return smoothed;
}

/** Distance en cases entre deux points (euclidienne, pour les portées). */
export function dist (ax, ay, bx, by) {
  const dx = ax - bx, dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}
