/* =============================================================================
 *  units.js — Bestiaire complet (troupes joueur, héros, défenseurs, bâtiments)
 * =============================================================================
 *  GUIDE DE LECTURE
 *  ----------------
 *  ECHELLE DES CHIFFRES : tout est exprimé en "points de référence" où
 *  100 = 1.0 x refPower du niveau (voir balance.js). Concrètement :
 *      hp: 100  => l'unité a exactement les PV d'un défenseur standard à niveau
 *      ad: 25 + attackSpeed 0.9  => 0.225 dégâts relatifs/seconde
 *  Les PV et AD/AP sont ensuite multipliés par le niveau d'amélioration et par
 *  refPower(niveau) : c'est la seule partie qui scale à l'infini.
 *
 *  STATS BORNEES (jamais multipliées par le niveau, cf. STAT_CAPS) :
 *      armor, magicResist, critChance, critDamage, lifesteal, omnivamp,
 *      attackSpeed, abilityHaste, armorPen, magicPen, moveSpeed
 *
 *  CHAMPS COMMUNS A TOUTES LES ENTITES
 *  -----------------------------------
 *  id            identifiant interne (ne jamais changer : utilisé en sauvegarde)
 *  name          nom affiché
 *  sprite        clé de texture générée par src/art/PixelArt.js
 *  hp            PV de base (100 = standard du niveau)
 *  ad / ap       dégâts physiques / magiques par attaque
 *  attackSpeed   attaques par seconde (cap 2.5)
 *  range         portée en cases (1 = corps à corps, 5 = archer)
 *  moveSpeed     déplacement en cases/seconde (0 = immobile)
 *  armor / mr    résistances, passent par stat/(stat+100)
 *  splash        rayon de dégâts de zone en cases (0 = mono-cible)
 *  flying        true = ignore les murs et se déplace en ligne droite
 *  target        priorité de ciblage : 'nearest' | 'defense' | 'building' | 'unit'
 *  size          encombrement en cases (visuel + collision, héros = 2.5)
 * ========================================================================== */

// ---------------------------------------------------------------------------
//  RARETES — pilotent le gacha TROUPES/EQUIPEMENT (economy.js) et leur
//  multiplicateur de puissance. Les HEROS n'utilisent PLUS ce système : voir
//  HERO_STAR_TIERS plus bas (système à étoiles fixes façon Genshin Impact).
// ---------------------------------------------------------------------------
export const RARITIES = {
  common:    { id: 'common',    name: 'Commun',    color: 0x9aa0a6, power: 1.00, shardsToStar: 5  },
  rare:      { id: 'rare',      name: 'Rare',      color: 0x4fa3ff, power: 1.25, shardsToStar: 10 },
  epic:      { id: 'epic',      name: 'Épique',    color: 0xb469ff, power: 1.60, shardsToStar: 20 },
  legendary: { id: 'legendary', name: 'Légendaire',color: 0xffb020, power: 2.10, shardsToStar: 40 },
};

/** Bonus de puissance par étoile (obtenue en dupliquant une TROUPE au gacha).
 *  +12% de PV et de dégâts par étoile, cumulatif, max 10 étoiles.
 *  Ne concerne QUE les troupes (TROOPS) — les héros utilisent CONSTELLATION_BONUS. */
export const STAR_BONUS = 0.12;
export const MAX_STARS = 10;

// ---------------------------------------------------------------------------
//  ETOILES DE HEROS — façon Genshin Impact : le nombre d'étoiles d'un héros
//  est FIXE (4★ ou 5★), ce n'est PAS une jauge qui monte comme pour les
//  troupes. C'est la puissance de base et la rareté d'invocation du héros.
//  Les doublons au gacha n'ajoutent PAS d'étoile : ils remplissent une
//  CONSTELLATION séparée (voir CONSTELLATION_BONUS/MAX_CONSTELLATION), qui
//  reste affichée à part (ex: "5★ · C2") sans jamais changer le tier affiché.
// ---------------------------------------------------------------------------
export const HERO_STAR_TIERS = {
  fourStar: { id: 'fourStar', name: '4★', color: 0xb469ff, power: 1.60, shardsToConstellation: 15 },
  fiveStar: { id: 'fiveStar', name: '5★', color: 0xffb020, power: 2.20, shardsToConstellation: 25 },
};

/** Bonus de puissance par palier de constellation (doublon héros).
 *  +20% de PV/dégâts par palier, cumulatif, max C6 (comme Genshin C0->C6). */
export const CONSTELLATION_BONUS = 0.20;
export const MAX_CONSTELLATION = 6;

// ---------------------------------------------------------------------------
//  TROUPES DU JOUEUR — camp des "méchants" classiques (spec)
// ---------------------------------------------------------------------------
/** cost = coût en place dans l'armée (une armée a N places, voir economy.js).
 *  Une troupe coûteuse est plus forte mais occupe plusieurs slots.
 *
 *  passive = petit effet propre à la troupe, qui lui donne un rôle dans une
 *  COMPOSITION. Deux familles, volontairement mélangées :
 *    - SOLO      : n'affecte que la troupe elle-même (identité, style de jeu)
 *    - SYNERGIE  : profite aux AUTRES troupes (ou pénalise l'ennemi pour
 *                  tout le monde). C'est ce qui fait qu'une compo vaut plus
 *                  que la somme de ses unités — sans ça, on empilerait
 *                  simplement les 3 meilleures unités disponibles.
 *  La puissance et l'originalité montent avec la rareté : les communes ont un
 *  effet simple, les légendaires changent la façon de jouer.
 *
 *  IDS GERES PAR LE MOTEUR (Combat.js). "aura" = recalculé périodiquement
 *  (voir GameConfig.combat.auraIntervalSeconds), pas à chaque tick :
 *    charge       (solo)     +`moveSpeedBonus` de vitesse tant que l'unité
 *                            n'a pas encore porté son premier coup
 *    pack_hunter  (aura)     +`perAlly` de dégâts par allié à moins de
 *                            `radius` cases, plafonné à `maxAllies`
 *    banner       (aura)     +`armorFlat` d'armure aux alliés à `radius`
 *    marksman     (solo)     +`bonus` de dégâts sur les cibles à plus de
 *                            `minDistance` cases
 *    frenzy       (solo)     +`perStack` de vitesse d'attaque par ennemi tué,
 *                            jusqu'à `maxStacks` (garde ses cumuls tout le combat)
 *    stubborn     (solo)     -`reduction` de dégâts subis sous `threshold` de PV
 *    demolition   (déclenché) détruire une structure provoque une explosion de
 *                            `powerRatio` de ses dégâts dans `radius` cases
 *    curse        (synergie)  les cibles frappées subissent +`bonus` de dégâts
 *                            de TOUTE l'armée pendant `duration` secondes
 *    first_strike (solo)     +`bonus` sur la première attaque contre chaque
 *                            nouvelle cible (id partagé avec les items, items.js)
 *    bulwark      (aura)     absorbe `ratio` des dégâts subis par les alliés
 *                            à `radius` cases (ils sont redirigés sur lui)
 *    soul_harvest (solo)     +`perStack` de dégâts magiques par ennemi tué,
 *                            jusqu'à `maxStacks` (monte en puissance au fil du combat)
 *    dread        (aura)     les défenseurs à `radius` cases perdent `armorRatio`
 *                            de leur armure ET de leur résistance magique */
export const TROOPS = [
  {
    id: 'goblin', name: 'Gobelin', rarity: 'common', sprite: 'unit_goblin',
    hp: 55, ad: 14, ap: 0, attackSpeed: 1.30, range: 1, moveSpeed: 3.4,
    armor: 15, mr: 10, splash: 0, flying: false, target: 'nearest', size: 1, cost: 1,
    // Le gobelin est la troupe de départ : rapide, nombreux, meurt vite.
    passive: {
      id: 'charge', name: 'Ruée', moveSpeedBonus: 0.35,
      desc: '+35% de vitesse tant qu\'il n\'a pas encore frappé : arrive au contact avant les autres.',
    },
    desc: 'Rapide et lâche. Frappe vite, encaisse mal. Débloqué par défaut.',
    unlocked: true,
  },
  {
    id: 'skeleton', name: 'Squelette', rarity: 'common', sprite: 'unit_skeleton',
    hp: 45, ad: 13, ap: 0, attackSpeed: 1.15, range: 1, moveSpeed: 3.0,
    armor: 25, mr: 0, splash: 0, flying: false, target: 'nearest', size: 1, cost: 1,
    passive: {
      id: 'pack_hunter', name: 'Horde', perAlly: 0.04, maxAllies: 6, radius: 3,
      desc: '+4% de dégâts par allié proche (max +24%) : à jouer en masse, jamais seul.',
    },
    desc: 'Os secs : bonne armure physique, aucune résistance magique.',
    unlocked: true,
  },
  {
    id: 'orc', name: 'Orc', rarity: 'common', sprite: 'unit_orc',
    hp: 105, ad: 22, ap: 0, attackSpeed: 0.85, range: 1, moveSpeed: 2.6,
    armor: 40, mr: 20, splash: 0, flying: false, target: 'nearest', size: 1, cost: 2,
    passive: {
      id: 'banner', name: 'Étendard de guerre', armorFlat: 10, radius: 4,
      desc: '+10 armure à tous les alliés autour de lui. Le liant d\'une compo de mêlée.',
    },
    desc: 'Le soldat de base du camp : équilibré, solide, sans surprise.',
    unlocked: true,
  },
  {
    id: 'goblin_archer', name: 'Sagittaire gobelin', rarity: 'rare', sprite: 'unit_goblin_archer',
    hp: 45, ad: 18, ap: 0, attackSpeed: 1.05, range: 5, moveSpeed: 3.0,
    armor: 10, mr: 10, splash: 0, flying: false, target: 'nearest', size: 1, cost: 2,
    passive: {
      id: 'marksman', name: 'Tir ajusté', bonus: 0.30, minDistance: 4,
      desc: '+30% de dégâts sur les cibles à plus de 4 cases : récompense de rester en retrait.',
    },
    desc: 'Tire par-dessus les mêlées. Fragile : à garder derrière les tanks.',
  },
  {
    id: 'ghoul', name: 'Goule', rarity: 'rare', sprite: 'unit_ghoul',
    hp: 90, ad: 20, ap: 0, attackSpeed: 1.10, range: 1, moveSpeed: 3.2,
    armor: 25, mr: 15, lifesteal: 0.25, splash: 0, flying: false, target: 'unit', size: 1, cost: 2,
    // target:'unit' => fonce sur les défenseurs vivants avant les bâtiments.
    passive: {
      id: 'frenzy', name: 'Curée', perStack: 0.08, maxStacks: 5,
      desc: '+8% de vitesse d\'attaque par ennemi tué (max 5) : monte en puissance en dévorant.',
    },
    desc: 'Se soigne en frappant (25% de vol de vie). Chasse les défenseurs.',
  },
  {
    id: 'troll', name: 'Troll', rarity: 'rare', sprite: 'unit_troll',
    hp: 210, ad: 26, ap: 0, attackSpeed: 0.70, range: 1, moveSpeed: 2.2,
    armor: 55, mr: 35, regen: 0.012, splash: 0, flying: false, target: 'nearest', size: 1, cost: 3,
    // regen = fraction des PV max régénérée par seconde (0.012 = 1.2%/s).
    passive: {
      id: 'stubborn', name: 'Cuir coriace', reduction: 0.25, threshold: 0.40,
      desc: '-25% de dégâts subis sous 40% de PV : très dur à achever.',
    },
    desc: 'Mur de chair régénérant. Absorbe les tours pendant que les autres tapent.',
  },
  {
    id: 'ogre', name: 'Ogre briseur', rarity: 'epic', sprite: 'unit_ogre',
    hp: 260, ad: 60, ap: 0, attackSpeed: 0.55, range: 1, moveSpeed: 2.0,
    armor: 50, mr: 25, splash: 1, flying: false, target: 'building', size: 1.4, cost: 4,
    buildingDamageMult: 3.0, // dégâts x3 contre les murs et bâtiments
    passive: {
      id: 'demolition', name: 'Déflagration', powerRatio: 0.60, radius: 2,
      desc: 'Chaque bâtiment ou mur qu\'il détruit explose : 60% de ses dégâts en zone.',
    },
    desc: 'Spécialiste démolition : x3 de dégâts sur les bâtiments, ouvre les murs.',
  },
  {
    id: 'necromancer', name: 'Nécromancien', rarity: 'epic', sprite: 'unit_necromancer',
    hp: 70, ad: 0, ap: 34, attackSpeed: 0.80, range: 6, moveSpeed: 2.6,
    armor: 10, mr: 40, magicPen: 0.15, splash: 0, flying: false, target: 'nearest', size: 1, cost: 3,
    passive: {
      id: 'curse', name: 'Malédiction', bonus: 0.15, duration: 3,
      desc: 'Ses cibles subissent +15% de dégâts de TOUTE l\'armée pendant 3s. Le pilier d\'une compo.',
    },
    desc: 'Dégâts magiques longue portée : ignore les grosses armures physiques.',
  },
  {
    id: 'harpy', name: 'Harpie', rarity: 'epic', sprite: 'unit_harpy',
    hp: 80, ad: 24, ap: 0, attackSpeed: 1.25, range: 1, moveSpeed: 4.2,
    armor: 15, mr: 20, splash: 0, flying: true, target: 'defense', size: 1, cost: 3,
    // flying:true => passe au-dessus des murs, va droit sur les tours.
    passive: {
      id: 'first_strike', name: 'Piqué', bonus: 0.60,
      desc: '+60% de dégâts sur sa première attaque contre chaque nouvelle cible.',
    },
    desc: 'Vole par-dessus les murs et plonge sur les défenses. Ignore le labyrinthe.',
  },
  {
    id: 'bone_golem', name: "Golem d'os", rarity: 'legendary', sprite: 'unit_bone_golem',
    hp: 520, ad: 45, ap: 0, attackSpeed: 0.60, range: 1, moveSpeed: 1.8,
    armor: 90, mr: 60, splash: 1, flying: false, target: 'nearest', size: 1.6, cost: 5,
    passive: {
      id: 'bulwark', name: 'Rempart d\'os', ratio: 0.20, radius: 3,
      desc: 'Encaisse 20% des dégâts subis par les alliés proches à leur place. Protège toute une compo.',
    },
    desc: 'Colosse : encaisse une ville entière. Lent mais increvable.',
  },
  {
    id: 'lich', name: 'Liche', rarity: 'legendary', sprite: 'unit_lich',
    hp: 110, ad: 0, ap: 62, attackSpeed: 0.70, range: 7, moveSpeed: 2.4,
    armor: 15, mr: 60, magicPen: 0.30, splash: 2, flying: false, target: 'nearest', size: 1.2, cost: 5,
    passive: {
      id: 'soul_harvest', name: 'Moisson d\'âmes', perStack: 0.06, maxStacks: 10,
      desc: '+6% de dégâts magiques par ennemi tué (max +60%) : devient terrifiante en fin de combat.',
    },
    desc: 'Artillerie magique de zone. Nettoie les paquets de défenseurs.',
  },
  {
    id: 'demon', name: 'Démon', rarity: 'legendary', sprite: 'unit_demon',
    hp: 230, ad: 55, ap: 0, attackSpeed: 1.00, range: 1, moveSpeed: 3.0,
    armor: 55, mr: 55, critChance: 0.30, critDamage: 2.2, omnivamp: 0.20,
    splash: 0, flying: false, target: 'unit', size: 1.4, cost: 5,
    passive: {
      id: 'dread', name: 'Terreur', armorRatio: 0.25, radius: 3.5,
      desc: 'Les défenseurs autour de lui perdent 25% d\'armure ET de RM : ouvre la voie à toute l\'armée.',
    },
    desc: 'Tueur d\'élite : critiques massifs et omnivamp. Traque les défenseurs.',
  },
];

// ---------------------------------------------------------------------------
//  HEROS — 2.5x la taille d'une troupe. V1 : un seul déployé à la fois.
//  Prévu : jusqu'à 5 en composition simultanée (voir docs/ROADMAP.md,
//  "Plusieurs héros déployés" — pas encore implémenté, ARMY.heroSlots dans
//  economy.js reflète cette cible mais n'est pas encore lu par Combat.js).
// ---------------------------------------------------------------------------
/** starTier : 'fourStar' ou 'fiveStar' (voir HERO_STAR_TIERS) — remplace
 *  l'ancien système rarity/étoiles-qui-montent des troupes. C'est un tier
 *  FIXE, jamais modifié en jeu (contrairement à TROOPS où owned.stars monte
 *  avec les doublons). Les doublons de héros montent owned.constellation
 *  (0 à MAX_CONSTELLATION), un compteur à part qui n'affecte pas ce tier.
 *
 *  KIT D'UN HEROS : 1 passif + 2 compétences actives.
 *  (Il n'y a PLUS d'"aura d'armée" : les héros ne buffent plus passivement
 *  les troupes, ils ont leur propre kit — décision de design de Valentin.)
 *
 *  passive : effet TOUJOURS actif sur le héros lui-même. Techniquement, il
 *    est poussé dans la même liste que les passifs d'items (voir items.js) :
 *    le moteur les traite de la même façon, donc un id déjà géré côté items
 *    (`execute`, `siege`, `burn_aura`...) marche tel quel ici. Ids gérés :
 *      execute      +`bonus`% de dégâts sur les cibles sous `threshold` de PV
 *      siege        +`bonus`% de dégâts contre bâtiments et murs
 *      burn_aura    `dps` (fraction des PV max du héros) par seconde aux
 *                   ennemis dans `radius` cases
 *      thorns       renvoie `ratio` des dégâts subis à l'attaquant
 *      heal_on_kill soigne `ratio` des PV max du héros à chaque ennemi tué
 *      rampage      +`perStack`% de vitesse d'attaque par attaque portée,
 *                   cumulable jusqu'à `maxStacks`, remis à zéro en changeant
 *                   de cible (récompense l'acharnement sur une même cible)
 *
 *  abilities : 2 compétences actives, castées AUTOMATIQUEMENT dès que leur
 *    `cooldown` (secondes, réduit par abilityHaste via Balance.haste) est
 *    écoulé — pas de ciblage manuel, cohérent avec le reste du jeu où le
 *    joueur ne pilote rien pendant le combat. Chaque compétence a son propre
 *    cooldown indépendant. 3 types gérés par Combat.js :
 *      'buff' : modifie temporairement (`duration` secondes) les stats DU
 *               HEROS. `mods` : clés nues = pourcentages (ad, ap,
 *               attackSpeed, moveSpeed), clés suffixées "Flat" = valeurs
 *               plates (critChanceFlat, omnivampFlat, armorFlat...).
 *      'heal' : soigne instantanément `ratio` des PV MANQUANTS du héros.
 *      'nuke' : explosion en zone (`radius` cases) autour du héros, dégâts
 *               = (AD+AP du héros) x `powerRatio`, mitigés par l'armure/RM
 *               de chaque cible comme une attaque normale (la pénétration du
 *               héros s'applique). `buildingBonus` (optionnel) multiplie
 *               encore les dégâts si la cible est un bâtiment/mur. */
export const HEROES = [
  {
    id: 'gragnok', name: 'Gragnok le Brise-Crâne', starTier: 'fourStar', sprite: 'hero_gragnok',
    hp: 420, ad: 70, ap: 0, attackSpeed: 0.95, range: 1, moveSpeed: 2.8,
    armor: 70, mr: 40, critChance: 0.15, critDamage: 1.9, splash: 1,
    target: 'nearest', size: 2.5,
    passive: {
      id: 'thorns', name: 'Cuir épineux', ratio: 0.25,
      desc: 'Renvoie 25% des dégâts subis à l\'attaquant.',
    },
    abilities: [
      {
        id: 'war_cry', name: 'Cri de guerre', cooldown: 10,
        type: 'buff', duration: 4, mods: { ad: 0.30, attackSpeed: 0.30 },
        desc: '+30% AD et +30% vitesse d\'attaque pendant 4s.',
      },
      {
        id: 'ground_slam', name: 'Choc sismique', cooldown: 7,
        type: 'nuke', radius: 2.5, powerRatio: 1.2,
        desc: 'Frappe le sol : 120% de ses dégâts en zone (rayon 2.5).',
      },
    ],
    desc: 'Chef de guerre orc. Solide partout, punit ceux qui le frappent.',
    unlocked: true,
  },
  {
    id: 'skarn', name: 'Skarn le Boucher', starTier: 'fourStar', sprite: 'hero_skarn',
    hp: 480, ad: 82, ap: 0, attackSpeed: 1.10, range: 1, moveSpeed: 3.0,
    armor: 60, mr: 35, lifesteal: 0.35, critChance: 0.10, critDamage: 2.0, splash: 0,
    target: 'unit', size: 2.5,
    passive: {
      id: 'heal_on_kill', name: 'Festin', ratio: 0.12,
      desc: 'Récupère 12% de ses PV max à chaque ennemi tué.',
    },
    abilities: [
      {
        id: 'blood_frenzy', name: 'Frénésie sanglante', cooldown: 12,
        type: 'heal', ratio: 0.30,
        desc: 'Soigne instantanément 30% de ses PV manquants.',
      },
      {
        id: 'butcher_rage', name: 'Rage du boucher', cooldown: 9,
        type: 'buff', duration: 4, mods: { ad: 0.35, lifestealFlat: 0.20 },
        desc: '+35% AD et +20% de vol de vie pendant 4s.',
      },
    ],
    desc: 'Goule géante increvable tant qu\'elle frappe. Se nourrit de ses victimes.',
  },
  {
    id: 'urzog', name: "Ur'zog, Roi Gobelin", starTier: 'fourStar', sprite: 'hero_urzog',
    hp: 330, ad: 58, ap: 0, attackSpeed: 1.40, range: 3, moveSpeed: 3.6,
    armor: 45, mr: 35, critChance: 0.25, critDamage: 1.8, splash: 0,
    target: 'nearest', size: 2.5,
    passive: {
      id: 'rampage', name: 'Acharnement', perStack: 0.08, maxStacks: 5,
      desc: '+8% de vitesse d\'attaque par coup porté (max 5 cumuls), remis à zéro en changeant de cible.',
    },
    abilities: [
      {
        id: 'lightning_charge', name: 'Charge éclair', cooldown: 9,
        type: 'buff', duration: 3, mods: { attackSpeed: 0.50, moveSpeed: 0.50 },
        desc: '+50% vitesse d\'attaque et +50% vitesse de déplacement pendant 3s.',
      },
      {
        id: 'arrow_volley', name: 'Volée de flèches', cooldown: 11,
        type: 'nuke', radius: 3, powerRatio: 1.0,
        desc: 'Salve en cloche : 100% de ses dégâts en zone (rayon 3).',
      },
    ],
    desc: 'Rapide et hargneux : plus il s\'acharne sur une cible, plus il frappe vite.',
  },
  {
    id: 'morgath', name: 'Morgath le Nécromant', starTier: 'fiveStar', sprite: 'hero_morgath',
    hp: 300, ad: 0, ap: 105, attackSpeed: 0.85, range: 6, moveSpeed: 2.6,
    armor: 30, mr: 70, magicPen: 0.25, splash: 2,
    target: 'nearest', size: 2.5,
    passive: {
      id: 'burn_aura', name: 'Miasme', dps: 0.05, radius: 3,
      desc: 'Les ennemis à moins de 3 cases subissent 5% des PV du héros par seconde.',
    },
    abilities: [
      {
        id: 'necrotic_blast', name: 'Explosion nécrotique', cooldown: 8,
        type: 'nuke', radius: 3, powerRatio: 1.5,
        desc: 'Explosion magique en zone (rayon 3) : 150% de ses dégâts.',
      },
      {
        id: 'dark_empowerment', name: 'Emprise des ombres', cooldown: 15,
        type: 'buff', duration: 5, mods: { ap: 0.50, magicPenFlat: 0.15 },
        desc: '+50% AP et +15% de pénétration magique pendant 5s.',
      },
    ],
    desc: 'Artillerie magique de zone qui empoisonne tout ce qui l\'approche.',
  },
  {
    id: 'vexira', name: "Vex'ira, Reine Liche", starTier: 'fiveStar', sprite: 'hero_vexira',
    hp: 340, ad: 0, ap: 125, attackSpeed: 0.75, range: 7, moveSpeed: 2.4,
    armor: 25, mr: 85, magicPen: 0.35, splash: 3,
    target: 'building', size: 2.5,
    passive: {
      // Inspiré du passif d'Anivia (renaît de son œuf) : une liche ne meurt
      // pas tant que son phylactère est intact. Change complètement la façon
      // de la jouer — on peut l'envoyer au contact sans la perdre.
      id: 'phylactery', name: 'Phylactère', hpRatio: 0.50, blastRatio: 1.2, blastRadius: 3,
      desc: 'La première fois qu\'elle tombe, son âme explose (120% de ses dégâts, rayon 3) et elle renaît sur place avec 50% de ses PV. Une fois par combat.',
    },
    abilities: [
      {
        id: 'meteor_rain', name: 'Pluie de météores', cooldown: 14,
        type: 'nuke', radius: 4, powerRatio: 2.0, buildingBonus: 1.5,
        desc: 'Bombardement en zone (rayon 4) : 200% de ses dégâts, +150% contre les bâtiments.',
      },
      {
        id: 'lich_form', name: 'Forme de liche', cooldown: 16,
        type: 'buff', duration: 5, mods: { ap: 0.40, armorFlat: 60, mrFlat: 60 },
        desc: '+40% AP, +60 armure et +60 RM pendant 5s.',
      },
    ],
    desc: 'Rase les bâtiments à distance. Très fort pour finir vite les villes.',
  },
  {
    id: 'baalgor', name: 'Baalgor, Seigneur Démon', starTier: 'fiveStar', sprite: 'hero_baalgor',
    hp: 700, ad: 140, ap: 40, attackSpeed: 1.15, range: 2, moveSpeed: 3.2,
    armor: 95, mr: 95, critChance: 0.35, critDamage: 2.4, omnivamp: 0.25,
    armorPen: 0.25, splash: 1, target: 'nearest', size: 2.5,
    passive: {
      // Inspiré de Festin de Cho'Gath / du Q de Nasus : des cumuls DEFINITIFS
      // et SANS PLAFOND. Baalgor ne commence pas plus fort que les autres, il
      // le devient — un combat long le rend monstrueux, ce qui en fait un
      // héros de siège plutôt qu'un héros de raid rapide.
      id: 'devour', name: 'Dévoreur d\'âmes', perStack: 0.05,
      desc: 'Chaque ennemi tué lui donne DÉFINITIVEMENT +5% de PV max et de dégâts, sans aucune limite. Il grandit pendant tout le combat.',
    },
    abilities: [
      {
        id: 'demonic_fury', name: 'Fureur démoniaque', cooldown: 16,
        type: 'buff', duration: 6, mods: { ad: 0.40, ap: 0.40, critChanceFlat: 0.30, omnivampFlat: 0.30 },
        desc: '+40% AD/AP, +30% crit, +30% omnivamp pendant 6s.',
      },
      {
        id: 'hellfire', name: 'Flammes infernales', cooldown: 10,
        type: 'nuke', radius: 3.5, powerRatio: 1.8,
        desc: 'Déchaîne les enfers : 180% de ses dégâts en zone (rayon 3.5).',
      },
    ],
    desc: 'Le patron. Tout en haut de la fiche, et achève les blessés.',
  },
];

// ---------------------------------------------------------------------------
//  DEFENSEURS — camp des "gentils" (humains, elfes, nains)
// ---------------------------------------------------------------------------
/** Ces unités sont générées par LevelGen.js selon le palier du niveau.
 *  minTier = premier palier de 50 où elles peuvent apparaître.
 *  weight  = poids de tirage dans la garnison (plus haut = plus fréquent). */
export const DEFENDERS = [
  {
    id: 'militia', name: 'Milicien', sprite: 'def_militia', minTier: 0, weight: 100,
    hp: 70, ad: 16, ap: 0, attackSpeed: 0.90, range: 1, moveSpeed: 2.4,
    armor: 20, mr: 10, splash: 0, size: 1,
    desc: 'Paysan armé d\'une fourche. Chair à canon des premiers niveaux.',
  },
  {
    id: 'guard', name: 'Garde', sprite: 'def_guard', minTier: 0, weight: 80,
    hp: 110, ad: 20, ap: 0, attackSpeed: 0.85, range: 1, moveSpeed: 2.2,
    armor: 45, mr: 20, splash: 0, size: 1,
    desc: 'Soldat entraîné en cotte de mailles. Le défenseur standard.',
  },
  {
    id: 'elf_archer', name: 'Archer elfe', sprite: 'def_elf_archer', minTier: 1, weight: 70,
    hp: 65, ad: 24, ap: 0, attackSpeed: 1.20, range: 6, moveSpeed: 2.6,
    armor: 15, mr: 20, splash: 0, size: 1,
    desc: 'Portée 6 et cadence élevée. Fond comme neige au corps à corps.',
  },
  {
    id: 'dwarf', name: 'Nain à la hache', sprite: 'def_dwarf', minTier: 2, weight: 60,
    hp: 180, ad: 30, ap: 0, attackSpeed: 0.75, range: 1, moveSpeed: 1.9,
    armor: 80, mr: 30, splash: 0, size: 1,
    desc: 'Armure lourde : très résistant aux dégâts physiques.',
  },
  {
    id: 'knight', name: 'Chevalier', sprite: 'def_knight', minTier: 4, weight: 55,
    hp: 260, ad: 42, ap: 0, attackSpeed: 0.80, range: 1, moveSpeed: 2.8,
    armor: 95, mr: 45, splash: 0, size: 1.2,
    desc: 'Charge rapidement et frappe fort. Cible prioritaire des tueurs.',
  },
  {
    id: 'mage', name: 'Mage', sprite: 'def_mage', minTier: 5, weight: 45,
    hp: 90, ad: 0, ap: 46, attackSpeed: 0.70, range: 7, moveSpeed: 2.2,
    armor: 15, mr: 60, splash: 1, magicPen: 0.20, size: 1,
    desc: 'Dégâts magiques de zone : découpe les groupes de squelettes.',
  },
  {
    id: 'paladin', name: 'Paladin', sprite: 'def_paladin', minTier: 8, weight: 40,
    hp: 420, ad: 55, ap: 20, attackSpeed: 0.85, range: 1, moveSpeed: 2.5,
    armor: 120, mr: 90, lifesteal: 0.15, splash: 1, size: 1.4,
    desc: 'Tank sacré : résiste au physique ET au magique, se soigne en frappant.',
  },
  {
    id: 'warden', name: 'Gardien sylvestre', sprite: 'def_warden', minTier: 12, weight: 35,
    hp: 330, ad: 70, ap: 30, attackSpeed: 1.10, range: 5, moveSpeed: 3.0,
    armor: 70, mr: 80, critChance: 0.20, critDamage: 2.0, splash: 0, size: 1.2,
    desc: 'Élite elfe des hauts paliers : distance, critiques, mobile.',
  },
];

// ---------------------------------------------------------------------------
//  BOSS — 3 paliers de rareté, injectés dans la garnison par LevelGen.js
// ---------------------------------------------------------------------------
/** Trois crans de difficulté, choisis par LevelGen selon le niveau joué
 *  (voir `bossTierForLevel` dans LevelGen.js) — un seul boss max par niveau,
 *  le plus haut cran applicable l'emporte (un niveau multiple de 100 est
 *  aussi multiple de 25 et de 10, mais reçoit SEULEMENT le méga-boss) :
 *    mini (BOSSES.mini) : tous les 10 niveaux — "capitale d'élite", léger
 *                          cran de difficulté, x3-4 un défenseur standard
 *    boss (BOSSES.boss) : tous les 25 niveaux — net cran, x8-10
 *    mega (BOSSES.mega) : tous les 100 niveaux — mur difficile, x18-22
 *  ATTENTION à la fréquence avant de remonter ces chiffres : contrairement à
 *  un boss "tous les 100 niveaux" isolé, ici mini+boss+mega ajoutent une
 *  menace en PLUS de la garnison déjà calibrée sur environ 12% de TOUS les
 *  niveaux (8 mini + 3 boss + 1 mega sur 100) — un multiplicateur trop haut
 *  fait chuter le taux de victoire global, pas juste "le niveau du boss".
 *  Vérifié par `node tools/simulate.js spot` (joueur à parité, sans marge) :
 *  les valeurs ci-dessous laissent les boss largement gagnables à parité, un
 *  x8-10/x20-25 précédent les rendait quasi systématiquement perdants.
 *  Chaque palier a 3 variantes tirées au hasard (déterministe, RNG.levelSeed)
 *  pour ne pas voir toujours le même — mais BEAUCOUP moins nombreuses que les
 *  10/40/60 niveaux qui les utilisent : elles reviennent, c'est voulu (voir
 *  CLAUDE.md règle 7 : mieux vaut 3 boss mémorables que 10 dilués).
 *  `passive` réutilise le moteur des troupes/héros (mêmes ids, même moteur —
 *  généralisé aux DEUX camps pour l'occasion, voir Combat.js _updateAuras) ;
 *  seul `enrage` est nouveau : +`maxBonus` de vitesse d'attaque, linéaire
 *  avec les PV manquants (100% de maxBonus à 0 PV). `sprite` réutilise les
 *  sprites de DEFENDERS existants (pas encore de sprite dédié aux boss). */
export const BOSSES = {
  mini: [
    {
      id: 'mini_veteran', name: 'Vétéran endurci', sprite: 'def_guard',
      hp: 350, ad: 50, ap: 0, attackSpeed: 0.85, range: 1, moveSpeed: 2.2,
      armor: 55, mr: 35, splash: 0, size: 1.4,
      passive: {
        id: 'stubborn', name: 'Cuir coriace', reduction: 0.25, threshold: 0.40,
        desc: '-25% de dégâts subis sous 40% de PV.',
      },
      desc: 'Commandant d\'un avant-poste : bien plus résistant qu\'une garde ordinaire.',
    },
    {
      id: 'mini_bruiser', name: 'Brute cuirassée', sprite: 'def_dwarf',
      hp: 420, ad: 45, ap: 0, attackSpeed: 0.70, range: 1, moveSpeed: 1.8,
      armor: 85, mr: 35, splash: 0, size: 1.4,
      passive: {
        id: 'thorns', name: 'Cuir épineux', ratio: 0.20,
        desc: 'Renvoie 20% des dégâts subis à l\'attaquant.',
      },
      desc: 'Un mur de fer qui punit qui le frappe.',
    },
    {
      id: 'mini_marksman', name: 'Chasseuse d\'élite', sprite: 'def_elf_archer',
      hp: 230, ad: 55, ap: 0, attackSpeed: 1.10, range: 7, moveSpeed: 2.6,
      armor: 25, mr: 25, splash: 0, size: 1.3,
      passive: {
        id: 'marksman', name: 'Tir ajusté', bonus: 0.35, minDistance: 5,
        desc: '+35% de dégâts sur les cibles à plus de 5 cases.',
      },
      desc: 'Snipe depuis les remparts. Dangereuse si on ne la rush pas vite.',
    },
  ],
  boss: [
    {
      id: 'boss_warlord', name: 'Seigneur de guerre', sprite: 'def_knight',
      hp: 950, ad: 95, ap: 0, attackSpeed: 0.80, range: 1, moveSpeed: 2.4,
      armor: 90, mr: 50, splash: 1, size: 1.8,
      passive: {
        id: 'bulwark', name: 'Rempart vivant', ratio: 0.30, radius: 5,
        desc: 'Encaisse 30% des dégâts subis par sa garnison proche.',
      },
      desc: 'Commande la garnison entière : elle se bat bien plus longtemps avec lui vivant.',
    },
    {
      id: 'boss_inquisitor', name: 'Grand Inquisiteur', sprite: 'def_mage',
      hp: 700, ad: 0, ap: 115, attackSpeed: 0.70, range: 8, moveSpeed: 2.2,
      armor: 40, mr: 75, splash: 2, size: 1.8,
      passive: {
        id: 'dread', name: 'Terreur sacrée', armorRatio: 0.30, radius: 5,
        desc: 'L\'armée qui l\'approche perd 30% d\'armure ET de RM.',
      },
      desc: 'Artillerie magique lourde qui affaiblit tout ce qui ose avancer.',
    },
    {
      id: 'boss_berserker', name: 'Déchaîné', sprite: 'def_paladin',
      hp: 900, ad: 110, ap: 0, attackSpeed: 0.90, range: 1, moveSpeed: 2.8,
      armor: 70, mr: 50, splash: 0, size: 1.8,
      passive: {
        id: 'enrage', name: 'Rage montante', maxBonus: 1.0,
        desc: 'Sa vitesse d\'attaque double progressivement à mesure qu\'il perd des PV.',
      },
      desc: 'Dangereux quand il est bas : ne PAS le laisser traîner à faible PV.',
    },
  ],
  mega: [
    {
      id: 'mega_fallen_throne', name: 'Le Trône Déchu', sprite: 'def_paladin',
      hp: 2300, ad: 200, ap: 0, attackSpeed: 0.95, range: 1, moveSpeed: 2.6,
      armor: 110, mr: 80, splash: 1, size: 2.2,
      passive: {
        id: 'devour', name: 'Dévoreur d\'âmes', perStack: 0.04,
        desc: 'Chaque troupe qu\'il tue lui donne DÉFINITIVEMENT +4% PV et dégâts, sans limite.',
      },
      desc: 'Un roi déchu qui grandit à chaque victime. À abattre vite.',
    },
    {
      id: 'mega_eternal_lich', name: 'La Liche Éternelle', sprite: 'def_mage',
      hp: 1650, ad: 0, ap: 250, attackSpeed: 0.75, range: 9, moveSpeed: 2.4,
      armor: 55, mr: 125, splash: 3, size: 2.2,
      passive: {
        id: 'phylactery', name: 'Phylactère', hpRatio: 0.50, blastRatio: 1.5, blastRadius: 4,
        desc: 'À sa première mort, explose puis renaît à 50% PV. Une fois par combat.',
      },
      desc: 'Une mage ancienne dont l\'âme est ancrée dans un phylactère. Deux fois plus dure à tuer.',
    },
    {
      id: 'mega_capital_guardian', name: 'Le Gardien de la Capitale', sprite: 'def_warden',
      hp: 2600, ad: 150, ap: 75, attackSpeed: 1.00, range: 5, moveSpeed: 2.8,
      armor: 125, mr: 110, critChance: 0.20, critDamage: 2.0, splash: 0, size: 2.2,
      passive: {
        id: 'bulwark', name: 'Bouclier de la Capitale', ratio: 0.45, radius: 7,
        desc: 'Encaisse 45% des dégâts subis par toute la garnison à portée.',
      },
      desc: 'Le protecteur ultime d\'une capitale : tant qu\'il vit, sa garnison ne tombe pas facilement.',
    },
  ],
};

/** Détermine le cran de boss d'un niveau (mega > boss > mini > aucun) — un
 *  seul boss max par niveau, jamais de cumul. */
export function bossTierForLevel (level) {
  if (level % 100 === 0) return 'mega';
  if (level % 25 === 0) return 'boss';
  if (level % 10 === 0) return 'mini';
  return null;
}

// ---------------------------------------------------------------------------
//  BATIMENTS — murs, maisons et défenses fixes
// ---------------------------------------------------------------------------
/** kind : 'wall' | 'house' | 'defense' | 'keep'
 *    wall     : bloque le pathfinding, ne tire pas
 *    house    : bloque, ne tire pas, abrite des villageois
 *    defense  : bloque et tire (tour, canon...)
 *    keep     : le donjon central, plus gros paquet de PV du village
 *  footprint : taille en cases (2 = occupe 2x2 cases)
 *  Un village est "détruit" quand tous les bâtiments non-murs sont à 0 PV. */
export const BUILDINGS = {
  wall: {
    id: 'wall', name: 'Mur', kind: 'wall', sprite: 'bld_wall',
    hp: 105, armor: 70, mr: 40, footprint: 1,
    desc: 'Ne fait aucun dégât mais force les troupes à contourner ou à casser.',
  },
  house: {
    id: 'house', name: 'Maison', kind: 'house', sprite: 'bld_house',
    hp: 70, armor: 15, mr: 15, footprint: 2, villagers: 2,
    desc: 'Abrite 2 villageois qui fuient à l\'approche. Détruire = monnaie Villageois.',
  },
  farm: {
    id: 'farm', name: 'Ferme', kind: 'house', sprite: 'bld_farm',
    hp: 55, armor: 10, mr: 10, footprint: 2, villagers: 1,
    desc: 'Bâtiment mou en périphérie. Cible facile pour lancer le combat.',
  },
  arrow_tower: {
    id: 'arrow_tower', name: 'Tour d\'archers', kind: 'defense', sprite: 'bld_arrow_tower',
    hp: 145, ad: 26, ap: 0, attackSpeed: 1.10, range: 7, armor: 45, mr: 30, footprint: 2,
    desc: 'Défense de base : cadence rapide, mono-cible, longue portée.',
  },
  cannon: {
    id: 'cannon', name: 'Canon', kind: 'defense', sprite: 'bld_cannon', minTier: 2,
    hp: 190, ad: 62, ap: 0, attackSpeed: 0.45, range: 6, armor: 60, mr: 20, splash: 1, footprint: 2,
    desc: 'Gros dégâts lents en zone au sol. Ne vise PAS les unités volantes.',
    antiAir: false,
  },
  mage_tower: {
    id: 'mage_tower', name: 'Tour de mage', kind: 'defense', sprite: 'bld_mage_tower', minTier: 5,
    hp: 160, ad: 0, ap: 44, attackSpeed: 0.80, range: 7, armor: 30, mr: 70, splash: 1.5, footprint: 2,
    magicPen: 0.25,
    desc: 'Dégâts magiques de zone : le contre naturel des hordes de squelettes.',
  },
  ballista: {
    id: 'ballista', name: 'Baliste', kind: 'defense', sprite: 'bld_ballista', minTier: 8,
    hp: 240, ad: 110, ap: 0, attackSpeed: 0.35, range: 10, armor: 55, mr: 40, footprint: 2,
    armorPen: 0.30,
    desc: 'Sniper : très longue portée, dégâts énormes, cadence très lente.',
  },
  keep: {
    id: 'keep', name: 'Donjon', kind: 'keep', sprite: 'bld_keep',
    hp: 320, ad: 30, ap: 0, attackSpeed: 0.60, range: 6, armor: 70, mr: 60, footprint: 3,
    desc: 'Coeur du village. Gros PV, tire aussi. Sa chute ne suffit pas à gagner.',
  },
};

/** Villageois : non-combattants, fuient, donnent la monnaie "Villageois". */
export const VILLAGER = {
  id: 'villager', name: 'Villageois', sprite: 'villager',
  hp: 20, ad: 0, ap: 0, attackSpeed: 0, range: 0, moveSpeed: 3.2,
  armor: 0, mr: 0, size: 1,
  desc: 'Panique et court dans tous les sens. Tué = monnaie Villageois.',
};

/** Index par id, pratique pour les lookups (utilisé partout dans le code). */
export const TROOPS_BY_ID = Object.fromEntries(TROOPS.map(t => [t.id, t]));
export const HEROES_BY_ID = Object.fromEntries(HEROES.map(h => [h.id, h]));
export const DEFENDERS_BY_ID = Object.fromEntries(DEFENDERS.map(d => [d.id, d]));
