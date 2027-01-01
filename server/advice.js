// Which bet is best? Every bet is a part of the player's studs. Bet a small part and the purse hardly grows; bet a big part and one bad streak
// eats it. This plays many whole expeditions with the real odds and cards, and works out how fast the purse grows for every size of bet
// (the average of the logarithm, known as the Kelly criterion). The best bet is the one with the fastest growth from here to the finale.
// "Too safe" and "too risky" are the bets below and above it that reach less than half of that growth.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { party, playRound, isWin, setRng, LINES, MULTS, DENOMS } from './math.js';
import { REGIONS, numbers } from '../public/js/regions.js';

const PARTS = Array.from({ length: 34 }, (_, i) => 0.0005 * Math.pow(0.98 / 0.0005, i / 33)),
  GAMES = 1500,
  HALF = 0.5;

// growth[lines][stop][part]: from this stop to the end of the trail
export function study({ odds, luckAfter, powerSpins }, games = GAMES) {
  const out = {};
  for (const lines of LINES) {
    const sum = REGIONS.map(() => PARTS.map(() => 0)),
      bet = { lines, mult: 1, denom: 10, total: lines * 10 };
    for (let g = 0; g < games; g++) {
      let dry = 0;
      for (let r = 0; r < REGIONS.length; r++) {
        let power = [powerSpins, powerSpins, powerSpins];
        const gear = (i) => REGIONS.slice(0, r).filter((R) => R.loot.adds === i).length,
          factor = (i) => (powerSpins ? (power[i] ? numbers(r)[i] : 0) + gear(i) : 0),
          inside =
            REGIONS[r].hero && powerSpins ? { speed: numbers(r, true)[1] + gear(1), strength: numbers(r, true)[2] + gear(2) } : undefined;
        for (let n = 0; n < 2000; n++) {
          const q = playRound(bet, {
              odds,
              major: 100 * bet.total,
              grandLeft: 0,
              luck: factor(0),
              speed: factor(1),
              strength: factor(2),
              inside,
              lucky: luckAfter > 0 && dry + 1 >= Math.max(3, luckAfter - factor(1)),
            }),
            bonus = q.base.hold || q.free,
            x = (q.total + (bonus && r === REGIONS.length - 1 ? party(bet).total : 0)) / bet.total;
          power = power.map((p) => Math.max(0, p - 1));
          if (powerSpins && !bonus && Math.random() < 0.1) power[power.indexOf(Math.min(...power))] = powerSpins;
          dry = isWin(q) ? 0 : dry + 1;
          PARTS.forEach((f, i) => {
            sum[r][i] += Math.log(1 - f + f * x);
          });
          if (bonus) break;
        }
      }
    }
    for (let r = REGIONS.length - 2; r >= 0; r--) sum[r] = sum[r].map((v, i) => v + sum[r + 1][i]);
    out[lines] = sum.map((a) => a.map((v) => v / games));
  }
  return out;
}

function judge(table, { credits, region, bet }) {
  const growth = (b) => {
    const f = (b.lines * b.mult * b.denom) / credits,
      g = table[b.lines][region];
    if (f > PARTS.at(-1)) return -1e9;
    if (f <= PARTS[0]) return (g[0] * f) / PARTS[0];
    const p = (33 * Math.log(f / PARTS[0])) / Math.log(PARTS.at(-1) / PARTS[0]),
      i = Math.min(32, Math.floor(p));
    return g[i] + (g[i + 1] - g[i]) * (p - i);
  };
  const all = LINES.flatMap((lines) => DENOMS.flatMap((denom) => MULTS.map((mult) => ({ lines, denom, mult })))).map((b) => ({
      b,
      g: growth(b),
    })),
    top = Math.max(...all.map((o) => o.g));
  if (!(top > 0)) return null;
  // Several bets are often equally good. Then take the one with the fewest buttons to press.
  const best = all
      .filter((o) => o.g >= top * 0.96)
      .map((o) => ({ ...o, n: (o.b.denom !== bet.denom) * 2 + (o.b.lines !== bet.lines) * 3 }))
      .sort((a, b) => a.n - b.n || b.g - a.g)[0].b,
    sizeOf = (b) => b.lines * b.mult * b.denom,
    ideal = PARTS[table[bet.lines][region].reduce((m, v, i, a) => (v > a[m] ? i : m), 0)] * credits;
  const tags = MULTS.map((mult) => {
    const b = { lines: bet.lines, denom: bet.denom, mult };
    if (best.lines === b.lines && best.denom === b.denom && best.mult === mult) return 'best';
    return growth(b) >= top * HALF ? 'good' : sizeOf(b) < ideal ? 'safe' : 'risky';
  });
  return { best: { ...best, total: sizeOf(best) }, tags };
}

// The advice for a game as it stands now.
export const advise = (table, s) =>
  table && s.spun && s.credits > 0 && !s.finished
    ? judge(table, { credits: s.credits, bet: s.bet, region: s.played || s.warped ? s.region : 0 })
    : null;

// Keeps the table up to date with the odds on the Attendant page. The sums take a few seconds, so they run beside the game.
export function makeAdvisor(config, ready) {
  let table = null,
    key = '';
  const me = {
    refresh() {
      const { odds, luckAfter, powerSpins } = config,
        k = JSON.stringify([odds, luckAfter, powerSpins]);
      if (k === key) return;
      key = k;
      table = null;
      try {
        const w = new Worker(new URL(import.meta.url), { workerData: { advice: { odds: { ...odds }, luckAfter, powerSpins } } });
        w.unref();
        w.on('message', (t) => {
          if (key === k) {
            table = t;
            ready();
          }
        });
        w.on('error', (e) => console.warn('No betting advice:', e.message));
      } catch (e) {
        console.warn('No betting advice:', e.message);
      }
    },
    get table() {
      return table;
    },
    of: (s) => advise(table, s),
  };
  me.refresh();
  return me;
}
if (!isMainThread && workerData?.advice) {
  setRng(Math.random);
  parentPort.postMessage(study(workerData.advice));
}
