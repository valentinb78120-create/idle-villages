/* =============================================================================
 *  PixelArt.js — Génération procédurale de tous les sprites (aucun asset externe)
 * =============================================================================
 *  GUIDE
 *  Le jeu ne charge aucune image : tous les sprites sont DESSINES au démarrage
 *  dans des canvas, pixel par pixel, puis transformés en textures Phaser.
 *  Avantages : zéro téléchargement, taille de build minuscule, et les couleurs
 *  des bâtiments s'adaptent automatiquement au thème du palier (routes.js).
 *
 *  ECHELLE (spec : pixel art petit format très détaillé, référence Fort King God)
 *    - une troupe        : 16x16 px = 1 case
 *    - un héros          : même sprite dessiné plus riche, affiché x2.5
 *    - un mur            : 16x16
 *    - maison / tour     : 32x32 (2x2 cases)
 *    - donjon            : 48x48 (3x3 cases)
 *
 *  COMMENT AJOUTER UNE UNITE
 *    1. ajouter une entrée dans UNIT_RECIPES avec ses couleurs et ses options
 *    2. référencer la clé `sprite` correspondante dans units.js
 *  Les options disponibles sont documentées juste au-dessus de UNIT_RECIPES.
 * ========================================================================== */

// ---------------------------------------------------------------------------
//  OUTILS DE DESSIN
// ---------------------------------------------------------------------------

/** Dessine un rectangle de pixels. Toutes les coordonnées sont en pixels du
 *  sprite (repère haut-gauche), sans anti-aliasing : rendu pixel art net. */
function px (ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/** Assombrit ou éclaircit une couleur hex (#rrggbb). amount: -1..1 */
function shade (hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (c) => Math.max(0, Math.min(255, Math.round(amount < 0 ? c * (1 + amount) : c + (255 - c) * amount)));
  return `#${((f(r) << 16) | (f(g) << 8) | f(b)).toString(16).padStart(6, '0')}`;
}

/** Convertit une couleur Phaser numérique (0xrrggbb) en chaîne CSS. */
export function hexToCss (n) { return `#${n.toString(16).padStart(6, '0')}`; }

// ---------------------------------------------------------------------------
//  RECETTES D'UNITES
// ---------------------------------------------------------------------------
/** OPTIONS DISPONIBLES
 *    skin      couleur de peau / d'os
 *    cloth     couleur des vêtements / de l'armure de tissu
 *    metal     couleur du métal (armure, arme)
 *    accent    couleur secondaire (yeux, runes, capuche)
 *    weapon    'sword' | 'axe' | 'club' | 'bow' | 'staff' | 'claws' | 'none'
 *    build     'small' (gobelin) | 'normal' | 'big' (ogre, golem)
 *    ears      oreilles pointues (gobelins, elfes)
 *    horns     cornes (démons)
 *    wings     ailes (harpie, démon)
 *    hood      capuche (nécromancien, liche)
 *    helmet    casque fermé (chevalier, garde)
 *    skull     tête de mort (squelettes, liche, golem d'os)
 *    crown     couronne (rois, liche)
 *    shield    bouclier au bras gauche
 *    cape      cape derrière le personnage
 *    glow      halo magique autour de l'arme
 *    hair      couleur de cheveux (#rrggbb) — ignorée si casque/capuche/crâne */
export const UNIT_RECIPES = {
  // ---------------------------------------------------- troupes du joueur
  unit_goblin:        { skin: '#6ba03c', cloth: '#7a4a2a', metal: '#9aa0a6', weapon: 'sword', build: 'small', ears: true },
  unit_skeleton:      { skin: '#e8e4d8', cloth: '#4a4438', metal: '#8a8a90', weapon: 'sword', build: 'normal', skull: true },
  unit_orc:           { skin: '#4f7a3a', cloth: '#5a3a22', metal: '#8f9298', weapon: 'axe', build: 'normal', ears: true },
  unit_goblin_archer: { skin: '#6ba03c', cloth: '#3f5a30', metal: '#a08050', weapon: 'bow', build: 'small', ears: true },
  unit_ghoul:         { skin: '#a8b09a', cloth: '#3a3830', metal: '#c0c0c0', weapon: 'claws', build: 'normal' , hair: '#3a3a34' },
  unit_troll:         { skin: '#4a7a5a', cloth: '#4a3520', metal: '#8a7a5a', weapon: 'club', build: 'big', ears: true },
  unit_ogre:          { skin: '#8a7a4a', cloth: '#5a4020', metal: '#7a7a80', weapon: 'club', build: 'big' },
  unit_necromancer:   { skin: '#c8c0b0', cloth: '#2e2a3e', metal: '#6a5a8a', accent: '#8a5aff', weapon: 'staff', build: 'normal', hood: true, glow: true },
  unit_harpy:         { skin: '#b06a8a', cloth: '#6a3a5a', metal: '#d0a0b0', weapon: 'claws', build: 'small', wings: true },
  unit_bone_golem:    { skin: '#ded8c4', cloth: '#5a5040', metal: '#9a9080', weapon: 'club', build: 'big', skull: true },
  unit_lich:          { skin: '#d8e8e0', cloth: '#1e2a3a', metal: '#5a8aa0', accent: '#40e0d0', weapon: 'staff', build: 'normal', hood: true, skull: true, crown: true, glow: true },
  unit_demon:         { skin: '#a03030', cloth: '#301020', metal: '#e05020', accent: '#ff8020', weapon: 'sword', build: 'normal', horns: true, wings: true, glow: true },

  // ------------------------------------------------------------- héros
  hero_gragnok:       { skin: '#4f7a3a', cloth: '#6a2a1a', metal: '#c0c4cc', weapon: 'axe', build: 'big', ears: true, cape: true, helmet: true },
  hero_skarn:         { skin: '#98a08a', cloth: '#4a1a1a', metal: '#d04040', weapon: 'claws', build: 'big', cape: true },
  hero_urzog:         { skin: '#6ba03c', cloth: '#8a6a20', metal: '#ffd050', weapon: 'sword', build: 'normal', ears: true, crown: true, cape: true , hair: '#2a2a20' },
  hero_morgath:       { skin: '#c8c0b0', cloth: '#241f38', metal: '#7a5aaa', accent: '#a060ff', weapon: 'staff', build: 'normal', hood: true, cape: true, glow: true },
  hero_vexira:        { skin: '#d8e8e0', cloth: '#182838', metal: '#40a0c0', accent: '#40ffe0', weapon: 'staff', build: 'normal', hood: true, skull: true, crown: true, cape: true, glow: true },
  hero_baalgor:       { skin: '#8a1e1e', cloth: '#1a0a12', metal: '#ff6020', accent: '#ffb040', weapon: 'sword', build: 'big', horns: true, wings: true, cape: true, glow: true },

  // --------------------------------------------------------- défenseurs
  def_militia:        { skin: '#e0b088', cloth: '#8a7048', metal: '#a0a0a8', weapon: 'club', build: 'normal' , hair: '#6a4a2a' },
  def_guard:          { skin: '#e0b088', cloth: '#3a4a7a', metal: '#b8bcc4', weapon: 'sword', build: 'normal', helmet: true, shield: true , hair: '#4a3520' },
  def_elf_archer:     { skin: '#f0d8b8', cloth: '#2a6a4a', metal: '#c0a060', weapon: 'bow', build: 'normal', ears: true , hair: '#e8d8a0' },
  def_dwarf:          { skin: '#e8b890', cloth: '#7a3a2a', metal: '#c8ccd4', weapon: 'axe', build: 'small', helmet: true , hair: '#8a3a20' },
  def_knight:         { skin: '#e0b088', cloth: '#7a1a2a', metal: '#e0e4ec', weapon: 'sword', build: 'normal', helmet: true, shield: true, cape: true , hair: '#3a2a1a' },
  def_mage:           { skin: '#f0d8b8', cloth: '#3a3a8a', metal: '#8080d0', accent: '#60a0ff', weapon: 'staff', build: 'normal', hood: true, glow: true , hair: '#b0b0c0' },
  def_paladin:        { skin: '#e0b088', cloth: '#c8a030', metal: '#f0f0e0', accent: '#ffe080', weapon: 'sword', build: 'big', helmet: true, shield: true, cape: true, glow: true , hair: '#d8c070' },
  def_warden:         { skin: '#f0d8b8', cloth: '#1a5a3a', metal: '#a0d060', accent: '#80ffa0', weapon: 'bow', build: 'normal', ears: true, cape: true , hair: '#c8a860' },

  // ---------------------------------------------------------- villageois
  villager:           { skin: '#e8c098', cloth: '#a08a60', metal: '#8a7a5a', weapon: 'none', build: 'small' , hair: '#7a5a38' },
};

// ---------------------------------------------------------------------------
//  DESSIN D'UNE UNITE (16x16)
// ---------------------------------------------------------------------------
/**
 *  Dessine une unité complète dans un contexte 2D de 16x16.
 *  La silhouette est construite par couches : cape -> ailes -> jambes -> torse
 *  -> bras -> tête -> accessoires -> arme. L'ordre compte pour la lisibilité.
 */
export function drawUnit (ctx, recipe, size = 16) {
  const {
    skin = '#e0b088', cloth = '#7a5a3a', metal = '#b0b4bc', accent = '#ffd050',
    weapon = 'sword', build = 'normal', hair = null,
    ears, horns, wings, hood, helmet, skull, crown, shield, cape, glow,
  } = recipe;

  const wide = build === 'big';
  const small = build === 'small';

  /*  GEOMETRIE (repère : 16 px de haut)
   *    lignes 0-1   : réservées aux accessoires (casque, cornes, couronne)
   *    lignes 2-6   : tête
   *    ligne  7     : épaules / cou
   *    lignes 7-12  : torse
   *    lignes 13-15 : jambes et pieds
   *  Le corps est volontairement plus étroit que la tête + 1 px de chaque côté
   *  pour les bras : c'est ce qui donne une silhouette lisible à 16 px. */
  const headSize = wide ? 7 : small ? 5 : 6;
  const headX = Math.round((size - headSize) / 2);
  const headY = wide ? 1 : small ? 2 : 1;
  const bodyW = wide ? 7 : small ? 5 : 5;
  const bodyX = Math.round((size - bodyW) / 2);
  const bodyY = headY + headSize + 1;      // +1 = ligne de cou
  const legY = wide ? 13 : small ? 12 : 13;
  const bodyH = legY - bodyY;

  const clothDark = shade(cloth, -0.35);
  const clothLight = shade(cloth, 0.22);
  const skinDark = shade(skin, -0.32);
  const skinLight = shade(skin, 0.18);
  const metalLight = shade(metal, 0.3);
  const metalDark = shade(metal, -0.35);

  // --- cape (tout au fond) -------------------------------------------------
  if (cape) {
    px(ctx, bodyX - 2, bodyY, bodyW + 4, bodyH + 2, shade(cloth, -0.55));
    px(ctx, bodyX - 2, bodyY + bodyH + 1, 2, 1, shade(cloth, -0.7));
    px(ctx, bodyX + bodyW, bodyY + bodyH + 1, 2, 1, shade(cloth, -0.7));
  }

  // --- ailes ---------------------------------------------------------------
  if (wings) {
    const wcol = shade(cloth, 0.12);
    const wdark = shade(wcol, -0.35);
    px(ctx, bodyX - 4, bodyY - 1, 3, 4, wcol);
    px(ctx, bodyX + bodyW + 1, bodyY - 1, 3, 4, wcol);
    px(ctx, bodyX - 4, bodyY + 3, 2, 2, wdark);
    px(ctx, bodyX + bodyW + 2, bodyY + 3, 2, 2, wdark);
    px(ctx, bodyX - 4, bodyY - 2, 1, 2, wdark);          // pointes hautes
    px(ctx, bodyX + bodyW + 3, bodyY - 2, 1, 2, wdark);
  }

  // --- jambes (dessinées avant le torse pour que la tunique les recouvre) --
  const legH = size - legY;
  const pants = shade(cloth, -0.55);   // pantalon : nettement plus sombre que la tunique
  const boots = shade(cloth, -0.78);   // bottes : presque noires, elles ancrent la silhouette
  px(ctx, bodyX, legY, 2, legH, pants);
  px(ctx, bodyX + bodyW - 2, legY, 2, legH, pants);
  px(ctx, bodyX + 2, legY, bodyW - 4, legH, 'rgba(0,0,0,0.55)');  // entrejambe (séparation)
  px(ctx, bodyX, size - 1, 2, 1, boots);
  px(ctx, bodyX + bodyW - 2, size - 1, 2, 1, boots);

  // --- torse ---------------------------------------------------------------
  px(ctx, bodyX, bodyY, bodyW, bodyH, cloth);
  px(ctx, bodyX, bodyY, bodyW, 1, clothLight);                    // épaules éclairées
  px(ctx, bodyX + bodyW - 1, bodyY, 1, bodyH, clothDark);         // flanc à l'ombre
  px(ctx, bodyX, bodyY + bodyH - 1, bodyW, 1, clothDark);         // ceinture

  if (helmet || shield) {
    // Plastron métallique des unités en armure.
    px(ctx, bodyX + 1, bodyY + 1, bodyW - 2, bodyH - 2, metal);
    px(ctx, bodyX + 1, bodyY + 1, bodyW - 2, 1, metalLight);
    px(ctx, bodyX + 1, bodyY + bodyH - 2, bodyW - 2, 1, metalDark);
  }
  if (skull && !hood) {
    // Côtes apparentes des morts-vivants.
    px(ctx, bodyX + 1, bodyY + 1, bodyW - 2, 1, skinLight);
    px(ctx, bodyX + 1, bodyY + 3, bodyW - 2, 1, skinLight);
  }
  if (hood) {
    // La robe descend jusqu'en bas : pas de jambes visibles.
    px(ctx, bodyX - 1, bodyY, bodyW + 2, size - bodyY, cloth);
    px(ctx, bodyX - 1, bodyY, bodyW + 2, 1, clothLight);
    px(ctx, bodyX - 1, size - 1, bodyW + 2, 1, clothDark);
  }

  // --- bras ----------------------------------------------------------------
  px(ctx, bodyX - 1, bodyY + 1, 1, bodyH - 2, hood ? clothDark : skin);
  px(ctx, bodyX + bodyW, bodyY + 1, 1, bodyH - 2, hood ? clothDark : skin);
  px(ctx, bodyX - 1, bodyY + bodyH - 2, 1, 1, hood ? skin : skinDark);  // mains
  px(ctx, bodyX + bodyW, bodyY + bodyH - 2, 1, 1, hood ? skin : skinDark);

  // --- tête ----------------------------------------------------------------
  const headCol = skull ? shade(skin, 0.12) : skin;
  px(ctx, headX, headY, headSize, headSize, headCol);
  px(ctx, headX, headY, headSize, 1, skinLight);                  // front éclairé
  px(ctx, headX, headY + headSize - 1, headSize, 1, skinDark);    // menton
  // Cou : une ligne sombre qui détache la tête du torse (lisibilité).
  px(ctx, headX + 1, headY + headSize, headSize - 2, 1, skinDark);

  // Chevelure (uniquement si la tête est nue) : casse le "bloc" du crâne.
  if (hair && !helmet && !hood && !skull) {
    px(ctx, headX, headY, headSize, 2, hair);
    px(ctx, headX - 1, headY + 1, 1, 2, hair);
    px(ctx, headX + headSize, headY + 1, 1, 2, hair);
  }

  // Yeux : rouges pour les morts-vivants et les démons, sombres sinon.
  const eyeColor = (skull || horns) ? '#ff3020' : '#1a1418';
  const eyeY = headY + (small ? 1 : 2);
  px(ctx, headX + 1, eyeY, 1, 1, eyeColor);
  px(ctx, headX + headSize - 2, eyeY, 1, 1, eyeColor);
  if (skull) {
    px(ctx, headX + Math.floor(headSize / 2), eyeY + 1, 1, 1, skinDark);        // nez creux
    px(ctx, headX + 1, headY + headSize - 1, headSize - 2, 1, shade(skin, -0.5)); // dents
  } else {
    px(ctx, headX + 2, headY + headSize - 2, headSize - 4, 1, skinDark);        // bouche
  }

  // --- accessoires de tête -------------------------------------------------
  if (ears) {
    px(ctx, headX - 1, headY + 1, 1, 2, skin);
    px(ctx, headX + headSize, headY + 1, 1, 2, skin);
    px(ctx, headX - 1, headY, 1, 1, skinDark);   // pointe de l'oreille
    px(ctx, headX + headSize, headY, 1, 1, skinDark);
  }
  if (horns) {
    px(ctx, headX - 1, headY, 1, 2, '#e8d8c0');
    px(ctx, headX + headSize, headY, 1, 2, '#e8d8c0');
    px(ctx, headX - 2, headY - 2, 1, 2, '#f0e8d8');
    px(ctx, headX + headSize + 1, headY - 2, 1, 2, '#f0e8d8');
  }
  if (helmet) {
    px(ctx, headX - 1, headY - 1, headSize + 2, 3, metal);
    px(ctx, headX - 1, headY - 1, headSize + 2, 1, metalLight);
    px(ctx, headX, headY + 2, headSize, 1, '#101014');   // fente des yeux
    px(ctx, headX + Math.floor(headSize / 2), headY - 3, 1, 2, accent); // cimier
  }
  if (hood) {
    px(ctx, headX - 1, headY - 1, headSize + 2, headSize + 2, cloth);
    px(ctx, headX - 1, headY - 1, headSize + 2, 1, clothLight);
    px(ctx, headX, headY + 1, headSize, 3, '#08080e');   // visage dans l'ombre
    px(ctx, headX + 1, headY + 2, 1, 1, accent);         // regard luisant
    px(ctx, headX + headSize - 2, headY + 2, 1, 1, accent);
  }
  if (crown) {
    const cy = headY - (hood ? 2 : 1);
    px(ctx, headX - 1, cy, headSize + 2, 1, accent);
    px(ctx, headX - 1, cy - 1, 1, 1, accent);
    px(ctx, headX + Math.floor(headSize / 2), cy - 2, 1, 2, accent);
    px(ctx, headX + headSize, cy - 1, 1, 1, accent);
  }

  // --- bouclier (bras gauche) ---------------------------------------------
  if (shield) {
    px(ctx, bodyX - 3, bodyY + 1, 2, 5, metal);
    px(ctx, bodyX - 3, bodyY + 1, 2, 1, metalLight);
    px(ctx, bodyX - 3, bodyY + 3, 2, 1, accent);
    px(ctx, bodyX - 3, bodyY + 5, 2, 1, metalDark);
  }

  // --- arme (bras droit) ---------------------------------------------------
  const wx = Math.min(size - 2, bodyX + bodyW + 1);
  switch (weapon) {
    case 'sword':
      px(ctx, wx, bodyY - 3, 1, 7, metalLight);              // lame
      px(ctx, wx, bodyY - 4, 1, 1, '#ffffff');               // pointe
      px(ctx, wx - 1, bodyY + 3, 3, 1, metalDark);           // garde
      px(ctx, wx, bodyY + 4, 1, 2, '#4a3020');               // poignée
      if (glow) { px(ctx, wx + 1, bodyY - 3, 1, 5, accent); }
      break;
    case 'axe':
      px(ctx, wx, bodyY - 2, 1, 8, '#4a3020');               // manche
      px(ctx, wx - 1, bodyY - 4, 3, 2, metalLight);          // tranchant
      px(ctx, wx - 1, bodyY - 2, 3, 1, metal);
      px(ctx, wx + 1, bodyY - 4, 1, 3, metalDark);
      break;
    case 'club':
      px(ctx, wx, bodyY, 1, 6, '#4a3020');
      px(ctx, wx - 1, bodyY - 4, 3, 4, '#6a4a28');
      px(ctx, wx - 1, bodyY - 4, 1, 1, '#8a6a48');
      px(ctx, wx + 1, bodyY - 2, 1, 2, '#3f2a16');
      break;
    case 'bow':
      px(ctx, wx, bodyY - 4, 1, 10, '#6a4a28');              // corps de l'arc
      px(ctx, wx - 1, bodyY - 5, 1, 1, '#6a4a28');
      px(ctx, wx - 1, bodyY + 6, 1, 1, '#6a4a28');
      px(ctx, wx + 1, bodyY - 3, 1, 8, '#d8c8a8');           // corde
      break;
    case 'staff':
      px(ctx, wx, bodyY - 4, 1, 10, '#5a4030');              // bâton
      px(ctx, wx - 1, bodyY - 6, 3, 3, accent);              // gemme
      px(ctx, wx, bodyY - 6, 1, 1, '#ffffff');
      if (glow) {
        px(ctx, wx - 2, bodyY - 7, 1, 1, accent);
        px(ctx, wx + 2, bodyY - 5, 1, 1, accent);
      }
      break;
    case 'claws':
      px(ctx, bodyX - 2, bodyY + bodyH - 3, 1, 3, '#f0f0f0');
      px(ctx, bodyX + bodyW + 1, bodyY + bodyH - 3, 1, 3, '#f0f0f0');
      px(ctx, bodyX + bodyW + 2, bodyY + bodyH - 4, 1, 3, '#e0e0e8');
      break;
    case 'none':
    default:
      break;
  }

  // --- contour sombre ------------------------------------------------------
  // Le détourage 1 px est ce qui rend une unité de 16 px lisible sur un sol
  // texturé : sans lui, les troupes se fondent dans l'herbe.
  applyOutline(ctx, size, size, 'rgba(12,10,14,0.85)');
}

/**
 *  Ajoute un contour 1 px autour de tous les pixels opaques du sprite.
 *  Fonctionne avec un vrai canvas (getImageData/putImageData) et avec le
 *  mini-canvas de tools/spritesheet.js.
 */
export function applyOutline (ctx, w, h, color = 'rgba(0,0,0,0.85)') {
  if (typeof ctx.getImageData !== 'function') return; // contexte sans lecture : on saute
  const img = ctx.getImageData(0, 0, w, h);
  const src = img.data;
  const opaque = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return src[(y * w + x) * 4 + 3] > 32;
  };
  const targets = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (opaque(x, y)) continue;
      if (opaque(x - 1, y) || opaque(x + 1, y) || opaque(x, y - 1) || opaque(x, y + 1)) {
        targets.push([x, y]);
      }
    }
  }
  ctx.fillStyle = color;
  for (const [x, y] of targets) ctx.fillRect(x, y, 1, 1);
}

// ---------------------------------------------------------------------------
//  DESSIN DES BATIMENTS (couleurs pilotées par le thème du palier)
// ---------------------------------------------------------------------------
/**
 *  @param {CanvasRenderingContext2D} ctx
 *  @param {string} type   clé de BUILDINGS (wall, house, farm, arrow_tower...)
 *  @param {object} theme  thème du palier { wall, roof, ground } en 0xrrggbb
 *  @param {number} size   côté du canvas en pixels (16, 32 ou 48)
 */
export function drawBuilding (ctx, type, theme, size) {
  const stone = hexToCss(theme.wall);
  const roof = hexToCss(theme.roof);
  const stoneDark = shade(stone, -0.35);
  const stoneLight = shade(stone, 0.2);
  const roofDark = shade(roof, -0.3);
  const wood = '#6a4a2a';

  switch (type) {
    // ------------------------------------------------------------ mur (16)
    case 'wall': {
      px(ctx, 0, 3, size, size - 4, stone);
      px(ctx, 0, 3, size, 2, stoneLight);          // arête éclairée
      px(ctx, 0, size - 2, size, 2, stoneDark);    // base à l'ombre
      // Créneaux.
      px(ctx, 1, 0, 4, 4, stone);
      px(ctx, 7, 0, 4, 4, stone);
      px(ctx, 13, 0, 3, 4, stone);
      // Joints de pierre.
      px(ctx, 5, 6, 1, 4, stoneDark);
      px(ctx, 11, 6, 1, 4, stoneDark);
      px(ctx, 3, 11, 1, 4, stoneDark);
      px(ctx, 9, 11, 1, 4, stoneDark);
      break;
    }
    // ---------------------------------------------------- maison (32x32)
    case 'house': {
      const w = size, h = size;
      px(ctx, 3, h - 16, w - 6, 16, stone);                   // murs
      px(ctx, 3, h - 16, w - 6, 2, stoneLight);
      px(ctx, 3, h - 3, w - 6, 3, stoneDark);
      // Toit en pente (escalier de pixels).
      for (let i = 0; i < 10; i++) {
        px(ctx, 1 + i, h - 16 - 10 + i, w - 2 - i * 2, 2, i < 2 ? shade(roof, 0.15) : roof);
      }
      px(ctx, 1, h - 17, w - 2, 2, roofDark);                 // avant-toit
      px(ctx, w / 2 - 3, h - 10, 6, 10, wood);                // porte
      px(ctx, w / 2 + 1, h - 6, 1, 1, '#ffd050');             // poignée
      px(ctx, 6, h - 13, 4, 4, '#2a2a38');                    // fenêtres
      px(ctx, w - 10, h - 13, 4, 4, '#2a2a38');
      break;
    }
    // ------------------------------------------------------ ferme (32x32)
    case 'farm': {
      const h = size;
      px(ctx, 2, h - 13, size - 4, 13, wood);
      px(ctx, 2, h - 13, size - 4, 2, shade(wood, 0.2));
      for (let i = 0; i < 8; i++) {
        px(ctx, 3 + i, h - 13 - 8 + i, size - 6 - i * 2, 2, shade(roof, -0.1));
      }
      px(ctx, size / 2 - 4, h - 9, 8, 9, shade(wood, -0.35)); // grande porte
      px(ctx, size / 2, h - 9, 1, 9, shade(wood, -0.6));
      // Bottes de foin devant la grange.
      px(ctx, 2, h - 5, 5, 5, '#c8a850');
      px(ctx, 2, h - 5, 5, 1, '#e0c070');
      break;
    }
    // ------------------------------------------- tour d'archers (32x32)
    case 'arrow_tower': {
      px(ctx, 8, 8, 16, size - 8, stone);
      px(ctx, 8, 8, 16, 2, stoneLight);
      px(ctx, 8, size - 3, 16, 3, stoneDark);
      // Créneaux du sommet.
      px(ctx, 6, 4, 20, 5, stone);
      px(ctx, 7, 2, 3, 3, stone);
      px(ctx, 12, 2, 3, 3, stone);
      px(ctx, 17, 2, 3, 3, stone);
      px(ctx, 22, 2, 3, 3, stone);
      px(ctx, 13, 12, 6, 8, '#20202c');       // meurtrière
      px(ctx, 15, 14, 2, 4, '#4a4a5a');
      break;
    }
    // ------------------------------------------------------ canon (32x32)
    case 'cannon': {
      px(ctx, 4, size - 12, 24, 12, stoneDark);   // socle
      px(ctx, 4, size - 12, 24, 2, stone);
      px(ctx, 8, size - 20, 16, 9, '#3a3a44');    // affût
      px(ctx, 10, size - 24, 12, 6, '#5a5a66');   // tube
      px(ctx, 20, size - 24, 8, 5, '#2a2a34');    // bouche
      px(ctx, 26, size - 23, 3, 3, '#101018');
      px(ctx, 10, size - 24, 12, 1, '#7a7a88');
      break;
    }
    // ------------------------------------------- tour de mage (32x32)
    case 'mage_tower': {
      px(ctx, 9, 10, 14, size - 10, stone);
      px(ctx, 9, 10, 14, 2, stoneLight);
      // Toit conique.
      for (let i = 0; i < 8; i++) px(ctx, 8 + i, 10 - i, 16 - i * 2, 1, shade('#4a3a8a', i / 16));
      px(ctx, 15, 0, 2, 3, '#a060ff');            // cristal au sommet
      px(ctx, 13, 16, 6, 6, '#6a40c0');           // vitrail
      px(ctx, 15, 18, 2, 2, '#d0a0ff');
      break;
    }
    // -------------------------------------------------- baliste (32x32)
    case 'ballista': {
      px(ctx, 3, size - 10, 26, 10, wood);
      px(ctx, 3, size - 10, 26, 2, shade(wood, 0.2));
      px(ctx, 6, size - 20, 20, 4, shade(wood, -0.2));   // rail
      px(ctx, 4, size - 26, 3, 12, shade(wood, -0.1));   // bras
      px(ctx, 25, size - 26, 3, 12, shade(wood, -0.1));
      px(ctx, 7, size - 24, 18, 1, '#c8b090');           // corde
      px(ctx, 14, size - 24, 4, 10, '#8a8a96');          // trait
      break;
    }
    // -------------------------------------------------- donjon (48x48)
    case 'keep': {
      const s = size;
      px(ctx, 6, 12, s - 12, s - 12, stone);             // corps principal
      px(ctx, 6, 12, s - 12, 2, stoneLight);
      px(ctx, 6, s - 4, s - 12, 4, stoneDark);
      // Deux tours latérales.
      px(ctx, 1, 6, 9, s - 6, shade(stone, -0.08));
      px(ctx, s - 10, 6, 9, s - 6, shade(stone, -0.08));
      // Créneaux.
      for (let x = 1; x < s - 1; x += 6) px(ctx, x, 2, 4, 5, stone);
      px(ctx, 6, 8, s - 12, 5, stone);
      // Bannière et porte.
      px(ctx, s / 2 - 1, 0, 2, 8, '#8a2a2a');
      px(ctx, s / 2 - 5, 1, 5, 4, '#c83030');
      px(ctx, s / 2 - 6, s - 16, 12, 16, '#3a2a1a');
      px(ctx, s / 2 - 6, s - 16, 12, 2, shade(roof, -0.2));
      px(ctx, s / 2 - 1, s - 9, 2, 2, '#ffd050');
      // Fenêtres.
      px(ctx, 12, s - 26, 4, 6, '#20202c');
      px(ctx, s - 16, s - 26, 4, 6, '#20202c');
      break;
    }
    default:
      px(ctx, 2, 2, size - 4, size - 4, stone);
  }

  // Même détourage que les unités : les bâtiments se détachent du sol.
  applyOutline(ctx, size, size, 'rgba(10,8,12,0.8)');
}

/** Petits décors posés au sol pour casser la monotonie du terrain. */
export function drawProp (ctx, type, theme, size) {
  switch (type) {
    case 'tree':
      px(ctx, 7, 10, 2, 6, '#5a3a1a');
      px(ctx, 3, 2, 10, 9, shade(hexToCss(theme.ground), -0.25));
      px(ctx, 4, 1, 8, 3, shade(hexToCss(theme.ground), -0.1));
      px(ctx, 5, 3, 3, 2, shade(hexToCss(theme.ground), 0.15));
      break;
    case 'rock':
      px(ctx, 4, 8, 8, 6, '#7a7a82');
      px(ctx, 4, 8, 8, 2, '#9a9aa2');
      px(ctx, 6, 12, 5, 2, '#5a5a62');
      break;
    case 'bush':
      px(ctx, 4, 9, 8, 5, shade(hexToCss(theme.ground), -0.3));
      px(ctx, 5, 8, 6, 2, shade(hexToCss(theme.ground), -0.15));
      break;
  }
}
