// The numbers and labels around the reels: studs, win, bet, jackpots, the message line, and the card in play with its three factors.
import { FACTORS } from './cards.js';
import { $, tween, comma, T } from './core.js';
import { SPR } from './sprites.js';
import { sfx } from './audio.js';
import { fx, game, reels } from './shared.js';
import { showState } from './signs.js';
import { canvas } from './util.js';

// The card in play sits under the logo with its three factors: what each is worth now, and a ring for the spins it has left.
export const now = $('#now'),
  nowCard = now.firstElementChild,
  badges = FACTORS.map(([name]) => {
    const li = document.createElement('li');
    li.innerHTML = '<span></span><b></b>';
    li.title = name;
    now.lastElementChild.append(li);
    return li;
  });
// Where a monster is still hiding it is the adventurer's card, until intro.js turns up the other one.
export const cardUp = () => (game.foe ? SPR.card : SPR.heroCard);
export function dealCard(show = true) {
  const s = cardUp();
  nowCard.width = 260;
  nowCard.height = 400;
  const q = nowCard.getContext('2d');
  q.imageSmoothingQuality = 'high';
  q.drawImage(s, 0, 0, 260, 400);
  nowCard.style.opacity = show ? 1 : 0;
  badges.forEach((li, i) => {
    if (!li.firstElementChild.firstChild) {
      const c = canvas(128);
      c.getContext('2d').drawImage(SPR.factor[i], 0, 0);
      li.firstElementChild.append(c);
    }
  });
}
export function showPower(P) {
  now.lastElementChild.style.display = P ? '' : 'none';
  P?.forEach((p, i) => {
    const li = badges[i],
      inside = game.foe && p.foe !== undefined, // the monster's card has only just been turned up
      n = inside ? p.foe : p.now;
    li.classList.toggle('off', !n);
    li.lastElementChild.textContent = '+' + n;
    li.firstElementChild.style.setProperty('--p', inside ? 1 : p.of ? p.left / p.of : 0);
  });
}
// A factor does its work: its badge jumps and says what it did.
export function kick(i, text, quiet = false) {
  const li = badges[i],
    b = li.getBoundingClientRect(),
    e = document.createElement('div');
  li.classList.remove('zap');
  void li.offsetWidth;
  li.classList.add('zap');
  sfx(quiet ? 'brick' : 'power', i);
  fx.burst(b.left + b.height / 2, b.top + b.height / 2, 16);
  if (!text) return;
  e.className = 'pop';
  e.textContent = text;
  e.style.top = b.top + b.height / 2 + 'px';
  document.body.append(e);
  const w = e.offsetWidth,
    x = Math.max(w / 2 + 8, Math.min(game.L.W - w / 2 - 8, b.left + b.width / 2 + w * 0.35));
  tween(1500, (t) => {
    e.style.left = x + 'px';
    e.style.opacity = Math.min(1, (1 - t) * 3);
    e.style.transform = `translate(-50%,-50%) translateY(${-6 * t}vmin) scale(${Math.min(1, t * 8)})`;
  }).then(() => e.remove());
}
export const refresh = () => {
  if (game.server) showState(game.server);
};

export const badgePos = (i) => {
  const b = badges[i].getBoundingClientRect();
  return [b.left + b.height / 2, b.top + b.height / 2];
};
export const el = { credits: $('#credits'), win: $('#win'), winBox: $('#bar .w'), lab: $('#winlab'), msg: $('#msg') };
export const put = (e, n) => {
  const t = typeof n === 'string' ? n : comma(n);
  e.textContent = t;
  const most = e === el.win ? 9 : 7;
  e.style.fontSize = t.length > most ? `calc(var(--u) * ${((e === el.win ? 6 : 4.8) * (most + 0.6)) / t.length})` : '';
};
export let shownWin = 0;
export const setWin = (n) => {
  shownWin = n;
  put(el.win, n);
  el.winBox.classList.toggle('on', n > 0);
};
export const winPos = () => {
  const r = el.win.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
};
// A band of light sweeps over every picture of the prize, cut to the outline of the picture itself.
const shine = (im) => {
  const s = (im.shine ||= im.parentNode.insertBefore(Object.assign(document.createElement('s'), { className: 'shine' }), im.nextSibling));
  if (!im.offsetWidth) {
    s.style.display = 'none';
    return;
  }
  s.style.cssText = `display:block;left:${im.offsetLeft}px;top:${im.offsetTop}px;width:${im.offsetWidth}px;height:${im.offsetHeight}px;transform:${getComputedStyle(im).transform};order:${getComputedStyle(im).order};visibility:${im.style.visibility || 'inherit'}`;
};
const shiners = new ResizeObserver((L) => L.forEach((e) => shine(e.target)));
addEventListener('load', () => document.querySelectorAll('img.prize').forEach((e) => shiners.observe(e)));
export const say = (t) => {
  el.msg.textContent = t;
};
// SPINS LEFT, on the top edge of the reels. It is part of the picture, not of the page, so that a monster's hands can lie over it.
let left = null;
export function pips(n) {
  left = n;
}
export function drawPips(g) {
  if (left === null) return;
  const { u, W } = game.L,
    h = u * 5,
    y = reels.L.y - u * 3,
    r = u * 1.6,
    step = u * 4.2;
  g.save();
  g.font = `900 ${u * 2}px Label, Arial, sans-serif`;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  const tw = g.measureText('SPINS LEFT').width,
    w = u * 4.4 + tw + step * 3 - u * 0.4,
    x = (W - w) / 2;
  g.beginPath();
  g.roundRect(x, y - h / 2, w, h, h / 2);
  g.fillStyle = '#1b0206ee';
  g.fill();
  g.lineWidth = u * 0.4;
  g.strokeStyle = '#f4b93a';
  g.stroke();
  g.fillStyle = '#ffdf8a';
  g.fillText('SPINS LEFT', x + u * 1.9, y + u * 0.1);
  for (let i = 0; i < 3; i++) {
    const cx = x + u * 1.9 + tw + step * i + u * 2.9,
      on = i < left;
    g.beginPath();
    g.arc(cx, y, r, 0, 7);
    g.shadowColor = '#ffb02a';
    g.shadowBlur = on ? u * 2 * game.dpr : 0;
    g.fillStyle = on ? '#f0a51e' : '#57241a';
    g.fill();
    g.shadowBlur = 0;
    g.beginPath();
    g.arc(cx, y, r * 0.62, 0, 7);
    g.fillStyle = on ? '#ffe48a' : '#3b1410';
    g.fill();
  }
  g.restore();
}

export async function countUp(from, to, out, betX) {
  const ms = Math.min(9000, T('win.countMs') + T('win.countPerX') * betX);
  let tk = 0;
  await tween(
    ms,
    (t) => {
      out(Math.round(from + (to - from) * t));
      if (++tk % 4 === 0 && t < 1) sfx('count', t, fx.coin);
    },
    'win.countCurve',
    true,
  );
  out(to);
  sfx('countEnd', fx.coin);
}
