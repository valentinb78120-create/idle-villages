/* =============================================================================
 *  UI.js — Toute l'interface (HUD + menus) en DOM, au-dessus du canvas Phaser
 * =============================================================================
 *  GUIDE
 *  L'UI est reconstruite à chaque changement d'état (gameState.on(...)). C'est
 *  simple et suffisant : les listes font quelques dizaines de lignes, jamais
 *  des milliers. Si une liste devenait énorme, il faudrait passer à un rendu
 *  incrémental — pas nécessaire en V1.
 *
 *  ORGANISATION
 *    - barre du haut  : les 5 monnaies
 *    - bandeau        : bataille en cours (progression, vitesse, auto, pause)
 *    - navigation bas : 6 onglets ouvrant une fenêtre modale
 * ========================================================================== */

import { gameState } from '../core/GameState.js';
import { BN } from '../core/BigNum.js';
import { Balance, MAX_LEVEL, TIER_SIZE } from '../config/balance.js';
import { GameConfig } from '../config/gameConfig.js';
import { ROUTES, ROUTES_BY_ID, tierTheme } from '../config/routes.js';
import {
  TROOPS, TROOPS_BY_ID, HEROES, HEROES_BY_ID, RARITIES, MAX_STARS, HERO_STAR_TIERS,
} from '../config/units.js';
import { CURRENCIES, GLOBAL_UPGRADES, GACHA, GEMS } from '../config/economy.js';
import { GEAR_SLOTS, GEAR_UPGRADE, ITEMS, ITEMS_BY_ID, ITEM_SLOTS } from '../config/items.js';
import { rawDps } from '../core/Stats.js';
import { saveGame, clearSave, exportSave, importSave } from '../core/Save.js';
import { cloudSave } from '../core/CloudSave.js';

// ---------------------------------------------------------------------------
//  OUTILS DE FORMATAGE
// ---------------------------------------------------------------------------

/** Affiche une ressource : BigNum -> "1.23M", number -> "1 234". */
function fmt (v) {
  if (v == null) return '0';
  if (typeof v === 'number') return Math.floor(v).toLocaleString('fr-FR');
  return v.toString();
}

/** Convertit une stat relative de combat en vrai nombre affichable. */
function real (relative, level = gameState.level) {
  return gameState.refPower(level).mulNum(relative).toString();
}

/** Etoiles d'une TROUPE (jauge qui monte avec les doublons) : ★★★☆☆ */
function stars (n) {
  return '★'.repeat(n) + '☆'.repeat(Math.max(0, Math.min(5, MAX_STARS) - Math.min(n, 5)));
}

/** Infos d'affichage (nom + couleur) d'un tier, héros ou troupe/équipement.
 *  Les héros utilisent HERO_STAR_TIERS (fourStar/fiveStar, tier fixe), les
 *  troupes/équipement utilisent RARITIES (common/rare/epic/legendary). */
function tierInfo (key, isHero) {
  return isHero ? HERO_STAR_TIERS[key] : RARITIES[key];
}

/** Labels des 6 issues "filler" de la bannière héros (pas des héros — voir
 *  GACHA.heroes.odds dans economy.js). fourStar/fiveStar utilisent tierInfo. */
const HERO_BANNER_FILLER_LABELS = {
  gems: '💎 Gemmes', xp: '✨ Cristaux d\'XP',
  gearEpic: '🎒 Équip. Épique', gearLegendary: '🎒 Équip. Légendaire',
  itemT1: '⚗️ Composant T1', itemT2: '⚗️ Composant T2',
};

/** Crée un élément DOM. children accepte des chaînes ou des noeuds. */
function el (tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v !== null && v !== undefined) node.setAttribute(k, v);
  }
  for (const c of [].concat(children)) {
    if (c == null) continue;
    node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return node;
}

// ---------------------------------------------------------------------------
//  ETAT LOCAL DE L'INTERFACE
// ---------------------------------------------------------------------------
let battleControl = null;   // fourni par main.js : { start, retry, scene }
let currentPanel = null;    // panneau ouvert (null = aucun)
let toastTimer = null;
let resultCountdown = null; // compte à rebours de l'écran de victoire (annulable)
/** Le rebours en cours doit-il s'arrêter si le joueur fait autre chose ?
 *  Faux en mode auto : consulter un menu ne doit pas stopper l'enchaînement. */
let countdownInterruptible = true;
/** Sous-écran actuellement affiché DANS le panneau ouvert (choix d'une pièce
 *  d'équipement, d'un item, résultat d'un tirage...). Ces vues remplacent le
 *  contenu du panneau sans changer `currentPanel` : sans cette référence, le
 *  moindre rafraîchissement (une bataille qui se termine, par exemple)
 *  renverrait le joueur à la liste principale sans prévenir.
 *  Contient la fonction capable de redessiner ce sous-écran, ou null. */
let currentSubview = null;
/** Héros dont on édite l'équipement dans le panneau Héros. Chaque héros ayant
 *  désormais son propre équipement, il faut savoir lequel on habille — ce
 *  n'est pas forcément un héros déployé (on peut préparer un remplaçant). */
let selectedGearHero = null;

// ---------------------------------------------------------------------------
//  INITIALISATION
// ---------------------------------------------------------------------------
export function initUI (control) {
  battleControl = control;

  renderTopbar();
  renderNav();
  renderSideArmy();
  renderSideHero();
  bindBattleControls();

  gameState.on(() => {
    renderTopbar();
    renderNav();
    renderSideArmy();
    renderSideHero();
    // Rafraîchit le menu ouvert. Un combat qui se termine pendant que le
    // joueur consulte un menu déclenche ce rendu : il ne doit surtout pas
    // lui faire perdre sa place (voir refreshOpenPanel).
    refreshOpenPanel();
  });

  document.getElementById('modal-close').addEventListener('click', closePanel);
  document.getElementById('modal').addEventListener('click', (e) => {
    if (e.target.id === 'modal') closePanel();
  });

  publierHauteurNav();
  window.addEventListener('resize', publierHauteurNav);
}

/** Publie la hauteur de la barre de navigation dans `--nav-h`.
 *
 *  POURQUOI
 *  Sur mobile, le bandeau armée/héros est posé en `position: fixed` JUSTE
 *  au-dessus de la navigation (voir styles.css, section mobile). Il lui faut
 *  donc la hauteur réelle de cette navigation — qui dépend de la police, de la
 *  densité de l'écran et de la zone sûre du téléphone, donc impossible à
 *  écrire en dur sans se tromper sur au moins un appareil. On la mesure et on
 *  la publie en variable CSS.
 *
 *  Appelé après chaque rendu de la navigation ET à chaque redimensionnement
 *  (rotation de l'écran). */
function publierHauteurNav () {
  const nav = document.getElementById('nav');
  if (!nav) return;
  const h = Math.round(nav.getBoundingClientRect().height);
  document.documentElement.style.setProperty('--nav-h', `${h}px`);
}

/** Message temporaire en bas d'écran. */
export function toast (message, ms = 2200) {
  const node = document.getElementById('toast');
  node.textContent = message;
  node.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.add('hidden'), ms);
}

/** Helper pour créer une icône de monnaie : <img> ou fallback emoji */
export function currencyIco (currencyId, extraClass = '') {
  const c = CURRENCIES[currencyId];
  if (!c) return el('span', {}, '🪙');
  if (c.iconImg) {
    return el('img', { class: `res-ico ${extraClass}`.trim(), src: c.iconImg, alt: c.name });
  }
  return el('span', { class: extraClass }, c.icon);
}

/** Helper pour créer un montant avec son icône de monnaie */
export function currencySpan (currencyId, amount, extraStyle = '') {
  const c = CURRENCIES[currencyId];
  return el('span', { class: 'gain-item', style: `${c ? `color:${c.color};` : ''}${extraStyle}` }, [
    currencyIco(currencyId),
    document.createTextNode(` ${fmt(amount)}`),
  ]);
}

// ---------------------------------------------------------------------------
//  BARRE DES MONNAIES
// ---------------------------------------------------------------------------
function renderTopbar () {
  const bar = document.getElementById('topbar');
  bar.innerHTML = '';
  for (const c of Object.values(CURRENCIES)) {
    const value = gameState.resources[c.id];
    bar.appendChild(el('div', { class: 'res', title: c.desc }, [
      c.iconImg ? el('img', { class: 'res-ico', src: c.iconImg, alt: c.name }) : el('span', {}, c.icon),
      el('b', { style: `color:${c.color}` }, fmt(value)),
    ]));
  }
}

// ---------------------------------------------------------------------------
//  NAVIGATION
// ---------------------------------------------------------------------------
const PANELS = [
  { id: 'routes',   label: 'Routes',   icon: '🗺️', iconImg: '/assets/ui/nav_routes.png' },
  { id: 'army',     label: 'Armée',    icon: '⚔️', iconImg: '/assets/ui/nav_army.png' },
  { id: 'hero',     label: 'Héros',    icon: '👑', iconImg: '/assets/ui/nav_hero.png' },
  { id: 'gacha',    label: 'Invoc.',   icon: '🎲', iconImg: '/assets/ui/nav_gacha.png' },
  { id: 'upgrades', label: 'Bonus',    icon: '📈', iconImg: '/assets/ui/nav_upgrades.png' },
  { id: 'options',  label: 'Options',  icon: '⚙️', iconImg: '/assets/ui/nav_options.png' },
];

function renderNav () {
  const nav = document.getElementById('nav');
  nav.innerHTML = '';
  for (const p of PANELS) {
    // Pastille dorée quand une action est disponible (achat abordable).
    const highlight = p.id === 'upgrades' ? canBuyAnyUpgrade()
      : p.id === 'gacha' ? canRollAny()
      : p.id === 'army' ? canUpgradeAnyTroop() : false;
    nav.appendChild(el('button', {
      class: highlight ? 'badge' : '',
      onclick: () => openPanel(p.id),
    }, [
      p.iconImg ? el('img', { class: 'nav-ico', src: p.iconImg, alt: p.label }) : el('span', { class: 'ico' }, p.icon),
      el('span', {}, p.label)
    ]));
  }
}

function canBuyAnyUpgrade () {
  return GLOBAL_UPGRADES.some(u => {
    const rank = gameState.upgrades[u.id] ?? 0;
    if (u.maxRank !== null && rank >= u.maxRank) return false;
    return gameState.canAfford('gold', gameState.globalUpgradeCost(u.id));
  });
}
function canUpgradeAnyTroop () {
  return Object.keys(gameState.troops).some(id =>
    gameState.canAfford('gold', gameState.unitUpgradeCost('troop', id)));
}
function canRollAny () {
  return Object.keys(GACHA).some(b =>
    gameState.canAfford(GACHA[b].currency, gameState.gachaCost(b, false)));
}

// ---------------------------------------------------------------------------
//  PANNEAUX LATERAUX (PC uniquement — masqués en CSS sous 1000px, voir
//  styles.css). Rafraîchis à chaque changement d'état, comme le reste du
//  HUD. But : donner un aperçu permanent de l'armée/du héros pendant le
//  combat, sans avoir à ouvrir les onglets Armée/Héros.
// ---------------------------------------------------------------------------

/** Composition d'armée en direct (panneau gauche). */
function renderSideArmy () {
  const box = document.getElementById('side-army');
  if (!box) return; // absent tant que initUI n'a pas encore tourné
  box.innerHTML = '';

  const power = gameState.armyPower();
  box.appendChild(el('div', { class: 'side-title' }, '⚔️ Armée'));
  box.appendChild(el('div', { class: 'side-power-summary' }, [
    el('span', {}, ['PV ', el('b', {}, real(power.hp))]),
    el('span', {}, ['DPS ', el('b', {}, real(power.dps))]),
  ]));

  if (gameState.army.length === 0) {
    box.appendChild(el('div', { class: 'side-empty' }, 'Aucune troupe déployée. Ouvre l\'onglet Armée pour en ajouter.'));
    return;
  }

  // Triée par DPS décroissant : les troupes les plus fortes en haut, plus
  // utile à parcourir d'un coup d'œil qu'un ordre arbitraire.
  const rows = gameState.army
    .map(stack => ({ stack, def: TROOPS_BY_ID[stack.troopId] }))
    .filter(r => r.def)
    .map(r => ({ ...r, stats: gameState.troopCombatStats(r.stack.troopId) }))
    .sort((a, b) => rawDps(b.stats) - rawDps(a.stats));

  for (const { stack, def, stats } of rows) {
    box.appendChild(el('div', { class: 'side-troop-row' }, [
      el('span', { class: 'troop-count' }, String(stack.count)),
      el('span', { class: 'troop-name' }, def.name),
      el('span', { class: 'troop-dps' }, `${real(rawDps(stats))}/s`),
    ]));
  }
}

/** Fiche du héros actif en direct (panneau droit). */
function renderSideHero () {
  const box = document.getElementById('side-hero');
  if (!box) return;
  box.innerHTML = '';
  box.appendChild(el('div', { class: 'side-title' }, '👑 Héros'));

  if (!gameState.activeHero || !gameState.heroes[gameState.activeHero]) {
    box.appendChild(el('div', { class: 'side-empty' }, 'Aucun héros équipé. Ouvre l\'onglet Héros pour en choisir un.'));
    return;
  }

  const def = HEROES_BY_ID[gameState.activeHero];
  const owned = gameState.heroes[gameState.activeHero];
  const stats = gameState.heroCombatStats();

  const heroImg = el('img', {
    class: 'side-hero-portrait-img',
    src: `/assets/preview/heroes/${def.id}/rotation_south-east.png`,
    alt: def.name,
  });
  box.appendChild(el('div', { class: 'side-hero-portrait' }, [heroImg]));
  box.appendChild(el('div', { class: 'side-hero-name' }, def.name));
  box.appendChild(el('div', { class: 'side-hero-tags' }, [
    el('span', { class: `tag ${def.starTier}` }, HERO_STAR_TIERS[def.starTier].name),
    el('span', { class: 'tag' }, `Nv.${owned.level}`),
    owned.constellation ? el('span', { class: 'tag legendary' }, `C${owned.constellation}`) : null,
  ]));

  box.appendChild(el('div', { class: 'side-hero-stat' }, [el('span', {}, 'PV'), el('b', {}, real(stats.hp))]));
  box.appendChild(el('div', { class: 'side-hero-stat' }, [el('span', {}, 'DPS'), el('b', {}, real(rawDps(stats)))]));
  box.appendChild(el('div', { class: 'side-hero-stat' },
    [el('span', {}, 'Armure / RM'), el('b', {}, `${Math.round(stats.armor)} / ${Math.round(stats.mr)}`)]));
  if (stats.critChance > 0) {
    box.appendChild(el('div', { class: 'side-hero-stat' },
      [el('span', {}, 'Critique'), el('b', {}, `${Math.round(stats.critChance * 100)}%`)]));
  }

  if (def.passive) {
    box.appendChild(el('div', { class: 'side-hero-kit' },
      [el('b', {}, `⭘ ${def.passive.name}`), el('span', {}, def.passive.desc)]));
  }
  for (const ab of def.abilities ?? []) {
    box.appendChild(el('div', { class: 'side-hero-kit' },
      [el('b', {}, `✦ ${ab.name} (${ab.cooldown}s)`), el('span', {}, ab.desc)]));
  }

  const main = gameState.activeHero;
  const worn = gameState.equipped[main] ?? {};
  const gearCount = GEAR_SLOTS.filter(s => worn[s.id]).length;
  const itemCount = (gameState.itemSlots[main] ?? []).filter(Boolean).length;
  box.appendChild(el('div', { class: 'side-hero-gear' },
    `${gearCount}/${GEAR_SLOTS.length} pièces · ${itemCount}/${ITEM_SLOTS} items`));

  // Compagnons : les héros déployés en plus du principal.
  const others = gameState.activeHeroes.slice(1);
  if (others.length) {
    box.appendChild(el('div', { class: 'side-hero-gear' },
      `+ ${others.map(id => HEROES_BY_ID[id]?.name ?? id).join(', ')}`));
  }
}

// ---------------------------------------------------------------------------
//  CONTROLES DE LA BATAILLE
// ---------------------------------------------------------------------------
function bindBattleControls () {
  const speedBtn = document.getElementById('btn-speed');
  const autoBtn = document.getElementById('btn-auto');
  const pauseBtn = document.getElementById('btn-pause');

  const refresh = () => {
    speedBtn.textContent = `x${gameState.settings.speed}`;
    autoBtn.classList.toggle('on', gameState.settings.auto);
    pauseBtn.textContent = battleControl?.scene?.paused ? '▶' : '⏸';
  };

  speedBtn.addEventListener('click', () => {
    const options = GameConfig.combat.speedOptions;
    const i = options.indexOf(gameState.settings.speed);
    gameState.settings.speed = options[(i + 1) % options.length];
    refresh();
  });

  autoBtn.addEventListener('click', () => {
    gameState.settings.auto = !gameState.settings.auto;
    refresh();
    // Le message dit ce qui CHANGE réellement : l'enchaînement automatique
    // existe désormais dans les deux modes (compte à rebours de l'écran de
    // victoire), le mode auto sert à ne pas l'interrompre quand on consulte
    // ses menus.
    toast(gameState.settings.auto
      ? 'Mode auto activé : les combats s\'enchaînent même dans les menus.'
      : 'Mode auto désactivé : ouvrir un menu interrompt l\'enchaînement.');
  });

  pauseBtn.addEventListener('click', () => {
    const scene = battleControl?.scene;
    if (!scene) return;
    // Mettre en pause doit aussi geler le compte à rebours de l'écran de
    // victoire : sinon le jeu enchaînerait sur le combat suivant alors que
    // le joueur vient justement de demander une pause.
    cancelResultCountdown();   // inconditionnel : une pause doit tout figer
    scene.setPaused(!scene.paused);
    refresh();
  });

  refresh();
  window.uiRefreshBattleControls = refresh;
}

/** Mise à jour du bandeau pendant le combat (appelée par main.js). */
export function updateBattleBar ({ progress, time, alive }) {
  document.getElementById('battle-progress').style.width = `${Math.round(progress * 100)}%`;
  const left = Math.max(0, GameConfig.combat.timeLimitSeconds - time);
  document.getElementById('battle-timer').textContent =
    `${Math.round(progress * 100)}% détruit · ${left.toFixed(0)}s`;
  document.getElementById('battle-army').textContent = `${alive} unité(s)`;
}

/** Titre du bandeau au lancement d'une bataille. */
const BOSS_BADGE = { mini: '🛡️ Elite', boss: '⚔️ BOSS', mega: '💀 MÉGA-BOSS' };

export function setBattleTitle (routeId, level, levelData) {
  const route = ROUTES_BY_ID[routeId];
  const badge = BOSS_BADGE[levelData.bossTier];
  document.getElementById('battle-title').textContent =
    `${route.icon} ${route.short} ${level} — ${levelData.theme.name}` + (badge ? ` — ${badge}` : '');
}

// ---------------------------------------------------------------------------
//  ECRAN DE FIN DE COMBAT
// ---------------------------------------------------------------------------
export function showResult ({ victory, result, combatStats, level, routeId }) {
  const node = document.getElementById('result');
  node.className = `result ${victory ? 'win' : 'lose'}`;
  node.innerHTML = '';

  const g = result.gains;
  const gains = el('div', { class: 'gains' }, [
    currencySpan('gold', g.gold),
    currencySpan('gear', g.gear),
    currencySpan('villagers', g.villagers),
    g.heroSouls ? currencySpan('heroSouls', g.heroSouls) : null,
    g.gems ? currencySpan('gems', g.gems) : null,
  ]);

  const detail = victory
    ? `${combatStats.buildingsDestroyed} bâtiments · ${combatStats.soldiersKilled} défenseurs · ${combatStats.villagersKilled} villageois · ${combatStats.troopsLost} pertes`
    : `Armée décimée. Retour au niveau ${result.newLevel}.`;

  // Bannière de fin : plaque runique servant de CADRE au mot VICTOIRE/DÉFAITE,
  // qui est écrit par-dessus en CSS (voir `.result-banner-wrap` dans
  // styles.css). Le texte reste donc du vrai texte — traduisible, net à toute
  // taille d'écran, lisible par un lecteur d'écran — au lieu d'être gravé dans
  // l'image comme c'était le cas avant.
  const bannerSrc = victory
    ? '/assets/ui/arcane_banner_win.png'
    : '/assets/ui/arcane_banner_lose.png';
  node.appendChild(el('div', { class: `result-banner-wrap ${victory ? 'win' : 'lose'}` }, [
    el('img', {
      class: 'result-banner',
      src: bannerSrc,
      alt: '',
    }),
    el('h3', {}, victory ? 'VICTOIRE' : 'DÉFAITE'),
  ]));
  node.appendChild(el('div', { class: 'sub' }, detail));
  node.appendChild(gains);

  const actions = el('div', { class: 'battle-controls', style: 'justify-content:center' });
  if (victory) {
    // Verrou de progression actif (posé par une défaite précédente) : le
    // joueur rejoue le même niveau. Le bouton doit dire la vérité — sans ça,
    // « Attaquer le niveau X » relancerait en réalité le même X, ce qui
    // donnerait l'impression que la progression est cassée.
    const held = result.holding;

    // Action principale, déclenchée aussi par le compte à rebours.
    const mainBtn = el('button', {
      class: 'btn primary',
      onclick: () => { hideResult(); battleControl.start(); },
    }, held ? `Rejouer le niveau ${result.newLevel}` : `Attaquer le niveau ${result.newLevel}`);
    actions.appendChild(mainBtn);

    if (held) {
      actions.appendChild(el('button', {
        class: 'btn',
        onclick: () => {
          // Lève le verrou ET avance : sans l'avancement, on relancerait le
          // niveau qu'on vient de gagner au lieu du suivant.
          const next = gameState.advanceLevel(gameState.activeRoute);
          toast(`Progression reprise : niveau ${next}.`);
          hideResult();
          battleControl.start();
        },
      }, '▶ Reprendre la progression'));
    }

    startResultCountdown(mainBtn);
  } else {
    actions.appendChild(el('button', {
      class: 'btn primary',
      onclick: () => { hideResult(); battleControl.retry(); },
    }, `Retenter le niveau ${result.newLevel}`));
    actions.appendChild(el('button', {
      class: 'btn', onclick: () => { hideResult(); openPanel('army'); },
    }, 'Renforcer l\'armée'));
  }
  node.appendChild(actions);
  node.classList.remove('hidden');
}

/** Compte à rebours de l'écran de victoire.
 *  Le bouton passé en paramètre est déclenché tout seul à la fin du délai,
 *  et son libellé affiche le décompte en attendant. Le joueur reste
 *  prioritaire : toute action de sa part (clic, ouverture d'un menu, pause)
 *  annule le rebours — voir `cancelResultCountdown`. */
function startResultCountdown (button) {
  cancelResultCountdown();

  let remaining = GameConfig.combat.victoryCountdownSeconds;
  if (!remaining || remaining <= 0) return;   // 0 = fonctionnalité désactivée

  // En mode auto, le joueur a demandé que ça tourne sans lui : consulter un
  // menu ne doit PAS interrompre l'enchaînement (c'est tout l'intérêt d'un
  // jeu idle). Hors mode auto, au contraire, le moindre geste reprend la main.
  countdownInterruptible = !gameState.settings.auto;

  const baseLabel = button.textContent;
  const paint = () => { button.textContent = `${baseLabel} (${remaining})`; };
  paint();

  // Un clic manuel doit stopper le décompte : sinon il continuerait à
  // tourner et relancerait un second combat par-dessus le premier.
  button.addEventListener('click', cancelResultCountdown);

  resultCountdown = setInterval(() => {
    remaining--;
    if (remaining > 0) { paint(); return; }
    cancelResultCountdown();
    // On rejoue le clic plutôt que d'appeler l'action directement : un seul
    // chemin de code, donc aucun risque que le bouton et le rebours finissent
    // par faire deux choses différentes.
    button.click();
  }, 1000);
}

/** Arrête le compte à rebours en cours, s'il y en a un. Sans effet sinon.
 *  Annulation INCONDITIONNELLE : à réserver aux cas techniques (l'écran
 *  disparaît, un clic a déjà déclenché l'action). Pour un geste du joueur,
 *  passer par `interruptResultCountdown`, qui respecte le mode auto. */
export function cancelResultCountdown () {
  if (resultCountdown === null) return;
  clearInterval(resultCountdown);
  resultCountdown = null;
}

/** Interrompt le rebours parce que le JOUEUR fait autre chose (ouvre un
 *  menu, met en pause). Sans effet en mode auto : il a justement demandé
 *  que les combats continuent pendant qu'il gère son armée. */
function interruptResultCountdown () {
  if (!countdownInterruptible) return;
  cancelResultCountdown();
}

export function hideResult () {
  // Masquer l'écran doit TOUJOURS couper le rebours : sinon un combat se
  // relancerait alors que l'écran qui l'annonçait n'est plus visible.
  cancelResultCountdown();
  document.getElementById('result').classList.add('hidden');
}

// ---------------------------------------------------------------------------
//  FENETRE MODALE
// ---------------------------------------------------------------------------
export function openPanel (id) {
  // Le joueur part consulter un menu (typiquement « Renforcer l'armée ») :
  // hors de question qu'un combat démarre tout seul pendant ce temps —
  // sauf s'il a activé le mode auto, où c'est exactement ce qu'il veut.
  interruptResultCountdown();
  currentPanel = id;
  document.getElementById('modal').classList.remove('hidden');
  renderPanel(id);
}

export function closePanel () {
  currentPanel = null;
  currentSubview = null;   // pas de sous-écran fantôme à la réouverture
  document.getElementById('modal').classList.add('hidden');
}

/** Redessine ce que le joueur a réellement sous les yeux, sans lui faire
 *  perdre sa place. Appelée à CHAQUE changement d'état du jeu (donc aussi
 *  pendant qu'il consulte un menu, quand une bataille se termine).
 *
 *  Deux choses à préserver, sans quoi consulter un menu en mode auto devient
 *  invivable :
 *    - le SOUS-ÉCRAN éventuel (sinon retour brutal à la liste principale) ;
 *    - la position de DÉFILEMENT (sinon les longues listes — troupes, items —
 *      repartent en haut toutes les 30 secondes).
 */
function refreshOpenPanel () {
  if (!currentPanel) return;
  const body = document.getElementById('modal-body');
  const scroll = body ? body.scrollTop : 0;

  if (currentSubview) currentSubview();
  else renderPanel(currentPanel);

  // Restauré APRÈS le rendu : le contenu doit exister pour que le navigateur
  // accepte la valeur (sur un élément vide, scrollTop retombe à 0).
  if (body) body.scrollTop = scroll;
}

function renderPanel (id) {
  const title = document.getElementById('modal-title');
  const body = document.getElementById('modal-body');
  // On revient à la vue principale du panneau : tout sous-écran est abandonné.
  currentSubview = null;
  body.innerHTML = '';
  const meta = PANELS.find(p => p.id === id);
  title.innerHTML = '';
  if (meta?.iconImg) {
    title.appendChild(el('img', { class: 'modal-title-ico', src: meta.iconImg, alt: meta.label }));
    title.appendChild(document.createTextNode(' ' + meta.label));
  } else {
    title.textContent = `${meta ? meta.icon : ''} ${meta ? meta.label : id}`;
  }

  switch (id) {
    case 'routes': panelRoutes(body); break;
    case 'army': panelArmy(body); break;
    case 'hero': panelHero(body); break;
    case 'gacha': panelGacha(body); break;
    case 'upgrades': panelUpgrades(body); break;
    case 'options': panelOptions(body); break;
  }
}

// =========================================================== PANNEAU ROUTES
function panelRoutes (body) {
  body.appendChild(el('div', { class: 'hint' },
    'Trois routes en parallèle, même difficulté. Chacune donne toutes les ressources, ' +
    'avec un bonus dominant. Seule la route Villes donne des Âmes de Héros et débloque du contenu.'));

  for (const route of ROUTES) {
    const prog = gameState.routes[route.id];
    const active = gameState.activeRoute === route.id;
    const theme = tierTheme(prog.level);

    const info = el('div', { class: 'grow' }, [
      el('div', { class: 'name' }, [
        `${route.icon} ${route.name}`,
        active ? el('span', { class: 'tag legendary' }, 'ACTIVE') : null,
        prog.blocked ? el('span', { class: 'tag' }, 'BLOQUÉE') : null,
        prog.holding ? el('span', { class: 'tag epic' }, '⏸ SUR PLACE') : null,
      ]),
      el('div', { class: 'desc' }, route.desc),
      el('div', { class: 'stats' },
        `Niveau ${prog.level} / ${MAX_LEVEL} · record ${prog.best} · palier « ${theme.name} » · ${prog.clears} victoires`),
      el('div', { class: 'bar' }, [el('div', { style: `width:${(prog.level / MAX_LEVEL) * 100}%` })]),
      prog.holding
        ? el('div', { class: 'desc' },
            `Tu rejoues le niveau ${prog.level} en boucle : les victoires ne font pas avancer. ` +
            'Renforce ton armée, puis reprends la progression quand tu es prêt.')
        : null,
    ]);

    const actions = el('div', { style: 'display:flex;flex-direction:column;gap:4px;align-items:flex-end' }, [
      el('button', {
        class: active ? 'btn' : 'btn primary',
        onclick: () => {
          gameState.activeRoute = route.id;
          gameState.emit();
          closePanel();
          battleControl.start(route.id);
        },
      }, prog.blocked ? 'Retenter' : (active ? 'Relancer' : 'Choisir')),
      // Verrou de progression : posé automatiquement après une défaite, ce
      // bouton est le SEUL moyen de le lever (le joueur décide quand il est
      // prêt à réaffronter le niveau qui l'a battu).
      el('button', {
        class: prog.holding ? 'btn primary small' : 'btn small',
        onclick: () => {
          gameState.setHolding(route.id, !prog.holding);
          toast(prog.holding
            ? `Progression reprise sur ${route.name}.`
            : `${route.name} : tu restes au niveau ${prog.level}.`);
          renderPanel('routes');
        },
      }, prog.holding ? '▶ Reprendre' : '⏸ Rester ici'),
    ]);

    body.appendChild(el('div', { class: 'row' }, [info, actions]));
  }

  // ------------------------------------------------------------- NG+ (spec)
  body.appendChild(el('div', { class: 'section-title' }, 'Nouveau Game +'));
  if (gameState.canPrestige()) {
    body.appendChild(el('div', { class: 'row' }, [
      el('div', { class: 'grow' }, [
        el('div', { class: 'name' }, `NG+${gameState.ngPlus + 1}`),
        el('div', { class: 'desc' },
          'Retour au niveau 1 sur les 3 routes. Tu gardes héros, troupes, équipement et améliorations. ' +
          'Les nombres changent d\'ordre de grandeur et tu gagnes +30% de puissance permanente.'),
      ]),
      el('button', {
        class: 'btn primary',
        onclick: () => {
          if (gameState.prestige()) { toast(`NG+${gameState.ngPlus} lancé !`); closePanel(); battleControl.start(); }
        },
      }, 'Lancer le NG+'),
    ]));
  } else {
    body.appendChild(el('div', { class: 'hint' },
      `Disponible après avoir terminé le niveau ${MAX_LEVEL} de la route Villes ` +
      `(actuellement ${gameState.routes.cities.best}). NG+ actuel : ${gameState.ngPlus}.`));
  }
}

// ============================================================ PANNEAU ARMEE
function panelArmy (body) {
  const used = gameState.armyUsed, slots = gameState.armySlots;
  const power = gameState.armyPower();

  body.appendChild(el('div', { class: 'row' }, [
    el('div', { class: 'grow' }, [
      el('div', { class: 'name' }, `Places : ${used} / ${slots}`),
      el('div', { class: 'stats' },
        `PV totaux ${real(power.hp)} · DPS ${real(power.dps)} — contre un village de niveau ${gameState.level}`),
      el('div', { class: 'bar' }, [el('div', { style: `width:${Math.min(100, (used / slots) * 100)}%` })]),
    ]),
    el('button', { class: 'btn', onclick: () => { gameState.autoFillArmy(); toast('Armée remplie automatiquement.'); } }, 'Auto'),
  ]));

  body.appendChild(el('div', { class: 'hint' },
    'Chaque troupe occupe des places (les grosses unités en prennent plusieurs). ' +
    'Améliore une troupe pour multiplier ses PV et ses dégâts — c\'est le principal usage de l\'Or.'));

  for (const def of TROOPS) {
    const owned = gameState.troops[def.id];
    if (!owned) continue; // pas encore débloquée (à invoquer au gacha)

    const inArmy = gameState.army.find(s => s.troopId === def.id)?.count ?? 0;
    const stats = gameState.troopCombatStats(def.id);
    const cost = gameState.unitUpgradeCost('troop', def.id);
    const affordable = gameState.canAffordUpgrade(cost, 'troop');
    const maxLevels = gameState.maxAffordableUnitLevels('troop', def.id);

    const avatar = el('img', {
      class: 'unit-avatar',
      src: `/assets/preview/troops/${def.id}/rotation_south-east.png`,
      alt: def.name,
    });

    const info = el('div', { class: 'grow' }, [
      el('div', { class: 'name' }, [
        def.name,
        el('span', { class: `tag ${def.rarity}` }, RARITIES[def.rarity].name),
        el('span', { class: 'tag' }, `Nv.${owned.level}`),
        owned.stars ? el('span', { class: 'tag legendary' }, stars(owned.stars)) : null,
      ]),
      el('div', { class: 'desc' }, def.desc),
      el('div', { class: 'stats' },
        `PV ${real(stats.hp)} · DPS ${real(rawDps(stats))} · portée ${def.range} · ${def.cost} place(s)` +
        (def.flying ? ' · 🕊️ vole' : '')),
      def.passive ? el('div', { class: 'stats' }, `⭘ ${def.passive.name} — ${def.passive.desc}`) : null,
    ]);

    const counter = el('div', { class: 'counter' }, [
      el('button', { class: 'btn small', onclick: () => gameState.setTroopCount(def.id, inArmy - 1) }, '−'),
      el('b', {}, String(inArmy)),
      el('button', { class: 'btn small', onclick: () => gameState.setTroopCount(def.id, inArmy + 1) }, '+'),
    ]);

    const upgrade = el('div', { style: 'display:flex;flex-direction:column;gap:4px;align-items:flex-end' }, [
      el('button', {
        class: affordable ? 'btn primary small' : 'btn small',
        disabled: affordable ? null : 'disabled',
        onclick: () => gameState.upgradeUnit('troop', def.id, 1),
      }, `▲ ${fmt(cost)}`),
      maxLevels > 1 ? el('button', {
        class: 'btn small',
        onclick: () => { const n = gameState.upgradeUnit('troop', def.id, maxLevels); toast(`+${n} niveaux`); },
      }, `MAX +${maxLevels}`) : null,
    ]);

    body.appendChild(el('div', { class: 'row' }, [avatar, info, counter, upgrade]));
  }

  // Troupes pas encore débloquées : on les montre pour donner envie.
  const locked = TROOPS.filter(t => !gameState.troops[t.id]);
  if (locked.length) {
    body.appendChild(el('div', { class: 'section-title' }, 'À invoquer'));
    for (const def of locked) {
      const avatar = el('img', {
        class: 'unit-avatar',
        src: `/assets/preview/troops/${def.id}/rotation_south-east.png`,
        alt: def.name,
      });
      body.appendChild(el('div', { class: 'row', style: 'opacity:.55' }, [
        avatar,
        el('div', { class: 'grow' }, [
          el('div', { class: 'name' }, [def.name, el('span', { class: `tag ${def.rarity}` }, RARITIES[def.rarity].name)]),
          el('div', { class: 'desc' }, def.desc),
          def.passive ? el('div', { class: 'stats' }, `⭘ ${def.passive.name} — ${def.passive.desc}`) : null,
        ]),
        el('button', { class: 'btn small', onclick: () => openPanel('gacha') }, 'Invoquer'),
      ]));
    }
  }
}

/** Héros dont l'équipement est affiché. Retombe sur le héros principal si
 *  aucun n'est explicitement sélectionné, ou si celui qui l'était n'est plus
 *  possédé (impossible aujourd'hui, mais un héros pourrait devenir
 *  échangeable un jour — mieux vaut ne pas afficher un écran vide). */
function gearHeroId () {
  if (selectedGearHero && gameState.heroes[selectedGearHero]) return selectedGearHero;
  return gameState.activeHero ?? Object.keys(gameState.heroes)[0] ?? null;
}

// ============================================================ PANNEAU HEROS
function panelHero (body) {
  // ------------------------------------------------------------- les héros
  const slots = gameState.heroSlotCount;
  const used = gameState.activeHeroes.length;
  const nextAt = gameState.nextHeroSlotLevel;

  body.appendChild(el('div', { class: 'section-title' }, `Héros déployés (${used}/${slots})`));
  body.appendChild(el('div', { class: 'hint' },
    'Chaque héros a SON propre équipement et ses propres items. ' +
    (nextAt
      ? `Emplacement suivant débloqué au niveau ${nextAt} de la route Villes.`
      : 'Tous les emplacements sont débloqués.')));

  for (const def of HEROES) {
    const owned = gameState.heroes[def.id];
    if (!owned) continue;
    const deployed = gameState.activeHeroes.includes(def.id);
    const isMain = gameState.activeHero === def.id;
    const editing = gearHeroId() === def.id;
    const stats = gameState.heroCombatStats(gameState.level, def.id);
    const cost = gameState.unitUpgradeCost('hero', def.id);
    const affordable = gameState.canAffordUpgrade(cost, 'hero');
    const full = !deployed && used >= slots;

    const avatar = el('img', {
      class: 'hero-avatar',
      src: `/assets/preview/heroes/${def.id}/rotation_south-east.png`,
      alt: def.name,
    });

    body.appendChild(el('div', { class: 'row' }, [
      avatar,
      el('div', { class: 'grow' }, [
        el('div', { class: 'name' }, [
          def.name,
          el('span', { class: `tag ${def.starTier}` }, HERO_STAR_TIERS[def.starTier].name),
          el('span', { class: 'tag' }, `Nv.${owned.level}`),
          owned.constellation ? el('span', { class: 'tag' }, `C${owned.constellation}`) : null,
          isMain ? el('span', { class: 'tag legendary' }, 'PRINCIPAL') : null,
          deployed && !isMain ? el('span', { class: 'tag epic' }, 'DÉPLOYÉ') : null,
        ]),
        el('div', { class: 'desc' }, def.desc),
        stats ? el('div', { class: 'stats' },
          `PV ${real(stats.hp)} · DPS ${real(rawDps(stats))} · armure ${Math.round(stats.armor)} · RM ${Math.round(stats.mr)} · crit ${Math.round(stats.critChance * 100)}%`) : null,
        def.passive ? el('div', { class: 'stats' }, `⭘ ${def.passive.name} — ${def.passive.desc}`) : null,
        ...(def.abilities ?? []).map(ab =>
          el('div', { class: 'stats' }, `✦ ${ab.name} (${ab.cooldown}s) — ${ab.desc}`)),
      ]),
      el('div', { style: 'display:flex;flex-direction:column;gap:4px;align-items:flex-end' }, [
        el('button', {
          class: deployed ? 'btn small' : (full ? 'btn small' : 'btn primary small'),
          disabled: full ? 'disabled' : null,
          onclick: () => {
            if (!gameState.toggleActiveHero(def.id) && full) {
              toast(`Tous les emplacements sont pris (${slots}).`);
            }
          },
        }, deployed ? 'Retirer' : (full ? 'Complet' : 'Déployer')),
        // Sélectionne CE héros pour la section équipement en dessous.
        editing ? null : el('button', {
          class: 'btn small',
          onclick: () => { selectedGearHero = def.id; renderPanel('hero'); },
        }, '🎒 Équiper'),
        // Les héros se montent aux Cristaux d'XP, pas à l'Or : l'icône de la
        // monnaie est affichée pour que ce soit évident sans lire la doc.
        el('button', {
          class: affordable ? 'btn primary small' : 'btn small',
          disabled: affordable ? null : 'disabled',
          onclick: () => gameState.upgradeUnit('hero', def.id, 1),
        }, [document.createTextNode('▲ '), currencyIco('xp'), document.createTextNode(` ${fmt(cost)}`)]),
      ]),
    ]));
  }

  // ----------------------------- équipement du héros en cours d'édition ----
  const heroId = gearHeroId();
  if (!heroId) return;   // aucun héros possédé : rien à équiper
  const heroName = HEROES_BY_ID[heroId]?.name ?? heroId;

  body.appendChild(el('div', { class: 'section-title' }, `Équipement — ${heroName}`));
  body.appendChild(el('div', { class: 'hint' },
    'Pièces obtenues à la Forge (Matos). Chaque pièce s\'améliore individuellement : ' +
    '+15% de ses stats par niveau. Une même pièce ne peut être portée que par un seul héros.'));

  const worn = gameState.equipped[heroId] ?? {};
  const gearGrid = el('div', { class: 'grid2' });
  for (const slot of GEAR_SLOTS) {
    const uid = worn[slot.id];
    const piece = gameState.gearInventory.find(p => p.uid === uid);
    gearGrid.appendChild(el('div', {
      class: `slot ${piece ? 'filled' : ''}`,
      style: piece ? `border-color:${cssRarity(piece.rarity)}` : '',
      onclick: () => showGearPicker(slot.id),
    }, [
      el('div', { class: 'slot-name' }, `${slot.icon} ${slot.name}`),
      el('div', { class: 'slot-sub' }, piece ? `${piece.name} · Nv.${piece.level}` : 'vide'),
      piece ? el('div', { class: 'slot-sub' }, statsSummary(piece.stats, piece.level)) : null,
    ]));
  }
  body.appendChild(gearGrid);

  // ------------------------------------------------ couche 2 : les items
  body.appendChild(el('div', { class: 'section-title' }, `Items — ${heroName} (${ITEM_SLOTS} slots)`));
  const heroItems = gameState.itemSlots[heroId] ?? [];
  const itemGrid = el('div', { class: 'grid2' });
  for (let i = 0; i < ITEM_SLOTS; i++) {
    const id = heroItems[i];
    const item = id ? ITEMS_BY_ID[id] : null;
    itemGrid.appendChild(el('div', {
      class: `slot ${item ? 'filled' : ''}`,
      onclick: () => showItemPicker(i),
    }, [
      el('div', { class: 'slot-name' }, item ? `${item.icon} ${item.name}` : `Slot ${i + 1}`),
      el('div', { class: 'slot-sub' }, item ? item.desc : 'vide — clique pour équiper'),
    ]));
  }
  body.appendChild(itemGrid);

  body.appendChild(el('div', { class: 'section-title' }, 'Forge d\'items'));
  for (const item of ITEMS) {
    const have = gameState.itemInventory[item.id] ?? 0;
    const cost = gameState.itemCraftCost(item.id);
    const ok = gameState.hasComponents(item.id)
      && gameState.canAfford('gold', cost.gold) && gameState.canAfford('gear', cost.gear);
    const from = (item.buildsFrom ?? []).map(c => ITEMS_BY_ID[c].name).join(' + ');

    body.appendChild(el('div', { class: 'row' }, [
      el('div', { class: 'grow' }, [
        el('div', { class: 'name' }, [
          `${item.icon} ${item.name}`,
          el('span', { class: 'tag' }, `T${item.tier}`),
          have ? el('span', { class: 'tag legendary' }, `x${have}`) : null,
        ]),
        el('div', { class: 'desc' }, item.desc),
        from ? el('div', { class: 'stats' }, `Composants : ${from}`) : null,
        el('div', { class: 'stats' }, `Coût : 🪙 ${fmt(cost.gold)} · ⚙️ ${fmt(cost.gear)}`),
      ]),
      el('button', {
        class: ok ? 'btn primary small' : 'btn small',
        disabled: ok ? null : 'disabled',
        onclick: () => { if (gameState.craftItem(item.id)) toast(`${item.name} forgé !`); },
      }, 'Forger'),
    ]));
  }
}

function cssRarity (r) { return `#${RARITIES[r].color.toString(16).padStart(6, '0')}`; }

/** Libellés français des clés de stats brutes (équipement, items). */
const STAT_LABELS = {
  hpPct: 'PV', adPct: 'dégâts physiques', apPct: 'dégâts magiques',
  armor: 'armure', mr: 'résistance magique',
  critChance: 'chances de critique', critDamage: 'dégâts critiques',
  lifesteal: 'vol de vie', omnivamp: 'vol de vie universel',
  attackSpeed: 'vitesse d\'attaque', moveSpeed: 'case/s de vitesse',
  armorPen: 'pénétration d\'armure', magicPen: 'pénétration magique',
  abilityHaste: 'accélération de compétences',
};

/** Résumé compact des stats d'une pièce d'équipement. */
function statsSummary (stats, level = 1) {
  const mult = 1 + (level - 1) * GEAR_UPGRADE.statPerLevel;
  return Object.entries(stats).map(([k, v]) => {
    const value = v * mult;
    const pct = ['hpPct', 'adPct', 'apPct', 'critChance', 'critDamage', 'lifesteal',
      'omnivamp', 'attackSpeed', 'armorPen', 'magicPen'].includes(k);
    const label = STAT_LABELS[k] ?? k;
    return `+${pct ? `${(value * 100).toFixed(0)}%` : value.toFixed(0)} ${label}`;
  }).join(', ');
}

/** Liste des pièces disponibles pour un slot (équiper / améliorer / vendre). */
function showGearPicker (slotId) {
  // Déclaré comme sous-écran courant : un rafraîchissement de l'interface
  // (fin de bataille...) redessinera CETTE vue au lieu de renvoyer le joueur
  // à la fiche du héros.
  currentSubview = () => showGearPicker(slotId);
  const heroId = gearHeroId();
  const heroName = HEROES_BY_ID[heroId]?.name ?? '—';
  const body = document.getElementById('modal-body');
  body.innerHTML = '';
  document.getElementById('modal-title').textContent =
    `🎒 ${GEAR_SLOTS.find(s => s.id === slotId).name} — ${heroName}`;

  body.appendChild(el('button', { class: 'btn', onclick: () => renderPanel('hero') }, '← Retour'));

  const pieces = gameState.gearInventory.filter(p => p.slot === slotId);
  if (pieces.length === 0) {
    body.appendChild(el('div', { class: 'hint' },
      'Aucune pièce pour ce slot. Va à la Forge (onglet Invoc.) avec du Matos.'));
    return;
  }

  for (const piece of pieces) {
    const wornBy = gameState.gearWornBy(piece.uid);
    const equipped = wornBy === heroId;
    const upCost = gameState.gearUpgradeCost(piece.uid);
    body.appendChild(el('div', { class: 'row' }, [
      el('div', { class: 'grow' }, [
        el('div', { class: 'name' }, [
          piece.name,
          el('span', { class: `tag ${piece.rarity}` }, RARITIES[piece.rarity].name),
          el('span', { class: 'tag' }, `Nv.${piece.level}`),
          equipped ? el('span', { class: 'tag legendary' }, 'PORTÉ') : null,
          // Une pièce portée par un AUTRE héros reste équipable : elle lui
          // sera simplement retirée. Autant le dire avant le clic.
          wornBy && !equipped
            ? el('span', { class: 'tag epic' }, `sur ${HEROES_BY_ID[wornBy]?.name ?? wornBy}`)
            : null,
        ]),
        el('div', { class: 'stats' }, statsSummary(piece.stats, piece.level)),
      ]),
      el('div', { style: 'display:flex;flex-direction:column;gap:4px' }, [
        equipped
          ? el('button', {
              class: 'btn small',
              onclick: () => { gameState.unequipGear(slotId, heroId); showGearPicker(slotId); },
            }, 'Retirer')
          : el('button', {
              class: 'btn small',
              onclick: () => { gameState.equipGear(piece.uid, heroId); showGearPicker(slotId); },
            }, 'Porter'),
        el('button', {
          class: 'btn primary small',
          onclick: () => {
            if (gameState.upgradeGear(piece.uid)) showGearPicker(slotId);
            else toast('Pas assez de Matos.');
          },
        }, `▲ ⚙️ ${fmt(upCost)}`),
        wornBy ? null : el('button', {
          class: 'btn danger small',
          onclick: () => { gameState.sellGear(piece.uid); showGearPicker(slotId); },
        }, 'Vendre'),
      ]),
    ]));
  }
}

/** Choix d'un item pour un slot donné. */
function showItemPicker (slotIndex) {
  currentSubview = () => showItemPicker(slotIndex);
  const heroId = gearHeroId();
  const heroName = HEROES_BY_ID[heroId]?.name ?? '—';
  const body = document.getElementById('modal-body');
  body.innerHTML = '';
  document.getElementById('modal-title').textContent = `🧰 Item ${slotIndex + 1} — ${heroName}`;
  body.appendChild(el('button', { class: 'btn', onclick: () => renderPanel('hero') }, '← Retour'));

  body.appendChild(el('div', { class: 'row' }, [
    el('div', { class: 'grow' }, 'Vider ce slot'),
    el('button', {
      class: 'btn small',
      onclick: () => { gameState.equipItem(slotIndex, null, heroId); renderPanel('hero'); },
    }, 'Retirer'),
  ]));

  const owned = Object.entries(gameState.itemInventory).filter(([, n]) => n > 0);
  if (owned.length === 0) {
    body.appendChild(el('div', { class: 'hint' }, 'Aucun item en stock : forge-en depuis l\'onglet Héros.'));
    return;
  }
  for (const [id, count] of owned) {
    const item = ITEMS_BY_ID[id];
    // Un exemplaire équipé sur un AUTRE héros n'est plus disponible ici :
    // on affiche donc combien il en reste réellement de libres.
    const free = count - gameState._equippedCount(id);
    body.appendChild(el('div', { class: 'row' }, [
      el('div', { class: 'grow' }, [
        el('div', { class: 'name' }, [
          `${item.icon} ${item.name}`,
          el('span', { class: 'tag' }, `x${count}`),
          free <= 0 ? el('span', { class: 'tag' }, 'tous équipés') : null,
        ]),
        el('div', { class: 'desc' }, item.desc),
      ]),
      el('button', {
        class: free > 0 ? 'btn primary small' : 'btn small',
        disabled: free > 0 ? null : 'disabled',
        onclick: () => {
          if (gameState.equipItem(slotIndex, id, heroId)) renderPanel('hero');
          else toast('Tous les exemplaires sont déjà équipés.');
        },
      }, 'Équiper'),
    ]));
  }
}

// ============================================================ PANNEAU GACHA
function panelGacha (body) {
  body.appendChild(el('div', { class: 'hint' },
    'Chaque bannière consomme sa propre monnaie. Troupes/équipement : les doublons montent ' +
    'les étoiles (+12% PV/dégâts par étoile). Héros : le nombre d\'étoiles (4★/5★) est fixe, ' +
    'les doublons remplissent la Constellation à la place (+20% PV/dégâts par palier, jusqu\'à C6). ' +
    'Un tirage héros ne donne PAS toujours un héros (20% de chance) : le reste tombe en Gemmes, ' +
    'Cristaux d\'XP (dépensés automatiquement pour améliorer troupes/héros), équipement ou ' +
    'composants d\'item. Le palier le plus haut de chaque bannière est garanti au bout du compteur de pitié.'));

  for (const banner of Object.values(GACHA)) {
    const currency = CURRENCIES[banner.currency];
    const cost1 = gameState.gachaCost(banner.id, false);
    const cost10 = gameState.gachaCost(banner.id, true);
    const can1 = gameState.canAfford(banner.currency, cost1);
    const can10 = gameState.canAfford(banner.currency, cost10);
    const counter = gameState.gacha[banner.id];

    const isHeroBanner = banner.pool === 'heroes';
    const odds = Object.entries(banner.odds)
      .map(([r, p]) => {
        const label = isHeroBanner ? (HERO_BANNER_FILLER_LABELS[r] ?? tierInfo(r, true).name) : tierInfo(r, false).name;
        return `${label} ${(p * 100).toFixed(0)}%`;
      }).join(' · ');

    body.appendChild(el('div', { class: 'row' }, [
      el('div', { class: 'grow' }, [
        el('div', { class: 'name' }, [banner.name, el('span', { class: 'tag' }, `${currency.icon} ${currency.name}`)]),
        el('div', { class: 'stats' }, odds),
        el('div', { class: 'stats' },
          `Pitié : ${counter.sincelegendary} / ${banner.pity} · tirages totaux : ${counter.rolls}`),
      ]),
      el('div', { style: 'display:flex;flex-direction:column;gap:4px' }, [
        el('button', {
          class: can1 ? 'btn primary small' : 'btn small',
          disabled: can1 ? null : 'disabled',
          onclick: () => doRoll(banner.id, false),
        }, `x1 · ${fmt(cost1)}`),
        el('button', {
          class: can10 ? 'btn primary small' : 'btn small',
          disabled: can10 ? null : 'disabled',
          onclick: () => doRoll(banner.id, true),
        }, `x10 · ${fmt(cost10)}`),
      ]),
    ]));
  }

  // ------------------------------------------------------ conversion gemmes
  body.appendChild(el('div', { class: 'section-title' }, 'Gemmes (monnaie universelle)'));
  body.appendChild(el('div', { class: 'hint' },
    'Les gemmes remplacent n\'importe quelle ressource. Volontairement peu rentable : ' +
    'le jeu n\'est jamais pay-to-win.'));
  for (const [id, cost] of Object.entries(GEMS.convertCost)) {
    const c = CURRENCIES[id];
    body.appendChild(el('div', { class: 'row' }, [
      el('div', { class: 'grow' }, [
        el('div', { class: 'name' }, `${c.icon} ${c.name}`),
        el('div', { class: 'stats' }, `${cost} 💎 → ${GEMS.convertAmount} récompenses de niveau`),
      ]),
      el('button', {
        class: gameState.resources.gems >= cost ? 'btn primary small' : 'btn small',
        disabled: gameState.resources.gems >= cost ? null : 'disabled',
        onclick: () => { if (gameState.convertGems(id)) toast('Conversion effectuée.'); },
      }, 'Convertir'),
    ]));
  }
}

/** Effectue un tirage, puis affiche le récapitulatif.
 *  Le TIRAGE et son AFFICHAGE sont séparés volontairement : le récapitulatif
 *  doit pouvoir être redessiné (fin de bataille pendant que le joueur le
 *  consulte), et redessiner en relançant `doRoll` referait un tirage — donc
 *  dépenserait les ressources du joueur à chaque rafraîchissement. */
function doRoll (bannerId, bulk) {
  const results = gameState.rollGacha(bannerId, bulk);
  if (!results) { toast('Ressources insuffisantes.'); return; }
  showRollResults(results);
}

/** Affiche le récapitulatif d'un tirage DÉJÀ effectué (ne tire rien). */
function showRollResults (results) {
  currentSubview = () => showRollResults(results);

  const body = document.getElementById('modal-body');
  body.innerHTML = '';
  document.getElementById('modal-title').textContent = '🎲 Résultat';
  body.appendChild(el('button', { class: 'btn', onclick: () => renderPanel('gacha') }, '← Retour'));

  for (const r of results) {
    const isHero = r.pool === 'heroes';
    if (r.type === 'gear') {
      body.appendChild(el('div', { class: 'row' }, [
        el('div', { class: 'grow' }, [
          el('div', { class: 'name' }, [r.piece.name, el('span', { class: `tag ${r.rarity}` }, RARITIES[r.rarity].name)]),
          el('div', { class: 'stats' }, statsSummary(r.piece.stats, 1)),
        ]),
      ]));
    } else if (r.type === 'new') {
      body.appendChild(el('div', { class: 'row' }, [
        el('div', { class: 'grow' }, [
          el('div', { class: 'name' }, [`NOUVEAU : ${r.def.name}`, el('span', { class: `tag ${r.rarity}` }, tierInfo(r.rarity, isHero).name)]),
          el('div', { class: 'desc' }, r.def.desc),
        ]),
      ]));
    } else if (r.type === 'dupe') {
      body.appendChild(el('div', { class: 'row' }, [
        el('div', { class: 'grow' }, [
          el('div', { class: 'name' }, [
            r.def.name,
            el('span', { class: `tag ${r.rarity}` }, tierInfo(r.rarity, isHero).name),
            r.starred ? el('span', { class: 'tag legendary' }, isHero ? '🌟 CONSTELLATION +1' : '★ ÉTOILE !') : null,
          ]),
          el('div', { class: 'stats' }, `Fragments : ${r.shards} / ${r.need}`),
        ]),
      ]));
    } else if (r.type === 'currency') {
      // Filler "gems" de la bannière héros.
      body.appendChild(el('div', { class: 'row' }, [
        el('div', { class: 'grow' }, [
          el('div', { class: 'name' }, currencySpan(r.currencyId, r.amount)),
        ]),
      ]));
    } else if (r.type === 'xp') {
      body.appendChild(el('div', { class: 'row' }, [
        el('div', { class: 'grow' }, [
          el('div', { class: 'name' }, [`${r.tier.name}`, currencySpan('xp', r.amount)]),
          el('div', { class: 'desc' }, 'Dépensée automatiquement (avant l\'Or) pour améliorer troupes et héros.'),
        ]),
      ]));
    } else if (r.type === 'itemComponent') {
      body.appendChild(el('div', { class: 'row' }, [
        el('div', { class: 'grow' }, [
          el('div', { class: 'name' }, [`${r.item.icon} ${r.item.name}`, el('span', { class: 'tag' }, `T${r.item.tier}`)]),
          el('div', { class: 'desc' }, r.item.desc),
        ]),
      ]));
    }
  }
}

// ======================================================= PANNEAU AMELIORATIONS
function panelUpgrades (body) {
  body.appendChild(el('div', { class: 'hint' },
    'Bonus permanents payés en Or, appliqués à TOUTE l\'armée. ' +
    'Rappel : armure, RM et vitesse d\'attaque sont plafonnées (règle LoL), ' +
    'seuls les PV et les dégâts scalent à l\'infini.'));

  for (const u of GLOBAL_UPGRADES) {
    const rank = gameState.upgrades[u.id] ?? 0;
    const maxed = u.maxRank !== null && rank >= u.maxRank;
    const cost = gameState.globalUpgradeCost(u.id);
    const ok = !maxed && gameState.canAfford('gold', cost);

    body.appendChild(el('div', { class: 'row' }, [
      el('div', { class: 'grow' }, [
        el('div', { class: 'name' }, [
          `${u.icon} ${u.name}`,
          el('span', { class: 'tag' }, maxed ? 'MAX' : `Rang ${rank}${u.maxRank ? `/${u.maxRank}` : ''}`),
        ]),
        el('div', { class: 'desc' }, u.desc),
      ]),
      el('button', {
        class: ok ? 'btn primary small' : 'btn small',
        disabled: ok ? null : 'disabled',
        onclick: () => gameState.buyGlobalUpgrade(u.id),
      }, maxed ? '—' : `🪙 ${fmt(cost)}`),
    ]));
  }
}

// ========================================================== PANNEAU OPTIONS
function panelOptions (body) {
  const lt = gameState.lifetime;

  body.appendChild(el('div', { class: 'section-title' }, 'Statistiques'));
  body.appendChild(el('div', { class: 'row' }, [
    el('div', { class: 'grow' }, [
      el('div', { class: 'stats' }, `Batailles : ${lt.battles} · Victoires : ${lt.victories} · Défaites : ${lt.defeats}`),
      el('div', { class: 'stats' }, `Villageois éliminés : ${lt.villagersKilled}`),
      el('div', { class: 'stats' }, `NG+ : ${gameState.ngPlus} · Palier actuel : ${Balance.tierOf(gameState.level) + 1} / 20`),
      el('div', { class: 'stats' }, `Puissance de référence du niveau : ${gameState.refPower().toString()}`),
    ]),
  ]));

  body.appendChild(el('div', { class: 'section-title' }, 'Affichage'));
  body.appendChild(toggleRow('Barres de vie', GameConfig.renderer.showHealthBars,
    v => { GameConfig.renderer.showHealthBars = v; }));
  body.appendChild(toggleRow('Nombres de dégâts', GameConfig.renderer.showDamageNumbers,
    v => { GameConfig.renderer.showDamageNumbers = v; }));

  body.appendChild(el('div', { class: 'section-title' }, 'Sauvegarde'));
  body.appendChild(el('div', { class: 'row' }, [
    el('div', { class: 'grow' }, [
      el('div', { class: 'name' }, 'Sauvegarde locale'),
      el('div', { class: 'desc' }, 'Automatique toutes les 15 secondes et à chaque mise en arrière-plan.'),
    ]),
    el('button', { class: 'btn small', onclick: () => { saveGame(gameState); toast('Partie sauvegardée.'); } }, 'Sauver'),
  ]));

  body.appendChild(el('div', { class: 'row' }, [
    el('div', { class: 'grow' }, [
      el('div', { class: 'name' }, 'Exporter / Importer'),
      el('div', { class: 'desc' }, 'Copie le code pour transférer ta partie sur un autre appareil.'),
    ]),
    el('button', {
      class: 'btn small',
      onclick: async () => {
        const code = exportSave(gameState);
        try { await navigator.clipboard.writeText(code); toast('Code copié dans le presse-papier.'); }
        catch { window.prompt('Copie ce code :', code); }
      },
    }, 'Exporter'),
    el('button', {
      class: 'btn small',
      onclick: () => {
        const code = window.prompt('Colle ton code de sauvegarde :');
        if (!code) return;
        if (importSave(gameState, code)) { toast('Sauvegarde importée.'); battleControl.start(); }
        else toast('Code invalide.');
      },
    }, 'Importer'),
  ]));

  body.appendChild(el('div', { class: 'section-title' }, 'Compte cloud (facultatif)'));
  body.appendChild(el('div', { class: 'hint' },
    'Totalement optionnel : le jeu marche entièrement sans compte, en local. ' +
    'Un compte sert juste à retrouver ta partie sur un autre appareil.'));

  if (cloudSave.isLoggedIn) {
    body.appendChild(el('div', { class: 'row' }, [
      el('div', { class: 'grow' }, [
        el('div', { class: 'name' }, `👤 Connecté : ${cloudSave.username}`),
        el('div', { class: 'desc' }, cloudSave.revision
          ? `Dernier envoi : révision ${cloudSave.revision}.`
          : 'Aucune sauvegarde envoyée pour l\'instant sur ce compte.'),
      ]),
      el('button', {
        class: 'btn small',
        onclick: () => { cloudSave.logout(); toast('Déconnecté.'); renderPanel('options'); },
      }, 'Déconnexion'),
    ]));
    body.appendChild(el('div', { class: 'row' }, [
      el('div', { class: 'grow' }, [
        el('div', { class: 'name' }, 'Envoyer vers le cloud'),
        el('div', { class: 'desc' }, 'Sauvegarde ta partie actuelle sur le serveur.'),
      ]),
      el('button', { class: 'btn primary small', onclick: () => cloudPush(false) }, 'Envoyer'),
    ]));
    body.appendChild(el('div', { class: 'row' }, [
      el('div', { class: 'grow' }, [
        el('div', { class: 'name' }, 'Récupérer depuis le cloud'),
        el('div', { class: 'desc' }, 'Remplace la partie EN COURS par celle du serveur.'),
      ]),
      el('button', { class: 'btn small', onclick: () => cloudPull() }, 'Récupérer'),
    ]));
  } else {
    const userInput = el('input', { type: 'text', placeholder: 'Identifiant', class: 'text-input', autocomplete: 'username' });
    const passInput = el('input', { type: 'password', placeholder: 'Mot de passe', class: 'text-input', autocomplete: 'current-password' });
    body.appendChild(el('div', { class: 'row' }, [userInput, passInput]));
    body.appendChild(el('div', { class: 'row' }, [
      el('div', { class: 'grow' }, el('div', { class: 'hint' }, 'Nouveau ? "Créer un compte" avec un identifiant et mot de passe libres (8 caractères min).')),
      el('button', {
        class: 'btn small',
        onclick: async () => {
          const r = await cloudSave.login(userInput.value.trim(), passInput.value);
          if (r.ok) { toast(`Connecté (${cloudSave.username}).`); renderPanel('options'); }
          else toast(r.error ?? 'Connexion impossible.');
        },
      }, 'Se connecter'),
      el('button', {
        class: 'btn primary small',
        onclick: async () => {
          const r = await cloudSave.register(userInput.value.trim(), passInput.value);
          if (r.ok) { toast(`Compte créé (${cloudSave.username}).`); renderPanel('options'); }
          else toast(r.error ?? 'Inscription impossible.');
        },
      }, 'Créer un compte'),
    ]));
  }

  body.appendChild(el('div', { class: 'row' }, [
    el('div', { class: 'grow' }, [
      el('div', { class: 'name' }, 'Recommencer'),
      el('div', { class: 'desc' }, 'Efface définitivement la progression (héros, troupes, ressources).'),
    ]),
    el('button', {
      class: 'btn danger small',
      onclick: () => {
        if (!window.confirm('Effacer toute la progression ?')) return;
        clearSave(); gameState.reset(); closePanel(); battleControl.start();
        toast('Nouvelle partie.');
      },
    }, 'Effacer'),
  ]));

  body.appendChild(el('div', { class: 'hint' },
    `Idle Villages — prototype V1. Grille ${GameConfig.grid.width}x${GameConfig.grid.height}, ` +
    `${MAX_LEVEL} niveaux par route, palier tous les ${TIER_SIZE} niveaux.`));
}

/** Envoie la partie courante vers le cloud. En cas de conflit (une autre
 *  sauvegarde plus récente existe côté serveur — un autre appareil a
 *  synchronisé entre-temps), demande confirmation avant d'écraser. */
async function cloudPush (force) {
  const r = await cloudSave.push(gameState, { force });
  if (r.ok) { toast('Partie envoyée sur le cloud.'); renderPanel('options'); return; }
  if (r.conflict) {
    if (window.confirm(
      'Une sauvegarde plus récente existe sur le cloud (envoyée depuis un autre appareil). ' +
      'Écraser quand même avec la partie actuelle de CET appareil ?'
    )) await cloudPush(true);
    return;
  }
  toast(r.error ?? 'Échec de l\'envoi.');
}

/** Remplace la partie en cours par celle du cloud. Irréversible localement
 *  (la partie actuelle n'est PAS sauvegardée avant d'être écrasée), d'où la
 *  confirmation explicite. */
async function cloudPull () {
  if (!window.confirm('Remplacer la partie actuelle par celle du cloud ? Non réversible.')) return;
  const r = await cloudSave.pull(gameState);
  if (r.ok) { toast('Partie récupérée depuis le cloud.'); closePanel(); battleControl.start(); }
  else toast(r.error ?? 'Échec de la récupération.');
}

function toggleRow (label, value, onChange) {
  const btn = el('button', { class: value ? 'chip on' : 'chip' }, value ? 'ON' : 'OFF');
  btn.addEventListener('click', () => {
    const next = !btn.classList.contains('on');
    btn.classList.toggle('on', next);
    btn.textContent = next ? 'ON' : 'OFF';
    onChange(next);
  });
  return el('div', { class: 'row' }, [el('div', { class: 'grow' }, label), btn]);
}
