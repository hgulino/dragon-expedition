// Plays many rounds quickly to check payback and feature frequency:  npm run sim
import { party, playRound, isWin, setRng } from './math.js';
import { REGIONS, numbers } from '../public/js/regions.js';
import { DEFAULTS } from './defaults.js';
setRng(Math.random);
const N = Number(process.argv[2] || 400000);
const bet = { lines: 50, mult: 1, denom: 10, total: 500 };
let out = 0,
  base = 0,
  hold = 0,
  free = 0,
  nh = 0,
  nf = 0,
  ng = 0,
  hit = 0,
  big = 0,
  majors = 0,
  orbSum = 0,
  dry = 0,
  nl = 0,
  luck = 0,
  region = 0,
  power = [0, 0, 0],
  saves = 0;
const P = DEFAULTS.powerSpins,
  charge = () => {
    power = power.map(() => P);
  };
charge();
const gear = (i) => REGIONS.slice(0, region).filter((R) => R.loot.adds === i).length,
  factor = (i) => (P ? (power[i] ? numbers(region)[i] : 0) + gear(i) : 0);
for (let i = 0; i < N; i++) {
  const lucky = DEFAULTS.luckAfter > 0 && dry + 1 >= Math.max(3, DEFAULTS.luckAfter - factor(1));
  const r = playRound(bet, {
    odds: DEFAULTS.odds,
    major: 100000,
    grandLeft: 1,
    luck: factor(0),
    speed: factor(1),
    strength: factor(2),
    inside:
      P && REGIONS[region].hero ? { speed: numbers(region, true)[1] + gear(1), strength: numbers(region, true)[2] + gear(2) } : undefined,
    lucky,
  });
  if (r.saved) saves++;
  power = power.map((n) => Math.max(0, n - 1));
  if (!r.base.hold && !r.free && P && Math.random() < 0.1) power[power.indexOf(Math.min(...power))] = P;
  dry = isWin(r) ? 0 : dry + 1;
  if (r.luck) {
    nl++;
    luck += r.total;
    if (r.grand) throw Error('luck must never bring the Grand');
  }
  if (r.base.hold || r.free) {
    region = (region + 1) % 6;
    charge();
  }
  out += r.total;
  base += r.base.win;
  if (r.base.hold) {
    nh++;
    hold += r.base.hold.total;
    orbSum += r.base.hold.start.length + r.base.hold.steps.reduce((a, s) => a + s.land.length + (s.toss?.length || 0), 0);
  }
  if (r.free) {
    nf++;
    free += r.free.total;
  }
  if (r.grand) ng++;
  if (r.major) majors++;
  if (r.total > 0) hit++;
  if (r.total >= bet.total * 15) big++;
}
const pct = (x) => ((100 * x) / (N * bet.total)).toFixed(1) + '%';
console.log(
  `rounds ${N}\npayback ${pct(out)}  (lines ${pct(base)}, hold&spin ${pct(hold)}, free games ${pct(free)}); of that, spins where luck arrived ${pct(luck)}`,
);
console.log(`any win 1 in ${(N / hit).toFixed(2)}, 15x+ win 1 in ${(N / big).toFixed(0)}`);
console.log(`hold&spin 1 in ${(N / nh).toFixed(1)} (avg ${(orbSum / nh).toFixed(1)} chests), free games 1 in ${(N / nf).toFixed(1)}`);
console.log(`losing spins saved by Luck 1 in ${saves ? (N / saves).toFixed(0) : '-'}`);
console.log(`luck has arrived 1 in ${nl ? (N / nl).toFixed(0) : '-'}`);
console.log(`GRAND 1 in ${ng ? (N / ng).toFixed(0) : '-'}, MAJOR 1 in ${majors ? (N / majors).toFixed(0) : '-'}`);
let fun = 0;
for (let i = 0; i < 20000; i++) fun += party(bet).total;
console.log(`celebration after the finale: ${(fun / 20000 / bet.total).toFixed(1)} times the bet on average`);
