// Out of studs: Dr. Kilroy, Johnny Thunder and Pippin Reed stand there with hanging heads. Then the ground behind them falls in. They turn
// round, this place's villain climbs out of the pit, they stare up at him, turn again and run for it, and he ends it: Lord Sinister with his revolver, Ngan Pa with his scimitar, the others with their fists.
// Chang Wu only lifts a hand: two of his guards run after them with their scimitars.
// When all three are in pieces, Lord Sinister gives them a golf clap.
import { THREE } from './models.js';
import { CAST, runner, stride, brandish, revolver } from './cast.js';
import { sfx } from './audio.js';
import { buildCave } from './cave.js';
import { T, tween, wait } from './core.js';
import { mix, rand, canvas } from './util.js';

// on: { dark(), sad(x, y), quake(), rise(x, y), shot(), slash(), punch(x, y), slam(last), pop(i, x, y), bravo(x, y) }. Ends when all three are in pieces. stage.resetFinale() clears everything away.
export async function runGameOver(S, on) {
  const gl = S.renderer.domElement,
    me = (S.ending = {}),
    ok = () => S.ending === me;
  await tween(300, (t) => {
    if (ok()) gl.style.opacity = 1 - t;
  });
  if (!ok()) return;
  S.resetFinale();
  S.take('boss');
  S.ending = me;
  S.finaleOn = true;
  S.villain.root.visible = false;
  S.dragonIn = 0;
  S.pushIn(false);
  S.bits = [];
  ['kilroy', 'johnny', 'pippin'].forEach((id, i) => {
    const h = runner(id);
    h.id = id;
    h.sad = 0;
    h.x = (i - 1) * 2;
    h.fear = 0;
    h.root.traverse((o) => {
      o.castShadow = true;
    });
    S.scene.add(h.root);
    S.crew.push(h);
  });
  // everybody's place is worked out first, and the pit is made to fit the villain
  S.update(0);
  const D = (S.doom = loom(S)),
    G = ground(S, D, S.crew[1]),
    cave = (S.vault = buildCave(S, {
      w: Math.max(4.4, D.half + D.sway + 1.1),
      z0: Math.max(-9.4, Math.min(-4.6, D.back - 1.9)),
      z1: (D.rim = Math.max(D.front + 0.45, G.z - (D.arm === 'guards' ? 2.35 : D.arm === 'gun' ? 0.75 : 1.25))),
    })),
    rim = D.rim;
  S.scene.add(cave.group);
  for (const o of [S.set.group, S.weather, S.sky]) o.visible = false;
  S.scene.environmentIntensity = 0.16;
  on.dark?.();
  S.crew.forEach((h, i) => {
    h.lane = G.z + [-0.45, 0.15, 0.75][i] + (D.arm === 'gun' ? 0.5 : 0);
    h.base = G.y;
    h.root.position.set(h.x, G.y, h.lane);
    h.root.rotation.y = (1 - i) * 0.24;
    h.root.scale.setScalar(G.s);
  });
  const Z = T('over.zoom'),
    drop = (5.2 - G.y) / (17.6 - G.z),
    frame = (k) => {
      S.zoom = Z * k;
      S.low = Z * k * drop;
    };
  frame(1);
  S.warm([cave.group, S.villain.root, ...S.crew.map((h) => h.root)]);
  S.update(0);
  await tween(350, (t) => {
    if (ok()) gl.style.opacity = t;
  });
  if (!ok()) return;
  await wait(250);
  if (!ok()) return;
  on.sad(...S.toScreen(S.crew[1].head));
  await tween(
    900,
    (t) => {
      for (const h of S.crew) h.sad = t;
    },
    [0.4, 0, 0.3, 1],
  );
  await wait(T('over.sadMs'));
  if (!ok()) return;
  // the ground gives way behind them, and one after the other they spin round to look, while the picture draws back
  const spin = (h, to, ms) => {
    const a = h.root.rotation.y;
    return tween(
      ms,
      (t) => {
        h.root.rotation.y = mix(a, to, t);
        h.root.position.y = G.y + 0.45 * Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
      },
      [0.4, 0, 0.3, 1],
    );
  };
  cave.open();
  on.quake?.();
  S.impact(1.4);
  tween(260, (t) => {
    for (const h of S.crew) h.sad = 1 - t;
  });
  await wait(420);
  if (!ok()) return;
  S.impact(1.2);
  [1, 0, 2].forEach((i, n) =>
    wait(n * 130).then(() => {
      if (ok()) spin(S.crew[i], i ? Math.PI : -Math.PI, 420);
    }),
  );
  tween(
    1500,
    (t) => {
      if (ok()) frame(1 - t);
    },
    [0.45, 0, 0.25, 1],
  );
  await wait(850);
  if (!ok()) return;
  // he climbs out, hands first, and they look up at him, higher and higher
  S.villain.root.visible = true;
  on.rise();
  tween(T('over.riseMs'), (t) => {
    for (const h of S.crew) h.fear = Math.max(0, Math.min(1, t * 1.3 - 0.3));
  });
  tween(
    T('over.riseMs'),
    (t) => {
      D.climb = 1 - Math.max(0, (t - 0.62) / 0.38);
    },
    [0, 0, 1, 1],
  );
  await tween(
    T('over.riseMs'),
    (t) => {
      D.up = t;
    },
    [0.35, 0, 0.3, 1.04],
  );
  if (!ok()) return;
  S.impact(1);
  await wait(T('over.fearMs'));
  if (!ok()) return;
  // and away!
  await Promise.all(
    [0, 2, 1].map((i, n) =>
      wait(n * 110).then(() => {
        if (ok()) return spin(S.crew[i], 0, 330);
      }),
    ),
  );
  await wait(260);
  if (!ok()) return;
  // panic: they run up and down, and he picks them off one at a time, Johnny last
  S.crew.forEach((h, i) => {
    h.pack = D;
    h.off = (i - 1) * 2;
    h.E = Math.max(1, D.E - 2);
    h.a = i * 0.9;
    h.run = 0.001;
  });
  // whoever is still running screams, first one, then another
  (async () => {
    let before = -1;
    for (;;) {
      const left = [0, 1, 2].filter((i) => !S.crew[i]?.gone),
        i =
          left.length > 1
            ? left.filter((k) => k !== before)[Math.floor(Math.random() * (left.length - (left.includes(before) ? 1 : 0)))]
            : left[0];
      if (!ok() || i === undefined) return;
      before = i;
      on.yell?.(i, S.toScreen(S.crew[i].head)[0]);
      await wait(rand(480, 820) * (left.length === 1 ? 1.5 : 1));
    }
  })();
  await wait(700);
  if (D.arm === 'guards') {
    // one small wave of the Emperor's hand, and they climb up from behind the reels
    if (!ok()) return;
    tween(600, (t) => {
      D.aside = t;
    });
    tween(
      700,
      (t) => {
        D.r = t;
      },
      [0.4, 0, 0.3, 1],
    );
    await wait(450);
    if (!ok()) return;
    D.men = [-1, 1].map((s, i) => {
      const q = runner('strawGuard');
      q.x = s * 3.6;
      q.face = -s;
      q.a = i;
      q.up = q.down = 0;
      q.y = G.y;
      q.z = G.z - 1.6;
      q.from = rim - 1.15;
      q.root.scale.setScalar(G.s * 1.06);
      q.root.traverse((o) => {
        o.castShadow = true;
      });
      q.root.position.set(0, -20, q.z);
      S.scene.add(q.root);
      return q;
    });
    S.warm(D.men.map((q) => q.root));
    await tween(
      1150,
      (t) => {
        for (const q of D.men) q.up = t;
      },
      [0.3, 0, 0.5, 1],
    );
    if (!ok()) return;
    tween(500, (t) => {
      D.r = 1 - t;
    });
    D.men[0].mark = S.crew[0];
    D.men[1].mark = S.crew[2];
  }
  for (const i of [0, 2, 1]) {
    if (!ok()) return;
    const h = S.crew[i],
      last = i === 1,
      heavy = S.villain.beast ? 1.25 : 1;
    D.mark = h;
    const raise = (arms, ms) =>
        tween(
          ms * heavy,
          (t) => {
            for (const a of arms) D[a] = Math.max(D[a], t);
          },
          [0.4, 0, 0.3, 1],
        ),
      drop = (arms, ms) =>
        tween(
          ms * heavy,
          (t) => {
            D.down = 1 - t;
            for (const a of arms) D[a] = 1 - t;
          },
          [0.4, 0, 0.4, 1],
        ),
      blow = () =>
        tween(
          130,
          (t) => {
            D.down = t;
          },
          [0.6, 0, 1, 1],
        ),
      out = () => {
        on.pop(i, ...S.toScreen(h.body));
        S.impact(last ? 1.6 : 1);
        shatter(S, h, G.y);
      };
    if (D.arm === 'guards') {
      const q = D.men[i === 2 ? 1 : 0];
      if (last) for (const m of D.men) m.mark = h;
      let near = q;
      const till = S.time + 2.6;
      while (ok() && S.time < till) {
        near = last ? D.men.reduce((a, b) => (Math.abs(a.x - h.x) < Math.abs(b.x - h.x) ? a : b)) : q;
        if (Math.abs(near.x - h.x) < 1.9 && near.ran > 0.5) break;
        await wait(30);
      }
      if (!ok()) return;
      await tween(
        130,
        (t) => {
          near.down = t;
        },
        [0.6, 0, 1, 1],
      );
      if (!ok()) return;
      streak(S, h.body, near.x < h.x ? 1 : -1);
      on.slash();
      out();
      near.mark = null;
      await wait(180);
      await tween(260, (t) => {
        near.down = 1 - t;
      });
      await wait(last ? 0 : 260);
      if (last) for (const m of D.men) m.mark = null;
      continue;
    }
    // his arms only reach so far: he waits until the runner comes past
    const reach = async (a, b) => {
      const till = S.time + 1.8;
      while (ok() && S.time < till && (h.x < a || h.x > b)) await wait(30);
    };
    if (D.arm === 'gun') {
      await raise(['r'], 420);
      await wait(T('over.aimMs') + (last ? 350 : 0));
      if (!ok()) return;
      S.flash(D.gun);
      on.shot();
      out();
      await tween(
        300,
        (t) => {
          D.kick = Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.2));
        },
        [0.2, 0, 0.6, 1],
      );
      D.kick = 0;
    } else if (D.arm === 'sword') {
      await raise(['r'], 420);
      await wait(last ? 350 : 60);
      await reach(-4.6, 0.6);
      if (!ok()) return;
      await blow();
      if (!ok()) return;
      streak(S, h.body, i ? 1 : -1);
      on.slash();
      out();
      await wait(150);
      await drop(['r'], 320);
    } else {
      // a beating: the first punch sends the hero tumbling, the next one ends it
      const [a, b] = i ? ['l', 'r'] : ['r', 'l'];
      await raise([a], 380);
      await reach(-4.4, 4.4);
      if (!ok()) return;
      await blow();
      if (!ok()) return;
      on.punch(...S.toScreen(h.body));
      S.impact(0.6);
      h.hit = 1;
      await drop([a], 230);
      const both = last ? ['l', 'r'] : [b];
      await raise(both, 340);
      await wait(last ? 260 : 0);
      await reach(-4.4, 4.4);
      if (!ok()) return;
      await blow();
      if (!ok()) return;
      on.slam(last);
      out();
      await wait(170);
      await drop(both, 320);
    }
  }
  if (D.arm === 'gun')
    await tween(400, (t) => {
      D.r = 1 - t;
    });
  D.mark = null;
  await wait(650);
  if (!ok()) return;
  // Lord Sinister comes to see for himself, and gives a small golf clap. At his own place he does it where he stands.
  let c = S.villain;
  if (S.region.skins.emperor !== 'sinister') {
    c = D.guest = CAST.sinister();
    c.root.traverse((o) => {
      o.castShadow = true;
    });
    c.root.scale.setScalar(G.s * 1.22);
    c.root.position.set(0, -20, G.z);
    S.scene.add(c.root);
    S.warm([c.root]);
    D.guestY = G.y;
    D.guestZ = G.z + 0.6;
    D.guestFrom = rim - 1.4;
    await tween(500, (t) => {
      D.aside = Math.max(D.aside, t);
    });
    await tween(
      1500,
      (t) => {
        D.guestUp = t;
      },
      [0.3, 0, 0.5, 1],
    );
    if (!ok()) return;
  }
  D.clapper = c;
  await wait(500);
  if (!ok()) return;
  on.bravo(...S.toScreen(c.head));
  await wait(POKE * 1000 - 500);
  if (!ok()) return;
  on.ouch(...S.toScreen(c.head));
  await wait(2300); // one clap too many, with a hook for a hand
}
// A white streak where the scimitar went through.
function streak(S, o, s) {
  const c = canvas(128);
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.beginPath();
  g.moveTo(8, 20);
  g.quadraticCurveTo(96, 28, 118, 118);
  g.quadraticCurveTo(76, 58, 8, 20);
  g.fill();
  const m = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(c),
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    }),
  );
  m.renderOrder = 60;
  o.getWorldPosition(m.position);
  S.scene.add(m);
  tween(240, (t) => {
    m.scale.set(s * (4 + 2 * t), 4 + 2 * t, 1);
    m.material.opacity = 1 - t * t;
  }).then(() => {
    m.removeFromParent();
    m.material.map.dispose();
    m.material.dispose();
  });
}

// Every real part comes off where it is, flies up and out, bounces and lies still.
function shatter(S, h, floor) {
  h.gone = true;
  h.root.updateWorldMatrix(true, true);
  const hatOrFace = [...h.head.children];
  if (h.hair) {
    h.printed.visible = false;
    h.head.add(h.hair());
  }
  const parts = [h.step.L, h.step.R, h.step.root, h.armL, h.armR, hatOrFace.at(-1), h.head, h.body];
  for (const o of [h.armL.held, h.armR.held]) if (o?.visible) parts.unshift(o);
  for (const o of parts) {
    S.scene.attach(o);
    const p = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()),
      g = new THREE.Group();
    g.position.copy(p);
    S.scene.add(g);
    g.attach(o);
    S.bits.push({
      g,
      floor: floor + 0.28,
      v: new THREE.Vector3(rand(-4.2, 4.2), rand(6, 12), rand(-1.5, 3)),
      w: new THREE.Vector3(rand(-9, 9), rand(-9, 9), rand(-9, 9)),
    });
  }
  h.root.visible = false;
}
export function fallBits(S, dt) {
  for (const b of S.bits || []) {
    if (b.still) continue;
    b.v.y -= 26 * dt;
    b.g.position.addScaledVector(b.v, dt);
    b.g.rotation.x += b.w.x * dt;
    b.g.rotation.y += b.w.y * dt;
    b.g.rotation.z += b.w.z * dt;
    if (b.g.position.y < -14) {
      b.still = true;
      b.g.visible = false;
      continue;
    }
    if (S.vault?.hole?.(b.g.position.x, b.g.position.z)) {
      if (b.g.position.y < -14) {
        b.still = true;
        b.g.visible = false;
      }
      continue;
    }
    if (b.g.position.y < b.floor && b.g.position.y > -1 && b.v.y < 0) {
      b.g.position.y = b.floor;
      if (b.v.y > -2.2) {
        b.still = true;
        continue;
      }
      b.v.y *= -0.42;
      b.v.x *= 0.6;
      b.v.z *= 0.6;
      b.w.multiplyScalar(0.5);
    }
  }
}
// The way out of the pit: straight up along its inside, then a jump over the edge. k runs from 0 to 1.
function climb(o, k, x0, x1, y, from, z, hop) {
  const a = Math.min(1, k / 0.6),
    b = Math.max(0, (k - 0.6) / 0.4);
  o.position.set(mix(x0, x1, b), a < 1 ? mix(y - 7.5, y + 0.6, a) : mix(y + 0.6, y, b * b) + hop * Math.sin(Math.PI * b), mix(from, z, b));
}
export function poseSad(h, t) {
  const k = h.sad,
    s = Math.sin(t * 1.6 + h.x);
  h.head.rotation.x = 0.42 * k;
  h.head.rotation.y = 0.28 * k * Math.sin(t * 2.6 + h.x) * (h.id === 'kilroy' ? 1 : 0.35);
  h.body.rotation.x = 0.1 * k;
  h.body.rotation.z = 0.025 * s;
  for (const [a, d] of [
    [h.armR, 1],
    [h.armL, -1],
  ])
    a.rotation.x = a.keeps ? mix(-1.02, -0.5, k) : mix(-0.3, 0.12 + 0.03 * s * d, k);
  // staring up at him: head back, leaning away, hands half up and shaking
  const f = h.fear || 0;
  if (f) {
    h.head.rotation.x -= 0.42 * f;
    h.head.rotation.y *= 1 - f;
    h.body.rotation.x -= 0.07 * f;
    h.body.rotation.z += 0.03 * f * Math.sin(t * 34 + h.x);
    for (const [a, d] of [
      [h.armR, 1],
      [h.armL, -1],
    ])
      a.rotation.x = mix(a.rotation.x, a.keeps ? -1.02 : -1.5 + 0.07 * Math.sin(t * 31 + d), f);
  }
}
// Running for their lives: up and down across the screen, arms in the air, turning round at the edges.
export function poseRun(h, dt) {
  h.run = Math.min(1, h.run + dt * 2.5);
  h.hit = Math.max(0, (h.hit || 0) - dt * 1.6);
  const was = h.x,
    dir = Math.cos(h.pack.ph);
  h.x = h.off + 0.18 * h.run * Math.sin(h.a * 0.37 + h.off) + h.E * Math.sin(h.pack.ph);
  h.a = (h.a || 0) + (Math.max(Math.abs(h.x - was), dt * 2.2) / 2.1) * Math.PI;
  stride(h, h.a, true);
  const tumble = Math.sin(Math.PI * h.hit);
  h.root.position.set(h.x, h.base + Math.abs(Math.cos(h.a)) * 0.3 + tumble * 1.3, mix(h.root.position.z, h.lane, h.run));
  h.root.rotation.set(0.13, 1.25 * Math.max(-1, Math.min(1, dir * 2.4)) * h.run + h.hit * h.hit * 12.566, tumble * 0.7, 'YXZ');
  h.body.rotation.x = 0;
  h.head.rotation.set(-0.12, -0.5 * dir, 0);
}
// Where they run: always in front of his belly, as deep and as small as it takes to show them from hat to feet, with the feet just above the reels, but never under the ground.
function ground(S, D, h) {
  const F = S.frame,
    half = D.px * 14.4,
    tall = (F.hip - F.top) * T('over.runners'),
    p = h.root.position.clone(),
    k = h.root.scale.x;
  let d = (5.6 * 0.95 * half) / tall,
    s = 0.95;
  const v = S.villain,
    b = new THREE.Box3(),
    v0 = v.root.position.clone(),
    vs = v.root.scale.x;
  v.root.position.copy(D.at);
  v.root.scale.setScalar(v.size * D.z);
  v.root.updateMatrixWorld(true);
  for (const o of v.body.children) if (o !== v.armL && o !== v.armR && o !== v.cape) b.expandByObject(o);
  D.front = b.max.z;
  D.half = Math.max(D.at.x - b.min.x, b.max.x - D.at.x);
  D.rest = [v.armR, v.armL].map((a, i) => {
    const s = i ? 1 : -1,
      r0 = a.rotation.clone(),
      c = new THREE.Box3();
    let z = 0.14;
    for (; z < 1.3; z += 0.06) {
      a.rotation.set(hang(D, i) - 0.07, 0, s * z);
      a.updateMatrixWorld(true);
      c.setFromObject(a, true);
      if (c.min.y > 0.8 || (Math.max(-c.min.x, c.max.x) < D.half + 0.9 && (D.K > 1 || c.max.z < D.front + 0.4))) break;
    }
    a.rotation.copy(r0);
    return z;
  });
  v.root.position.copy(v0);
  v.root.scale.setScalar(vs);
  D.back = b.min.z;
  D.sway = D.arm === 'gun' || D.arm === 'guards' ? 0 : Math.min(2, D.E * 0.55);
  const most = (17.6 - b.max.z) / D.K - 1.5;
  if (d > most) {
    s *= most / d;
    d = most;
  }
  const z = 17.6 - d;
  h.root.position.set(0, 0, z);
  for (let i = 0; i < 4; i++) {
    h.root.updateWorldMatrix(true, true);
    h.root.position.y += ((S.toScreen(h.root)[1] - F.hip + tall * 0.03) * d) / half;
  }
  const y = Math.max(0.12, h.root.position.y);
  h.root.position.copy(p);
  h.root.scale.setScalar(k);
  h.root.updateWorldMatrix(true, true);
  D.E = Math.max(1.6, Math.min(8, ((S.w / 2) * d) / half - 1.2));
  D.look.set(-D.E * 0.4, y + 2, z);
  return { y, z, s };
}
// Where he goes: behind the explorers, with his head right under the logos and his hips low behind them, on any shape of screen.
function loom(S) {
  const v = S.villain,
    F = S.frame,
    high = F.hip - F.top,
    half = S.h / 2 / Math.tan(S.camera.fov / 114.592),
    k = half / 17.5,
    tall = high * T('over.villain');
  let z = tall / (v.reach * v.size * k);
  const at = v.at.clone().add(S.acts.spot(S.w / 2, F.top + tall, k));
  at.y -= v.hip * v.size * (z - 1);
  // whoever holds a weapon stands further back and is that much bigger: it looks the same, but the weapon stays clear of the explorers
  const K = { sinister: 1.42, nganpa: 1.2, emperor: 1.3 }[S.region.skins.emperor] || 1,
    eye = new THREE.Vector3(0, 5.2, 17.6);
  at.sub(eye).multiplyScalar(K).add(eye);
  z *= K;
  const who = S.region.skins.emperor,
    arm = who === 'sinister' ? 'gun' : who === 'nganpa' ? 'sword' : who === 'emperor' ? 'guards' : 'fists',
    px = half / 14.4,
    D = {
      K,
      up: 0,
      climb: 1,
      aside: 0,
      ph: 0,
      l: 0,
      r: 0,
      down: 0,
      kick: 0,
      clapK: 0,
      clapT: 0,
      dx: 0,
      at,
      z,
      arm,
      px,
      heads: F.top + high * 0.66,
      E: Math.max(1.6, Math.min(6.5, S.w / 2 / px - 1.3)),
      look: new THREE.Vector3(0, 2, 4),
      done() {},
    };
  if (arm === 'gun') {
    const roll = v.armR.wrist.rotation.z;
    D.gun = revolver();
    D.gun.traverse((o) => {
      o.castShadow = true;
    });
    v.armR.wrist.rotation.z = 0;
    v.armR.grip.add(D.gun);
    D.done = () => {
      v.armR.wrist.rotation.z = roll;
      S.discard([D.gun]);
      v.armR.rotation.set(0, 0, 0);
    };
  }
  const undo = D.done;
  D.done = () => {
    undo();
    S.discard([D.guest?.root, ...(D.men || []).map((q) => q.root)]);
  };
  return D;
}
const V1 = new THREE.Vector3(),
  V2 = new THREE.Vector3(),
  Q1 = new THREE.Quaternion();
// Turns the whole arm until the barrel points at the spot.
function takeAim(v, gun, spot, D) {
  const a = v.armR,
    r = (D.turn ||= { x: -0.6, y: 0 });
  a.rotation.order = 'YXZ';
  v.root.updateWorldMatrix(true, true);
  v.body.getWorldQuaternion(Q1).invert();
  for (let i = 0; i < 4; i++) {
    a.rotation.set(r.x, r.y, 0);
    a.updateWorldMatrix(false, true);
    a.getWorldPosition(V1);
    V2.copy(spot).sub(V1).applyQuaternion(Q1).normalize();
    const Y = Math.atan2(V2.x, V2.z),
      P = Math.min(-0.05, Math.asin(V2.y));
    V1.set(0, 0.5, 0.866).transformDirection(gun.matrixWorld).applyQuaternion(Q1);
    r.y = Math.max(-1.1, Math.min(0.45, r.y + 0.5 * (Y - Math.atan2(V1.x, V1.z))));
    r.x = Math.max(-1.2, Math.min(-0.1, r.x - 0.5 * (P - Math.asin(V1.y))));
  }
}
const POKE = 2.9; // so many seconds into the clapping he pokes himself with his hook
function golfClap(q, D, t) {
  const k = D.clapK,
    c = (D.clapT * T('acts.clapHz')) % 1,
    o = c < 0.3 ? 1 - Math.pow(1 - c / 0.3, 2) : c < 0.55 ? 1 : 1 - Math.pow((c - 0.55) / 0.45, 2);
  for (const [m, s] of [
    [q.armL, 1],
    [q.armR, -1],
  ]) {
    m.rotation.order = 'YXZ';
    m.rotation.set(
      mix(m.rotation.x, -1.13 - s * 0.05, k),
      mix(m.rotation.y, -s * (0.86 - o * (s > 0 ? 0.12 : 0.42)), k),
      m.rotation.z * (1 - k),
    );
  }
  q.head.rotation.x = k * (0.05 + 0.05 * Math.sin(t * 2.4));
  q.head.rotation.z = 0;
  const p = D.clapT - POKE;
  if (p > -0.3) {
    // the hook misses his hand and goes up into his chin; he jumps, shakes it off and gives the hook a hard look
    const s01 = (a, b) => {
        const x = Math.max(0, Math.min(1, (p - a) / (b - a)));
        return x * x * (3 - 2 * x);
      },
      stop = s01(-0.3, -0.1),
      jab = s01(-0.22, 0) * (1 - s01(0.22, 0.45)),
      away = s01(0.22, 0.5),
      look = s01(0.95, 1.25),
      hurt = s01(0, 0.08) * (1 - s01(0.5, 0.95)),
      shake = away * (1 - look) * Math.sin(p * 34) * 0.16;
    const L = q.armL.rotation,
      R = q.armR.rotation;
    L.x = mix(L.x, mix(-1.35, -2.3, jab) + shake, Math.max(stop, away));
    L.y = mix(L.y, mix(mix(0.15, -0.15, look), -0.95, jab), Math.max(stop, away));
    R.x = mix(R.x, -0.55, away);
    R.y = mix(R.y, 0.1, away);
    q.head.rotation.x += -0.42 * hurt + 0.16 * look;
    q.head.rotation.y = mix(q.head.rotation.y * (1 - away), 0.55, look);
    q.head.rotation.z = 0.14 * hurt;
    q.root.position.y += 0.55 * Math.sin(Math.PI * Math.max(0, Math.min(1, p / 0.32)));
  }
  if (D.gun) D.gun.scale.setScalar(Math.max(0.001, 1 - k));
}
// The guards: after their man at a run, a little faster than he is; with nobody left they stand guard on either side.
function poseMen(D, dt, t) {
  D.men.forEach((q, i) => {
    const s = i ? 1 : -1,
      m = q.mark && !q.mark.gone ? q.mark : null,
      goal = m ? Math.max(-D.E - 0.7, Math.min(D.E + 0.7, m.x + s * 1.35)) : s * D.E * 0.66,
      go = q.up < 0.99 ? 0 : Math.max(-1, Math.min(1, (goal - q.x) * 1.6)) * D.E * (m ? 3 : 1.4) * dt,
      moving = Math.min(1, Math.abs(go) / (D.E * dt + 1e-6));
    q.ran = m ? (q.ran || 0) + dt : 0;
    q.x += go;
    q.a += (Math.max(Math.abs(go), m ? dt * 3 : 0) / 2.1) * Math.PI;
    if (Math.abs(go) > 0.3 * D.E * dt) q.face = Math.sign(go);
    else if (!m) q.face += (-s * 0.35 - q.face) * Math.min(1, dt * 5);
    const k = m ? 1 : moving;
    stride(q, q.a, false);
    if (!m) for (const l of [q.step.L, q.step.R]) l.rotation.x *= k;
    brandish(q, q.a, q.down);
    if (!m && !q.down) {
      q.armR.rotation.x = mix(-0.8, q.armR.rotation.x, k);
      q.armL.rotation.x = mix(-0.3, q.armL.rotation.x, k);
    }
    if (q.up < 0.99) climb(q.root, q.up, q.x, q.x, q.y, q.from, q.z, 1.1);
    else q.root.position.set(q.x, q.y + Math.abs(Math.cos(q.a)) * 0.25 * k, q.z);
    const c = 1 - Math.max(0, Math.min(1, (q.up - 0.75) / 0.24));
    q.armR.rotation.x = mix(q.armR.rotation.x, -2.9, c);
    q.armL.rotation.x = mix(q.armL.rotation.x, -2.9, c);
    q.root.rotation.set((0.12 * k + 0.2 * q.down) * (1 - c), 1.2 * q.face * (1 - c), 0, 'YXZ');
    q.head.rotation.y = 0.1 * Math.sin(t + i);
  });
}
// Climbing out: both arms straight up, then down again round the outside, so they never sweep through the explorers.
const OUT = 1.1,
  STEP = 1.5,
  hang = (D, left) => (!left && (D.arm === 'gun' || D.arm === 'sword') ? -2.3 : -0.35); // a weapon is held up
function reachUp(v, k, up, lean = 0) {
  for (const [a, s] of [
    [v.armR, -1],
    [v.armL, 1],
  ]) {
    a.rotation.x = mix(a.rotation.x, -2.75, k);
    a.rotation.z = mix(a.rotation.z, s < 0 ? lean : 0, k) + (up && s < 0 ? 0 : s * OUT * Math.sin(Math.PI * k));
  }
}
// The villain behind them: D.up = risen, climb = arms up over the edge, aside = a step back, l / r = how far an arm is raised, down = the blow, mark = the one he is after.
export function poseDoom(S, dt) {
  const D = S.doom,
    v = S.villain,
    t = S.time;
  if (!v) return;
  const ease = 1 - Math.exp(-dt * 7);
  const side =
    D.mark && !D.mark.gone && D.arm !== 'gun' && D.arm !== 'guards' ? Math.max(-1, Math.min(1, (D.mark.x / D.E) * 1.6)) * D.sway : 0;
  D.dx += (side - D.dx) * ease;
  const run = S.crew.filter((h) => h.run && !h.gone);
  if (run.length) D.ph += ((dt * run[0].run * Math.PI * 2000) / T('over.runMs')) * (1 - 0.75 * Math.max(...run.map((h) => h.hit || 0)));
  v.root.scale.setScalar(v.size * D.z);
  v.root.rotation.y = D.yaw = (D.yaw || 0) + ((D.gun && D.mark ? 0.35 + (0.55 * D.mark.x) / D.E : 0) - (D.yaw || 0)) * ease;
  v.root.position.copy(D.at);
  v.root.position.x += D.dx;
  v.root.position.z -= STEP * D.aside;
  v.root.position.y -= (1 - D.up) * ((v.reach + v.hip) * v.size * D.z + 1);
  v.body.rotation.x =
    (D.gun ? 0 : -0.1 * Math.max(D.l, D.r) * (1 - D.down)) + (v.beast ? 0.1 : 0.3) * D.down * Math.max(D.l, D.r) - 0.05 * D.kick;
  v.body.rotation.z = (D.gun ? 0 : 0.1 * (D.l - D.r)) + 0.02 * Math.sin(t * 1.3);
  v.head.rotation.y = D.mark ? (0.35 * D.mark.x) / D.E : 0.1 * Math.sin(t * 0.9);
  for (const [a, k, s] of [
    [v.armR, D.r, -1],
    [v.armL, D.l, 1],
  ]) {
    a.rotation.x = mix(
      hang(D, s > 0) + 0.06 * Math.sin(t * 1.5 + s),
      mix(-2.75, D.arm === 'sword' ? -1.25 : v.beast ? -1.42 : -1.1, D.down),
      k,
    );
    a.rotation.y = 0;
    a.rotation.z =
      s *
      (mix(D.rest?.[s > 0 ? 1 : 0] ?? 0.14, 0.34 - 0.2 * D.down, k) +
        (s < 0 && hang(D) < -1 ? 0 : OUT) * Math.sin(Math.PI * k) * (1 - D.down));
  }
  if (D.climb && D.arm !== 'guards') reachUp(v, D.climb, hang(D) < -1, D.arm === 'sword' ? -0.3 : 0);
  if (D.men || D.arm === 'guards') {
    v.armR.rotation.x = mix(-0.35, -2.3, D.r);
    v.armR.rotation.z = -mix(D.rest[0], 0.3, D.r) - 0.6 * Math.sin(Math.PI * D.r);
    v.body.rotation.x = v.body.rotation.z = 0;
    if (D.climb) reachUp(v, D.climb);
    if (D.men) poseMen(D, dt, t);
  }
  if (D.gun && D.r > 0) {
    if (D.mark && !D.mark.gone) {
      D.mark.body.getWorldPosition(V1);
      D.look.lerp(V1.setY(V1.y + 0.6), 1 - Math.exp(-dt * 14));
    }
    const a = v.armR,
      x = a.rotation.x,
      z = a.rotation.z;
    takeAim(v, D.gun, D.look, D);
    a.rotation.set(mix(x, D.turn.x, D.r) - 0.22 * D.kick, D.turn.y * D.r, z * (1 - D.r));
  }
  if (D.guest) {
    const q = D.guest;
    climb(q.root, D.guestUp || 0, 0, 0, D.guestY, D.guestFrom, D.guestZ, 1.1);
    q.armL.rotation.set(-0.35, 0, 0.12);
    q.armR.rotation.set(-0.35, 0, -0.12);
    q.head.rotation.y = 0.12 * Math.sin(t * 0.8);
  }
  if (D.clapper) {
    D.clapK = Math.min(1, D.clapK + dt * 4);
    const n = Math.floor(D.clapT * T('acts.clapHz'));
    D.clapT += dt;
    if (Math.floor(D.clapT * T('acts.clapHz')) > n && D.clapK > 0.7 && D.clapT < Math.min(POKE - 0.25, T('over.clapSec'))) sfx('clap');
    golfClap(D.clapper, D, t);
  }
}
