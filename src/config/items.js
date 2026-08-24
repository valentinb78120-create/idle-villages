/* =============================================================================
 *  items.js — Équipement du héros : 2 couches distinctes, 10 slots au total
 * =============================================================================
 *  GUIDE
 *  Couche 1 — EQUIPEMENT (5 slots, style Fort King God)
 *    Arme, Amulette, Anneau, Bracelet, Cape. Pièces obtenues à la forge/gacha
 *    (monnaie : Matos). Stats brutes, améliorables pièce par pièce (niveau).
 *    Une pièce est générée aléatoirement : rareté + stats tirées dans un pool.
 *
 *  Couche 2 — ITEMS (5 slots, style League of Legends)
 *    Items craftés (Or + Matos) à partir d'items de base. Effets passifs.
 *    V1 : items de base simplifiés + une poignée d'items complets. Pas de
 *    portage complet de l'arbre LoL (voir docs/ROADMAP.md).
 *
 *  RAPPEL SCALING (balance.js)
 *    Les stats en pourcentage (adPct, apPct, hpPct) multiplient des valeurs qui
 *    scalent à l'infini => elles restent puissantes à tous les niveaux.
 *    Les stats plates (armor, mr, crit, lifesteal...) sont bornées par
 *    STAT_CAPS => elles perdent en importance relative mais ne cassent jamais
 *    l'équilibrage, exactement comme prévu dans la spec.
 * ========================================================================== */

// ---------------------------------------------------------------------------
//  COUCHE 1 — EQUIPEMENT (5 slots)
// ---------------------------------------------------------------------------
export const GEAR_SLOTS = [
  { id: 'weapon',   name: 'Arme',     icon: '🗡️', desc: 'Le plus gros porteur de dégâts. Sa taille visuelle grandit avec le niveau.' },
  { id: 'amulet',   name: 'Amulette', icon: '📿', desc: 'Orientée magie et survie.' },
  { id: 'ring',     name: 'Anneau',   icon: '💍', desc: 'Stats offensives fines (crit, pénétration).' },
  { id: 'bracelet', name: 'Bracelet', icon: '⌚', desc: 'Vitesse d\'attaque et accélération de compétence.' },
  { id: 'cloak',    name: 'Cape',     icon: '🧥', desc: 'Défenses : armure, résistance magique, PV.' },
];

/** Pool de stats tirables par slot, avec la valeur de base au rang 1.
 *  Le tirage prend 1 stat principale + (rareté-1) stats secondaires.
 *  Les valeurs sont multipliées par RARITIES[x].power et par le niveau de la
 *  pièce (voir GEAR_UPGRADE). */
export const GEAR_STAT_POOL = {
  weapon:   { main: { adPct: 0.12 }, sub: { apPct: 0.10, critChance: 0.05, critDamage: 0.15, armorPen: 0.05, attackSpeed: 0.08, lifesteal: 0.05 } },
  amulet:   { main: { apPct: 0.12 }, sub: { hpPct: 0.10, mr: 25, magicPen: 0.05, abilityHaste: 15, omnivamp: 0.04 } },
  ring:     { main: { critChance: 0.08 }, sub: { critDamage: 0.20, adPct: 0.08, apPct: 0.08, armorPen: 0.06, magicPen: 0.06 } },
  bracelet: { main: { attackSpeed: 0.12 }, sub: { abilityHaste: 20, moveSpeed: 0.30, critChance: 0.04, adPct: 0.06 } },
  cloak:    { main: { hpPct: 0.12 }, sub: { armor: 30, mr: 30, omnivamp: 0.04, moveSpeed: 0.20 } },
};

/** Amélioration d'une pièce d'équipement (payée en Matos). */
export const GEAR_UPGRADE = {
  /** Multiplicateur de stats par niveau : niveau 1 = x1, niveau 10 = x2.35. */
  statPerLevel: 0.15,
  /** Niveau maximum d'une pièce. */
  maxLevel: 50,
  /** Coût du niveau L : baseCost x growth^L x récompense-matos du niveau courant. */
  baseCost: 1.5,
  costGrowth: 1.22,
};

/** Noms générés pour les pièces (préfixe selon rareté + nom de slot). */
export const GEAR_PREFIXES = {
  common:    ['Rouillé', 'Simple', 'Usé', 'Grossier'],
  rare:      ['Affûté', 'Runique', 'Renforcé', 'Sombre'],
  epic:      ['Maudit', 'Infernal', 'Spectral', 'Sanglant'],
  legendary: ['Cataclysmique', 'Primordial', 'Abyssal', 'Éternel'],
};

// ---------------------------------------------------------------------------
//  COUCHE 2 — ITEMS (5 slots, style LoL)
// ---------------------------------------------------------------------------
/** tier      1 = composant de base, 2 = item complet, 3 = item légendaire
 *  stats     bonus appliqués au héros (mêmes clés que partout ailleurs)
 *  passive   effet spécial géré par Combat.js (voir la liste des id gérés)
 *  buildsFrom  ids des items consommés au craft (ils disparaissent de l'inventaire)
 *  cost      coût de craft { gold, gear } en multiples de la récompense du niveau
 *
 *  PASSIFS GERES PAR LE MOTEUR (Combat.js) :
 *    burn_aura        dégâts magiques par seconde aux ennemis proches
 *    execute          +% de dégâts sur les cibles sous 35% de PV
 *    shield_once      absorbe un montant de dégâts une fois par combat
 *    cleave           transforme une partie des dégâts en dégâts de zone
 *    first_strike     +% de dégâts sur la première attaque contre une cible
 *    siege            +% de dégâts contre les bâtiments */
export const ITEMS = [
  // ---------------------------------------------------------------- tier 1
  { id: 'long_sword',   name: 'Épée longue',              tier: 1, icon: '🗡️', stats: { adPct: 0.08 },        cost: { gold: 1.5, gear: 0.5 }, desc: '+8% dégâts physiques.' },
  { id: 'amp_tome',     name: 'Tome d\'amplification',    tier: 1, icon: '📖', stats: { apPct: 0.08 },        cost: { gold: 1.5, gear: 0.5 }, desc: '+8% dégâts magiques.' },
  { id: 'ruby_crystal', name: 'Cristal de rubis',         tier: 1, icon: '🔴', stats: { hpPct: 0.10 },        cost: { gold: 1.5, gear: 0.5 }, desc: '+10% PV.' },
  { id: 'cloth_armor',  name: 'Armure de tissu',          tier: 1, icon: '🧵', stats: { armor: 25 },          cost: { gold: 1.2, gear: 0.6 }, desc: '+25 armure.' },
  { id: 'null_mantle',  name: 'Cape de négation',         tier: 1, icon: '🌀', stats: { mr: 25 },             cost: { gold: 1.2, gear: 0.6 }, desc: '+25 résistance magique.' },
  { id: 'dagger',       name: 'Dague',                    tier: 1, icon: '🔪', stats: { attackSpeed: 0.12 },  cost: { gold: 1.4, gear: 0.5 }, desc: '+12% vitesse d\'attaque.' },
  { id: 'brawler_glove',name: 'Gant de bagarreur',        tier: 1, icon: '🥊', stats: { critChance: 0.10 },   cost: { gold: 1.6, gear: 0.5 }, desc: '+10% de chances de critique.' },
  { id: 'vamp_scepter', name: 'Sceptre vampirique',       tier: 1, icon: '🩸', stats: { lifesteal: 0.08 },    cost: { gold: 1.8, gear: 0.6 }, desc: '+8% de vol de vie.' },
  { id: 'boots',        name: 'Bottes',                   tier: 1, icon: '👢', stats: { moveSpeed: 0.5 },     cost: { gold: 1.0, gear: 0.4 }, desc: '+0.5 case/s de vitesse.' },

  // ---------------------------------------------------------------- tier 2
  {
    id: 'infinity_edge', name: 'Lame d\'infini', tier: 2, icon: '⚔️',
    buildsFrom: ['long_sword', 'brawler_glove'],
    stats: { adPct: 0.25, critChance: 0.20, critDamage: 0.40 },
    cost: { gold: 8, gear: 2.5 },
    desc: '+25% AD, +20% crit, +40% dégâts critiques. L\'item AD de référence.',
  },
  {
    id: 'bloodthirster', name: 'Soif-de-sang', tier: 2, icon: '🧛',
    buildsFrom: ['long_sword', 'vamp_scepter'],
    stats: { adPct: 0.20, lifesteal: 0.18 },
    passive: { id: 'shield_once', amount: 0.25 }, // bouclier = 25% des PV max, 1x/combat
    cost: { gold: 8, gear: 2.5 },
    desc: '+20% AD, +18% vol de vie. Bouclier de 25% des PV une fois par combat.',
  },
  {
    id: 'rabadon', name: 'Coiffe de Rabadon', tier: 2, icon: '🎩',
    buildsFrom: ['amp_tome', 'amp_tome'],
    stats: { apPct: 0.45 },
    cost: { gold: 9, gear: 2.5 },
    desc: '+45% de dégâts magiques. Le multiplicateur AP par excellence.',
  },
  {
    id: 'void_staff', name: 'Bâton du Vide', tier: 2, icon: '🪄',
    buildsFrom: ['amp_tome', 'null_mantle'],
    stats: { apPct: 0.15, magicPen: 0.35 },
    cost: { gold: 7, gear: 3 },
    desc: '+15% AP et 35% de pénétration magique : perce les Paladins.',
  },
  {
    id: 'last_whisper', name: 'Dernier Souffle', tier: 2, icon: '🏹',
    buildsFrom: ['long_sword', 'dagger'],
    stats: { adPct: 0.12, armorPen: 0.35 },
    cost: { gold: 7, gear: 3 },
    desc: '+12% AD et 35% de pénétration d\'armure : perce les Nains et Chevaliers.',
  },
  {
    id: 'sunfire', name: 'Cuirasse solaire', tier: 2, icon: '☀️',
    buildsFrom: ['cloth_armor', 'ruby_crystal'],
    stats: { hpPct: 0.20, armor: 60 },
    passive: { id: 'burn_aura', dps: 0.06, radius: 2.5 }, // 6% des PV max du héros/s en zone
    cost: { gold: 7, gear: 3 },
    desc: '+20% PV, +60 armure. Brûle les ennemis proches en continu.',
  },
  {
    id: 'force_nature', name: 'Force de la Nature', tier: 2, icon: '🌿',
    buildsFrom: ['null_mantle', 'ruby_crystal'],
    stats: { hpPct: 0.25, mr: 70, moveSpeed: 0.4 },
    cost: { gold: 7, gear: 3 },
    desc: '+25% PV, +70 RM, +vitesse. Le mur anti-mages.',
  },
  {
    id: 'phantom_dancer', name: 'Danseur fantôme', tier: 2, icon: '💨',
    buildsFrom: ['dagger', 'brawler_glove'],
    stats: { attackSpeed: 0.35, critChance: 0.15, moveSpeed: 0.3 },
    cost: { gold: 7, gear: 2.5 },
    desc: '+35% vitesse d\'attaque, +15% crit, +vitesse de déplacement.',
  },
  {
    id: 'titanic_hydra', name: 'Hydre titanesque', tier: 2, icon: '🐉',
    buildsFrom: ['ruby_crystal', 'long_sword'],
    stats: { hpPct: 0.25, adPct: 0.12 },
    passive: { id: 'cleave', ratio: 0.5, radius: 2 }, // 50% des dégâts frappent en zone
    cost: { gold: 8, gear: 3 },
    desc: '+25% PV, +12% AD. Chaque attaque frappe aussi en zone (50%).',
  },

  // ---------------------------------------------------------------- tier 3
  {
    id: 'siege_hammer', name: 'Marteau de siège', tier: 3, icon: '🔨',
    buildsFrom: ['titanic_hydra', 'last_whisper'],
    stats: { adPct: 0.35, hpPct: 0.20, armorPen: 0.25 },
    passive: { id: 'siege', bonus: 1.5 }, // +150% de dégâts sur les bâtiments
    cost: { gold: 25, gear: 10 },
    desc: '+150% de dégâts aux bâtiments. Termine les villes en quelques coups.',
  },
  {
    id: 'executioner', name: 'Lame du bourreau', tier: 3, icon: '🪓',
    buildsFrom: ['infinity_edge', 'bloodthirster'],
    stats: { adPct: 0.40, critChance: 0.20, lifesteal: 0.15 },
    passive: { id: 'execute', threshold: 0.35, bonus: 0.75 }, // +75% sous 35% PV
    cost: { gold: 28, gear: 10 },
    desc: '+40% AD. +75% de dégâts sur les cibles sous 35% de PV.',
  },
  {
    id: 'void_crown', name: 'Couronne du Vide', tier: 3, icon: '👑',
    buildsFrom: ['rabadon', 'void_staff'],
    stats: { apPct: 0.60, magicPen: 0.45, abilityHaste: 40 },
    passive: { id: 'first_strike', bonus: 0.60 }, // +60% sur la 1re attaque d'une cible
    cost: { gold: 28, gear: 10 },
    desc: '+60% AP, 45% pénétration magique. Première frappe surpuissante.',
  },
];

export const ITEMS_BY_ID = Object.fromEntries(ITEMS.map(i => [i.id, i]));

/** Nombre de slots d'items équipables PAR HÉROS.
 *  Passé de 5 à 3 (décision de Valentin) en même temps que l'équipement est
 *  devenu propre à chaque héros, façon Fort King God : avec jusqu'à 5 héros
 *  déployés, 5 items chacun ferait 25 items actifs en combat — impossible à
 *  lire, et bien trop puissant. 3 slots forcent un vrai choix par héros.
 *  ⚠️ Baisser cette valeur ne casse pas les sauvegardes : les items équipés
 *  au-delà de la limite sont simplement ignorés au chargement (voir
 *  GameState.loadJSON). */
export const ITEM_SLOTS = 3;
