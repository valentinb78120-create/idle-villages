/* =============================================================================
 *  Entity.js — Objet unitaire commun à tout ce qui vit ou se casse en combat
 * =============================================================================
 *  Une Entity représente aussi bien un gobelin qu'un mur : ça simplifie
 *  énormément le moteur (une seule boucle, un seul système de ciblage, un seul
 *  système de dégâts).
 *
 *  COORDONNEES
 *  x, y sont en CASES (flottants), et pointent le CENTRE de l'entité.
 *  Un bâtiment 2x2 posé en case (10,10) a donc son centre en (11,11).
 *
 *  PV RELATIFS
 *  hp/maxHp sont relatifs (1.0 = un défenseur standard du niveau).
 *  L'affichage multiplie par refPower(niveau) pour montrer les vrais nombres.
 * ========================================================================== */

import { makeStats, clampStats } from './Stats.js';

/** Camps. Les attaquants sont toujours le joueur (spec : on attaque, jamais l'inverse). */
export const SIDE = { ATTACKER: 'attacker', DEFENDER: 'defender' };

/** Catégories d'entité — pilotent le ciblage et le rendu. */
export const KIND = {
  TROOP: 'troop',       // troupe du joueur
  HERO: 'hero',         // héros du joueur (2.5x)
  SOLDIER: 'soldier',   // défenseur mobile
  VILLAGER: 'villager', // civil, fuit, ne combat pas
  BUILDING: 'building', // maison, tour, donjon
  WALL: 'wall',         // mur : bloque, ne tire pas
};

let nextId = 1;

export class Entity {
  /**
   *  @param {object} o
   *    def      définition de config (units.js) — conservée pour l'UI
   *    side     SIDE.ATTACKER | SIDE.DEFENDER
   *    kind     KIND.*
   *    stats    bloc de stats déjà calculé (Stats.makeStats + bonus)
   *    x, y     position en cases (centre)
   *    size     encombrement/rendu en cases
   *    footprint  taille de la base au sol pour les bâtiments (cases)
   */
  constructor (o) {
    this.id = nextId++;
    this.def = o.def ?? {};
    this.side = o.side;
    this.kind = o.kind;
    this.stats = clampStats(o.stats ?? makeStats(o.def));

    /** Stats "au repos", jamais modifiées après la création. Tout effet
     *  temporaire (aura d'un allié, buff de compétence, cumuls gagnés en
     *  tuant) est recalculé À PARTIR d'ici, jamais par-dessus les stats
     *  courantes : c'est ce qui garantit qu'un effet qui s'arrête retire
     *  exactement ce qu'il avait donné, même quand plusieurs se chevauchent
     *  (sinon les valeurs dérivent à chaque recalcul). */
    this.baseStats = { ...this.stats };

    this.maxHp = this.stats.hp;
    this.hp = this.maxHp;
    this.shield = 0;          // absorbe les dégâts avant les PV (item Soif-de-sang)

    this.x = o.x; this.y = o.y;
    this.size = o.size ?? this.def.size ?? 1;
    this.footprint = o.footprint ?? 1;

    this.flying = !!(o.flying ?? this.def.flying);
    this.alive = true;

    // --- état de combat (rempli par Combat.js) ------------------------------
    this.target = null;        // Entity visée
    this.path = null;          // chemin A* en cours
    this.pathIndex = 0;
    this.repathTimer = 0;      // secondes avant recalcul du chemin
    this.attackCooldown = 0;   // secondes avant la prochaine attaque
    this.hitTargets = null;    // ids déjà frappés (passif "first_strike")
    this.usedShield = false;   // passif "shield_once" déjà déclenché ?

    // --- passifs (units.js pour les troupes/héros, items.js pour l'équipement) --
    this.passives = [];        // rempli par Combat._deploy / LevelGen
    this.buffs = [];           // effets à durée : [{ mods, remaining }]
    this.auraMods = null;      // effets reçus des alliés/ennemis proches (recalculés)
    this.killStacks = 0;       // cumuls gagnés en tuant ("frenzy", "soul_harvest")
    this.hasAttacked = false;  // passif "charge" : le bonus tombe au premier coup
    this.curseUntil = 0;       // passif "curse" : subit des dégâts majorés jusqu'à ce temps
    this.curseBonus = 0;

    // --- état de rendu (rempli par BattleScene) -----------------------------
    this.sprite = null;
    this.facing = 1;           // 1 = droite, -1 = gauche
    this.attackAnim = 0;       // compte à rebours d'animation d'attaque
    this.hurtAnim = 0;         // flash rouge quand touché
  }

  /** true si l'entité peut attaquer (les murs et villageois ne le peuvent pas). */
  get canAttack () {
    return this.kind !== KIND.WALL && this.kind !== KIND.VILLAGER &&
           (this.stats.ad > 0 || this.stats.ap > 0);
  }

  /** true si l'entité peut se déplacer. */
  get canMove () {
    return this.stats.moveSpeed > 0 &&
           this.kind !== KIND.BUILDING && this.kind !== KIND.WALL;
  }

  /** true si c'est une structure (bâtiment ou mur) : ciblage et dégâts spéciaux. */
  get isStructure () {
    return this.kind === KIND.BUILDING || this.kind === KIND.WALL;
  }

  /** Rayon de collision/toucher en cases : sert au calcul de portée réel.
   *  Un donjon 3x3 est touchable dès 1.5 case de son centre. */
  get radius () {
    return this.isStructure ? this.footprint / 2 : Math.max(0.35, this.size / 2.6);
  }

  /** Applique des dégâts. Renvoie les dégâts réellement infligés (après bouclier). */
  takeDamage (amount) {
    if (!this.alive || amount <= 0) return 0;
    let dealt = amount;
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, dealt);
      this.shield -= absorbed;
      dealt -= absorbed;
    }
    this.hp -= dealt;
    this.hurtAnim = 0.12;
    if (this.hp <= 0) { this.hp = 0; this.alive = false; }
    return amount;
  }

  /** Soigne sans dépasser les PV max (vol de vie, régénération). */
  heal (amount) {
    if (!this.alive) return;
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  /** Ratio de PV 0..1 — utilisé par les barres de vie et le passif "execute". */
  get hpRatio () { return this.maxHp > 0 ? this.hp / this.maxHp : 0; }
}

export default Entity;
