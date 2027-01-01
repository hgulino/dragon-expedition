// Big words: the banner, comic-book sounds and speech balloons.
import { $, T, tween } from './core.js';
import { game } from './shared.js';
import { picOk } from './signs.js';

// Comic-book words that jump off the screen at a spot.
// what someone says in the finale, in a comic's white balloon; (X, Y) is just over their head
export const bubble = (text, X, Y, ms) => {
  for (const o of document.querySelectorAll('.bubble')) {
    o.classList.add('out');
    setTimeout(() => o.remove(), 160);
  }
  const e = document.createElement('div'),
    p = document.createElement('span');
  e.className = 'bubble';
  // comic lettering: only the word "I" gets the I with bars, and what is *shouted* stands in bold italic
  for (const [i, t] of text.toLowerCase().replace(/\bi\b/g, 'I').split('*').entries()) {
    if (!t) continue;
    const s = document.createElement(i % 2 ? 'b' : 'i');
    s.textContent = t;
    p.append(s);
  }
  e.append(p);
  e.style.cssText = `font-size:${game.L.u * 2.5}px;max-width:${Math.min(game.L.W * 0.4, game.L.u * 38)}px;animation:none`;
  document.body.append(e);
  {
    const r = document.createRange(),
      z = game.L.u * 2.5;
    r.selectNodeContents(p);
    const { width: a, height: b } = r.getBoundingClientRect(),
      px = a * 0.17 + z * 0.4,
      py = b * 0.17 + z * 0.4;
    e.style.maxWidth = 'none';
    Object.assign(p.style, { boxSizing: 'content-box', width: a + 2 + 'px', padding: `${py}px ${px}px` });
    e.style.animation = '';
  } /* an oval that just fits around its own words */
  const w = e.offsetWidth,
    x = Math.max(w / 2 + 6, Math.min(game.L.W - w / 2 - 6, X));
  e.style.left = x + 'px';
  e.style.top = Math.max(e.offsetHeight + (game.film ? game.film.top - game.L.u * 2 : game.L.u * 3), Y) + 'px';
  e.style.setProperty('--tail', Math.max(16, Math.min(84, 50 + ((X - x) / w) * 100)) + '%');
  setTimeout(() => e.classList.add('out'), ms - 180);
  setTimeout(() => e.remove(), ms);
};
// What somebody is thinking of: a picture in the same balloon, with little bubbles down to his head. wide: of the picture, in hundredths of the screen's short side
export const thought = (pic, X, Y, ms, wide = 15) => {
  for (const o of document.querySelectorAll('.bubble')) o.remove();
  const e = document.createElement('div'),
    p = document.createElement('span'),
    c = document.createElement('canvas'),
    u = game.L.u;
  e.className = 'bubble think';
  c.width = pic.width;
  c.height = pic.height;
  c.getContext('2d').drawImage(pic, 0, 0);
  c.style.width = u * wide + 'px';
  p.append(c);
  e.append(p);
  e.style.fontSize = u * 2.5 + 'px';
  document.body.append(e);
  const w = e.offsetWidth,
    x = Math.max(w / 2 + 6, Math.min(game.L.W - w / 2 - 6, X));
  e.style.left = x + 'px';
  e.style.top = Math.max(e.offsetHeight + (game.film ? game.film.top - u * 2 : u * 3), Y) + 'px';
  setTimeout(() => e.classList.add('out'), ms - 180);
  setTimeout(() => e.remove(), ms);
};
export const say1 = (text, X, Y, size, tilt, ms, cls = '') => {
  const e = document.createElement('div');
  e.className = 'comic ' + cls;
  for (const layer of [0, 1]) {
    const q = document.createElement('i');
    [...text].forEach((ch, i) => {
      const s = document.createElement('span');
      s.textContent = ch === ' ' ? '\u00a0' : ch;
      s.style.setProperty('--i', i);
      s.style.fontSize = 0.8 + (0.5 * i) / text.length + 'em';
      q.append(s);
    });
    e.append(q);
  }
  e.style.cssText = `left:${X}px;top:${Y}px;font-size:${size * game.L.u}px;--tilt:${tilt}deg`;
  document.body.append(e);
  const w = e.offsetWidth;
  e.style.left = Math.max(w / 2 + 6, Math.min(game.L.W - w / 2 - 6, X)) + 'px';
  setTimeout(() => e.remove(), ms);
};
// While the boulder is loose, as in the story of set 7418. The first bounce rumbles.

export function comic(x, y) {
  if (!game.words++) say1('RRRUMBLE!', Math.max(x, game.L.W * 0.3), y - game.L.u * 6, 7, -5, 1300);
  else if (game.words % 2 === 0) say1('BONK!', x, y - game.L.u * 3, 4.6, game.words % 4 ? 10 : -10, 700, 'w');
}

export const bn = $('#banner');
// Big words arrive letter by letter, each with its own bounce, then ride a slow wave.
const adCase = (t) => (t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s+-])([a-z])/g, (m, a, b) => a + b.toUpperCase()) : t); // the ad has capitals only at the start of a word
function letters(box, text) {
  // glow, outlines and faces are three layers, so no letter's outline lies over its neighbour
  box.replaceChildren(
    ...(text ? ['gl', 'ol', 'fl'] : []).map((layer) => {
      let n = 0;
      const q = document.createElement('div');
      q.className = layer;
      if (layer !== 'gl') q.setAttribute('aria-hidden', 'true');
      q.append(
        ...text.split(' ').flatMap((w, j) => {
          const e = document.createElement('span');
          e.className = 'wd';
          for (const ch of w) {
            const s = document.createElement('span');
            s.textContent = ch;
            s.style.setProperty('--d', n++ * T('banner.letterMs') + 'ms');
            e.append(s);
          }
          return j ? [' ', e] : [e];
        }),
      );
      return q;
    }),
  );
}
export async function banner(title, sub = '', note = '', dark = false, pic = false, extra = null) {
  bn.classList.toggle('ext', !!extra);
  if (extra) bn.lastElementChild.replaceChildren(extra);
  bn.classList.toggle('pic', pic && picOk);
  bn.classList.toggle('logo', title === 'LOGO');
  letters(bn.children[0], title === 'LOGO' ? 'Johnny Thunder is back in...' : adCase(title));
  bn.classList.toggle('stack', title.startsWith('THRILLS'));
  bn.children[1].textContent = sub;
  bn.children[2].textContent = note;
  bn.classList.toggle('dark', dark);
  bn.style.display = 'flex';
  await tween(
    420,
    (t) => {
      bn.children[0].style.transform = `rotate(var(--tip)) skewX(var(--slant)) scale(${0.6 + 0.4 * Math.max(0, t)})`;
      bn.style.opacity = 1;
    },
    [0.3, 0, 0.3, 1.5],
  );
}
export async function hideBanner() {
  await tween(220, (t) => {
    bn.style.opacity = 1 - t;
  });
  bn.style.display = 'none';
}
