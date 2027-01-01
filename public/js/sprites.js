// Renders 3D symbols into 2D images so the reels cost almost nothing to draw. Shared ones are made once;
// each region's own set replaces the last one, which keeps memory flat on tablets.
import { brickFlame } from './flame.js';
import { THREE, makeEnvironment, buildChest, buildStud, Kit, arm } from './models.js';
import { buildLetter } from './letters.js';
import { CAST, GEAR, runner, stride, balloonKit } from './cast.js';
import { planeKit, propKit, NOSE } from './biplane.js';
import { elephant } from './elephant.js';
import { gesture } from './gestures.js';
import { LANDMARK, wheelGate } from './scenes.js';
import { Dragon } from './dragon.js';
import { REGIONS, STUDS } from './regions.js';
import { tornPath, trace } from './parchment.js';
import { dragonShape } from './boxmap.js';
import { buildLoot, buildGem } from './treasure.js';
import { cardFront, factorIcon } from './cards.js';
import { canvas } from './util.js';
import { aeroBalloon } from './flight.js';
export const SPR = {};
const FRAMES = 12;
let r, scene, cam, key, rim;
// Portraits: [centre y, half height] in model units
const CROP = {
  tygurah: [6.4, 3.05],
  yeti: [6.35, 3.05],
  junchi: [6.5, 3.15],
  sinister: [4.25, 2.1],
  nganpa: [3.95, 1.95],
  emperor: [3.65, 1.95],
  johnny: [3.85, 1.75],
  johnnyWinter: [3.85, 1.75],
  pippin: [3.75, 1.75],
  pippinSafari: [3.95, 1.85],
  pippinWinter: [4.05, 1.95],
  kilroy: [3.85, 1.8],
  jinglee: [3.95, 1.85],
  sherpa: [4.05, 1.95],
  turbanGuard: [3.9, 1.85],
  strawGuard: [3.7, 1.8],
  statue: [4.0, 2.15],
};

// Character tiles look like the board game's cards: a scorched border around a coloured scene.
function paintCard(g, s, [a, b]) {
  const P = tornPath(s * 0.035, s * 0.035, s * 0.93, s * 0.93, s * 0.035, 9),
    G = g.createLinearGradient(0, 0, 0, s);
  G.addColorStop(0, a);
  G.addColorStop(1, b);
  g.save();
  trace(g, P);
  g.fillStyle = G;
  g.fill();
  g.clip();
  g.globalAlpha = 0.2;
  g.fillStyle = '#ffe0a0';
  for (let i = 0; i < 12; i++) {
    g.beginPath();
    g.moveTo(s / 2, s * 0.5);
    g.arc(s / 2, s * 0.5, s, i * 0.5236, i * 0.5236 + 0.26);
    g.fill();
  }
  g.globalAlpha = 1;
  return P;
}
function endCard(g, s, P, ice) {
  for (const [w, c] of [
    [0.085, 'rgba(40,16,4,.35)'],
    [0.05, 'rgba(40,16,4,.6)'],
  ]) {
    trace(g, P);
    g.lineWidth = s * w;
    g.strokeStyle = c;
    g.stroke();
  }
  g.restore();
  trace(g, P);
  g.lineWidth = s * 0.022;
  g.lineJoin = 'round';
  g.strokeStyle = ice ? '#c4ecff' : '#e0b468';
  g.stroke();
}
// Snow settles on every upward-facing edge: white silhouette minus the same silhouette moved down.
function frost(src, card) {
  const s = src.width,
    o = canvas(s),
    g = o.getContext('2d'),
    sil = canvas(s),
    q = sil.getContext('2d');
  q.drawImage(src, 0, 0);
  q.globalCompositeOperation = 'source-in';
  q.fillStyle = '#fff';
  q.fillRect(0, 0, s, s);
  g.drawImage(sil, 0, 0);
  g.globalCompositeOperation = 'destination-out';
  const d = s * (card ? 0.045 : 0.03);
  for (const dx of [-0.012, 0, 0.012]) g.drawImage(sil, dx * s, d);
  g.globalCompositeOperation = 'source-over';
  const c = src.getContext('2d');
  c.save();
  c.globalCompositeOperation = 'source-atop';
  const G = c.createLinearGradient(0, 0, 0, s);
  G.addColorStop(0, 'rgba(210,240,255,.30)');
  G.addColorStop(0.35, 'rgba(160,215,255,.05)');
  G.addColorStop(1, 'rgba(70,150,220,.28)');
  c.fillStyle = G;
  c.fillRect(0, 0, s, s);
  c.restore();
  c.save();
  c.shadowColor = 'rgba(120,190,240,.9)';
  c.shadowBlur = s * 0.012;
  c.drawImage(o, 0, 0);
  c.restore();
  if (card) {
    // icicles along the bottom of the card, frost ferns in the corners
    c.save();
    c.fillStyle = 'rgba(214,244,255,.92)';
    for (let i = 0; i < 9; i++) {
      const x = s * (0.1 + i * 0.1),
        h = s * (0.04 + (0.055 * ((i * 37) % 5)) / 4);
      c.beginPath();
      c.moveTo(x - s * 0.028, s * 0.055);
      c.lineTo(x + s * 0.028, s * 0.055);
      c.lineTo(x, s * 0.07 + h);
      c.fill();
    }
    c.strokeStyle = 'rgba(225,247,255,.75)';
    c.lineWidth = s * 0.006;
    for (const [cx, cy, a0] of [
      [0.05, 0.95, -0.785],
      [0.95, 0.95, -2.356],
    ])
      for (let i = -2; i <= 2; i++) {
        const a = a0 + i * 0.3,
          L = s * (0.24 - Math.abs(i) * 0.04);
        c.beginPath();
        c.moveTo(cx * s, cy * s);
        c.lineTo(cx * s + L * Math.cos(a), cy * s + L * Math.sin(a));
        for (let j = 1; j < 5; j++)
          for (const k of [-0.7, 0.7]) {
            const x = cx * s + ((L * j) / 5) * Math.cos(a),
              y = cy * s + ((L * j) / 5) * Math.sin(a);
            c.moveTo(x, y);
            c.lineTo(x + L * 0.16 * Math.cos(a + k), y + L * 0.16 * Math.sin(a + k));
          }
        c.stroke();
      }
    c.restore();
  }
}
// Gold and gems catch the light: a soft band slides across, then points on the brightest edges twinkle. Drawn additively on top.
const SHINY = { scimitar: 'gold', shield: 'gold', helmet: 'gold', sword: 'gold' },
  HALO = ['scorpion', 'biplane'], // dark things: a light behind them
  GF = 22;
function glint(src, kind, size = 144) {
  const small = canvas(48),
    q = small.getContext('2d', { willReadFrequently: true });
  q.drawImage(src, 0, 0, 48, 48);
  const d = q.getImageData(0, 0, 48, 48).data,
    P = [];
  for (let i = 0; i < 48 * 48; i++)
    if (d[i * 4 + 3] > 240) P.push([d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2], ((i % 48) + 0.5) / 48, (Math.floor(i / 48) + 0.5) / 48]);
  P.sort((a, b) => b[0] - a[0]);
  const stars = [];
  for (const p of P) {
    if (stars.every((s) => Math.hypot(s[1] - p[1], s[2] - p[2]) > 0.24)) stars.push(p);
    if (stars.length > 3) break;
  }
  const [r, gr, b] = kind === 'gem' ? [255, 255, 255] : [255, 236, 170];
  return Array.from({ length: GF }, (_, f) => {
    const c = canvas(size),
      g = c.getContext('2d'),
      t = f / GF,
      x = size * (-0.7 + (t / 0.5) * 2.1);
    if (t < 0.5) {
      const G = g.createLinearGradient(x, 0, x + size * 0.5, size * 0.28),
        col = (a) => `rgba(${r},${gr},${b},${a})`;
      G.addColorStop(0, col(0));
      G.addColorStop(0.38, col(0.28));
      G.addColorStop(0.5, col(0.85));
      G.addColorStop(0.62, col(0.28));
      G.addColorStop(1, col(0));
      g.fillStyle = G;
      g.fillRect(0, 0, size, size);
      g.globalCompositeOperation = 'destination-in';
      g.drawImage(src, 0, 0, size, size);
      g.globalCompositeOperation = 'lighter';
    }
    stars.forEach(([, px, py], i) => {
      const k = Math.sin(Math.PI * Math.max(0, Math.min(1, ((t + 1.55 - i * 0.17) % 1) / 0.26)));
      if (k <= 0.02) return;
      const R = size * (kind === 'gem' ? 0.15 : 0.12) * k,
        X = px * size,
        Y = py * size,
        H = g.createRadialGradient(X, Y, 0, X, Y, R * 0.8);
      H.addColorStop(0, `rgba(${r},${gr},${b},${0.75 * k})`);
      H.addColorStop(1, `rgba(${r},${gr},${b},0)`);
      g.fillStyle = H;
      g.fillRect(X - R, Y - R, R * 2, R * 2);
      g.fillStyle = `rgba(255,255,255,${k})`;
      g.beginPath();
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 4,
          q = j % 2 ? R * 0.1 : R;
        g.lineTo(X + q * Math.cos(a), Y + q * Math.sin(a));
      }
      g.fill();
    });
    return c;
  });
}
// Grey LEGO rubble for the booby trap: bricks, slopes, faceted rocks and broken pillars.
function bakeRocks() {
  const A = 0xa8b0b5,
    B = 0x68717a,
    D = 0x8a949b,
    E = 0x505962,
    rock = (k, r, col, o) => {
      const g = new THREE.IcosahedronGeometry(r, 1),
        p = g.attributes.position,
        h = {};
      for (let i = 0; i < p.count; i++) {
        const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(2)).join(),
          f = (h[key] ||= 0.78 + 0.34 * Math.random());
        p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f);
      }
      g.computeVertexNormals();
      return k.add(g, col, o);
    };
  const slope = (k, col, x, y) =>
    k
      .slab(
        [
          [-1, 0],
          [1, 0],
          [1, 0.3],
          [0, 1.2],
          [-1, 1.2],
        ],
        1.94,
        col,
        { x, y },
      )
      .stud(x - 0.5, y + 1.2, 0.5, col)
      .stud(x - 0.5, y + 1.2, -0.5, col);
  const L = [
    (k) => k.brick(4, 2, A),
    (k) => k.brick(3, 2, B).brick(2, 2, A, { x: -0.5, y: 1.2 }),
    (k) => slope(slope(k, D, 0, 0).brick(1, 2, B, { x: -1.5 }), B, -1, 1.2),
    (k) => rock(k, 1.5, D, { sx: 1.25, sy: 0.85 }),
    (k) => rock(rock(k, 1.25, B, { sx: 1.2 }), 0.8, A, { x: 1.2, y: -0.5, z: 0.4 }).stud(0, 1.05, 0, B),
    (k) => {
      k.cyl(1, 1, 2.2, A, { seg: 24 }).cyl(1.25, 1.25, 0.35, B, { y: 1.2, seg: 24 });
      for (let i = 0; i < 10; i++) k.cyl(0.14, 0.14, 2.2, E, { x: Math.cos(i * 0.628), z: Math.sin(i * 0.628), seg: 8 });
    },
    (k) => {
      k.brick(3, 2, D, { h: 2.4 });
      for (const [x, y, w, h] of [
        [0, 1.9, 1.9, 0.16],
        [-0.87, 1.25, 0.16, 1.4],
        [0.1, 0.6, 1.7, 0.16],
        [0.87, 0.95, 0.16, 0.8],
        [0.25, 1.3, 1.1, 0.16],
        [-0.3, 1.1, 0.16, 0.5],
      ])
        k.box(w, h, 0.1, E, { x, y, z: 1.0 });
    },
    (k) => rock(k.brick(2, 2, E), 0.95, D, { x: 0.8, y: 1.1 }),
  ];
  const warm = [key.color.getHex(), rim.color.getHex()],
    sky = scene.environmentIntensity;
  key.color.set(0xeef4ff);
  rim.color.set(0x8fa4c0);
  scene.environmentIntensity = 0.45; // cool light, so the stones stay LEGO grey
  SPR.rocks = [];
  r.setSize(210, 210, false);
  cam.position.set(0, 0, 30);
  cam.lookAt(0, 0, 0);
  for (const f of L)
    for (const [x, y, z] of [
      [0.35, 0.5, 0.1],
      [0.5, -0.7, -0.32],
    ]) {
      const k = new Kit();
      f(k);
      const o = k.build(),
        h = new THREE.Group();
      const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
      o.position.sub(c);
      h.add(o);
      h.rotation.set(x, y, z);
      scene.add(h);
      h.updateMatrixWorld(true);
      const s = new THREE.Box3().setFromObject(h).getSize(new THREE.Vector3()),
        half = (Math.max(s.x, s.y) / 2) * 1.02;
      cam.left = cam.bottom = -half;
      cam.right = cam.top = half;
      cam.updateProjectionMatrix();
      r.render(scene, cam);
      const q = canvas(210),
        g = q.getContext('2d');
      g.filter = 'none';
      g.drawImage(r.domElement, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      const G = g.createLinearGradient(0, 0, 0, 210);
      G.addColorStop(0, 'rgba(226,222,210,.12)');
      G.addColorStop(0.5, 'rgba(0,0,0,0)');
      G.addColorStop(1, 'rgba(10,12,16,.42)');
      g.fillStyle = G;
      g.fillRect(0, 0, 210, 210);
      SPR.rocks.push(q);
      scene.remove(h);
      o.traverse((m) => m.geometry?.dispose());
    }
  key.color.set(warm[0]);
  rim.color.set(warm[1]);
  scene.environmentIntensity = sky;
  const cloud = (snow) => () => {
    const c = canvas(160),
      g = c.getContext('2d');
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * 6.3,
        d = Math.random() * 38,
        x = 80 + d * Math.cos(a),
        y = 80 + d * Math.sin(a),
        z = 18 + Math.random() * 24,
        G = g.createRadialGradient(x, y, 0, x, y, z),
        v = 150 + Math.random() * 46;
      G.addColorStop(0, snow ? `rgba(${v + 45},${v + 52},${v + 59},.42)` : `rgba(${v + 14},${v},${v - 24},.34)`);
      G.addColorStop(1, snow ? `rgba(${v + 30},${v + 42},${v + 56},0)` : `rgba(${v},${v - 12},${v - 34},0)`);
      g.fillStyle = G;
      g.fillRect(0, 0, 160, 160);
    }
    return c;
  };
  SPR.dust = Array.from({ length: 4 }, cloud(false));
  SPR.powder = Array.from({ length: 4 }, cloud(true));
}
// Johnny's hands on the edges of the map, seen like on the set boxes: grips upright, sleeves coming at the viewer. SPR.hands = [left, right]
export const HAND = { size: 720, tilt: 0.62, yaw: 0.42, roll: 1.75, lean: 0.12, far: 5.2, span: 3.6 };
function bakeHands() {
  const H = HAND,
    eye = new THREE.PerspectiveCamera(2 * Math.atan(H.span / 2 / H.far) * 57.2958, 1, 0.1, 50);
  eye.position.z = H.far;
  const sky = scene.environmentIntensity;
  scene.environmentIntensity = 0.95;
  // stands in for the paper: hides the parts of the grip that are behind it
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }));
  paper.renderOrder = -1;
  SPR.hands = [-1, 1].map((s) => {
    const a = arm(s, 0xc9ae7c, 0xffc60a),
      Y = new THREE.Vector3(0, Math.cos(H.tilt), Math.sin(H.tilt)),
      Z = new THREE.Vector3(0, Math.sin(H.tilt), -Math.cos(H.tilt)),
      X = new THREE.Vector3().crossVectors(Y, Z);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s * H.yaw)).premultiply(
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), s * H.lean),
    );
    a.position.set(0, 0, 0);
    a.rotation.set(0, 0, 0);
    a.wrist.rotation.z = -s * H.roll;
    a.updateMatrixWorld(true);
    a.quaternion.copy(q.multiply(a.wrist.getWorldQuaternion(new THREE.Quaternion()).invert()));
    a.updateMatrixWorld(true);
    a.position.sub(a.grip.getWorldPosition(new THREE.Vector3()));
    paper.position.set(-s * 3, 0, 0);
    scene.add(a, paper);
    r.setSize(H.size, H.size, false);
    r.render(scene, eye);
    scene.remove(a, paper);
    a.traverse((m) => m.geometry?.dispose());
    const c = canvas(H.size),
      g = c.getContext('2d');
    g.shadowColor = 'rgba(30,12,2,.6)';
    g.shadowBlur = H.size * 0.035;
    g.shadowOffsetX = H.size * 0.015;
    g.shadowOffsetY = H.size * 0.03;
    g.drawImage(r.domElement, 0, 0);
    return c;
  });
  paper.geometry.dispose();
  scene.environmentIntensity = sky;
}
// where a point in the scene falls on the picture, 0 to 1; and the burst of light a flashbulb makes there
const onPic = (e) => {
  const p = e.getWorldPosition(new THREE.Vector3()).project(cam);
  return [(p.x + 1) / 2, (1 - p.y) / 2];
};
function bulb() {
  const c = canvas(160),
    g = c.getContext('2d'),
    G = g.createRadialGradient(80, 80, 0, 80, 80, 78);
  G.addColorStop(0, 'rgba(255,255,255,1)');
  G.addColorStop(0.3, 'rgba(255,252,220,.7)');
  G.addColorStop(1, 'rgba(255,240,170,0)');
  g.fillStyle = G;
  g.fillRect(0, 0, 160, 160);
  g.fillStyle = 'rgba(255,255,240,.95)';
  g.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * 6.2832,
      d = i % 2 ? 16 : i % 4 ? 50 : 76;
    g.lineTo(80 + d * Math.cos(a), 80 + d * Math.sin(a));
  }
  g.fill();
  return c;
}
async function bake(name, obj, o = {}) {
  const holder = new THREE.Group();
  holder.add(obj);
  scene.add(holder);
  if (o.tilt) {
    obj.rotation.x += o.tilt;
  }
  if (o.snug) {
    holder.rotation.y = o.yaw ?? -0.12;
    holder.updateMatrixWorld(true);
  }
  const box = new THREE.Box3().setFromObject(obj, !!o.snug),
    c = box.getCenter(new THREE.Vector3()),
    sz = box.getSize(new THREE.Vector3());
  let half = (Math.max(sz.x, sz.y) / 2) * (o.ice ? 1.16 : 1.1);
  if (o.snug) holder.worldToLocal(c);
  if (o.view) {
    half = o.view[2];
    c.set(0, o.view[1], o.view[0]);
  }
  if (o.crop) {
    c.y = o.crop[0];
    c.x = 0;
    half = o.crop[1];
  }
  obj.position.sub(c);
  cam.left = cam.bottom = -half;
  cam.right = cam.top = half;
  cam.updateProjectionMatrix();
  cam.position.set(0, half * 0.35, 30);
  cam.lookAt(0, 0, 0);
  const shot = (size, ry, tilt = 0) => {
    r.setSize(size, size, false);
    holder.rotation.set(tilt, ry, 0);
    r.render(scene, cam);
    const q = canvas(size),
      g = q.getContext('2d');
    let P;
    if (o.card) P = paintCard(g, size, o.card);
    else {
      g.shadowColor = 'rgba(0,0,0,.65)';
      g.shadowBlur = size * 0.03;
      g.shadowOffsetY = size * 0.015;
    }
    g.drawImage(r.domElement, 0, 0);
    if (P) endCard(g, size, P, o.ice);
    if (o.ice) frost(q, !!o.card);
    if (o.halo) {
      g.save();
      g.shadowColor = 'transparent';
      g.globalCompositeOperation = 'destination-over';
      const G = g.createRadialGradient(size / 2, size * 0.5, size * 0.1, size / 2, size * 0.5, size * 0.5),
        cold = o.halo === 'cold';
      G.addColorStop(0, cold ? 'rgba(226,243,255,.9)' : 'rgba(255,206,90,.85)');
      G.addColorStop(0.55, cold ? 'rgba(140,198,255,.4)' : 'rgba(255,160,40,.32)');
      G.addColorStop(1, cold ? 'rgba(110,175,255,0)' : 'rgba(255,140,20,0)');
      g.fillStyle = G;
      g.fillRect(0, 0, size, size);
      g.restore();
    }
    return q;
  };
  const y0 = o.yaw ?? -0.12,
    s = { still: shot(o.stud ? 128 : o.loot ? 384 : 640, y0, o.stud ? -0.3 : 0) };
  if (o.loot) s.anim = Array.from({ length: FRAMES }, (_, i) => shot(224, y0 + 0.75 * Math.sin((i / FRAMES) * Math.PI * 2)));
  else if (o.stud) s.anim = Array.from({ length: 24 }, (_, i) => shot(112, (i / 24) * Math.PI * 2, -0.3));
  else {
    await new Promise((d) => setTimeout(d));
    if (o.act) {
      // a gesture of his own, twelve pictures a second
      const n = 24;
      s.anim = [];
      s.act = true;
      s.flash = o.act.snap.map((t) => Math.round(t * n));
      s.lens = [];
      for (let i = 0; i < n; i++) {
        o.act(i / n);
        s.anim.push(shot(360, y0));
        if (o.lens) {
          holder.updateMatrixWorld(true);
          s.lens.push(onPic(o.lens));
        }
        if (i % 6 === 5) {
          holder.visible = false;
          await new Promise((d) => setTimeout(d));
          holder.visible = true;
        }
      }
      o.act(0);
    } else s.anim = Array.from({ length: FRAMES }, (_, i) => shot(256, y0 + 0.5 * Math.sin((i / FRAMES) * Math.PI * 2)));
    s.small = canvas(320);
    s.small.getContext('2d').drawImage(s.still, 0, 0, 320, 320);
    s.blur = canvas(160);
    const g = s.blur.getContext('2d');
    g.globalAlpha = 0.16;
    for (let i = -5; i <= 5; i++) g.drawImage(s.small, 0, i * 7, 160, 160);
  }
  if (o.dim) s.dim = flat(s.small, o.dim);
  if (o.shiny) s.glint = glint(s.still, o.shiny);
  scene.remove(holder);
  holder.traverse((m) => {
    if (m.userData.keep) return;
    m.geometry?.dispose();
    if (m.material?.map && !o.keepMaps) m.material.map.dispose();
  });
  SPR[name] = s;
  await new Promise((d) => setTimeout(d));
}

// The LEGO flame piece turned about its length, for fire that moves like stop motion.
function bakeFlames() {
  const f = brickFlame(0),
    h = new THREE.Group();
  f.rotation.set(0, 0, 0);
  f.position.y = -1.45;
  h.add(f);
  f.scale.setScalar(0.05);
  scene.add(h);
  cam.left = cam.bottom = -1.85;
  cam.right = cam.top = 1.85;
  cam.updateProjectionMatrix();
  cam.position.set(0, 0.6, 30);
  cam.lookAt(0, 0, 0);
  r.setSize(150, 150, false);
  SPR.flame = Array.from({ length: 8 }, (_, i) => {
    f.rotation.y = (i / 8) * Math.PI * 2 + 0.2;
    r.render(scene, cam);
    const c = canvas(150);
    c.getContext('2d').drawImage(r.domElement, 0, 0);
    return c;
  });
  scene.remove(h);
}
// A monster's arms on their own, for when he holds on to the reels: [picture, shoulder x, y, grip x, y] for his right and left.
// The same picture in one colour, for symbols that are not part of a win.
function flat(src, css) {
  const n = 200,
    c = canvas(n),
    g = c.getContext('2d', { willReadFrequently: true }),
    t = new THREE.Color(css).getRGB({}, THREE.SRGBColorSpace);
  g.drawImage(src, 0, 0, n, n);
  const im = g.getImageData(0, 0, n, n),
    d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const l = (d[i] * 0.3 + d[i + 1] * 0.55 + d[i + 2] * 0.15) / 255,
      k = 0.16 + 0.84 * l;
    d[i] = 255 * t.r * k;
    d[i + 1] = 255 * t.g * k;
    d[i + 2] = 255 * t.b * k;
  }
  g.putImageData(im, 0, 0);
  return c;
}

export async function initSprites() {
  r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 0.95;
  r.setPixelRatio(1);
  scene = new THREE.Scene();
  scene.environment = makeEnvironment(r);
  key = new THREE.DirectionalLight(0xfff0d8, 2.6);
  rim = new THREE.DirectionalLight(0xffa050, 1.6);
  key.position.set(-6, 7, 5);
  rim.position.set(5, 1, -4);
  scene.add(key, rim, new THREE.HemisphereLight(0xffffff, 0x553322, 0.35));
  cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  // studs under plain white light, so silver looks like silver
  rim.color.set(0xffffff);
  key.color.set(0xffffff);
  scene.environmentIntensity = 0.8;
  key.position.set(-3, 6, 9);
  for (const s of STUDS) await bake('stud' + s.v, buildStud(s.col), { stud: true, yaw: 0.35 });
  SPR.stud = SPR.stud10;
  rim.color.set(0xffa050);
  key.color.set(0xfff0d8);
  scene.environmentIntensity = 1;
  key.position.set(-6, 7, 5);
  for (const [i, R] of REGIONS.entries()) {
    // loot, plus a flat brown stamp for pieces not found yet
    await bake('loot' + i, buildLoot(R.loot), { loot: true, shiny: R.loot.gem ? 'gem' : 'gold' });
    const c = (SPR['loot' + i].ghost = canvas(192)),
      g = c.getContext('2d');
    g.drawImage(SPR['loot' + i].still, 0, 0, 192, 192);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#5a2c0c';
    g.fillRect(0, 0, 192, 192);
  }
  SPR.bulb = bulb();
  bakeFlames();
  SPR.factor = [0, 1, 2].map((i) => factorIcon(i));
  bakeRocks();
  bakeHands();
  // small copies of the six cards, for the trail
  const small = (src) => {
    const c = canvas(195, 300),
      g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, 195, 300);
    return c;
  };
  SPR.cards = [];
  SPR.heroes = [];
  for (const [i, R] of REGIONS.entries()) {
    SPR.cards[i] = small(cardFront(R, figure(R.skins.emperor)));
    if (R.hero) SPR.heroes[i] = small(cardFront(R, figure(R.skins.explorer), R.hero));
    await new Promise((d) => setTimeout(d));
  }
  await bakeWheel();
  SPR.site = {};
  SPR.shadow = dragonShape();
  for (const R of REGIONS) {
    SPR.site[R.id] = siteSketch(R.id);
    await new Promise((d) => setTimeout(d));
  }
  const glow = (stops) => {
    const c = canvas(64),
      g = c.getContext('2d'),
      G = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    stops.forEach(([o, k]) => G.addColorStop(o, k));
    g.fillStyle = G;
    g.fillRect(0, 0, 64, 64);
    return c;
  };
  SPR.spark = glow([
    [0, 'rgba(255,255,230,1)'],
    [0.25, 'rgba(255,210,90,.8)'],
    [1, 'rgba(255,120,0,0)'],
  ]);
  SPR.fire = glow([
    [0, 'rgba(255,240,170,.9)'],
    [0.3, 'rgba(255,140,20,.65)'],
    [0.7, 'rgba(220,30,0,.25)'],
    [1, 'rgba(120,0,0,0)'],
  ]);
  SPR.ice = glow([
    [0, 'rgba(240,255,255,1)'],
    [0.3, 'rgba(90,230,220,.7)'],
    [1, 'rgba(0,90,160,0)'],
  ]);
}
// The figure on a region's card, posed like the original photo and with empty hands.
const POSE = {
  tygurah: [-1.9, -2.3, 0.7],
  yeti: [-0.5, -2.2, 0.55],
  junchi: [-2.2, -0.35, 0.5],
  sinister: [-0.2, -2.3, 0.12],
  nganpa: [-0.2, -2.3, 0.12],
  emperor: [-0.35, -0.35, 0.1],
  kilroy: [-0.45, -2.45, 0.12],
  pippinWinter: [-0.4, -0.4, 0.16],
  johnny: [-0.15, -0.6, 0.14],
};
function figure(id) {
  const q = CAST[id](),
    h = new THREE.Group(),
    [r1, l1, out] = POSE[id];
  h.add(q.root);
  scene.add(h);
  q.armR.rotation.set(r1, 0, -out);
  q.armL.rotation.set(l1, 0, out);
  if (q.armR.held) q.armR.held.visible = false;
  h.rotation.y = id === 'emperor' ? 0 : 0.28;
  h.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(h),
    c = b.getCenter(new THREE.Vector3()),
    half = (Math.max(b.max.y - b.min.y, (b.max.x - b.min.x) * 0.98) / 2) * 1.02;
  if ((b.max.y - b.min.y) / 2 < half) c.y = b.min.y + half * 0.985;
  cam.left = cam.bottom = -half;
  cam.right = cam.top = half;
  cam.updateProjectionMatrix();
  cam.position.set(0, c.y, 30);
  cam.lookAt(0, c.y, 0);
  r.setSize(1000, 1000, false);
  r.render(scene, cam);
  const o = canvas(1000);
  o.getContext('2d').drawImage(r.domElement, 0, 0);
  scene.remove(h);
  h.traverse((m) => {
    if (m.userData.keep) return;
    m.geometry?.dispose();
    m.material?.map?.dispose();
  });
  return o;
}
// The Aero Nomad's balloon, large: it comes up over the whole screen when Dr. Kilroy arrives (liftoff.js)
function bakeBalloon() {
  if (SPR.balloon) return;
  const N = 2048,
    b = aeroBalloon(),
    half = 5.75;
  b.rotation.set(0.5, 0.3, 0);
  scene.add(b);
  cam.left = cam.bottom = -half;
  cam.right = cam.top = half;
  cam.updateProjectionMatrix();
  cam.position.set(0, 0, 30);
  cam.lookAt(0, 0, 0);
  r.setSize(N, N, false);
  r.render(scene, cam);
  const o = (SPR.balloon = canvas(N));
  o.getContext('2d').drawImage(r.domElement, 0, 0);
  scene.remove(b);
  b.traverse((m) => m.geometry?.dispose());
  b.skin.material.dispose();
}
// Everything on the reels for one region, under the server's symbol names.
export async function bakeRegion(i, progress) {
  const R = REGIONS[i] || i,
    ice = R.ice;
  let n = 0;
  const step = async (name, obj, o) => {
    await bake(name, obj, { ice, dim: R.dim, ...o });
    progress?.(++n / 12);
  };
  const pic = (id) => {
    if (id === 'passage') {
      const k = new Kit();
      LANDMARK.junchi(k);
      return [k.build(), {}];
    }
    if (!CAST[id]) return [GEAR[id](), { shiny: SHINY[id], snug: id === 'biplane' }]; // snug: measured point by point, for a thing that lies askew
    const q = CAST[id]();
    if (q.lens) q.armR.rotation.x = -0.9; // the camera held low, clear of her face
    return [q.root, { crop: CROP[id], card: R.tile, lens: q.lens, act: gesture(R.flight ? 'kilroyGlad' : id, q) }];
  };
  for (const slot of R.flight ? ['emperor'] : ['emperor', 'explorer', 'sword', 'shield', 'helmet']) {
    const [obj, o] = pic(R.skins[slot]);
    await step(slot, obj, { ...o, halo: HALO.includes(R.skins[slot]) && (ice ? 'cold' : true) });
  }
  if (R.id === 'everest' && !R.flight) bakeBalloon();
  if (R.flight) return; // only the pilot takes the villain's place on the reels
  for (const [j, ch] of ['A', 'K', 'J', 'Q'].entries()) await step(ch, buildLetter(ch, R.letters[j], ice), { yaw: -0.22 });
  await step('orb', buildChest(), { yaw: -0.2, tilt: 0.42, halo: true });
  await step('gate', buildGem(R.gem), { yaw: -0.2, halo: true, shiny: 'gem' });
  if (!R.party) {
    SPR.card = cardFront(R, figure(R.skins.emperor));
    await new Promise((d) => setTimeout(d));
    SPR.heroCard = R.hero && cardFront(R, figure(R.skins.explorer), R.hero);
    await new Promise((d) => setTimeout(d));
    await bakeRunner(R);
    await new Promise((d) => setTimeout(d));
  }
  const d = new Dragon();
  d.pose({ t: 1, jaw: 0.75, flap: 0.85, tuck: 0, wave: 0 });
  d.arms[1].rotation.x = 0.3;
  d.glow(0.5);
  await step('dragon', d.group, { view: [1.25, 0.42, 1.3], yaw: -1.05, keepMaps: true, card: ['#9a1a1c', '#1a0207'] });
}

// "Luck has arrived": the tables are turned. The villain runs off with this place's treasure, looking back in fright; one full stride.
// SPR.hero is the explorer chasing him, at the same scale. SPR.boulder is the dark grey DUPLO ball of set 7418, rolling.
async function bakeRunner(R) {
  const b3 = (o) => new THREE.Box3().setFromObject(o),
    size = 420;
  let half = 0;
  for (const [name, id] of [
    ['runner', R.id === 'fortress' ? 'strawGuard' : R.skins.emperor],
    ['hero', R.skins.explorer],
  ]) {
    const chased = name === 'runner',
      q = runner(id),
      h = new THREE.Group(),
      loot = new THREE.Group(),
      out = [];
    h.add(q.root);
    h.rotation.y = 1.0;
    q.armR.rotation.set(-2.75, 0, 0.12);
    q.armL.rotation.set(-2.75, 0, -0.12);
    if (chased) {
      // the treasure rides on his head
      const piece = buildLoot(R.loot),
        b = b3(piece),
        sz = b.getSize(new THREE.Vector3()),
        c = b.getCenter(new THREE.Vector3()),
        k = 2.5 / Math.max(sz.x, sz.y),
        top = b3(q.root).max.y;
      piece.position.sub(c);
      loot.add(piece);
      loot.scale.setScalar(k);
      loot.position.set(0, top + sz.y * k * 0.4, 0);
      loot.rotation.y = -0.75;
      q.root.add(loot);
      half = Math.max((top + sz.y * k) / 2, 2.7) * 1.06;
    }
    scene.add(h);
    for (let i = 0; i < FRAMES; i++) {
      const a = (i / FRAMES) * Math.PI * 2,
        s = stride(q, a, chased),
        cy = half * 0.94;
      q.root.rotation.set(chased ? 0.16 : 0.1, 0.1 * s, (q.beast ? 0.1 : 0.03) * s);
      if (chased) {
        q.head.rotation.y = q.beast ? -0.5 : -0.9;
        q.armR.rotation.set(-2.75 + 0.14 * s, 0, -0.42);
        q.armL.rotation.set(-2.75 - 0.14 * s, 0, 0.42);
        loot.rotation.z = -0.1 * s;
      } else {
        q.armR.rotation.x = -1.1 + 0.2 * s;
        q.armL.rotation.x = -1.1 - 0.2 * s;
      }
      cam.left = cam.bottom = -half;
      cam.right = cam.top = half;
      cam.updateProjectionMatrix();
      cam.position.set(0, cy + half * 0.2, 30);
      cam.lookAt(0, cy, 0);
      r.setSize(size, size, false);
      r.render(scene, cam);
      const o = canvas(size),
        g = o.getContext('2d');
      g.shadowColor = 'rgba(0,0,0,.6)';
      g.shadowBlur = size * 0.02;
      g.drawImage(r.domElement, 0, 0);
      if (q.lens) {
        h.updateMatrixWorld(true);
        o.lens = onPic(q.lens);
      }
      out.push(o);
      if (i % 3 === 2) {
        h.visible = false;
        await new Promise((d) => setTimeout(d));
        h.visible = true;
      }
    }
    SPR[name] = out;
    scene.remove(h);
    h.traverse((m) => {
      if (m.userData.keep) return;
      m.geometry?.dispose();
      m.material?.map?.dispose();
    });
  }
  SPR.boulder = null;
  if (!R.boulder) return;
  const g = new THREE.Group(),
    b = new THREE.Mesh(
      new THREE.SphereGeometry(1, 48, 32),
      new THREE.MeshStandardMaterial({ color: 0x4f565c, roughness: 0.32, envMapIntensity: 0.8 }),
    ),
    dark = new THREE.MeshStandardMaterial({ color: 0x23282c, roughness: 0.6 }),
    seam = new THREE.Mesh(new THREE.TorusGeometry(1, 0.016, 8, 64), dark),
    dot = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 24), dark);
  dot.position.y = 0.995;
  seam.rotation.y = 0.5;
  g.add(b, seam, dot);
  g.rotation.order = 'YXZ';
  scene.add(g);
  cam.left = cam.bottom = -1.03;
  cam.right = cam.top = 1.03;
  cam.updateProjectionMatrix();
  cam.position.set(0, 3, 30);
  cam.lookAt(0, 0, 0);
  r.setSize(320, 320, false);
  SPR.boulder = Array.from({ length: 16 }, (_, i) => {
    g.rotation.z = (-i / 16) * Math.PI * 2;
    r.render(scene, cam);
    const o = canvas(320);
    o.getContext('2d').drawImage(r.domElement, 0, 0);
    return o;
  });
  scene.remove(g);
  for (const m of g.children) {
    m.geometry.dispose();
    m.material.dispose();
  }
}

// ---------- pencil sketches for the maps ----------
// The gate around the treasure wheel, and the explorers who wait beside it, each with his own gesture: SPR.gate = { img, w, up, down } in studs, SPR.host.
async function bakeWheel() {
  const o = wheelGate(),
    px = 42,
    w = 13.8,
    up = 16.2,
    down = 20;
  scene.add(o);
  cam.left = -w;
  cam.right = w;
  cam.bottom = -down;
  cam.top = up;
  cam.updateProjectionMatrix();
  cam.position.set(0, 1.2, 40);
  cam.lookAt(0, 0, 0);
  r.setSize(w * 2 * px, (up + down) * px, false);
  r.render(scene, cam);
  const c = canvas(w * 2 * px, (up + down) * px);
  c.getContext('2d').drawImage(r.domElement, 0, 0);
  SPR.gateway = { img: c, w, up, down };
  scene.remove(o);
  o.traverse((m) => m.geometry?.dispose());
  await new Promise((d) => setTimeout(d));
  SPR.host = {};
  const n = 320;
  r.setSize(n, n, false);
  for (const [id, ry] of [
    ['kilroy', 0.35],
    ['johnny', 0.2],
    ['pippin', -0.35],
  ]) {
    const q = CAST[id](),
      h = new THREE.Group(),
      out = [];
    if (q.lens) q.armR.rotation.x = -0.9;
    const act = gesture(id, q);
    h.add(q.root);
    h.rotation.y = ry;
    scene.add(h);
    cam.left = cam.bottom = -3.1;
    cam.right = cam.top = 3.1;
    cam.updateProjectionMatrix();
    cam.position.set(0, 4.2, 30);
    cam.lookAt(0, 2.9, 0);
    for (let i = 0; i < 24; i++) {
      act(i / 24);
      r.setSize(n, n, false);
      r.render(scene, cam);
      const p = canvas(n),
        g = p.getContext('2d');
      g.shadowColor = 'rgba(0,0,0,.7)';
      g.shadowBlur = 8;
      g.drawImage(r.domElement, 0, 0);
      if (q.lens) {
        h.updateMatrixWorld(true);
        p.lens = onPic(q.lens);
      }
      out.push(p);
      if (i % 6 === 5) {
        h.visible = false;
        await new Promise((d) => setTimeout(d));
        h.visible = true;
      }
    }
    out.flash = act.snap.map((t) => Math.round(t * 24));
    SPR.host[id] = out;
    scene.remove(h);
    h.traverse((m) => {
      if (m.userData.keep) return;
      m.geometry?.dispose();
      m.material?.map?.dispose();
    });
  }
}
// The LEGO set itself with whoever guards it, in dark ink over a thin wash of its own colours.
// box: the part of the picture that is drawn on: [left, top, width, height], 0 to 1.
const SCENERY = {
  jungle: (h) => guard(h, 'tygurah', 7.6, 3, -0.35),
  palace: (h) => {
    const e = elephant();
    e.position.set(11.5, 0, 6);
    e.rotation.y = -0.5;
    e.scale.setScalar(0.62);
    h.add(e);
    guard(h, 'sinister', -9.6, 6.5, 0.3);
  },
  yeti: (h) => {
    guard(h, 'yeti', 0.4, 3.4, 0.1);
    const b = balloonKit(new Kit()).build();
    b.position.set(-7.6, 11, -1);
    b.scale.setScalar(0.85);
    h.add(b);
  },
  everest: (h) => {
    guard(h, 'nganpa', 6.9, 3.4, -0.3);
    const p = planeKit(propKit(new Kit(), NOSE)).build();
    p.position.set(-7.6, 10.8, 1);
    p.rotation.set(0.1, 0.9, -0.16);
    p.scale.setScalar(0.24);
    h.add(p);
  },
  junchi: (h) => guard(h, 'junchi', 0, 3.2, 0.2),
  fortress: (h) => guard(h, 'emperor', 0, 5.4, 0.25),
};
function guard(h, id, x, z, ry) {
  const q = CAST[id]();
  q.root.position.set(x, 0, z);
  q.root.rotation.y = ry;
  q.armR.rotation.x = -0.4;
  q.armL.rotation.x = -0.4;
  h.add(q.root);
}
function siteSketch(id) {
  const k = new Kit(),
    h = new THREE.Group(),
    n = 820;
  LANDMARK[id](k);
  h.add(k.build());
  SCENERY[id]?.(h);
  h.rotation.y = -0.3;
  h.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(h),
    c = b.getCenter(new THREE.Vector3()),
    z = b.getSize(new THREE.Vector3());
  const line = ink(h, n, c.x, c.y, (Math.max(z.x, z.y * 1.06) / 2) * 1.08, true);
  h.traverse((m) => {
    if (!m.userData.keep) m.geometry?.dispose();
  });
  // pencil on paper, as on the boxes: a pale brown wash, then the lines twice, a little apart
  const tint = (c, col) => {
      const q = canvas(n),
        k = q.getContext('2d');
      k.drawImage(c, 0, 0);
      k.globalCompositeOperation = 'source-in';
      k.fillStyle = col;
      k.fillRect(0, 0, n, n);
      return q;
    },
    lead = tint(line, '#4e3412');
  const wash = tint(line.face, '#6b4a1a'),
    wk = wash.getContext('2d');
  wk.globalCompositeOperation = 'luminosity';
  wk.drawImage(line.face, 0, 0);
  wk.globalCompositeOperation = 'destination-in';
  wk.drawImage(line.face, 0, 0);
  const o = canvas(n),
    g = o.getContext('2d', { willReadFrequently: true });
  g.globalAlpha = 0.11;
  g.drawImage(wash, 0, 0);
  g.globalAlpha = 0.4;
  g.drawImage(lead, 3, -2.5);
  g.globalAlpha = 0.88;
  g.drawImage(lead, 0, 0);
  g.globalAlpha = 1;
  const d = g.getImageData(0, 0, n, n).data;
  let x0 = n,
    x1 = 0,
    y0 = n,
    y1 = 0;
  for (let y = 0; y < n; y += 2)
    for (let x = 0; x < n; x += 2)
      if (d[(y * n + x) * 4 + 3] > 60) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  o.box = [x0 / n, y0 / n, (x1 - x0) / n, (y1 - y0) / n];
  return o;
}
function ink(h, n, cx, cy, half, dark) {
  scene.add(h);
  cam.left = cam.bottom = -half;
  cam.right = cam.top = half;
  cam.updateProjectionMatrix();
  cam.position.set(cx, cy + (dark ? 5 : 1), 30);
  cam.lookAt(cx, cy, 0);
  r.setSize(n, n, false);
  const read = () => {
      r.render(scene, cam);
      const c = canvas(n),
        g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(r.domElement, 0, 0);
      return g.getImageData(0, 0, n, n).data;
    },
    A = read(),
    flat = new THREE.MeshNormalMaterial();
  scene.overrideMaterial = flat;
  const N = read();
  scene.overrideMaterial = null;
  flat.dispose();
  scene.remove(h);
  const c = canvas(n),
    g = c.getContext('2d');
  c.face = canvas(n);
  c.face.getContext('2d').putImageData(new ImageData(A, n, n), 0, 0);
  const out = g.createImageData(n, n),
    O = out.data,
    L = new Float32Array(n * n),
    at = (x, y) => Math.max(0, Math.min(n - 1, y | 0)) * n + Math.max(0, Math.min(n - 1, x | 0));
  for (let i = 0; i < n * n; i++) L[i] = (A[i * 4] * 0.35 + A[i * 4 + 1] * 0.5 + A[i * 4 + 2] * 0.15) / 255;
  const F = dark ? n / 560 : 1,
    S = (a, b, v) => {
      v = Math.max(0, Math.min(1, (v - a) / (b - a)));
      return v * v * (3 - 2 * v);
    };
  for (let y = 1; y < n - 1; y++)
    for (let x = 1; x < n - 1; x++) {
      const X = x / F,
        Y = y / F,
        e1 = 1.5 * F,
        u = x + F * (1.6 * Math.sin(Y * 0.05 + X * 0.021) + 0.6 * Math.sin(Y * 0.19)),
        v = y + F * (1.6 * Math.sin(X * 0.043 + 1) + 0.6 * Math.sin(X * 0.17)),
        p = at(u, v),
        a = at(u + e1, v),
        b = at(u - e1, v),
        d = at(u, v + e1),
        e = at(u, v - e1);
      let k = Math.hypot(N[a * 4 + 3] - N[b * 4 + 3], N[d * 4 + 3] - N[e * 4 + 3]) / 200;
      if (N[p * 4 + 3] > 200) {
        let m = 0;
        for (let j = 0; j < 3; j++) m += Math.hypot(N[a * 4 + j] - N[b * 4 + j], N[d * 4 + j] - N[e * 4 + j]);
        k = Math.max(k, S(70, 230, m) * 0.95, S(0.14, 0.42, Math.hypot(L[a] - L[b], L[d] - L[e])));
        const w = 1 - L[p],
          t = Math.sin((X + Y * 0.8 + 3 * Math.sin(Y * 0.06)) * 1.05),
          t2 = Math.sin((X * 0.7 - Y) * 1.1);
        k = Math.max(k, S(0.45, 0.95, w) * S(-0.1, 0.8, t) * 0.75, S(0.72, 1, w) * S(0, 0.8, t2) * 0.7);
      }
      const fade = dark ? 1 : S(n * 0.985, n * 0.76, y + 10 * Math.sin(x * 0.07)),
        i = (y * n + x) * 4;
      O[i] = dark ? 44 : 70;
      O[i + 1] = dark ? 18 : 34;
      O[i + 2] = dark ? 6 : 10;
      O[i + 3] = 255 * Math.min(1, dark ? k * 1.25 : k) * fade * (0.86 + 0.14 * Math.sin(x * 0.31 + y * 0.23));
    }
  g.putImageData(out, 0, 0);
  return c;
}
