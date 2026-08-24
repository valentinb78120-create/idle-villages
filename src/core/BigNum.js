/* =============================================================================
 *  BigNum.js — Grands nombres (façon break_infinity.js, version maison)
 * =============================================================================
 *  POURQUOI ?
 *  Un `number` JS est exact jusqu'à 2^53 (~9e15) et sature à 1.8e308 (Infinity).
 *  Le jeu vise le niveau 1000 + NG+ infini => on dépasse largement. On stocke
 *  donc les nombres en notation scientifique : valeur = mantisse * 10^exposant.
 *
 *  REPRESENTATION INTERNE
 *    m : mantisse, toujours normalisée dans [1, 10)  (ou 0 si la valeur est 0)
 *    e : exposant entier (peut monter à des millions sans problème)
 *
 *  REGLE DE PERF (importante, lire aussi balance.js)
 *  ------------------------------------------------
 *  Le moteur de combat NE manipule PAS de BigNum : il travaille en flottants
 *  "relatifs" (voir Balance.relativePower). Les BigNum servent uniquement pour
 *  les monnaies, les récompenses et l'AFFICHAGE des PV/dégâts.
 *  => zéro allocation BigNum dans la boucle de jeu à 60 fps.
 *
 *  UTILISATION
 *    const a = BN(1e30);             // depuis un number
 *    const b = BigNum.fromME(2, 45); // 2e45
 *    a.mul(b).add(BN(5)).toString()
 * ========================================================================== */

/** Noms d'échelle courte (short scale, style Cookie Clicker / anglo-saxon).
 *  Index = exposant / 3. Ex: index 4 => 10^12 => "T" (trillion).
 *  Convention classique des idle games ; donne bien les "duodécillions" voulus. */
const SCALE_NAMES = [
  '', 'K', 'M', 'B', 'T',                                                    // 10^0 -> 10^12
  'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No',                                        // quadrillion -> nonillion
  'Dc', 'UDc', 'DDc', 'TDc', 'QaDc', 'QiDc', 'SxDc', 'SpDc', 'OcDc', 'NoDc', // décillion -> nonadécillion
  'Vg', 'UVg', 'DVg', 'TVg', 'QaVg', 'QiVg', 'SxVg', 'SpVg', 'OcVg', 'NoVg', // vigintillion -> ...
  'Tg', 'UTg', 'DTg', 'TTg', 'QaTg', 'QiTg', 'SxTg', 'SpTg', 'OcTg', 'NoTg', // trigintillion -> ...
];

/** Au-delà de cet exposant on bascule en notation scientifique pure (1.23e174). */
const MAX_NAMED_EXPONENT = SCALE_NAMES.length * 3;

export class BigNum {
  /** Ne pas appeler directement : passer par BN() ou BigNum.fromME(). */
  constructor (m = 0, e = 0) {
    this.m = m; // mantisse
    this.e = e; // exposant
  }

  // ---------------------------------------------------------------- création

  /** Construit depuis mantisse + exposant bruts, puis normalise. */
  static fromME (m, e) { return new BigNum(m, e).normalize(); }

  /** Construit depuis un number JS classique (0, négatif, 1e300... acceptés). */
  static fromNumber (n) {
    if (n === 0 || !isFinite(n)) return new BigNum(0, 0);
    const e = Math.floor(Math.log10(Math.abs(n)));
    const m = n / Math.pow(10, e);
    return new BigNum(m, e).normalize();
  }

  /** Reconstruit depuis un objet de sauvegarde {m, e} (ou un number legacy). */
  static fromJSON (o) {
    if (o == null) return new BigNum(0, 0);
    if (typeof o === 'number') return BigNum.fromNumber(o);
    return new BigNum(o.m ?? 0, o.e ?? 0);
  }

  clone () { return new BigNum(this.m, this.e); }

  // ------------------------------------------------------------ normalisation

  /** Ramène la mantisse dans [1,10). Appelée après chaque opération. */
  normalize () {
    // NaN est traité à part et signalé bruyamment : un calcul qui produit NaN
    // (multiplication par `undefined`, division par zéro...) cache un VRAI
    // bug quelque part en amont. Le confondre silencieusement avec 0 — ce que
    // faisait `!isFinite(this.m)` avant, puisque isFinite(NaN) est aussi
    // false — a rendu un bug de migration de sauvegarde invisible pendant
    // toute une session (voir [BUG-12] dans docs/BUGS.md : un héros avec un
    // champ manquant affichait 0 PV / 0 DPS sans la moindre erreur console).
    // Le comportement final reste identique (on retombe sur 0, le jeu ne
    // plante pas) mais le problème devient visible au lieu de disparaître.
    if (Number.isNaN(this.m)) {
      console.error('[BigNum] NaN produit par un calcul — vérifie l\'appelant.', new Error().stack);
      this.m = 0; this.e = 0; return this;
    }
    if (this.m === 0 || !isFinite(this.m)) { this.m = 0; this.e = 0; return this; }
    const sign = this.m < 0 ? -1 : 1;
    let abs = Math.abs(this.m);
    const shift = Math.floor(Math.log10(abs));
    if (shift !== 0) {
      abs /= Math.pow(10, shift);
      this.e += shift;
    }
    // Garde-fous anti dérive numérique (log10 flottant n'est pas exact).
    if (abs >= 10) { abs /= 10; this.e += 1; }
    if (abs < 1) { abs *= 10; this.e -= 1; }
    this.m = sign * abs;
    return this;
  }

  // -------------------------------------------------------------- arithmétique

  add (other) {
    const o = toBN(other);
    if (this.m === 0) return o.clone();
    if (o.m === 0) return this.clone();
    // Ecart de +15 ordres de grandeur => le petit terme passe sous la précision
    // d'un double : on le jette (gain de perf, zéro impact visible).
    const de = this.e - o.e;
    if (de > 15) return this.clone();
    if (de < -15) return o.clone();
    if (de >= 0) return BigNum.fromME(this.m + o.m / Math.pow(10, de), this.e);
    return BigNum.fromME(o.m + this.m / Math.pow(10, -de), o.e);
  }

  sub (other) { const o = toBN(other); return this.add(new BigNum(-o.m, o.e)); }

  mul (other) { const o = toBN(other); return BigNum.fromME(this.m * o.m, this.e + o.e); }

  div (other) {
    const o = toBN(other);
    if (o.m === 0) return new BigNum(0, 0); // div par 0 => 0 (jamais de NaN en jeu)
    return BigNum.fromME(this.m / o.m, this.e - o.e);
  }

  /** Multiplication rapide par un float (évite de construire un BigNum). */
  mulNum (n) { return BigNum.fromME(this.m * n, this.e); }

  /** Puissance par un exposant *number* (ex: growth^level, avec level = 1000+). */
  pow (n) {
    if (this.m === 0) return new BigNum(0, 0);
    const l = n * this.log10(); // log10(x^n) = n*log10(x) : exact même si n est énorme
    const e = Math.floor(l);
    return BigNum.fromME(Math.pow(10, l - e), e);
  }

  /** log10 de la valeur (utile pour courbes et barres de progression). */
  log10 () { return this.m === 0 ? -Infinity : Math.log10(Math.abs(this.m)) + this.e; }

  // -------------------------------------------------------------- comparaison

  /** -1 si this < other, 0 si égal, 1 si this > other. */
  cmp (other) {
    const o = toBN(other);
    if (this.m === 0 && o.m === 0) return 0;
    if (this.m === 0) return o.m > 0 ? -1 : 1;
    if (o.m === 0) return this.m > 0 ? 1 : -1;
    const s1 = Math.sign(this.m), s2 = Math.sign(o.m);
    if (s1 !== s2) return s1 < s2 ? -1 : 1;
    if (this.e !== o.e) return (this.e < o.e) === (s1 > 0) ? -1 : 1;
    if (this.m === o.m) return 0;
    return (this.m < o.m) === (s1 > 0) ? -1 : 1;
  }

  gte (o) { return this.cmp(o) >= 0; }
  gt  (o) { return this.cmp(o) >  0; }
  lte (o) { return this.cmp(o) <= 0; }
  lt  (o) { return this.cmp(o) <  0; }
  eq  (o) { return this.cmp(o) === 0; }
  isZero () { return this.m === 0; }

  // ------------------------------------------------------------------ sorties

  /** Reconvertit en number JS. Renvoie Infinity au-delà de 1.8e308 (à éviter). */
  toNumber () { return this.m === 0 ? 0 : this.m * Math.pow(10, this.e); }

  /** Ratio this/other en float — sûr même si les deux valeurs sont énormes.
   *  C'est LA fonction qui permet au combat de rester en flottants. */
  ratio (other) {
    const o = toBN(other);
    if (o.m === 0) return Infinity;
    const l = this.log10() - o.log10();
    if (l > 300) return Infinity;
    if (l < -300) return 0;
    return Math.pow(10, l);
  }

  /** Affichage joueur : "1.23M", "4.56Vg", "1.23e412". */
  toString () {
    if (this.m === 0) return '0';
    const sign = this.m < 0 ? '-' : '';
    const abs = Math.abs(this.m);
    if (this.e < 3) {
      const v = abs * Math.pow(10, this.e);
      return sign + (v >= 100 ? Math.floor(v).toString() : v.toFixed(v < 10 ? 1 : 0));
    }
    if (this.e >= MAX_NAMED_EXPONENT) return sign + abs.toFixed(2) + 'e' + this.e;
    const tier = Math.floor(this.e / 3);          // palier de 1000
    const shown = abs * Math.pow(10, this.e % 3); // mantisse ramenée dans [1,1000)
    const dec = shown < 10 ? 2 : shown < 100 ? 1 : 0;
    return sign + shown.toFixed(dec) + SCALE_NAMES[tier];
  }

  toJSON () { return { m: this.m, e: this.e }; }
}

/** Convertit n'importe quoi (number | BigNum | {m,e}) en BigNum. */
function toBN (v) {
  if (v instanceof BigNum) return v;
  if (typeof v === 'number') return BigNum.fromNumber(v);
  return BigNum.fromJSON(v);
}

/** Raccourci de construction : BN(1e12), BN(autreBigNum). */
export function BN (v) { return toBN(v).clone(); }

/** Constantes pratiques — ne jamais muter (toute opération renvoie un nouvel objet). */
export const BN_ZERO = new BigNum(0, 0);
export const BN_ONE = new BigNum(1, 0);

export default BigNum;
