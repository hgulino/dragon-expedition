// The six pieces of loot and the stone Guardian of Dragon Fortress who wears them.
// The shield, sword, helmet and guardian are modelled on photos of the real parts.
import {
  THREE,
  Kit,
  C,
  canvasTexture,
  print,
  arm,
  legs,
  torso,
  head as headPart,
  HIP,
  BAR,
  holdAcross,
  inHead,
  inBody,
  golden,
} from './models.js';
import { place, part } from './ldraw.js';
const GOLD = 0xffdc8a,
  DEEP = 0xe0a63c,
  STONE = 0x74766f,
  DARK = 0x5c5e58;

// Brighter than the general gold, so flat faces such as the blade never go dull.
const chrome = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.2,
  metalness: 0.72,
  emissive: 0x6a4408,
  emissiveIntensity: 0.8,
  envMapIntensity: 1.7,
});
// Gold and gems shimmer: reflections drift over the gold, and each gem flares in turn.
export function shimmer(t, env) {
  if (chrome.envMap !== env) {
    chrome.envMap = env;
    chrome.needsUpdate = true;
  }
  chrome.envMapRotation.y = 0.9 * Math.sin(t * 0.8);
  chrome.emissiveIntensity = 0.75 + 0.3 * Math.max(0, Math.sin(t * 1.7)) ** 8;
  Object.values(gemMats).forEach((m, i) => {
    m.emissiveIntensity = 0.12 + 0.75 * Math.max(0, Math.sin(t * 2.1 + i * 2.1)) ** 10;
  });
}
const shiny = (g) => {
  g.traverse((m) => {
    if (m.material === golden) m.material = chrome;
  });
  return g;
};
const gemMats = {},
  backMats = {};
export function buildGem(col) {
  const mat = (gemMats[col] ||= new THREE.MeshStandardMaterial({
    color: col,
    emissive: col,
    emissiveIntensity: 0.12,
    roughness: 0.08,
    metalness: 0.35,
    envMapIntensity: 1.3,
    flatShading: true,
    transparent: true,
    opacity: 0.8,
  }));
  // the real faceted gem, part 30153: the bar below is what plugs into a stud or a hand. Its back faces are drawn first, so it looks clear.
  const g = new THREE.Group(),
    back = (backMats[col] ||= Object.assign(mat.clone(), { side: THREE.BackSide, opacity: 1 }));
  back.color.set(col).multiplyScalar(0.55);
  for (const e of part('30153'))
    for (const [i, w] of [back, mat].entries()) {
      const m = new THREE.Mesh(e.g.clone().translate(0, -5, 0).scale(0.115, 0.115, 0.115), w);
      m.renderOrder = i;
      m.castShadow = !!i;
      g.add(m);
    }
  const h = new THREE.Group();
  g.rotation.x = 0.35;
  h.add(g);
  return h;
}

const KITE = (s) => {
  const p = new THREE.Shape();
  p.moveTo(0, 2.05 * s);
  p.bezierCurveTo(1.0 * s, 2.05 * s, 1.42 * s, 1.35 * s, 1.36 * s, 0.45 * s);
  p.bezierCurveTo(1.28 * s, -0.7 * s, 0.75 * s, -1.6 * s, 0.28 * s, -2.1 * s);
  p.quadraticCurveTo(0, -2.32 * s, -0.28 * s, -2.1 * s);
  p.bezierCurveTo(-0.75 * s, -1.6 * s, -1.28 * s, -0.7 * s, -1.36 * s, 0.45 * s);
  p.bezierCurveTo(-1.42 * s, 1.35 * s, -1.0 * s, 2.05 * s, 0, 2.05 * s);
  return p;
};
function drawShield(g, w, h) {
  // engraving: 100 px per unit, centred
  const cx = w / 2,
    cy = h / 2 - 10;
  g.strokeStyle = g.fillStyle = '#3a1a08';
  g.lineWidth = 6;
  g.lineJoin = g.lineCap = 'round';
  const S = (n, f) => {
    g.beginPath();
    f();
    n ? g.fill() : g.stroke();
  };
  S(0, () => {
    g.moveTo(cx, 8);
    g.bezierCurveTo(cx + 92, 8, cx + 128, 80, cx + 124, 165);
    g.bezierCurveTo(cx + 116, 270, cx + 68, 360, cx + 24, 404);
    g.quadraticCurveTo(cx, 422, cx - 24, 404);
    g.bezierCurveTo(cx - 68, 360, cx - 116, 270, cx - 124, 165);
    g.bezierCurveTo(cx - 128, 80, cx - 92, 8, cx, 8);
  });
  S(0, () => {
    g.moveTo(cx - 42, cy - 88);
    g.quadraticCurveTo(cx, cy - 58, cx + 42, cy - 88);
    g.quadraticCurveTo(cx + 84, cy - 76, cx + 104, cy - 38);
    g.quadraticCurveTo(cx + 62, cy, cx + 104, cy + 38);
    g.quadraticCurveTo(cx + 84, cy + 76, cx + 42, cy + 88);
    g.quadraticCurveTo(cx, cy + 58, cx - 42, cy + 88);
    g.quadraticCurveTo(cx - 84, cy + 76, cx - 104, cy + 38);
    g.quadraticCurveTo(cx - 62, cy, cx - 104, cy - 38);
    g.quadraticCurveTo(cx - 84, cy - 76, cx - 42, cy - 88);
  });
  S(0, () => g.arc(cx, cy, 54, 0, 7));
  g.lineWidth = 9;
  S(0, () => {
    for (let i = 0; i < 4; i++) g.arc(cx + 15 * Math.cos(i * 1.571), cy + 15 * Math.sin(i * 1.571), 14, i * 1.571 - 1.45, i * 1.571 + 1.45);
    g.closePath();
  });
  g.lineWidth = 6;
  for (const x of [-1, 1])
    for (const y of [-1, 1]) {
      S(1, () => g.arc(cx + x * 66, cy + y * 52, 14, 0, 7));
      g.save();
      g.strokeStyle = '#d9a040';
      g.lineWidth = 3;
      S(0, () => {
        g.moveTo(cx + x * 66 - 11, cy + y * 52);
        g.lineTo(cx + x * 66 + 11, cy + y * 52);
        g.moveTo(cx + x * 66, cy + y * 52 - 11);
        g.lineTo(cx + x * 66, cy + y * 52 + 11);
      });
      g.restore();
    }
  for (const s of [-1, 1]) {
    S(0, () => {
      g.moveTo(cx - 9, cy + s * 84);
      g.lineTo(cx - 7, cy + s * 138);
      g.quadraticCurveTo(cx, cy + s * 156, cx + 7, cy + s * 138);
      g.lineTo(cx + 9, cy + s * 84);
    });
    S(0, () => {
      g.moveTo(cx - 34, cy + s * 104);
      g.quadraticCurveTo(cx - 24, cy + s * 82, cx, cy + s * 84);
      g.quadraticCurveTo(cx + 24, cy + s * 82, cx + 34, cy + s * 104);
    });
  }
}
export function buildShield() {
  const g = new THREE.Group(),
    k = new Kit(),
    ex = (s, d, b) =>
      new THREE.ExtrudeGeometry(KITE(s), {
        depth: d,
        bevelEnabled: true,
        bevelSize: b,
        bevelThickness: b,
        bevelSegments: 3,
        curveSegments: 20,
      });
  k.add(ex(1, 0.12, 0.12), DEEP, { gold: true, z: -0.1 });
  g.add(k.build());
  const f = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 4.4), print(canvasTexture(280, 440, drawShield)));
  f.position.set(0, -0.12, 0.16);
  g.add(f);
  return shiny(g);
}

export function goldSword(r = 0.2) {
  // blade along +y, grip centred on the origin, r = thickness of the grip
  const k = new Kit(),
    G = { gold: true };
  k.add(new THREE.TorusGeometry(0.34, 0.13, 10, 28), GOLD, { y: -0.95, ...G })
    .cyl(0.36, 0.36, 0.16, GOLD, { y: -0.95, rx: 1.571, seg: 28, ...G })
    .cyl(0.24, 0.26, 0.24, 0xf6cd74, { y: -0.95, rx: 1.571, seg: 24, ...G }); // the pommel is a solid medallion
  for (const s of [-1, 1])
    for (const [x, y, z] of [
      [-0.09, 0.03, 0.4],
      [0.07, 0.07, -0.5],
      [0.02, -0.09, 1.2],
    ])
      k.box(0.17, 0.05, 0.05, DEEP, { x, y: -0.95 + y, z: s * 0.13, rz: z, ...G });
  for (let i = 0; i < 8; i++) k.cyl(r, r, 0.09, GOLD, { y: -0.5 + i * 0.14, ...G });
  k.cyl(r * 0.85, r * 0.85, 1.25, DEEP, { y: 0, ...G });
  for (const s of [-1, 1])
    k.slab(
      [
        [0, 0.55],
        [0, 1.02],
        [0.4, 0.92],
        [1.0, 0.66],
        [1.0, 0.44],
        [0.4, 0.5],
      ],
      0.3,
      GOLD,
      { ry: s < 0 ? Math.PI : 0, ...G },
    ).ball(0.27, GOLD, { x: s * 1.08, y: 0.54, ...G });
  const blade = (w, l, r) => {
    const p = new THREE.Shape();
    p.moveTo(-w, 0.9);
    p.lineTo(-w, l);
    p.absarc(0, l, w, Math.PI, 0, true);
    p.lineTo(w, 0.9);
    return new THREE.ExtrudeGeometry(p, {
      depth: r,
      bevelEnabled: true,
      bevelSize: 0.05,
      bevelThickness: 0.05,
      bevelSegments: 2,
      curveSegments: 14,
    }).translate(0, 0, -r / 2);
  };
  k.add(blade(0.44, 5.2, 0.12), GOLD, G).add(blade(0.27, 5.1, 0.2), 0xd09a34, G);
  return shiny(k.build());
}

export function goldHelmet(filled) {
  // sized for a minifigure head at the origin, facing +z
  const k = new Kit(),
    G = { gold: true };
  k.add(new THREE.SphereGeometry(0.82, 28, 14, 0, 6.3, 0, 1.7), GOLD, G);
  const neck = new THREE.CylinderGeometry(0.82, 0.95, 1.05, 30, 4, true, 0.46, Math.PI * 2 - 0.92),
    p = neck.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const d = (0.52 - p.getY(i)) / 1.05,
      back = Math.max(0, -p.getZ(i));
    p.setZ(i, p.getZ(i) - back * d * d * 0.55);
  }
  neck.computeVertexNormals();
  k.add(neck, 0xf0c468, { y: -0.45, ...G });
  for (const s of [-1, 1])
    k.box(0.26, 0.5, 0.26, GOLD, { x: s * 0.46, y: -0.74, z: 0.8, ry: s * 0.5, ...G })
      .cone(0.13, 0.36, GOLD, { x: s * 0.42, y: -0.72, z: 0.95, rx: Math.PI, seg: 4, ...G })
      .cyl(0.24, 0.24, 0.2, GOLD, { x: s * 0.92, y: -0.02, rz: 1.571, ...G })
      .cyl(0.11, 0.11, 0.24, C.black, { x: s * 0.94, y: -0.02, rz: 1.571 });
  for (let i = 0; i < 5; i++)
    k.add(new THREE.TorusGeometry(0.88, 0.1, 8, 26, Math.PI).rotateX(Math.PI / 2).scale(1, 1, 1.18 + i * 0.03), i % 2 ? DEEP : GOLD, {
      rx: 0.24 - i * 0.14,
      ...G,
    }); // the ribbed visor, fanned from the ears
  const crest = [
    [0.9, 0.3],
    [0.8, 0.52],
    [0.92, 0.6],
    [0.95, 0.76],
    [0.7, 0.76],
    [0.54, 0.9],
    [0.55, 1.1],
    [0.68, 1.2],
    [0.82, 1.14],
    [1.02, 1.26],
    [1.0, 1.42],
    [0.74, 1.56],
    [0.5, 1.5],
    [0.44, 1.32],
    [0.36, 1.26],
    [0.34, 1.1],
    [0.24, 1.02],
    [0.2, 0.88],
    [-0.28, 0.86],
    [-0.42, 0.98],
    [-0.48, 0.8],
    [-0.64, 0.8],
    [-0.66, 0.6],
    [-0.82, 0.54],
    [-0.78, 0.34],
    [-0.93, 0.22],
    [-0.84, 0.04],
    [-0.92, -0.12],
    [-0.7, -0.15],
    [0, 0.4],
  ];
  k.slab(crest, 0.2, GOLD, { ry: -1.571, ...G })
    .cyl(0.17, 0.17, 0.5, GOLD, { y: 1.05, z: -0.06, ...G })
    .cyl(0.09, 0.09, 0.52, 0x4a3410, { y: 1.05, z: -0.06 });
  for (const s of [-1, 1]) k.ball(0.07, C.black, { x: s * 0.13, y: 1.42, z: 0.62 });
  if (filled) k.cyl(0.7, 0.72, 0.9, C.black, { y: -0.35 });
  return shiny(k.build());
}

// Order matters: this is the order they are found, one per stop.
export const buildLoot = (loot) =>
  loot.gem
    ? buildGem(loot.gem)
    : {
        shield: buildShield,
        sword: () => {
          const g = new THREE.Group(),
            s = goldSword();
          s.position.y = -2.2;
          const t = new THREE.Group();
          t.add(s);
          t.rotation.z = -0.7;
          g.add(t);
          return g;
        },
        helmet: () => {
          const g = new THREE.Group(),
            h = goldHelmet(true);
          h.rotation.y = -1.0;
          g.add(h);
          return g;
        },
      }[loot.item]();

// The grey stone figure. `mounts` say where each piece of loot ends up; wake(0..1) turns stone to gold.
// Set 7419's Guardian from its real parts: bat-winged helmet 30105, armour 30174, scimitar 43887 and shield 2586.
export function statue() {
  const root = new THREE.Group(),
    body = new THREE.Group(),
    head = new THREE.Group();
  body.position.y = HIP;
  root.add(legs(STONE).build(), body);
  body.add(
    torso(STONE)
      .ld('30174', DARK, inBody(0, 0, 0))
      .build(),
  );
  head.position.y = 2.24;
  head.add(headPart(0x35362f).build());
  body.add(head);
  const batHelm = new Kit().ld('30105', STONE, inHead(0, 0, 0)).build();
  head.add(batHelm);
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: 0xff9a10, emissiveIntensity: 0.6 });
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), eyeMat);
    e.position.set(s * 0.24, 0.05, 0.6);
    e.scale.set(1.25, 0.75, 0.5);
    head.add(e);
  }
  const armR = arm(-1, STONE, DARK),
    armL = arm(1, STONE, DARK);
  body.add(armR, armL);
  armR.rotation.set(-0.75, 0, -0.1);
  armL.rotation.set(-0.5, 0, 0.12);
  const across = holdAcross(armL, 1);
  const at = (parent, x, y, z, s, rx = 0, ry = 0, rz = 0) => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    o.scale.setScalar(s);
    parent.add(o);
    return o;
  };
  const mounts = [
    at(body, -0.45, 1.12, 0.78, 0.19, 1.2),
    at(across, 0, 0, 0, HELD),
    at(body, 0, 0.62, 0.8, 0.24, 1.2),
    at(armR.grip, 0, 0, 0, HELD),
    at(body, 0.45, 1.12, 0.78, 0.19, 1.2),
    at(head, 0, 0.56, 0, 0.98),
  ];
  // what it carries before the explorers arrive
  const blade = new THREE.Group();
  blade.add(new Kit().ld('43887', STONE, place(0, -17, 0)).build());
  blade.scale.setScalar(0.05);
  armR.grip.add(blade);
  armR.wrist.rotation.z = 0.2;
  const slate = new THREE.Group();
  slate.add(new Kit().ld('2586', STONE, place(0, 0, -4)).build());
  slate.scale.setScalar(0.05);
  across.add(slate);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, envMapIntensity: 0.9 });
  root.traverse((m) => {
    if (m.isMesh && m.material !== eyeMat && m.material !== golden) m.material = mat;
    m.castShadow = true;
  });
  const wake = (v) => {
    mat.emissive.setRGB(0.05 * v, 0.03 * v, 0);
    eyeMat.emissiveIntensity = 0.6 + 4 * v;
  }; // stays stone, but its eyes blaze
  return { root, body, head, armL, armR, stone: { sword: blade, shield: slate, helmet: batHelm }, mounts, wake, hip: HIP };
}
export const HELD = 0.56; // size of the golden sword and shield in a hand
// a bar across the back of the shield, like the one on the real part; the bar is the origin
function heldShield() {
  const g = new THREE.Group(),
    r = BAR / HELD,
    z = 0.45 / HELD,
    s = buildShield(),
    k = new Kit().cyl(r, r, 1.36, DEEP, { rz: 1.571, gold: true });
  s.position.z = z + 0.22;
  for (const x of [-1, 1]) k.box(0.2, 0.5, z + 0.1, DEEP, { x: x * 0.78, z: z / 2, gold: true });
  g.add(s, shiny(k.build()));
  return g;
}
// The loot as worn: the sword, shield and helmet point the right way for the mounts above.
export const wornLoot = (loot) =>
  loot.item === 'sword'
    ? goldSword(BAR / HELD)
    : loot.item === 'shield'
      ? heldShield()
      : loot.item === 'helmet'
        ? goldHelmet(false)
        : buildLoot(loot);
