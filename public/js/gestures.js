// What each character does on a reel symbol when it wins, and now and then while the reels rest. One gesture lasts two seconds.
// t runs from 0 to 1. w: how far into the gesture (0 = the ordinary pose). R, L: right and left arm [forward swing, outward], minus = up.
// b: body [bow, turn, lean]. h: head [nod, turn]. up: a hop. snap: the moments a flashbulb goes off.
import { mix } from './util.js';
const cl = (v) => Math.max(0, Math.min(1, v)),
  ease = (v) => {
    v = cl(v);
    return v * v * (3 - 2 * v);
  },
  hill = (t, a, b, c, d) => ease((t - a) / (b - a)) * (1 - ease((t - c) / (d - c))),
  S = (t, n, p = 0) => Math.sin((t * n + p) * Math.PI * 2);
const key = (t, K) => {
  for (let i = 1; i < K.length; i++)
    if (t <= K[i][0]) {
      const [a, x] = K[i - 1],
        [b, y] = K[i];
      return x + (y - x) * ease((t - a) / (b - a));
    }
  return K.at(-1)[1];
};
const pip = (t) => {
  const w = hill(t, 0.04, 0.26, 0.8, 0.98);
  return { w, R: [-1.34, 0], L: [-1.2, -0.2], h: [0.1, -0.06], b: [0.05, 0, 0.03 * S(t, 1)], snap: [0.36, 0.62] };
};
const hero = (t) => {
  const w = hill(t, 0.0, 0.25, 0.8, 1),
    g = hill(t, 0.22, 0.4, 0.72, 0.86);
  return { w, R: [-0.35 - 2.35 * g, -0.5 + 0.28 * g], L: [0.28, 0.55], b: [-0.15 - 0.03 * S(t, 1), 0.34, 0], h: [-0.14, -0.3], up: 0.1 };
}; // chest out, chin up, one fist to the sky
const ACT = {
  // Dr. Kilroy would rather be at home: quick looks over both shoulders, hands together, shaking
  kilroy: (t) => {
    const w = hill(t, 0, 0.1, 0.9, 1),
      shake = S(t, 26);
    return {
      w,
      R: [-1.25 + 0.05 * shake, 0.32],
      L: [-1.25 - 0.05 * shake, -0.32],
      h: [
        0.06,
        key(t, [
          [0, 0],
          [0.12, 0.85],
          [0.3, 0.85],
          [0.4, -0.85],
          [0.58, -0.85],
          [0.66, 0.6],
          [0.74, 0.6],
          [0.82, -0.5],
          [0.9, -0.5],
          [1, 0],
        ]),
      ],
      b: [
        0.08,
        0.12 *
          key(t, [
            [0, 0],
            [0.12, 1],
            [0.3, 1],
            [0.4, -1],
            [0.58, -1],
            [1, 0],
          ]),
        0.022 * shake,
      ],
    };
  },
  // A bonus! Out comes the magnifying glass: one hand down into his pocket, up with it before his eye, and a good look round. He keeps it there.
  kilroySearch: (t) => {
    const down = hill(t, 0, 0.14, 0.2, 0.36),
      up = ease((t - 0.18) / 0.2),
      look = ease((t - 0.36) / 0.1) * Math.sin(Math.max(0, t - 0.4) * 15);
    return {
      w: Math.max(down, up),
      R: [mix(0.35, -1.2, up), mix(0.1, 0.62, up)],
      L: [mix(-0.2, 0.1, up), 0.3],
      b: [0.12 * up, 0.2 * look, 0.04 * look],
      h: [0.06 * up + 0.2 * down, 0.1 * look],
    };
  },
  // ... but once the treasure is found he is the happiest of them all, both arms in the air
  kilroyGlad: (t) => {
    const w = hill(t, 0, 0.16, 0.86, 1),
      wave = S(t, 3);
    return {
      w,
      R: [-2.55 + 0.16 * wave, -0.1],
      L: [-2.55 - 0.16 * wave, 0.1],
      b: [-0.08, 0.1 * S(t, 1), 0.05 * wave],
      h: [-0.16, 0.2 * S(t, 1)],
      up: 0.1,
    };
  },
  pippin: pip,
  pippinSafari: pip,
  pippinWinter: pip,
  johnny: hero,
  johnnyWinter: hero,
  // Lord Sinister shakes his hook at the whole world
  sinister: (t) => {
    const w = hill(t, 0, 0.12, 0.88, 1);
    return {
      w,
      L: [-2.5 + 0.42 * S(t, 5), 0.3 + 0.3 * S(t, 5, 0.25)],
      R: [-0.7 + 0.2 * S(t, 5), -0.15],
      h: [0.02 + 0.06 * S(t, 10), 0.22 * S(t, 2.5)],
      b: [0.1, 0.1 * S(t, 2.5), 0.05 * S(t, 5)],
      up: 0.12 * Math.abs(S(t, 2.5)),
    };
  },
  // the Emperor bows, slowly, as emperors do
  emperor: (t) => ({ w: hill(t, 0.04, 0.42, 0.62, 0.98), R: [-0.95, 0.3], L: [-0.95, -0.3], b: [0.62, 0, 0], h: [0.3, 0] }),
  tygurah: (t) => {
    const w = hill(t, 0, 0.12, 0.88, 1),
      r = hill(t, 0.3, 0.42, 0.75, 0.88);
    return {
      w,
      R: [-2.2 + 0.7 * r, -0.4],
      L: [-2.2 + 0.7 * r, 0.4],
      b: [-0.24 + 0.46 * r, 0.05 * S(t, 9) * r, 0.03 * S(t, 12) * r],
      h: [0, 0],
    };
  },
  yeti: (t) => {
    const w = hill(t, 0, 0.1, 0.9, 1),
      k = S(t, 4);
    return {
      w,
      R: [-1.15 - 0.35 * Math.max(0, k), 0.55 - 0.6 * Math.max(0, k)],
      L: [-1.15 - 0.35 * Math.max(0, -k), -0.55 + 0.6 * Math.max(0, -k)],
      b: [-0.12, 0.1 * k, 0.04 * k],
      h: [0, 0],
    };
  },
  junchi: (t) => {
    const w = hill(t, 0, 0.1, 0.9, 1),
      k = S(t, 3);
    return {
      w,
      R: [-1.7 + 0.5 * k, -0.35],
      L: [-1.7 - 0.5 * k, 0.35],
      b: [0.08 * S(t, 6), 0.4 * k, 0.1 * S(t, 3, 0.25)],
      h: [0, 0],
      up: 0.26 * Math.abs(S(t, 3)),
    };
  },
  nganpa: (t) => {
    const c = key(t, [
      [0, 0],
      [0.18, 0],
      [0.26, 1],
      [0.38, 1],
      [0.52, 0],
      [0.6, 1],
      [0.8, 1],
      [1, 0],
    ]);
    return {
      w: hill(t, 0, 0.16, 0.84, 1),
      R: [-2.5 + 1.7 * c, -0.25 + 0.45 * c],
      L: [-0.4, 0.3],
      b: [0.16 * c, 0.24 - 0.4 * c, 0],
      h: [0, 0.1 * c],
    };
  },
  jinglee: (t) => {
    const c = key(t, [
      [0, 0],
      [0.3, 0],
      [0.38, 1],
      [0.55, 1],
      [0.63, -1],
      [0.82, -1],
      [1, 0],
    ]);
    return {
      w: hill(t, 0, 0.16, 0.86, 1),
      R: [-1.55 - 0.9 * Math.max(0, -c), -0.1],
      L: [-1.55 - 0.9 * Math.max(0, c), 0.1],
      b: [0.06, 0.42 * c, 0.05 * c],
      h: [0, -0.3 * c],
    };
  },
  sherpa: (t) => ({
    w: hill(t, 0, 0.16, 0.86, 1),
    L: [-2.8, 0.15 + 0.38 * S(t, 3)],
    b: [0, 0, 0.05 * S(t, 1.5)],
    h: [-0.05, 0.12 * S(t, 1.5)],
  }),
  turbanGuard: (t) => {
    const c = hill(t, 0.3, 0.42, 0.6, 0.75);
    return { w: hill(t, 0, 0.18, 0.84, 1), R: [-2.6 + 1.2 * c, 0.1], L: [0.2, 0.2], b: [0, 0.2 * c, 0], h: [0.02, 0.3 - 0.6 * c] };
  },
  strawGuard: (t) => {
    const c = S(t, 2);
    return { w: hill(t, 0, 0.14, 0.86, 1), R: [-1.7 + 0.8 * c, 0.3 * c], L: [-0.8, 0.2], b: [0.08, 0.3 * c, 0], h: [0.1, -0.2 * c] };
  },
  // the stone Guardian turns in jerks, like a door that has not been opened for a thousand years
  statue: (t) => {
    const k =
      Math.round(
        6 *
          key(t, [
            [0, 0],
            [0.25, 1],
            [0.4, 1],
            [0.7, -1],
            [0.82, -1],
            [1, 0],
          ]),
      ) / 6;
    return { w: 1, h: [0, 0.6 * k], b: [0, 0.18 * k, 0.012 * S(t, 24)] };
  },
};
// Gives a figure its gesture: play(t) poses it, and returns whether the flashbulb is lit then. Null if it has none.
export function gesture(id, q) {
  const f = ACT[id];
  if (!f) return null;
  const J = [q.armR, q.armL, q.body, q.head],
    base = J.map((m) => m.rotation.clone()),
    y = q.body.position.y;
  if (q.head) q.head.rotation.order = 'YXZ';
  const play = (t) => {
    J.forEach((m, i) => m.rotation.copy(base[i]));
    q.body.position.y = y;
    const { w, R, L, b, h, up = 0 } = f(t);
    for (const [m, p] of [
      [q.armR, R],
      [q.armL, L],
    ])
      if (p) {
        m.rotation.x = mix(m.rotation.x, p[0], w);
        m.rotation.z = mix(m.rotation.z, p[1], w);
      }
    if (b) {
      q.body.rotation.x += b[0] * w;
      q.body.rotation.y += b[1] * w;
      q.body.rotation.z += b[2] * w;
    }
    if (h && !q.beast) {
      q.head.rotation.order = 'YXZ';
      q.head.rotation.x += h[0] * w;
      q.head.rotation.y += h[1] * w;
    }
    q.body.position.y += up * w;
  };
  play.snap = f(0.5).snap || [];
  return play;
}
