import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PREVIEW_DIR = path.resolve(__dirname, '../public/assets/preview');
const OUT_SPRITESHEETS_DIR = path.resolve(__dirname, '../public/assets/spritesheets');
const MANIFEST_FILE = path.resolve(__dirname, '../src/art/animations_manifest.js');

const ALL_8_DIRS = ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west'];
const ALL_ANIMS = ['idle', 'move', 'attack', 'death'];

const CHARACTERS = [
  // 12 TROOPS (64x64)
  { type: 'troop', key: 'goblin', name: 'Gobelin', size: 64 },
  { type: 'troop', key: 'skeleton', name: 'Squelette', size: 64 },
  { type: 'troop', key: 'orc', name: 'Orc', size: 64 },
  { type: 'troop', key: 'goblin_archer', name: 'Sagittaire Gobelin', size: 64 },
  { type: 'troop', key: 'ghoul', name: 'Goule', size: 64 },
  { type: 'troop', key: 'troll', name: 'Troll', size: 64 },
  { type: 'troop', key: 'ogre', name: 'Ogre Briseur', size: 64 },
  { type: 'troop', key: 'necromancer', name: 'Nécromancien', size: 64 },
  { type: 'troop', key: 'harpy', name: 'Harpie', size: 64 },
  { type: 'troop', key: 'bone_golem', name: "Golem d'os", size: 64 },
  { type: 'troop', key: 'lich', name: 'Liche', size: 64 },
  { type: 'troop', key: 'demon', name: 'Démon', size: 64 },

  // 6 HEROES (96x96)
  { type: 'hero', key: 'gragnok', name: 'Gragnok le Brise-Crâne', size: 96 },
  { type: 'hero', key: 'skarn', name: 'Skarn le Boucher', size: 96 },
  { type: 'hero', key: 'urzog', name: "Ur'zog, Roi Gobelin", size: 96 },
  { type: 'hero', key: 'morgath', name: 'Morgath le Nécromant', size: 96 },
  { type: 'hero', key: 'vexira', name: "Vex'ira, Reine Liche", size: 96 },
  { type: 'hero', key: 'baalgor', name: 'Baalgor, Seigneur Démon', size: 96 },
];

async function pack() {
  console.log('📦 Assemblage des spritesheets haute qualité...');

  const manifest = {
    troops: {},
    heroes: {},
  };

  const troopsOutDir = path.join(OUT_SPRITESHEETS_DIR, 'troops');
  const heroesOutDir = path.join(OUT_SPRITESHEETS_DIR, 'heroes');
  if (!fs.existsSync(troopsOutDir)) fs.mkdirSync(troopsOutDir, { recursive: true });
  if (!fs.existsSync(heroesOutDir)) fs.mkdirSync(heroesOutDir, { recursive: true });

  for (const char of CHARACTERS) {
    const relPrefix = char.type === 'hero' ? 'heroes' : 'troops';
    const charPreviewDir = path.join(PREVIEW_DIR, relPrefix, char.key, 'animations');
    const size = char.size;

    let maxFramesInAnyAnim = 8;
    const charAnimMap = {};
    const compositeInputs = [];

    let currentRow = 0;

    for (const anim of ALL_ANIMS) {
      charAnimMap[anim] = {};

      for (const dir of ALL_8_DIRS) {
        const dirFolder = path.join(charPreviewDir, anim, dir);
        let frameFiles = [];
        if (fs.existsSync(dirFolder)) {
          frameFiles = fs.readdirSync(dirFolder)
            .filter(f => f.endsWith('.png'))
            .sort((a, b) => {
              const na = parseInt(a.replace(/\D/g, ''), 10) || 0;
              const nb = parseInt(b.replace(/\D/g, ''), 10) || 0;
              return na - nb;
            });
        }

        const count = frameFiles.length;
        if (count > maxFramesInAnyAnim) maxFramesInAnyAnim = count;

        charAnimMap[anim][dir] = {
          row: currentRow,
          count: count,
        };

        for (let f = 0; f < count; f++) {
          const framePath = path.join(dirFolder, frameFiles[f]);
          compositeInputs.push({
            input: framePath,
            left: f * size,
            top: currentRow * size,
          });
        }

        currentRow++;
      }
    }

    const totalRows = currentRow;
    const totalCols = Math.max(8, maxFramesInAnyAnim);
    const sheetWidth = totalCols * size;
    const sheetHeight = totalRows * size;

    const sheetPath = path.join(OUT_SPRITESHEETS_DIR, relPrefix, `${char.key}.png`);

    await sharp({
      create: {
        width: sheetWidth,
        height: sheetHeight,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      }
    })
      .composite(compositeInputs)
      .png({ compressionLevel: 9 })
      .toFile(sheetPath);

    const targetObj = char.type === 'hero' ? manifest.heroes : manifest.troops;
    targetObj[char.key] = {
      frameWidth: size,
      frameHeight: size,
      cols: totalCols,
      rows: totalRows,
      textureKey: `sheet_${char.key}`,
      textureUrl: `/assets/spritesheets/${relPrefix}/${char.key}.png`,
      anims: charAnimMap,
    };

    console.log(`✅ [${char.name}] (${size}x${size}) -> ${sheetWidth}x${sheetHeight}px (${compositeInputs.length} frames assemblées)`);
  }

  const manifestContent = `/* =============================================================================
 *  animations_manifest.js — Définition des spritesheets et animations PixelLab
 * =============================================================================
 *  Fichier généré automatiquement par tools/pack_spritesheets.js
 * ========================================================================== */

export const ANIMATIONS_MANIFEST = ${JSON.stringify(manifest, null, 2)};
`;

  fs.writeFileSync(MANIFEST_FILE, manifestContent, 'utf-8');
  console.log(`\n🎉 Manifest généré dans ${MANIFEST_FILE}`);
}

pack().catch(console.error);

