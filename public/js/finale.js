// The ending of set 7419's comic, all of it inside the temple: the explorers give the stone Guardian his golden sword, shield and helmet,
// his eyes blaze, RRUUUMMMBLE, the wall behind him comes down, and there is the Golden Dragon.
import { THREE, Kit, canvasTexture, holdAcross } from './models.js';
import { wornLoot, HELD } from './treasure.js';
import { pippin, johnny, kilroy, jinglee } from './cast.js';
import { REGIONS } from './regions.js';
import { T, tween, wait } from './core.js';
import { mix, clamp, rand, rng } from './util.js';

const V3 = (...a) => new THREE.Vector3(...a);
const SOFT = [0.45, 0, 0.25, 1],
  KICK = [0.3, 0, 0.3, 1.4];

// ---------- the temple ----------
const DARK = [0x5a5c66, 0x4c4e58, 0x666874, 0x43454f],
  PALE = [0x99a096, 0x8a9188, 0xa7ada2, 0x7d847c],
  WOOD = 0x3b2a22,
  RED = 0x9c2a18,
  PLANK = [0x8a5c30, 0x7a4f28, 0x966a3a, 0x6e4523];
const HALF = 7.2,
  WALL = -4.4,
  ROW = 1.22,
  BRICK = 2.4,
  ROWS = 11; // half the width of the wall that falls, where it stands, and its stones
const sheet = (w, h, draw) =>
  new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(256, 256, draw),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      fog: false,
    }),
  );
const glowSheet = (w, h, rgb) =>
  sheet(w, h, (g) => {
    const G = g.createRadialGradient(128, 128, 4, 128, 128, 128);
    G.addColorStop(0, `rgba(${rgb},1)`);
    G.addColorStop(0.45, `rgba(${rgb},.42)`);
    G.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = G;
    g.fillRect(0, 0, 256, 256);
  });
// the comic's spikes of light around the dragon
const raySheet = (w, h) =>
  sheet(w, h, (g) => {
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * 6.2832,
        d = 0.045 + (0.03 * ((i * 7) % 5)) / 4;
      g.beginPath();
      g.moveTo(128, 128);
      g.arc(128, 128, 126, a - d, a + d);
      g.closePath();
      const G = g.createRadialGradient(128, 128, 30, 128, 128, 126);
      G.addColorStop(0, 'rgba(255,226,140,0)');
      G.addColorStop(0.45, 'rgba(255,226,140,.75)');
      G.addColorStop(1, 'rgba(255,200,90,0)');
      g.fillStyle = G;
      g.fill();
    }
  });
function courses(k, r, cols, { x0, x1, z, rows = ROWS, hole = 0, deep = 0.9, ry = 0, at = (x, y) => ({ x, y, z }) }) {
  for (let y = 0; y < rows; y++)
    for (let x = x0 - (y % 2 ? BRICK / 2 : 0), n = 0; x < x1; x += BRICK, n++) {
      const a = Math.max(x0, x),
        b = Math.min(x1, x + BRICK);
      if (b - a < 0.15 || (hole && a < hole && b > -hole)) continue;
      k.box(b - a - 0.05, ROW - 0.05, deep, cols[Math.floor(r() * 4)], { ...at((a + b) / 2, ROW * (y + 0.5)), ry });
    }
}
function buildTemple() {
  const root = new THREE.Group(),
    hall = new THREE.Group(),
    vault = new THREE.Group(),
    r = rng(11);
  root.add(hall, vault);
  // the dark hall where the Guardian stands
  let k = new Kit();
  k.box(110, 0.5, 26, 0x2c2d34, { y: -0.27, z: 8 });
  for (let x = -5; x <= 5; x++)
    for (let z = 0; z < 4; z++)
      k.box(2.34, 0.08, 2.34, [0x3a3b44, 0x34353d, 0x40414b][Math.floor(r() * 3)], {
        x: x * 2.4 + (z % 2) * 1.2,
        y: 0.0,
        z: -2.6 + z * 2.4,
      });
  k.box(7.6, 0.5, 4.6, 0x565862, { y: 0.25, z: 0.1 }).box(5.4, 0.45, 3.4, 0x666874, { y: 0.7, z: 0.1 });
  courses(k, r, DARK, { x0: -43.2, x1: 43.2, z: WALL, hole: HALF });
  for (const s of [-1, 1]) {
    courses(k, r, DARK, { x0: -4, x1: 9, ry: Math.PI / 2, at: (z, y) => ({ x: s * 12.2, y, z }) });
    k.box(0.9, 13.6, 0.9, WOOD, { x: s * (HALF + 0.35), y: 6.8, z: WALL + 0.75 })
      .box(0.8, 13.6, 0.8, WOOD, { x: s * 11.5, y: 6.8, z: WALL + 0.9 })
      .box(0.6, 3.4, 0.6, WOOD, { x: s * (HALF - 0.75), y: 9.5, z: WALL + 0.75, rz: s * 0.75 });
  }
  k.box(26, 0.9, 1.0, WOOD, { y: 11.1, z: WALL + 0.8 });
  hall.add(k.build());
  // the wall behind him, stone by stone, so it can come down
  const spots = [];
  for (let y = 0; y < ROWS; y++)
    for (let x = -HALF - (y % 2 ? BRICK / 2 : 0); x < HALF; x += BRICK) {
      const a = Math.max(-HALF, x),
        b = Math.min(HALF, x + BRICK);
      if (b - a > 0.15) spots.push([(a + b) / 2, ROW * (y + 0.5), b - a - 0.05]);
    }
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.6, envMapIntensity: 0.7 }),
    many = (geo, n) => {
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.frustumCulled = false;
      root.add(m);
      return m;
    },
    wall = many(new THREE.BoxGeometry(1, ROW - 0.05, 0.9), spots.length),
    col = new THREE.Color(),
    O = new THREE.Object3D();
  const put = (m, i, b) => {
    O.position.set(b.x, b.y, b.z);
    O.rotation.set(b.rx || 0, b.ry || 0, b.rz || 0);
    if (b.w > 0) O.scale.set(b.w, b.h || 1, b.d || 1);
    else O.scale.setScalar(0);
    O.updateMatrix();
    m.setMatrixAt(i, O.matrix);
  };
  const stones = spots.map(([x, y, w], i) => {
    const b = {
      x,
      y,
      w,
      z: WALL,
      go: 0.12 + 0.055 * Math.abs(x) + 0.03 * y + rand(0, 0.35),
      vx: x * rand(0.1, 0.5),
      vy: rand(-1, 1.5),
      vz: rand(1.5, 5.5),
      sx: rand(-4, 4),
      sy: rand(-2, 2),
      sz: rand(-3, 3),
    };
    wall.setColorAt(i, col.set(DARK[Math.floor(r() * 4)]));
    put(wall, i, b);
    return b;
  });
  // loose rocks from the ceiling
  const rocks = Array.from({ length: 26 }, () => ({ y: -9, x: 0, z: 0, w: 0, vy: 0 })),
    rubble = many(new THREE.IcosahedronGeometry(0.5, 0), rocks.length);
  rocks.forEach((b, i) => {
    rubble.setColorAt(i, col.set([0x7c7264, 0x6a6258, 0x8c8272][i % 3]));
    put(rubble, i, b);
  });

  // behind the wall: a high stone room with red beams, slit windows and a plank floor
  k = new Kit();
  const Z = -10.5;
  courses(k, r, PALE, { x0: -43.2, x1: 43.2, z: Z, rows: 13 });
  k.box(9.5, 0.55, 5.4, 0x8f968c, { y: 0.28, z: -5.6 });
  for (let i = 0, x = -40; x < 40; i++, x += 1.3) k.box(1.24, 0.3, 24, PLANK[Math.floor(r() * 4)], { x: x + 0.65, y: -0.13, z: 0.5 });
  for (const s of [-1, 1]) {
    k.box(0.85, 16, 0.85, RED, { x: s * 8.6, y: 8, z: Z + 1.2 })
      .box(0.6, 5.2, 0.6, RED, { x: s * 7.1, y: 9.3, z: Z + 1.2, rz: s * 0.85 })
      .box(0.85, 16, 0.85, RED, { x: s * 13.5, y: 8, z: Z + 4 });
  }
  k.box(40, 0.85, 0.85, RED, { y: 11.6, z: Z + 1.2 });
  const sky = new THREE.MeshBasicMaterial({ color: 0x9fd8f2, toneMapped: false });
  for (const x of [-5.2, 0.2, 5.4]) {
    k.box(1.25, 2.7, 0.3, 0x5c635c, { x, y: 9.0, z: Z + 0.42 });
    const w = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 2.2), sky);
    w.position.set(x, 9.0, Z + 0.6);
    vault.add(w);
  }
  vault.add(k.build());
  const rays = raySheet(34, 30),
    glow = glowSheet(19, 15, '255,190,80');
  rays.position.set(0, 4.4, Z + 1.9);
  glow.position.set(0, 4.2, Z + 2.2);
  vault.add(rays, glow);

  // every light is there from the start: adding one later makes the picture stutter
  const torch = new THREE.PointLight(0xffc98a, 0, 34, 1.3),
    gold = new THREE.PointLight(0xffcf70, 0, 30, 1.2);
  torch.position.set(0, 7.4, 7);
  gold.position.set(-2, 6.4, -1.6);
  root.add(torch, gold);
  // a cloud of dust right in front of the camera, to change places behind
  const dust = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 50),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(256, 256, (g) => {
        g.fillStyle = '#8d8272';
        g.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 70; i++) {
          const x = rand(0, 256),
            y = rand(0, 256),
            z = rand(20, 60),
            G = g.createRadialGradient(x, y, 0, x, y, z),
            c = i % 2 ? '176,166,146' : '104,95,82';
          G.addColorStop(0, `rgba(${c},.35)`);
          G.addColorStop(1, `rgba(${c},0)`);
          g.fillStyle = G;
          g.fillRect(0, 0, 256, 256);
        }
      }),
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    }),
  );
  dust.renderOrder = 50;
  dust.position.set(0, 4, 9);
  root.add(dust);
  hall.traverse((m) => {
    m.castShadow = false;
  });
  vault.traverse((m) => {
    m.castShadow = false;
  });
  vault.visible = false;

  const out = {
    group: root,
    torch: 1,
    gold: 0,
    rain: 0,
    dust: 0,
    down: 0,
    age: 0,
    fall() {
      out.down = 1;
      vault.visible = true;
    },
    enter() {
      hall.visible = wall.visible = false;
      vault.visible = true;
      out.rain = 0;
    },
    tick(t, dt) {
      const g = 24;
      torch.intensity = 120 * out.torch * (0.92 + 0.08 * Math.sin(t * 11) * Math.sin(t * 3.7));
      gold.intensity = 55 * out.gold;
      glow.material.opacity = out.gold * (0.2 + 0.03 * Math.sin(t * 5));
      rays.material.opacity = 0.2 * out.gold;
      rays.rotation.z = t * 0.05;
      dust.material.opacity = clamp(out.dust);
      dust.visible = out.dust > 0.005;
      dust.rotation.z = 0.1 * Math.sin(t);
      if (out.down && wall.visible) {
        out.age += dt;
        stones.forEach((b, i) => {
          if (out.age < b.go) return;
          b.vy -= g * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.z += b.vz * dt;
          if (b.y < 0.5 && b.vy < 0) {
            b.y = 0.5;
            b.vy *= -0.28;
            b.vx *= 0.6;
            b.vz *= 0.6;
            b.sx *= 0.5;
            b.sz *= 0.5;
          }
          b.rx = (b.rx || 0) + b.sx * dt;
          b.ry = (b.ry || 0) + b.sy * dt;
          b.rz = (b.rz || 0) + b.sz * dt;
          put(wall, i, b);
        });
        wall.instanceMatrix.needsUpdate = true;
      }
      rocks.forEach((b, i) => {
        if (b.y < 0.1) {
          if (Math.random() > out.rain * dt * 2.2) {
            if (b.w) {
              b.w = Math.max(0, b.w - dt * 2);
              put(rubble, i, b);
            }
            return;
          }
          Object.assign(b, {
            x: rand(-8, 8),
            y: rand(12, 15),
            z: rand(-3, 4),
            w: rand(0.5, 1.5),
            h: rand(0.5, 1.2),
            d: rand(0.6, 1.3),
            vy: rand(-6, 0),
            rx: rand(0, 6),
            rz: rand(0, 6),
          });
        }
        b.vy -= g * dt;
        b.y += b.vy * dt;
        b.rx += 4 * dt;
        b.rz += 3 * dt;
        put(rubble, i, b);
      });
      rubble.instanceMatrix.needsUpdate = true;
    },
  };
  return out;
}

// ---------- the story ----------
// on: { start, hit(i, x, y), wake, word(text, x, y, size, tilt), bubble(text, x, y, ms), rumble(ms), collapse, reveal, flash(x, y), claim }
export async function runFinale(S, on) {
  const q = S.stone;
  if (!q) return;
  const scene = S.scene,
    gl = S.renderer.domElement,
    act = (n, ...a) => on[n]?.(...a),
    at = (o) => S.toScreen(o),
    bubble = (h, text, ms = 2300) => {
      const [x, y] = at(h.head);
      act('bubble', text, x, y - S.h * 0.05, ms);
    };
  // 1. into the temple, behind a black screen
  await tween(380, (t) => {
    gl.style.opacity = 1 - t;
  });
  S.resetFinale();
  S.finaleOn = true;
  const v = (S.vault = buildTemple());
  scene.add(v.group);
  for (const o of [S.set.group, S.emp.root, S.villain.root, S.weather, S.sky]) o.visible = false;
  q.root.visible = true;
  S.pushIn(false);
  S.dragonIn = 0;
  S.dim = 0.3;
  scene.environmentIntensity = 0.42;
  const enter = (rig, x, z, ry) => {
    rig.root.rotation.y = ry;
    rig.root.traverse((o) => {
      o.castShadow = true;
    });
    scene.add(rig.root);
    Object.assign(rig, { x, z, y: 0, cheer: 0, reach: 0, hand: 'armR' });
    rig.root.position.set(x, 0, z);
    S.crew.push(rig);
    return rig;
  };
  const carry = (h, item, limb, p, s) => {
    const m = (h.m = new THREE.Object3D());
    h.item = item;
    m.position.set(...p);
    m.scale.setScalar(s);
    h.armR.rotation.x = -0.75;
    if (item === 'sword') h.armR.wrist.rotation.z = 0.3;
    (item === 'shield' ? holdAcross(h[limb], -1) : item === 'sword' ? h[limb].grip : h.body).add(m);
    return h;
  };
  const dr = carry(enter(kilroy(), -5.0, 2.2, 1.0), 'shield', 'armR', [0, 0, 0], HELD),
    jt = carry(enter(johnny(), 4.7, 2.2, -1.0), 'sword', 'armR', [0, 0, 0], HELD),
    pp = carry(enter(pippin(), 7.3, 1.0, -0.9), 'helmet', 'body', [0, 0.86, 1.25], 0.62),
    jl = enter(jinglee(), -7.4, 0.9, 0.9);
  pp.armR.held.visible = false;
  jl.given = true;
  // the Guardian's pose: right arm swing and spread, left arm swing. The sword is fixed in the hand, so the arm alone aims it
  const pose = (S.stonePose = { ax: -0.75, az: -0.1, lx: -0.5 }),
    strikePose = (to, ms, c = SOFT) => {
      const a = { ...pose };
      return tween(
        ms,
        (t) => {
          for (const k in to) pose[k] = mix(a[k], to[k], t);
        },
        c,
      );
    };
  q.root.position.set(0, 0.95, 0.1);
  q.root.rotation.y = 0;
  q.root.scale.setScalar(1.18);
  const wide = S.camera.aspect > 1.9,
    far = wide ? -1.2 : -2.6;
  S.zoom = far - 1.5;
  // only the golden shield, sword and helmet are his; the gems have done their work once those are found
  S.orbit = REGIONS.filter((G) => G.loot.item).map((G, i) => {
    const g = new THREE.Group();
    g.add(wornLoot(G.loot));
    scene.add(g);
    return { g, i, item: G.loot.item, hero: S.crew.find((h) => h.item === G.loot.item), dive: 0 };
  });
  S.cage = { p: V3(...(wide ? [0.4, 5.7, -5.8] : [0.5, 6.1, -6.2])), ry: -1.32, size: wide ? 3.1 : 3.0 };
  S.dragonIn = 1;
  S.update(0);
  S.warm([v.group, S.drg.group, pp.root]);
  S.dragonIn = 0;
  S.update(0);
  await wait(60);
  act('start');
  tween(
    T('finale.riseMs') + 700,
    (t) => {
      S.zoom = mix(far - 1.5, far, t);
    },
    SOFT,
  );
  await tween(450, (t) => {
    gl.style.opacity = t;
  });
  await wait(250);
  bubble(jt, "LET'S SWAP OUR SWORD, SHIELD AND HELMET WITH IT...", 2600);
  await wait(T('finale.orbitMs') + 900);
  // 2. the treasures come home
  for (const p of S.orbit) {
    p.from = p.g.position.clone();
    p.q0 = p.g.quaternion.clone();
    p.s0 = p.g.scale.x;
    await tween(
      T('finale.diveMs'),
      (t) => {
        p.dive = t;
        p.hero.give = clamp(t); // he lets go of it; there is nothing to cheer about yet
      },
      'finale.dive',
    );
    p.done = true;
    p.hero.given = true;
    tween(450, (t) => (p.hero.give = 1 - t), SOFT);
    if (p.hero === pp) pp.armR.held.visible = true;
    q.mounts[p.item].add(p.g);
    p.g.position.set(0, 0, 0);
    p.g.quaternion.identity();
    p.g.scale.setScalar(1);
    q.stone[p.item].visible = false;
    S.impact(1.6);
    act('hit', p.i, ...at(q.mounts[p.item]));
    if (p.i === 1) bubble(jt, '...AND SEE WHAT HAPPENS!', 1500);
    await wait(T('finale.gapMs') * 2.4);
  }
  // 3. his eyes blaze and the machinery starts
  const [gx, gy] = at(q.head),
    w = T('finale.wakeMs'),
    W = S.w;
  await wait(200);
  act('wake', gx, gy);
  S.impact(2);
  act('word', 'WHIRR!', gx + W * 0.27, gy - S.h * 0.02, 5.2, -4);
  strikePose({ ax: -1.25, az: -0.12, lx: -0.7 }, w * 0.6, KICK);
  tween(w * 0.5, (t) => {
    v.torch = 1 - 0.45 * t;
  });
  tween(w, (t) => {
    q.wake(Math.min(1, t * 1.4));
  });
  await wait(w * 0.45);
  act('word', 'CLANK!', gx + W * 0.29, gy + S.h * 0.16, 6, 5);
  S.impact(1);
  bubble(dr, "*IT'S WORKING!*", 1700);
  await wait(w * 0.55 + 350);
  // 4. RRUUUMMMBLE
  const rm = T('finale.rumbleMs');
  act('rumble', rm);
  act('word', 'RRUUUMMMMBLE!', W / 2, gy - S.h * 0.17, 8.6, -5, rm * 0.55);
  v.rain = 1;
  let shake = true;
  (async () => {
    while (shake && S.vault === v) {
      S.shake = Math.max(S.shake, 0.5);
      await wait(60);
    }
  })();
  await wait(rm * 0.3);
  for (const h of S.crew) h.scared = h !== dr; // the old professor has waited for this all his life
  await wait(rm * 0.25);
  bubble(jl, "THIS WHOLE PLACE... *IT'S COMING DOWN!*", rm * 0.45 + 300);
  await wait(rm * 0.45);
  // 5. the wall comes down, and gold light pours through the dust
  S.dragonIn = 1;
  v.fall();
  act('collapse');
  S.impact(3);
  tween(700, (t) => {
    v.gold = 0.7 * t;
  });
  await wait(T('finale.fallMs'));
  await tween(420, (t) => {
    v.dust = t;
  });
  shake = false;
  v.rain = 0;
  v.enter();
  v.gold = 1;
  v.torch = 0.8;
  S.dim = 0.34;
  S.key.shadow.intensity = 0;
  scene.environmentIntensity = 0.6;
  const near = wide ? -0.6 : -2.2;
  S.zoom = near - 1.2;
  // seen from behind, left to right as in the comic: Jing Lee, Dr. Kilroy, Pippin and Johnny
  const gap = wide ? 2.5 : 2.6;
  [jl, dr, pp, jt].forEach((h, i) => {
    h.x = (i - 1.5) * gap;
    h.z = wide ? 5.4 : 5.0;
    h.scared = false;
    h.cheer = 0;
    h.back = i;
    h.root.position.set(h.x, 0, h.z);
    h.root.rotation.y = Math.PI + (1.5 - i) * -0.12;
    h.root.scale.setScalar(wide ? 0.66 : 0.74);
    for (const a of [h.armR, h.armL]) if (!a.keeps) a.wrist.rotation.z = 0;
  });
  q.root.position.set(wide ? 9.2 : 6.9, 0, -5.4);
  q.root.rotation.y = -0.5;
  q.root.scale.setScalar(1.0);
  strikePose({ ax: -0.75, az: -0.1, lx: -0.5 }, 1);
  S.update(0);
  act('reveal');
  await wait(300);
  tween(
    T('finale.revealMs'),
    (t) => {
      S.zoom = mix(near - 1.2, near, t);
    },
    SOFT,
  );
  await tween(
    1100,
    (t) => {
      v.dust = 1 - t;
    },
    [0.2, 0, 0.5, 1],
  );
  const snap = async (n) => {
    for (let i = 0; i < n; i++) {
      S.flash(pp);
      act('flash', ...at(pp.lens));
      await wait(i ? 520 : 260);
    }
  };
  // now they have a reason to cheer
  const hooray = (h) => {
    tween(260, (t) => (h.cheer = t));
    wait(1700).then(() => tween(320, (t) => (h.cheer = 1 - t)));
  };
  bubble(jl, "*WE'VE FOUND IT!*", 2100);
  hooray(jl);
  await wait(750);
  bubble(dr, '*THE GOLDEN DRAGON!*', 2300);
  hooray(dr);
  tween(420, (t) => {
    S.jaw = 0.4 * t;
  });
  await wait(850);
  bubble(pp, 'WHAT A STORY THIS WILL MAKE!', 2600);
  await snap(3);
  tween(420, (t) => {
    S.jaw = 0.4 * (1 - t);
  });
  bubble(jt, "IT'S BEEN A TOUGH EXPEDITION, MATES, BUT IT WAS WORTH IT!", 3000);
  await wait(1900);
  await snap(1);
  await wait(700);
  // 6. and he wakes up
  for (const h of S.crew) h.cheer = h === pp ? 0 : 1;
  tween(700, (t) => {
    S.excite = 1.6 * t;
  });
  snap(2);
  await S.dragonStrike(() => act('claim'));
}
