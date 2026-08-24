/* =============================================================================
 *  RNG.js — Générateur pseudo-aléatoire déterministe (mulberry32)
 * =============================================================================
 *  POURQUOI PAS Math.random() ?
 *  Le layout d'un niveau doit être IDENTIQUE à chaque visite : le joueur qui
 *  rejoue le niveau 137 des Villages doit retrouver le même village. On génère
 *  donc tout à partir d'une graine calculée depuis (route, niveau, NG+).
 *
 *  Math.random() reste utilisé pour ce qui doit varier : gacha, critiques,
 *  petites variations visuelles.
 * ========================================================================== */

export class RNG {
  /** @param {number} seed entier 32 bits */
  constructor (seed = 1) {
    this.seed = seed >>> 0;
    this.state = this.seed;
  }

  /** Réinitialise la séquence (rejoue exactement les mêmes tirages). */
  reset () { this.state = this.seed; return this; }

  /** Flottant dans [0,1). Algorithme mulberry32 : rapide, bonne distribution. */
  next () {
    this.state = (this.state + 0x6D2B79F5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Flottant dans [min, max). */
  range (min, max) { return min + this.next() * (max - min); }

  /** Entier dans [min, max] (bornes incluses). */
  int (min, max) { return Math.floor(this.range(min, max + 1)); }

  /** true avec la probabilité p (0..1). */
  chance (p) { return this.next() < p; }

  /** Élément au hasard dans un tableau. */
  pick (arr) { return arr[Math.floor(this.next() * arr.length)]; }

  /** Tirage pondéré : items = [{weight, ...}] ou via une fonction d'accès. */
  weighted (items, weightFn = (o) => o.weight ?? 1) {
    let total = 0;
    for (const it of items) total += weightFn(it);
    if (total <= 0) return items[0];
    let r = this.next() * total;
    for (const it of items) {
      r -= weightFn(it);
      if (r <= 0) return it;
    }
    return items[items.length - 1];
  }

  /** Mélange en place (Fisher-Yates), déterministe. */
  shuffle (arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
}

/** Graine stable pour un niveau donné : mêmes entrées => même village.
 *  Les constantes premières évitent les collisions entre routes/niveaux. */
export function levelSeed (routeId, level, ngPlus = 0) {
  let h = 2166136261 >>> 0; // FNV-1a
  const str = `${routeId}|${level}|${ngPlus}`;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export default RNG;
