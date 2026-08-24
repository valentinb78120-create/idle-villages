/* =============================================================================
 *  economy.js — Monnaies, gacha, améliorations globales, armée
 * =============================================================================
 *  GUIDE
 *  6 monnaies :
 *    gold      Or            — améliorations de TROUPES + upgrades globaux
 *    xp        Cristaux d'XP — améliorations de HÉROS, et rien d'autre
 *    gear      Matos         — forge/gacha d'équipement
 *    villagers Villageois    — gacha de troupes
 *    heroSouls Âmes de Héros — gacha de héros (la plus rare, route Villes only)
 *    gems      Gemmes        — premium, convertible en n'importe quelle autre
 *
 *  Toutes les valeurs de coût sont des multiplicateurs appliqués à la
 *  récompense de niveau (Balance.levelReward) OU des coûts fixes pour les
 *  monnaies rares (âmes, gemmes) qui, elles, ne scalent pas avec le niveau.
 *  => l'or et le matos scalent à l'infini, les âmes/gemmes restent lisibles.
 * ========================================================================== */

export const CURRENCIES = {
  gold:      { id: 'gold',      name: 'Or',            icon: '🪙', iconImg: '/assets/ui/currency_gold.png',       color: '#ffcc44', scaling: true,  desc: 'Améliore les troupes, les héros et les bonus globaux.' },
  gear:      { id: 'gear',      name: 'Matos',         icon: '⚙️', iconImg: '/assets/ui/currency_gear.png',       color: '#9fb4c7', scaling: true,  desc: 'Forge et améliore les 5 pièces d\'équipement du héros.' },
  villagers: { id: 'villagers', name: 'Villageois',    icon: '👤', iconImg: '/assets/ui/currency_villagers.png',  color: '#8fd05a', scaling: true,  desc: 'Invocation de nouvelles troupes au gacha.' },
  heroSouls: { id: 'heroSouls', name: 'Âmes de Héros', icon: '💀', iconImg: '/assets/ui/currency_hero_souls.png', color: '#c78bff', scaling: false, desc: 'Invocation de héros. Uniquement sur la route Villes.' },
  gems:      { id: 'gems',      name: 'Gemmes',        icon: '💎', iconImg: '/assets/ui/currency_gems.png',       color: '#5ee0d0', scaling: false, desc: 'Monnaie premium : remplace n\'importe quelle autre ressource.' },
  xp:        { id: 'xp',        name: 'Cristaux d\'XP', icon: '✨',                                                color: '#7ee787', scaling: true,  desc: 'Sert UNIQUEMENT à améliorer les héros (les troupes, elles, coûtent de l\'Or).' },
};

/** Ressources de départ d'une nouvelle partie. */
export const STARTING_RESOURCES = {
  gold: 0, gear: 0, villagers: 0, heroSouls: 0, gems: 50, xp: 0,
};

// ---------------------------------------------------------------------------
//  ARMEE
// ---------------------------------------------------------------------------
export const ARMY = {
  /** Places d'armée au départ (spec : 1 héros + 10 troupes).
   *  Chaque troupe coûte `cost` places (voir units.js) : 10 gobelins = 10 places. */
  baseSlots: 10,
  /** Places gagnées par rang de l'amélioration globale "Taille d'armée".
   *  Valeur calibrée par tools/simulate.js : l'armée doit grossir au même
   *  rythme que les garnisons ennemies, sinon on est submergé après le palier 8. */
  slotsPerRank: 3,
  /** Nombre max de rangs achetables pour la taille d'armée (=> 10 + 40*3 = 130). */
  maxSlotRanks: 40,
  /** Nombre MAXIMAL de héros déployables simultanément (plafond absolu).
   *  Le nombre réellement disponible dépend de la progression du joueur :
   *  voir HERO_SLOT_UNLOCKS juste en dessous. */
  heroSlots: 5,

  /** Niveaux (record sur la route Villes) à partir desquels un emplacement de
   *  héros supplémentaire est débloqué. Le joueur commence donc avec 1 seul
   *  héros déployable, et en gagne un à chaque palier franchi.
   *  Doit contenir exactement `heroSlots` entrées, la première valant 1
   *  (sinon le joueur ne pourrait déployer aucun héros au début).
   *  Choix de Valentin : déblocage par PROGRESSION plutôt qu'à l'achat —
   *  ça rythme la montée en puissance sans coûter de ressources, et évite
   *  le saut brutal qu'aurait provoqué "5 héros disponibles d'emblée".
   *  Indexé sur la route Villes uniquement : c'est la route principale, la
   *  seule qui débloque du contenu (voir routes.js). */
  heroSlotUnlocks: [1, 100, 250, 500, 750],
};

// ---------------------------------------------------------------------------
//  AMELIORATIONS GLOBALES (payées en Or)
// ---------------------------------------------------------------------------
/** effect  : ce que rapporte CHAQUE rang
 *  baseCost: coût du rang 0, multiplié par costGrowth^rang (Balance.globalUpgradeCost)
 *            et par la récompense du niveau courant (pour rester pertinent).
 *  costGrowth : croissance du coût par rang. BAS (1.16) = l'amélioration reste
 *            achetable jusqu'au niveau 1000 ; HAUT (1.32) = elle plafonne vite.
 *  maxRank : null = illimité */
export const GLOBAL_UPGRADES = [
  {
    id: 'army_slots', name: 'Taille d\'armée', icon: '➕',
    desc: '+3 places d\'armée. Plus de troupes déployées = plus de DPS et de PV totaux.',
    baseCost: 3, costGrowth: 1.16, maxRank: ARMY.maxSlotRanks, effect: { slots: ARMY.slotsPerRank },
  },
  {
    id: 'army_hp', name: 'Vigueur', icon: '❤️',
    desc: '+8% de PV pour toute l\'armée (multiplicatif avec les niveaux de troupe).',
    baseCost: 2, costGrowth: 1.26, maxRank: null, effect: { hpPct: 0.08 },
  },
  {
    id: 'army_ad', name: 'Force brute', icon: '⚔️',
    desc: '+8% de dégâts physiques (AD) pour toute l\'armée.',
    baseCost: 2, costGrowth: 1.26, maxRank: null, effect: { adPct: 0.08 },
  },
  {
    id: 'army_ap', name: 'Sorcellerie', icon: '🔮',
    desc: '+8% de dégâts magiques (AP) pour toute l\'armée.',
    baseCost: 2, costGrowth: 1.26, maxRank: null, effect: { apPct: 0.08 },
  },
  {
    id: 'army_armor', name: 'Cuirasses', icon: '🛡️',
    desc: '+6 armure (stat bornée à 500 : rendement décroissant, ne scale pas).',
    baseCost: 2.5, costGrowth: 1.30, maxRank: 60, effect: { armorFlat: 6 },
  },
  {
    id: 'army_mr', name: 'Talismans', icon: '🧿',
    desc: '+6 résistance magique (bornée à 500).',
    baseCost: 2.5, costGrowth: 1.30, maxRank: 60, effect: { mrFlat: 6 },
  },
  {
    id: 'army_speed', name: 'Fureur', icon: '⚡',
    desc: '+3% de vitesse d\'attaque (cap 2.5 attaques/s).',
    baseCost: 4, costGrowth: 1.32, maxRank: 40, effect: { attackSpeedPct: 0.03 },
  },
  {
    id: 'loot_gold', name: 'Pillage', icon: '💰',
    desc: '+10% d\'Or gagné sur toutes les routes.',
    baseCost: 5, costGrowth: 1.30, maxRank: null, effect: { goldPct: 0.10 },
  },
  {
    id: 'loot_all', name: 'Razzia', icon: '📦',
    desc: '+8% de Matos et de Villageois gagnés.',
    baseCost: 6, costGrowth: 1.30, maxRank: null, effect: { lootPct: 0.08 },
  },
];

// ---------------------------------------------------------------------------
//  GACHA
// ---------------------------------------------------------------------------
/** Probabilités par rareté, par bannière. La somme doit faire 1.
 *  pity = nombre de tirages sans légendaire au bout duquel un légendaire est
 *  garanti (protection anti-malchance, standard des gachas). */
export const GACHA = {
  troops: {
    id: 'troops', name: 'Invocation de troupes', currency: 'villagers',
    /** Coût d'un tirage = ce multiplicateur x la récompense "villageois" du
     *  niveau le plus haut atteint. Le gacha reste donc accessible à vie. */
    costMult: 2.5,
    /** Tirage x10 : coût x9 (une invocation offerte) + 1 rare garantie. */
    bulkSize: 10, bulkDiscount: 0.9, bulkGuarantee: 'rare',
    odds: { common: 0.60, rare: 0.28, epic: 0.10, legendary: 0.02 },
    pity: 60,
    pool: 'troops',
  },
  heroes: {
    id: 'heroes', name: 'Invocation de héros', currency: 'heroSouls',
    /** Les âmes ne scalent pas : coût fixe, croissant par palier de tirages. */
    fixedCost: 100, costGrowth: 1.06, // +6% par tirage cumulé (anti-inflation)
    bulkSize: 10, bulkDiscount: 0.9,
    /** 8 issues possibles, PAS que des héros (contrairement aux autres
     *  bannières) : façon Genshin où la plupart des tirages donnent du
     *  "filler" (arme 3★) et pas le personnage. Ici le filler est utile
     *  (XP, gemmes, équipement, composants) plutôt que d'être un pur
     *  déchet. La somme DOIT faire 1.00 — vérifié : 0.15+0.05+0.10+0.35+
     *  0.10+0.10+0.10+0.05 = 1.00. */
    odds: {
      fourStar: 0.15,       // héros 4★ (Gragnok/Skarn/Ur'zog, un tiré au sort parmi eux)
      fiveStar: 0.05,       // héros 5★ (Morgath/Vex'ira/Baalgor, un tiré au sort parmi eux)
      gems: 0.10,           // montant fixe, voir HERO_BANNER_GEMS_REWARD
      xp: 0.35,             // Cristaux d'XP, montant selon le palier (voir XP_ORB_TIERS)
      gearEpic: 0.10,       // pièce d'équipement épique (via la Forge, RARITIES.epic)
      gearLegendary: 0.10,  // pièce d'équipement légendaire (RARITIES.legendary)
      itemT1: 0.10,         // composant d'item tier 1 (voir items.js, ITEMS)
      itemT2: 0.05,         // composant d'item tier 2
    },
    pity: 40, // un 5★ est garanti au bout de 40 tirages sans 5★ (les autres issues n'ont pas de pity)
    pool: 'heroes',
  },
  gear: {
    id: 'gear', name: 'Forge d\'équipement', currency: 'gear',
    costMult: 3.0,
    bulkSize: 10, bulkDiscount: 0.9, bulkGuarantee: 'rare',
    odds: { common: 0.55, rare: 0.30, epic: 0.12, legendary: 0.03 },
    pity: 50,
    pool: 'gear',
  },
};

/** Un doublon d'une unité déjà possédée donne des fragments (voir units.js :
 *  RARITIES[x].shardsToStar). Ce tableau dit combien de fragments par doublon. */
export const DUPLICATE_SHARDS = { common: 1, rare: 2, epic: 4, legendary: 8 };

/** Équivalent DUPLICATE_SHARDS mais pour les héros (voir units.js :
 *  HERO_STAR_TIERS[x].shardsToConstellation). Un 5★ étant plus rare, son
 *  doublon vaut plus de fragments pour que la constellation reste atteignable. */
export const HERO_DUPLICATE_SHARDS = { fourStar: 3, fiveStar: 6 };

// ---------------------------------------------------------------------------
//  FILLER DE LA BANNIERE HEROS (issues "gems"/"xp"/"itemT1"/"itemT2")
// ---------------------------------------------------------------------------
/** Montant FIXE de gemmes par tirage "gems" de la bannière héros (voir
 *  GACHA.heroes.odds). Volontairement petit et non-scalant (comme les
 *  Gemmes elles-mêmes) : les gemmes restent une monnaie premium rare, pas
 *  un sous-produit généreux du gacha héros. VALEUR DE DÉPART, à ajuster. */
export const HERO_BANNER_GEMS_REWARD = 15;

/** Cristaux d'XP gagnés à chaque victoire, en multiple de la récompense de
 *  niveau (même échelle que rewardMult dans routes.js : 1.00 = taux plein).
 *  Les Cristaux d'XP servent EXCLUSIVEMENT à améliorer les héros — l'Or,
 *  lui, ne sert qu'aux troupes et aux bonus globaux (voir
 *  GameState.upgradeCurrency). Deux budgets séparés, pour que déployer un
 *  héros de plus ne prive jamais l'armée.
 *  Valeur BASSE volontairement (0.22 contre 1.00 pour l'or sur la route
 *  Villes) : un héros coûte ~6x le prix d'une troupe, il doit donc monter
 *  nettement plus lentement, sinon les héros écrasent l'armée.
 *  À ajuster en priorité si les héros montent trop vite ou trop lentement. */
export const HERO_XP_PER_BATTLE = 0.035;

/** Orbes d'expérience (issue "xp" de la bannière héros) : contrairement à
 *  l'Or/Matos qui scalent en continu, les orbes sont des PALIERS discrets —
 *  l'orbe obtenue dépend du palier de progression du joueur (Balance.tierOf
 *  sur son meilleur niveau atteint), pas de sa valeur exacte. `power` est un
 *  multiplicateur FIXE de la récompense de niveau courante (même mécanique
 *  que RARITIES[x].power pour l'équipement) : la valeur réelle en Cristaux
 *  d'XP est calculée au moment du tirage (voir GameState._rollXpOrb), donc
 *  reste toujours pertinente même si le joueur progresse énormément avant
 *  d'en dépenser. VALEURS DE DÉPART (3 paliers, à ajuster) :
 *    T1 : paliers 0-6   (niveaux 1-350)   — power x2
 *    T2 : paliers 7-13  (niveaux 351-700) — power x6
 *    T3 : paliers 14-19 (niveaux 701+)    — power x15 */
export const XP_ORB_TIERS = [
  { id: 'xpT1', name: 'Orbe d\'expérience T1', power: 2,  maxTier: 6  },
  { id: 'xpT2', name: 'Orbe d\'expérience T2', power: 6,  maxTier: 13 },
  { id: 'xpT3', name: 'Orbe d\'expérience T3', power: 15, maxTier: Infinity },
];

// ---------------------------------------------------------------------------
//  GEMMES (monnaie premium universelle)
// ---------------------------------------------------------------------------
export const GEMS = {
  /** Combien de gemmes pour convertir en une "récompense de niveau" complète
   *  de la ressource choisie. Volontairement peu rentable : les gemmes servent
   *  surtout à débloquer du confort, jamais à acheter la victoire (pas de P2W). */
  convertCost: { gold: 20, gear: 25, villagers: 25, heroSouls: 40 },
  /** Combien de "récompenses de niveau" on reçoit par conversion. */
  convertAmount: 12,
  /** Gemmes gagnées par niveau franchi pour la première fois (drop rare). */
  perNewLevel: 1,
  /** Bonus de gemmes tous les N niveaux (jalon). */
  milestoneEvery: 25, milestoneAmount: 25,
};

// ---------------------------------------------------------------------------
//  IDLE / HORS-LIGNE
// ---------------------------------------------------------------------------
export const IDLE = {
  /** Le mode auto continue de farmer le niveau courant. Hors-ligne, on estime
   *  les gains avec ce rendement (60% du rythme réel) pour éviter les abus. */
  offlineEfficiency: 0.6,
  /** Durée maximale créditée hors-ligne, en heures. */
  offlineCapHours: 8,
  /** Durée moyenne estimée d'un combat auto en secondes (sert au calcul idle). */
  estimatedBattleSeconds: 35,
};
