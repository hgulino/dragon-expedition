// The idle show's comic strip: the story so far, how the game works, and what to avoid. Three pages of four panels, made from the game's own pictures.
import { REGIONS, STUDS } from './regions.js';
import { NAMES } from './story.js';
import { SPR } from './sprites.js';
import { T, comma, asset } from './core.js';

const low = (t) => t.toLowerCase().replace(/(^|[\s-])\w/g, (c) => c.toUpperCase()),
  make = (tag, cls = '', text = '') => {
    const e = document.createElement(tag);
    e.className = cls;
    e.textContent = text;
    return e;
  };
const POP = 'cubic-bezier(.3,0,.3,1.6)',
  OUT = 'cubic-bezier(.2,.7,.3,1)',
  DROP = 'cubic-bezier(.5,0,.9,.6)';

// One panel's drawing: x and y are parts of its width and height, sizes are parts of the smaller side.
function artist(box) {
  const w = box.clientWidth,
    h = box.clientHeight,
    m = Math.min(h, w * 0.6);
  const put = (e, x, y, s, ratio = 1) => {
    e.style.cssText += `left:${x * w - (s * m * ratio) / 2}px;top:${y * h - (s * m) / 2}px;width:${s * m * ratio}px;height:${s * m}px`;
    box.append(e);
    return e;
  };
  const A = {
    w,
    h,
    m,
    box,
    pic: (name, x, y, s) => {
      const e = make('img');
      e.alt = '';
      e.src = asset(name.startsWith('/') ? name : `/art/menu/${name}.webp`);
      return put(e, x, y, s);
    },
    stud: (v, x, y, s) => {
      const c = make('canvas'),
        a = SPR['stud' + v].still;
      c.width = c.height = 128;
      c.getContext('2d').drawImage(a, 0, 0, 128, 128);
      return put(c, x, y, s);
    },
    text: (t, x, y, s, cls = '') => {
      const e = make('b', cls, t);
      e.style.cssText = `left:${x * w}px;top:${y * h}px;font-size:${s * m}px`;
      box.append(e);
      return e;
    },
    // from: how it starts, compared with where it stands
    come: (e, from, at = 0, ms = 420, ease = POP) => {
      e.animate(
        [
          { opacity: 0, ...from },
          { opacity: 1, transform: 'none' },
        ],
        { duration: ms, delay: at, easing: ease, fill: 'backwards' },
      );
      return e;
    },
    pop: (e, at = 0) => A.come(e, { transform: 'scale(.2)' }, at, 340),
    go: (e, frames, at, ms, ease = 'ease-in-out') => {
      e.animate(frames, { duration: ms, delay: at, easing: ease, fill: 'both' });
      return e;
    },
    bob: (e, k = 1) => {
      e.animate([{ translate: '0 0' }, { translate: `0 ${-0.035 * m * k}px` }, { translate: '0 0' }], {
        duration: 1500 + 300 * k,
        iterations: Infinity,
        easing: 'ease-in-out',
      });
      return e;
    },
  };
  return A;
}
const loots = (A, y, s, found, at = 300) =>
  [0, 1, 2, 3, 4, 5].map((i) => {
    const e = A.pic('loot' + i, 0.13 + 0.148 * i, y, s);
    if (i >= found) e.classList.add('ghost');
    return A.pop(e, at + i * 110);
  });
function ticket(A, x, y, s) {
  const e = make('div', 'tik');
  e.innerHTML = '<i>TICKET</i><u>\u2605 \u2605 \u2605</u>';
  const o = s * A.m;
  e.style.cssText = `left:${x * A.w - o * 0.8}px;top:${y * A.h - o * 0.45}px;width:${o * 1.6}px;height:${o * 0.9}px;font-size:${o * 0.3}px`;
  A.box.append(e);
  return e;
}

// Every panel: where it plays, what the caption says, and the drawing.
function pages({ stop, found, going, s, prize }) {
  const purse = s.wheel?.length ? Math.max(...s.wheel) : s.startingCredits,
    R = REGIONS[stop],
    wins = s.prizeGone || s.prizeMode === 'jackpot' ? '' : ` The most studs win the ${s.prize}!`,
    grand = s.prizeMode !== 'ticket' && !s.prizeGone;
  return [
    [
      'THE STORY SO FAR',
      [
        'jungle',
        "Dr. Kilroy has found Marco Polo's map. It leads to the Golden Dragon!",
        (A) => {
          A.bob(A.come(A.pic('0-explorer', 0.26, 0.54, 0.8), { transform: `translateX(${-A.w * 0.4}px)` }));
          A.bob(A.come(A.pic('5-helmet', 0.7, 0.5, 0.82), { transform: 'scale(.1) rotate(-200deg)' }, 450, 620), 1.6);
        },
      ],
      [
        'everest',
        'Johnny Thunder and Pippin Reed set off to find six lost treasures.',
        (A) => {
          A.bob(A.come(A.pic('4-explorer', 0.3, 0.6, 0.7), { transform: `translateY(${A.h}px)` }));
          A.bob(A.come(A.pic('1-explorer', 0.7, 0.6, 0.7), { transform: `translateY(${A.h}px)` }, 200), 1.5);
          A.go(
            A.pic('3-shield', 0.5, 0.2, 0.42),
            [
              { transform: `translate(${-A.w * 0.75}px,${A.h * 0.1}px) rotate(-6deg)` },
              { transform: 'translate(0,0) rotate(4deg)' },
              { transform: `translate(${A.w * 0.75}px,${-A.h * 0.06}px) rotate(-6deg)` },
            ],
            300,
            3000,
            'linear',
          );
        },
      ],
      [
        'fortress',
        'But Lord Sinister and Emperor Chang Wu want every one of them.',
        (A) => {
          A.bob(A.come(A.pic('1-emperor', 0.2, 0.42, 0.72), { transform: `translateX(${-A.w * 0.4}px)` }));
          A.bob(A.come(A.pic('5-emperor', 0.8, 0.42, 0.72), { transform: `translateX(${A.w * 0.4}px)` }, 200), 1.6);
          [0, 1, 2, 3, 4, 5].forEach((i) => A.pop(A.pic('loot' + i, 0.25 + 0.1 * i, 0.84, 0.25), 700 + 90 * i));
        },
      ],
      [
        R.id,
        going
          ? `${found} of 6 treasures found. Next: the ${low(R.loot.name)}, guarded by ${stop === 2 ? 'the ' : ''}${NAMES[R.skins.emperor]}. Carry on from here!`
          : `The first stop is ${low(R.name).replace("'S", "'s")}. ${NAMES[R.skins.emperor]} guards the ${low(R.loot.name)}.`,
        (A) => {
          A.bob(A.come(A.pic(stop + '-emperor', 0.5, 0.36, 0.66), { transform: `translateY(${-A.h}px)` }, 0, 520));
          const e = loots(A, 0.84, 0.27, found, 400)[stop];
          if (e) e.animate([{ scale: 1 }, { scale: 1.45 }, { scale: 1 }], { duration: 900, delay: 1300, iterations: Infinity });
        },
      ],
    ],
    [
      'HOW IT WORKS',
      [
        'reels',
        s.wheel?.length
          ? 'Turn the wheel for your studs. Then pick a bet and spin: three alike from the left win!'
          : 'Pick a bet and spin. Three alike from the left win!',
        (A) => {
          const land = ['explorer', 'explorer', 'explorer', 'K', 'shield'],
            any = ['A', 'sword', 'Q', 'helmet', 'J', 'emperor'],
            c = Math.min(A.w * 0.19, A.h * 0.8);
          land.forEach((n, i) => {
            const col = make('div', 'col');
            col.style.cssText = `left:${A.w / 2 + (i - 2.5) * c}px;top:${A.h / 2 - c / 2}px;width:${c}px;height:${c}px`;
            A.box.append(col);
            const strip = make('div');
            col.append(strip);
            const list = [n, ...Array.from({ length: 8 + i * 3 }, (_, k) => any[(k * 5 + i) % 6])];
            for (const q of list) {
              const e = make('img');
              e.src = asset(`/art/menu/${stop}-${q}.webp`);
              e.alt = '';
              e.style.height = e.style.width = c + 'px';
              strip.append(e);
            }
            A.go(
              strip,
              [{ transform: `translateY(${-(list.length - 1) * c}px)` }, { transform: 'none' }],
              250,
              900 + i * 260,
              'cubic-bezier(.3,.2,.3,1.06)',
            );
            if (i < 3)
              col.animate(
                [{ boxShadow: 'inset 0 0 0 0 #ffe27a' }, { boxShadow: `inset 0 0 0 ${c * 0.05}px #ffe27a`, background: '#a3171d' }],
                { duration: 260, delay: 2350, fill: 'forwards' },
              );
          });
          A.pop(A.text('WIN!', 0.79, 0.5, 0.4, 'big'), 2450);
        },
      ],
      [
        'reels',
        `6 treasure chests start Hold & Spin. Each new chest gives you 3 more tries.${grand ? ' Fill all 15 for the GRAND!' : ''}`,
        (A) => {
          const c = Math.min(A.w * 0.185, A.h * 0.31),
            first = [1, 3, 6, 8, 10, 14],
            order = [...first, 0, 12, 7, 4, 11, 2, 9, 5, 13];
          for (let i = 0; i < 15; i++) {
            const q = make('div', 'cell');
            q.style.cssText = `left:${A.w / 2 + ((i % 5) - 2.5) * c}px;top:${A.h / 2 + (Math.floor(i / 5) - 1.5) * c}px;width:${c}px;height:${c}px`;
            A.box.append(q);
          }
          order.forEach((n, k) => {
            const e = make('img');
            e.src = asset(`/art/menu/${stop}-orb.webp`);
            e.alt = '';
            e.style.cssText = `left:${A.w / 2 + ((n % 5) - 2.5) * c}px;top:${A.h / 2 + (Math.floor(n / 5) - 1.5) * c}px;width:${c}px;height:${c}px`;
            A.box.append(e);
            A.come(e, { transform: `translateY(${-A.h}px)` }, k < 6 ? 200 + k * 120 : 1300 + (k - 6) * 170, 300, OUT);
          });
        },
      ],
      [
        R.id,
        '3 BONUS gems start the Free Games with giant reels.',
        (A) => {
          [0.2, 0.5, 0.8].forEach((x, i) => {
            for (const e of [A.pic(stop + '-gate', x, 0.44, 0.56), A.text('BONUS', x, 0.8, 0.17)])
              A.go(
                e,
                [
                  { opacity: 0, transform: 'scale(2.6)' },
                  { opacity: 1, transform: 'none', offset: 0.14 },
                  { opacity: 1, transform: 'none', offset: 0.75 },
                  { opacity: 0, transform: 'scale(.3)' },
                ],
                200 + i * 330,
                2100 - i * 330,
                'ease-in',
              );
          });
          A.pop(A.pic(stop + '-explorer', 0.5, 0.5, 1), 2150);
        },
      ],
      [
        'fortress',
        `Every bonus wins a treasure. Win all six and scan your ticket.${wins}`,
        (A) => {
          loots(A, 0.2, 0.27, 6, 150);
          A.come(ticket(A, prize ? 0.28 : 0.5, 0.66, 0.5), { transform: 'scale(.1) rotate(-160deg)' }, 1000, 520);
          if (prize) A.bob(A.come(A.pic(prize, 0.72, 0.65, 0.66), { transform: 'scale(.1)' }, 1400, 520));
        },
      ],
    ],
    [
      'WATCH OUT!',
      [
        'junchi',
        "Don't run out of studs! The explorers fall apart and there is no ticket.",
        (A) =>
          ['4-explorer', '0-explorer', '1-explorer'].forEach((n, i) => {
            const x = [0.5, 0.2, 0.8][i],
              at = 1100 + [700, 0, 350][i];
            [0, 1, 2, 3, 4, 5].forEach((k) => {
              const e = A.pic(n, x, 0.5, 0.66),
                a = (k % 2) * 50,
                b = Math.floor(k / 2) * 33.4,
                d = k % 2 ? 1 : -1;
              e.style.clipPath = `inset(${b}% ${50 - a}% ${66.6 - b}% ${a}%)`;
              A.go(
                e,
                [
                  { transform: 'none' },
                  {
                    transform: `translate(${d * A.m * (0.1 + 0.03 * k)}px,${-A.h * (0.3 - 0.04 * k)}px) rotate(${d * 60}deg)`,
                    offset: 0.35,
                    easing: DROP,
                  },
                  {
                    transform: `translate(${d * A.m * (0.03 + 0.045 * k)}px,${A.h * [0.74, 0.7, 0.47, 0.5, 0.26, 0.22][k] - A.m * 0.05}px) rotate(${d * (250 + 23 * k)}deg)`,
                  },
                ],
                at,
                1200,
                OUT,
              );
            });
          }),
      ],
      [
        'reels',
        'Big bets win more, but they can empty your purse in no time.',
        (A) => {
          const t = A.text(comma(purse), 0.5, 0.78, 0.26, 'big'),
            t0 = performance.now();
          (function count() {
            if (!t.isConnected) return;
            const k = Math.max(0, Math.min(1, (performance.now() - t0 - 500) / 2300));
            t.textContent = comma(Math.round((purse * (1 - k)) / 1000) * 1000);
            t.style.color = k > 0.7 ? '#ff5a3a' : '';
            if (k < 1) requestAnimationFrame(count);
          })();
          for (let i = 0; i < 12; i++) {
            const e = A.stud(STUDS[3].v, 0.3 + 0.036 * i, 0.36 + 0.05 * (i % 3), 0.32),
              d = i % 2 ? 1 : -1;
            A.go(
              e,
              [
                { transform: 'none' },
                { transform: `translate(${d * A.w * 0.3}px,${-A.h * 0.35}px)`, offset: 0.4 },
                { transform: `translate(${d * A.w * 0.7}px,${A.h}px) rotate(${d * 300}deg)` },
              ],
              500 + i * 180,
              900,
            );
          }
        },
      ],
      [
        'yeti',
        'NEW GAME throws this expedition away. Six treasures, gone!',
        (A) => {
          const e = loots(A, 0.27, 0.27, 6, 50),
            b = make('div', 'key', 'NEW GAME');
          b.style.cssText = `left:${A.w / 2 - A.m * 0.5}px;top:${A.h * 0.6}px;width:${A.m}px;height:${A.m * 0.3}px;font-size:${A.m * 0.15}px`;
          A.box.append(b);
          A.go(b, [{ transform: 'none' }, { transform: 'scale(.88)', filter: 'brightness(1.8)' }, { transform: 'none' }], 1300, 320);
          e.forEach((q, i) =>
            A.go(
              q,
              [
                { transform: 'none', opacity: 1 },
                { transform: `translateY(${A.h}px) rotate(200deg)`, opacity: 0 },
              ],
              1600 + i * 90,
              600,
              DROP,
            ),
          );
        },
      ],
      [
        'palace',
        'Scan your own ticket! It belongs to the first phone that scans it.',
        (A) => {
          A.come(A.pic('1-emperor', 0.76, 0.5, 0.8), { transform: `translateX(${A.w * 0.5}px)` }, 1000, 700, OUT);
          const t = ticket(A, 0.3, 0.5, 0.52);
          A.go(
            t,
            [
              { transform: 'scale(.1)' },
              { transform: 'none', offset: 0.12 },
              { transform: 'none', offset: 0.6 },
              { transform: `translateX(${A.w * 0.26}px) rotate(9deg)` },
            ],
            100,
            2700,
          );
        },
      ],
    ],
  ];
}

// o: { stop, found, going, s: server state, prize: picture or null, sfx, on() }. Takes itself off the screen as soon as on() says no.
export async function runFilm(o) {
  const root = make('div');
  root.id = 'film';
  const head = make('h1', 'comic ad'),
    grid = make('div', 'pan');
  root.append(head, grid);
  document.body.append(root);
  {
    const f = document.querySelector('#legal').getBoundingClientRect();
    root.style.bottom = Math.max(0, innerHeight - f.top) + 'px';
  }
  let live = true;
  const on = () => live && o.on(),
    pause = (ms) =>
      new Promise((done) => {
        const end = performance.now() + ms,
          look = () => (!on() || performance.now() >= end ? done() : setTimeout(look, 60));
        look();
      });
  root.addEventListener('pointerdown', () => {
    live = false;
  });
  const title = (t) => {
    head.replaceChildren(
      ...[0, 1].map(() => {
        const q = make('i');
        [...t].forEach((ch) => q.append(make('span', '', ch === ' ' ? '\u00a0' : ch)));
        return q;
      }),
    );
    head.animate(
      [
        { transform: 'scale(.3) rotate(-7deg)', opacity: 0 },
        { transform: 'rotate(-2deg)', opacity: 1 },
      ],
      { duration: 420, easing: POP, fill: 'forwards' },
    );
  };
  try {
    const all = pages(o),
      ms = T('film.panelMs');
    await Promise.all(
      [...new Set(all.flatMap((p) => p.slice(1).map((q) => q[0])).filter((n) => n !== 'reels'))].map((n) => {
        const im = new Image();
        im.src = asset(`/art/bg/${n}.webp`);
        return im.decode().catch(() => {});
      }),
    );
    for (const [name, ...panels] of all) {
      if (!on()) return;
      grid.replaceChildren();
      title(name);
      o.sfx('paper');
      await pause(500);
      const boxes = panels.map(() => {
        const e = make('section'),
          art = make('div', 'art');
        e.append(art, make('p'));
        grid.append(e);
        return e;
      });
      for (const [i, [bg, words, draw]] of panels.entries()) {
        if (!on()) return;
        const e = boxes[i],
          art = e.firstChild;
        art.classList.add(bg === 'reels' ? 'reels' : 'land');
        art.classList.toggle('round', bg === 'junchi');
        if (bg !== 'reels') art.style.setProperty('--bg', `url(${asset(`/art/bg/${bg}.webp`)})`);
        e.lastChild.textContent = words;
        boxes[i - 1]?.classList.remove('now');
        e.classList.add('on', 'now');
        e.animate(
          [
            { transform: `scale(.7) rotate(${i % 2 ? 4 : -4}deg)`, opacity: 0 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: 360, easing: POP },
        );
        o.sfx('stamp');
        draw(artist(art));
        await pause(ms);
      }
      await pause(900);
    }
    if (!on()) return;
    grid.replaceChildren();
    root.classList.add('end');
    title('YOUR TURN!');
    o.sfx('whoosh');
    const e = make('div', 'last');
    for (const n of ['0-explorer', '4-explorer', '1-explorer']) {
      const im = make('img');
      im.src = asset(`/art/menu/${n}.webp`);
      im.alt = '';
      e.append(im);
    }
    grid.append(e, make('p', '', "Tap the button deck to play. It's free!"));
    [...e.children].forEach((im, i) =>
      im.animate([{ transform: 'translateY(60vh)' }, { transform: 'none' }], {
        duration: 480,
        delay: i * 130,
        easing: POP,
        fill: 'backwards',
      }),
    );
    await pause(3600);
  } finally {
    if (on()) await root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300 }).finished;
    root.remove();
  }
}
