/* =============================================================================
 *  tools/spritesheet.js — Exporte tous les sprites du jeu en PNG (sans navigateur)
 * =============================================================================
 *  A QUOI ÇA SERT
 *  src/art/PixelArt.js dessine les sprites dans un canvas HTML. Ce script
 *  fournit un mini-canvas "maison" (quelques dizaines de lignes) qui remplace
 *  le canvas du navigateur, ce qui permet de générer une planche PNG de tous
 *  les sprites en ligne de commande — pratique pour vérifier l'art sans lancer
 *  le jeu, et pour repérer d'un coup d'oeil un sprite raté.
 *
 *  USAGE
 *    node tools/spritesheet.js [sortie.png] [zoom]
 *    (par défaut : docs/spritesheet.png, zoom x4)
 *
 *  Aucune dépendance : l'encodeur PNG utilise seulement zlib de Node.
 * ========================================================================== */

import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { UNIT_RECIPES, drawUnit, drawBuilding, drawProp } from '../src/art/PixelArt.js';
import { BUILDINGS } from '../src/config/units.js';
import { TIERS } from '../src/config/routes.js';

// ---------------------------------------------------------------------------
//  MINI CANVAS 2D — implémente juste ce que PixelArt.js utilise
// ---------------------------------------------------------------------------
class MiniCanvas {
  constructor (w, h) {
    this.width = w; this.height = h;
    this.data = new Uint8Array(w * h * 4); // RGBA, transparent par défaut
    this.fillStyle = '#000000';
  }

  /** Convertit '#rrggbb' ou 'rgba(r,g,b,a)' en [r,g,b,a]. */
  _color () {
    const s = this.fillStyle;
    if (s.startsWith('#')) {
      const n = parseInt(s.slice(1), 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
    }
    const m = s.match(/rgba?\(([^)]+)\)/);
    if (m) {
      const p = m[1].split(',').map(v => parseFloat(v));
      return [p[0] | 0, p[1] | 0, p[2] | 0, Math.round((p[3] ?? 1) * 255)];
    }
    return [255, 0, 255, 255]; // magenta = couleur inconnue (visible tout de suite)
  }

  fillRect (x, y, w, h) {
    const [r, g, b, a] = this._color();
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    for (let yy = y; yy < y + h; yy++) {
      if (yy < 0 || yy >= this.height) continue;
      for (let xx = x; xx < x + w; xx++) {
        if (xx < 0 || xx >= this.width) continue;
        const i = (yy * this.width + xx) * 4;
        if (a === 255) {
          this.data[i] = r; this.data[i + 1] = g; this.data[i + 2] = b; this.data[i + 3] = 255;
        } else {
          // Mélange alpha simple (utilisé par l'ombre au sol).
          const k = a / 255, inv = 1 - k;
          this.data[i] = r * k + this.data[i] * inv;
          this.data[i + 1] = g * k + this.data[i + 1] * inv;
          this.data[i + 2] = b * k + this.data[i + 2] * inv;
          this.data[i + 3] = Math.max(this.data[i + 3], a);
        }
      }
    }
  }

  clearRect (x, y, w, h) {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) {
        const i = (yy * this.width + xx) * 4;
        this.data[i] = this.data[i + 1] = this.data[i + 2] = this.data[i + 3] = 0;
      }
    }
  }

  /** Copie un autre MiniCanvas, avec agrandissement entier (pixel art). */
  blit (src, dx, dy, scale) {
    for (let y = 0; y < src.height; y++) {
      for (let x = 0; x < src.width; x++) {
        const si = (y * src.width + x) * 4;
        if (src.data[si + 3] === 0) continue;
        for (let sy = 0; sy < scale; sy++) {
          for (let sx = 0; sx < scale; sx++) {
            const tx = dx + x * scale + sx, ty = dy + y * scale + sy;
            if (tx < 0 || ty < 0 || tx >= this.width || ty >= this.height) continue;
            const ti = (ty * this.width + tx) * 4;
            this.data[ti] = src.data[si];
            this.data[ti + 1] = src.data[si + 1];
            this.data[ti + 2] = src.data[si + 2];
            this.data[ti + 3] = src.data[si + 3];
          }
        }
      }
    }
  }

  /** Lecture des pixels — nécessaire pour applyOutline() de PixelArt.js. */
  getImageData (x, y, w, h) {
    const out = new Uint8Array(w * h * 4);
    for (let yy = 0; yy < h; yy++) {
      for (let xx = 0; xx < w; xx++) {
        const si = ((y + yy) * this.width + (x + xx)) * 4;
        const di = (yy * w + xx) * 4;
        out[di] = this.data[si]; out[di + 1] = this.data[si + 1];
        out[di + 2] = this.data[si + 2]; out[di + 3] = this.data[si + 3];
      }
    }
    return { data: out, width: w, height: h };
  }

  // --- API factice pour l'ombre (beginPath/ellipse/fill) --------------------
  beginPath () { this._ellipse = null; }
  ellipse (cx, cy, rx, ry) { this._ellipse = { cx, cy, rx, ry }; }
  fill () {
    if (!this._ellipse) return;
    const { cx, cy, rx, ry } = this._ellipse;
    const [r, g, b, a] = this._color();
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        if (dx * dx + dy * dy > 1) continue;
        if (x < 0 || y < 0 || x >= this.width || y >= this.height) continue;
        const i = (y * this.width + x) * 4;
        const k = a / 255, inv = 1 - k;
        this.data[i] = r * k + this.data[i] * inv;
        this.data[i + 1] = g * k + this.data[i + 1] * inv;
        this.data[i + 2] = b * k + this.data[i + 2] * inv;
        this.data[i + 3] = Math.max(this.data[i + 3], a);
      }
    }
  }
}

// ---------------------------------------------------------------------------
//  ENCODEUR PNG MINIMAL (RGBA, sans filtre)
// ---------------------------------------------------------------------------
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c;
  }
  return t;
})();

function crc32 (buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk (type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePNG (canvas) {
  const { width: w, height: h, data } = canvas;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0; // type de filtre : aucun
    Buffer.from(data.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;   // 8 bits par canal
  ihdr[9] = 6;   // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
//  GENERATION DE LA PLANCHE
// ---------------------------------------------------------------------------
const out = process.argv[2] ?? 'docs/spritesheet.png';
const zoom = Number(process.argv[3]) || 4;

/** Thème utilisé pour les bâtiments : on prend un thème "pierre" bien lisible. */
const theme = TIERS[8]; // Citadelle

const items = [];

// 1) toutes les unités (16x16)
for (const [key, recipe] of Object.entries(UNIT_RECIPES)) {
  const c = new MiniCanvas(16, 16);
  drawUnit(c, recipe);
  items.push({ key, canvas: c });
}
// 2) tous les bâtiments (16, 32 ou 48 px selon l'emprise)
for (const def of Object.values(BUILDINGS)) {
  const size = (def.footprint ?? 1) * 16;
  const c = new MiniCanvas(size, size);
  drawBuilding(c, def.id, theme, size);
  items.push({ key: `bld_${def.id}`, canvas: c });
}
// 3) les décors
for (const prop of ['tree', 'rock', 'bush']) {
  const c = new MiniCanvas(16, 16);
  drawProp(c, prop, theme, 16);
  items.push({ key: `prop_${prop}`, canvas: c });
}

const cols = 8;
/** Une case doit contenir le plus grand sprite (le donjon 48x48) : on adapte
 *  donc le zoom PAR SPRITE pour que chacun tienne dans sa case sans déborder. */
const cell = 16 * zoom + 10;
const rows = Math.ceil(items.length / cols);
const sheet = new MiniCanvas(cols * cell, rows * cell);

// Fond gris neutre pour juger les contrastes, avec un damier de cases.
sheet.fillStyle = '#2b2b33';
sheet.fillRect(0, 0, sheet.width, sheet.height);
for (let i = 0; i < items.length; i++) {
  if ((i + Math.floor(i / cols)) % 2 !== 0) continue;
  sheet.fillStyle = '#33333d';
  sheet.fillRect((i % cols) * cell, Math.floor(i / cols) * cell, cell, cell);
}

items.forEach((item, i) => {
  const cx = (i % cols) * cell;
  const cy = Math.floor(i / cols) * cell;
  const maxSide = Math.max(item.canvas.width, item.canvas.height);
  const fit = Math.max(1, Math.floor((cell - 6) / maxSide)); // zoom entier qui rentre
  const w = item.canvas.width * fit;
  const h = item.canvas.height * fit;
  sheet.blit(item.canvas, cx + Math.round((cell - w) / 2), cy + Math.round((cell - h) / 2), fit);
});

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, encodePNG(sheet));

console.log(`Planche écrite : ${out} (${sheet.width}x${sheet.height}, ${items.length} sprites, zoom x${zoom})`);
console.log('Ordre de lecture (gauche -> droite, haut -> bas) :');
items.forEach((it, i) => {
  process.stdout.write(it.key.padEnd(20) + ((i + 1) % cols === 0 ? '\n' : ''));
});
process.stdout.write('\n');
