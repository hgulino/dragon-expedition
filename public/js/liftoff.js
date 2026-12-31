// What covers the screen while the scene behind it changes on Mount Everest: the top of the Aero Nomad's balloon comes up from below until there is
// nothing but balloon, and goes on rising. Later, when they are in the air already, they fly through a cloud instead.
import { T, tween, wait } from './core.js';
import { sfx } from './audio.js';
import { canvas, clamp } from './util.js';
import { SPR } from './sprites.js';

// How big the picture of the balloon must be (half its height) so that it hides a screen of W x H while it drifts past the middle. The canopies
// have corners, so this is measured on the picture itself.
let fit = null;
function cover(W, H) {
  if (fit && fit.W === W && fit.H === H) return fit.R;
  const N = 128,
    c = canvas(N),
    g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(SPR.balloon, 0, 0, N, N);
  const A = g.getImageData(0, 0, N, N).data,
    solid = (x, y) => {
      const i = Math.round((x * 0.5 + 0.5) * N),
        j = Math.round((y * 0.5 + 0.5) * N);
      return i > 0 && j > 0 && i < N - 1 && j < N - 1 && A[(j * N + i) * 4 + 3] > 250;
    };
  let R = Math.hypot(W, H) * 0.5;
  for (let ok = false; !ok && R < 1e4; ) {
    R *= 1.03;
    ok = [0.17, -0.07].every((y) => [-1, 1].every((a) => [-1, 0, 1].every((b) => solid((a * W) / 2 / R, (b * H) / 2 / R - y))));
  }
  fit = { W, H, R };
  return R;
}

// mid runs while nothing but balloon can be seen.
export async function liftOff(fx, mid) {
  const L = (fx.lift = { kind: 'balloon', y: 1.6 });
  try {
    sfx('burner', 1);
    sfx('whoosh');
    fx.quake = Math.max(fx.quake, 0.5);
    await tween(T('flight.riseMs'), (t) => (L.y = 1.6 - 1.45 * t), [0.35, 0.05, 0.4, 1]);
    let there = false;
    const drift = tween(T('flight.holdMs'), (t) => !there && (L.y = 0.15 - 0.2 * t));
    await mid?.();
    await drift;
    there = true;
    const from = L.y;
    sfx('burner', 1);
    sfx('whoosh');
    // slowly at first, so the ropes of the net can be seen passing
    tween(T('flight.riseMs') * 1.05, (t) => (L.y = from - (1.75 + from) * t), [0.5, 0, 0.75, 1]).then(() => {
      if (fx.lift === L) fx.lift = null;
    });
    await wait(T('flight.riseMs') * 0.6);
  } catch (e) {
    fx.lift = null;
    throw e;
  }
}
export async function throughCloud(fx, mid) {
  const L = (fx.lift = {
    kind: 'cloud',
    k: 0,
    seeds: Array.from({ length: 26 }, () => [Math.random(), Math.random(), 0.6 + Math.random()]),
  });
  try {
    sfx('whoosh');
    await tween(750, (t) => (L.k = t));
    await mid?.();
    await wait(T('flight.holdMs') * 0.7);
    sfx('whoosh');
    tween(900, (t) => (L.k = 1 + t)).then(() => {
      if (fx.lift === L) fx.lift = null;
    });
    await wait(550);
  } catch (e) {
    fx.lift = null;
    throw e;
  }
}
export function drawLift(g, fx) {
  const L = fx.lift,
    { W, H } = fx;
  if (!L) return;
  if (L.kind === 'balloon') {
    const R = cover(W, H),
      y = H / 2 + L.y * R;
    if (y - R > H || y + R < 0) return;
    g.drawImage(SPR.balloon, W / 2 - R, y - R, R * 2, R * 2);
    return;
  }
  const a = L.k < 1 ? L.k : 2 - L.k;
  g.save();
  g.globalAlpha = clamp(a * a * 1.05);
  const q = g.createLinearGradient(0, 0, 0, H);
  q.addColorStop(0, '#dcebf8');
  q.addColorStop(0.5, '#f6fbff');
  q.addColorStop(1, '#c9dcef');
  g.fillStyle = q;
  g.fillRect(0, 0, W, H);
  g.globalAlpha = clamp(a * 1.4) * 0.8;
  const z = Math.max(W, H) * 0.5;
  for (const [x, y, s] of L.seeds) {
    const X = (x * 1.6 - 0.3 + (1 - L.k) * 0.9 * s) * W;
    g.fillStyle = cloudBall(g, X, y * H, z * s * 0.55);
    g.fillRect(X - z, y * H - z, z * 2, z * 2);
  }
  g.restore();
}
function cloudBall(g, x, y, r) {
  const q = g.createRadialGradient(x, y, 0, x, y, r);
  q.addColorStop(0, 'rgba(255,255,255,.75)');
  q.addColorStop(0.6, 'rgba(240,247,255,.35)');
  q.addColorStop(1, 'rgba(225,238,252,0)');
  return q;
}
