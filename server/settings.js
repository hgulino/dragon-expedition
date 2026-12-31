// The settings and everything else that is kept in files between visits.
import fs from 'node:fs';
import path from 'node:path';
import { randomInt, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DEFAULTS } from './defaults.js';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = process.env.DRAGON_DATA || ROOT; // tests point this at a temp folder
export const file = (n) => path.join(DATA, n);
export const load = (n) => {
  if (!fs.existsSync(file(n))) return null;
  try {
    return JSON.parse(fs.readFileSync(file(n), 'utf8').replace(/^\uFEFF/, ''));
  } catch (e) {
    console.error(`\n${n} is not valid JSON (${e.message}). Fix it or delete it, then start again.\n`);
    process.exit(1);
  }
};
export const save = (n, o) => {
  fs.writeFileSync(file(n + '.tmp'), JSON.stringify(o, null, 2));
  fs.renameSync(file(n + '.tmp'), file(n));
};

export const validWheel = (w) =>
  Array.isArray(w) && (w.length === 0 || w.length === 12) && w.every((v) => Number.isInteger(v) && v >= 1000 && v <= 1e9);
const saved = load('config.json') || {};
export const config = { ...DEFAULTS, ...saved, odds: { ...DEFAULTS.odds, ...saved.odds }, ntfy: { ...DEFAULTS.ntfy, ...saved.ntfy } };
// Settings saved by the first version, before studs had their TT Games values
if (saved.startingCredits === 10000 || (!saved.wheel && saved.startingCredits === 5000000))
  config.startingCredits = DEFAULTS.startingCredits;
if (!validWheel(config.wheel)) config.wheel = DEFAULTS.wheel;
if (saved.machineName === 'Dragon Expedition') config.machineName = DEFAULTS.machineName;
config.attendantPin = String(config.attendantPin || randomInt(1000, 10000));
config.ntfy.topic ||= 'dragon-' + randomBytes(9).toString('hex');
if (process.env.PORT) config.port = Number(process.env.PORT);
if (process.env.NTFY_SERVER) config.ntfy.server = process.env.NTFY_SERVER;
if (!process.env.DRAGON_DATA || !fs.existsSync(file('config.json'))) save('config.json', config);
