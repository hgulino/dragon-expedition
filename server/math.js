// Game rules and outcome generation. Every result is decided here, on the server,
// before the reels move. The screens only animate it.
import { randomInt } from 'node:crypto';
import { STUDS } from '../public/js/regions.js';

let rng = () => randomInt(2 ** 32) / 2 ** 32;
export const setRng = (f) => {
  rng = f;
};

export const COLS = 5,
  ROWS = 3;
export const LINES = [10, 25, 50];
export const MULTS = [1, 2, 3, 5, 10];
export const DENOMS = STUDS.map((s) => s.v); // silver, gold, blue, purple
export const FREE_GAMES = 6;

// Pays for 3 / 4 / 5 in a row, multiplied by the bet per line.
export const PAYS = {
  dragon: [0, 0, 0], // wild; reels 2-5 only, so it never pays by itself
  emperor: [25, 100, 400],
  explorer: [15, 60, 200],
  sword: [12, 40, 150],
  shield: [10, 35, 125],
  helmet: [10, 30, 100],
  A: [8, 22, 80],
  K: [8, 22, 80],
  Q: [6, 18, 65],
  J: [6, 18, 65],
};
const WEIGHTS = { dragon: 14, emperor: 5, explorer: 6, sword: 8, shield: 9, helmet: 10, A: 18, K: 19, Q: 21, J: 22 };
const GIANT_WEIGHTS = { dragon: 1, emperor: 3, explorer: 5, sword: 7, shield: 8, helmet: 10, A: 18, K: 18, Q: 19, J: 19 };
// The three factors on the board game's cards, per point: Luck rescues losing spins, Strength adds to line wins,
// Speed brings the villain running that many spins sooner (server.js).
export const LUCK_EACH = 0.04,
  STRENGTH_EACH = 0.1;
// What they do in the big moments. Luck: each point makes the Wager Saver's chance this much better (60% becomes 60 x 1.18 with Luck 3; game.js).
// Speed: one more free game for every so many points. Strength: one chest doubled before the first Hold & Spin spin for every so many points.
export const SAVER_EACH = 0.06,
  SAVER_MOST = 0.95,
  SPEED_PER = 2,
  STRENGTH_PER = 2;
const STACK_CHANCE = 0.3; // chance a symbol repeats the one above it

// Chest (orb) values, as multiples of the total bet.
const ORB_VALUES = { 0.5: 34, 1: 36, 2: 15, 3: 8, 5: 3, 10: 1 };
// Chests thrown by the villain in Hold & Spin, until this many places are left open.
const THROW_VALUES = { 0.5: 46, 1: 34, 2: 14, 5: 6 },
  THROW_MINI = 0.02,
  THROW_STOP = 2;
// Chance that a chest lands on each open place of a Hold & Spin, per spin; and on the last two places.
const LAND = 0.11,
  LAND_LAST = 0.06;
// On the last places, a spin where nothing lands may end with the villain pounding the reels: 1 to 3 chests double.
const POUND = 0.55,
  POUND_MAX = 5;
export const PEARL_X = Object.keys(ORB_VALUES)
  .map(Number)
  .sort((a, b) => a - b);
export const MINI_X = 20,
  MINOR_X = 50;

// A real win ends a dry streak: a bonus, or at least the bet back.
export const isWin = (r) => !!(r.base.hold || r.free || r.total >= r.bet.total);

function weighted(table) {
  const e = Object.entries(table);
  let n = rng() * e.reduce((a, [, w]) => a + w, 0);
  for (const [k, w] of e) if ((n -= w) < 0) return k;
  return e[e.length - 1][0];
}

// 50 distinct left-to-right paths: the classic simple ones first, then more zigzags.
export const PAYLINES = (() => {
  const all = [];
  const walk = (p) => {
    if (p.length === COLS) return all.push(p);
    for (let r = 0; r < ROWS; r++) if (!p.length || Math.abs(r - p[p.length - 1]) <= 1) walk([...p, r]);
  };
  walk([]);
  const first = ['11111', '00000', '22222', '01210', '21012', '00122', '22100', '10001', '12221', '01110'];
  const key = (p) => p.join('');
  const turns = (p) => p.slice(1).reduce((a, r, i) => a + (r !== p[i] ? 1 : 0), 0);
  const rest = all.filter((p) => !first.includes(key(p))).sort((a, b) => turns(a) - turns(b) || (key(a) < key(b) ? -1 : 1));
  return [...first.map((s) => [...s].map(Number)), ...rest].slice(0, 50);
})();

const pick = (col) => {
  const w = { ...WEIGHTS };
  if (col === 0) delete w.dragon;
  return weighted(w);
};
function column(col) {
  const out = [];
  for (let r = 0; r < ROWS; r++) out.push({ s: r && rng() < STACK_CHANCE ? out[r - 1].s : pick(col) });
  return out;
}

function makeOrb(bet, ctx) {
  const x = rng();
  if (!ctx.majorUsed && x < 0.0003) {
    ctx.majorUsed = true;
    return { s: 'orb', v: ctx.major, j: 'major' };
  }
  if (x < 0.006) return { s: 'orb', v: bet.total * MINOR_X, j: 'minor' };
  if (x < 0.022) return { s: 'orb', v: bet.total * MINI_X, j: 'mini' };
  return { s: 'orb', v: Math.round(bet.total * Number(weighted(ORB_VALUES))) };
}

// boost: Strength from the villain's card makes line wins bigger.
function evaluate(grid, bet, boost = 1) {
  const wins = [];
  const perLine = bet.mult * bet.denom;
  for (let l = 0; l < bet.lines; l++) {
    const path = PAYLINES[l];
    let sym = null,
      n = 0;
    for (let c = 0; c < COLS; c++) {
      const s = grid[c][path[c]].s;
      if (s === 'gate' || s === 'orb') break;
      if (s !== 'dragon') {
        if (sym === null) sym = s;
        else if (s !== sym) break;
      }
      n++;
    }
    if (sym && n >= 3) wins.push({ line: l, path, s: sym, n, pay: Math.round(PAYS[sym][n - 3] * perLine * boost) });
  }
  return { wins, win: wins.reduce((a, w) => a + w.pay, 0) };
}

function placeOrbs(grid, count, bet, ctx) {
  const cells = [];
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) if (grid[c][r].s !== 'gate') cells.push([c, r]);
  for (let i = 0; i < count && cells.length; i++) {
    const [c, r] = cells.splice(Math.floor(rng() * cells.length), 1)[0];
    grid[c][r] = makeOrb(bet, ctx);
  }
}

function holdAndSpin(grid, bet, ctx) {
  const start = [],
    open = [];
  for (let c = 0; c < COLS; c++)
    for (let r = 0; r < ROWS; r++) {
      if (grid[c][r].s === 'orb') start.push({ c, r, ...grid[c][r] });
      else open.push([c, r]);
    }
  // The Grand means filling all 15 positions. Whether this feature can do that is drawn
  // up front, because it hands out a physical prize and must respect the prizes on hand.
  const grand = ctx.grandLeft > 0 && !ctx.grandUsed && (ctx.force === 'grand' || rng() < ctx.pGrand);
  if (grand) ctx.grandUsed = true;
  const steps = [];
  const cells = start.map((o) => ({ ...o }));
  let left = 3,
    total = start.reduce((a, o) => a + o.v, 0);
  const strike = [],
    weak = cells.filter((o) => !o.j && o.v <= POUND_MAX * bet.total);
  for (let i = 0; i < ctx.strike && weak.length; i++) {
    const o = weak.splice(Math.floor(rng() * weak.length), 1)[0];
    total += o.v;
    o.v *= 2;
    strike.push({ c: o.c, r: o.r, v: o.v });
  }
  while (left > 0 && open.length) {
    let n = 0;
    if (grand && open.length <= THROW_STOP) n = left === 1 || rng() < 0.62 ? 1 : 0;
    else for (let i = 0; i < open.length; i++) if (rng() < (open.length > THROW_STOP ? LAND : LAND_LAST)) n++;
    n = Math.min(n, grand ? open.length : open.length - 1);
    const land = [];
    for (let i = 0; i < n; i++) {
      const [c, r] = open.splice(Math.floor(rng() * open.length), 1)[0];
      const o = { c, r, ...makeOrb(bet, ctx) };
      total += o.v;
      land.push(o);
      cells.push({ ...o });
    }
    left = n ? 3 : left - 1;
    // The last spin is gone and nothing landed on it: only then does this place's villain throw chests, and only while more than two
    // places are open. He can only bring it close. Whether it fills up was drawn above, and he never touches the last two places.
    const toss = [];
    if (!left && open.length > THROW_STOP) {
      const k = Math.min(open.length - THROW_STOP, 2 + (rng() < 0.4 ? 1 : 0));
      for (let i = 0; i < k; i++) {
        const [c, r] = open.splice(Math.floor(rng() * open.length), 1)[0];
        const o = {
          c,
          r,
          s: 'orb',
          ...(rng() < THROW_MINI ? { v: bet.total * MINI_X, j: 'mini' } : { v: Math.round(bet.total * Number(weighted(THROW_VALUES))) }),
        };
        total += o.v;
        toss.push(o);
        cells.push({ ...o });
      }
      left = 3;
    }
    const step = { land, left };
    if (toss.length) step.toss = toss;
    if (!n && !toss.length && open.length <= THROW_STOP && rng() < POUND) {
      const can = cells.filter((o) => !o.j && o.v <= POUND_MAX * bet.total),
        k = Math.min(can.length, 1 + (rng() < 0.6 ? 1 : 0) + (rng() < 0.4 ? 1 : 0));
      const up = [];
      for (let i = 0; i < k; i++) {
        const o = can.splice(Math.floor(rng() * can.length), 1)[0];
        total += o.v;
        o.v *= 2;
        up.push({ c: o.c, r: o.r, v: o.v });
      }
      if (up.length) step.up = up;
    }
    steps.push(step);
  }
  return { start, strike, steps, total, grand, ...(ctx.grandLeft > 0 ? {} : { noGrand: true }) };
}

// What the free games are worth is decided first (times the bet, for six games) and then dealt backwards: split over the games, and every game
// gets reels that really pay about its share. So each one is a true win with matching symbols, there are never two empty games in a row, the
// last one always wins, and a bonus can never end on nothing.
const WORTH = { 16: 20, 24: 26, 34: 24, 48: 15, 70: 9, 110: 5, 220: 1 },
  EMPTY = 0.3; // chance that a game may come up empty, in between
// Joined reels that pay about `want` studs (0 = nothing at all).
function dealFor(want, bet, weights, chests) {
  let best = null,
    miss = Infinity;
  for (let n = 0; n < 90 && miss > 0.2; n++) {
    const giant = weighted(weights),
      grid = [column(0), ...[1, 2, 3].map(() => Array.from({ length: ROWS }, () => ({ s: giant }))), column(4)];
    if (want && giant !== 'dragon' && rng() < 0.7) grid[0][Math.floor(rng() * ROWS)] = { s: giant }; // the left reel has to join in
    for (const c of [0, 4]) for (let r = 0; r < ROWS; r++) if (rng() < chests) grid[c][r] = { s: 'orb' };
    const spin = { grid, giant, ...evaluate(grid, bet) },
      off = want ? (spin.win ? Math.abs(Math.log(spin.win / want)) : Infinity) : spin.win;
    if (!best || off < miss) {
      best = spin;
      miss = off;
    }
  }
  return best;
}
// How many studs each of these games should pay: `plain` says which of them are games of their own (not chests and not +3).
function shares(plain, bet) {
  const last = plain.lastIndexOf(true),
    part = [];
  let dry = true; // the first game wins as well
  plain.forEach((p, i) => {
    const none = p && !dry && i !== last && rng() < EMPTY;
    dry = none;
    part.push(!p || none ? 0 : (0.5 + rng()) * (i === last ? 1.8 : 1)); // the best comes last
  });
  const all = part.reduce((a, b) => a + b, 0),
    worth = (Number(weighted(WORTH)) * bet.total * plain.length) / FREE_GAMES;
  return part.map((p) => (all ? (worth * p) / all : 0));
}

function freeGames(bet, ctx) {
  const spins = [],
    kinds = [];
  let left = FREE_GAMES + ctx.extra,
    own = FREE_GAMES,
    total = 0;
  while (left > 0 && kinds.length < 30) {
    // Reels 2-4 turn together as one giant 3x3 symbol: now and then three more games, or chests.
    const x = rng(),
      kind = x < 0.05 ? 'gate' : x < 0.075 ? 'orb' : '';
    kinds.push(kind);
    left += kind === 'gate' ? 2 : -1;
  }
  const pay = shares(
    kinds.map((k) => !k),
    bet,
  );
  const prizes = ctx.grandLeft; // own: the games that would have been played without Speed. The ones it adds never hold the Grand, so its odds stay the same
  for (const [i, kind] of kinds.entries()) {
    const added = i >= own;
    ctx.grandLeft = added ? 0 : prizes;
    const spin = kind ? dealFor(0, bet, { [kind]: 1 }, 0.08) : dealFor(pay[i], bet, GIANT_WEIGHTS, 0.08);
    spin.grid = spin.grid.map((col) => col.map((it) => (it.s === 'orb' ? makeOrb(bet, ctx) : it)));
    spin.more = kind === 'gate' ? 3 : 0;
    if (!added) own += spin.more;
    if (kind === 'orb') spin.hold = holdAndSpin(spin.grid, bet, ctx);
    total += spin.win + (spin.hold?.total || 0);
    spins.push(spin);
  }
  ctx.grandLeft = prizes;
  return { spins, total, extra: ctx.extra };
}

// The celebration after the grand finale: a wheel decides how many free spins there are, for a last grab at extra studs. The Golden Dragon is free,
// so he turns up on the giant reel more often. No chests and no Grand in here.
const PARTY_WHEEL = [5, 8, 6, 10, 5, 12, 6, 8, 5, 15, 7, 10];
const PARTY_WEIGHTS = { ...GIANT_WEIGHTS, dragon: 2 };
export function party(bet) {
  const i = Math.floor(rng() * PARTY_WHEEL.length),
    spins = shares(Array(PARTY_WHEEL[i]).fill(true), bet).map((want) => dealFor(want, bet, PARTY_WEIGHTS, 0));
  return { i, list: PARTY_WHEEL, spins, total: spins.reduce((a, s) => a + s.win, 0) };
}

// "Luck has arrived": the reels stop one symbol short of a bonus, with the missing one waiting just above the window.
// The villain then knocks that reel on by one. `grid` is what the reels first stop on, `after` is the result that counts.
function nearMiss(bet, odds, ctx) {
  const hold = rng() < odds.freeOneIn / (odds.holdOneIn + odds.freeOneIn),
    col = hold ? 4 : 3; // as often as the two bonuses come by themselves
  for (;;) {
    const grid = Array.from({ length: COLS }, (_, c) => column(c)),
      next = { s: hold ? 'orb' : 'gate' },
      cells = [];
    if (!hold) for (const c of [1, 2]) grid[c][Math.floor(rng() * ROWS)] = { s: 'gate' };
    // five chests, or up to two beside the bonus symbols; never where the knock would push one out at the bottom
    let n = hold ? 5 : Math.floor(rng() * 3);
    if (hold && rng() < 0.45) {
      grid[4][Math.floor(rng() * 2)] = { s: 'orb' };
      n--;
    }
    for (let c = 0; c < 4; c++)
      for (let r = 0; r < ROWS; r++) if (grid[c][r].s !== 'gate' && !(c === col && r === ROWS - 1)) cells.push([c, r]);
    while (n--) {
      const [c, r] = cells.splice(Math.floor(rng() * cells.length), 1)[0];
      grid[c][r] = { s: 'orb' };
    }
    if (evaluate(grid, bet).win) continue; // no line win that the knock could take away
    for (const it of [next, ...grid.flat()]) if (it.s === 'orb') Object.assign(it, makeOrb(bet, ctx));
    return { kind: hold ? 'hold' : 'free', col, next, grid, after: grid.map((x, c) => (c === col ? [next, ...x.slice(0, ROWS - 1)] : x)) };
  }
}

/**
 * opts: { odds:{holdOneIn, freeOneIn, grandOneIn}, major, grandLeft, force, luck, speed, strength, lucky }
 * lucky: a villain is due. If this spin turns out a loser, it is dealt again as "Luck has arrived". That bonus never holds the Grand.
 * luck, speed, strength: the card factors in play. None of them touches the odds of the Grand.
 * inside: { speed, strength } for the bonus itself, where a monster's card takes over from the adventurer's; without it they stay the same.
 * force (attendant demo only): 'hold' | 'free' | 'grand' | 'big' | 'luck' | undefined
 */
export function playRound(bet, opts) {
  const { odds, force, inside = opts } = opts,
    boost = 1 + STRENGTH_EACH * (opts.strength || 0);
  const ctx = {
    major: opts.major,
    majorUsed: false,
    grandUsed: false,
    grandLeft: force === 'luck' ? 0 : opts.grandLeft,
    force,
    boost: 1 + STRENGTH_EACH * (inside.strength || 0),
    extra: Math.floor((inside.speed || 0) / SPEED_PER),
    strike: Math.floor((inside.strength || 0) / STRENGTH_PER),
    pGrand: Math.min(1, (0.9 * odds.holdOneIn) / odds.grandOneIn),
  };
  let saved = false,
    luck = null,
    grid = Array.from({ length: COLS }, (_, c) => column(c));
  const x = rng();
  const pHold = 1 / odds.holdOneIn,
    pFree = 1 / odds.freeOneIn;
  let kind = force === 'grand' ? 'hold' : force || (x < pHold ? 'hold' : x < pHold + pFree ? 'free' : 'normal');

  if (kind === 'big') {
    do grid = Array.from({ length: COLS }, (_, c) => column(c));
    while (evaluate(grid, bet).win < bet.total * 8);
  } else if (kind === 'luck') {
    luck = nearMiss(bet, odds, ctx);
    ({ after: grid, kind } = luck);
    delete luck.after;
  } else if (kind === 'free') {
    for (const c of [1, 2, 3]) grid[c][Math.floor(rng() * ROWS)] = { s: 'gate' };
    placeOrbs(grid, Math.floor(rng() * 3), bet, ctx);
  } else if (kind === 'hold') {
    placeOrbs(grid, Number(weighted({ 6: 70, 7: 20, 8: 8, 9: 2 })), bet, ctx);
  } else {
    let gates = 0,
      orbs = 0;
    for (const c of [1, 2, 3])
      if (gates < 2 && rng() < 0.2) {
        grid[c][Math.floor(rng() * ROWS)] = { s: 'gate' };
        gates++;
      }
    for (let i = 0; i < 15; i++) if (rng() < 0.11) orbs++;
    // Luck: now and then a losing spin is turned into a winning one. Only the plain symbols are dealt again.
    if (rng() < LUCK_EACH * (opts.luck || 0) && !evaluate(grid, bet).win)
      for (let n = 0; n < 60 && !saved; n++) {
        const next = grid.map((col, c) => {
          const fresh = column(c);
          return col.map((it, r) => (it.s === 'gate' || it.s === 'orb' ? it : fresh[r]));
        });
        if (evaluate(next, bet).win) {
          grid = next;
          saved = true;
        }
      }
    placeOrbs(grid, Math.min(5, orbs), bet, ctx);
    if (saved && !evaluate(grid, bet).win) saved = false; // a chest landed on it
  }

  const base = { grid, ...evaluate(grid, bet, boost) };
  base.extra = base.win - evaluate(grid, bet).win;
  if (kind === 'hold') base.hold = holdAndSpin(grid, bet, ctx);
  const free = kind === 'free' ? freeGames(bet, ctx) : null;
  const total = base.win + (base.hold?.total || 0) + (free?.total || 0);
  const r = { bet, base, free, luck, total, saved, grand: ctx.grandUsed, major: ctx.majorUsed };
  return opts.lucky && !isWin(r) ? playRound(bet, { ...opts, lucky: false, force: 'luck' }) : r;
}
