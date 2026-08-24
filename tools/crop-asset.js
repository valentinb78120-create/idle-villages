/* =============================================================================
 *  crop-asset.js — Recadre un PNG sur son contenu visible (marge transparente)
 * =============================================================================
 *  POURQUOI CET OUTIL
 *  Les assets générés par PixelLab arrivent centrés dans un canevas carré, avec
 *  une marge transparente tout autour (mesuré : ~54px sur un 512x512). Cette
 *  marge casse `border-image` en CSS : la découpe 9-slice se mesure depuis le
 *  BORD DE L'IMAGE, donc elle tombe dans le vide au lieu de tomber sur le
 *  décor, et le cadre s'affiche comme une bande sombre sans motif. Recadrer
 *  sur le contenu réel fait coïncider bord d'image et bord du décor.
 *
 *  USAGE
 *    node tools/crop-asset.js <entree.png> [sortie.png] [--region x,y,w,h]
 *  Sans sortie, écrase l'entrée. Affiche les dimensions avant/après et
 *  l'épaisseur de bande décorative détectée (utile pour choisir le
 *  `border-image-slice`).
 *
 *  `--region` découpe D'ABORD la zone demandée, puis recadre sur son contenu
 *  opaque. Nécessaire parce que PixelLab renvoie parfois une PLANCHE de
 *  plusieurs éléments (une bannière + une série de boutons) au lieu de
 *  l'élément unique demandé : sans région, le recadrage automatique garderait
 *  toute la planche.
 *
 *  LIMITE ASSUMÉE : ne gère que le PNG 8 bits RGBA non entrelacé (type 6),
 *  c'est-à-dire exactement ce que produit PixelLab. Tout autre format est
 *  rejeté avec un message explicite plutôt que de produire une image corrompue
 *  en silence.
 * ========================================================================== */

// Le projet est en modules ES ("type": "module" dans package.json) : import,
// pas require — comme le reste de tools/.
import fs from 'node:fs';
import zlib from 'node:zlib';

/** Seuil d'opacité au-delà duquel un pixel compte comme "du contenu".
 *  40/255 et pas 0 : les bords de pixel art ont souvent quelques pixels
 *  quasi transparents d'anticrénelage qui gonfleraient la zone détectée. */
const ALPHA_MIN = 40;

// --------------------------------------------------------------- LECTURE PNG

/** Découpe un PNG en ses chunks (longueur, type, données). */
function readChunks (buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('Pas un fichier PNG.');
  const chunks = [];
  let p = 8; // saute la signature 8 octets
  while (p < buf.length) {
    const len = buf.readUInt32BE(p);
    const type = buf.toString('ascii', p + 4, p + 8);
    chunks.push({ type, data: buf.subarray(p + 8, p + 8 + len) });
    p += 12 + len; // 4 longueur + 4 type + données + 4 CRC
  }
  return chunks;
}

/** Annule le filtrage par ligne du PNG et renvoie les pixels RGBA bruts.
 *  Chaque ligne est préfixée d'un octet de filtre (0-4) : le format autorise
 *  un filtre DIFFÉRENT par ligne, d'où le switch dans la boucle. */
function unfilter (raw, width, height) {
  const bpp = 4;                       // RGBA 8 bits = 4 octets par pixel
  const stride = width * bpp;
  const out = Buffer.alloc(height * stride);
  let pos = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[pos++];
    const line = raw.subarray(pos, pos + stride);
    pos += stride;
    const cur = out.subarray(y * stride, (y + 1) * stride);
    const prev = y > 0 ? out.subarray((y - 1) * stride, y * stride) : null;
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0;   // pixel de gauche
      const b = prev ? prev[i] : 0;            // pixel du dessus
      const c = (prev && i >= bpp) ? prev[i - bpp] : 0; // diagonale haut-gauche
      let v = line[i];
      switch (filter) {
        case 0: break;                       // aucun
        case 1: v += a; break;               // Sub
        case 2: v += b; break;               // Up
        case 3: v += (a + b) >> 1; break;    // Average
        case 4: {                            // Paeth
          const p = a + b - c;
          const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
          v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
          break;
        }
        default: throw new Error(`Filtre PNG inconnu : ${filter}`);
      }
      cur[i] = v & 0xff;
    }
  }
  return out;
}

// --------------------------------------------------------------- ECRITURE PNG

function chunk (type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body) >>> 0);
  return Buffer.concat([len, body, crc]);
}

/** CRC-32, exigé par le format sur chaque chunk. Table calculée une fois. */
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c;
  }
  return t;
})();
function crc32 (buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return c ^ 0xffffffff;
}

function writePNG (pixels, width, height) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;   // 8 bits par canal
  ihdr[9] = 6;   // type couleur 6 = RGBA
  // 10,11,12 = compression/filtre/entrelacement, tous à 0 (valeurs standard)

  // On réécrit tout avec le filtre 0 (aucun) : la compression est un peu moins
  // bonne qu'avec un filtre adaptatif, mais le code reste simple et le gain
  // serait négligeable sur des images de cette taille.
  const stride = width * 4;
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------------- PROGRAMME

const args = process.argv.slice(2);
const regionFlag = args.indexOf('--region');
/** Région optionnelle [x, y, w, h] à isoler avant le recadrage automatique. */
const region = regionFlag >= 0 ? args[regionFlag + 1].split(',').map(Number) : null;
const positional = args.filter((a, i) => i !== regionFlag && i !== regionFlag + 1);
const [input, output] = positional;
if (!input) {
  console.error('Usage : node tools/crop-asset.js <entree.png> [sortie.png] [--region x,y,w,h]');
  process.exit(1);
}

const chunks = readChunks(fs.readFileSync(input));
const ihdr = chunks.find(c => c.type === 'IHDR').data;
const width = ihdr.readUInt32BE(0);
const height = ihdr.readUInt32BE(4);
const depth = ihdr[8], colorType = ihdr[9], interlace = ihdr[12];

if (depth !== 8 || colorType !== 6 || interlace !== 0) {
  console.error(`Format non géré (profondeur ${depth}, type ${colorType}, entrelacement ${interlace}). ` +
    'Cet outil ne gère que le PNG 8 bits RGBA non entrelacé.');
  process.exit(1);
}

const idat = Buffer.concat(chunks.filter(c => c.type === 'IDAT').map(c => c.data));
const px = unfilter(zlib.inflateSync(idat), width, height);
const alphaAt = (x, y) => px[(y * width + x) * 4 + 3];

// --- zone opaque ------------------------------------------------------------
// Bornes de recherche : toute l'image, ou seulement la région demandée.
const [rx, ry, rw, rh] = region ?? [0, 0, width, height];
const xMin = Math.max(0, rx), yMin = Math.max(0, ry);
const xMax = Math.min(width, rx + rw), yMax = Math.min(height, ry + rh);

let x0 = width, y0 = height, x1 = -1, y1 = -1;
for (let y = yMin; y < yMax; y++) {
  for (let x = xMin; x < xMax; x++) {
    if (alphaAt(x, y) > ALPHA_MIN) {
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
}
if (x1 < 0) { console.error('Image entièrement transparente, rien à recadrer.'); process.exit(1); }

const w = x1 - x0 + 1, h = y1 - y0 + 1;
const out = Buffer.alloc(w * h * 4);
for (let y = 0; y < h; y++) {
  px.copy(out, y * w * 4, ((y + y0) * width + x0) * 4, ((y + y0) * width + x0 + w) * 4);
}

fs.writeFileSync(output || input, writePNG(out, w, h));

// --- épaisseur de la bande décorative ---------------------------------------
// Mesurée sur la ligne médiane : on avance depuis le bord gauche jusqu'à ce que
// la couleur se stabilise (= on est entré dans l'aplat intérieur du panneau).
// C'est la valeur à donner à `border-image-slice` en CSS.
const my = Math.floor(h / 2);
const lumAt = (x) => { const i = (my * w + x) * 4; return (out[i] + out[i + 1] + out[i + 2]) / 3; };
let flat = 0, slice = 0;
for (let x = 1; x < Math.floor(w / 2); x++) {
  if (Math.abs(lumAt(x) - lumAt(x - 1)) < 2) { flat++; if (flat >= 12) { slice = x - 12; break; } }
  else flat = 0;
}

console.log(`${input} : ${width}x${height} -> ${w}x${h} (marge retirée : ` +
  `${x0} gauche, ${y0} haut, ${width - 1 - x1} droite, ${height - 1 - y1} bas)`);
console.log(`Bande décorative détectée : ~${slice}px -> essayer border-image-slice: ${slice}`);
