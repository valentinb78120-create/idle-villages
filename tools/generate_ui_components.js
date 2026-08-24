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

export async function generatePixen({ filename, description, width = 64, height = 64, no_background = true }) {
  const destPath = path.join(OUT_DIR, filename);
  console.log(`\n🎨 [PixelLab UI] Génération de "${filename}" (${width}x${height})...`);
  console.log(`   Prompt: "${description}"`);

  const createRes = await rpcCall('tools/call', {
    name: 'create_image_pixen',
    arguments: {
      description,
      width,
      height,
      no_background,
      outline: 'selective outline',
      detail: 'highly detailed',
    },
  });

  if (createRes.error) {
    throw new Error(`Erreur create_image_pixen: ${JSON.stringify(createRes.error)}`);
  }

  const text = createRes.result?.content?.[0]?.text || '';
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

  let attempts = 0;
  while (attempts < 35) {
    await sleep(4000);
    attempts++;
    process.stdout.write(`   Polling #${attempts}...\r`);

    const pollRes = await rpcCall('tools/call', {
      name: 'get_image',
      arguments: { job_id: jobId },
    });

    const pollText = pollRes.result?.content?.[0]?.text || '';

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
  const UI_COMPONENTS = [
    // Boutons RPG
    {
      filename: 'ui_btn_gold.png',
      description: 'embossed rectangular golden medieval rpg button with dark gold beveled border and glowing center, game UI asset',
      width: 64,
      height: 32,
      no_background: true
    },
    {
      filename: 'ui_btn_wood.png',
      description: 'dark carved wooden medieval rpg button with iron corner rivets and clean bevel, game UI asset',
      width: 64,
      height: 32,
      no_background: true
    },
    {
      filename: 'ui_btn_danger.png',
      description: 'crimson ruby red medieval rpg button with dark metal trim and beveled edges, game UI asset',
      width: 64,
      height: 32,
      no_background: true
    },
    {
      filename: 'ui_btn_close.png',
      description: 'circular red wax seal close button with ornate golden X mark, pixel art game UI icon',
      width: 24,
      height: 24,
      no_background: true
    },

    // Cadre de fenêtre / panneau
    {
      filename: 'ui_panel_frame.png',
      description: 'ornate medieval fantasy RPG window panel frame with carved dark stone slate, golden corner reinforcements and clean border',
      width: 64,
      height: 64,
      no_background: true
    },
    {
      filename: 'ui_card_bg.png',
      description: 'dark inset medieval slate leather card container frame with subtle beveled border and studded rivets, pixel art UI',
      width: 64,
      height: 64,
      no_background: true
    },

    // Slots d'inventaire & d'équipements
    {
      filename: 'ui_slot_frame.png',
      description: 'square dark iron inventory item slot frame with inset shadow and metallic border, pixel art RPG UI',
      width: 32,
      height: 32,
      no_background: true
    },
    {
      filename: 'ui_slot_gold.png',
      description: 'square glowing golden legendary equipment slot frame with ornate dragon corners, pixel art RPG UI',
      width: 32,
      height: 32,
      no_background: true
    },

    // Bannières de victoire / défaite
    {
      filename: 'ui_banner_win.png',
      description: 'glorious golden royal victory ribbon banner with laurel leaves and royal trim, fantasy RPG UI heading',
      width: 128,
      height: 32,
      no_background: true
    },
    {
      filename: 'ui_banner_lose.png',
      description: 'dark gothic defeat banner ribbon in tattered crimson and black with iron skull insignia, fantasy RPG UI heading',
      width: 128,
      height: 32,
      no_background: true
    },
  ];

  console.log(`🚀 Lancement de la génération des composants UI complets (${UI_COMPONENTS.length} assets)...`);

  for (const comp of UI_COMPONENTS) {
    try {
      await generatePixen(comp);
    } catch (err) {
      console.error(`❌ Erreur pour ${comp.filename}:`, err.message);
    }
  }

  console.log('\n🎉 Génération des composants UI terminée !');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch(console.error);
}
