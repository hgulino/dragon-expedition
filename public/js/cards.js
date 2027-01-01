// The board game's villain cards, redrawn sharp from the 2003 originals: same layout, icons, numbers and black vignette.
import { asset } from './core.js';
import { canvas, clamp, rng } from './util.js';
import { mapBorder, tornPath, trace } from './parchment.js';

const W = 780,
  H = 1200;
const smooth = (v) => {
  v = clamp(v);
  return v * v * (3 - 2 * v);
};
export async function loadFonts() {
  await Promise.all(
    [
      ['CardName', 'card-name'],
      ['CardNumber', 'card-number'],
      ['Label', 'label'],
      ['Title', 'title'],
      ['Ad', 'ad'],
      ['Bubble', 'meanwhile'],
      ['Shout', 'meanwhile-shout'],
    ].map(async ([n, f]) => {
      try {
        const F = new FontFace(n, `url(${asset(`/art/fonts/${f}.ttf`)})`, { weight: '400 900' });
        await F.load();
        document.fonts.add(F);
      } catch {
        console.warn('Card font missing', f);
      }
    }),
  );
}

// distance outside a rounded rectangle, negative inside
const edge = (x, y, x0, y0, x1, y1, r) => {
  const dx = Math.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 + r,
    dy = Math.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
};
// soft blur by halving and doubling, which works in every browser
const blur = (src, steps) => {
  const step = (a, w, h) => {
    const o = canvas(w, h),
      g = o.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(a, 0, 0, w, h);
    return o;
  };
  let a = src,
    z = [];
  for (let i = 0; i < steps; i++) {
    z.push([a.width, a.height]);
    a = step(a, Math.max(1, a.width >> 1), Math.max(1, a.height >> 1));
  }
  while (z.length) a = step(a, ...z.pop());
  return a;
};

// Out-of-focus scenery behind the figure: one look per land, as on the originals.
const SCENE = {
  India: ['#5f9a3c', '#a4cc6c', '#4a7a30', '#d6dcae'],
  Himalayas: ['#6fa3c4', '#b4d2e2', '#4f7f9f', '#e6eef0'],
  China: ['#c08058', '#e6b48c', '#9a5638', '#e8c49a'],
};
function scenery(land) {
  const c = canvas(W, 760),
    g = c.getContext('2d'),
    [a, b, d, l] = SCENE[land],
    r = rng(land.length * 77),
    G = g.createLinearGradient(0, 0, 0, 760);
  G.addColorStop(0, a);
  G.addColorStop(0.55, b);
  G.addColorStop(1, a);
  g.fillStyle = G;
  g.fillRect(0, 0, W, 760);
  for (let i = 0; i < 26; i++) {
    g.globalAlpha = 0.16;
    g.fillStyle = r() < 0.5 ? b : d;
    g.beginPath();
    g.ellipse(r() * W, r() * 420, 60 + r() * 120, 40 + r() * 70, r() * 3, 0, 7);
    g.fill();
  }
  g.globalAlpha = 0.75;
  const box = (x, y, w, h, f) => {
      g.fillStyle = f;
      g.fillRect(x, y, w, h);
    },
    poly = (f, ...p) => {
      g.fillStyle = f;
      g.beginPath();
      p.forEach(([x, y]) => g.lineTo(x, y));
      g.fill();
    };
  if (land === 'India')
    for (const s of [0, 1]) {
      const x = s ? 480 : 110;
      box(x, 330, 200, 350, l);
      g.fillStyle = l;
      g.beginPath();
      g.arc(x + 100, 330, 62, Math.PI, 0);
      g.fill();
      box(x + 96, 230, 8, 50, l);
      for (const k of [0, 1, 2]) {
        box(x + 14 + k * 64, 350, 42, 84, d);
        g.fillStyle = d;
        g.beginPath();
        g.arc(x + 100, 560, 46, Math.PI, 0);
        g.fill();
        box(x + 54, 560, 92, 120, d);
      }
      box(x - 12, 450, 224, 22, d);
    }
  else {
    const roof = (x, y, w) =>
      poly(
        d,
        [x - w * 0.62, y],
        [x - w * 0.42, y - 26],
        [x - w * 0.25, y - 62],
        [x + w * 0.25, y - 62],
        [x + w * 0.42, y - 26],
        [x + w * 0.62, y],
      );
    const X = land === 'China' ? 400 : 390;
    for (const [y, w] of [
      [690, 520],
      [520, 390],
      [380, 280],
    ]) {
      box(X - w * 0.36, y - 110, w * 0.72, 110, l);
      for (let i = -2; i <= 2; i++) box(X + i * w * 0.15 - 8, y - 104, 16, 104, d);
      roof(X, y - 105, w);
    }
    if (land === 'Himalayas') {
      poly('#f2f6f8', [0, 700], [130, 330], [260, 700]);
      poly('#f2f6f8', [520, 700], [670, 300], [780, 700]);
    } else
      for (let y = 600; y < 700; y += 24)
        for (let x = ((y / 24) % 2) * 26; x < W; x += 52) {
          g.strokeStyle = d;
          g.lineWidth = 2;
          g.strokeRect(x, y, 52, 24);
        }
  }
  return blur(c, 3);
}
function paper(seed = 5) {
  const c = canvas(W, H),
    g = c.getContext('2d'),
    r = rng(seed);
  g.fillStyle = '#9c8446';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) {
    g.globalAlpha = 0.12;
    g.fillStyle = r() < 0.5 ? '#c4a862' : '#6e5a2a';
    g.beginPath();
    g.ellipse(r() * W, r() * H, 20 + r() * 110, 14 + r() * 60, r() * 3, 0, 7);
    g.fill();
  }
  const o = blur(c, 3),
    q = o.getContext('2d');
  q.lineJoin = 'round';
  for (const [x, y, dx, dy, n] of [
    [0, 735, 1, 0.1, 9],
    [W, 905, -1, 0.05, 11],
    [640, 1090, -0.6, -0.7, 8],
    [0, 980, 0.9, -0.5, 7],
    [60, 60, 0.7, 0.8, 9],
    [W, 330, -0.9, 0.5, 9],
  ]) {
    let a = x,
      b = y;
    for (const [w, k] of [
      [5, 'rgba(214,184,116,.35)'],
      [2.6, 'rgba(58,42,14,.75)'],
    ]) {
      a = x;
      b = y;
      const z = rng(Math.round(x * 3 + y) + 7);
      q.strokeStyle = k;
      q.lineWidth = w;
      q.beginPath();
      q.moveTo(a, b);
      for (let i = 0; i < n; i++) {
        a += dx * 26 + (z() - 0.5) * 30;
        b += dy * 26 + (z() - 0.5) * 34;
        q.lineTo(a, b);
      }
      q.stroke();
    }
  }
  return o;
}
// The bold black vignette, with a warm paper glow just inside it, plus a little print grain.
function finish(c) {
  const g = c.getContext('2d'),
    im = g.getImageData(0, 0, W, H),
    p = im.data,
    r = rng(99);
  for (let y = 0, i = 0; y < H; y++)
    for (let x = 0; x < W; x++, i += 4) {
      const d = edge(x, y, 112, 88, W - 112, H - 96, 70),
        k = smooth((d + 34) / 92),
        n = (r() - 0.5) * 13;
      for (let j = 0; j < 3; j++) p[i + j] = (p[i + j] + n) * (1 - k) + (6 + j * 2 + n * 0.25) * k;
    }
  g.putImageData(im, 0, 0);
}
function clip(src) {
  const o = canvas(W, H),
    g = o.getContext('2d');
  g.beginPath();
  const r = 62;
  g.moveTo(r, 0);
  g.arcTo(W, 0, W, H, r);
  g.arcTo(W, H, 0, H, r);
  g.arcTo(0, H, 0, 0, r);
  g.arcTo(0, 0, W, 0, r);
  g.clip();
  g.drawImage(src, 0, 0);
  return o;
}
const shadow = (g, b = 10, x = 5, y = 7, c = 'rgba(20,12,0,.75)') => {
  g.shadowColor = c;
  g.shadowBlur = b;
  g.shadowOffsetX = x;
  g.shadowOffsetY = y;
};

function badge(g, x, y, r, a, b, draw) {
  g.save();
  shadow(g, 12);
  g.fillStyle = b;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
  g.restore();
  g.save();
  g.translate(x, y);
  const G = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  G.addColorStop(0, a);
  G.addColorStop(0.72, a);
  G.addColorStop(1, b);
  g.fillStyle = G;
  g.beginPath();
  g.arc(0, 0, r - 2, 0, 7);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.45)';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(0, 0, r - 5, 3.3, 5.2);
  g.stroke();
  g.strokeStyle = 'rgba(0,0,0,.35)';
  g.beginPath();
  g.arc(0, 0, r - 5, 0.2, 2.1);
  g.stroke();
  g.scale(r / 53, r / 53);
  draw(g);
  g.restore();
}
const clover = (g) => {
  g.fillStyle = '#123f12';
  for (let i = 0; i < 4; i++) {
    g.save();
    g.rotate(i * 1.571 + 0.12);
    g.beginPath();
    g.moveTo(0, -3);
    g.bezierCurveTo(-9, -12, -20, -20, -17, -31);
    g.bezierCurveTo(-14, -41, -3, -40, 0, -32);
    g.bezierCurveTo(3, -40, 14, -41, 17, -31);
    g.bezierCurveTo(20, -20, 9, -12, 0, -3);
    g.fill();
    g.restore();
  }
  g.strokeStyle = '#123f12';
  g.lineWidth = 6;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(4, 24, -8, 38);
  g.stroke();
};
// a brown ball with wings, traced from the 2002 Golden Map card
const wing = (g) => {
  const fill = (col, path) => {
    g.fillStyle = col;
    g.beginPath();
    path();
    g.closePath();
    g.fill();
  };
  g.save();
  g.scale(53 / 455, 53 / 455);
  g.translate(-535, -545);
  const back = () => {
      g.moveTo(312, 362);
      g.quadraticCurveTo(310, 350, 322, 340);
      g.lineTo(636, 90);
      g.quadraticCurveTo(664, 70, 692, 80);
      g.quadraticCurveTo(700, 96, 698, 116);
      g.lineTo(380, 380);
      g.quadraticCurveTo(350, 396, 330, 388);
      g.closePath();
      g.moveTo(412, 370);
      g.lineTo(710, 132);
      g.quadraticCurveTo(728, 158, 708, 216);
      g.quadraticCurveTo(690, 266, 640, 306);
      g.lineTo(560, 372);
    },
    front = () => {
      g.moveTo(512, 368);
      g.lineTo(906, 208);
      g.quadraticCurveTo(918, 236, 912, 266);
      g.lineTo(546, 426);
      g.quadraticCurveTo(512, 438, 496, 412);
      g.quadraticCurveTo(484, 382, 512, 368);
      g.closePath();
      g.moveTo(424, 490);
      g.lineTo(914, 284);
      g.quadraticCurveTo(906, 366, 816, 418);
      g.lineTo(468, 566);
      g.quadraticCurveTo(428, 580, 408, 544);
      g.quadraticCurveTo(392, 508, 424, 490);
      g.closePath();
      g.moveTo(342, 636);
      g.lineTo(792, 432);
      g.quadraticCurveTo(816, 506, 706, 566);
      g.lineTo(512, 658);
      g.lineTo(516, 666);
      g.lineTo(692, 588);
      g.quadraticCurveTo(704, 662, 632, 718);
      g.lineTo(424, 808);
      g.quadraticCurveTo(330, 832, 292, 768);
      g.quadraticCurveTo(262, 682, 342, 636);
    };
  fill('#96502f', () => g.ellipse(462, 628, 246, 262, 0.1, 0, 7));
  g.save();
  g.translate(8, 14);
  fill('rgba(30,14,2,.55)', back);
  g.restore();
  fill('#c48a26', back);
  g.save();
  g.translate(10, 18);
  fill('rgba(30,14,2,.6)', front);
  g.restore();
  fill('#fbd618', front);
  g.restore();
};
// breastplate with a star, traced from the 2002 Golden Sword card
const armour = (g) => {
  g.save();
  g.scale(0.96, 0.96);
  g.translate(-257, -568);
  const plate = () => {
    g.beginPath();
    g.moveTo(224, 539);
    g.quadraticCurveTo(239, 540, 247, 533);
    g.quadraticCurveTo(251, 530, 255, 531.5);
    g.quadraticCurveTo(268, 533, 279, 528.5);
    g.lineTo(287, 542);
    g.quadraticCurveTo(287.5, 549, 282, 549);
    g.quadraticCurveTo(280.5, 548.5, 280, 546);
    g.quadraticCurveTo(278, 552, 289.5, 558);
    g.lineTo(285.5, 561.5);
    g.bezierCurveTo(299, 565, 300, 586, 282.5, 594);
    g.lineTo(284.5, 596.5);
    g.lineTo(251, 602);
    g.lineTo(244, 605);
    g.lineTo(246, 601);
    g.bezierCurveTo(223, 599, 220, 576, 233, 572.5);
    g.lineTo(225, 570);
    g.quadraticCurveTo(232, 567, 231.5, 557);
    g.quadraticCurveTo(229, 561, 225.5, 560);
    g.lineTo(222.5, 555);
    g.closePath();
  };
  const star = () => {
    g.beginPath();
    for (const [x, y] of [
      [254, 545],
      [261.5, 557],
      [278.5, 556],
      [266, 568],
      [275.5, 584.5],
      [259, 575.5],
      [248, 588],
      [249.5, 571],
      [235, 564.5],
      [251, 560.5],
    ])
      g.lineTo(x, y);
    g.closePath();
  };
  for (const [f, dx, dy, c] of [
    [plate, 1.8, 2.8, '#4a0f08'],
    [plate, 0, 0, '#f6b826'],
    [star, 1.4, 2.4, '#5a3a08'],
    [star, 0, 0, '#fff'],
  ]) {
    g.save();
    g.translate(dx, dy);
    g.fillStyle = c;
    f();
    g.fill();
    g.restore();
  }
  g.restore();
};
// the hands are open C shapes, as on the real thing
const minifig = (g) => {
  g.fillStyle = '#fff';
  const b = (x, y, w, h, r = 3) => {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.fill();
  };
  b(-4, -41, 8, 6, 1);
  b(-9, -36, 18, 17, 5);
  g.beginPath();
  g.moveTo(-11, -17);
  g.lineTo(11, -17);
  g.lineTo(15, 10);
  g.lineTo(-15, 10);
  g.fill();
  for (const s of [-1, 1]) {
    g.save();
    g.scale(s, 1);
    g.beginPath();
    g.moveTo(10, -16);
    g.quadraticCurveTo(20, -12, 22, 0);
    g.lineTo(25, 8);
    g.lineTo(18, 11);
    g.lineTo(14, 0);
    g.fill();
    g.strokeStyle = '#fff';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(22.8, 13.4, 3.3, 2.25, 0.95 + Math.PI * 2);
    g.stroke();
    g.restore();
  }
  b(-15, 12, 14, 27, 2);
  b(1, 12, 14, 27, 2);
};

// The three factors, in the order the cards print them.
export const FACTORS = [
  ['LUCK', '#c8dc28', '#5a7a10', clover],
  ['SPEED', '#459a3c', '#1d5524', wing],
  ['STRENGTH', '#b8322a', '#6e1410', armour],
];
export function factorIcon(i, size = 128) {
  const c = canvas(size, size),
    [, a, b, draw] = FACTORS[i];
  badge(c.getContext('2d'), size / 2, size / 2, size * 0.44, a, b, draw);
  return c;
}
export function cardFront(R, figure, C = R.card) {
  const c = canvas(W, H),
    g = c.getContext('2d');
  g.drawImage(paper(), 0, 0);
  // scenery melts into the paper at its edges
  const s = canvas(W, H),
    q = s.getContext('2d');
  q.drawImage(scenery(R.land), 0, 0);
  const im = q.getImageData(0, 0, W, 760);
  for (let y = 0, i = 3; y < 760; y++)
    for (let x = 0; x < W; x++, i += 4) im.data[i] = 255 * (1 - smooth((edge(x, y, 112, 74, W - 112, 696, 26) + 26) / 48));
  q.clearRect(0, 0, W, H);
  q.putImageData(im, 0, 0);
  g.drawImage(s, 0, 0);
  finish(c);
  // the figure is printed over the vignette, with a soft shadow falling to the right
  g.save();
  shadow(g, 34, 44, 26, 'rgba(30,20,10,.55)');
  g.drawImage(figure, W / 2 - 336, 50, 672, 672);
  g.restore();
  g.strokeStyle = 'rgba(236,196,132,.85)';
  g.lineWidth = 2.5;
  const r = rng(3),
    line = (x0, y0, x1, y1) => {
      g.beginPath();
      for (let i = 0; i <= 24; i++) g.lineTo(x0 + ((x1 - x0) * i) / 24 + (r() - 0.5) * 2.4, y0 + ((y1 - y0) * i) / 24 + (r() - 0.5) * 2.4);
      g.stroke();
    };
  for (const y of [726, 848, 970, 1090]) line(100, y, 480, y);
  line(258, 726, 258, 1090);
  badge(g, 178, 787, 53, '#c8dc28', '#5a7a10', clover);
  badge(g, 178, 909, 53, '#459a3c', '#1d5524', wing);
  badge(g, 178, 1030, 53, '#b8322a', '#6e1410', armour);
  g.save();
  shadow(g, 8);
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  g.font = '112px CardNumber, "Arial Black", sans-serif';
  C.stats.forEach((n, i) => {
    g.font = '92px CardNumber, "Arial Black", sans-serif';
    g.fillText('+', 284, 787 + i * 122);
    g.font = '124px CardNumber, "Arial Black", sans-serif';
    g.fillText(n, 346, 791 + i * 122);
  });
  g.restore();
  // name, reading upwards
  const nm = canvas(W, H),
    G = g;
  {
    const g = nm.getContext('2d');
    g.fillStyle = g.strokeStyle = '#f2c48e';
    g.lineWidth = 3.5;
    g.lineJoin = 'round';
    g.translate(0, 1088);
    g.rotate(-Math.PI / 2);
    const L = C.name,
      most = L[0].length > 9 ? 575 : 368, // a long name runs up beside the picture
      fs = L.length > 1 ? 98 : 116;
    g.font = `${fs}px CardName, "Comic Sans MS", cursive`;
    g.textBaseline = 'alphabetic';
    L.forEach((t, i) => {
      const x = L.length > 1 ? [578, 668][i] : 634,
        w = g.measureText(t).width,
        k = Math.min(1, most / w),
        dx = i ? most - w * k - 14 : 0;
      g.save();
      g.translate(Math.max(0, dx * 0.45), x);
      g.scale(k, 1);
      g.fillText(t, 0, 0);
      g.strokeText(t, 0, 0);
      g.restore();
    });
  }
  G.save();
  shadow(G, 9);
  G.drawImage(nm, 0, 0);
  G.restore();
  if (C === R.hero)
    badge(g, 178, 138, 55, '#3672bd', '#12366e', minifig); // heroes blue, villains black
  else badge(g, 178, 138, 55, '#2a2c2c', '#050606', minifig);
  g.fillStyle = 'rgba(255,255,255,.9)';
  g.font = '600 25px "Helvetica Neue", Arial, sans-serif';
  g.fillText('\u00a9 2002 The LEGO Group', 100, 1124);
  return clip(c);
}
// The back, after a scan of an original card: the map sheet on old planks, and nothing but the logo on it.
export function cardBack(logo) {
  const c = canvas(W, H),
    g = c.getContext('2d'),
    r = rng(31);
  // planks: each its own brown, with grain that bends around a few knots
  const im = g.createImageData(W, H),
    p = im.data,
    seams = [96, 212, 382, 588, 690],
    knots = [
      [398, 44, 26],
      [44, 768, 34],
      [724, 632, 40],
      [62, 300, 20],
      [716, 180, 18],
    ],
    tone = seams.concat(W).map(() => 0.88 + 0.24 * r());
  for (let y = 0, i = 0; y < H; y++)
    for (let x = 0; x < W; x++, i += 4) {
      const n = seams.findIndex((q) => x < q),
        k = n < 0 ? seams.length : n;
      let gx = x + 7 * Math.sin(y * 0.009 + k * 2) + 3 * Math.sin(y * 0.031 + k),
        dark = 0;
      for (const [kx, ky, kr] of knots) {
        const dx = x - kx,
          dy = (y - ky) * 0.55,
          d = Math.hypot(dx, dy) / kr;
        gx += (Math.sign(dx) * kr * 0.9) / (1 + d * d);
        dark = Math.max(dark, 1 - smooth((d - 0.35) / 0.75));
      }
      const grain =
          0.5 +
          0.22 * Math.sin(gx * 0.55 + k) +
          0.18 * Math.sin(gx * 1.37 + 0.02 * y) +
          0.14 * Math.sin(gx * 0.21 + 2 * k) +
          (r() - 0.5) * 0.16,
        gap = Math.min(...seams.map((q) => Math.abs(x - q - 1.5 * Math.sin(y * 0.02 + q)))),
        v = tone[k] * (0.62 + 0.5 * grain) * (1 - 0.82 * dark) * (0.25 + 0.75 * smooth(gap / 6));
      p[i] = 122 * v;
      p[i + 1] = 88 * v;
      p[i + 2] = 72 * v;
      p[i + 3] = 255;
    }
  g.putImageData(im, 0, 0);
  const [x, y, w, h] = [88, 104, 604, 1000];
  g.save();
  const o = canvas(W, H),
    t = o.getContext('2d'),
    P = tornPath(x, y, w, h, 15, 12);
  trace(t, P);
  t.fillStyle = '#dcb67e';
  t.fill();
  // fine speckles, as on the printed paper: noise in three sizes
  const speck = (n, k) => {
    const q = canvas(Math.ceil(W / n), Math.ceil(H / n)),
      z = q.getContext('2d'),
      m = z.createImageData(q.width, q.height);
    for (let i = 0; i < m.data.length; i += 4) {
      const v = r();
      m.data.set(v < 0.5 ? [120, 66, 22, (0.5 - v) * 510 * k] : [255, 226, 160, (v - 0.5) * 510 * k], i);
    }
    z.putImageData(m, 0, 0);
    t.globalCompositeOperation = 'source-atop';
    t.imageSmoothingQuality = 'high';
    t.drawImage(q, 0, 0, q.width * n, q.height * n);
  };
  speck(90, 0.22);
  speck(26, 0.2);
  speck(9, 0.34);
  t.save();
  t.globalAlpha = 0.72;
  mapBorder(t, x + 15, y + 18, w - 30, h - 36, 11);
  t.restore();
  speck(5, 0.3);
  // scorched rim, with a few holes burnt in from the side
  t.lineJoin = 'round';
  for (const [wd, al] of [
    [34, 0.1],
    [20, 0.16],
    [11, 0.35],
    [5, 0.6],
  ]) {
    trace(t, P);
    t.lineWidth = wd;
    t.strokeStyle = `rgba(58,34,14,${al})`;
    t.stroke();
  }
  for (const [hx, hy, hr] of [
    [x + w, y + 262, 26],
    [x + w, y + 690, 22],
    [x + w - 4, y + 16, 28],
    [x, y + 520, 18],
    [x + 236, y, 24],
    [x, y + 880, 14],
  ]) {
    const G = t.createRadialGradient(hx, hy, hr * 0.2, hx, hy, hr * 1.7);
    G.addColorStop(0, 'rgba(24,14,8,.95)');
    G.addColorStop(0.4, 'rgba(40,24,12,.6)');
    G.addColorStop(1, 'rgba(70,40,16,0)');
    t.fillStyle = G;
    t.fillRect(hx - 60, hy - 60, 120, 120);
  }
  g.drawImage(o, 0, 0);
  g.restore();
  // where it was folded: twice across and once down
  for (const [fx, fy, fw, fh] of [
    [x + 8, 418, w - 16, 9],
    [x + 8, 792, w - 16, 9],
    [388, y + 8, 9, h - 16],
  ]) {
    const G = fw > fh ? g.createLinearGradient(0, fy, 0, fy + fh) : g.createLinearGradient(fx, 0, fx + fw, 0);
    G.addColorStop(0, 'rgba(90,50,14,0)');
    G.addColorStop(0.45, 'rgba(90,50,14,.26)');
    G.addColorStop(0.55, 'rgba(255,236,190,.4)');
    G.addColorStop(1, 'rgba(255,236,190,0)');
    g.fillStyle = G;
    g.fillRect(fx, fy, fw, fh);
  }
  if (logo?.complete) {
    const lw = 486,
      lh = lw * (logo.naturalHeight / logo.naturalWidth);
    g.drawImage(logo, W / 2 - lw / 2, 588 - lh / 2, lw, lh);
  }
  g.save();
  g.translate(56, 1096);
  g.rotate(-Math.PI / 2);
  g.fillStyle = 'rgba(12,8,6,.85)';
  g.font = '27px Label, Arial, sans-serif';
  g.fillText('4189436 12/18', 0, 8);
  g.restore();
  // the black edge of the card, a little worn
  const im2 = g.getImageData(0, 0, W, H),
    q = im2.data;
  for (let yy = 0, i = 0; yy < H; yy++)
    for (let xx = 0; xx < W; xx++, i += 4) {
      const k = smooth((edge(xx, yy, 30, 32, W - 30, H - 32, 26) + 5) / 9),
        n = r() * 26;
      for (let j = 0; j < 3; j++) q[i + j] = q[i + j] * (1 - k) + (14 + n) * k;
    }
  g.putImageData(im2, 0, 0);
  return clip(c);
}
