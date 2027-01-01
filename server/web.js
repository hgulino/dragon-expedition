// The game on GitHub Pages (index.html and web/host.js) has no server to ask. What it has to know stands in web/settings.json, and this keeps that
// file up to date: the odds, the prize and the tuning. It never gets the PIN, the alert topic or the Wi-Fi password.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, file } from './settings.js';

const WEB = process.env.DRAGON_DATA ? file('web') : path.join(ROOT, 'web'), // tests have a folder of their own
  OUT = path.join(WEB, 'settings.json'),
  PUBLIC_KEYS = ['machineName', 'odds', 'wheel', 'startingCredits', 'luckAfter', 'powerSpins', 'grandPrizeName', 'majorSeed'];

// table: the betting advice for these odds, from advice.js. It takes a few seconds to work out; until then there is nothing to write.
export function shareWithWeb(config, tuning, table) {
  if (!table) return;
  const own = config.prizeImage?.at && fs.existsSync(file('prize-image.bin')),
    sounds = (dir) => fs.readdirSync(path.join(ROOT, 'public', dir)).filter((f) => /\.(mp3|ogg|wav|m4a)$/i.test(f)),
    facts = {
      config: Object.fromEntries(PUBLIC_KEYS.map((k) => [k, config[k]])),
      tuning,
      prizeImage: own ? '/../web/prize-image?v=' + config.prizeImage.at : config.prizeImage === null ? null : '/art/prize.webp',
      audio: sounds('audio'),
      fx: sounds('audio/fx'),
    };
  try {
    const { table: _, ...now } = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
    if (JSON.stringify(now) === JSON.stringify(facts)) return; // the same settings: the file stays as it is, so there is nothing new to upload
    fs.mkdirSync(WEB, { recursive: true });
    if (own) fs.copyFileSync(file('prize-image.bin'), path.join(WEB, 'prize-image'));
    fs.writeFileSync(OUT, JSON.stringify({ ...facts, table }));
  } catch (e) {
    console.warn('Could not write web/settings.json:', e.message);
  }
}
