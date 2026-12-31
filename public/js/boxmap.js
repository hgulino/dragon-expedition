// The travel map, drawn after the map on the Orient Expedition boxes (sets 7417, 7418 and 7419): stained yellow paper with burnt, ripped
// edges, the red border with paper windows, a trail of worn red dashes and the brown shape of the dragon's head.
import { rng, canvas } from './util.js';
const line = (g, P) => {
  g.beginPath();
  P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
};
// Rips: side (0 top, 1 right, 2 bottom, 3 left), how far along it (0..1, clockwise), depth, width at the edge, how far the tip leans.
const RIPS = [
  [0, 0.27, 5.2, 1.3, 0.8],
  [0, 0.6, 9.5, 2.2, -2.6],
  [0, 0.83, 4, 0.8, 0.5],
  [1, 0.22, 4.4, 0.9, 1.2],
  [1, 0.565, 7.6, 2.4, -0.8],
  [1, 0.83, 3.6, 0.8, 0.6],
  [2, 0.3, 4.2, 1, -0.6],
  [2, 0.56, 7.4, 1.5, 0.9],
  [3, 0.3, 9.6, 8.5, 1.5],
  [3, 0.6, 4, 0.9, -0.8],
  [3, 0.8, 5, 1.1, 0.7],
];

// The torn outline, clockwise from the top left. Also returns the edges of the biggest bite, where the paper curls over and shows its back.
function outline(W, H, u, r) {
  const m = 1.6 * u,
    P = [],
    curl = [],
    at = [(s, d) => [s, m + d], (s, d) => [W - m - d, s], (s, d) => [W - s, H - m - d], (s, d) => [m + d, H - s]];
  for (let side = 0; side < 4; side++) {
    const len = side % 2 ? H : W,
      rips = RIPS.filter((q) => q[0] === side).map((q) => ({ a: q[1] * len, d: q[2] * u, w: q[3] * u, l: q[4] * u }));
    let s = m,
      big = r() * u,
      chip = 0,
      k = 0;
    while (s < len - m) {
      const q = rips[k];
      if (q && s > q.a - q.w / 2) {
        // in along one ragged lip, out along the other
        const n = Math.max(5, Math.round((q.d / u) * 1.5)),
          lip = (t, e) => {
            const w = (q.w / 2) * Math.pow(1 - t, q.w > 4 * u ? 0.55 : 0.8);
            return at[side](q.a + q.l * t + e * w + (r() - 0.5) * u * 0.5, q.d * t + big * (1 - t));
          },
          A = [],
          B = [];
        for (let i = 0; i <= n; i++) A.push(lip(i / n, -1));
        for (let i = n - 1; i >= 0; i--) B.push(lip(i / n, 1));
        P.push(...A, ...B);
        if (q.w > 4 * u) curl.push(A, B);
        s = q.a + q.w / 2 + u * 0.3;
        k++;
        continue;
      }
      big += (r() - 0.5) * u * 0.75;
      big = Math.max(0, Math.min(1.9 * u, big));
      if (chip <= 0 && r() < 0.045) chip = 2 + r() * 3;
      chip--;
      P.push(at[side](s, big + r() * u * 0.32 + (chip > 0 ? u * (0.5 + r() * 0.5) : 0)));
      s += u * (0.35 + r() * 0.6);
    }
  }
  return [P, curl];
}
const cloud = (g, x, y, R, c) => {
  const q = g.createRadialGradient(x, y, 0, x, y, R);
  q.addColorStop(0, `rgba(${c})`);
  q.addColorStop(1, `rgba(${c.replace(/[^,]*$/, '0')})`);
  g.fillStyle = q;
  g.fillRect(x - R, y - R, R * 2, R * 2);
};

export function boxPaper(g, W, H, u, seed = 43) {
  const r = rng(seed),
    [P, curl] = outline(W, H, u, r),
    shape = () => {
      line(g, P);
      g.closePath();
    };
  g.save();
  g.shadowColor = 'rgba(0,0,0,.7)';
  g.shadowBlur = u * 3.5;
  g.shadowOffsetY = u * 1.2;
  shape();
  g.fillStyle = '#c99a4c';
  g.fill();
  g.restore();
  g.save();
  shape();
  g.clip();
  g.fillStyle = '#d6ab58';
  g.fillRect(0, 0, W, H);
  // stains: golden light in the middle, orange, olive and the purple-brown smudges of the box
  const n = Math.round((W * H) / (u * u) / 90);
  for (let i = 0; i < n; i++)
    cloud(g, r() * W, r() * H, u * (5 + r() * 15), ['244,212,128,.22', '205,132,52,.17', '168,118,44,.13', '236,190,98,.2'][i % 4]);
  for (let i = 0; i < n * 2.4; i++)
    cloud(g, r() * W, r() * H, u * (0.8 + r() * 3.2), ['120,72,52,.13', '104,74,30,.12', '250,224,150,.14'][i % 3]);
  // grain
  const z = 220,
    t = canvas(z, z),
    q = t.getContext('2d'),
    d = q.createImageData(z, z);
  for (let i = 0; i < z * z; i++) {
    const v = r();
    d.data.set(v < 0.5 ? [80, 46, 14, (0.5 - v) * 62] : [255, 238, 180, (v - 0.5) * 46], i * 4);
  }
  q.putImageData(d, 0, 0);
  g.save();
  g.scale(u / 6, u / 6);
  g.fillStyle = g.createPattern(t, 'repeat');
  g.fillRect(0, 0, (W * 6) / u, (H * 6) / u);
  g.restore();
  for (let i = 0; i < n * 1.6; i++) {
    const x = r() * W,
      y = r() * H,
      a = r() * 6.3,
      l = u * (0.08 + r() * r() * 0.5);
    g.strokeStyle = `rgba(52,28,10,${0.25 + r() * 0.45})`;
    g.lineCap = 'round';
    g.lineWidth = u * (0.1 + r() * 0.13);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  // creases, each a dark crack with a light lip, running on from the deep rips
  for (const [vert, f, a] of [
    [0, 0.565, 0.42],
    [0, 0.27, 0.16],
    [1, 0.6, 0.26],
    [1, 0.3, 0.13],
  ])
    for (const [o, c] of [
      [u * 0.16, `rgba(255,234,170,${a})`],
      [0, `rgba(66,36,10,${a})`],
    ]) {
      const w = rng((77 + f * 100) | 0);
      let e = 0;
      g.beginPath();
      for (let i = 0; i <= 60; i++) {
        e += (w() - 0.5) * u * 0.75;
        e *= 0.93;
        const s = i / 60;
        g[i ? 'lineTo' : 'moveTo'](vert ? f * W + e + o : s * W, vert ? s * H : f * H + e + o);
      }
      g.strokeStyle = c;
      g.lineWidth = u * 0.2;
      g.stroke();
    }
  // burnt towards the edge
  // the shadow of everything around the sheet, cast inwards (soft in Safari too, which has no canvas filters). Shadows are measured in real pixels.
  const real = g.getTransform().a;
  for (const [k, a] of [
    [13, 0.42],
    [5.5, 0.5],
    [1.8, 0.75],
  ]) {
    g.save();
    g.shadowColor = `rgba(74,42,10,${a})`;
    g.shadowBlur = u * k * real;
    g.shadowOffsetX = W * 3 * real;
    g.beginPath();
    g.rect(-W * 3 - W, -H, W * 3, H * 3);
    P.forEach(([x, y], i) => (i ? g.lineTo(x - W * 3, y) : g.moveTo(x - W * 3, y)));
    g.closePath();
    g.fillStyle = '#000';
    g.fill('evenodd');
    g.restore();
  }
  shape();
  g.lineJoin = 'round';
  g.lineWidth = u * 0.5;
  g.strokeStyle = 'rgba(66,34,8,.6)';
  g.stroke();
  g.restore();
  // the back of the paper, curled over along the big bite
  for (const E of curl) {
    const O = E.map(([x, y], i) => {
      const [a, b] = E[Math.max(0, i - 1)],
        [c, e] = E[Math.min(E.length - 1, i + 1)],
        l = Math.hypot(c - a, e - b) || 1,
        k = Math.sin((Math.PI * i) / (E.length - 1)) * u * (0.5 + r() * 1.7);
      return [x + ((e - b) / l) * -k * -1, y - ((c - a) / l) * k];
    });
    line(g, [...E, ...O.reverse()]);
    g.closePath();
    g.fillStyle = '#efe0bd';
    g.fill();
    g.lineWidth = u * 0.14;
    g.strokeStyle = 'rgba(92,56,20,.75)';
    g.stroke();
  }
  g.outline = P;
  return P;
}

// Red all round with windows of bare paper, worn, and a little out of line where the paper is ripped.
export function boxBorder(W, H, u, P, seed = 9) {
  const r = rng(seed),
    c = canvas(W, H),
    g = c.getContext('2d'),
    m = 6.4 * u,
    t = 2.15 * u,
    sides = [
      [m, m, W - m, m],
      [W - m, m, W - m, H - m],
      [W - m, H - m, m, H - m],
      [m, H - m, m, m],
    ];
  sides.forEach(([x0, y0, x1, y1], s) => {
    const L = Math.hypot(x1 - x0, y1 - y0),
      dx = (x1 - x0) / L,
      dy = (y1 - y0) / L,
      cuts = [0, ...RIPS.filter((q) => q[0] === s).map((q) => (q[1] * (s % 2 ? H : W) - m) / L), 1];
    for (let i = 0; i < cuts.length - 1; i++) {
      const first = !i,
        end = i === cuts.length - 2,
        a = first ? 0 : (r() - 0.5) * u * 0.8,
        b = end ? 0 : (r() - 0.5) * u * 0.8,
        at = (f, o) => [x0 + dx * L * f - dy * o, y0 + dy * L * f + dx * o],
        A = at(cuts[i], a),
        B = at(cuts[i + 1], b),
        ext = t / 2;
      if (first) {
        A[0] -= dx * ext;
        A[1] -= dy * ext;
      }
      if (end) {
        B[0] += dx * ext;
        B[1] += dy * ext;
      }
      g.lineCap = 'butt';
      g.setLineDash([]);
      g.lineWidth = t;
      g.strokeStyle = '#c62a1a';
      line(g, [A, B]);
      g.stroke();
      g.globalCompositeOperation = 'destination-out';
      g.globalAlpha = 0.93;
      g.lineWidth = t * 0.6;
      const l = Math.hypot(B[0] - A[0], B[1] - A[1]),
        k = Math.max(1, Math.round(l / (6.1 * u))),
        p = l / k;
      g.setLineDash([p * 0.56, p * 0.44]);
      g.lineDashOffset = -p * 0.22;
      line(g, [A, B]);
      g.stroke();
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
  });
  g.setLineDash([]);
  g.globalCompositeOperation = 'destination-out';
  const n = ((W + H) / u) * 5;
  for (let i = 0; i < n; i++) {
    const s = sides[Math.floor(r() * 4)],
      f = r(),
      x = s[0] + (s[2] - s[0]) * f + (r() - 0.5) * t,
      y = s[1] + (s[3] - s[1]) * f + (r() - 0.5) * t;
    if (i % 6) {
      g.fillStyle = `rgba(0,0,0,${0.2 + r() * 0.5})`;
      g.beginPath();
      g.ellipse(x, y, u * (0.06 + r() * 0.2), u * (0.05 + r() * 0.1), r() * 6, 0, 7);
      g.fill();
    } else cloud(g, x, y, u * (1 + r() * 3), `0,0,0,${(0.2 + r() * 0.35).toFixed(2)}`);
  }
  g.globalCompositeOperation = 'destination-in';
  line(g, P);
  g.closePath();
  g.fillStyle = '#000';
  g.fill();
  return c;
}

// Red crayon with slanted scratches, for the dashes of the trail.
let crayon = null;
function chalk() {
  if (crayon) return crayon;
  const r = rng(5),
    c = canvas(120, 120),
    g = c.getContext('2d');
  g.fillStyle = '#d23a22';
  g.fillRect(0, 0, 120, 120);
  g.globalCompositeOperation = 'destination-out';
  g.lineCap = 'round';
  for (let i = 0; i < 95; i++) {
    const x = r() * 120,
      y = r() * 120,
      l = 5 + r() * 14;
    g.strokeStyle = `rgba(0,0,0,${0.15 + r() * 0.45})`;
    g.lineWidth = 0.6 + r() * 1.3;
    for (const a of [-120, 0, 120])
      for (const b of [-120, 0, 120]) {
        g.beginPath();
        g.moveTo(x + a, y + b);
        g.lineTo(x + a + l, y + b - l * 0.55);
        g.stroke();
      }
  }
  return (crayon = c);
}
// The first n (0..60) parts of the trail P, in flat dashes.
export function dashes(g, P, n, u, alpha = 1) {
  if (n <= 0) return;
  const i = Math.min(59, Math.floor(n)),
    f = Math.min(1, n - i),
    [x0, y0] = P[i],
    [x1, y1] = P[i + 1];
  g.save();
  line(g, [...P.slice(0, i + 1), [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f]]);
  g.globalAlpha *= alpha;
  g.lineCap = 'butt';
  g.lineJoin = 'round';
  g.lineWidth = u * 1.35;
  g.setLineDash([u * 2.5, u * 1.5]);
  g.strokeStyle = g.createPattern(chalk(), 'repeat');
  g.stroke();
  g.restore();
}
// A smooth trail through the points: 60 equal parts.
export function smooth(Q) {
  const L = [Q[0], ...Q, Q.at(-1)],
    D = [];
  for (let i = 1; i < L.length - 2; i++)
    for (let k = 0; k < 24; k++) {
      const t = k / 24,
        [a, b, c, d] = [L[i - 1], L[i], L[i + 1], L[i + 2]];
      D.push(
        [0, 1].map(
          (j) =>
            0.5 *
            (2 * b[j] +
              (c[j] - a[j]) * t +
              (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
              (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t),
        ),
      );
    }
  D.push(Q.at(-1));
  const S = [0];
  for (let i = 1; i < D.length; i++) S.push(S[i - 1] + Math.hypot(D[i][0] - D[i - 1][0], D[i][1] - D[i - 1][1]));
  const P = [];
  for (let n = 0, i = 0; n <= 60; n++) {
    const s = (S.at(-1) * n) / 60;
    while (i < D.length - 2 && S[i + 1] < s) i++;
    const f = (s - S[i]) / (S[i + 1] - S[i] || 1);
    P.push([D[i][0] + (D[i + 1][0] - D[i][0]) * f, D[i][1] + (D[i + 1][1] - D[i][1]) * f]);
  }
  return P;
}

// The dragon, traced from the box of set 7418: horned head to the left, jaws open, neck running down into the paper.
const DRAGON = [
  770, 85, 810, 80, 832, 105, 815, 135, 795, 160, 780, 205, 765, 245, 790, 245, 815, 215, 850, 180, 885, 168, 918, 185, 910, 215, 885, 240,
  850, 262, 830, 290, 820, 340, 830, 400, 860, 440, 895, 452, 930, 435, 950, 390, 948, 340, 935, 310, 955, 290, 1000, 320, 1060, 345, 1090,
  320, 1145, 315, 1155, 370, 1165, 430, 1200, 450, 1240, 475, 1235, 520, 1250, 570, 1285, 625, 1250, 680, 1190, 720, 1160, 770, 1150, 830,
  1170, 870, 1192, 905, 1140, 945, 1060, 980, 990, 1020, 955, 1070, 945, 1130, 965, 1190, 1000, 1240, 1050, 1300, 1085, 1390, 1090, 1500,
  380, 1500, 400, 1390, 440, 1290, 490, 1220, 540, 1160, 560, 1110, 620, 1080, 660, 1045, 700, 1000, 755, 965, 775, 930, 810, 900, 838, 870,
  830, 835, 790, 828, 720, 850, 640, 870, 610, 900, 615, 950, 600, 975, 560, 950, 530, 955, 535, 1000, 545, 1035, 500, 1040, 450, 1030, 420,
  1045, 415, 1085, 385, 1080, 345, 1040, 310, 990, 285, 965, 240, 955, 230, 920, 260, 900, 320, 905, 325, 860, 360, 840, 420, 820, 450, 790,
  520, 785, 600, 775, 650, 745, 665, 700, 700, 660, 760, 630, 835, 622, 820, 600, 780, 578, 720, 565, 670, 575, 630, 600, 590, 635, 540,
  630, 480, 600, 430, 580, 360, 572, 345, 590, 370, 620, 350, 648, 310, 655, 270, 635, 250, 590, 245, 550, 200, 530, 180, 560, 145, 565,
  105, 520, 100, 480, 110, 450, 75, 430, 90, 400, 130, 395, 175, 415, 205, 390, 250, 378, 290, 405, 320, 370, 370, 350, 430, 345, 465, 380,
  490, 410, 500, 350, 540, 300, 590, 250, 650, 235, 700, 195, 720, 150, 745, 110,
];
export const DRAGON_BOX = [1360, 1480]; // its size, for the proportions
export function dragonShape(h = 1000) {
  const k = h / DRAGON_BOX[1],
    c = canvas(DRAGON_BOX[0] * k, h),
    g = c.getContext('2d'),
    Q = [];
  for (let i = 0; i < DRAGON.length; i += 2) Q.push([DRAGON[i] * k, DRAGON[i + 1] * k - 40 * k]);
  g.shadowColor = '#5a4212';
  g.shadowBlur = 14 * k;
  g.shadowOffsetX = 3000;
  g.translate(-3000, 0);
  g.beginPath();
  Q.forEach(([x, y], i) => {
    const [a, b] = Q[(i + 1) % Q.length];
    g[i ? 'quadraticCurveTo' : 'moveTo'](...(i ? [x, y, (x + a) / 2, (y + b) / 2] : [(x + a) / 2, (y + b) / 2]));
  });
  g.closePath();
  g.fillStyle = '#5a4212';
  g.fill();
  g.translate(3000, 0);
  g.shadowColor = 'transparent';
  g.shadowOffsetX = 0;
  g.globalCompositeOperation = 'destination-out';
  const G = g.createLinearGradient(0, h * 0.72, 0, h);
  G.addColorStop(0, 'rgba(0,0,0,0)');
  G.addColorStop(1, '#000');
  g.fillStyle = G;
  g.fillRect(0, h * 0.72, c.width, h * 0.28);
  return c;
}
// Pencil strokes for the ground under a drawing.
export function ground(g, x, y, w, u, seed) {
  const r = rng(seed * 97 + 13);
  g.save();
  g.lineCap = 'round';
  for (let i = 0; i < 15; i++) {
    const a = x + (r() - 0.5) * w * 1.12,
      b = y + (r() - 0.35) * u * 1.5,
      l = u * (1.6 + r() * 5.5);
    g.strokeStyle = `rgba(84,58,22,${0.3 + r() * 0.4})`;
    g.lineWidth = u * (0.09 + r() * 0.12);
    g.beginPath();
    g.moveTo(a - l / 2, b);
    g.quadraticCurveTo(a, b - u * (0.2 + r() * 0.7), a + l / 2, b + (r() - 0.5) * u * 0.7);
    g.stroke();
  }
  g.restore();
}
