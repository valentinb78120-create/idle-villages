/* =============================================================================
 *  Stats.js — Bloc de stats complet "façon League of Legends" + calcul de dégâts
 * =============================================================================
 *  GUIDE
 *  Toutes les entités du jeu (troupes, héros, défenseurs, tours) utilisent le
 *  MEME bloc de stats. Deux familles :
 *
 *   A) SCALANTES (infini)  : hp, ad, ap
 *      Multipliées par le niveau d'amélioration et par refPower(niveau).
 *      Dans le moteur, ce sont des flottants "relatifs" (voir balance.js).
 *
 *   B) BORNEES (caps LoL)  : armor, mr, critChance, critDamage, lifesteal,
 *      omnivamp, attackSpeed, abilityHaste, armorPen, magicPen, moveSpeed.
 *      Elles ne dépendent JAMAIS du niveau ; elles sont écrêtées par STAT_CAPS.
 *
 *  ORDRE D'APPLICATION DES BONUS (important pour l'équilibrage)
 *      1. stats de base de l'unité (units.js)
 *      2. x niveau d'amélioration + étoiles (multiplicatif sur hp/ad/ap)
 *      3. + équipement et items du héros (héros uniquement)
 *      4. + améliorations globales (toute l'armée)
 *      5. écrêtage final par STAT_CAPS
 *  (Les compétences actives des héros s'appliquent en plus PENDANT le combat,
 *   temporairement — voir Combat.js, pas ici : ce sont des buffs à durée.)
 * ========================================================================== */

import { STAT_CAPS, Balance } from '../config/balance.js';

/** Valeurs par défaut d'un bloc de stats : tout ce qui n'est pas défini dans
 *  units.js prend ces valeurs. Sert aussi de documentation des champs. */
export const DEFAULT_STATS = {
  // --- scalantes -----------------------------------------------------------
  hp: 100,            // points de vie (relatifs : 1.0 = un défenseur standard)
  ad: 0,              // dégâts physiques par attaque
  ap: 0,              // dégâts magiques par attaque
  // --- bornées -------------------------------------------------------------
  armor: 0,           // réduction physique via armor/(armor+100)
  mr: 0,              // idem magique
  critChance: 0,      // 0..1
  critDamage: 1.75,   // multiplicateur sur un critique (base LoL)
  lifesteal: 0,       // 0..1, sur dégâts physiques
  omnivamp: 0,        // 0..1, sur tous les dégâts
  attackSpeed: 1.0,   // attaques par seconde
  abilityHaste: 0,    // accélération de compétence (prévu pour les sorts)
  armorPen: 0,        // 0..1, pénétration d'armure en %
  armorPenFlat: 0,    // points d'armure ignorés
  magicPen: 0,        // 0..1
  magicPenFlat: 0,
  moveSpeed: 2.5,     // cases/seconde
  tenacity: 0,        // réduction de CC (réservé)
  regen: 0,           // fraction des PV max régénérée par seconde
  // --- non-stats (comportement) --------------------------------------------
  range: 1,           // portée en cases
  splash: 0,          // rayon des dégâts de zone en cases
  buildingDamageMult: 1, // multiplicateur de dégâts contre les bâtiments
};

/** Crée un bloc de stats complet depuis une définition partielle (units.js). */
export function makeStats (def = {}) {
  const s = { ...DEFAULT_STATS };
  for (const k of Object.keys(DEFAULT_STATS)) {
    if (def[k] !== undefined) s[k] = def[k];
  }
  return s;
}

/** Applique des bonus en POURCENTAGE aux stats scalantes et à la vitesse.
 *  mods : { hpPct, adPct, apPct, attackSpeedPct, moveSpeedPct } (0.10 = +10%) */
export function applyPercent (stats, mods = {}) {
  if (mods.hpPct) stats.hp *= 1 + mods.hpPct;
  if (mods.adPct) stats.ad *= 1 + mods.adPct;
  if (mods.apPct) stats.ap *= 1 + mods.apPct;
  if (mods.attackSpeedPct) stats.attackSpeed *= 1 + mods.attackSpeedPct;
  if (mods.moveSpeedPct) stats.moveSpeed *= 1 + mods.moveSpeedPct;
  return stats;
}

/** Applique des bonus PLATS (stats bornées).
 *  mods : { armor, mr, critChance, critDamage, lifesteal, omnivamp,
 *           attackSpeed, abilityHaste, armorPen, magicPen, moveSpeed, ... }
 *  Note : `attackSpeed` en plat est traité comme un pourcentage additif de la
 *  vitesse de base, exactement comme en LoL (+12% AS = +0.12 * base). */
export function applyFlat (stats, mods = {}, baseAttackSpeed = null) {
  const baseAS = baseAttackSpeed ?? stats.attackSpeed;
  for (const [k, v] of Object.entries(mods)) {
    if (v === 0 || v === undefined) continue;
    switch (k) {
      case 'attackSpeed': stats.attackSpeed += baseAS * v; break; // additif en %
      case 'hpPct': case 'adPct': case 'apPct':
      case 'attackSpeedPct': case 'moveSpeedPct':
        break; // gérés par applyPercent
      default:
        if (stats[k] !== undefined) stats[k] += v;
    }
  }
  return stats;
}

/** Applique un bloc de modificateurs "façon compétence de héros" à des stats.
 *  Convention (units.js, champ `mods` d'une compétence) : les clés en clair
 *  (hp, ad, ap, attackSpeed, moveSpeed) sont des POURCENTAGES ; les clés
 *  suffixées "Flat" sont des valeurs plates. */
export function applyMods (stats, mods = {}) {
  applyPercent(stats, {
    hpPct: mods.hp, adPct: mods.ad, apPct: mods.ap,
    attackSpeedPct: mods.attackSpeed, moveSpeedPct: mods.moveSpeed,
  });
  applyFlat(stats, {
    armor: mods.armorFlat, mr: mods.mrFlat,
    lifesteal: mods.lifestealFlat, omnivamp: mods.omnivampFlat,
    critChance: mods.critChanceFlat, abilityHaste: mods.abilityHasteFlat,
    armorPen: mods.armorPenFlat, magicPen: mods.magicPenFlat,
  });
  return stats;
}

/** Ecrête toutes les stats bornées (dernière étape obligatoire).
 *  C'est ici que se matérialise la règle "seuls PV et dégâts scalent". */
export function clampStats (stats) {
  stats.armor        = Math.min(stats.armor, STAT_CAPS.armor);
  stats.mr           = Math.min(stats.mr, STAT_CAPS.magicResist);
  stats.critChance   = Math.min(stats.critChance, STAT_CAPS.critChance);
  stats.critDamage   = Math.min(stats.critDamage, STAT_CAPS.critDamage);
  stats.lifesteal    = Math.min(stats.lifesteal, STAT_CAPS.lifesteal);
  stats.omnivamp     = Math.min(stats.omnivamp, STAT_CAPS.omnivamp);
  stats.attackSpeed  = Math.min(stats.attackSpeed, STAT_CAPS.attackSpeed);
  stats.abilityHaste = Math.min(stats.abilityHaste, STAT_CAPS.abilityHaste);
  stats.armorPen     = Math.min(stats.armorPen, STAT_CAPS.armorPen);
  stats.magicPen     = Math.min(stats.magicPen, STAT_CAPS.magicPen);
  stats.moveSpeed    = Math.min(stats.moveSpeed, STAT_CAPS.moveSpeed);
  stats.tenacity     = Math.min(stats.tenacity, STAT_CAPS.tenacity);
  // Garde-fous : jamais de valeur négative.
  for (const k of ['hp', 'ad', 'ap', 'armor', 'mr', 'attackSpeed', 'moveSpeed']) {
    if (stats[k] < 0) stats[k] = 0;
  }
  return stats;
}

/** Calcule les dégâts d'une attaque.
 *  @param {object} atk   stats de l'attaquant
 *  @param {object} def   stats du défenseur
 *  @param {object} opts  { isBuilding, rng, critRoll }
 *  @returns {{ total:number, physical:number, magical:number, crit:boolean }}
 *
 *  Détail du calcul (identique à LoL, hors formules de sorts) :
 *    1. dégâts bruts = ad (+ crit) et ap
 *    2. pénétration % puis plate appliquées à l'armure/RM de la cible
 *    3. réduction = resist/(resist+100)
 *    4. multiplicateur anti-bâtiment si la cible est un bâtiment */
export function computeDamage (atk, def, opts = {}) {
  const roll = opts.critRoll ?? Math.random();
  const crit = atk.critChance > 0 && roll < atk.critChance;
  const critMult = crit ? atk.critDamage : 1;

  const physRaw = atk.ad * critMult;
  const magRaw = atk.ap * (crit ? 1 + (atk.critDamage - 1) * 0.5 : 1); // les crits magiques comptent moitié

  const physMult = Balance.damageMultiplier(def.armor, atk.armorPen, atk.armorPenFlat);
  const magMult = Balance.damageMultiplier(def.mr, atk.magicPen, atk.magicPenFlat);

  let physical = physRaw * physMult;
  let magical = magRaw * magMult;

  if (opts.isBuilding && atk.buildingDamageMult !== 1) {
    physical *= atk.buildingDamageMult;
    magical *= atk.buildingDamageMult;
  }

  return { total: physical + magical, physical, magical, crit };
}

/** DPS théorique d'un bloc de stats face à une cible sans résistances.
 *  Sert à l'affichage (fiche d'unité, puissance d'armée) et à l'équilibrage. */
export function rawDps (stats) {
  const critFactor = 1 + stats.critChance * (stats.critDamage - 1);
  return (stats.ad * critFactor + stats.ap) * stats.attackSpeed;
}
