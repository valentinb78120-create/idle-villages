/* =============================================================================
 *  balance.js — Coeur de l'équilibrage (courbes, formules, caps)
 * =============================================================================
 *  GUIDE DE LECTURE
 *  ----------------
 *  1) PRINCIPE DE SCALING (spec V1)
 *     - Seuls les PV et les dégâts (AD/AP) scalent à l'infini.
 *     - Toutes les autres stats (armure, RM, crit, vol de vie, vitesse d'attaque,
 *       pénétration...) restent BORNEES, façon LoL : voir STAT_CAPS.
 *     - Réduction universelle, indépendante du niveau :
 *          reduction% = stat / (stat + 100)
 *       => 100 armure = 50%, 300 armure = 75%, peu importe le niveau du joueur.
 *
 *  2) ASTUCE DE PERF : LA "PUISSANCE DE REFERENCE"
 *     Au niveau 700, les PV valent 10^45. Simuler un combat avec des BigNum à
 *     20 ticks/s serait lent. On divise donc TOUT par refPower(niveau) :
 *          PV relatifs = PV réels / refPower
 *     Un défenseur "à niveau" a donc ~1.0 PV relatif quel que soit le niveau, et
 *     le combat tourne en flottants classiques. Les BigNum ne servent plus que
 *     pour l'affichage et les monnaies. Voir Combat.js.
 *
 *  3) AUTO-EQUILIBRAGE
 *     La même constante POWER_GROWTH pilote : la montée des ennemis, la montée
 *     des troupes du joueur, le coût des améliorations et les récompenses.
 *     Résultat : un joueur qui dépense tout son or reste "à niveau" tout seul.
 *     Si tu changes POWER_GROWTH, tout le jeu suit — c'est le bouton principal.
 * ========================================================================== */

import { BN } from '../core/BigNum.js';

// ---------------------------------------------------------------------------
//  CONSTANTES MAITRESSES
// ---------------------------------------------------------------------------

/** Croissance de puissance par niveau (PV et dégâts, ennemis ET joueur).
 *  1.135 = +13.5% par niveau. Sur 1000 niveaux : 1.135^999 ≈ 10^55.
 *  Baisser => progression plus lente et nombres plus petits.
 *  Monter  => nombres délirants plus vite (plus "cookie clicker"). */
export const POWER_GROWTH = 1.135;

/** Puissance de référence au niveau 1 (avant tout multiplicateur).
 *  Sert d'unité de mesure : c'est le "1.0" du combat au niveau 1. */
export const REF_BASE = 100;

/** Nombre de niveaux par palier majeur (spec : saut fort tous les 50). */
export const TIER_SIZE = 50;

/** Multiplicateur de puissance appliqué EN PLUS à chaque nouveau palier de 50.
 *  C'est le "mur" qui force le joueur à améliorer son armée avant de continuer.
 *  2.2 = il faut environ 6 niveaux d'améliorations d'avance pour passer. */
export const TIER_JUMP = 2.2;

/** Nombre total de niveaux avant le NG+ (spec : 1000). */
export const MAX_LEVEL = 1000;

/** Inflation des nombres à chaque NG+ : les ennemis ET le joueur sont
 *  multipliés par NG_SCALE^n. Change l'ordre de grandeur affiché sans casser
 *  l'équilibrage relatif (c'est l'effet "duodécillions" voulu par la spec). */
export const NG_SCALE = 1e6;

/** Bonus de puissance PERMANENT et réel apporté par chaque NG+ (au-delà de
 *  l'inflation cosmétique) : +30% de puissance du joueur par NG+.
 *  C'est la vraie récompense : chaque run devient plus rapide que la précédente. */
export const NG_PERMANENT_BONUS = 0.30;

// ---------------------------------------------------------------------------
//  PLAFONDS DES STATS NON-SCALANTES (façon LoL)
// ---------------------------------------------------------------------------
/** Toute stat listée ici est bornée, même au niveau 30000. Les valeurs sont
 *  dans l'unité "LoL" : l'armure passe dans reduction() ci-dessous, les
 *  pourcentages sont en 0..1 (0.6 = 60%). */
export const STAT_CAPS = {
  armor:          500,  // 500 => 83% de réduction physique (cap dur)
  magicResist:    500,  // idem côté magique
  critChance:     1.0,  // 100% de coups critiques
  critDamage:     3.0,  // x3.0 sur un critique (base 1.75, voir units.js)
  lifesteal:      0.6,  // 60% des dégâts physiques rendus en PV
  omnivamp:       0.4,  // 40% de TOUS les dégâts rendus en PV
  attackSpeed:    2.5,  // 2.5 attaques/seconde (cap façon LoL)
  abilityHaste:   500,  // => 83% de réduction de cooldown (même formule)
  armorPen:       0.6,  // 60% de pénétration d'armure en %
  magicPen:       0.6,  // idem magique
  moveSpeed:      6.0,  // cases/seconde (au-delà, les unités traversent les murs)
  tenacity:       0.5,  // 50% de réduction des CC (prévu, peu utilisé en V1)
};

// ---------------------------------------------------------------------------
//  FORMULES
// ---------------------------------------------------------------------------

export const Balance = {

  /** Index de palier (0 pour les niveaux 1-50, 1 pour 51-100, ... 19 pour 951-1000). */
  tierOf (level) {
    return Math.floor((level - 1) / TIER_SIZE);
  },

  /** Puissance de référence d'un niveau, en BigNum.
   *  C'est l'unité de mesure du combat : un défenseur standard "à niveau"
   *  possède 1.0 x refPower en PV.
   *  @param {number} level    niveau de la route (1..1000)
   *  @param {number} ngPlus   nombre de NG+ effectués (0 au premier run) */
  refPower (level, ngPlus = 0) {
    const growth = BN(POWER_GROWTH).pow(level - 1);          // croissance continue
    const tiers = BN(TIER_JUMP).pow(this.tierOf(level));     // sauts tous les 50
    const ng = BN(NG_SCALE).pow(ngPlus);                     // inflation NG+
    return BN(REF_BASE).mul(growth).mul(tiers).mul(ng);
  },

  /** Multiplicateur de puissance permanent du joueur lié aux NG+.
   *  Contient l'inflation (pour rester à parité) + le vrai bonus cumulé. */
  ngPlayerMultiplier (ngPlus = 0) {
    const inflation = BN(NG_SCALE).pow(ngPlus);
    const bonus = Math.pow(1 + NG_PERMANENT_BONUS, ngPlus);
    return inflation.mulNum(bonus);
  },

  /** Réduction de dégâts universelle : stat/(stat+100).
   *  Indépendante du niveau => 300 armure = 75% de réduction pour toujours. */
  reduction (stat) {
    const s = Math.max(0, stat);
    return s / (s + 100);
  },

  /** Applique la pénétration puis la réduction, et renvoie le multiplicateur
   *  de dégâts final (1.0 = aucun dégât bloqué).
   *  Ordre façon LoL : pénétration en % d'abord, puis pénétration plate.
   *  @param {number} resist   armure ou RM de la cible
   *  @param {number} pctPen   0..1 (0.3 = 30% de l'armure ignorée)
   *  @param {number} flatPen  points d'armure ignorés (après le %) */
  damageMultiplier (resist, pctPen = 0, flatPen = 0) {
    const effective = Math.max(0, resist * (1 - pctPen) - flatPen);
    return 1 - this.reduction(effective);
  },

  /** Réduction de cooldown depuis l'accélération de compétence (même formule). */
  haste (abilityHaste) {
    return this.reduction(abilityHaste); // 100 haste => 50% de CD en moins
  },

  // ------------------------------------------------------------- PROGRESSION

  /** Multiplicateur de puissance d'une unité selon son niveau d'amélioration.
   *  Niveau 1 => x1. Même croissance que les ennemis : dépenser son or suffit
   *  à rester à niveau (voir le guide en haut du fichier). */
  unitLevelMultiplier (unitLevel) {
    return BN(POWER_GROWTH).pow(unitLevel - 1);
  },

  /** Coût en or pour passer une unité du niveau L au niveau L+1.
   *  IMPORTANT : la courbe de coût utilise EXACTEMENT POWER_GROWTH, la même
   *  que la puissance et que les récompenses. C'est ce qui rend le jeu
   *  auto-équilibré : le nombre d'améliorations achetables par victoire reste
   *  constant du niveau 1 au niveau 1000.
   *  costFactor : surcoût par unité (les légendaires coûtent plus cher). */
  unitUpgradeCost (unitLevel, costFactor = 1) {
    return BN(25 * costFactor).mul(BN(POWER_GROWTH).pow(unitLevel - 1));
  },

  /** Récompense de base d'un niveau (avant bonus de route et multiplicateurs).
   *
   *  POURQUOI INDEXER SUR refPower (sauts de palier COMPRIS) ?
   *  Pour rester "à niveau" au palier t, il faut environ +6.2 niveaux
   *  d'amélioration par palier (car 1.135^6.2 = 2.2 = TIER_JUMP). Le coût d'une
   *  amélioration à ce niveau contient donc déjà le facteur 2.2^t... exactement
   *  comme la récompense. Les deux facteurs s'annulent :
   *      récompense / coût = 1.6 x refPower / (25 x refPower) = 6.4
   *  => le joueur peut acheter ~6 améliorations par victoire, du niveau 1 au
   *     niveau 1000, sans jamais décrocher. C'est ça, l'auto-équilibrage.
   *
   *  Le "mur" tous les 50 niveaux existe quand même : au passage du palier, la
   *  difficulté fait x2.2 d'un coup alors que les améliorations, elles, doivent
   *  être achetées une par une => quelques batailles de farm à chaque palier.
   *  (Vérifié par tools/simulate.js : ~5 à 10 batailles par palier.)
   *
   *  Monter le 1.6 = progression plus rapide (moins de farm). */
  levelReward (level, ngPlus = 0) {
    return this.refPower(level, ngPlus).mulNum(2.2);
  },

  /** Coût d'une amélioration globale (taille d'armée, stats d'armée...).
   *  @param growth croissance par rang, définie par amélioration dans economy.js.
   *  ATTENTION : une croissance trop forte (>1.3) fait plafonner l'amélioration
   *  très vite — c'est voulu pour les bonus de confort, mais surtout PAS pour la
   *  taille d'armée, qui doit suivre la croissance des garnisons ennemies
   *  jusqu'au niveau 1000 (vérifié dans tools/simulate.js). */
  globalUpgradeCost (rank, baseCost, growth = 1.25) {
    return BN(baseCost).mul(BN(growth).pow(rank));
  },

  // ---------------------------------------------------------------- COMBAT

  /** Convertit une stat BigNum (PV ou dégâts) en flottant relatif utilisable
   *  par le moteur de combat. Voir le point 2) du guide en haut.
   *  @param {BigNum} value  valeur réelle (PV, AD, AP...)
   *  @param {BigNum} ref    refPower du niveau joué */
  relativePower (value, ref) {
    return value.ratio(ref);
  },

  /** Multiplicateur de difficulté interne d'un palier : les défenses gagnent
   *  aussi en NOMBRE et en variété tous les 50 niveaux (voir LevelGen.js).
   *  Renvoie une valeur douce 1.0 -> 2.6 sur les 20 paliers, utilisée pour
   *  augmenter le nombre de défenseurs sans faire exploser les PV. */
  tierDensity (level) {
    return 1 + this.tierOf(level) * 0.045;
  },

  /** Progression à l'intérieur d'un palier, 0..1. Utilisée par le générateur
   *  pour faire varier le layout (plus de murs / tours vers la fin du palier). */
  tierProgress (level) {
    return ((level - 1) % TIER_SIZE) / (TIER_SIZE - 1);
  },
};

export default Balance;
