import https from 'https';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../public/assets/ui');

if (!fs.existsSync(OUT_DIR)) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
}

const AUTH_TOKEN = 'Bearer 2d96dce1-770a-4651-ae94-54d9124d50f8';

function rpcCall(method, params) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      jsonrpc: '2.0',
      id: Date.now() + Math.floor(Math.random() * 1000),
      method,
      params,
    });

    const req = https.request({
      hostname: 'api.pixellab.ai',
      path: '/mcp',
      method: 'POST',
      headers: {
        'Authorization': AUTH_TOKEN,
        'Content-Type': 'application/json',
        'Accept': 'application/json, text/event-stream',
      },
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        const lines = data.split('\n');
        for (const l of lines) {
          if (l.startsWith('data: ')) {
            try {
              const parsed = JSON.parse(l.slice(6));
              return resolve(parsed);
            } catch (err) {
              return reject(err);
            }
          }
        }
        resolve({ raw: data });
      });
    });

    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

function downloadUrl(url, destPath) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(destPath);
    https.get(url, (res) => {
      if (res.statusCode === 302 || res.statusCode === 301) {
        return downloadUrl(res.headers.location, destPath).then(resolve).catch(reject);
      }
      res.pipe(file);
      file.on('finish', () => {
        file.close(() => resolve(destPath));
      });
    }).on('error', (err) => {
      fs.unlink(destPath, () => reject(err));
    });
  });
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

export async function generatePixen({ filename, description, width = 24, height = 24 }) {
  const destPath = path.join(OUT_DIR, filename);
  console.log(`\n🎨 [PixelLab] Génération de "${filename}" (${width}x${height})...`);
  console.log(`   Prompt: "${description}"`);

  // 1. Appel create_image_pixen
  const createRes = await rpcCall('tools/call', {
    name: 'create_image_pixen',
    arguments: {
      description,
      width,
      height,
      no_background: true,
      outline: 'selective outline',
      detail: 'highly detailed',
    },
  });

  if (createRes.error) {
    throw new Error(`Erreur create_image_pixen: ${JSON.stringify(createRes.error)}`);
  }

  // Parser le job_id
  const text = createRes.result?.content?.[0]?.text || '';
  console.log(`   Réponse: ${text.slice(0, 120)}...`);

  // Chercher UUID dans le texte
  const match = text.match(/([a-f0-9-]{36})/i) || text.match(/job[_\s:id]+([a-z0-9-]+)/i);
  let jobId = match ? match[1] : null;

  if (!jobId) {
    try {
      const json = JSON.parse(text);
      jobId = json.job_id || json.id;
    } catch {}
  }

  if (!jobId) {
    throw new Error(`Impossible d'extraire le job_id: ${text}`);
  }

  console.log(`   Job ID: ${jobId}. En attente du rendu...`);

  // 2. Poll get_image
  let attempts = 0;
  while (attempts < 30) {
    await sleep(4000);
    attempts++;
    process.stdout.write(`   Polling #${attempts}...\r`);

    const pollRes = await rpcCall('tools/call', {
      name: 'get_image',
      arguments: { job_id: jobId },
    });

    const pollText = pollRes.result?.content?.[0]?.text || '';

    // Vérifier si l'image est prête (URL png ou data base64)
    const urlMatch = pollText.match(/https:\/\/[^\s"',]+\.png[^\s"',]*/i) || pollText.match(/https:\/\/[^\s"',]+/i);
    const base64Match = pollText.match(/data:image\/png;base64,([A-Za-z0-9+/=]+)/) || pollText.match(/"base64":\s*"([^"]+)"/);

    if (urlMatch) {
      const imgUrl = urlMatch[0];
      console.log(`\n   ✅ Image générée ! URL: ${imgUrl}`);
      await downloadUrl(imgUrl, destPath);
      console.log(`   💾 Fichier enregistré dans: ${destPath}`);
      return destPath;
    } else if (base64Match) {
      const b64Data = base64Match[1];
      console.log(`\n   ✅ Image générée en base64 !`);
      fs.writeFileSync(destPath, Buffer.from(b64Data, 'base64'));
      console.log(`   💾 Fichier enregistré dans: ${destPath}`);
      return destPath;
    }

    if (pollText.includes('failed') || pollText.includes('error')) {
      throw new Error(`Échec du rendu: ${pollText}`);
    }
  }

  throw new Error(`Timeout après ${attempts} tentatives`);
}

async function main() {
  const UI_ASSETS = [
    // 5 Monnaies (24x24)
    { filename: 'currency_gold.png', description: 'gleaming pure gold coin with pixel art shine and crisp edge, fantasy rpg currency icon', width: 24, height: 24 },
    { filename: 'currency_gear.png', description: 'steel blacksmith gear cog and iron bar, crafting materials, fantasy rpg icon', width: 24, height: 24 },
    { filename: 'currency_villagers.png', description: 'friendly medieval villager peasant face with green cowl hood, fantasy rpg icon', width: 24, height: 24 },
    { filename: 'currency_hero_souls.png', description: 'mystical glowing purple hero soul flame orb with spectral light, fantasy rpg icon', width: 24, height: 24 },
    { filename: 'currency_gems.png', description: 'sparkling faceted cyan diamond gem crystal, premium currency, fantasy rpg icon', width: 24, height: 24 },

    // 6 Onglets de navigation (24x24)
    { filename: 'nav_routes.png', description: 'unfurled antique parchment treasure map with compass rose, navigation icon', width: 24, height: 24 },
    { filename: 'nav_army.png', description: 'crossed iron broadswords in front of wooden shield, military army icon', width: 24, height: 24 },
    { filename: 'nav_hero.png', description: 'ornate golden royal crown with crimson rubies, king hero icon', width: 24, height: 24 },
    { filename: 'nav_gacha.png', description: 'glowing enchanted wooden summon treasure chest with gold hinges, gacha icon', width: 24, height: 24 },
    { filename: 'nav_upgrades.png', description: 'glowing green upwards upgrade progression arrow with sparkling star, stats icon', width: 24, height: 24 },
    { filename: 'nav_options.png', description: 'bronze mechanical cog gear and wrench, game settings options icon', width: 24, height: 24 },
  ];

  console.log(`🚀 Début de la génération de ${UI_ASSETS.length} assets UI avec PixelLab...`);

  for (const asset of UI_ASSETS) {
    try {
      await generatePixen(asset);
    } catch (err) {
      console.error(`❌ Erreur pour ${asset.filename}:`, err.message);
    }
  }

  console.log('\n🎉 Terminé !');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch(console.error);
}
