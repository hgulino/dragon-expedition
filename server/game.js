// One player's game: the big screen has one, and every phone that plays has its own.
import { randomInt } from 'node:crypto';
import {
  party,
  playRound,
  isWin,
  LINES,
  MULTS,
  DENOMS,
  MINI_X,
  MINOR_X,
  SAVER_EACH,
  SAVER_MOST,
  PAYS,
  PAYLINES,
  PEARL_X,
  FREE_GAMES,
  LUCK_EACH,
  STRENGTH_EACH,
  SPEED_PER,
  STRENGTH_PER,
} from './math.js';
import { REGIONS, numbers } from '../public/js/regions.js';

const FRESH_BET = () => ({ lines: 50, mult: 1, denom: DENOMS[0] });

// One game is one expedition: it starts at the first stop with a spin of the wheel for its studs, and ends with a ticket after the finale, or without one when the
// studs run out. The studs left at the finale are the score.
const RULES = 2,
  GAP = process.env.DRAGON_NO_GAP ? [0, 0] : [600, 10000]; // shortest time (ms) from one spin to the next, plain and after a bonus: no person is faster, only a script

/** o: { big, config, saved, clients(role), send(client, message), persist(), changed(), sign(), onGrand(handpay), onFinish(game) } */
export function makeGame(o) {
  const { big, config, persist } = o;
  const state = {
    credits: config.startingCredits,
    bet: FRESH_BET(),
    major: config.majorSeed,
    region: 0,
    grandLeft: 1,
    handpay: null,
    pending: null,
    nextId: 1,
    dry: [],
    rules: RULES,
    power: null,
    played: 0,
    phone: null,
    wins: [],
    stats: { spins: 0, features: 0, grands: 0 },
    ...o.saved,
  };
  const old = o.saved && o.saved.rules !== RULES; // a game from before tickets were tied to the expedition
  if (!DENOMS.includes(state.bet.denom)) {
    state.bet = FRESH_BET();
    state.credits = config.startingCredits;
    state.pending = null;
  }
  if (!REGIONS[state.region]) state.region = 0;
  // The purse is empty until the wheel has been spun.
  const purse = () => {
    state.spun = !config.wheel.length;
    state.credits = state.spun ? config.startingCredits : 0;
  };
  if (state.spun === undefined) {
    if (state.played || state.finished || state.pending) state.spun = true;
    else purse();
  }
  // ---------- the cards' factors: [luck, speed, strength] ----------
  // The card in play lends its three numbers for a few spins; treasures already found add 1 each for good, as in the board game.
  const recharge = () => {
    state.power = [0, 1, 2].map(() => config.powerSpins);
  };
  if (!Array.isArray(state.power) || state.power.length !== 3) recharge();
  const gear = (i) => REGIONS.slice(0, state.region).filter((R) => R.loot.adds === i).length;
  const factor = (i) => (config.powerSpins ? (state.power[i] > 0 ? numbers(state.region)[i] : 0) + gear(i) : 0);
  // in the bonus, where a monster was hiding: its card has only just been turned up, so all of it counts
  const inside = (i) => (config.powerSpins ? numbers(state.region, true)[i] + gear(i) : 0);
  const monster = () => !!REGIONS[state.region].hero;

  const toAll = (m, role) => o.clients(role).forEach((c) => o.send(c, m));
  const total = () => state.bet.lines * state.bet.mult * state.bet.denom;
  // The real prize can only drop out of the big screen, and only when the attendant has chosen that way of winning it.
  const grands = () => (big && config.prizeMode !== 'ticket' && !o.given?.() ? state.grandLeft : 0);
  const major = (bet) => Math.floor((Math.floor(state.major) * bet) / 50); // the same multiple of the bet for any number of lines
  const G = { state, big, total, factor, grands, toAll, recharge, active: false, last: Date.now(), ticket: null, warned: false, next: 0 };

  G.publicState = () => ({
    t: 'state',
    name: config.machineName,
    credits: state.credits,
    bet: { ...state.bet, total: total() },
    busy: !!state.pending,
    handpay: state.handpay && { code: state.handpay.code, prize: state.handpay.prize, demo: !!state.handpay.demo },
    jackpots: {
      mini: total() * MINI_X,
      minor: total() * MINOR_X,
      major: major(total()),
      grand: grands() > 0 ? config.grandPrizeName : null,
    },
    display: o.clients('display').length > 0,
    startingCredits: config.startingCredits,
    wheel: config.wheel,
    spun: !!state.spun,
    region: state.region,
    canNew: !state.pending && !state.handpay && !G.ticket && state.played > 0,
    out: out(),
    finished: !!state.finished,
    short: short() ? { ...chance(), smaller: total() > LINES[0] * DENOMS[0] } : null,
    power: config.powerSpins
      ? [0, 1, 2].map((i) => ({
          now: factor(i),
          gear: gear(i),
          left: state.power[i],
          of: config.powerSpins,
          foe: monster() ? inside(i) : undefined,
        }))
      : null,
    advice: o.advice?.(state) || null,
    ...o.sign(G),
  });
  // Everything the menu page shows.
  G.info = () => ({
    state: { ...G.publicState(), handpay: null, ticket: null },
    pays: PAYS,
    lines: PAYLINES,
    pearls: [PEARL_X[0], PEARL_X.at(-1)],
    freeGames: FREE_GAMES,
    luckEach: LUCK_EACH,
    strengthEach: STRENGTH_EACH,
    saverEach: SAVER_EACH,
    speedPer: SPEED_PER,
    strengthPer: STRENGTH_PER,
    luckAfter: config.luckAfter,
  });
  // The Wager Saver's chance: the studs divided by the bet, made better by Luck.
  const chance = () => {
    const plain = state.credits / total();
    return { plain, chance: Math.max(plain, Math.min(SAVER_MOST, plain * (1 + SAVER_EACH * factor(0)))) };
  };
  const sync = () => o.changed(G),
    out = () => !state.pending && !state.handpay && state.played > 0 && !state.finished && state.credits <= 0,
    short = () => !state.pending && !state.handpay && !G.ticket && !state.finished && state.credits > 0 && state.credits < total();
  G.touch = () => {
    G.last = Date.now();
    if (G.warned) {
      G.warned = false;
      toAll({ t: 'still', on: false });
    }
  };

  let watchdog = null;
  const armWatchdog = (G.armWatchdog = (ms) => {
    clearTimeout(watchdog);
    watchdog = setTimeout(() => settle(), ms);
  });

  // What the button deck and the screen say. Returns whether the message was one for the game.
  G.hear = (role, m) => {
    const p = state.pending;
    if (m.t === 'here') G.touch();
    else if (m.t === 'bet' || m.t === 'play') {
      if (G.ticket) return true;
      const slept = !G.active;
      G.touch();
      G.active = true;
      if (slept) o.woke?.();
      if (p) {
        if (m.t === 'play') toAll({ t: 'slam' }, 'display');
        return true;
      }
      if (state.handpay) return true;
      if (m.t === 'bet') G.begin();
      G.setBet(m);
      if (m.t === 'play') G.play();
      if (!state.pending) sync();
    } else if (m.t === 'smaller') G.smaller();
    else if (m.t === 'risk') G.risk();
    else if (m.t === 'newGame') G.restart();
    else if (role === 'display' && m.t === 'grand') {
      if (p && m.id === p.id) G.grandReveal();
    } else if (role === 'display' && m.t === 'done') G.settle(m.id);
    else return false;
    return true;
  };

  // The first press of a new game: the wheel gives the studs. All slices are equally likely.
  G.wheel = () => {
    if (!state.played && !state.warped && state.region) G.goTo(0); // told together with the round, so the screen turns the wheel first and travels afterwards
    const i = randomInt(config.wheel.length);
    state.pending = {
      id: state.nextId++,
      bet: { ...state.bet, total: total() },
      wheel: { i, list: [...config.wheel] },
      total: config.wheel[i],
      travel: null,
      demo: false,
    };
    G.next = Date.now() + GAP[0];
    G.active = true;
    G.touch();
    persist();
    sync();
    toAll({ t: 'round', round: state.pending }, 'display');
    armWatchdog(60000);
  };
  // saver: this spin was won with the Wager Saver (below)
  G.play = (force, saver) => {
    if (state.pending || state.handpay || G.ticket || !o.clients('display').length) return;
    const wait = G.next - Date.now();
    if (!force && (wait > 0 || out())) return;
    if (!force && !state.spun) {
      if (config.wheel.length) return G.wheel();
      purse();
    }
    if (!force) G.begin();
    const bet = { ...state.bet, total: total() };
    if (!force && state.finished) return;
    if (!force && state.credits < bet.total) return toAll({ t: 'broke' });
    // The villain comes running when nobody has had a real win for a while.
    // Only lost spins at this bet or higher count, so nobody can wait for him with tiny bets and then bet big.
    const dry = state.dry.filter((b) => b >= bet.total).length + 1,
      lucky = !force && config.luckAfter > 0 && dry >= Math.max(3, config.luckAfter - factor(1)),
      early = lucky && dry < config.luckAfter;
    const r = playRound(bet, {
      lucky,
      odds: config.odds,
      major: major(bet.total),
      grandLeft: force === 'grand' ? 1 : force ? 0 : grands(),
      force,
      luck: force ? 0 : factor(0),
      speed: factor(1),
      strength: factor(2),
      inside: monster() ? { speed: inside(1), strength: inside(2) } : undefined,
    });
    if (!force) state.dry = isWin(r) ? [] : [...state.dry, bet.total].slice(-300);
    if (r.luck && !force) {
      r.early = early;
      state.stats.lucks = (state.stats.lucks || 0) + 1;
    }
    if (!force && config.powerSpins) {
      state.power = state.power.map((n) => Math.max(0, n - 1));
      // A card icon rides in on a symbol and recharges its factor.
      if (!r.base.hold && !r.free && randomInt(10) === 0) {
        const cells = r.base.grid.flat().filter((it) => it.s !== 'gate' && it.s !== 'orb'),
          low = Math.min(...state.power),
          i = [0, 1, 2].filter((k) => state.power[k] === low)[0];
        if (cells.length) {
          cells[randomInt(cells.length)].b = i;
          state.power[i] = config.powerSpins;
        }
      }
    }
    r.id = state.nextId++;
    r.demo = !!force;
    if (saver) r.saver = saver;
    // A finished bonus moves one stop along the trail. A demo in the middle of somebody's game does not.
    r.travel = (r.base.hold || r.free) && !(force && state.played) ? (state.region + 1) % REGIONS.length : null;
    r.last = !force && r.travel === 0;
    if (r.travel === 0) {
      r.party = party(bet);
      r.total += r.party.total;
    }
    if (!force) {
      state.credits -= bet.total;
      state.played++;
      state.major += (bet.total / bet.denom / bet.mult) * 0.01;
      state.stats.spins++;
      if (r.base.hold || r.free) state.stats.features++;
      if (r.grand) state.grandLeft--;
    }
    if (!force) G.next = Date.now() + GAP[r.travel === null ? 0 : 1];
    state.pending = r;
    G.active = true;
    G.touch();
    persist();
    sync();
    toAll({ t: 'round', round: r }, 'display');
    armWatchdog((r.party ? 10 : 5) * 60000);
  };

  // The display calls this the moment the Grand is revealed, so the phone rings with the lights.
  G.grandReveal = () => {
    const r = state.pending;
    if (!r?.grand || state.handpay) return;
    const abc = 'ABCDEFGHJKMNPQRTUVWXY346789';
    const code = Array.from({ length: 4 }, () => abc[randomInt(abc.length)]).join('');
    state.handpay = { code, prize: config.grandPrizeName, at: Date.now(), demo: r.demo };
    if (!r.demo) {
      state.stats.grands++;
      state.wins.push({ at: Date.now(), code, prize: config.grandPrizeName, paid: false });
    }
    persist();
    o.onGrand?.(state.handpay);
    sync();
  };
  const settle = (G.settle = (id) => {
    const r = state.pending;
    if (!r || (id !== undefined && id !== r.id)) return;
    clearTimeout(watchdog);
    if (r.grand) G.grandReveal();
    if (r.wheel) {
      state.spun = true;
      state.credits = 0;
    }
    if (!r.demo) {
      state.credits += r.total;
      if (r.major) state.major = config.majorSeed;
    }
    if (r.last) state.finished = true;
    else if (REGIONS[r.travel]) {
      state.region = r.travel;
      recharge();
    }
    state.pending = null;
    G.touch();
    persist();
    if (!G.finish()) {
      sync();
      checkOut();
    }
  });
  // The expedition is complete: its studs become a ticket. A Grand on the last bonus is handed over first.
  G.finish = () => {
    if (!state.finished || state.pending || state.handpay) return false;
    o.onFinish(G);
    return true;
  };
  // Out of studs: everybody can see it for a moment, then a new expedition starts by itself.
  let outTimer = null;
  const checkOut = () => {
    clearTimeout(outTimer);
    if (out())
      outTimer = setTimeout(() => {
        if (out()) G.restart();
      }, 26000);
  };
  G.restart = () => {
    if (state.pending || state.handpay || G.ticket || state.finished) return;
    clearTimeout(outTimer);
    G.fresh();
    G.touch();
    persist();
    sync();
  };
  // The first spin of a game: the idle show may have wandered off, the expedition starts at the first stop.
  G.begin = () => {
    if (state.played || state.warped || !state.region) return;
    G.goTo(0);
    sync();
  };
  // Any lines, multiplier and stud, at any stop.
  G.setBet = (m) => {
    const b = { ...state.bet };
    if (LINES.includes(m.lines)) b.lines = m.lines;
    if (DENOMS.includes(m.denom)) b.denom = m.denom;
    if (MULTS.includes(m.mult)) b.mult = m.mult;
    state.bet = b;
  };
  // Wager Saver: too few studs for the bet. Risk them all for one full spin: 300 studs win a spin of 500 three times out of five, and are gone
  // otherwise. Luck makes the chance better, in proportion, so a handful of studs still cannot buy a huge spin.
  G.risk = () => {
    if (!short() || G.next > Date.now()) return;
    const bet = { ...state.bet, total: total() },
      at = randomInt(1e6) / 1e6,
      c = chance(),
      saver = { stake: state.credits, bet: bet.total, at, ...c, won: at < c.chance };
    if (saver.won) {
      state.credits = bet.total;
      return G.play(undefined, saver);
    }
    state.credits = 0;
    state.played ||= 1;
    state.pending = { id: state.nextId++, bet, saver, total: 0, travel: null, demo: false };
    G.next = Date.now() + GAP[0];
    G.active = true;
    G.touch();
    persist();
    sync();
    toAll({ t: 'round', round: state.pending }, 'display');
    armWatchdog(60000);
  };
  // The other way out: the biggest bet that is still possible, or the smallest there is.
  G.smaller = () => {
    let best = null;
    for (const lines of LINES)
      for (const mult of MULTS)
        for (const denom of DENOMS) {
          const b = { lines, mult, denom },
            t = lines * mult * denom;
          if (t <= state.credits && (!best || t > best.t || (t === best.t && lines > best.b.lines))) best = { t, b };
        }
    if (!state.pending) {
      state.bet = best?.b || { lines: LINES[0], mult: 1, denom: DENOMS[0] };
      G.touch();
      persist();
      sync();
    }
  };
  // A new game: the wheel again, no history, and back at the first stop.
  G.fresh = () => {
    state.region = 0;
    state.finished = state.warped = false;
    state.ticketNo = null;
    state.dry = [];
    state.played = 0;
    state.phone = null;
    recharge();
    purse();
    state.bet = FRESH_BET();
  };
  // warped: the attendant moved a player along the trail, so this game's ticket is only for practice.
  G.goTo = (i, warped = false) => {
    state.region = i;
    state.warped = warped;
    recharge();
  };

  // The big screen goes back to its show when a player walks away. The expedition waits as it is: the next player goes on with it, or starts over
  // on the deck. Only the phone that was signed in is let go, so the ticket goes to whoever finishes.
  if (big)
    setInterval(() => {
      if (state.pending || state.handpay || G.ticket || !G.active || state.finished) return;
      const quiet = Date.now() - G.last,
        limit = config.idleResetSeconds * 1000;
      if (quiet > limit) {
        G.warned = false;
        toAll({ t: 'still', on: false });
        G.active = false;
        if (state.played) state.phone = null;
        else G.fresh();
        persist();
        sync();
        toAll({ t: 'attract' });
      } else if (state.phone && !G.warned && quiet > limit - 25000) {
        G.warned = true;
        toAll({ t: 'still', on: true });
      }
    }, 1000);

  if (old) {
    state.rules = RULES;
    if (!state.pending?.grand) state.pending = null;
    G.fresh();
  }
  if (!Array.isArray(state.dry)) state.dry = [];
  if (state.pending) armWatchdog(60000);
  checkOut();
  return G;
}
