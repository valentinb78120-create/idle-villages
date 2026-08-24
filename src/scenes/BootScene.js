/* =============================================================================
 *  BootScene.js — Génération des textures au démarrage
 * =============================================================================
 *  Aucune image n'est chargée depuis le disque : tout est dessiné dans des
 *  canvas par src/art/PixelArt.js puis enregistré comme texture Phaser.
 *
 *  Les textures d'UNITES sont générées une fois pour toutes.
 *  Les textures de BATIMENTS dépendent du thème du palier (couleurs) : elles
 *  sont (re)générées à la demande par ensureThemeTextures(), avec un suffixe
 *  de palier dans la clé pour pouvoir en garder plusieurs en cache.
 * ========================================================================== */

import Phaser from 'phaser';
import { UNIT_RECIPES, drawUnit, drawBuilding, drawProp, hexToCss } from '../art/PixelArt.js';
import { BUILDINGS } from '../config/units.js';
import { GameConfig } from '../config/gameConfig.js';
import { ANIMATIONS_MANIFEST } from '../art/animations_manifest.js';

/** Taille en pixels du canvas d'un bâtiment selon son emprise au sol. */
function buildingCanvasSize (def) {
  return (def.footprint ?? 1) * GameConfig.renderer.unitSpriteSize;
}

export class BootScene extends Phaser.Scene {
  constructor () { super('Boot'); }

  preload () {
    // Chargement des spritesheets haute qualité générées pour les 12 troupes et 6 héros
    const allChars = { ...ANIMATIONS_MANIFEST.troops, ...ANIMATIONS_MANIFEST.heroes };
    for (const [key, def] of Object.entries(allChars)) {
      this.load.spritesheet(def.textureKey, def.textureUrl, {
        frameWidth: def.frameWidth,
        frameHeight: def.frameHeight,
      });
    }
  }

  create () {
    this.generateUnitTextures();
    this.generateEffectTextures();
    this.generatePixelLabAnimations();
    this.scene.start('Battle');
  }

  /** Enregistre toutes les animations 8-directions dans le gestionnaire Phaser. */
  generatePixelLabAnimations () {
    const allChars = { ...ANIMATIONS_MANIFEST.troops, ...ANIMATIONS_MANIFEST.heroes };
    for (const [charKey, charDef] of Object.entries(allChars)) {
      for (const [animKey, dirs] of Object.entries(charDef.anims)) {
        for (const [dirKey, info] of Object.entries(dirs)) {
          if (info.count <= 0) continue;
          const startFrame = info.row * charDef.cols;
          const endFrame = startFrame + info.count - 1;
          const animName = `anim_${charKey}_${animKey}_${dirKey}`;
          if (!this.anims.exists(animName)) {
            this.anims.create({
              key: animName,
              frames: this.anims.generateFrameNumbers(charDef.textureKey, { start: startFrame, end: endFrame }),
              frameRate: animKey === 'death' ? 10 : (animKey === 'attack' ? 10 : 8),
              repeat: animKey === 'death' ? 0 : -1,
            });
          }
        }
      }
    }
  }

  /** Une texture 16x16 par recette d'unité (troupes, héros, défenseurs, civils). */
  generateUnitTextures () {
    const size = GameConfig.renderer.unitSpriteSize;
    for (const [key, recipe] of Object.entries(UNIT_RECIPES)) {
      if (this.textures.exists(key)) continue;
      const canvas = this.textures.createCanvas(key, size, size);
      const ctx = canvas.getContext();
      ctx.clearRect(0, 0, size, size);
      drawUnit(ctx, recipe);
      canvas.refresh();
    }
  }

  /** Petites textures utilitaires : projectiles, particules, ombre au sol. */
  generateEffectTextures () {
    // Projectile physique (flèche/boulet) : 4x2 px.
    if (!this.textures.exists('fx_bolt')) {
      const c = this.textures.createCanvas('fx_bolt', 4, 2);
      const ctx = c.getContext();
      ctx.fillStyle = '#f0e0b0'; ctx.fillRect(0, 0, 4, 2);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(3, 0, 1, 1);
      c.refresh();
    }
    // Projectile magique : 4x4 px lumineux.
    if (!this.textures.exists('fx_orb')) {
      const c = this.textures.createCanvas('fx_orb', 4, 4);
      const ctx = c.getContext();
      ctx.fillStyle = '#a060ff'; ctx.fillRect(0, 0, 4, 4);
      ctx.fillStyle = '#e0c0ff'; ctx.fillRect(1, 1, 2, 2);
      c.refresh();
    }
    // Particule de sang/débris : 2x2 px blanc (teinté au moment de l'affichage).
    if (!this.textures.exists('fx_particle')) {
      const c = this.textures.createCanvas('fx_particle', 2, 2);
      const ctx = c.getContext();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 2, 2);
      c.refresh();
    }
    // Ombre portée sous les unités : ellipse sombre semi-transparente.
    if (!this.textures.exists('fx_shadow')) {
      const c = this.textures.createCanvas('fx_shadow', 12, 5);
      const ctx = c.getContext();
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(6, 2.5, 5.5, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      c.refresh();
    }
  }
}

/**
 *  Génère (si besoin) les textures dépendantes du thème : bâtiments, décors,
 *  et le grand fond de terrain. Appelée par BattleScene à chaque changement de
 *  palier. Les clés portent le suffixe du palier pour rester en cache.
 *  @returns {string} suffixe à utiliser pour les clés (ex: '_t3')
 */
export function ensureThemeTextures (scene, theme, tierIndex) {
  const suffix = `_t${tierIndex}`;

  // --- bâtiments -----------------------------------------------------------
  for (const def of Object.values(BUILDINGS)) {
    const key = `bld_${def.id}${suffix}`;
    if (scene.textures.exists(key)) continue;
    const size = buildingCanvasSize(def);
    const canvas = scene.textures.createCanvas(key, size, size);
    const ctx = canvas.getContext();
    ctx.clearRect(0, 0, size, size);
    drawBuilding(ctx, def.id, theme, size);
    canvas.refresh();
  }

  // --- décors --------------------------------------------------------------
  for (const prop of ['tree', 'rock', 'bush']) {
    const key = `prop_${prop}${suffix}`;
    if (scene.textures.exists(key)) continue;
    const canvas = scene.textures.createCanvas(key, 16, 16);
    const ctx = canvas.getContext();
    ctx.clearRect(0, 0, 16, 16);
    drawProp(ctx, prop, theme, 16);
    canvas.refresh();
  }

  // --- terrain complet -----------------------------------------------------
  //  Un seul grand canvas (44x44 cases = 704x704 px) : une seule texture à
  //  dessiner au lieu de 1936 tuiles => beaucoup plus rapide sur mobile.
  const groundKey = `ground${suffix}`;
  if (!scene.textures.exists(groundKey)) {
    const cs = GameConfig.grid.cellSize;
    const w = GameConfig.grid.width * cs;
    const h = GameConfig.grid.height * cs;
    const canvas = scene.textures.createCanvas(groundKey, w, h);
    const ctx = canvas.getContext();
    const a = hexToCss(theme.ground);
    const b = hexToCss(theme.ground2);
    for (let y = 0; y < GameConfig.grid.height; y++) {
      for (let x = 0; x < GameConfig.grid.width; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? a : b;
        ctx.fillRect(x * cs, y * cs, cs, cs);
      }
    }
    // Touffes d'herbe / cailloux aléatoires pour casser le damier.
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    for (let i = 0; i < 500; i++) {
      const x = Math.floor(Math.random() * w);
      const y = Math.floor(Math.random() * h);
      ctx.fillRect(x, y, 2, 1);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let i = 0; i < 300; i++) {
      const x = Math.floor(Math.random() * w);
      const y = Math.floor(Math.random() * h);
      ctx.fillRect(x, y, 1, 1);
    }
    canvas.refresh();
  }

  return suffix;
}

export default BootScene;
