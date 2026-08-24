/* =============================================================================
 *  GameState.js — Etat global de la partie (progression, ressources, armée)
 * =============================================================================
 *  GUIDE
 *  Tout ce qui est PERSISTANT vit ici : ressources, niveaux atteints sur les
 *  3 routes, troupes/héros débloqués, niveaux d'amélioration, équipement,
 *  items, améliorations globales, NG+.
 *
 *  Ce module ne connaît ni Phaser ni le DOM : il est testable en Node (voir
 *  tools/simulate.js). L'UI s'abonne via on('change', cb).
 *
 *  CONVERSION DES STATS (le point central du jeu)
 *  ---------------------------------------------
 *  1. stats de base en "points" (units.js, 100 = standard du niveau)
 *  2. x POWER_GROWTH^(niveau d'amélioration - 1)     -> scaling infini
 *  3. x bonus d'étoiles, de rareté, d'améliorations globales
 *  4. / refPower(niveau joué)                        -> repasse en relatif
 *  Résultat : des flottants ~1.0 que le moteur de combat manipule sans BigNum.
 * ========================================================================== */

import { BN, BigNum } from './BigNum.js';
import { Balance, MAX_LEVEL } from '../config/balance.js';
import { GameConfig } from '../config/gameConfig.js';
import { ROUTES, ROUTES_BY_ID } from '../config/routes.js';
import {
  TROOPS, TROOPS_BY_ID, HEROES, HEROES_BY_ID, RARITIES, STAR_BONUS, MAX_STARS,
  HERO_STAR_TIERS, CONSTELLATION_BONUS, MAX_CONSTELLATION,
} from '../config/units.js';
import {
  CURRENCIES, STARTING_RESOURCES, ARMY, GLOBAL_UPGRADES, GACHA, DUPLICATE_SHARDS,
  HERO_DUPLICATE_SHARDS, HERO_BANNER_GEMS_REWARD, HERO_XP_PER_BATTLE,
  XP_ORB_TIERS, GEMS, IDLE,
} from '../config/economy.js';
import {
  GEAR_SLOTS, GEAR_STAT_POOL, GEAR_UPGRADE, GEAR_PREFIXES, ITEMS, ITEMS_BY_ID, ITEM_SLOTS,
} from '../config/items.js';
import { makeStats, applyPercent, applyFlat, clampStats, rawDps } from './Stats.js';

/** Conversion "points de config" -> relatif (identique à LevelGen.js). */
const POINTS_PER_REF = 100;

let gearUid = 1;

export class GameState {
  constructor () {
    this.listeners = new Set();
    this.reset();
  }

  // ============================================================ INITIALISATION

  /** Nouvelle partie complète. */
  reset () {
    /** Ressources (BigNum pour or/matos/villageois, nombres pour âmes/gemmes). */
    this.resources = {
      gold: BN(STARTING_RESOURCES.gold),
      gear: BN(STARTING_RESOURCES.gear),
      villagers: BN(STARTING_RESOURCES.villagers),
      heroSouls: STARTING_RESOURCES.heroSouls,
      gems: STARTING_RESOURCES.gems,
      xp: BN(STARTING_RESOURCES.xp),
    };

    /** Progression par route : niveau courant, record, blocage après défaite. */
    this.routes = {};
    for (const r of ROUTES) {
      // blocked : après une défaite, il faut un clic manuel pour retenter.
      // holding : verrou de progression — les victoires ne font PLUS avancer
      //   de niveau tant qu'il est actif. Posé automatiquement après une
      //   défaite (on farme le niveau précédent le temps de se renforcer) et
      //   levé uniquement par le joueur (bouton « Reprendre la progression »).
      this.routes[r.id] = { level: 1, best: 1, blocked: false, holding: false, clears: 0 };
    }

    /** Route active + niveau actuellement chargé. */
    this.activeRoute = 'cities';

    /** Troupes possédées : { [id]: { level, stars, shards } }. */
    this.troops = {};
    for (const t of TROOPS) {
      if (t.unlocked) this.troops[t.id] = { level: 1, stars: 0, shards: 0 };
    }

    /** Héros possédés + héros équipé : { [id]: { level, constellation, shards } }.
     *  constellation (0 à MAX_CONSTELLATION) remplace "stars" pour les héros :
     *  le tier d'étoiles affiché (def.starTier) est fixe, ne monte jamais. */
    this.heroes = {};
    for (const h of HEROES) {
      if (h.unlocked) this.heroes[h.id] = { level: 1, constellation: 0, shards: 0 };
    }
    /** Héros déployés, dans l'ordre choisi par le joueur. Le PREMIER est le
     *  héros principal (celui affiché dans le panneau latéral).
     *  Taille limitée par `heroSlotCount` (débloqué par la progression). */
    this.activeHeroes = [];
    const first = HEROES.find(h => h.unlocked)?.id;
    if (first) this.activeHeroes.push(first);

    /** Composition d'armée : [{ troopId, count }] (validée par les slots). */
    this.army = [{ troopId: 'goblin', count: 6 }, { troopId: 'orc', count: 2 }];

    /** Rangs des améliorations globales : { [upgradeId]: rang }. */
    this.upgrades = {};
    for (const u of GLOBAL_UPGRADES) this.upgrades[u.id] = 0;

    /** Équipement : un inventaire COMMUN, mais un portage PAR HÉROS (façon
     *  Fort King God). Chaque héros a donc ses propres pièces et ses propres
     *  items — d'où l'indexation par identifiant de héros.
     *    gearInventory : [{ uid, slot, rarity, level, stats }]  (commun)
     *    equipped      : { [heroId]: { [slotId]: uid } }
     *    itemSlots     : { [heroId]: [id, id, id] }             (ITEM_SLOTS)
     *  Une pièce donnée ne peut être portée que par UN héros à la fois
     *  (vérifié dans equipGear) : sinon la même arme équiperait toute
     *  l'équipe, ce qui reviendrait à multiplier l'équipement par 5. */
    this.gearInventory = [];
    this.equipped = {};
    this.itemInventory = {};   // commun : id -> quantité possédée
    this.itemSlots = {};
    for (const id of Object.keys(this.heroes)) this._ensureHeroLoadout(id);

    /** Compteurs de gacha (pity + coût croissant des héros). */
    this.gacha = { troops: { rolls: 0, sincelegendary: 0 }, heroes: { rolls: 0, sincelegendary: 0 }, gear: { rolls: 0, sincelegendary: 0 } };

    /** NG+ : nombre de cycles terminés. */
    this.ngPlus = 0;

    /** Options de session (persistées) : mode auto, vitesse. */
    this.settings = { auto: false, speed: 1, sound: true };

    /** Horodatage de la dernière sauvegarde (calcul des gains hors-ligne). */
    this.lastSeen = Date.now();

    /** Statistiques de vie (affichées dans le menu). */
    this.lifetime = { battles: 0, victories: 0, defeats: 0, villagersKilled: 0 };

    if (GameConfig.debug.richStart) {
      this.resources.gold = BN(1e9);
      this.resources.gear = BN(1e9);
      this.resources.villagers = BN(1e9);
      this.resources.heroSouls = 5000;
      this.resources.gems = 5000;
    }
  }

  // ================================================================ EVENEMENTS

  on (cb) { this.listeners.add(cb); return () => this.listeners.delete(cb); }
  emit () { for (const cb of this.listeners) cb(this); }

  // ================================================================ RACCOURCIS

  get route () { return this.routes[this.activeRoute]; }
  get routeDef () { return ROUTES_BY_ID[this.activeRoute]; }
  /** Niveau actuellement ciblé sur la route active. */
  get level () { return this.routes[this.activeRoute].level; }

  /** Puissance de référence du niveau courant (BigNum) — base de tout affichage. */
  refPower (level = this.level) { return Balance.refPower(level, this.ngPlus); }

  // ======================================================= CALCUL DES STATS

  /** Somme des effets des améliorations globales achetées. */
  globalBonuses () {
    const b = { hpPct: 0, adPct: 0, apPct: 0, armorFlat: 0, mrFlat: 0,
                attackSpeedPct: 0, slots: 0, goldPct: 0, lootPct: 0 };
    for (const u of GLOBAL_UPGRADES) {
      const rank = this.upgrades[u.id] ?? 0;
      if (!rank) continue;
      for (const [k, v] of Object.entries(u.effect)) b[k] = (b[k] ?? 0) + v * rank;
    }
    return b;
  }

  /** Places d'armée disponibles. */
  get armySlots () { return ARMY.baseSlots + this.globalBonuses().slots; }

  // ============================================== EMPLACEMENTS DE HEROS

  /** Nombre de héros déployables, selon la progression sur la route Villes
   *  (voir ARMY.heroSlotUnlocks). Toujours au moins 1. */
  get heroSlotCount () {
    const best = this.routes.cities?.best ?? 1;
    const unlocked = ARMY.heroSlotUnlocks.filter(lvl => best >= lvl).length;
    return Math.max(1, Math.min(ARMY.heroSlots, unlocked));
  }

  /** Niveau à atteindre pour le PROCHAIN emplacement, ou null si tous
   *  débloqués (sert à l'affichage : « prochain slot au niveau 250 »). */
  get nextHeroSlotLevel () {
    const best = this.routes.cities?.best ?? 1;
    return ARMY.heroSlotUnlocks.find(lvl => best < lvl) ?? null;
  }

  /** Crée les emplacements d'équipement/items d'un héros s'il n'en a pas
   *  encore. Appelée à chaque obtention de héros et au chargement d'une
   *  sauvegarde : un héros sans loadout ferait planter l'UI d'équipement. */
  _ensureHeroLoadout (heroId) {
    if (!this.equipped[heroId]) {
      this.equipped[heroId] = {};
      for (const s of GEAR_SLOTS) this.equipped[heroId][s.id] = null;
    }
    if (!this.itemSlots[heroId]) {
      this.itemSlots[heroId] = new Array(ITEM_SLOTS).fill(null);
    }
  }

  /** Héros principal (celui qui porte le HUD latéral et les stats affichées).
   *  Compatibilité : beaucoup de code ne s'intéresse qu'à « le » héros. */
  get activeHero () { return this.activeHeroes[0] ?? null; }

  /** Déploie / retire un héros de la composition.
   *  @returns {boolean} true si la composition a changé */
  toggleActiveHero (heroId) {
    if (!this.heroes[heroId]) return false;          // héros non possédé
    const i = this.activeHeroes.indexOf(heroId);
    if (i >= 0) {
      // Retrait. On autorise la composition vide : le joueur peut vouloir
      // jouer sans héros (et le moteur le gère déjà).
      this.activeHeroes.splice(i, 1);
      this.emit();
      return true;
    }
    if (this.activeHeroes.length >= this.heroSlotCount) return false; // plus de place
    this.activeHeroes.push(heroId);
    this.emit();
    return true;
  }

  /** Places consommées par la composition actuelle. */
  get armyUsed () {
    return this.army.reduce((sum, s) => {
      const def = TROOPS_BY_ID[s.troopId];
      return sum + (def ? def.cost * s.count : 0);
    }, 0);
  }

  /** Facteur de puissance d'une unité : niveau d'amélioration + étoiles/tier,
   *  ramené en relatif pour le niveau joué. Renvoie un simple float.
   *  C'est ici que se fait la bascule BigNum -> flottant (perf).
   *  Héros (def.starTier défini) et troupes (def.rarity défini) utilisent deux
   *  systèmes distincts : voir HERO_STAR_TIERS/CONSTELLATION_BONUS vs
   *  RARITIES/STAR_BONUS dans units.js pour le détail de chacun. */
  unitPowerFactor (owned, def, level = this.level) {
    const isHero = def.starTier != null;
    const tier = isHero ? HERO_STAR_TIERS[def.starTier] : (RARITIES[def.rarity] ?? RARITIES.common);
    const bonusCount = isHero ? owned.constellation : owned.stars;
    const bonusRate = isHero ? CONSTELLATION_BONUS : STAR_BONUS;
    const real = Balance.unitLevelMultiplier(owned.level)     // scaling infini
      .mul(Balance.ngPlayerMultiplier(this.ngPlus))           // inflation + bonus NG+
      .mulNum(tier.power)                                     // bonus de tier/rareté
      .mulNum(1 + bonusCount * bonusRate)                     // bonus d'étoiles/constellation
      .mulNum(POINTS_PER_REF);                                // repasse en "points"
    return real.ratio(this.refPower(level));
  }

  /** Construit les stats de combat d'une troupe (relatives, prêtes pour Combat). */
  troopCombatStats (troopId, level = this.level) {
    const def = TROOPS_BY_ID[troopId];
    const owned = this.troops[troopId];
    if (!def || !owned) return null;

    const s = makeStats(def);
    const factor = this.unitPowerFactor(owned, def, level) / POINTS_PER_REF;
    // Seules les 3 stats scalantes sont multipliées par le facteur de puissance.
    s.hp *= factor; s.ad *= factor; s.ap *= factor;

    const g = this.globalBonuses();
    applyPercent(s, { hpPct: g.hpPct, adPct: g.adPct, apPct: g.apPct, attackSpeedPct: g.attackSpeedPct });
    applyFlat(s, { armor: g.armorFlat, mr: g.mrFlat }, def.attackSpeed);
    return clampStats(s);
  }

  /** Construit les stats de combat d'un héros (avec SON équipement + SES items).
   *  @param {string|null} heroId  héros visé ; par défaut le héros principal */
  heroCombatStats (level = this.level, heroId = this.activeHero) {
    if (!heroId) return null;
    const def = HEROES_BY_ID[heroId];
    const owned = this.heroes[heroId];
    if (!def || !owned) return null;

    const s = makeStats(def);
    const factor = this.unitPowerFactor(owned, def, level) / POINTS_PER_REF;
    s.hp *= factor; s.ad *= factor; s.ap *= factor;

    // --- couche 1 : les 5 pièces d'équipement de CE héros --------------------
    const gearMods = this.equippedGearStats(heroId);
    applyPercent(s, gearMods.percent);
    applyFlat(s, gearMods.flat, def.attackSpeed);

    // --- couche 2 : les items LoL de CE héros -------------------------------
    const itemMods = this.equippedItemStats(heroId);
    applyPercent(s, itemMods.percent);
    applyFlat(s, itemMods.flat, def.attackSpeed);

    // --- améliorations globales --------------------------------------------
    const g = this.globalBonuses();
    applyPercent(s, { hpPct: g.hpPct, adPct: g.adPct, apPct: g.apPct, attackSpeedPct: g.attackSpeedPct });
    applyFlat(s, { armor: g.armorFlat, mr: g.mrFlat }, def.attackSpeed);

    return clampStats(s);
  }

  /** Passifs actifs du héros (consommés par Combat.js) : son passif propre
   *  (units.js) + ceux apportés par ses items équipés (items.js). Les deux
   *  sources partagent le même format et le même moteur ; un même id présent
   *  dans les deux s'applique donc deux fois, ce qui est voulu (un héros
   *  "siège" qui porte en plus le Marteau de siège cumule bien les deux). */
  heroPassives (heroId = this.activeHero) {
    const out = [];
    const heroDef = heroId ? HEROES_BY_ID[heroId] : null;
    if (heroDef?.passive) out.push(heroDef.passive);
    for (const id of this.itemSlots[heroId] ?? []) {
      if (!id) continue;
      const item = ITEMS_BY_ID[id];
      if (item?.passive) out.push(item.passive);
    }
    return out;
  }

  /** Agrège les stats des 5 pièces d'équipement portées par UN héros. */
  equippedGearStats (heroId = this.activeHero) {
    const percent = { hpPct: 0, adPct: 0, apPct: 0 };
    const flat = {};
    const worn = this.equipped[heroId];
    if (!worn) return { percent, flat };
    for (const slot of GEAR_SLOTS) {
      const uid = worn[slot.id];
      if (!uid) continue;
      const piece = this.gearInventory.find(p => p.uid === uid);
      if (!piece) continue;
      const mult = 1 + (piece.level - 1) * GEAR_UPGRADE.statPerLevel;
      for (const [k, v] of Object.entries(piece.stats)) {
        const value = v * mult;
        if (k === 'hpPct' || k === 'adPct' || k === 'apPct') percent[k] += value;
        else flat[k] = (flat[k] ?? 0) + value;
      }
    }
    return { percent, flat };
  }

  /** Agrège les stats des items LoL portés par UN héros. */
  equippedItemStats (heroId = this.activeHero) {
    const percent = { hpPct: 0, adPct: 0, apPct: 0, moveSpeedPct: 0 };
    const flat = {};
    for (const id of this.itemSlots[heroId] ?? []) {
      if (!id) continue;
      const item = ITEMS_BY_ID[id];
      if (!item) continue;
      for (const [k, v] of Object.entries(item.stats ?? {})) {
        if (k === 'hpPct' || k === 'adPct' || k === 'apPct') percent[k] += v;
        else flat[k] = (flat[k] ?? 0) + v;
      }
    }
    return { percent, flat };
  }

  /** Prépare l'armée pour le moteur de combat.
   *  @returns {{ army: Array, hero: object|null }} stats déjà relatives */
  buildBattleLoadout (level = this.level) {
    const army = [];
    for (const stack of this.army) {
      const def = TROOPS_BY_ID[stack.troopId];
      if (!def || !this.troops[stack.troopId] || stack.count <= 0) continue;
      const stats = this.troopCombatStats(stack.troopId, level);
      if (stats) army.push({ def, stats, count: stack.count });
    }

    // Chaque héros déployé apporte SES propres stats, passifs et équipement.
    // On tronque à `heroSlotCount` : la composition sauvegardée peut être
    // plus longue que ce que le joueur a débloqué (après un NG+, qui remet
    // la progression — et donc les emplacements — à zéro).
    const heroes = [];
    for (const id of this.activeHeroes.slice(0, this.heroSlotCount)) {
      const def = HEROES_BY_ID[id];
      if (!def || !this.heroes[id]) continue;
      const stats = this.heroCombatStats(level, id);
      if (stats) heroes.push({ def, stats, passives: this.heroPassives(id) });
    }

    // `hero` (singulier) est conservé pour tout ce qui ne s'intéresse qu'au
    // héros principal — notamment l'affichage du panneau latéral.
    return { army, heroes, hero: heroes[0] ?? null };
  }

  /** Puissance totale de l'armée (PV + DPS relatifs) — affichée dans le HUD.
   *  Un ratio > 1 face à la puissance du village signifie "victoire probable". */
  armyPower (level = this.level) {
    const { army, heroes } = this.buildBattleLoadout(level);
    let hp = 0, dps = 0;
    for (const s of army) { hp += s.stats.hp * s.count; dps += rawDps(s.stats) * s.count; }
    for (const h of heroes) { hp += h.stats.hp; dps += rawDps(h.stats); }
    return { hp, dps, score: Math.sqrt(Math.max(0, hp * dps)) };
  }

  // ================================================================ RESSOURCES

  /** Ajoute une ressource (BigNum pour les scalantes, number sinon). */
  addResource (id, amount) {
    if (CURRENCIES[id].scaling) this.resources[id] = this.resources[id].add(amount);
    else this.resources[id] += amount;
  }

  /** Le joueur peut-il payer ce coût ? */
  canAfford (id, amount) {
    if (CURRENCIES[id].scaling) return this.resources[id].gte(amount);
    return this.resources[id] >= amount;
  }

  /** Débite une ressource si possible. @returns {boolean} succès */
  spend (id, amount) {
    if (!this.canAfford(id, amount)) return false;
    if (CURRENCIES[id].scaling) this.resources[id] = this.resources[id].sub(amount);
    else this.resources[id] -= amount;
    return true;
  }

  /** Monnaie qui paie l'amélioration d'un type d'unité.
   *
   *  DEUX BUDGETS SÉPARÉS, et c'est délibéré :
   *    troupes -> Or            (gagné à chaque bataille)
   *    héros   -> Cristaux d'XP (gagnés surtout au gacha héros)
   *
   *  Pourquoi : tant que tout sortait de la même poche, déployer un héros
   *  supplémentaire PRIVAIT les troupes d'or. Mesuré avant ce changement :
   *  jouer 2 héros faisait tomber la progression de 293 à 273 niveaux —
   *  autrement dit, débloquer un emplacement de héros rendait le joueur plus
   *  faible s'il s'en servait, ce qui est l'inverse d'une récompense.
   *  Séparer les budgets suit le modèle Genshin (ressources dédiées aux
   *  personnages) : les héros restent chers, mais leur coût ne ralentit plus
   *  l'armée. */
  upgradeCurrency (kind) { return kind === 'hero' ? 'xp' : 'gold'; }

  /** Le joueur peut-il payer ce coût d'amélioration ? */
  canAffordUpgrade (cost, kind = 'troop') {
    return this.resources[this.upgradeCurrency(kind)].gte(cost);
  }

  /** Débite un coût d'amélioration dans la monnaie propre à ce type d'unité
   *  (voir upgradeCurrency). */
  spendUpgradeCost (cost, kind = 'troop') {
    return this.spend(this.upgradeCurrency(kind), cost);
  }

  // ============================================================== PROGRESSION

  /** Applique le résultat d'une bataille.
   *  @param {object} result { victory, stats } venant de Combat
   *  @returns {object} récapitulatif des gains pour l'écran de fin */
  applyBattleResult (routeId, level, victory, combatStats) {
    const route = ROUTES_BY_ID[routeId];
    const prog = this.routes[routeId];
    const g = this.globalBonuses();
    this.lifetime.battles++;

    const gains = { gold: BN(0), gear: BN(0), villagers: BN(0), heroSouls: 0, gems: 0 };

    if (!victory) {
      // --- DEFAITE (spec) : retour au niveau précédent, route bloquée jusqu'au
      //     clic manuel de relance. On garde un lot de consolation : les
      //     ressources déjà pillées pendant l'assaut.
      this.lifetime.defeats++;
      const partial = Balance.levelReward(level, this.ngPlus).mulNum(0.15);
      gains.gold = partial.mulNum(route.rewardMult.gold * (1 + g.goldPct));
      gains.gear = partial.mulNum(route.rewardMult.gear * (1 + g.lootPct));
      gains.villagers = partial.mulNum(route.rewardMult.villagers * (1 + g.lootPct));
      this.addResource('gold', gains.gold);
      this.addResource('gear', gains.gear);
      this.addResource('villagers', gains.villagers);

      prog.level = Math.max(1, level - 1);
      prog.blocked = true;      // il faudra un clic manuel pour retenter
      // Verrou de progression : le joueur reste sur ce niveau (et peut le
      // farmer autant qu'il veut) jusqu'à ce qu'il décide lui-même de
      // repartir en avant. Sans ça, une seule victoire le renvoyait
      // aussitôt sur le niveau qui vient de le battre.
      prog.holding = true;
      this.settings.auto = false;
      this.emit();
      return { victory: false, gains, newLevel: prog.level, holding: true };
    }

    // --- VICTOIRE -----------------------------------------------------------
    this.lifetime.victories++;
    prog.clears++;
    const base = Balance.levelReward(level, this.ngPlus);

    gains.gold = base.mulNum(route.rewardMult.gold * (1 + g.goldPct));
    gains.gear = base.mulNum(route.rewardMult.gear * (1 + g.lootPct));

    // Les villageois tués rapportent un bonus en plus du taux de la route :
    // c'est ce qui rend la route Villages vraiment rentable en monnaie humaine.
    const villagerBonus = 1 + (combatStats?.villagersKilled ?? 0) * 0.06;
    gains.villagers = base.mulNum(route.rewardMult.villagers * (1 + g.lootPct) * villagerBonus);
    this.lifetime.villagersKilled += combatStats?.villagersKilled ?? 0;

    // Âmes de Héros : uniquement route Villes, montant fixe qui grimpe doucement
    // (monnaie rare volontairement non-scalante, cf. economy.js).
    if (route.rewardMult.heroSouls > 0) {
      gains.heroSouls = Math.max(1, Math.floor(2 + level / 20));
    }

    // Cristaux d'XP : monnaie EXCLUSIVE à l'amélioration des héros (voir
    // upgradeCurrency). Le gacha en donne, mais pas assez pour entretenir
    // jusqu'à 5 héros — sans une source régulière en combat, les héros
    // resteraient bloqués à leur niveau d'obtention.
    //
    // Le gain est PROPORTIONNEL au nombre de héros déployés, et c'est le
    // point clé de l'équilibrage du multi-héros : la puissance d'une unité
    // croît exponentiellement avec son niveau, donc partager un budget fixe
    // entre 2 héros donne toujours MOINS que de tout mettre sur un seul.
    // Sans cette proportionnalité, déployer un héros de plus resterait
    // pénalisant (mesuré : -6 niveaux) et débloquer un emplacement serait
    // encore une fausse récompense. Ici, chaque héros déployé apporte son
    // propre revenu d'XP : il monte au même rythme que s'il était seul.
    const deployedHeroes = Math.max(1, Math.min(this.activeHeroes.length, this.heroSlotCount));
    gains.xp = base.mulNum(HERO_XP_PER_BATTLE * deployedHeroes * (1 + g.lootPct));

    // Premier passage sur ce niveau => gemmes bonus (+ jalon tous les 25).
    const isNewBest = level >= prog.best;
    if (isNewBest) {
      gains.gems += GEMS.perNewLevel;
      if (level % GEMS.milestoneEvery === 0) gains.gems += GEMS.milestoneAmount;
    }

    this.addResource('gold', gains.gold);
    this.addResource('gear', gains.gear);
    this.addResource('villagers', gains.villagers);
    this.addResource('xp', gains.xp);
    this.resources.heroSouls += gains.heroSouls;
    this.resources.gems += gains.gems;

    // Avancement : on passe au niveau suivant (sauf au plafond, où l'on farme
    // sur place en attendant un NG+ — voir prestige()).
    // `prog.holding` (posé après une défaite) fige le niveau : le joueur
    // rejoue le même tant qu'il n'a pas choisi de reprendre la progression.
    prog.best = Math.max(prog.best, level);
    if (level < MAX_LEVEL && !prog.holding) prog.level = level + 1;
    prog.blocked = false;

    this.emit();
    return { victory: true, gains, newLevel: prog.level, isNewBest, holding: prog.holding };
  }

  /** Relance manuelle après une défaite (débloque la route).
   *  NE lève PAS le verrou de progression (`holding`) : relancer un combat
   *  et décider de repartir en avant sont deux choix distincts. */
  unblockRoute (routeId = this.activeRoute) {
    this.routes[routeId].blocked = false;
    this.emit();
  }

  /** Reprend la progression : lève le verrou ET avance d'un niveau.
   *  Utilisé par le bouton « Tenter le niveau suivant » de l'écran de
   *  victoire quand le joueur est bloqué sur place après une défaite.
   *  Sans l'avancement explicite, lever le seul verrou relancerait le MÊME
   *  niveau (celui qu'on vient de gagner), pas le suivant.
   *  @returns {number} le niveau à jouer désormais */
  advanceLevel (routeId = this.activeRoute) {
    const prog = this.routes[routeId];
    prog.holding = false;
    prog.blocked = false;
    if (prog.level < MAX_LEVEL) prog.level++;
    this.emit();
    return prog.level;
  }

  /** Pose ou lève le verrou de progression d'une route.
   *  Verrou actif => les victoires ne font plus avancer de niveau, le joueur
   *  farme sur place. Posé automatiquement après une défaite, levé par le
   *  joueur quand il s'estime prêt (ou posé volontairement pour farmer). */
  setHolding (routeId = this.activeRoute, holding = true) {
    this.routes[routeId].holding = holding;
    this.emit();
  }

  /** Le joueur peut-il lancer un NG+ ? (spec : niveau 1000 sur la route Villes) */
  canPrestige () {
    return this.routes.cities.best >= MAX_LEVEL;
  }

  /** Nouveau Game + : retour au niveau 1 sur les 3 routes, tout le reste est
   *  conservé (héros, troupes, équipement, améliorations). Les nombres changent
   *  d'ordre de grandeur et le joueur gagne un bonus permanent (balance.js). */
  prestige () {
    if (!this.canPrestige()) return false;
    this.ngPlus++;
    for (const r of ROUTES) {
      this.routes[r.id].level = 1;
      this.routes[r.id].best = 1;
      this.routes[r.id].blocked = false;
    }
    // Les ressources scalantes sont remises à zéro : elles n'ont plus de valeur
    // à la nouvelle échelle (1 or d'avant = 0.000001 or de maintenant).
    this.resources.gold = BN(0);
    this.resources.gear = BN(0);
    this.resources.villagers = BN(0);
    this.emit();
    return true;
  }

  // ================================================================ UPGRADES

  /** Coût d'amélioration d'une troupe/héros (BigNum, en or). */
  unitUpgradeCost (kind, id) {
    const def = kind === 'hero' ? HEROES_BY_ID[id] : TROOPS_BY_ID[id];
    const owned = kind === 'hero' ? this.heroes[id] : this.troops[id];
    if (!def || !owned) return BN(0);
    const tier = kind === 'hero' ? HERO_STAR_TIERS[def.starTier] : (RARITIES[def.rarity] ?? RARITIES.common);
    // Les héros coûtent 4x plus cher : ils sont bien plus puissants qu'une troupe.
    const factor = tier.power * (kind === 'hero' ? 4 : 1);
    return Balance.unitUpgradeCost(owned.level, factor).mul(Balance.ngPlayerMultiplier(this.ngPlus));
  }

  /** Améliore une unité de N niveaux si la monnaie correspondante suffit
   *  (Or pour une troupe, Cristaux d'XP pour un héros — voir
   *  upgradeCurrency). @returns {number} niveaux achetés */
  upgradeUnit (kind, id, times = 1) {
    const owned = kind === 'hero' ? this.heroes[id] : this.troops[id];
    if (!owned) return 0;
    let bought = 0;
    for (let i = 0; i < times; i++) {
      const cost = this.unitUpgradeCost(kind, id);
      if (!this.spendUpgradeCost(cost, kind)) break;
      owned.level++;
      bought++;
    }
    if (bought) this.emit();
    return bought;
  }

  /** Combien de niveaux peut-on acheter avec la monnaie disponible ? (bouton "MAX") */
  maxAffordableUnitLevels (kind, id, hardCap = 500) {
    const owned = kind === 'hero' ? this.heroes[id] : this.troops[id];
    if (!owned) return 0;
    let purse = this.resources[this.upgradeCurrency(kind)].clone();
    let n = 0, lvl = owned.level;
    const def = kind === 'hero' ? HEROES_BY_ID[id] : TROOPS_BY_ID[id];
    const tier = kind === 'hero' ? HERO_STAR_TIERS[def.starTier] : (RARITIES[def.rarity] ?? RARITIES.common);
    const factor = tier.power * (kind === 'hero' ? 4 : 1);
    while (n < hardCap) {
      const cost = Balance.unitUpgradeCost(lvl, factor).mul(Balance.ngPlayerMultiplier(this.ngPlus));
      if (!purse.gte(cost)) break;
      purse = purse.sub(cost);
      lvl++; n++;
    }
    return n;
  }

  /** Coût d'une amélioration globale (BigNum, indexé sur le niveau courant). */
  globalUpgradeCost (upgradeId) {
    const def = GLOBAL_UPGRADES.find(u => u.id === upgradeId);
    const rank = this.upgrades[upgradeId] ?? 0;
    // Indexé sur la récompense du meilleur niveau atteint : le coût reste
    // pertinent quel que soit l'avancement.
    const scale = Balance.levelReward(Math.max(1, this.routes.cities.best), this.ngPlus);
    return Balance.globalUpgradeCost(rank, def.baseCost, def.costGrowth).mul(scale).mulNum(0.35);
  }

  /** Achète un rang d'amélioration globale. */
  buyGlobalUpgrade (upgradeId) {
    const def = GLOBAL_UPGRADES.find(u => u.id === upgradeId);
    if (!def) return false;
    const rank = this.upgrades[upgradeId] ?? 0;
    if (def.maxRank !== null && rank >= def.maxRank) return false;
    const cost = this.globalUpgradeCost(upgradeId);
    if (!this.spend('gold', cost)) return false;
    this.upgrades[upgradeId] = rank + 1;
    this.emit();
    return true;
  }

  // ==================================================================== GACHA

  /** Coût d'un tirage sur une bannière (BigNum ou number selon la monnaie). */
  gachaCost (bannerId, bulk = false) {
    const b = GACHA[bannerId];
    const count = bulk ? b.bulkSize : 1;
    if (b.currency === 'heroSouls') {
      // Coût fixe croissant : +6% par tirage déjà effectué.
      const unit = b.fixedCost * Math.pow(b.costGrowth, this.gacha[bannerId].rolls);
      return Math.ceil(unit * count * (bulk ? b.bulkDiscount : 1));
    }
    const scale = Balance.levelReward(Math.max(1, this.routes[this.activeRoute].best), this.ngPlus);
    return scale.mulNum(b.costMult * count * (bulk ? b.bulkDiscount : 1));
  }

  /** Effectue 1 ou 10 tirages. @returns {Array} liste des résultats */
  rollGacha (bannerId, bulk = false) {
    const b = GACHA[bannerId];
    const cost = this.gachaCost(bannerId, bulk);
    if (!this.spend(b.currency, cost)) return null;

    const count = bulk ? b.bulkSize : 1;
    const results = [];
    for (let i = 0; i < count; i++) {
      // Garantie du x10 : le dernier tirage est au moins "rare".
      const forceMin = bulk && i === count - 1 ? b.bulkGuarantee : null;
      results.push(this._singleRoll(bannerId, forceMin));
    }
    this.emit();
    return results;
  }

  _singleRoll (bannerId, forceMin = null) {
    const b = GACHA[bannerId];
    const counter = this.gacha[bannerId];
    counter.rolls++;
    counter.sincelegendary++;

    // Bannière héros : table à 8 branches distincte (2 tiers héros + 6
    // filler), traitée à part — voir _singleHeroBannerRoll.
    if (b.pool === 'heroes') return this._singleHeroBannerRoll(b, counter);

    let rarity;
    if (counter.sincelegendary >= b.pity) {
      rarity = 'legendary';
    } else {
      const r = Math.random();
      let acc = 0;
      rarity = 'common';
      for (const [rar, p] of Object.entries(b.odds)) {
        acc += p;
        if (r <= acc) { rarity = rar; break; }
      }
      if (forceMin === 'rare' && rarity === 'common') rarity = 'rare';
    }
    if (rarity === 'legendary') counter.sincelegendary = 0;

    if (b.pool === 'gear') return this._rollGearPiece(rarity);
    return this._rollUnit(b.pool, rarity);
  }

  /** Bannière héros : 8 issues (fourStar/fiveStar/gems/xp/gearEpic/
   *  gearLegendary/itemT1/itemT2, voir GACHA.heroes.odds dans economy.js).
   *  Seul le 5★ a une pity (les 6 issues filler n'en ont pas — elles restent
   *  volontairement aléatoires, le pity ne protège que contre la malchance
   *  sur le héros le plus rare). */
  _singleHeroBannerRoll (b, counter) {
    let outcome;
    if (counter.sincelegendary >= b.pity) {
      outcome = 'fiveStar';
    } else {
      const r = Math.random();
      let acc = 0;
      outcome = 'xp'; // filet de sécurité si les odds ne sommaient pas exactement à 1 (ne doit jamais servir)
      for (const [key, p] of Object.entries(b.odds)) {
        acc += p;
        if (r <= acc) { outcome = key; break; }
      }
    }
    if (outcome === 'fiveStar') counter.sincelegendary = 0;

    switch (outcome) {
      case 'fourStar':
      case 'fiveStar':
        return this._rollUnit('heroes', outcome);
      case 'gems':
        return this._rollFixedGems();
      case 'gearEpic':
        return this._rollGearPiece('epic');
      case 'gearLegendary':
        return this._rollGearPiece('legendary');
      case 'itemT1':
        return this._rollItemComponent(1);
      case 'itemT2':
        return this._rollItemComponent(2);
      case 'xp':
      default:
        return this._rollXpOrb();
    }
  }

  /** Filler "gems" de la bannière héros : montant fixe (HERO_BANNER_GEMS_REWARD). */
  _rollFixedGems () {
    this.addResource('gems', HERO_BANNER_GEMS_REWARD);
    return { type: 'currency', currencyId: 'gems', amount: HERO_BANNER_GEMS_REWARD };
  }

  /** Filler "xp" de la bannière héros : palier discret selon la progression
   *  du joueur (voir XP_ORB_TIERS), montant réel calculé via Balance.levelReward
   *  pour rester pertinent quel que soit l'avancement. */
  _rollXpOrb () {
    const level = Math.max(1, this.routes[this.activeRoute].best);
    const gameTier = Balance.tierOf(level);
    const orbTier = XP_ORB_TIERS.find(t => gameTier <= t.maxTier) ?? XP_ORB_TIERS[XP_ORB_TIERS.length - 1];
    const amount = Balance.levelReward(level, this.ngPlus).mulNum(orbTier.power);
    this.addResource('xp', amount);
    return { type: 'xp', tier: orbTier, amount };
  }

  /** Filler "itemT1"/"itemT2" de la bannière héros : ajoute un composant
   *  d'item (ITEMS filtrés par tier) à l'inventaire, comme un craft gratuit. */
  _rollItemComponent (tier) {
    const list = ITEMS.filter(i => i.tier === tier);
    if (list.length === 0) return { type: 'empty' };
    const item = list[Math.floor(Math.random() * list.length)];
    this.itemInventory[item.id] = (this.itemInventory[item.id] ?? 0) + 1;
    return { type: 'itemComponent', item };
  }

  /** Tirage d'une troupe ou d'un héros du tier donné (rarity pour troupes,
   *  fourStar/fiveStar pour héros — deux systèmes distincts, voir units.js). */
  _rollUnit (pool, rarity) {
    const isHero = pool === 'heroes';
    const list = isHero
      ? HEROES.filter(h => h.starTier === rarity)
      : TROOPS.filter(t => t.rarity === rarity);
    if (list.length === 0) return { type: 'empty' };
    const def = list[Math.floor(Math.random() * list.length)];
    const bag = isHero ? this.heroes : this.troops;

    if (!bag[def.id]) {
      // Nouvelle unité débloquée.
      bag[def.id] = isHero ? { level: 1, constellation: 0, shards: 0 } : { level: 1, stars: 0, shards: 0 };
      if (isHero) {
        // Un héros fraîchement obtenu a besoin de ses propres emplacements
        // d'équipement, et rejoint la compo s'il reste de la place.
        this._ensureHeroLoadout(def.id);
        if (this.activeHeroes.length < this.heroSlotCount) this.activeHeroes.push(def.id);
      }
      return { type: 'new', pool, def, rarity };
    }
    // Doublon : fragments, et étoile/constellation quand le seuil est atteint.
    const owned = bag[def.id];
    if (isHero) {
      owned.shards += HERO_DUPLICATE_SHARDS[rarity];
      const need = HERO_STAR_TIERS[rarity].shardsToConstellation;
      let starred = false;
      while (owned.shards >= need && owned.constellation < MAX_CONSTELLATION) {
        owned.shards -= need;
        owned.constellation++;
        starred = true;
      }
      return { type: 'dupe', pool, def, rarity, starred, shards: owned.shards, need };
    }
    owned.shards += DUPLICATE_SHARDS[rarity];
    const need = RARITIES[rarity].shardsToStar;
    let starred = false;
    while (owned.shards >= need && owned.stars < MAX_STARS) {
      owned.shards -= need;
      owned.stars++;
      starred = true;
    }
    return { type: 'dupe', pool, def, rarity, starred, shards: owned.shards, need };
  }

  /** Génère une pièce d'équipement aléatoire (couche 1, style Fort King God). */
  _rollGearPiece (rarity) {
    const slot = GEAR_SLOTS[Math.floor(Math.random() * GEAR_SLOTS.length)];
    const pool = GEAR_STAT_POOL[slot.id];
    const power = RARITIES[rarity].power;

    // 1 stat principale garantie + 0 à 3 stats secondaires selon la rareté.
    const stats = {};
    for (const [k, v] of Object.entries(pool.main)) stats[k] = v * power;
    const subCount = { common: 0, rare: 1, epic: 2, legendary: 3 }[rarity];
    const subKeys = Object.keys(pool.sub);
    for (let i = 0; i < subCount && subKeys.length; i++) {
      const k = subKeys.splice(Math.floor(Math.random() * subKeys.length), 1)[0];
      stats[k] = (stats[k] ?? 0) + pool.sub[k] * power;
    }

    const prefix = GEAR_PREFIXES[rarity][Math.floor(Math.random() * GEAR_PREFIXES[rarity].length)];
    const piece = {
      uid: gearUid++, slot: slot.id, rarity, level: 1, stats,
      name: `${slot.name} ${prefix}`,
    };
    this.gearInventory.push(piece);

    // Auto-équipement sur le héros principal si son slot est vide (confort
    // mobile). Les autres héros s'équipent manuellement : équiper d'office
    // toute l'équipe retirerait au joueur le choix qui fait l'intérêt d'un
    // équipement par héros.
    const main = this.activeHero;
    if (main) {
      this._ensureHeroLoadout(main);
      if (!this.equipped[main][slot.id]) this.equipped[main][slot.id] = piece.uid;
    }
    return { type: 'gear', piece, rarity };
  }

  // =========================================================== EQUIPEMENT

  /** Trouve le héros qui porte actuellement une pièce donnée, ou null. */
  gearWornBy (uid) {
    for (const [heroId, worn] of Object.entries(this.equipped)) {
      for (const slot of GEAR_SLOTS) {
        if (worn?.[slot.id] === uid) return heroId;
      }
    }
    return null;
  }

  /** Équipe une pièce sur un héros.
   *  Une pièce ne peut être portée que par UN seul héros : si elle est déjà
   *  portée ailleurs, elle est d'abord retirée à son porteur précédent.
   *  Sans cette règle, la même arme équiperait les 5 héros à la fois, ce qui
   *  reviendrait à multiplier l'équipement du joueur par 5. */
  equipGear (uid, heroId = this.activeHero) {
    const piece = this.gearInventory.find(p => p.uid === uid);
    if (!piece || !heroId || !this.heroes[heroId]) return false;
    this._ensureHeroLoadout(heroId);

    const previous = this.gearWornBy(uid);
    if (previous === heroId) return false;             // déjà en place
    if (previous) this.equipped[previous][piece.slot] = null;

    this.equipped[heroId][piece.slot] = uid;
    this.emit();
    return true;
  }

  /** Retire la pièce portée dans un slot donné. */
  unequipGear (slotId, heroId = this.activeHero) {
    if (!this.equipped[heroId]?.[slotId]) return false;
    this.equipped[heroId][slotId] = null;
    this.emit();
    return true;
  }

  /** Coût d'amélioration d'une pièce (en Matos). */
  gearUpgradeCost (uid) {
    const piece = this.gearInventory.find(p => p.uid === uid);
    if (!piece) return BN(0);
    const scale = Balance.levelReward(Math.max(1, this.routes.dungeons.best), this.ngPlus);
    return scale.mulNum(GEAR_UPGRADE.baseCost * Math.pow(GEAR_UPGRADE.costGrowth, piece.level - 1));
  }

  upgradeGear (uid) {
    const piece = this.gearInventory.find(p => p.uid === uid);
    if (!piece || piece.level >= GEAR_UPGRADE.maxLevel) return false;
    if (!this.spend('gear', this.gearUpgradeCost(uid))) return false;
    piece.level++;
    this.emit();
    return true;
  }

  /** Revend une pièce non équipée contre un peu de Matos. */
  sellGear (uid) {
    const i = this.gearInventory.findIndex(p => p.uid === uid);
    if (i < 0) return false;
    const piece = this.gearInventory[i];
    // Pas de vente d'une pièce portée — par N'IMPORTE lequel des héros.
    if (this.gearWornBy(uid)) return false;
    const scale = Balance.levelReward(Math.max(1, this.routes.dungeons.best), this.ngPlus);
    this.addResource('gear', scale.mulNum(0.4 * RARITIES[piece.rarity].power));
    this.gearInventory.splice(i, 1);
    this.emit();
    return true;
  }

  // ================================================================= ITEMS

  /** Coût de craft d'un item (or + matos), indexé sur le niveau atteint. */
  itemCraftCost (itemId) {
    const item = ITEMS_BY_ID[itemId];
    const goldScale = Balance.levelReward(Math.max(1, this.routes.cities.best), this.ngPlus);
    const gearScale = Balance.levelReward(Math.max(1, this.routes.dungeons.best), this.ngPlus);
    return {
      gold: goldScale.mulNum(item.cost.gold),
      gear: gearScale.mulNum(item.cost.gear),
    };
  }

  /** A-t-on les composants requis pour cet item ? */
  hasComponents (itemId) {
    const item = ITEMS_BY_ID[itemId];
    if (!item.buildsFrom) return true;
    const need = {};
    for (const c of item.buildsFrom) need[c] = (need[c] ?? 0) + 1;
    return Object.entries(need).every(([id, n]) => (this.itemInventory[id] ?? 0) >= n);
  }

  /** Craft un item : consomme les composants et les ressources. */
  craftItem (itemId) {
    const item = ITEMS_BY_ID[itemId];
    if (!item || !this.hasComponents(itemId)) return false;
    const cost = this.itemCraftCost(itemId);
    if (!this.canAfford('gold', cost.gold) || !this.canAfford('gear', cost.gear)) return false;

    this.spend('gold', cost.gold);
    this.spend('gear', cost.gear);
    for (const c of item.buildsFrom ?? []) this.itemInventory[c]--;
    this.itemInventory[itemId] = (this.itemInventory[itemId] ?? 0) + 1;

    // Les composants viennent d'être consommés : si l'un d'eux était équipé
    // (sur n'importe quel héros) et qu'il n'en reste plus assez, on libère
    // les slots en trop — sinon un héros porterait un item qui n'existe plus.
    for (const c of item.buildsFrom ?? []) {
      while (this._equippedCount(c) > (this.itemInventory[c] ?? 0)) {
        if (!this._unequipOne(c)) break;   // sécurité anti-boucle infinie
      }
    }
    this.emit();
    return true;
  }

  /** Combien d'exemplaires d'un item sont équipés, TOUS héros confondus. */
  _equippedCount (itemId) {
    let n = 0;
    for (const slots of Object.values(this.itemSlots)) {
      for (const s of slots) if (s === itemId) n++;
    }
    return n;
  }

  /** Retire un exemplaire d'un item, où qu'il soit équipé. @returns {boolean} */
  _unequipOne (itemId) {
    for (const slots of Object.values(this.itemSlots)) {
      const idx = slots.indexOf(itemId);
      if (idx >= 0) { slots[idx] = null; return true; }
    }
    return false;
  }

  /** Équipe un item dans un slot d'un héros (ou le retire si itemId est null).
   *  Un même exemplaire ne peut pas servir deux fois : on vérifie le nombre
   *  possédé contre le nombre déjà équipé sur L'ENSEMBLE des héros. */
  equipItem (slotIndex, itemId, heroId = this.activeHero) {
    if (slotIndex < 0 || slotIndex >= ITEM_SLOTS) return false;
    if (!heroId || !this.heroes[heroId]) return false;
    this._ensureHeroLoadout(heroId);

    if (itemId) {
      // L'exemplaire éventuellement déjà dans CE slot se libère, sinon
      // remplacer un item par lui-même serait refusé au dernier exemplaire.
      const alreadyHere = this.itemSlots[heroId][slotIndex] === itemId ? 1 : 0;
      if ((this.itemInventory[itemId] ?? 0) <= this._equippedCount(itemId) - alreadyHere) return false;
    }
    this.itemSlots[heroId][slotIndex] = itemId;
    this.emit();
    return true;
  }

  // ================================================================== ARMEE

  /** Modifie le nombre d'unités d'un type dans la composition (respecte les slots). */
  setTroopCount (troopId, count) {
    const def = TROOPS_BY_ID[troopId];
    if (!def || !this.troops[troopId]) return false;
    count = Math.max(0, Math.floor(count));

    const others = this.army.filter(s => s.troopId !== troopId)
      .reduce((sum, s) => sum + (TROOPS_BY_ID[s.troopId]?.cost ?? 0) * s.count, 0);
    const maxCount = Math.floor((this.armySlots - others) / def.cost);
    count = Math.min(count, Math.max(0, maxCount));

    const existing = this.army.find(s => s.troopId === troopId);
    if (existing) existing.count = count;
    else if (count > 0) this.army.push({ troopId, count });
    this.army = this.army.filter(s => s.count > 0);
    this.emit();
    return true;
  }

  /** Remplit automatiquement l'armée avec les meilleures troupes possédées.
   *
   *  HEURISTIQUE PAR ROLES (testée avec tools/simulate.js)
   *  Une armée mono-type perd beaucoup plus souvent qu'une armée équilibrée :
   *  que des tanks => trop lent, le chrono tombe ; que des DPS fragiles => les
   *  tours nettoient tout. On répartit donc les places en trois rôles :
   *      40% front  : la troupe qui encaisse le mieux par place
   *      40% dégâts : la troupe qui tape le plus fort par place
   *      20% portée : une troupe à distance (>= 4 cases) pour finir les tours
   *  Le reste est comblé par le meilleur score global.
   *  Le joueur peut évidemment tout régler à la main dans l'onglet Armée. */
  autoFillArmy () {
    const owned = Object.keys(this.troops).map(id => TROOPS_BY_ID[id]).filter(Boolean);
    if (owned.length === 0) return;

    const scored = owned.map(def => {
      const stats = this.troopCombatStats(def.id);
      const dps = rawDps(stats);
      return {
        def,
        tank: stats.hp / def.cost,                       // encaissement par place
        dps: dps / def.cost,                             // dégâts par place
        ranged: def.range >= 4 ? dps / def.cost : 0,     // dégâts à distance
        score: (stats.hp * 0.5 + dps * 3) / def.cost,    // score général
      };
    });

    const best = (key) => scored.filter(s => s[key] > 0).sort((a, b) => b[key] - a[key])[0]?.def ?? null;
    const roles = [
      { def: best('tank'), share: 0.40 },
      { def: best('dps'), share: 0.40 },
      { def: best('ranged'), share: 0.20 },
    ];

    this.army = [];
    let remaining = this.armySlots;
    const add = (def, count) => {
      if (!def || count <= 0) return;
      const existing = this.army.find(s => s.troopId === def.id);
      if (existing) existing.count += count;
      else this.army.push({ troopId: def.id, count });
      remaining -= count * def.cost;
    };

    const total = this.armySlots;
    for (const role of roles) {
      if (!role.def) continue;
      add(role.def, Math.floor((total * role.share) / role.def.cost));
    }
    // Places restantes : on complète avec la meilleure troupe globale, puis les
    // plus petites unités pour ne pas gaspiller une place isolée.
    const byScore = [...scored].sort((a, b) => b.score - a.score);
    for (const s of byScore) {
      if (remaining <= 0) break;
      add(s.def, Math.floor(remaining / s.def.cost));
    }
    this.army = this.army.filter(s => s.count > 0);
    this.emit();
  }

  // =============================================================== GEMMES

  /** Convertit des gemmes en ressource (monnaie premium universelle). */
  convertGems (currencyId) {
    const cost = GEMS.convertCost[currencyId];
    if (!cost || this.resources.gems < cost) return false;
    this.resources.gems -= cost;
    if (currencyId === 'heroSouls') {
      this.resources.heroSouls += GEMS.convertAmount * 10;
    } else {
      const scale = Balance.levelReward(Math.max(1, this.routes[this.activeRoute].best), this.ngPlus);
      this.addResource(currencyId, scale.mulNum(GEMS.convertAmount));
    }
    this.emit();
    return true;
  }

  // ============================================================= HORS-LIGNE

  /** Calcule et crédite les gains hors-ligne au retour du joueur.
   *  Hypothèse : le joueur était en mode auto sur son niveau courant.
   *  @returns {object|null} récapitulatif à afficher, ou null si trop court */
  claimOfflineGains (now = Date.now()) {
    if (!this.settings.auto) return null;
    const elapsedSec = Math.max(0, (now - this.lastSeen) / 1000);
    if (elapsedSec < 60) return null;

    const capped = Math.min(elapsedSec, IDLE.offlineCapHours * 3600);
    const battles = Math.floor(capped / IDLE.estimatedBattleSeconds * IDLE.offlineEfficiency);
    if (battles <= 0) return null;

    const route = this.routeDef;
    const g = this.globalBonuses();
    const base = Balance.levelReward(this.level, this.ngPlus).mulNum(battles);

    const gains = {
      gold: base.mulNum(route.rewardMult.gold * (1 + g.goldPct)),
      gear: base.mulNum(route.rewardMult.gear * (1 + g.lootPct)),
      villagers: base.mulNum(route.rewardMult.villagers * (1 + g.lootPct)),
      heroSouls: route.rewardMult.heroSouls > 0 ? battles * Math.max(1, Math.floor(2 + this.level / 20)) : 0,
    };
    this.addResource('gold', gains.gold);
    this.addResource('gear', gains.gear);
    this.addResource('villagers', gains.villagers);
    this.resources.heroSouls += gains.heroSouls;

    this.lastSeen = now;
    this.emit();
    return { battles, seconds: capped, gains };
  }

  // ============================================================ SERIALISATION

  toJSON () {
    return {
      version: GameConfig.save.version,
      resources: {
        gold: this.resources.gold.toJSON(),
        gear: this.resources.gear.toJSON(),
        villagers: this.resources.villagers.toJSON(),
        heroSouls: this.resources.heroSouls,
        gems: this.resources.gems,
        xp: this.resources.xp.toJSON(),
      },
      routes: this.routes,
      activeRoute: this.activeRoute,
      troops: this.troops,
      heroes: this.heroes,
      activeHeroes: this.activeHeroes,
      // Conservé pour qu'une sauvegarde écrite ici reste lisible par une
      // version antérieure du jeu (elle y retrouvera au moins son héros
      // principal au lieu de repartir sans héros).
      activeHero: this.activeHero,
      army: this.army,
      upgrades: this.upgrades,
      gearInventory: this.gearInventory,
      equipped: this.equipped,
      itemInventory: this.itemInventory,
      itemSlots: this.itemSlots,
      gacha: this.gacha,
      ngPlus: this.ngPlus,
      settings: this.settings,
      lifetime: this.lifetime,
      lastSeen: Date.now(),
    };
  }

  loadJSON (data) {
    if (!data) return false;
    this.resources.gold = BigNum.fromJSON(data.resources?.gold);
    this.resources.gear = BigNum.fromJSON(data.resources?.gear);
    this.resources.villagers = BigNum.fromJSON(data.resources?.villagers);
    this.resources.heroSouls = data.resources?.heroSouls ?? 0;
    this.resources.gems = data.resources?.gems ?? 0;
    // `xp` est arrivée après les autres monnaies : une sauvegarde antérieure
    // n'a pas ce champ, d'où le repli sur 0 plutôt qu'un NaN silencieux.
    this.resources.xp = BigNum.fromJSON(data.resources?.xp ?? 0);

    Object.assign(this.routes, data.routes ?? {});
    this.activeRoute = data.activeRoute ?? 'cities';
    this.troops = data.troops ?? this.troops;
    // Migration : les sauvegardes d'avant le système de Constellation (voir
    // JOURNAL.md, "étoiles fixes façon Genshin") stockaient `stars` sur les
    // héros au lieu de `constellation`. Un héros migré sans ce champ a
    // `owned.constellation === undefined`, ce qui rend `unitPowerFactor` NaN
    // et affiche 0 PV / 0 DPS partout, SANS AUCUNE ERREUR — voir [BUG-12]
    // dans docs/BUGS.md. On force donc le champ à exister sur CHAQUE héros
    // restauré, quelle que soit la provenance de la sauvegarde.
    this.heroes = data.heroes ?? this.heroes;
    for (const owned of Object.values(this.heroes)) {
      if (typeof owned.constellation !== 'number') owned.constellation = owned.stars ?? 0;
    }
    this.army = data.army ?? this.army;
    Object.assign(this.upgrades, data.upgrades ?? {});
    this.gearInventory = data.gearInventory ?? [];
    // Repart d'un uid supérieur à tout ce qui existe (évite les collisions).
    gearUid = this.gearInventory.reduce((m, p) => Math.max(m, p.uid + 1), 1);
    this.itemInventory = data.itemInventory ?? {};

    // --- héros déployés -----------------------------------------------------
    // `activeHeroes` (tableau) a remplacé `activeHero` (identifiant unique).
    // Une sauvegarde antérieure n'a que le second : on en fait une compo d'un
    // seul héros plutôt que de laisser le joueur sans héros du tout.
    if (Array.isArray(data.activeHeroes)) {
      this.activeHeroes = data.activeHeroes.filter(id => this.heroes[id]);
    } else if (data.activeHero && this.heroes[data.activeHero]) {
      this.activeHeroes = [data.activeHero];
    }
    if (this.activeHeroes.length === 0) {
      const any = Object.keys(this.heroes)[0];
      if (any) this.activeHeroes = [any];
    }

    // --- équipement et items, désormais PAR HÉROS ---------------------------
    this.equipped = {};
    this.itemSlots = {};
    for (const id of Object.keys(this.heroes)) this._ensureHeroLoadout(id);

    const main = this.activeHero;
    // Ancien format : `equipped` était { [slotId]: uid } et `itemSlots` un
    // simple tableau — les deux valaient pour LE héros unique. On transfère
    // au héros principal, sinon le joueur perdrait tout son équipement.
    const oldGear = data.equipped && !Array.isArray(data.equipped)
      && GEAR_SLOTS.some(s => s.id in data.equipped);
    if (oldGear && main) {
      for (const s of GEAR_SLOTS) this.equipped[main][s.id] = data.equipped[s.id] ?? null;
    } else if (data.equipped) {
      for (const [heroId, worn] of Object.entries(data.equipped)) {
        if (!this.heroes[heroId] || !worn) continue;
        this._ensureHeroLoadout(heroId);
        for (const s of GEAR_SLOTS) this.equipped[heroId][s.id] = worn[s.id] ?? null;
      }
    }

    if (Array.isArray(data.itemSlots)) {
      // Ancien format. `slice(0, ITEM_SLOTS)` : le nombre de slots est passé
      // de 5 à 3, les items en trop sont simplement rendus à l'inventaire.
      if (main) {
        const kept = data.itemSlots.slice(0, ITEM_SLOTS);
        for (let i = 0; i < kept.length; i++) this.itemSlots[main][i] = kept[i] ?? null;
      }
    } else if (data.itemSlots) {
      for (const [heroId, slots] of Object.entries(data.itemSlots)) {
        if (!this.heroes[heroId] || !Array.isArray(slots)) continue;
        this._ensureHeroLoadout(heroId);
        const kept = slots.slice(0, ITEM_SLOTS);
        for (let i = 0; i < kept.length; i++) this.itemSlots[heroId][i] = kept[i] ?? null;
      }
    }

    this.gacha = data.gacha ?? this.gacha;
    this.ngPlus = data.ngPlus ?? 0;
    this.settings = { ...this.settings, ...(data.settings ?? {}) };
    this.lifetime = { ...this.lifetime, ...(data.lifetime ?? {}) };
    this.lastSeen = data.lastSeen ?? Date.now();
    this.emit();
    return true;
  }
}

/** Instance unique partagée par tout le jeu. */
export const gameState = new GameState();
export default gameState;
