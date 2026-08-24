/* =============================================================================
 *  Combat.js — Moteur de bataille temps réel (logique pure, sans rendu)
 * =============================================================================
 *  GUIDE
 *  Ce module simule un assaut complet : déploiement, pathfinding, ciblage,
 *  dégâts, mort des unités, conditions de victoire. Il ne dessine RIEN : la
 *  scène Phaser (BattleScene.js) lit l'état et affiche. Ça permet de simuler un
 *  combat sans écran (tests d'équilibrage, calcul des gains hors-ligne).
 *
 *  BOUCLE
 *    update(dt) est appelée à pas FIXE (GameConfig.combat.ticksPerSecond).
 *    Un pas fixe garantit le même résultat quel que soit le framerate, et
 *    permet d'accélérer x2/x4 en faisant simplement plus de pas par frame.
 *
 *  UNITES DE MESURE
 *    - distances : en cases de la grille
 *    - temps     : en secondes de jeu
 *    - PV/dégâts : relatifs (1.0 = un défenseur standard du niveau, balance.js)
 *
 *  EVENEMENTS
 *    this.events contient les faits marquants du tick (attaques, dégâts, morts,
 *    projectiles). BattleScene les consomme puis vide la liste.
 * ========================================================================== */

import { CELL, findPath, hasLineOfSight, dist } from './Pathfinding.js';
import { Entity, KIND, SIDE } from './Entity.js';
import { computeDamage, clampStats, applyMods } from './Stats.js';
import { GameConfig } from '../config/gameConfig.js';
import { Balance, STAT_CAPS } from '../config/balance.js';

/** Etats possibles d'une bataille. */
export const BATTLE = { RUNNING: 'running', VICTORY: 'victory', DEFEAT: 'defeat' };

export class Combat {
  /**
   *  @param {object} o
   *    level      résultat de LevelGen.generateLevel()
   *    army       [{ def, stats, count }]  troupes du joueur (stats relatives)
   *    heroes     [{ def, stats, passives }] héros déployés (0 à 5)
   *    hero       forme ancienne, un seul héros — encore acceptée pour ne pas
   *               casser les appelants qui n'ont pas été mis à jour
   */
  constructor ({ level, army, heroes, hero }) {
    this.level = level;
    this.grid = level.grid;

    this.structures = level.structures;   // murs + bâtiments (déjà placés)
    this.soldiers = level.soldiers;       // défenseurs mobiles
    this.villagers = level.villagers;     // civils
    this.attackers = [];                  // troupes + héros du joueur

    this.time = 0;                        // secondes de jeu écoulées
    this.state = BATTLE.RUNNING;
    this.events = [];                     // consommés par le rendu

    // Statistiques de fin de combat (servent aux récompenses et au résumé).
    this.stats = {
      villagersKilled: 0, buildingsDestroyed: 0, wallsDestroyed: 0,
      soldiersKilled: 0, troopsLost: 0, damageDealt: 0,
    };

    this.auraTimer = 0;                   // force un calcul d'auras au 1er tick

    // Liste unique en interne, quelle que soit la forme reçue.
    const heroList = heroes ?? (hero ? [hero] : []);
    this._deploy(army, heroList);
    this._refreshTargetLists();
  }

  // =========================================================== DEPLOIEMENT

  /** Place les troupes du joueur sur le pourtour de la carte.
   *  Réparties en arc de cercle sur un côté tiré au hasard : ça reproduit le
   *  déploiement groupé de Clash of Clans (et évite d'encercler le village,
   *  ce qui rendrait les murs inutiles). */
  _deploy (army, heroList) {
    const W = this.grid.width, H = this.grid.height;
    const cx = W / 2, cy = H / 2;

    // Angle de départ aléatoire : le joueur attaque par un côté différent
    // à chaque bataille (variété visuelle, même village).
    const baseAngle = Math.random() * Math.PI * 2;
    const spread = 1.5; // largeur de l'arc de déploiement en radians

    const list = [];
    for (const stack of army) {
      for (let i = 0; i < stack.count; i++) list.push({ def: stack.def, stats: stack.stats });
    }

    const radius = Math.min(W, H) / 2 - 1.5;
    list.forEach((u, i) => {
      const t = list.length === 1 ? 0.5 : i / (list.length - 1);
      const angle = baseAngle + (t - 0.5) * spread;
      const jitter = (Math.random() - 0.5) * 1.2;
      const e = new Entity({
        def: u.def, side: SIDE.ATTACKER, kind: KIND.TROOP,
        stats: { ...u.stats },
        x: cx + Math.cos(angle) * (radius + jitter),
        y: cy + Math.sin(angle) * (radius + jitter),
        size: u.def.size ?? 1,
        flying: u.def.flying,
      });
      // Passif de la troupe (units.js) : même format et même moteur que les
      // passifs de héros et d'items, donc rien de spécifique à faire ici.
      if (u.def.passive) e.passives = [u.def.passive];
      this.attackers.push(e);
    });

    // --- héros : jusqu'à 5, étalés sur l'arc de déploiement ------------------
    this.heroes = [];
    heroList.forEach((hero, i) => {
      // Répartis sur une portion plus étroite que les troupes, pour qu'ils
      // restent groupés au centre de la vague plutôt qu'aux extrémités.
      const t = heroList.length === 1 ? 0.5 : i / (heroList.length - 1);
      const angle = baseAngle + (t - 0.5) * (spread * 0.5);
      const e = new Entity({
        def: hero.def, side: SIDE.ATTACKER, kind: KIND.HERO,
        stats: { ...hero.stats },
        x: cx + Math.cos(angle) * radius,
        y: cy + Math.sin(angle) * radius,
        size: hero.def.size ?? 2.5,
        flying: hero.def.flying,
      });
      e.passives = hero.passives ?? [];   // passif du héros + ses items LoL
      e.isHero = true;
      // Un cooldown indépendant par compétence, prêt dès le début du combat
      // (la première salve part donc immédiatement).
      e.abilityCooldowns = (hero.def.abilities ?? []).map(() => 0);
      this.heroes.push(e);
      this.attackers.push(e);
    });
    // Héros principal : conservé pour tout ce qui n'en vise qu'un seul.
    this.hero = this.heroes[0] ?? null;

    // Sécurité : ramène tout le monde dans les limites de la carte.
    for (const e of this.attackers) {
      e.x = Math.max(0.5, Math.min(W - 0.5, e.x));
      e.y = Math.max(0.5, Math.min(H - 0.5, e.y));
      // Premier calcul des stats effectives : sans ça, un passif qui agit dès
      // le départ (comme "charge", actif TANT QUE l'unité n'a pas frappé) ne
      // s'appliquerait jamais — les stats resteraient celles du repos jusqu'au
      // premier recalcul déclenché par autre chose.
      if (e.passives.length) this._rebuildStats(e);
    }
  }

  /** Recalcule les listes de cibles vivantes (appelé quand quelqu'un meurt). */
  _refreshTargetLists () {
    this.aliveAttackers = this.attackers.filter(e => e.alive);
    this.aliveStructures = this.structures.filter(e => e.alive);
    this.aliveSoldiers = this.soldiers.filter(e => e.alive);
    this.aliveVillagers = this.villagers.filter(e => e.alive);
    // Cibles valides pour les attaquants : tout ce qui appartient au village.
    this.defenderTargets = [...this.aliveSoldiers, ...this.aliveStructures];
  }

  // ================================================================ BOUCLE

  /** Avance la simulation d'un pas fixe. @param {number} dt secondes de jeu */
  update (dt) {
    if (this.state !== BATTLE.RUNNING) return;
    this.time += dt;

    // --- 0) auras des passifs de troupes -----------------------------------
    // Recalculées à intervalle fixe et NON à chaque tick : leur coût est
    // proportionnel au nombre de porteurs x le nombre d'unités, ce qui
    // deviendrait cher avec 300 troupes (voir auraIntervalSeconds).
    this.auraTimer -= dt;
    if (this.auraTimer <= 0) {
      this.auraTimer = GameConfig.combat.auraIntervalSeconds;
      this._updateAuras();
    }

    // --- 1) unités du joueur ------------------------------------------------
    for (const e of this.attackers) {
      if (e.alive) this._updateAttacker(e, dt);
    }
    // --- 2) défenseurs mobiles ---------------------------------------------
    for (const e of this.soldiers) {
      if (e.alive) this._updateSoldier(e, dt);
    }
    // --- 3) tours et donjon -------------------------------------------------
    for (const e of this.structures) {
      if (e.alive && (e.def.kind === 'defense' || e.def.kind === 'keep')) {
        this._updateTower(e, dt);
      }
    }
    // --- 4) villageois (fuite) ---------------------------------------------
    for (const e of this.villagers) {
      if (e.alive) this._updateVillager(e, dt);
    }
    // --- 5) passifs continus + compétences actives du héros -----------------
    // Chaque héros déployé a ses propres passifs continus, buffs et
    // compétences : ils tournent indépendamment les uns des autres.
    for (const h of this.heroes) {
      if (!h.alive) continue;
      this._updateHeroAuras(h, dt);
      this._updateHeroBuffs(h, dt);
      this._updateHeroAbilities(h, dt);
    }

    // --- 6) régénération ----------------------------------------------------
    for (const e of this.aliveAttackers) {
      if (e.stats.regen > 0 && e.alive) e.heal(e.maxHp * e.stats.regen * dt);
    }

    this._collectDead();
    this._checkEndConditions();
  }

  // ====================================================== UNITES DU JOUEUR

  _updateAttacker (e, dt) {
    e.attackCooldown -= dt;
    e.repathTimer -= dt;
    if (e.retargetTimer === undefined) e.retargetTimer = 0;
    e.retargetTimer -= dt;

    // Cible morte ou périmée => on en cherche une nouvelle.
    if (!e.target || !e.target.alive || e.retargetTimer <= 0) {
      const previous = e.target;
      e.target = this._pickTargetForAttacker(e);
      e.retargetTimer = GameConfig.combat.retargetIntervalSeconds;
      if (e.target !== previous) { e.path = null; e.repathTimer = 0; }
    }
    if (!e.target) return;

    const d = dist(e.x, e.y, e.target.x, e.target.y);
    const reach = e.stats.range + e.target.radius;

    if (d <= reach) {
      // A portée : on tape (et on arrête de bouger).
      this._tryAttack(e, e.target, dt);
      return;
    }

    // Hors de portée : on avance.
    if (e.flying) {
      this._moveStraight(e, e.target.x, e.target.y, dt);
    } else {
      this._moveAlongPath(e, e.target, dt);
    }
  }

  /** Choix de cible selon la préférence de l'unité (units.js -> target).
   *  'nearest'  le plus proche, tout confondu
   *  'defense'  tours en priorité (Harpie)
   *  'building' bâtiments en priorité (Ogre, Vex'ira)
   *  'unit'     défenseurs vivants en priorité (Goule, Démon, Skarn) */
  _pickTargetForAttacker (e) {
    const pref = e.def.target ?? 'nearest';
    let pool = null;

    if (pref === 'defense') {
      pool = this.aliveStructures.filter(s => s.def.kind === 'defense' || s.def.kind === 'keep');
    } else if (pref === 'building') {
      pool = this.aliveStructures.filter(s => s.kind === KIND.BUILDING);
    } else if (pref === 'unit') {
      pool = this.aliveSoldiers;
    }
    // Repli : plus rien dans la catégorie préférée => cible la plus proche.
    if (!pool || pool.length === 0) pool = this.defenderTargets;
    if (pool.length === 0) {
      // Il ne reste que des villageois (ou des murs) : on les poursuit.
      if (this.aliveVillagers.length) pool = this.aliveVillagers;
      else pool = this.aliveStructures;
    }
    if (!pool || pool.length === 0) return null;

    let best = null, bestD = Infinity;
    for (const t of pool) {
      if (!t.alive) continue;
      const d = dist(e.x, e.y, t.x, t.y) - t.radius;
      if (d < bestD) { bestD = d; best = t; }
    }

    // Opportunisme : un villageois qui passe à moins de 3 cases est croqué au
    // passage (c'est de la monnaie gratuite, et c'est drôle à regarder).
    if (best && this.aliveVillagers.length && e.kind !== KIND.HERO) {
      for (const v of this.aliveVillagers) {
        const d = dist(e.x, e.y, v.x, v.y);
        if (d < 3 && d < bestD) { bestD = d; best = v; }
      }
    }
    return best;
  }

  // ==================================================== DEFENSEURS MOBILES

  _updateSoldier (e, dt) {
    e.attackCooldown -= dt;
    e.repathTimer -= dt;
    if (e.retargetTimer === undefined) e.retargetTimer = 0;
    e.retargetTimer -= dt;

    if (!e.target || !e.target.alive || e.retargetTimer <= 0) {
      e.target = this._nearest(e, this.aliveAttackers);
      e.retargetTimer = GameConfig.combat.retargetIntervalSeconds;
      e.path = null;
    }

    if (!e.target) {
      // Aucune menace : retour au poste (évite que le village se vide).
      const dHome = dist(e.x, e.y, e.homeX ?? e.x, e.homeY ?? e.y);
      if (dHome > 1) this._moveStraight(e, e.homeX, e.homeY, dt);
      return;
    }

    const d = dist(e.x, e.y, e.target.x, e.target.y);
    const reach = e.stats.range + e.target.radius;
    if (d <= reach) { this._tryAttack(e, e.target, dt); return; }

    // Le défenseur ne poursuit que dans son rayon d'agression : au-delà, il
    // retourne défendre son secteur (sinon tout le village court après une
    // seule harpie à l'autre bout de la carte).
    const dHome = dist(e.x, e.y, e.homeX ?? e.x, e.homeY ?? e.y);
    if (dHome > GameConfig.combat.defenderAggroRange) {
      this._moveStraight(e, e.homeX, e.homeY, dt);
    } else {
      this._moveAlongPath(e, e.target, dt);
    }
  }

  // ============================================================== TOURELLES

  _updateTower (e, dt) {
    e.attackCooldown -= dt;
    if (e.retargetTimer === undefined) e.retargetTimer = 0;
    e.retargetTimer -= dt;

    if (!e.target || !e.target.alive || e.retargetTimer <= 0) {
      // Une tour vise l'attaquant le plus proche DANS sa portée.
      e.target = this._nearest(e, this.aliveAttackers, e.stats.range + 1);
      e.retargetTimer = GameConfig.combat.retargetIntervalSeconds;
    }
    if (!e.target) return;

    // Certaines défenses ne visent pas les unités volantes (canon).
    if (e.target.flying && e.def.antiAir === false) { e.target = null; return; }

    const d = dist(e.x, e.y, e.target.x, e.target.y);
    if (d <= e.stats.range + e.target.radius) this._tryAttack(e, e.target, dt);
    else e.target = null;
  }

  // ============================================================ VILLAGEOIS

  _updateVillager (e, dt) {
    // Fuit l'attaquant le plus proche s'il entre dans le rayon de panique.
    const threat = this._nearest(e, this.aliveAttackers, GameConfig.combat.villagerPanicRange);
    if (!threat) {
      // Petite errance pour l'ambiance quand personne ne les menace.
      if (!e.wanderTimer || e.wanderTimer <= 0) {
        e.wanderTimer = 1 + Math.random() * 2;
        e.wanderX = e.x + (Math.random() - 0.5) * 4;
        e.wanderY = e.y + (Math.random() - 0.5) * 4;
      }
      e.wanderTimer -= dt;
      this._moveStraight(e, e.wanderX, e.wanderY, dt * 0.4);
      return;
    }
    e.panicking = true;
    // Direction opposée à la menace, en restant dans la carte.
    const dx = e.x - threat.x, dy = e.y - threat.y;
    const len = Math.hypot(dx, dy) || 1;
    const tx = e.x + (dx / len) * 4;
    const ty = e.y + (dy / len) * 4;
    this._moveStraight(e, tx, ty, dt);
  }

  // ============================================================ DEPLACEMENT

  /** Déplacement direct (volants, fuite, retour au poste) : ignore les murs. */
  _moveStraight (e, tx, ty, dt) {
    const dx = tx - e.x, dy = ty - e.y;
    const len = Math.hypot(dx, dy);
    if (len < 0.01) return;
    const step = e.stats.moveSpeed * dt;
    const ratio = Math.min(1, step / len);
    e.x += dx * ratio;
    e.y += dy * ratio;
    if (Math.abs(dx) > 0.01) e.facing = dx > 0 ? 1 : -1;
    // Toujours à l'intérieur de la carte.
    e.x = Math.max(0.5, Math.min(this.grid.width - 0.5, e.x));
    e.y = Math.max(0.5, Math.min(this.grid.height - 0.5, e.y));
  }

  /** Déplacement au sol : suit un chemin A* avec déplacement diagonal fluide.
   *  Si la prochaine case est un mur, l'unité l'attaque au lieu d'avancer. */
  _moveAlongPath (e, target, dt) {
    // Si la cible est en vue directe (aucun obstacle entre les deux), on fonce
    // directement en diagonale sans passer par la grille.
    if (hasLineOfSight(this.grid, e.x, e.y, target.x, target.y)) {
      this._moveStraight(e, target.x, target.y, dt);
      return;
    }

    if (!e.path || e.pathIndex >= e.path.length || e.repathTimer <= 0) {
      const stop = Math.max(0, Math.floor(e.stats.range + target.radius - 0.5));
      e.path = findPath(
        this.grid,
        Math.floor(e.x), Math.floor(e.y),
        Math.floor(target.x), Math.floor(target.y),
        { stopDistance: stop },
      );
      e.pathIndex = 0;
      e.repathTimer = GameConfig.combat.repathIntervalSeconds;
    }
    if (!e.path || e.path.length === 0) {
      this._moveStraight(e, target.x, target.y, dt);
      return;
    }

    // Raccourci diagonal dynamique : si le waypoint suivant ou plus loin est
    // déjà en vue directe, on coupe directement en diagonale !
    while (e.pathIndex + 1 < e.path.length) {
      const nextNode = e.path[e.pathIndex + 1];
      if (hasLineOfSight(this.grid, e.x, e.y, nextNode.x + 0.5, nextNode.y + 0.5)) {
        e.pathIndex++;
      } else {
        break;
      }
    }

    const node = e.path[e.pathIndex];
    const cellState = this.grid.get(node.x, node.y);

    if (cellState === CELL.WALL) {
      // Un mur barre la route : on le casse.
      const wall = this.grid.occupantAt(node.x, node.y);
      if (wall && wall.alive) {
        const d = dist(e.x, e.y, wall.x, wall.y);
        if (d <= e.stats.range + wall.radius) { this._tryAttack(e, wall, dt); return; }
        this._moveStraight(e, node.x + 0.5, node.y + 0.5, dt);
        return;
      }
      e.path = null; // le mur est tombé entre-temps : on recalcule
      return;
    }
    if (cellState === CELL.BUILDING) {
      // Un bâtiment s'est construit/déplacé sur le chemin (ou path périmé).
      const bld = this.grid.occupantAt(node.x, node.y);
      if (bld && bld.alive) { this._tryAttack(e, bld, dt); return; }
      e.path = null;
      return;
    }

    // Case libre : on avance en diagonale directe vers son centre.
    const tx = node.x + 0.5, ty = node.y + 0.5;
    this._moveStraight(e, tx, ty, dt);
    if (dist(e.x, e.y, tx, ty) < 0.35) e.pathIndex++;
  }

  // ================================================================ COMBAT

  /** Attaque si le cooldown est écoulé. Gère l'animation et les projectiles. */
  _tryAttack (attacker, target, dt) {
    if (!attacker.canAttack || !target.alive) return;
    if (attacker.attackCooldown > 0) return;

    // Passif 'rampage' : cumule de la vitesse d'attaque tant qu'on s'acharne
    // sur la MEME cible. Calculé ici (et pas dans les stats) parce que le
    // cumul dépend de l'historique des coups, pas d'un état permanent.
    const rampage = attacker.passives?.find(p => p.id === 'rampage');
    let rampageMult = 1;
    if (rampage) {
      if (attacker.rampageTargetId !== target.id) {
        attacker.rampageTargetId = target.id;
        attacker.rampageStacks = 0;
      }
      rampageMult = 1 + attacker.rampageStacks * rampage.perStack;
      attacker.rampageStacks = Math.min(rampage.maxStacks, (attacker.rampageStacks ?? 0) + 1);
    }

    // Passif 'enrage' (boss) : plus il est bas en PV, plus il frappe vite.
    // Calculé à la volée sur hpRatio (un état permanent, contrairement à
    // rampage) : pas besoin de recalcul d'aura, juste lu au moment du coup.
    let enrageMult = 1;
    const enrage = attacker.passives?.find(p => p.id === 'enrage');
    if (enrage) enrageMult = 1 + (1 - attacker.hpRatio) * enrage.maxBonus;

    const as = Math.max(0.05, Math.min(attacker.stats.attackSpeed * rampageMult * enrageMult, STAT_CAPS.attackSpeed));
    attacker.attackCooldown = 1 / as;
    attacker.attackAnim = 0.2;
    attacker.facing = target.x >= attacker.x ? 1 : -1;

    // Passif 'charge' : le bonus de vitesse ne vaut que jusqu'au premier coup.
    if (!attacker.hasAttacked) {
      attacker.hasAttacked = true;
      if (attacker.passives?.some(p => p.id === 'charge')) this._rebuildStats(attacker);
    }

    // Attaque à distance => projectile visuel (le dégât est appliqué tout de
    // suite : la simulation reste simple et déterministe).
    if (attacker.stats.range > 1.5) {
      this.events.push({
        type: 'projectile',
        from: { x: attacker.x, y: attacker.y },
        to: { x: target.x, y: target.y },
        magic: attacker.stats.ap > attacker.stats.ad,
      });
    }

    this._dealDamage(attacker, target);
  }

  /** Applique les dégâts d'une attaque, avec passifs, zone et vol de vie. */
  _dealDamage (attacker, target) {
    const isBuilding = target.isStructure;
    let { total, physical, crit } = computeDamage(attacker.stats, target.stats, { isBuilding });

    // ---- passifs d'items du héros ------------------------------------------
    if (attacker.passives?.length) {
      for (const p of attacker.passives) {
        switch (p.id) {
          case 'execute':
            // +X% de dégâts sur une cible sous le seuil de PV.
            if (target.hpRatio <= p.threshold) total *= 1 + p.bonus;
            break;
          case 'first_strike':
            // +X% sur la première attaque contre CETTE cible.
            attacker.hitTargets ??= new Set();
            if (!attacker.hitTargets.has(target.id)) {
              total *= 1 + p.bonus;
              attacker.hitTargets.add(target.id);
            }
            break;
          case 'siege':
            if (isBuilding) total *= 1 + p.bonus;
            break;
          case 'marksman':
            // Récompense le tir à distance : les archers gardés en retrait
            // frappent plus fort que ceux collés à la mêlée.
            if (dist(attacker.x, attacker.y, target.x, target.y) > p.minDistance) total *= 1 + p.bonus;
            break;
          case 'curse':
            // Marque la cible : TOUTE l'armée lui fera plus mal pendant
            // quelques secondes. C'est le passif de synergie par excellence.
            target.curseUntil = this.time + p.duration;
            target.curseBonus = p.bonus;
            break;
          case 'shield_once':
            // Déclenché en défense, pas ici (voir _updateHeroAuras).
            break;
        }
      }
    }

    // "pack_hunter" : bonus collectif calculé par _updateAuras (nombre
    // d'alliés serrés autour de l'unité au dernier recalcul).
    if (attacker.packBonus) total *= 1 + attacker.packBonus;

    // Malédiction subie par la cible (posée par le Nécromancien) : elle
    // majore les dégâts de N'IMPORTE QUEL attaquant, d'où sa place ici et
    // non dans la boucle des passifs de l'attaquant.
    if (target.curseUntil > this.time) total *= 1 + target.curseBonus;

    // "stubborn" : le Troll encaisse mieux une fois bien entamé.
    const stubborn = target.passives?.find(p => p.id === 'stubborn');
    if (stubborn && target.hpRatio <= stubborn.threshold) total *= 1 - stubborn.reduction;

    // "bulwark" : une part des dégâts est déviée sur le Golem d'os qui
    // couvre la cible (le lien est établi par _updateAuras).
    const guard = target.bulwarkGuard;
    if (guard?.alive) {
      const shared = total * target.bulwarkRatio;
      total -= shared;
      guard.takeDamage(shared);
    }

    const targetWasAlive = target.alive;
    target.takeDamage(total);
    this.stats.damageDealt += attacker.side === SIDE.ATTACKER ? total : 0;
    this.events.push({ type: 'damage', x: target.x, y: target.y, amount: total, crit });

    // ---- passifs DEFENSIFS de la cible (le héros qui encaisse) -------------
    // 'thorns' renvoie une fraction des dégâts subis. Les dégâts renvoyés ne
    // repassent PAS par _dealDamage : ce serait une récursion infinie si deux
    // entités portaient toutes les deux le passif.
    const thorns = target.passives?.find(p => p.id === 'thorns');
    if (thorns && attacker.alive && attacker !== target) {
      attacker.takeDamage(total * thorns.ratio);
    }

    // ---- passifs déclenchés par une MISE A MORT ----------------------------
    if (targetWasAlive && !target.alive) this._onKill(attacker, target);

    // ---- dégâts de zone ----------------------------------------------------
    const splash = attacker.stats.splash;
    const cleave = attacker.passives?.find(p => p.id === 'cleave');
    if (splash > 0 || cleave) {
      const radius = splash > 0 ? splash : cleave.radius;
      const ratio = splash > 0 ? 0.6 : cleave.ratio; // la zone fait 60% du coup
      const pool = attacker.side === SIDE.ATTACKER
        ? [...this.aliveSoldiers, ...this.aliveStructures, ...this.aliveVillagers]
        : this.aliveAttackers;
      for (const other of pool) {
        if (other === target || !other.alive) continue;
        if (dist(other.x, other.y, target.x, target.y) > radius + other.radius) continue;
        const splashDmg = computeDamage(attacker.stats, other.stats, { isBuilding: other.isStructure, critRoll: 1 });
        other.takeDamage(splashDmg.total * ratio);
      }
    }

    // ---- vol de vie / omnivamp --------------------------------------------
    if (attacker.stats.lifesteal > 0) attacker.heal(physical * attacker.stats.lifesteal);
    if (attacker.stats.omnivamp > 0) attacker.heal(total * attacker.stats.omnivamp);
  }

  /** Passif "phylactery" : une unité qui vient de tomber renaît sur place,
   *  une seule fois par combat, en libérant une explosion d'âmes.
   *  @returns {boolean} true si l'unité a été ramenée (donc pas morte) */
  _tryPhylactery (e) {
    const p = e.passives?.find(x => x.id === 'phylactery');
    if (!p || e.usedPhylactery) return false;

    e.usedPhylactery = true;
    e.alive = true;
    e.hp = e.maxHp * p.hpRatio;
    e.shield = 0;
    e.target = null;                // repart sur une cible fraîche
    e.path = null;

    // L'explosion utilise les stats de l'unité, comme un sort de zone. La
    // cible dépend du CAMP du porteur : un attaquant (Vex'ira) frappe les
    // défenseurs, un défenseur (méga-boss) frappe les attaquants.
    const blast = computeDamage(e.stats, { armor: 0, mr: 0 }, { critRoll: 1 }).total * p.blastRatio;
    const pool = e.side === SIDE.ATTACKER ? this.defenderTargets : this.aliveAttackers;
    for (const t of pool) {
      if (!t.alive) continue;
      if (dist(e.x, e.y, t.x, t.y) > p.blastRadius + t.radius) continue;
      t.takeDamage(blast);
    }
    this.events.push({ type: 'revive', x: e.x, y: e.y, radius: p.blastRadius });
    return true;
  }

  /** Passifs déclenchés quand `attacker` vient d'achever `victim`.
   *  Regroupés ici pour qu'un seul endroit gère "que se passe-t-il à la mort
   *  d'une cible", quel que soit le porteur (troupe, héros ou item). */
  _onKill (attacker, victim) {
    if (!attacker.passives?.length) return;

    for (const p of attacker.passives) {
      switch (p.id) {
        case 'heal_on_kill':
          attacker.heal(attacker.maxHp * p.ratio);
          break;
        case 'frenzy':
        case 'soul_harvest':
          // Cumuls conservés jusqu'à la fin du combat : l'unité monte en
          // puissance au fil des victimes. Le rebuild applique l'effet.
          if (attacker.killStacks < p.maxStacks) {
            attacker.killStacks++;
            this._rebuildStats(attacker);
          }
          break;
        case 'devour': {
          // Pas de plafond (voir units.js). Les PV max gagnés sont ajoutés
          // aux PV COURANTS : le cumul soigne, il ne crée pas une barre de
          // vie plus grande mais à moitié vide.
          const before = attacker.maxHp;
          attacker.killStacks++;
          this._rebuildStats(attacker);
          attacker.hp += Math.max(0, attacker.maxHp - before);
          break;
        }
        case 'demolition': {
          // L'Ogre fait sauter ce qu'il démolit : seules les STRUCTURES
          // déclenchent l'explosion (c'est un briseur de murs, pas un tueur).
          if (!victim.isStructure) break;
          const blast = computeDamage(attacker.stats, { armor: 0, mr: 0 }, { critRoll: 1 }).total * p.powerRatio;
          for (const other of this.defenderTargets) {
            if (!other.alive || other === victim) continue;
            if (dist(other.x, other.y, victim.x, victim.y) > p.radius + other.radius) continue;
            other.takeDamage(blast);
          }
          this.events.push({ type: 'blast', x: victim.x, y: victim.y, radius: p.radius });
          break;
        }
      }
    }
  }

  /** Auras d'items d'UN héros appliquées en continu (brûlure, bouclier). */
  _updateHeroAuras (hero, dt) {
    for (const p of hero.passives ?? []) {
      if (p.id === 'burn_aura') {
        const damage = hero.maxHp * p.dps * dt;
        for (const t of this.defenderTargets) {
          if (!t.alive) continue;
          if (dist(hero.x, hero.y, t.x, t.y) <= p.radius + t.radius) t.takeDamage(damage);
        }
      }
      if (p.id === 'shield_once' && !hero.usedShield && hero.hpRatio < 0.5) {
        // Filet de sécurité : un bouclier quand le héros passe sous 50% de PV.
        hero.shield += hero.maxHp * p.amount;
        hero.usedShield = true;
        this.events.push({ type: 'shield', x: hero.x, y: hero.y });
      }
    }
  }

  // ================================================ COMPETENCES DU HEROS

  /** Fait expirer les buffs temporaires et reconstruit les stats du héros.
   *  Les stats sont TOUJOURS recalculées depuis `baseStats` (voir _deploy) :
   *  c'est ce qui garantit qu'un buff qui se termine retire exactement ce
   *  qu'il avait donné, même si plusieurs buffs se chevauchaient. */
  _updateHeroBuffs (hero, dt) {
    if (!hero.buffs?.length) return;

    let expired = false;
    for (const b of hero.buffs) {
      b.remaining -= dt;
      if (b.remaining <= 0) expired = true;
    }
    if (expired) hero.buffs = hero.buffs.filter(b => b.remaining > 0);
    this._rebuildStats(hero);
  }

  /** Reconstruit les stats d'une entité depuis ses stats de repos, en
   *  réappliquant TOUT ce qui la modifie actuellement. C'est le seul endroit
   *  où `entity.stats` est réécrit : un unique chemin, donc aucune dérive
   *  possible quand des effets se chevauchent ou se terminent.
   *  Les PV courants ne sont jamais touchés (un bonus de PV max ne soigne pas,
   *  et sa fin ne tue pas) — seul `maxHp` suit. */
  _rebuildStats (e) {
    const s = { ...e.baseStats };

    // 1) cumuls gagnés en tuant : "frenzy" (vitesse d'attaque) et
    //    "soul_harvest" (dégâts magiques). Ils durent tout le combat.
    if (e.killStacks > 0) {
      for (const p of e.passives) {
        if (p.id === 'frenzy') s.attackSpeed += e.baseStats.attackSpeed * (e.killStacks * p.perStack);
        else if (p.id === 'soul_harvest') s.ap *= 1 + e.killStacks * p.perStack;
        else if (p.id === 'devour') {
          // Cumuls sans plafond : PV max ET dégâts. Les PV gagnés sont
          // crédités pour de vrai dans _onKill (sinon ce ne serait qu'une
          // jauge plus grande, à moitié vide).
          const m = 1 + e.killStacks * p.perStack;
          s.hp *= m; s.ad *= m; s.ap *= m;
        }
      }
    }
    // 2) "charge" : bonus de vitesse tant que l'unité n'a pas encore frappé.
    if (!e.hasAttacked) {
      const charge = e.passives.find(p => p.id === 'charge');
      if (charge) s.moveSpeed *= 1 + charge.moveSpeedBonus;
    }
    // 3) auras reçues des unités proches (calculées par _updateAuras).
    if (e.auraMods) {
      if (e.auraMods.armorFlat) s.armor += e.auraMods.armorFlat;
      if (e.auraMods.armorRatio) {
        // "dread" ronge une FRACTION de l'armure/RM : plus la cible est
        // blindée, plus elle y perd — contrairement à un retrait plat.
        s.armor *= 1 - e.auraMods.armorRatio;
        s.mr *= 1 - e.auraMods.armorRatio;
      }
    }
    // 4) buffs à durée (compétences actives des héros).
    for (const b of e.buffs) applyMods(s, b.mods);

    e.stats = clampStats(s);
    e.maxHp = e.stats.hp;
    if (e.hp > e.maxHp) e.hp = e.maxHp;
  }

  // =================================================== AURAS DES PASSIFS

  /** Recalcule les auras de proximité et reconstruit les stats concernées.
   *  Appelée toutes les `auraIntervalSeconds`, pas à chaque tick.
   *
   *  Coût : on ne balaie QUE les porteurs d'aura (souvent une poignée
   *  d'unités) croisés avec leurs cibles potentielles — et non toutes les
   *  paires d'unités. Sans porteur, la fonction ne fait quasiment rien. */
  _updateAuras () {
    // Généralisé aux DEUX camps : au départ ces 4 passifs n'existaient que
    // côté troupes, mais les boss (défenseurs) les portent aussi (Rempart de
    // Golem d'os pour un boss qui protège sa garnison, Terreur du Démon pour
    // un boss qui affaiblit l'armée qui approche...). `alliesOf`/`foesOf`
    // évitent de dupliquer chaque case pour les deux camps.
    const alliesOf = e => e.side === SIDE.ATTACKER ? this.aliveAttackers : this.aliveSoldiers;
    const foesOf = e => e.side === SIDE.ATTACKER ? this.aliveSoldiers : this.aliveAttackers;

    const sources = [];
    for (const e of this.aliveAttackers) {
      for (const p of e.passives) {
        if (p.id === 'banner' || p.id === 'dread' || p.id === 'pack_hunter' || p.id === 'bulwark') {
          sources.push({ e, p });
        }
      }
    }
    for (const e of this.aliveSoldiers) {
      for (const p of e.passives) {
        if (p.id === 'banner' || p.id === 'dread' || p.id === 'pack_hunter' || p.id === 'bulwark') {
          sources.push({ e, p });
        }
      }
    }

    // Rien à propager : on purge les auras résiduelles (une source vient
    // peut-être de mourir) et on s'arrête là.
    if (sources.length === 0) {
      if (this._hadAuras) {
        for (const e of this.aliveAttackers) if (e.auraMods) { e.auraMods = null; this._rebuildStats(e); }
        for (const e of this.aliveSoldiers) if (e.auraMods) { e.auraMods = null; this._rebuildStats(e); }
        this._hadAuras = false;
      }
      return;
    }
    this._hadAuras = true;

    // On repart d'une ardoise vierge à chaque passe : une unité qui sort du
    // rayon d'une aura doit la perdre, ce que seul un reset garantit. C'est
    // aussi ce qui fait tomber les effets d'un porteur qui vient de mourir,
    // sans avoir à les traquer individuellement.
    const touched = [];
    for (const e of [...this.aliveAttackers, ...this.aliveSoldiers]) {
      e.bulwarkGuard = null;
      e.packBonus = 0;
      if (e.auraMods) { e.auraMods = null; touched.push(e); }
    }

    const add = (target, key, value) => {
      if (!target.auraMods) { target.auraMods = {}; touched.push(target); }
      target.auraMods[key] = (target.auraMods[key] ?? 0) + value;
    };

    for (const { e, p } of sources) {
      switch (p.id) {
        case 'banner':
          // Bonus d'armure à tous les alliés autour (le porteur inclus).
          for (const ally of alliesOf(e)) {
            if (dist(e.x, e.y, ally.x, ally.y) <= p.radius) add(ally, 'armorFlat', p.armorFlat);
          }
          break;
        case 'dread':
          // Débuff d'armure/RM sur le camp adverse proche.
          for (const foe of foesOf(e)) {
            if (dist(e.x, e.y, foe.x, foe.y) <= p.radius) add(foe, 'armorRatio', p.armorRatio);
          }
          break;
        case 'pack_hunter': {
          // Bonus de dégâts proportionnel au nombre d'alliés serrés autour.
          // Appliqué au moment des dégâts (pas dans les stats) : c'est un
          // multiplicateur de sortie, pas une caractéristique de l'unité.
          let allies = 0;
          for (const ally of alliesOf(e)) {
            if (ally !== e && dist(e.x, e.y, ally.x, ally.y) <= p.radius && ++allies >= p.maxAllies) break;
          }
          e.packBonus = allies * p.perAlly;
          break;
        }
        case 'bulwark':
          // Le porteur se déclare protecteur des alliés proches ; la
          // redirection des dégâts se fait dans _dealDamage.
          for (const ally of alliesOf(e)) {
            if (ally !== e && dist(e.x, e.y, ally.x, ally.y) <= p.radius) {
              ally.bulwarkGuard = e;
              ally.bulwarkRatio = p.ratio;
              if (!touched.includes(ally)) touched.push(ally);
            }
          }
          break;
      }
    }

    for (const e of touched) this._rebuildStats(e);
  }

  /** Décompte les cooldowns et lance une compétence dès qu'elle est prête.
   *  Le cast est AUTOMATIQUE (le joueur ne pilote rien pendant un combat) et
   *  ne dépend pas d'avoir une cible : un buff/soin part même hors de portée,
   *  seul un 'nuke' sans aucun ennemi à portée est retenu (voir _castAbility). */
  _updateHeroAbilities (hero, dt) {
    const abilities = hero.def.abilities;
    if (!abilities?.length) return;

    // L'accélération de compétence raccourcit tous les cooldowns (formule LoL
    // partagée avec le reste du jeu : 100 haste => 50% de cooldown en moins).
    const cdMult = 1 - Balance.haste(hero.stats.abilityHaste);

    for (let i = 0; i < abilities.length; i++) {
      hero.abilityCooldowns[i] -= dt;
      if (hero.abilityCooldowns[i] > 0) continue;
      const ability = abilities[i];
      if (!this._castAbility(hero, ability)) continue; // pas castée : on retente au prochain tick
      hero.abilityCooldowns[i] = ability.cooldown * cdMult;
    }
  }

  /** Lance une compétence. @returns {boolean} true si elle a bien été castée */
  _castAbility (hero, ability) {
    switch (ability.type) {
      case 'buff': {
        hero.buffs.push({ mods: ability.mods, remaining: ability.duration });
        this._rebuildStats(hero);
        break;
      }
      case 'heal': {
        const missing = hero.maxHp - hero.hp;
        if (missing <= 0) return false;   // déjà au max : on garde la compétence pour plus tard
        hero.heal(missing * ability.ratio);
        break;
      }
      case 'nuke': {
        // L'explosion est centrée sur la CIBLE du héros, pas sur le héros :
        // sinon un héros à distance (Morgath range 6, Vex'ira range 7) ne
        // caste jamais, puisqu'il n'a par construction aucun ennemi dans son
        // propre rayon de 3-4 cases. Pour un héros de mêlée la cible est
        // collée à lui, donc le comportement reste le même.
        const center = hero.target?.alive ? hero.target : hero;
        // Dégâts bruts = frappe complète du héros (AD+AP) x le ratio de la
        // compétence, puis mitigés cible par cible comme une attaque normale.
        const targets = this.defenderTargets.filter(t => t.alive &&
          dist(center.x, center.y, t.x, t.y) <= ability.radius + t.radius);
        if (targets.length === 0) return false; // rien à frapper : on ne gaspille pas le cooldown
        for (const t of targets) {
          const dmg = computeDamage(hero.stats, t.stats, { isBuilding: t.isStructure, critRoll: 1 });
          let total = dmg.total * ability.powerRatio;
          if (ability.buildingBonus && t.isStructure) total *= 1 + ability.buildingBonus;
          t.takeDamage(total);
          this.events.push({ type: 'damage', x: t.x, y: t.y, amount: total, crit: false });
        }
        this.events.push({ type: 'ability', x: center.x, y: center.y, ability });
        return true;
      }
      default:
        return false;
    }
    this.events.push({ type: 'ability', x: hero.x, y: hero.y, ability });
    return true;
  }

  // =============================================================== NETTOYAGE

  /** Recense les morts du tick : libère la grille, compte les statistiques. */
  _collectDead () {
    let changed = false;

    for (const e of this.structures) {
      if (!e.alive && !e.counted) {
        e.counted = true; changed = true;
        // Libère les cases occupées : le chemin s'ouvre pour les troupes.
        const size = e.footprint;
        for (let dy = 0; dy < size; dy++) {
          for (let dx = 0; dx < size; dx++) this.grid.clear(e.cellX + dx, e.cellY + dy);
        }
        if (e.kind === KIND.WALL) this.stats.wallsDestroyed++;
        else this.stats.buildingsDestroyed++;
        this.events.push({ type: 'death', x: e.x, y: e.y, entity: e });
      }
    }
    for (const e of this.soldiers) {
      if (!e.alive && !e.counted) {
        // "phylactery" est aussi porté par des défenseurs (méga-boss La Liche
        // Éternelle) : même interception qu'côté attaquants, généralisée.
        if (this._tryPhylactery(e)) { changed = true; continue; }
        e.counted = true; changed = true; this.stats.soldiersKilled++;
        this.events.push({ type: 'death', x: e.x, y: e.y, entity: e });
      }
    }
    for (const e of this.villagers) {
      if (!e.alive && !e.counted) {
        e.counted = true; changed = true; this.stats.villagersKilled++;
        this.events.push({ type: 'death', x: e.x, y: e.y, entity: e });
      }
    }
    for (const e of this.attackers) {
      if (!e.alive && !e.counted) {
        // Passif "phylactery" (Vex'ira) : intercepté AVANT de compter la
        // mort, sinon l'unité serait déjà comptée dans les pertes et son
        // sprite retiré. Elle n'est donc jamais réellement morte.
        if (this._tryPhylactery(e)) { changed = true; continue; }
        e.counted = true; changed = true; this.stats.troopsLost++;
        this.events.push({ type: 'death', x: e.x, y: e.y, entity: e });
      }
    }

    if (changed) this._refreshTargetLists();
  }

  /** Victoire / défaite (conditions paramétrables dans gameConfig.combat). */
  _checkEndConditions () {
    const cfg = GameConfig.combat;

    // Victoire vérifiée EN PREMIER (bug corrigé, voir docs/BUGS.md) : si le
    // dernier attaquant meurt exactement au même tick que le dernier
    // bâtiment/défenseur (un échange mutuel, un sort de zone qui finit les
    // deux camps à la fois...), le village est bel et bien détruit — ça doit
    // compter comme une victoire, pas une défaite. Vérifier la défaite avant
    // la victoire aurait court-circuité ce cas (l'ancien ordre faisait
    // `return` sur l'anéantissement AVANT même de regarder si le village
    // était fini).
    const buildingsLeft = cfg.requireBuildings
      ? this.aliveStructures.some(s => s.kind === KIND.BUILDING) : false;
    const wallsLeft = cfg.requireWalls
      ? this.aliveStructures.some(s => s.kind === KIND.WALL) : false;
    const garrisonLeft = cfg.requireGarrison ? this.aliveSoldiers.length > 0 : false;

    if (!buildingsLeft && !wallsLeft && !garrisonLeft) { this.state = BATTLE.VICTORY; return; }

    // Défaite : plus une seule unité debout (spec).
    if (this.aliveAttackers.length === 0) { this.state = BATTLE.DEFEAT; return; }

    // Défaite : temps écoulé (armée trop faible pour finir).
    if (this.time >= cfg.timeLimitSeconds) { this.state = BATTLE.DEFEAT; return; }
  }

  // ================================================================ OUTILS

  /** Entité vivante la plus proche dans une liste, dans un rayon optionnel. */
  _nearest (from, list, maxRange = Infinity) {
    let best = null, bestD = Infinity;
    for (const t of list) {
      if (!t.alive) continue;
      const d = dist(from.x, from.y, t.x, t.y) - t.radius;
      if (d < bestD && d <= maxRange) { bestD = d; best = t; }
    }
    return best;
  }

  /** Progression de destruction 0..1 — affichée dans le HUD pendant le combat. */
  get destructionRatio () {
    const total = this.structures.filter(s => s.kind === KIND.BUILDING).length +
                  this.soldiers.length;
    if (total === 0) return 1;
    const done = this.stats.buildingsDestroyed + this.stats.soldiersKilled;
    return Math.min(1, done / total);
  }

  /** Toutes les entités à dessiner (ordre : sol -> structures -> unités). */
  allEntities () {
    return [...this.structures, ...this.villagers, ...this.soldiers, ...this.attackers];
  }
}

export default Combat;
