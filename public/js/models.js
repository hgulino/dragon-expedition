// Everything 3D is built from code, brick by brick. Units: 1 = one stud (8 mm).
import * as THREE from '../vendor/three.module.js';
import { changWuFace, changWuBack, changWuTorso } from './prints.js';
import { part, place } from './ldraw.js';
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';
import { canvas } from './util.js';

export const C = {
  red: 0xc4161c,
  darkred: 0x74121a,
  black: 0x17181c,
  yellow: 0xf7c81e,
  gold: 0xf2b32c,
  white: 0xf3f3ee,
  tan: 0xd9bd84,
  brown: 0x5f3420,
  green: 0x1c7a3f,
  blue: 0x1261b5,
  grey: 0x8d9296,
  orange: 0xf07a13,
  purple: 0x6a2c91,
};
export const plastic = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0, envMapIntensity: 0.75 });
export const golden = new THREE.MeshStandardMaterial({
  emissive: 0x3a2200,
  vertexColors: true,
  roughness: 0.24,
  metalness: 0.92,
  envMapIntensity: 1.5,
});

const PLATE = 0.4,
  BRICK = 1.2;
const tmpC = new THREE.Color();

// Collects shapes, then merges them into at most two meshes (plastic + gold) for speed.
export class Kit {
  constructor() {
    this.p = [];
    this.g = [];
  }
  add(geo, color, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(o.x || 0, o.y || 0, o.z || 0),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)),
      new THREE.Vector3(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1),
    );
    g.applyMatrix4(m);
    tmpC.set(color);
    const n = g.attributes.position.count,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      a[i * 3] = tmpC.r;
      a[i * 3 + 1] = tmpC.g;
      a[i * 3 + 2] = tmpC.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    (o.gold ? this.g : this.p).push(g);
    return this;
  }
  box(w, h, d, color, o = {}) {
    return this.add(new RoundedBoxGeometry(w, h, d, 1, Math.min(0.06, w / 4, h / 4, d / 4)), color, o);
  }
  cyl(r1, r2, h, color, o = {}) {
    return this.add(new THREE.CylinderGeometry(r1, r2, h, o.seg || 20), color, o);
  }
  ball(r, color, o = {}) {
    return this.add(new THREE.SphereGeometry(r, 20, 14), color, o);
  }
  cone(r, h, color, o = {}) {
    let g = new THREE.ConeGeometry(r, h, o.seg || 14);
    if (o.seg <= 6) {
      g = g.toNonIndexed();
      g.computeVertexNormals();
    }
    return this.add(g, color, o);
  }
  stud(x, y, z, color, o = {}) {
    return this.cyl(0.3, 0.3, 0.2, color, { x, y: y + 0.1, z, seg: 12, ...o });
  }
  // w, d in studs; base sits at y
  brick(w, d, color, { x = 0, y = 0, z = 0, h = BRICK, studs = true, gold = false } = {}) {
    this.box(w - 0.02, h - 0.015, d - 0.02, color, { x, y: y + h / 2, z, gold });
    if (studs)
      for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) this.stud(x - w / 2 + 0.5 + i, y + h, z - d / 2 + 0.5 + j, color, { gold });
    return this;
  }
  // extruded outline: pts [[x,y],...]
  slab(pts, depth, color, o = {}) {
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 });
    g.translate(0, 0, -depth / 2);
    return this.add(g, color, o);
  }
  // a real part from the LDraw library: printed areas keep their own colours, m is an LDraw placement
  ld(name, color, m, o = {}) {
    for (const e of part(name)) {
      const g = e.g.clone();
      if (m) g.applyMatrix4(m);
      this.add(g, e.c ?? color, { ...o, gold: o.gold || (e.c !== null && e.gold) });
      g.dispose();
    }
    return this;
  }
  geometries() {
    return [this.p.length ? mergeGeometries(this.p) : null, this.g.length ? mergeGeometries(this.g) : null];
  }
  build() {
    const grp = new THREE.Group(),
      [p, g] = this.geometries();
    if (p) grp.add(new THREE.Mesh(p, plastic));
    if (g) grp.add(new THREE.Mesh(g, golden));
    grp.children.forEach((m) => {
      m.castShadow = m.receiveShadow = true;
    });
    return grp;
  }
}

function canvasTexture(w, h, draw) {
  const c = canvas(w, h);
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const print = (tex) =>
  new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    roughness: 0.35,
    envMapIntensity: 0.6,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

// ---------- minifigures ----------
// Figures use the real minifigure parts at 20 units to the stud. Hips turn at y = 0 of the body, shoulders sit at SHOULDER.
const HEAD_R = 0.655,
  LD = 0.05,
  SHOULDER = [0.7776, 1.15];
const scaled = (m, y) =>
  new THREE.Matrix4()
    .makeTranslation(0, y, 0)
    .multiply(new THREE.Matrix4().makeScale(LD, LD, LD))
    .multiply(m);
const inBody = (...a) => scaled(place(...a), 1.6),
  inHead = (...a) => scaled(place(...a), 0.56),
  inArm = (side, ...a) => new THREE.Matrix4().makeTranslation(-side * SHOULDER[0], -SHOULDER[1], 0).multiply(inBody(...a));
function face(draw) {
  // A thin curved decal wrapped around the front half of the head. It follows the rounded edges at the top and the chin, like a real print.
  const g = new THREE.CylinderGeometry(HEAD_R + 0.008, HEAD_R + 0.008, 0.92, 32, 36, true, -Math.PI / 2, Math.PI),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      over = Math.min(0.199, Math.max(0, y - 0.356, -0.29 - y)),
      k = (HEAD_R + 0.008 - 0.2 + Math.sqrt(0.04 - over * over)) / (HEAD_R + 0.008);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return new THREE.Mesh(
    g,
    print(
      canvasTexture(1024, 512, (g) => {
        g.scale(2, 2);
        draw(g, 512, 256);
      }),
    ),
  );
}
const torso = (color, name = '973') => new Kit().ld(name, color, inBody(0, 0, 0));
const head = (color, name = '3626b') => new Kit().ld(name, color, inHead(0, 0, 0));
const hat = (k, name, color, o) => k.ld(name, color, inHead(0, 0, 0), o);
function arm(side, sleeve, hand, extra, handPart = '3820') {
  const k = new Kit(),
    s = side,
    g = new THREE.Group();
  g.add(k.ld(s < 0 ? '3818' : '3819', sleeve, inArm(s, s * 15.552, 9, 0, 0.985, s * 0.17, 0, -s * 0.17, 0.985, 0)).build());
  // The hand turns on its post (wrist.rotation.z). grip sits in the middle of the C-shaped hole with +y along the hole,
  // so anything with a bar goes there, bar on the y axis. Numbers are from the notes in part 3820.
  const set = new THREE.Group(),
    wrist = (g.wrist = new THREE.Group()),
    grip = (g.grip = new THREE.Group());
  inArm(s, s * 23.69, 26.774, -9.898, 0.985, s * 0.12, -s * 0.12, -s * 0.17, 0.696, -0.696, 0, 0.707, 0.707).decompose(
    set.position,
    set.quaternion,
    new THREE.Vector3(),
  );
  g.add(set);
  set.add(wrist);
  wrist.add(new Kit().ld(handPart, hand, new THREE.Matrix4().makeScale(LD, LD, LD)).build(), grip);
  grip.position.set(0, 0.8229 * LD, 9.8948 * LD);
  grip.rotation.x = 0.2531;
  if (extra) {
    const e = new Kit();
    extra(e, s);
    grip.add((g.held = e.build()));
    g.rotation.x = UPRIGHT;
    wrist.rotation.z = -s * 0.38;
  } // wrist rolled out, so a blade clears the face
  g.position.set(s * SHOULDER[0], SHOULDER[1], 0);
  return g;
}
const BAR = 4 * LD,
  UPRIGHT = -0.8; // radius of a LEGO bar, which fills a hand; the arm swing that holds a bar nearly upright
// A shield's bar runs sideways, so the wrist turns a quarter and the shield hangs level from the bar for the arm's present swing.
// Returns a mount whose x axis is the bar.
function holdAcross(a, side) {
  a.wrist.rotation.z = (side * Math.PI) / 2;
  const spin = new THREE.Object3D(),
    flat = new THREE.Object3D();
  a.grip.add(spin);
  spin.add(flat);
  const q = new THREE.Quaternion();
  for (let o = a.grip; o !== a.parent; o = o.parent) q.premultiply(o.quaternion);
  q.invert();
  const U = new THREE.Vector3(0, 1, 0).applyQuaternion(q),
    F = new THREE.Vector3(0, 0, 1).applyQuaternion(q),
    [e, t] = [1, -1]
      .map((e) => [e, Math.atan2(e * U.z, -e * U.x)])
      .sort((m, n) => Math.sin(n[1]) * F.x + Math.cos(n[1]) * F.z - (Math.sin(m[1]) * F.x + Math.cos(m[1]) * F.z))[0];
  spin.rotation.y = t;
  flat.rotation.z = (e * Math.PI) / 2;
  return flat;
}
const legs = (color, hip = color) =>
  new Kit()
    .ld('3815b', hip, scaled(place(0, 32, 0), 3.3 + 0.3))
    .ld('3816b', color, scaled(place(0, 44, 0), 3.6))
    .ld('3817b', color, scaled(place(0, 44, 0), 3.6));
// The same legs, each on its own hinge so the figure can run: { root, L, R }
function runLegs(color, hip = color) {
  const root = new Kit().ld('3815b', hip, scaled(place(0, 32, 0), 3.6)).build(),
    leg = (n) => {
      const g = new THREE.Group();
      g.position.y = 1.4;
      g.add(new Kit().ld(n, color, scaled(place(0, 0, 0), 0)).build());
      root.add(g);
      return g;
    };
  return { root, R: leg('3816b'), L: leg('3817b') };
}
const HIP = 2.0; // height of the body above the feet
// Returns a rig: { root, body, head, armL, armR, cape }
export function buildChangWu() {
  const root = new THREE.Group(),
    body = new THREE.Group();
  root.add(legs(C.red).build(), body);
  body.position.y = HIP;
  body.add(torso(C.red).build());
  const front = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    print(
      canvasTexture(512, 512, (g) => {
        g.scale(2, 2);
        changWuTorso(g);
      }),
    ),
  );
  front.position.set(0, 0.8, 0.508);
  body.add(front);
  const headG = new THREE.Group();
  headG.position.y = 2.24;
  const braid = face(changWuBack);
  braid.rotation.y = Math.PI;
  headG.add(head(C.yellow).build(), face(changWuFace), braid);
  body.add(headG);
  const armR = arm(-1, C.red, C.yellow); // empty hands: the Emperor carries no sword
  const armL = arm(1, C.red, C.yellow);
  body.add(armL, armR);
  // Black cape: a flexible sheet with a jagged hem, plus the tall peaked collar.
  const capeMat = new THREE.MeshStandardMaterial({ color: 0x16151b, roughness: 0.85, side: THREE.DoubleSide, envMapIntensity: 0.5 });
  const cg = new THREE.PlaneGeometry(4.6, 3.2, 20, 10),
    p = cg.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / 2.3,
      v = (1.6 - p.getY(i)) / 3.2;
    const hem = 0.42 * Math.abs(((u * 2.5 + 100.5) % 1) - 0.5) * 2;
    p.setXYZ(i, u * (0.85 + 1.35 * v), 1.55 - v * (3.1 - hem), -0.55 - 0.55 * v + 0.75 * u * u * (0.35 + v * 0.8));
  }
  cg.computeVertexNormals();
  cg.userData.rest = p.array.slice();
  const cape = new THREE.Mesh(cg, capeMat);
  cape.castShadow = true;
  body.add(cape);
  const cs = new THREE.Shape();
  cs.moveTo(-0.72, 0);
  cs.quadraticCurveTo(-1.2, 0.22, -1.62, 0.62);
  cs.lineTo(-2.06, 1.72);
  cs.quadraticCurveTo(-1.5, 1.2, -0.85, 1.05);
  cs.lineTo(0.85, 1.05);
  cs.quadraticCurveTo(1.5, 1.2, 2.06, 1.72);
  cs.lineTo(1.62, 0.62);
  cs.quadraticCurveTo(1.2, 0.22, 0.72, 0);
  const collarG = new THREE.ShapeGeometry(cs, 14),
    q = collarG.attributes.position;
  for (let i = 0; i < q.count; i++) q.setZ(i, -0.72 + 0.34 * q.getX(i) ** 2);
  collarG.computeVertexNormals();
  const collar = new THREE.Mesh(collarG, capeMat);
  collar.position.y = 1.5;
  body.add(collar);
  return { root, body, head: headG, armL, armR, cape, hip: HIP, legs: [C.red] };
}

// ---------- treasures ----------
function swordParts(k, o = {}) {
  // Built on its own along +y, then placed as a unit.
  const t = new Kit(),
    r = o.s ? BAR / o.s : 0.13;
  t.cyl(r, r, 0.9, C.darkred, { y: 0 }).ball(r + 0.07, C.gold, { y: -0.55, gold: true });
  t.box(1.2, 0.2, 0.32, C.gold, { y: 0.5, gold: true }).ball(0.16, C.red, { y: 0.5, z: 0.18 });
  t.slab(
    [
      [-0.2, 0.6],
      [0.2, 0.6],
      [0.3, 2.6],
      [0.42, 3.3],
      [0, 4.1],
      [-0.24, 3.2],
    ],
    0.08,
    0xffd873,
    { gold: true },
  );
  t.slab(
    [
      [-0.04, 0.7],
      [0.04, 0.7],
      [0.05, 3.1],
      [-0.05, 3.1],
    ],
    0.14,
    0xfff0c0,
    { gold: true },
  );
  const [p, g] = t.geometries(),
    m = new THREE.Matrix4().compose(
      new THREE.Vector3(o.x || 0, o.y || 0, o.z || 0),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)),
      new THREE.Vector3().setScalar(o.s || 1),
    );
  p.applyMatrix4(m);
  g.applyMatrix4(m);
  k.p.push(p);
  k.g.push(g);
  return k;
}
// Letters as stud mosaics facing the viewer.
export const iceMat = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.08,
  envMapIntensity: 1.3,
  emissive: 0x1c5a8c,
  emissiveIntensity: 0.35,
  transparent: true,
  opacity: 0.93,
});

// The treasure chest (parts 4738a and 4739a) with its lid thrown back over a heap of golden studs.
function buildChest(wood = 0xa8622c) {
  const g = new THREE.Group(),
    k = new Kit(),
    at = (x, y, z, rx = 0, rz = 0) =>
      new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)),
        new THREE.Vector3(1, 1, 1),
      );
  k.ld('4738a', wood, at(0, 0, 0)).ld('4739a', wood, at(0, 0, -18, -1.25).multiply(at(0, 22, 18)));
  let r = 7;
  const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (const [n, y, w, d] of [
    [5, -1, 62, 9],
    [5, 5, 56, -5],
    [4, 11, 44, 3],
    [4, 16, 38, -7],
    [2, 21, 18, -1],
  ])
    for (let i = 0; i < n; i++)
      k.ld(
        '6141',
        0xffc21a,
        at(((i - (n - 1) / 2) * w) / Math.max(1, n - 1) + (R() - 0.5) * 5, y, d + (R() - 0.5) * 6, 0.5 + R() * 0.7, (R() - 0.5) * 0.9),
        { gold: true },
      );
  k.box(84, 3, 1.6, C.gold, { y: -3, z: 20.6, gold: true }).box(84, 3, 1.6, C.gold, { y: -29, z: 20.6, gold: true });
  g.add(k.build());
  g.scale.setScalar(0.05);
  return g;
}

export { buildChest };
// A stud is the real 1 x 1 round plate, LDraw part 6141 (library.ldraw.org/parts/10969), standing on its edge with the top towards you.
export const buildStud = (col) => {
  const o = new Kit()
    .ld(
      '6141',
      col,
      new THREE.Matrix4()
        .makeRotationX(Math.PI / 2)
        .multiply(place(0, 0, 0))
        .premultiply(new THREE.Matrix4().makeScale(0.1, 0.1, 0.1)),
      { gold: true },
    )
    .build();
  o.children[0].material = studMat;
  return o;
};
const studMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.3, envMapIntensity: 1.1 });

export function makeEnvironment(renderer) {
  // A small studio of soft boxes, so plastic and gold have something to reflect.
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x2a1c18);
  const panel = (w, h, x, y, z, c, i) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }),
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel(7, 5, 0, 8, 2, 0xfff2dd, 7);
  panel(3, 7, -8, 2, 4, 0xffd9a0, 5);
  panel(3, 7, 8, 2, 3, 0xffb070, 4);
  panel(8, 2, 0, 1, 9, 0xffffff, 2.2);
  panel(14, 14, 0, -6, 0, 0x552211, 1);
  const pm = new THREE.PMREMGenerator(renderer),
    t = pm.fromScene(s, 0.03).texture;
  pm.dispose();
  return t;
}
export { THREE, PLATE, BRICK };
export {
  canvasTexture,
  print,
  face,
  head,
  hat,
  torso,
  arm,
  legs,
  runLegs,
  HIP,
  BAR,
  UPRIGHT,
  holdAcross,
  inHead,
  inBody,
  inArm,
  swordParts,
};
