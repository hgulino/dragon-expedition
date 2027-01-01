// Plays one round from the server, from the first press to the last stud, and the hand pay that may follow it.
import { FACTORS } from './cards.js';
import { $, skip, wait, comma, T } from './core.js';
import { SPR } from './sprites.js';
import { runWheel, hideWheel, showWheel } from './wheel.js';
import { sfx, music, songHere } from './audio.js';
import { game, fx, reels } from './shared.js';
import { say1, bn } from './words.js';
import { say, setWin, countUp, put, el, badgePos, showPower, kick, pips } from './hud.js';
import { attracting, stopAttract } from './attract.js';
import { tkOn } from './signs.js';
import { outOn, riskItAll, showSaver } from './endings.js';
import { closeCommission, closeMenu } from './pages.js';
import { guardianCard, enterRegion } from './journey.js';
import { land, luck, lineWins, holdFeature, freeGames, low } from './bonus.js';

export const wheelTools = {
  sfx: (...a) => sfx(...a),
  get dpr() {
    return game.dpr;
  },
  word: (t, x, y, size, ms) => say1(t, x, y, size, -5, ms, 'ad'),
};
export const treasureWheel = (q) => {
  noCall();
  say('HOW MANY STUDS WILL YOU SET OFF WITH?');
  return runWheel(fx, q, wheelTools);
};
// A new game shows the wheel before anything else. It waits for the button; the idle show may take its place for a while.
export const noCall = () => document.querySelectorAll('.wheelcall').forEach((e) => e.remove());
export function waitingWheel() {
  const s = game.server,
    want =
      s &&
      s.spun === false &&
      s.wheel?.length &&
      !s.busy &&
      !s.ticket &&
      !s.finished &&
      !game.playing &&
      !game.waiting &&
      !game.busyLocal &&
      !game.handpay &&
      !attracting &&
      !tkOn &&
      !outOn,
    w = fx.wheel;
  if (w && !w.idle) return;
  if (w && (!want || w.W !== fx.W || w.H !== fx.H || w.q.list.join() !== s.wheel.join())) {
    if (s?.busy || game.playing || game.waiting) return;
    noCall();
    if (want) fx.wheel = null;
    else hideWheel(fx);
    return;
  }
  if (!want || w) return;
  reels.hl = null;
  game.cycle++;
  setWin(0);
  showWheel(fx, { list: s.wheel, i: 0 }, wheelTools);
  const { x, y, R } = fx.wheel,
    u = fx.u;
  if (game.L.H > game.L.W) say1('Spin the Wheel!', x, y + R * 1.05 + u * 11, 10, -5, 2e9, 'ad wheelcall');
  else {
    const X = (x - R * 1.05) / 2,
      z = Math.min(11, X / u / 2.6);
    say1('Spin the', X, y - u * z * 0.7, z, -5, 2e9, 'ad wheelcall');
    say1('Wheel!', X, y + u * z * 0.7, z * 1.15, -5, 2e9, 'ad wheelcall');
  }
}
async function playRound(r) {
  if (game.playing) {
    if (game.playing.id === r.id) return;
    return;
  }
  if (game.finished === r.id || (r.grand && game.server?.handpay)) {
    game.net.send({ t: 'done', id: r.id });
    return;
  }
  if ($('#commission').style.display === 'flex') closeCommission();
  game.playing = r;
  closeMenu();
  $('#menu').classList.add('off');
  game.cycle++;
  skip.off();
  game.wonSoFar = 0;
  setWin(0);
  game.idleSince = Infinity;
  stopAttract();
  say('GOOD LUCK!');
  music('base');
  try {
    game.shownCredits = game.server?.credits ?? game.shownCredits;
    if (r.saver) await riskItAll(r.saver);
    else showSaver();
    if (!r.wheel) songHere();
    if (!r.wheel && fx.wheel?.idle) {
      noCall(); // a demo round does not wait for the first turn of the wheel
      hideWheel(fx);
    }
    if (r.wheel) {
      await treasureWheel(r.wheel);
      skip.off();
      await countUp(0, r.total, (n) => put(el.credits, n), 5);
      if (game.region === 0 && game.server?.region === 0) await guardianCard();
    }
    if (r.base) {
      const L1 = r.luck?.grid ? r.luck : null;
      await reels.spin(L1 ? L1.grid : r.base.grid, false, land, L1);
      if (L1) await luck(L1, r.early);
      r.base.grid.forEach((col, c) =>
        col.forEach((it, row) => {
          if (it.b === undefined) return;
          const [x, y] = reels.center(c, row),
            [tx, ty] = badgePos(it.b),
            z = Math.min(reels.L.cw, reels.L.ch) * 0.5,
            icon = SPR.factor[it.b],
            i = it.b;
          delete it.b;
          sfx('whoosh');
          fx.arc(x, y, tx, ty, 650, (q, px, py) => q.drawImage(icon, px - z / 2, py - z / 2, z, z)).then(() => {
            showPower(game.server?.power);
            kick(i, FACTORS[i][0] + ' RECHARGED!');
          });
        }),
      );
      if (r.saved && r.base.win) {
        kick(0, 'LUCKY SPIN!');
        await wait(350, true);
      }
      if (r.base.extra) kick(2, '+' + comma(r.base.extra) + ' STRENGTH');
      await lineWins(r.base);
      if (r.base.hold) await holdFeature(r.base.hold, 'base', !!L1);
      if (r.free) await freeGames(r.free);
    }
  } catch (e) {
    console.error(e);
    reels.exitHold();
    game.stage.acts.applaud(false);
    low(false);
    game.stage.acts.unhost();
    reels.useGiant = false;
    fx.wall = fx.runner = fx.lift = null;
    if (game.stage.region.flight) await enterRegion(game.region, game.held);
    fx.fountain = 0;
    pips(null);
    bn.style.display = 'none';
  }
  skip.off();
  game.playing = null;
  $('#menu').classList.remove('off');
  game.finished = r.id;
  game.idleSince = performance.now();
  game.net.send({ t: 'done', id: r.id });
  if (r.base?.wins.length && !r.base.hold && !r.free) cycleLines(r.base.wins);
}
async function cycleLines(wins) {
  const me = ++game.cycle;
  for (let i = 0; me === game.cycle && !game.playing; i++) {
    const w = wins[i % wins.length];
    reels.highlight([w], [w], () => ['LINE ' + (w.line + 1), comma(w.pay)]);
    say(`LINE ${w.line + 1} PAYS ${comma(w.pay)}`);
    if (i < wins.length && i < 4) sfx('line', i);
    await wait(T('win.lineMs'));
    if (i > 40) {
      reels.hl = null;
      return;
    }
  }
}

// ---------- hand pay ----------
let hpLoop = null;
export function fillHandpay() {
  const h = game.server?.handpay;
  if (!h) return;
  $('#handpay h2').textContent = h.prize;
  $('#handpay .code b').textContent = h.code;
  $('#handpay em').textContent = h.demo ? 'DEMO - NO PRIZE' : '';
}
export function openHandpay() {
  game.handpay = true;
  fillHandpay();
  $('#handpay').style.display = 'flex';
  music('grand');
  sfx('bell');
  fx.fountain = 1.6;
  hpLoop = setInterval(() => {
    sfx('bell');
  }, 5000);
}
export function closeHandpay() {
  game.handpay = false;
  clearInterval(hpLoop);
  $('#handpay').style.display = 'none';
  fx.fountain = 0;
  music('base');
  game.idleSince = performance.now();
  setWin(0);
}
export async function playWhenFree(r) {
  game.waiting = true;
  while (game.busyLocal) {
    skip.on();
    await wait(50);
  }
  game.waiting = false;
  skip.off();
  playRound(r);
}
