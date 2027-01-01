// Wins and bonuses: Big Win, Luck, Hold & Spin, Free Games, the Grand and the celebration round.
import { skip, comma, T, wait, $, tween } from './core.js';
import { SPR } from './sprites.js';
import { REGIONS } from './regions.js';
import { NAMES } from './story.js';
import { showWheel, runWheel } from './wheel.js';
import { sfx, duck, cry, music, settle, lastPlace } from './audio.js';
import { reels, fx, game } from './shared.js';
import { shownWin, countUp, setWin, kick, say, now, pips, el, winPos, badgePos } from './hud.js';
import { bn, banner, hideBanner, say1, bubble } from './words.js';
import { dragonFree, leave, enterParty, cover } from './journey.js';
import { wheelTools, noCall } from './round.js';

// ---------- round ----------
export const land = (kind, c, r, n) => {
  const [x, y] = reels.center(c, r);
  if (kind === 'gate') {
    sfx('gate', n);
    fx.burst(x, y, 26);
    fx.bang('255,220,120', 0.25);
    reels.pop(c, r, 1.45, 420, 'pearl.land');
    game.stage.impact(0.6);
  } else {
    sfx('pearl', n);
    fx.burst(x, y, 9, 'fire');
    reels.pop(c, r, 1.25, 320, 'pearl.land');
  }
};
const betX = (n) => n / game.playing.bet.total;

export async function lineWins(res) {
  if (!res.win) return;
  const nice = betX(res.win) >= 1;
  skip.off();
  reels.highlight(res.wins, res.wins, () => [
    res.wins.length > 1 ? res.wins.length + ' LINES' : 'LINE ' + (res.wins[0].line + 1),
    comma(Math.max(0, shownWin - from)),
  ]);
  if (nice) sfx('win', Math.max(...res.wins.map((w) => w.n)));
  game.stage.acts.approve(betX(res.win) >= 2);
  const x = betX(res.win),
    big = x >= T('win.bigX'),
    from = game.wonSoFar;
  game.wonSoFar += res.win;
  if (big) return bigWin(res.win, from);
  if (x >= 3) {
    game.stage.gesture();
    fx.fountain = 0.4;
  }
  await countUp(from, game.wonSoFar, setWin, x);
  fx.fountain = 0;
  await wait(x >= 1 ? 350 : 120, true);
}
// While winnings are counted the villain gives a polite golf clap. The dragon only comes for the award of a Hold & Spin (dragon = true).
// The words then sit low, over the reels, so the clapping can be seen.
export const low = (on) => {
  bn.classList.toggle('mid', on);
  bn.style.setProperty('--lo', reels.L.y + 'px');
  bn.style.paddingTop = on ? reels.L.y + reels.L.h * 0.1 + 'px' : '';
};
export async function bigWin(amount, from, dragon = false) {
  dragon &&= dragonFree();
  const x = betX(amount),
    name =
      dragon && x < T('win.bigX')
        ? 'TREASURE WIN!'
        : x >= 60
          ? dragon
            ? 'DRAGON WIN!'
            : 'MONSTER WIN!'
          : x >= 25
            ? 'HUGE WIN!'
            : 'BIG WIN!';
  duck(dragon ? 0.6 : 0.4, dragon ? 1500 : 3000);
  game.stage.pushIn();
  burn(1.4, true);
  sfx(dragon ? 'award' : 'big');
  fx.bang();
  game.stage.excite = 2.5;
  let strike = null;
  if (dragon)
    strike = game.stage.dragonStrike(() => {
      sfx('roar');
    });
  else game.stage.acts.applaud();
  low(true);
  try {
    await banner(name, '0', '', true);
    fx.fountain = Math.min(3, 0.8 + x / 30);
    await countUp(
      0,
      amount,
      (n) => {
        bn.children[1].textContent = comma(n);
        setWin(from + n);
      },
      x,
    );
    fx.bang();
    skip.off();
    await strike;
    await wait(1500, true);
    fx.fountain = 0;
    game.stage.excite = 0;
    if (dragon) game.stage.dragonReturn();
    game.stage.pushIn(false);
    await hideBanner();
  } finally {
    low(false);
    game.stage.acts.applaud(false);
  }
}

// Nobody has won for a while, and the reels have just stopped one symbol short of a bonus. Nothing gives it away: it looks like a spin that lost. Then the tables turn:
// the explorer chases this place's villain across the reels, who leaps and lands so hard that the reel clicks on by one and the missing
// symbol drops in.
export async function luck(l, early = false) {
  const R = REGIONS[game.region],
    hold = l.kind === 'hold',
    sym = hold ? 'orb' : 'gate',
    strip = reels.cols[l.col],
    [x, y] = reels.center(l.col, 0),
    foot = Math.min(game.L.H * 0.97, reels.L.y + reels.L.h);
  const lit = (up = 1) => {
    const cells = new Set();
    l.grid.forEach((q, c) =>
      q.forEach((it, r) => {
        if (it.s === sym) cells.add(c + ',' + (r + (c === l.col ? up : 0)));
      }),
    );
    if (up) cells.add(l.col + ',0');
    return { cells, lines: [], t0: reels.time, t: 0 };
  };
  skip.off();
  let knock = null;
  try {
    await wait(T('luck.pauseMs'));
    if (early) kick(1, 'SPEED!'); // up to here it looks like any spin that lost
    duck(0.35, 5000);
    sfx('gong');
    fx.bang('255,220,130', 0.6);
    bn.classList.add('up');
    say('LUCK HAS ARRIVED!');
    if (!early) now.lastElementChild.style.opacity = 0;
    await banner(
      'LUCK HAS ARRIVED!',
      '',
      `${NAMES[R.skins.explorer]} is chasing ${guards() ? "one of Chang Wu's guards" : R.card.name.join(' ')}${R.boulder ? ', and the boulder is right behind!' : '!'}`,
    );
    game.words = 0;
    game.stage.stopChase();
    const off = !guards() || game.stage.heroUp; // the one who stands in front is one of the two who run
    if (off) game.stage.duck(true);
    // whoever is being chased screams: the villain, and at Scorpion Palace Pippin as well, with the boulder behind her
    if (!cry('roar')) sfx('panic', guards() ? 'strawGuard' : R.skins.emperor, 0.8, -0.6);
    if (R.boulder)
      [900, 2300].forEach((ms, i) => wait(ms).then(() => fx.runner && sfx(i ? 'scream' : 'panic', R.skins.explorer, 0.8, i ? 0.3 : -0.5)));
    await fx.run(foot, x, () => {
      sfx('smash');
      fx.quake = 1.6;
      fx.puff(x, foot, 5, 1.4);
      fx.burst(x, foot, 24);
      reels.kick = T('reel.thump') * 3;
      game.stage.impact(1);
      strip.glow = 1;
      knock = wait(350).then(() => {
        sfx('tease', T('luck.nudgeMs'));
        return strip.nudge(l.next, T('luck.nudgeMs'), (n) => {
          sfx('stop', n);
          reels.kick = T('reel.thump') * 0.6;
        });
      });
    });
    await knock;
    strip.glow = 0;
    skip.off();
    if (off) game.stage.duck(false);
    land(sym, l.col, 0, hold ? 6 : 3);
    sfx('big');
    fx.bang();
    fx.burst(x, y, 40);
    reels.hl = lit();
    say(hold ? '6 TREASURE CHESTS! HOLD & SPIN!' : '3 BONUS GEMS! FREE GAMES!');
    bn.children[2].textContent = '';
    await banner(hold ? '6 CHESTS!' : 'BONUS!', '', hold ? 'Hold & Spin is yours!' : 'Free games are yours!');
    await wait(T('luck.holdMs'), true);
    await hideBanner();
  } finally {
    now.lastElementChild.style.opacity = '';
    if (game.stage.away === 1) game.stage.duck(false);
    strip.glow = 0;
    bn.classList.remove('up');
  }
}

// lucky: this one came from "Luck has arrived", which never holds the Grand, so the screen does not promise it.
export async function holdFeature(h, resume, lucky = false) {
  lucky ||= h.noGrand || !(h.grand || game.server?.jackpots.grand); // no Grand to promise in this game
  const toGo = (n) => (lucky ? `${n} EMPTY PLACE${n === 1 ? '' : 'S'} LEFT` : `${n} TO GO FOR THE GRAND`);
  skip.off();
  duck(0.1, 2500);
  sfx('gong');
  reels.hl = null;
  reels.useGiant = resume === 'free' ? reels.useGiant : false;
  // the villain roars, and the triggering chests light up one by one
  game.stage.setMood('hold');
  game.stage.pushIn();
  await wonder();
  await wait(700);
  sfx('fire');
  for (const o of h.start) {
    const [x, y] = reels.center(o.c, o.r);
    fx.burst(x, y, 12, 'fire');
    reels.pop(o.c, o.r, 1.35, 400, 'pearl.land');
    sfx('brick');
    game.stage.impact(0.3);
    await wait(110);
  }
  await wait(550);
  await cover(async () => {
    reels.enterHold(h.start);
    reels.theme = 'hold';
    game.stage.acts.lurk();
    music('hold');
    await banner(
      'HOLD & SPIN',
      '',
      'New treasure chests lock in place and reset the spins.' + (lucky ? '' : ' Fill all 15 to win the GRAND!'),
      true,
    );
  });
  hideBanner();
  game.stage.excite = 1;
  pips(3);
  await wait(500);
  const A = game.stage.acts,
    name = game.stage.region.card.name.join(' ').toUpperCase(),
    before = game.wonSoFar,
    board = [...h.start];
  let filled = h.start.length,
    left = 3,
    tossed = 0,
    inside = 0;
  A.host();
  await Promise.race([A.up, wait(5000)]);
  // what is in the chests so far counts up in the win box while the board fills
  const add = (v) => {
    inside += v;
    setWin(inside);
    el.win.classList.remove('bump');
    void el.win.offsetWidth;
    el.win.classList.add('bump');
  };
  el.lab.textContent = 'IN THE CHESTS';
  add(h.start.reduce((a, o) => a + o.v, 0));
  if (h.strike?.length) await strikeChests(h.strike, board, add);
  const locked = (o) => {
    filled++;
    board.push(o);
    add(o.v);
    if (A.nodT > 1.6) A.approve(false);
  };
  for (const s of h.steps) {
    skip.off();
    pips(--left);
    burn(0.55);
    say(toGo(15 - filled));
    const was = filled;
    await reels.holdSpin(
      s.land,
      (o, n) => {
        locked(o);
        land('orb', o.c, o.r, n);
        fx.bang('255,140,40', 0.22);
        game.stage.impact(1);
        if (o.j) {
          sfx('gate', 1);
        }
        say(filled >= 15 ? 'GRAND JACKPOT!' : toGo(15 - filled));
      },
      drumRoll,
    );
    if (reels.final && filled < 15) lastPlace.miss(left > 0);
    if (s.land.length > 1 && filled < 15) {
      const [x, y] = reels.center(2, 1);
      say1(s.land.length > 2 ? 'Treasure Rush!' : 'Double Treasure!', x, y, 8, -7, 1100, 'ad');
      sfx('big');
      fx.coins(16 * s.land.length);
      await wait(650);
    }
    if (s.toss) {
      await wait(200);
      await tossChests(s.toss, !tossed++, (o) => {
        locked(o);
        land('orb', o.c, o.r, filled);
        fx.bang('255,190,60', 0.3);
        game.stage.impact(1);
        say(toGo(15 - filled));
      });
    }
    if (s.up) await poundReels(s.up, board, add, name);
    if (filled === 14 && !reels.final) await oneLeft(toGo(1));
    else if (was < 13 && filled === 13) {
      say(lucky ? 'ONLY 2 EMPTY PLACES LEFT!' : 'JUST 2 TO GO FOR THE GRAND!');
      sfx('tease', 900);
      snarl();
      A.approve(true);
      await wait(900);
    }
    $('#grand').classList.toggle('hot', !lucky && filled >= 12);
    if (s.land.length || s.toss) {
      left = 3;
      pips(3);
      sfx('reset');
      await wait(260);
    } else await wait(140);
  }
  skip.off();
  pips(null);
  if (reels.final) lightsUp(!h.grand);
  await wait(500);
  if (h.grand) await grandCelebration();
  if (resume !== 'free') game.stage.set.crash?.();
  A.applaud(); // he stays for the count, clapping, and the band plays on
  // collect every chest into the win meter
  const all = [...h.start, ...h.steps.flatMap((s) => [...s.land, ...(s.toss || [])])].sort((a, b) => a.c - b.c || a.r - b.r),
    size = Math.min(reels.L.cw, reels.L.ch);
  game.wonSoFar = before;
  setWin(before);
  el.lab.textContent = 'FEATURE WIN';
  const jobs = [];
  for (const [i, o] of all.entries()) {
    const [x, y] = reels.center(o.c, o.r),
      [tx, ty] = winPos();
    if (o.j) {
      duck(0.2, 1800);
      await banner(o.j.toUpperCase() + '!', comma(o.v), '', true);
      sfx('big');
      fx.coins(40);
      await wait(1300, true);
      await hideBanner();
    }
    reels.remove(o.c, o.r);
    sfx('whoosh');
    jobs.push(
      fx
        .arc(x, y, tx, ty, T('hold.collectMs'), (c, px, py, t) => reels.item(c, o, px, py, size * (1 - 0.55 * t), false))
        .then(() => {
          game.wonSoFar += o.v;
          setWin(game.wonSoFar);
          sfx('collect', i, fx.coin);
          fx.burst(tx, ty, 8);
        }),
    );
    await wait(T('hold.collectGapMs'), true);
  }
  await Promise.all(jobs);
  skip.off();
  $('#grand').classList.remove('hot');
  A.applaud(false); // the bonus song goes on right up to the map
  await bigWin(h.total, game.wonSoFar - h.total, true);
  game.stage.excite = 0;
  el.lab.textContent = 'WIN';
  const end = () => {
    reels.exitHold();
    reels.theme = resume;
    music(resume);
    game.stage.setMood(resume, true);
  };
  if (resume === 'free') await cover(end);
  else {
    await leave(end);
    A.unhost();
  }
  game.stage.pushIn(false);
}

// Whoever stands above the reels makes himself heard. In the balloon that is the burner.
function snarl() {
  if (game.stage.region.flight) burn(1);
  else if (!cry('idle', 3)) sfx('growl');
}
// Dr. Kilroy pulls the cord: the flame shoots up and the balloon climbs
export function burn(n = 1, quiet = false) {
  if (!game.stage.region?.flight) return;
  game.stage.set.pull(n);
  if (!quiet) sfx('burner', n);
}
// One place left: the lights go down, the band stops and only the drummer plays on.
export const drumRoll = (t) => {
  fx.quake = Math.max(fx.quake, 0.75 * t * t);
};
export async function oneLeft(text) {
  const [x, y] = reels.aimLast(),
    S = game.stage;
  lastPlace.on();
  say(text);
  tween(700, (t) => (S.house = 1 - 0.58 * t));
  await wait(1100);
  say1('One to go!', x, y < reels.L.y + reels.L.h / 2 ? y + reels.L.ch : y - reels.L.ch, 9, -6, 1500, 'ad');
  fx.bang('255,190,60', 0.35);
  S.impact(1);
  snarl();
  S.acts.approve(true);
  await wait(1200);
}
export function lightsUp(band) {
  const S = game.stage,
    d = S.house;
  reels.final = null;
  lastPlace.off(band);
  tween(500, (t) => (S.house = d + (1 - d) * t));
}

// Strength: before the first spin, the armour badge flies from the card to a few chests and doubles them.
async function strikeChests(list, board, add) {
  const [bx, by] = badgePos(2),
    z = Math.min(reels.L.cw, reels.L.ch) * 0.6,
    icon = SPR.factor[2];
  kick(2, 'STRENGTH!');
  say(`STRENGTH DOUBLES ${list.length > 1 ? list.length + ' CHESTS' : 'A CHEST'}!`);
  await wait(450);
  const jobs = [];
  for (const [i, q] of list.entries()) {
    const o = board.find((b) => b.c === q.c && b.r === q.r),
      [x, y] = reels.center(q.c, q.r);
    jobs.push(
      fx
        .arc(bx, by, x, y, 620, (c, px, py) => c.drawImage(icon, px - z / 2, py - z / 2, z, z))
        .then(() => {
          add(q.v - o.v);
          o.v = q.v;
          reels.pop(q.c, q.r, 1.4, 420, 'pearl.land');
          sfx('collect', 4 + i * 2, fx.coin);
          fx.burst(x, y, 20);
          say1('x2', x, y - reels.L.ch * 0.3, 7, i % 2 ? 8 : -8, 900);
        }),
    );
    await wait(260);
  }
  await Promise.all(jobs);
  await wait(650);
}

// Nothing landed on the last places: the villain pounds the reels with both fists, every chest jumps, and some come down with twice as much inside.
// Emperor Chang Wu only lifts a hand: the work is done by guards nobody sees.
export const guards = () => REGIONS[game.region].id === 'fortress';
export async function poundReels(up, board, add, name) {
  await Promise.race([game.stage.acts.up, wait(5000)]);
  await wait(150);
  if (!game.stage.region.flight) cry('roar', 4);
  await game.stage.acts.pound();
  burn(1.6);
  sfx('smash');
  fx.quake = 1.5;
  game.stage.impact(1.4);
  reels.kick = T('reel.thump') * 3.4;
  fx.puff(game.L.W * 0.5, reels.L.y + 4, 4, 1);
  for (const o of board) reels.pop(o.c, o.r, 1.12, 260, 'pearl.land');
  await wait(300);
  say(
    `${guards() ? 'CHANG WU SHAKES THE REELS' : name + (game.stage.region.flight ? ' OPENS THE BURNER' : ' POUNDS THE REELS')}! ${up.length > 1 ? up.length + ' CHESTS DOUBLE' : 'A CHEST DOUBLES'}!`,
  );
  for (const [i, q] of up.entries()) {
    const o = board.find((b) => b.c === q.c && b.r === q.r),
      [x, y] = reels.center(q.c, q.r);
    if (!o) continue;
    add(q.v - o.v);
    o.v = q.v;
    reels.pop(o.c, o.r, 1.5, 460, 'pearl.land');
    sfx('collect', 4 + i * 2, fx.coin);
    fx.burst(x, y, 24);
    fx.coins(8, x, y, 0.4);
    say1('x2', x, y - reels.L.ch * 0.3, 7, i % 2 ? 8 : -8, 1000);
    await wait(330);
  }
  await wait(450);
}

// The spins are running out, so this place's villain throws a few treasure chests onto the board. He stops when two places are left.
export async function tossChests(list, first, onLand) {
  const A = game.stage.acts,
    name = game.stage.region.card.name.join(' ').toUpperCase(),
    size = Math.min(reels.L.cw, reels.L.ch),
    jobs = [];
  skip.off();
  await Promise.race([A.up, wait(7000)]);
  if (first) {
    duck(0.35, 3500);
    sfx('gong');
    fx.bang('255,220,130', 0.5);
    bn.classList.add('mid');
    bn.style.paddingTop = reels.L.y + reels.L.h * 0.14 + 'px';
    if (!cry('roar')) sfx('laugh');
    try {
      await banner('MORE TREASURE!', '', guards() ? 'CHANG WU ORDERS MORE CHESTS!' : `${name} IS THROWING CHESTS!`);
      await wait(1100);
      await hideBanner();
    } finally {
      bn.classList.remove('mid');
      bn.style.paddingTop = '';
    }
  } else cry('idle', 3);
  say(`${guards() ? 'CHANG WU SENDS' : name + ' THROWS'} ${list.length > 1 ? list.length + ' TREASURE CHESTS' : 'A TREASURE CHEST'}!`);
  for (const [i, o] of list.entries()) {
    const [x, y] = reels.center(o.c, o.r),
      from = () =>
        guards()
          ? [x < game.L.W / 2 ? -size * 0.7 : game.L.W + size * 0.7, reels.L.y - size * 0.9]
          : A.palm() || [game.L.W / 2, reels.L.y - size * 0.6];
    A.side = x < game.L.W / 2 ? 'r' : 'l';
    if (REGIONS[game.region].skins.emperor === 'sinister') A.side = 'r';
    const held = {
      x: 0,
      y: 0,
      t: 0,
      draw: (c, a, b, t) => {
        const [px, py] = from();
        held.t = Math.min(1, held.t + (A.name !== 'host' || A.toss[A.side] > 0.3 ? 0.08 : 0));
        if (!held.t) return;
        reels.item(c, o, px, py, size * 0.62 * held.t, false);
      },
    };
    fx.fly.add(held);
    sfx('whoosh');
    await A.throwOne(i < list.length - 1);
    const [hx, hy] = from();
    fx.fly.delete(held);
    sfx('whoosh');
    jobs.push(
      fx
        .arc(
          hx,
          hy,
          x,
          y,
          T('hold.throwMs'),
          (c, px, py, t) => reels.item(c, o, px, py, size * (0.62 + 0.75 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.1))), false),
          [0.3, 0.1, 0.8, 0.9],
        )
        .then(() => {
          sfx('smash');
          fx.quake = 0.8;
          fx.burst(x, y, 26);
          fx.puff(x, y + size * 0.3, 3, 0.7);
          onLand(o);
          return reels.drop(o);
        }),
    );
    await wait(i < list.length - 1 ? 1050 : 0);
  }
  await Promise.all(jobs);
  await wait(350);
}

async function grandCelebration() {
  music('grand');
  game.net.send({ t: 'grand', id: game.playing.id });
  $('#grand').classList.add('hot');
  sfx('bell');
  sfx('gong');
  burn(2);
  fx.bang('255,255,255', 1);
  game.stage.gesture(true);
  fx.fountain = 3;
  const s =
    dragonFree() &&
    game.stage.dragonStrike(() => {
      sfx('roar');
    });
  await banner('GRAND JACKPOT!', game.server?.prize || '', '', true, true);
  await s;
  for (let i = 0; i < 4; i++) {
    sfx('big');
    await wait(1200);
  }
  fx.fountain = 0;
  if (s) game.stage.dragonReturn();
  await hideBanner();
}

// Whoever stands there is glad; Dr. Kilroy needs a moment longer to get his glass out and have a look
function wonder() {
  if (game.stage.search()) return wait(650);
  game.stage.gesture(true);
}

export async function freeGames(f) {
  const more = f.extra || 0;
  skip.off();
  duck(0.1, 2500);
  sfx('gong');
  game.stage.setMood('free');
  reels.hl = {
    cells: new Set([1, 2, 3].flatMap((c) => [0, 1, 2].filter((r) => game.playing.base.grid[c][r].s === 'gate').map((r) => c + ',' + r))),
    lines: [],
    t0: reels.time,
  };
  await wonder();
  await wait(1400);
  await cover(async () => {
    reels.hl = null;
    reels.theme = 'free';
    reels.useGiant = true;
    reels.giant.setRest([{ s: 'emperor' }]);
    music('free');
    game.stage.acts.lurk();
    await banner(
      `${6 + more} FREE GAMES`,
      '',
      `The middle reels join into one giant symbol.${more ? ` Speed adds ${more} free game${more > 1 ? 's' : ''}!` : ''}`,
      true,
    );
  });
  await hideBanner();
  if (more) kick(1, `+${more} FREE GAME${more > 1 ? 'S' : ''}!`);
  let left = 6 + more,
    n = 0;
  el.lab.textContent = 'FEATURE WIN';
  game.stage.acts.host();
  await Promise.race([game.stage.acts.up, wait(5000)]); // the villain stays in front for all the free games
  for (const s of f.spins) {
    skip.off();
    left--;
    n++;
    say(`FREE GAME ${n}  -  ${left} LEFT`);
    game.stage.excite = 0.8;
    burn(0.7);
    await reels.spin(s.grid, true, land);
    fx.burst(game.L.W / 2, reels.L.y + reels.L.h / 2, 30, 'ice');
    game.stage.impact(0.8);
    await lineWins(s);
    if (s.hold) await holdFeature(s.hold, 'free');
    if (s.more) {
      left += s.more;
      sfx('big');
      await banner(`+${s.more} FREE GAMES`);
      await wait(900);
      await hideBanner();
    }
    skip.off();
    await wait(s.win ? 500 : 200, true);
    reels.hl = null;
  }
  skip.off();
  game.stage.excite = 0;
  sfx('award');
  fx.fountain = 1.5;
  game.stage.set.crash?.();
  game.stage.acts.applaud();
  low(true);
  await banner('FREE GAMES WIN', '0', '', true);
  await countUp(
    0,
    f.total,
    (n) => {
      bn.children[1].textContent = comma(n);
    },
    betX(f.total),
  );
  await wait(1800, true);
  fx.fountain = 0;
  await hideBanner();
  low(false);
  game.stage.acts.applaud(false);
  el.lab.textContent = 'WIN';
  await leave(() => {
    reels.useGiant = false;
    reels.theme = 'base';
    reels.hl = null;
    game.stage.setMood('base', true);
    music('base');
  });
  game.stage.acts.unhost();
}

// The celebration: the wheel gives the free spins, the reels run with their giant symbol, and what they win goes on the ticket.
export async function celebrate(p) {
  skip.off();
  const cover = document.createElement('div');
  cover.id = 'dawn';
  document.body.append(cover);
  await tween(700, (t) => {
    cover.style.opacity = t;
  });
  let party = true;
  try {
    document.body.classList.remove('story');
    await Promise.all([
      enterParty(),
      banner('THE DRAGON IS FREE!', '', 'Outside, the celebration has begun. One last grab for studs!', true).then(() => wait(1800)),
    ]);
    music('free');
    sfx('roar');
    await hideBanner();
    await tween(900, (t) => {
      cover.style.opacity = 1 - t;
    });
    cover.remove();
    (async () => {
      while (party) {
        fx.burst(game.L.W * (0.08 + 0.84 * Math.random()), game.L.H * (0.05 + 0.25 * Math.random()), 30);
        await wait(900 + 900 * Math.random());
      }
    })(); // golden fireworks
    game.stage.acts.host();
    await Promise.race([game.stage.acts.up, wait(3000)]);
    game.stage.gesture(true);
    bubble('*One last spin of the wheel, everybody!*', game.L.W * 0.5, Math.max(game.L.u * 12, game.L.H * 0.12), 2600);
    say('PRESS SPIN TO TURN THE WHEEL!');
    await wait(2300, true);
    skip.off();
    const q = { i: p.i, list: p.list, say: ['Free Spins!', 'Free Spins!'] },
      w = showWheel(fx, q, wheelTools),
      { x, y, R } = w;
    await w.ready;
    const u = game.L.u;
    if (game.L.H > game.L.W) say1('Press Spin!', x, y + R * 1.05 + u * 11, 10, -5, 2e9, 'ad wheelcall');
    else say1('Press Spin!', (x - R * 1.05) / 2, y, Math.min(9, (x - R) / u / 5), -5, 2e9, 'ad wheelcall');
    for (let i = 0; i < 100 && !skip.active; i++) await wait(100);
    skip.off();
    noCall();
    await runWheel(fx, q, wheelTools);
    skip.off();
    document.querySelectorAll('.comic').forEach((e) => e.remove()); // somebody presses, or it turns by itself after ten seconds
    let left = p.spins.length,
      n = 0;
    const from = game.wonSoFar;
    reels.theme = 'base';
    reels.useGiant = true;
    reels.giant.setRest([{ s: 'dragon' }]);
    el.lab.textContent = 'EXTRA STUDS';
    game.wonSoFar = 0;
    setWin(0);
    for (const s of p.spins) {
      skip.off();
      left--;
      n++;
      say(`CELEBRATION SPIN ${n}  -  ${left} LEFT`);
      game.stage.excite = 0.8;
      await reels.spin(s.grid, true, land);
      fx.burst(game.L.W / 2, reels.L.y + reels.L.h / 2, 30);
      game.stage.impact(0.8);
      if (s.giant === 'dragon') sfx('growl');
      await lineWins(s);
      skip.off();
      await wait(s.win ? 450 : 200, true);
      reels.hl = null;
    }
    skip.off();
    game.stage.excite = 2;
    sfx('award');
    fx.fountain = 2;
    game.stage.acts.applaud();
    low(true);
    await banner('CELEBRATION WIN', '0', '', true);
    await countUp(
      0,
      p.total,
      (k) => {
        bn.children[1].textContent = comma(k);
      },
      betX(p.total),
    );
    await wait(1800, true);
    fx.fountain = 0;
    await hideBanner();
    low(false);
    game.stage.acts.applaud(false);
    game.wonSoFar = from + p.total;
    setWin(game.wonSoFar);
    say('WHAT AN EXPEDITION!');
  } finally {
    party = false;
    cover.remove();
    noCall();
    fx.fountain = 0;
    game.stage.excite = 0;
    el.lab.textContent = 'WIN';
    reels.useGiant = false;
    reels.theme = 'base';
    reels.hl = null;
    settle();
  }
}
