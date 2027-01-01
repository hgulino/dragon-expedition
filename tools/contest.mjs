// Is the ticket contest fair? Plays many whole expeditions with different ways of betting and shows who wins the day.
//   runtime\node.exe tools\contest.mjs [expeditions per player type]
// Run it after changing the pays or the odds. Bets are not limited, so big bets early on win many days.
import { playRound, isWin, setRng, LINES, MULTS, DENOMS } from '../server/math.js';
import { REGIONS, numbers } from '../public/js/regions.js';
import { DEFAULTS as D } from '../server/defaults.js';
setRng(Math.random);
const N = Number(process.argv[2] || 1500),
  SPINS = 250,
  EACH = 5,
  DAYS = 3000,
  HUGE = 1e12;
const BETS = LINES.flatMap((lines) =>
  MULTS.flatMap((mult) => DENOMS.map((denom) => ({ lines, mult, denom, total: lines * mult * denom }))),
).sort((a, b) => a.total - b.total || a.lines - b.lines);
const PLAYERS = {
  'top bet from spin 1': () => HUGE,
  'top bet + Wager Saver': () => HUGE,
  'huge opening, then tiny': (s) => (s.n < 3 ? HUGE : 500),
  'big at stop 1 only': (s) => (s.stop ? 500 : HUGE),
  'tiny until the last stop': (s) => (s.stop === 5 ? HUGE : 500),
  'tiny until Luck is due': (s) => (s.dry >= 11 - s.speed ? HUGE : 500),
  'top bet with 10 lines': () => HUGE,
  '10% of the purse': (s) => s.studs * 0.1,
  '5% of the purse': (s) => s.studs * 0.05,
  '2% of the purse': (s) => s.studs * 0.02,
  'always 500': () => 500,
};
function expedition(who) {
  let studs = D.wheel[Math.floor(Math.random() * 12)],
    stop = 0,
    n = 0,
    dry = [],
    power = [0, 0, 0].map(() => D.powerSpins);
  const list = who === 'top bet with 10 lines' ? BETS.filter((b) => b.lines === 10) : BETS;
  for (;;) {
    const gear = (i) => REGIONS.slice(0, stop).filter((R) => R.loot.adds === i).length,
      f = (i) => (power[i] ? numbers(stop)[i] : 0) + gear(i),
      want = PLAYERS[who]({ studs, stop, n, dry: dry.length, speed: f(1) }),
      can = list;
    let bet = can.filter((b) => b.total <= Math.max(want, can[0].total)).at(-1);
    if (bet.total > studs) {
      if (who.includes('Saver')) {
        if (Math.random() >= studs / bet.total) return { n };
        studs = bet.total;
      } else {
        bet = can.filter((b) => b.total <= studs).at(-1);
        if (!bet) return { n };
      }
    }
    const r = playRound(bet, {
      odds: D.odds,
      major: (D.majorSeed * bet.total) / 50,
      grandLeft: 0,
      luck: f(0),
      strength: f(2),
      inside: REGIONS[stop].hero ? { speed: numbers(stop, true)[1] + gear(1), strength: numbers(stop, true)[2] + gear(2) } : undefined,
      lucky: D.luckAfter > 0 && dry.filter((b) => b >= bet.total).length + 1 >= Math.max(3, D.luckAfter - f(1)),
    });
    n++;
    studs += r.total - bet.total;
    dry = isWin(r) ? [] : [...dry, bet.total];
    power = power.map((x) => Math.max(0, x - 1));
    if (!r.base.hold && !r.free && Math.random() < 0.1) power[power.indexOf(Math.min(...power))] = D.powerSpins;
    if (r.base.hold || r.free) {
      stop++;
      power = power.map(() => D.powerSpins);
      if (stop === REGIONS.length) return { n, studs };
    }
  }
}
const names = Object.keys(PLAYERS),
  runs = Object.fromEntries(names.map((s) => [s, Array.from({ length: N }, () => expedition(s))])),
  wins = Object.fromEntries(names.map((s) => [s, 0])),
  M = (x) => (x / 1e6).toFixed(1) + 'M';
for (let d = 0; d < DAYS; d++) {
  let top = -1,
    who;
  for (const s of names)
    for (let p = 0; p < EACH; p++)
      for (let left = SPINS; ; ) {
        const a = runs[s][Math.floor(Math.random() * N)];
        if (a.n > left) break;
        left -= a.n;
        if (a.studs > top) {
          top = a.studs;
          who = s;
        }
      }
  wins[who]++;
}
console.log(`A day: ${EACH} players of each kind, ${SPINS} spins each, starting over for free when they are done or out of studs.\n`);
for (const s of names) {
  const ok = runs[s].filter((a) => a.studs !== undefined),
    v = ok.map((a) => a.studs).sort((a, b) => a - b);
  console.log(
    s.padEnd(26),
    `finishes ${((100 * ok.length) / N).toFixed(0).padStart(3)}%   half score over ${M(v[Math.floor(v.length / 2)] || 0).padStart(7)}   1 in 20 over ${M(v[Math.floor(v.length * 0.95)] || 0).padStart(7)}   ${(ok.reduce((a, x) => a + x.n, 0) / Math.max(1, ok.length)).toFixed(0).padStart(3)} spins   wins the day ${((100 * wins[s]) / DAYS).toFixed(1).padStart(5)}%`,
  );
}
