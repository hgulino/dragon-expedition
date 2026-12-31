// What the server sends to be shown: the state of the game, the prize, QR codes, high scores and tickets.
import { $, tween, T, wait, comma, PHONE, asset } from './core.js';
import { qrCanvas } from './qr.js';
import { STUDS } from './regions.js';
import { sfx } from './audio.js';
import { game, fx, reels } from './shared.js';
import { attracting, stopAttract } from './attract.js';
import { drawTrail } from './layout.js';
import { showPower, put, el, say, setWin } from './hud.js';
import { openHandpay, fillHandpay, closeHandpay } from './round.js';
import { outOfStuds, showSaver } from './endings.js';
import { catchUp } from './journey.js';
import { closeMenu } from './pages.js';

// The prize itself floats off its sign to the middle of the screen, hangs there, and floats back. `slot` is the picture it stands in for.
export async function floatPrize(slot, ms, on) {
  const home = $('#grand img.prize'),
    box = (e) => {
      const b = e.getBoundingClientRect();
      return [b.left + b.width / 2, b.top + b.height / 2, b.width];
    },
    a = box(home);
  if (!a[2]) return;
  const f = document.createElement('div');
  f.className = 'float';
  f.innerHTML = '<img alt=""><s class="shine"></s>';
  f.firstChild.src = home.src;
  document.body.append(f);
  slot.style.visibility = home.style.visibility = 'hidden';
  if (slot.shine) slot.shine.style.visibility = home.shine.style.visibility = 'hidden';
  const size = home.offsetWidth;
  f.style.width = f.style.height = size + 'px';
  let q = 0,
    n = 0;
  const put = () => {
    const b = slot.offsetWidth ? [slot.offsetWidth, slot.offsetHeight] : null,
      r = slot.getBoundingClientRect(),
      to =
        b && r.width
          ? [r.left + r.width / 2, r.top + r.height / 2, Math.max(b[0], b[1])]
          : put.to || [game.L.W / 2, game.L.H * 0.45, game.L.u * 50];
    put.to = to;
    const t = performance.now() / 1000,
      k = Math.max(0, Math.min(1, q)),
      x = a[0] + (to[0] - a[0]) * q,
      y = a[1] + (to[1] - a[1]) * q - Math.sin(Math.PI * k) * game.L.u * 7 + Math.sin(t * 1.9) * game.L.u * 1.2 * k,
      z = 1 + (to[2] / size - 1) * q;
    f.style.transform = `translate(${x - size / 2}px,${y - size / 2}px) rotate(${-4 * (1 - k) + 2.5 * Math.sin(t * 1.3) * k}deg) scale(${z})`;
  };
  sfx('whoosh');
  await tween(
    T('attract.floatMs'),
    (t) => {
      q = t;
      put();
    },
    'attract.float',
  );
  const till = performance.now() + ms;
  while (on() && performance.now() < till) {
    put();
    if (++n % 40 === 1)
      fx.burst(put.to[0] + (Math.random() - 0.5) * put.to[2], put.to[1] + (Math.random() - 0.5) * put.to[2] * 0.6, 5, 'spark', 0.5);
    await wait(16);
  }
  return {
    back: async () => {
      if (on()) sfx('whoosh');
      await tween(
        on() ? T('attract.floatMs') : 260,
        (t) => {
          q = 1 - t;
          put();
        },
        [0.45, 0, 0.25, 1],
      );
      home.style.visibility = slot.style.visibility = '';
      if (slot.shine) slot.shine.style.visibility = home.shine.style.visibility = '';
      f.remove();
      fx.burst(a[0], a[1], 14);
    },
  };
}
// The picture of the prize: on the GRAND sign, in the show, at the jackpot and on the hand pay screen
export let picUrl = null,
  picOk = false;
function prizePic(url, show) {
  if (url !== picUrl) {
    picUrl = url;
    picOk = false;
    if (url) {
      const im = new Image();
      im.onload = () => {
        if (url !== picUrl) return;
        picOk = true;
        for (const e of document.querySelectorAll('img.prize')) e.src = asset(url);
        document.documentElement.style.setProperty('--pic', `url("${asset(url)}")`);
        if (game.server) showState(game.server);
      };
      im.src = asset(url);
    }
  }
  document.body.classList.toggle('haspic', !!(picOk && show));
}
export function showState(s) {
  if (attracting && game.server && game.server.bet.total !== s.bet.total) {
    stopAttract();
    game.idleSince = performance.now();
  } // somebody is at the buttons
  game.server = s;
  if (s.finished && !game.playing && game.region === 5 && game.held < 6) {
    game.held = 6;
    drawTrail();
  }
  reels.bet = s.bet.total;
  document.title = s.name;
  if (!game.playing) {
    game.shownCredits = s.credits;
    if (!game.busyLocal) showPower(s.power);
  }
  put(el.credits, s.spun === false ? '? ? ?' : game.playing ? game.shownCredits : s.credits);
  put($('#bet'), s.bet.total);
  const stud = STUDS.find((x) => x.v === s.bet.denom) || STUDS[0];
  fx.coin = 'stud' + stud.v;
  document.documentElement.style.setProperty('--stud', stud.css);
  document.documentElement.style.setProperty('--studd', stud.dark);
  for (const j of ['mini', 'minor', 'major']) {
    const b = $(`.${j} b`),
      t = comma(s.jackpots[j]);
    b.textContent = t;
    b.style.fontSize = t.length > 7 ? `calc(var(--u) * ${27 / t.length})` : ''; // long amounts shrink to fit beside him
  }
  const gb = $('#grand b');
  gb.textContent = s.sign.name;
  $('#grand i').textContent = s.sign.label;
  prizePic(s.prizeImage, !s.prizeGone || s.handpay || game.playing?.grand);
  gb.style.fontSize = `calc(var(--u) * ${Math.min(5.6, (document.body.classList.contains('haspic') ? 62 : 80) / gb.textContent.length)})`;
  if (!game.playing && !game.busyLocal)
    say(
      s.spun === false ? 'SPIN THE WHEEL FOR YOUR STUDS!' : `${s.bet.lines} LINES  x${s.bet.mult}  ${stud.name} STUDS (${comma(stud.v)})`,
    );
  if (s.handpay && !game.playing && !game.handpay) openHandpay();
  if (game.handpay) fillHandpay();
  if (!s.handpay && game.handpay) closeHandpay();
  outOfStuds(s);
  if (!game.handpay) catchUp();
  showSaver();
  showSide(s);
  showTicket(s.ticket);
}
// ---------- QR codes, high scores and tickets ----------
export const codes = (list) => {
  const d = document.createElement('div');
  d.className = 'codes' + (list.length > 1 ? ' two' : '');
  for (const [text, head, note] of list) {
    const f = document.createElement('figure'),
      c = document.createElement('figcaption'),
      s = document.createElement('small');
    c.textContent = head;
    s.textContent = note || '';
    c.append(s);
    f.append(qrCanvas(text), c);
    d.append(f);
  }
  return d;
};
// People who are not on our Wi-Fi yet need that code first.
export const withWifi = (url, head) =>
  game.server.wifi
    ? [
        [game.server.wifi.code, '1. JOIN THE WI-FI', game.server.wifi.name],
        [url, '2. ' + head],
      ]
    : [[url, head]];
export const boardList = (b) => {
  const o = document.createElement('ol');
  o.className = 'board';
  b.forEach((t, i) => {
    const li = document.createElement('li');
    for (const x of [i + 1, t.name, comma(t.value)]) {
      const e = document.createElement('span');
      e.textContent = x;
      li.append(e);
    }
    o.append(li);
  });
  return o;
};
let sideKey = '';
function showSide(s) {
  if (PHONE || !s.boards) return;
  const k = JSON.stringify([s.boards, s.playUrl, s.wifi]);
  if (k === sideKey) return;
  sideKey = k;
  const a = $('#side'),
    sec = a.firstElementChild,
    day = s.boards.day.length;
  sec.children[0].textContent = day ? 'TOP TICKETS TODAY' : 'NO TICKETS YET TODAY';
  const ol = boardList(s.boards.day);
  sec.replaceChild(ol, sec.children[1]);
  a.replaceChild(codes(withWifi(s.playUrl, 'SCAN TO PLAY')), a.lastElementChild);
}
export let tkKey = '',
  tkOn = false;
function showTicket(t) {
  if (PHONE) return;
  const k = t ? JSON.stringify([t, game.server.wifi]) : '';
  if (k === tkKey) return;
  const box = $('#ticket'),
    q = box.firstElementChild;
  tkKey = k;
  if (!t) {
    box.style.display = 'none';
    document.body.classList.remove('tick');
    tkOn = false;
    fx.fountain = 0;
    return;
  }
  stopAttract();
  closeMenu();
  game.cycle++;
  reels.hl = null;
  setWin(0);
  const at = (b) => b.findIndex((x) => x.n === t.n) + 1,
    day = at(game.server.boards.day),
    show = at(game.server.boards.show);
  q.children[0].lastElementChild.textContent = `${t.n} \u00b7 ${t.check}`;
  q.children[1].textContent = comma(t.value);
  q.children[1].style.fontSize = `calc(var(--u) * ${Math.min(13, 135 / comma(t.value).length)})`;
  q.children[2].textContent = t.practice
    ? 'PRACTICE RUN, NOT FOR THE BOARD'
    : show === 1
      ? 'HIGHEST TICKET OF THE SHOW!'
      : day
        ? `NUMBER ${day} TODAY!`
        : '';
  let c;
  if (t.saved) {
    c = document.createElement('div');
    c.className = 'codes ok';
    c.textContent = `SAVED FOR ${t.saved}`;
    if (tkOn) {
      sfx('big');
      fx.coins(50);
    }
  } else c = codes(withWifi(t.url, 'SCAN TO SAVE IT'));
  q.replaceChild(c, q.children[3]);
  const win =
    !t.practice && !game.server.prizeGone && game.server.prizeMode !== 'jackpot'
      ? `The best expedition wins the ${game.server.prize}!`
      : '';
  q.children[4].textContent = t.saved
    ? `Your phone has your ticket. ${win || 'Good luck!'}`
    : `You finished the expedition! Scan this with your phone to put your name on the board. ${win}`;
  box.style.display = 'flex';
  document.body.classList.add('tick');
  if (!tkOn) {
    sfx('big');
    fx.coins(80);
  }
  tkOn = true;
}
