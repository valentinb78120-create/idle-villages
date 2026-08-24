/* =============================================================================
 *  tools/simulate.js — Banc d'essai d'équilibrage (sans navigateur)
 * =============================================================================
 *  Le moteur (LevelGen + Combat + GameState) ne dépend ni de Phaser ni du DOM :
 *  on peut jouer des milliers de batailles en ligne de commande pour vérifier
 *  les courbes AVANT de toucher au jeu.
 *
 *  USAGE
 *    node tools/simulate.js run [nbBatailles]   # partie complète automatisée
 *    node tools/simulate.js spot [niveaux...]   # combats isolés à parité
 *
 *  MODE "run" (le plus utile)
 *    Rejoue une vraie partie : le robot dépense son or comme un joueur
 *    (améliorations des troupes déployées + bonus globaux), enchaîne les
 *    batailles, se prend les murs de palier, farme, et repart.
 *    On lit dans la sortie : la vitesse de progression, la durée moyenne d'un
 *    combat, et le nombre de batailles "perdues à farmer" par palier.
 * ========================================================================== */

import { GameState } from '../src/core/GameState.js';
import { generateLevel } from '../src/core/LevelGen.js';
import { Combat, BATTLE } from '../src/core/Combat.js';
import { GameConfig } from '../src/config/gameConfig.js';
import { Balance } from '../src/config/balance.js';
import { TROOPS } from '../src/config/units.js';
import { GLOBAL_UPGRADES } from '../src/config/economy.js';

/** Joue une bataille complète en accéléré. */
function runBattle (state, routeId, level) {
  const levelData = generateLevel({ routeId, level, ngPlus: state.ngPlus });
  const { army, heroes } = state.buildBattleLoadout(level);
  const combat = new Combat({ level: levelData, army, heroes });
  const step = 1 / GameConfig.combat.ticksPerSecond;
  let guard = 0;
  while (combat.state === BATTLE.RUNNING && guard < 20000) {
    combat.update(step);
    combat.events.length = 0;
    guard++;
  }
  return {
    victory: combat.state === BATTLE.VICTORY,
    time: combat.time,
    stats: combat.stats,
    levelStats: levelData.stats,
    // Cause de la défaite : armée anéantie ou chrono écoulé (deux problèmes
    // d'équilibrage très différents à corriger).
    reason: combat.state === BATTLE.VICTORY ? 'win'
      : (combat.aliveAttackers.length === 0 ? 'wipe' : 'timeout'),
    survivors: combat.aliveAttackers.length,
    progress: combat.destructionRatio,
  };
}

/** Niveau d'amélioration moyen des troupes déployées (pour diagnostiquer). */
function deployedLevel (state) {
  const levels = state.army.map(s => state.troops[s.troopId]?.level ?? 0);
  return levels.length ? levels.reduce((a, b) => a + b, 0) / levels.length : 0;
}

/** Niveau d'amélioration nécessaire pour être "à parité" avec le village. */
function parityLevel (level) {
  return level + Math.round(Balance.tierOf(level) * Math.log(2.2) / Math.log(1.135));
}

// ---------------------------------------------------------------------------
//  MODE "spot" — combats isolés avec un joueur pile à parité
// ---------------------------------------------------------------------------

/** Joueur théorique "à niveau" : ses troupes compensent exactement les sauts
 *  de palier (chaque palier = x2.2 de puissance = ~6.2 niveaux d'amélioration). */
function makeParityPlayer (level) {
  const state = new GameState();
  const tier = Balance.tierOf(level);
  const compensation = Math.round(tier * Math.log(2.2) / Math.log(1.135));
  const unitLevel = level + compensation;
  for (const t of TROOPS) state.troops[t.id] = { level: unitLevel, stars: 0, shards: 0 };
  state.heroes.gragnok = { level: unitLevel, constellation: 0, shards: 0 };
  state._ensureHeroLoadout('gragnok');
  state.activeHeroes = ['gragnok'];
  state.upgrades.army_slots = Math.min(40, Math.floor(level / 22));
  state.autoFillArmy();
  return state;
}

function modeSpot (levels) {
  const testLevels = levels.length ? levels : [1, 25, 50, 51, 100, 200, 400, 700, 1000];
  console.log('route      niveau  résultat  durée   armée       village (bât/murs/déf/garn)  pertes');
  console.log('-'.repeat(96));
  for (const routeId of ['cities', 'villages', 'dungeons']) {
    for (const level of testLevels) {
      const state = makeParityPlayer(level);
      state.activeRoute = routeId;
      state.routes[routeId].level = level;
      const r = runBattle(state, routeId, level);
      const armySize = state.army.reduce((s, a) => s + a.count, 0);
      const ls = r.levelStats;
      console.log(
        `${routeId.padEnd(10)} ${String(level).padStart(6)}  ` +
        `${(r.victory ? 'VICTOIRE' : 'défaite ').padEnd(9)} ` +
        `${r.time.toFixed(1).padStart(5)}s  ` +
        `${String(armySize + ' unités').padEnd(11)} ` +
        `${String(`${ls.buildings}/${ls.walls}/${ls.defenses}/${ls.garrison}`).padEnd(28)} ` +
        `${r.stats.troopsLost}`,
      );
    }
  }
}

// ---------------------------------------------------------------------------
//  MODE "run" — partie complète automatisée
// ---------------------------------------------------------------------------

/** Politique d'achat du robot : imite un joueur raisonnable.
 *  1. garde toujours les places d'armée à jour (le meilleur rapport puissance/or)
 *  2. puis monte les troupes déployées, la moins chère d'abord
 *  3. puis achète les bonus globaux offensifs/défensifs quand ils sont abordables */
function spendGold (state) {
  // 1) taille d'armée
  for (let i = 0; i < 3; i++) {
    if (!state.buyGlobalUpgrade('army_slots')) break;
  }
  // 2) bonus globaux (un rang à la fois, les moins chers d'abord)
  const globals = GLOBAL_UPGRADES.filter(u => u.id !== 'army_slots')
    .sort((a, b) => state.globalUpgradeCost(a.id).cmp(state.globalUpgradeCost(b.id)));
  for (const u of globals) {
    const cost = state.globalUpgradeCost(u.id);
    // On ne dépense en bonus global que si ça ne mange pas tout le trésor.
    if (state.resources.gold.ratio(cost) > 4) state.buyGlobalUpgrade(u.id);
  }
  // 3) améliorations de troupes : on monte toujours la moins chère
  let guard = 0;
  for (;;) {
    if (guard++ > 400) break;
    // Troupes de la compo + TOUS les héros déployés (le robot les monte au
    // même titre : sans ça, les héros secondaires resteraient niveau 1 et la
    // simulation sous-estimerait la puissance réelle d'une compo multi-héros).
    const candidates = state.army.map(s => ({ kind: 'troop', id: s.troopId }));
    for (const heroId of state.activeHeroes) candidates.push({ kind: 'hero', id: heroId });

    // Troupes et héros puisent dans des monnaies DIFFÉRENTES (Or vs Cristaux
    // d'XP) : on ne peut plus simplement prendre « la moins chère », les prix
    // ne sont pas comparables. On traite donc les deux budgets séparément.
    let bought = false;
    for (const kind of ['troop', 'hero']) {
      const pool = candidates.filter(c => c.kind === kind);
      let bestId = null, bestCost = null;
      for (const c of pool) {
        const cost = state.unitUpgradeCost(kind, c.id);
        if (!bestCost || cost.lt(bestCost)) { bestCost = cost; bestId = c.id; }
      }
      if (bestId && state.canAffordUpgrade(bestCost, kind)) {
        state.upgradeUnit(kind, bestId, 1);
        bought = true;
      }
    }
    if (!bought) break;
  }
}

/** Débloque des troupes au fil de la partie pour imiter les tirages de gacha. */
function simulateGachaUnlocks (state, battle) {
  const schedule = [
    { at: 15, id: 'goblin_archer' }, { at: 35, id: 'ghoul' }, { at: 60, id: 'troll' },
    { at: 90, id: 'ogre' }, { at: 120, id: 'necromancer' }, { at: 150, id: 'harpy' },
    { at: 220, id: 'bone_golem' }, { at: 300, id: 'lich' }, { at: 380, id: 'demon' },
  ];
  for (const s of schedule) {
    if (battle === s.at && !state.troops[s.id]) {
      state.troops[s.id] = { level: bestTroopLevel(state), stars: 0, shards: 0 };
    }
  }
  // Héros : un nouveau tous les ~120 combats. Ils rejoignent la composition
  // SI le joueur a débloqué l'emplacement (voir ARMY.heroSlotUnlocks) —
  // exactement comme en jeu, sinon la simulation surestimerait la puissance
  // d'un joueur qui n'a pas encore la progression requise.
  const grant = (id) => {
    if (state.heroes[id]) return;
    state.heroes[id] = { level: bestTroopLevel(state), constellation: 0, shards: 0 };
    state._ensureHeroLoadout(id);
    if (state.activeHeroes.length < state.heroSlotCount) state.activeHeroes.push(id);
  };
  if (battle === 120) grant('skarn');
  if (battle === 260) grant('morgath');
}

function bestTroopLevel (state) {
  return Math.max(1, ...Object.values(state.troops).map(t => t.level));
}

function modeRun (maxBattles) {
  const state = new GameState();
  state.activeRoute = 'cities';

  let defeats = 0, totalTime = 0;
  const reasons = {}; // répartition des causes de défaite
  const tierBattles = {}; // batailles passées dans chaque palier

  console.log('bataille  niveau  palier  résultat  durée   armée  niveau troupes  or restant');
  console.log('-'.repeat(72));

  for (let battle = 1; battle <= maxBattles; battle++) {
    simulateGachaUnlocks(state, battle);
    spendGold(state);
    state.autoFillArmy();

    const level = state.routes.cities.level;
    const tier = Balance.tierOf(level);
    tierBattles[tier] = (tierBattles[tier] ?? 0) + 1;

    const r = runBattle(state, 'cities', level);
    totalTime += r.time;
    if (!r.victory) defeats++;

    state.applyBattleResult('cities', level, r.victory, r.stats);
    // Le robot relance immédiatement ET reprend toujours la progression : une
    // défaite pose `holding` (le joueur humain, lui, choisit quand repartir —
    // voir GameState.setHolding). Sans cette ligne, le robot resterait figé
    // sur le même niveau après sa première défaite et la simulation ne
    // mesurerait plus la progression du tout.
    state.routes.cities.blocked = false;
    state.routes.cities.holding = false;

    if (!r.victory) reasons[r.reason] = (reasons[r.reason] ?? 0) + 1;

    if (battle % 25 === 0 || battle === 1) {
      const armySize = state.army.reduce((s, a) => s + a.count, 0);
      console.log(
        `${String(battle).padStart(8)}  ${String(level).padStart(6)}  ` +
        `${String(tier + 1).padStart(6)}  ${(r.victory ? 'VICTOIRE' : r.reason.padEnd(8)).padEnd(9)} ` +
        `${r.time.toFixed(1).padStart(5)}s  ${String(armySize).padStart(5)}  ` +
        `nv.troupes ${deployedLevel(state).toFixed(0)}/${parityLevel(level)}  ` +
        `${state.resources.gold.toString()}`,
      );
    }
  }

  const level = state.routes.cities.level;
  console.log('-'.repeat(72));
  console.log(`Niveau atteint : ${level} (palier ${Balance.tierOf(level) + 1}/20) en ${maxBattles} batailles`);
  console.log(`Défaites : ${defeats} (${((defeats / maxBattles) * 100).toFixed(1)}%) — ${JSON.stringify(reasons)}`);
  console.log(`Durée moyenne d'un combat : ${(totalTime / maxBattles).toFixed(1)}s`);
  console.log(`Temps de jeu simulé : ${(totalTime / 60).toFixed(0)} minutes`);
  console.log('Batailles par palier :', Object.entries(tierBattles)
    .map(([t, n]) => `P${Number(t) + 1}:${n}`).join(' '));
}

// ---------------------------------------------------------------------------
const [mode = 'run', ...rest] = process.argv.slice(2);
if (mode === 'spot') modeSpot(rest.map(Number).filter(n => n > 0));
else modeRun(Number(rest[0]) || 300);
