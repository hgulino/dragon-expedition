// The people, guardians and gear of the expedition, built from the character cards and box art.
import {
  THREE,
  Kit,
  C,
  canvasTexture,
  print,
  face,
  head as headPart,
  hat,
  torso,
  arm,
  legs,
  HIP,
  inHead,
  buildChangWu,
  runLegs,
} from './models.js';
import { place, part } from './ldraw.js';
import {
  jingFace,
  jingTorso,
  pippinFace,
  pippinBare,
  kilroyTorso,
  kilroyFace,
  pippinTorso,
  sherpaFace,
  nganpaFace,
  palaceFace,
  passageFace,
  sherpaTorso,
  palaceTorso,
  passageTorso,
  johnnyTorso,
  skullFace,
} from './prints.js';
import { tygurah, yeti, junchi } from './monsters.js';
import { brickFlame } from './flame.js';
import { statue, buildShield, goldSword, goldHelmet } from './treasure.js';

// ---------- faces ----------
function drawFace(o) {
  return (g, w, h) => {
    const X = (v) => w / 2 + v,
      Y = (v) => h / 2 + v,
      ink = '#1c1512';
    g.lineCap = g.lineJoin = 'round';
    const hair = o.hair || ink;
    g.strokeStyle = g.fillStyle = ink;
    if (o.beard) {
      g.fillStyle = o.beard;
      g.beginPath();
      g.moveTo(X(-78), Y(0));
      g.quadraticCurveTo(X(-60), Y(40), X(-30), Y(30));
      g.lineTo(X(30), Y(30));
      g.quadraticCurveTo(X(60), Y(40), X(78), Y(0));
      g.quadraticCurveTo(X(76), Y(96), X(0), Y(108));
      g.quadraticCurveTo(X(-76), Y(96), X(-78), Y(0));
      g.fill();
      g.strokeStyle = '#8d8d88';
      g.lineWidth = 3;
      for (let i = -4; i <= 4; i++) {
        g.beginPath();
        g.moveTo(X(i * 14), Y(52));
        g.lineTo(X(i * 12), Y(88));
        g.stroke();
      }
    }
    for (const s of [-1, 1]) {
      g.strokeStyle = o.browColor || hair;
      g.lineWidth = o.browW || 9;
      const a = o.angry ? 14 : -3;
      g.beginPath();
      g.moveTo(X(s * 20), Y(-40 + a));
      g.quadraticCurveTo(X(s * 42), Y(-54), X(s * 64), Y(-44 - a));
      g.stroke();
      if (o.glasses) {
        g.fillStyle = '#fff';
        g.strokeStyle = ink;
        g.lineWidth = 6;
        g.beginPath();
        g.arc(X(s * 38), Y(-12), 25, 0, 7);
        g.fill();
        g.stroke();
        g.beginPath();
        g.moveTo(X(0), Y(-14));
        g.lineTo(X(s * 14), Y(-14));
        g.moveTo(X(s * 63), Y(-14));
        g.lineTo(X(s * 100), Y(-24));
        g.stroke();
      }
      if (o.monocle && s > 0) {
        g.strokeStyle = '#d9a92e';
        g.lineWidth = 7;
        g.beginPath();
        g.arc(X(40), Y(-12), 27, 0, 7);
        g.stroke();
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(X(64), Y(2));
        g.lineTo(X(84), Y(70));
        g.stroke();
      }
      g.fillStyle = ink;
      g.beginPath();
      g.ellipse(X(s * 39), Y(-12), 11, o.angry ? 11 : 14, 0, 0, 7);
      g.fill();
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(X(s * 39 + 4), Y(-17), 4, 0, 7);
      g.fill();
      if (o.lashes) {
        g.strokeStyle = ink;
        g.lineWidth = 4;
        for (const k of [0, 1, 2]) {
          g.beginPath();
          g.moveTo(X(s * (48 + k * 2)), Y(-20 + k * 6));
          g.lineTo(X(s * (60 + k * 2)), Y(-28 + k * 8));
          g.stroke();
        }
      }
      if (o.wrinkle) {
        g.strokeStyle = '#7a4a12';
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(X(s * 66), Y(12));
        g.quadraticCurveTo(X(s * 56), Y(34), X(s * 62), Y(56));
        g.stroke();
      }
      if (o.droop) {
        g.fillStyle = ink;
        g.beginPath();
        g.moveTo(X(s * 3), Y(22));
        g.quadraticCurveTo(X(s * 26), Y(18), X(s * 33), Y(38));
        g.lineTo(X(s * 31), Y(72));
        g.lineTo(X(s * 24), Y(44));
        g.quadraticCurveTo(X(s * 18), Y(30), X(s * 3), Y(32));
        g.fill();
      } // long thin moustache
      if (o.stache) {
        g.fillStyle = hair;
        const L = o.stache;
        g.beginPath();
        g.moveTo(X(0), Y(24));
        g.quadraticCurveTo(X(s * 26), Y(12), X(s * (46 + L * 8)), Y(30 + (o.curl ? -16 : L * 10)));
        g.quadraticCurveTo(X(s * 26), Y(44), X(0), Y(36));
        g.fill();
      }
    }
    g.strokeStyle = o.lips || ink;
    g.lineWidth = o.lips ? 9 : 6;
    g.beginPath();
    if (o.angry) {
      g.arc(X(0), Y(88), 34, 4.1, 5.3);
    } else g.arc(X(4), Y(30), 34, 0.6, 2.4);
    g.stroke();
    if (o.scar) {
      g.strokeStyle = '#8d2a12';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(X(-66), Y(-50));
      g.lineTo(X(-50), Y(22));
      g.stroke();
    }
  };
}
// ---------- minifigure factory ----------
function minifig(o) {
  const root = new THREE.Group(),
    body = new THREE.Group();
  body.position.y = HIP;
  root.add(legs(o.legs, o.hip || o.legs).build(), body);
  body.add(torso(o.torso, o.torsoPart).build());
  if (!o.torsoPart) {
    // 1.5 studs wide, as on most figures; a print that runs to the very edge of the part needs 2
    const wide = o.wide ? 2 : 1.5,
      front = new THREE.Mesh(
        new THREE.PlaneGeometry(wide, wide),
        print(
          canvasTexture(o.wide ? 768 : 512, o.wide ? 768 : 512, (g) => {
            if (o.wide) {
              g.scale(2.25, 2.25);
              g.translate(42.7, 0);
            } else g.scale(2, 2);
            o.print(g);
          }),
        ),
      );
    front.position.set(0, 1.55 - wide / 2, 0.508);
    body.add(front);
  }
  const head = new THREE.Group();
  head.position.y = 2.24;
  head.add(headPart(C.yellow, o.headPart).build());
  if (!o.headPart) head.add(face(typeof o.face === 'function' ? o.face : drawFace(o.face)));
  const h = new Kit();
  o.hat(h);
  head.add(h.build());
  body.add(head);
  const armR = arm(-1, o.sleeve ?? o.torso, o.hand || C.yellow, o.right),
    armL = arm(1, o.sleeve ?? o.torso, o.handL || o.hand || C.yellow, o.left, o.handPartL);
  body.add(armL, armR);
  return { root, body, head, armL, armR, hip: HIP, legs: [o.legs, o.hip || o.legs] };
}

// The three explorers wear their own printed bodies and faces from the LDraw library, in the colours of set 7419.
const TAN = 0xe0c890;
export const johnny = () =>
  minifig({ legs: C.black, torso: TAN, torsoPart: '973pax', headPart: '3626bpap', hat: (k) => hat(k, '30167', 0x5a3018) });
// the same man wrapped up for the mountains, as on his board game card
export const johnnyWinter = () =>
  minifig({
    legs: 0xd9c98a,
    torso: 0x75431f,
    hand: C.black,
    headPart: '3626bpap',
    print: johnnyTorso,
    hat: (k) => hat(k, '30167', 0x5a3018),
  });
const pip = (q) => camera(bare(q));
// Whenever Pippin loses her hat there is hair underneath, in the colour of the wisps that are printed on her face
const bare = (q) => {
  q.printed = q.head.children[1]; // the face with the wisps: hidden while her hair is on
  q.hair = () => new THREE.Group().add(new Kit().ld('11256', 0xa84c18, inHead(0, 0, 0)).build(), face(pippinBare));
  return q;
};
export const pippin = () =>
  pip(
    minifig({
      legs: 0x8a0d18,
      torso: TAN,
      torsoPart: '973pax',
      face: pippinFace,
      hat: (k) => {
        hat(k, '30171b', 0x5a3018);
        k.ld('30170b', 0x5d6a74, inHead(0, 8, -1, 1, 0, 0, 0, 0.64, 0.77, 0, -0.77, 0.64));
      },
    }),
  );
// Dr. Kilroy's magnifying glass, part 30152, by its handle
export function magnifier() {
  const o = new THREE.Group();
  for (const e of part('30152'))
    o.add(
      new THREE.Mesh(
        e.g.clone().scale(0.05, 0.05, 0.05).translate(0, 2.5, 0),
        e.c === null
          ? new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.35, envMapIntensity: 0.8 })
          : new THREE.MeshStandardMaterial({ color: 0xd8f2ff, roughness: 0.05, transparent: true, opacity: 0.45, envMapIntensity: 1.6 }),
      ),
    );
  return o;
}
export const kilroy = () =>
  minifig({
    legs: 0x1f8f3c,
    hip: 0x1f8f3c,
    torso: C.white,
    print: kilroyTorso,
    wide: true,
    face: kilroyFace,
    hat: (k) => hat(k, '30172', C.white),
  });
// Pippin on safari in India, with her camera and pith helmet
export const pippinSafari = () =>
  pip(minifig({ legs: 0xe0c890, torso: 0x1c9a34, face: pippinFace, print: pippinTorso, hat: (k) => hat(k, '30172', C.white) }));
// Pippin dressed for the Himalayas, from set 7412: parka with a fleece collar, red scarf, camera strap and Mongolian hat
export const pippinWinter = () =>
  pip(
    minifig({
      legs: 0xd9c98a,
      torso: 0x65341d,
      hand: C.black,
      face: pippinFace,
      hat: (k) => hat(k, '43894', 0x5f3420),
      print: (g) => {
        // traced from a photo of the torso
        const INK = '#17100c',
          path = (f, w, pts, close = true) => {
            g.beginPath();
            pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
            if (close) g.closePath();
            if (f) {
              g.fillStyle = f;
              g.fill();
            }
            if (w) {
              g.strokeStyle = INK;
              g.lineWidth = w;
              g.stroke();
            }
          },
          wool = (pts) => {
            const o = [];
            pts.forEach((p, i) => {
              const q = pts[(i + 1) % pts.length],
                n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 16));
              for (let j = 0; j < n; j++) {
                const s = j % 2 ? 4 : -4;
                o.push([p[0] + ((q[0] - p[0]) * j) / n + s, p[1] + ((q[1] - p[1]) * j) / n + s]);
              }
            });
            return o;
          };
        g.translate(128, 0);
        g.scale(0.503, 0.503);
        g.translate(-445, -102);
        g.lineJoin = g.lineCap = 'round';
        path(
          null,
          24,
          [
            [250, 190],
            [272, 280],
            [320, 360],
            [384, 412],
            [446, 446],
          ],
          false,
        );
        path(
          null,
          15,
          [
            [447, 330],
            [447, 626],
          ],
          false,
        );
        path('#c81e18', 5, [
          [362, 112],
          [445, 112],
          [420, 220],
          [400, 210],
        ]);
        for (const y of [140, 168, 192])
          path(
            null,
            6,
            [
              [384, y],
              [424, y + 4],
            ],
            false,
          );
        path(
          '#d8d6d0',
          7,
          wool([
            [250, 112],
            [350, 106],
            [380, 160],
            [410, 240],
            [400, 334],
            [340, 292],
            [290, 240],
            [300, 206],
            [252, 204],
            [222, 158],
          ]),
        );
        path(
          '#d8d6d0',
          7,
          wool([
            [534, 122],
            [648, 112],
            [668, 160],
            [640, 200],
            [590, 212],
            [602, 244],
            [572, 274],
          ]),
        );
        path('#c81e18', 6, [
          [438, 112],
          [410, 330],
          [424, 350],
          [446, 338],
          [466, 160],
        ]);
        path('#d6221a', 7, [
          [444, 108],
          [524, 108],
          [566, 230],
          [586, 494],
          [548, 494],
          [524, 510],
          [490, 492],
          [460, 500],
          [456, 300],
        ]);
        for (const p of [
          [
            [480, 122],
            [486, 250],
            [480, 380],
          ],
          [
            [506, 120],
            [536, 240],
            [528, 400],
          ],
          [
            [512, 260],
            [522, 390],
            [520, 490],
          ],
        ])
          path(null, 5, p, false);
        for (const y of [386, 466, 540, 604]) {
          g.fillStyle = '#f2d21c';
          g.beginPath();
          g.arc(422, y, 10, 0, 7);
          g.fill();
          g.strokeStyle = INK;
          g.lineWidth = 4;
          g.stroke();
        }
        path(null, 8, [
          [174, 408],
          [304, 408],
          [304, 500],
          [284, 536],
          [240, 542],
          [196, 530],
          [174, 494],
        ]);
        path('#17100c', 4, [
          [192, 368],
          [212, 366],
          [216, 402],
          [198, 402],
        ]);
        path('#d6221a', 0, [
          [197, 380],
          [209, 380],
          [209, 396],
          [197, 396],
        ]);
        path(
          null,
          8,
          [
            [592, 412],
            [716, 412],
            [716, 510],
          ],
          false,
        );
        path('#d8d6d0', 3, [
          [594, 376],
          [706, 374],
          [708, 398],
          [596, 400],
        ]);
        for (let i = 0; i < 7; i++)
          path(
            null,
            5,
            [
              [604 + i * 16, 368],
              [600 + i * 16, 390],
            ],
            false,
          );
        path('#c9c8c4', 8, [
          [590, 498],
          [736, 528],
          [712, 612],
          [564, 578],
        ]);
        path(
          null,
          7,
          [
            [578, 538],
            [724, 570],
          ],
          false,
        );
        path('#c9c8c4', 6, [
          [646, 512],
          [670, 516],
          [662, 574],
          [636, 570],
        ]);
        g.strokeStyle = '#f2d21c';
        g.lineWidth = 11;
        g.lineCap = 'butt';
        for (const p of [
          [
            [318, 330],
            [298, 376],
            [338, 402],
          ],
          [
            [330, 336],
            [372, 366],
          ],
          [
            [326, 330],
            [340, 378],
          ],
        ]) {
          g.beginPath();
          p.forEach(([x, y]) => g.lineTo(x, y));
          g.stroke();
        }
      },
    }),
  );
export const jinglee = () =>
  minifig({ legs: 0xd01c1c, torso: 0x12813a, face: jingFace, print: jingTorso, hat: (k) => hat(k, '6093a', 0x17181c) });
// Sangye Dorje, from set 7417
export const sherpa = () =>
  minifig({
    legs: 0x8d9296,
    torso: 0xa8451c,
    face: sherpaFace,
    print: sherpaTorso,
    hat: (k) => hat(k, '43894', 0x5a3018),
    right: (k) => k.ld('30193', 0x9ea4a8, new THREE.Matrix4().makeScale(0.05, 0.05, 0.05).setPosition(0, -0.75, 0)),
  }); // the real ice axe
export const sinister = () =>
  minifig({
    legs: 0x7a838a,
    torso: 0x1b1d22,
    torsoPart: '973pay',
    headPart: '3626bpa7',
    handL: 0x9aa2a8,
    hat: (k) => hat(k, '3878', C.black),
    handPartL: '2531',
  }); // his left hand is a hook
export const nganpa = () =>
  minifig({
    legs: 0x4f5350,
    torso: 0x6b3a22,
    sleeve: 0x7a1420,
    hand: 0x3a3d42,
    // brown vest with white fleece edges over a dark red shirt with yellow lacing, and a knotted brown scarf
    print: (g) => {
      const RED = '#7d1420',
        GOLD = '#f0c21c',
        fleece = (s) => {
          const x = (v) => 128 + s * v;
          g.beginPath();
          g.moveTo(x(48), 0);
          g.lineTo(x(60), 0);
          for (let i = 0; i <= 12; i++) g.lineTo(x(74 + (i % 2 ? 4 : 0) + i * 0.7), 8 + i * 19);
          g.lineTo(x(56), 236);
          for (let i = 12; i >= 0; i--) g.lineTo(x(44 - (i % 2 ? 4 : 0) + i * 0.9), 8 + i * 19);
          g.closePath();
          g.fillStyle = '#e4e6e4';
          g.fill();
          g.strokeStyle = '#8d9290';
          g.lineWidth = 3;
          g.stroke();
        };
      g.fillStyle = RED;
      g.fillRect(78, 0, 100, 256);
      g.fillStyle = '#c9ccca';
      g.beginPath();
      g.moveTo(86, 0);
      g.lineTo(170, 0);
      g.lineTo(128, 26);
      g.fill();
      g.fillStyle = GOLD;
      for (const y of [62, 92, 160, 190]) {
        g.beginPath();
        g.moveTo(82, y);
        g.lineTo(128, y + 9);
        g.lineTo(174, y);
        g.lineTo(174, y + 8);
        g.lineTo(128, y + 17);
        g.lineTo(82, y + 8);
        g.fill();
      }
      g.fillRect(82, 114, 92, 38);
      g.strokeStyle = RED;
      g.lineWidth = 4;
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        g.moveTo(82 + i * 16, 114);
        g.lineTo(98 + i * 16, 152);
        g.moveTo(98 + i * 16, 114);
        g.lineTo(82 + i * 16, 152);
        g.stroke();
      }
      fleece(-1);
      fleece(1);
      g.fillStyle = '#17120f';
      g.fillRect(76, 226, 104, 30);
      g.fillStyle = GOLD;
      g.fillRect(108, 224, 40, 32);
      g.fillStyle = '#17120f';
      g.fillRect(116, 232, 24, 18);
      g.strokeStyle = '#2f170b';
      g.lineWidth = 4;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(128 + s * 88, 176);
        g.lineTo(128 + s * 118, 170);
        g.stroke();
      }
      g.fillStyle = '#5a2e18';
      g.strokeStyle = '#2a1208';
      g.lineWidth = 3;
      for (const p of [
        [
          [84, 0],
          [104, 22],
          [146, 34],
          [150, 18],
          [112, 6],
        ],
        [
          [172, 0],
          [160, 18],
          [148, 30],
          [140, 18],
          [158, 4],
        ],
        [
          [144, 28],
          [128, 62],
          [142, 56],
          [150, 76],
          [156, 34],
        ],
        [
          [152, 28],
          [184, 52],
          [176, 58],
          [180, 74],
          [148, 42],
        ],
      ]) {
        g.beginPath();
        p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.closePath();
        g.fill();
        g.stroke();
      }
      g.beginPath();
      g.arc(148, 28, 11, 0, 7);
      g.fill();
      g.stroke();
    },
    face: nganpaFace,
    hat: (k) => hat(k, '43894', C.black),
    right: (k) => scimitarParts(k, { ry: 0.95 }),
  });
// the palace guard of set 7418 in his real turban
export const turbanGuard = () =>
  minifig({
    legs: 0x6b645c,
    torso: 0x1d4aa0,
    face: palaceFace,
    print: palaceTorso,
    hat: (k) => hat(k, '40235', 0x17181c),
    right: (k) => scimitarParts(k, { ry: 0.95 }),
  });
// Chang Wu's guard from set 7419, under the real printed dish
export const strawGuard = () =>
  minifig({
    legs: C.black,
    torso: 0x5c5d5a,
    sleeve: C.black,
    face: passageFace,
    print: passageTorso,
    hat: (k) => k.ld('43898pa2', 0x62645e, inHead(0, -10, 0, -1, 0, 0, 0, 1, 0, 0, 0, -1)),
    right: (k) => spearParts(k),
  });
const changwu = buildChangWu;

// ---------- gear ----------
// The real scimitar, part 43887 in light grey: the middle of its grip at the origin, blade up. s = 1 is the size that fits a minifigure's hand.
const STEEL = 0xa6abaf;
function scimitarParts(k, o = {}) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(o.x || 0, o.y || 0, o.z || 0),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)),
    new THREE.Vector3().setScalar((o.s || 1) * 0.05),
  );
  return k.ld('43887', o.color ?? STEEL, m.multiply(place(0, -17, 0)));
}
// The guards' weapon: part 43899 in dark grey, a spear with four side blades, held in the lower half of its shaft.
const spearParts = (k) =>
  k.ld(
    '43899',
    0x565b60,
    new THREE.Matrix4()
      .makeRotationY(0.95)
      .multiply(new THREE.Matrix4().makeScale(0.05, 0.05, 0.05))
      .multiply(place(0, -140, 0)),
  );
// Pippin's camera, part 30089b, held by its side handle. The arm swings to SNAP, where the camera is level and the lens points straight ahead.
const SNAP = -1.32,
  HANDLE = new THREE.Vector3(-18, 2.4, -6.3),
  ROD = new THREE.Vector3(0, 0.866, -0.5);
function camera(q) {
  const a = q.armR,
    g = new Kit().ld('30089b', C.black).build(),
    m = new THREE.Group(),
    u = new THREE.Quaternion();
  a.wrist.rotation.z = 0;
  a.rotation.set(SNAP, 0, 0);
  a.grip.add(m);
  m.scale.setScalar(0.05);
  for (let o = a.grip; o !== a.parent; o = o.parent) u.premultiply(o.quaternion);
  const rod = new THREE.Vector3(0, 1, 0).applyQuaternion(u);
  m.quaternion.copy(u.invert()).multiply(new THREE.Quaternion().setFromUnitVectors(ROD, rod.dot(ROD) < 0 ? rod.negate() : rod));
  g.position.copy(HANDLE).negate();
  m.add(g);
  const lens = (q.lens = new THREE.Object3D());
  lens.position
    .copy(HANDLE)
    .negate()
    .add(new THREE.Vector3(3.5, 0, 6));
  m.add(lens);
  a.held = m;
  a.keeps = true;
  a.rotation.x = -1.02;
  return q;
}
const flameParts = (k, x, y, z, s = 1) =>
  k
    .slab(
      [
        [-0.42, 0],
        [0.42, 0],
        [0.6, 0.6],
        [0.32, 1.0],
        [0.45, 1.6],
        [0.05, 2.3],
        [0.02, 1.5],
        [-0.3, 1.9],
        [-0.28, 1.1],
        [-0.62, 0.7],
      ],
      0.3,
      C.orange,
      { x, y, z, s },
    )
    .slab(
      [
        [-0.2, 0.05],
        [0.24, 0.05],
        [0.28, 0.6],
        [0.05, 1.3],
        [-0.2, 0.7],
      ],
      0.4,
      C.yellow,
      { x, y, z, s },
    );
export function skullParts(k, x, y, z, s = 1, col = 0xf4f2ea) {
  k.cyl(0.62 * s, 0.62 * s, 1.0 * s, col, { x, y: y + 0.5 * s, z }).cyl(0.3 * s, 0.3 * s, 0.2 * s, col, { x, y: y + 1.1 * s, z });
  for (const e of [-1, 1])
    k.slab(
      [
        [-0.17, -0.1],
        [0.1, -0.2],
        [0.18, 0.1],
        [-0.12, 0.2],
      ],
      0.1,
      C.black,
      { x: x + e * 0.24 * s, y: y + 0.62 * s, z: z + 0.58 * s, s: s * 1.05, ry: e < 0 ? Math.PI : 0 },
    );
  for (let i = -2; i <= 2; i++) k.box(0.07 * s, 0.22 * s, 0.1 * s, C.black, { x: x + i * 0.13 * s, y: y + 0.24 * s, z: z + 0.6 * s });
  k.box(0.1 * s, 0.13 * s, 0.1 * s, C.black, { x, y: y + 0.45 * s, z: z + 0.61 * s });
  return k;
}
// A real part laid out for a reel symbol: tipped towards you, then turned.
const laid = (n, col, tip, turn, side = 0) => {
  const h = new THREE.Group(),
    g = new Kit().ld(n, col, new THREE.Matrix4().makeScale(0.05, 0.05, 0.05)).build();
  g.rotation.set(tip, side, 0);
  h.add(g);
  h.rotation.z = turn;
  const o = new THREE.Group();
  o.add(h);
  return o;
};
const GEAR = {
  scimitar: () => {
    const h = new THREE.Group(),
      g = new THREE.Group();
    g.add(scimitarParts(new Kit(), { ry: -1.5708 }).build());
    g.rotation.set(0, -0.22, -0.72, 'YXZ');
    h.add(g);
    return h;
  },
  torch: () => {
    // as in set 7411: a brown bar, a light grey 1x1 cone and the LEGO flame, all at one scale
    const S = 0.05,
      g = new THREE.Group(),
      h = new THREE.Group(),
      at = (y) => new THREE.Matrix4().makeScale(S, S, S).setPosition(0, y, 0),
      f = brickFlame(0);
    f.scale.setScalar(S);
    f.rotation.set(0, 0.15, 0);
    f.position.y = 0;
    g.add(new Kit().ld('4589', 0xa6abaf, at(-0.33)).ld('87994', C.brown, at(-0.68)).build(), f);
    g.rotation.set(0.12, 0, -0.16);
    h.add(g);
    return h;
  },
  skull: () => {
    const h = new THREE.Group(),
      q = new THREE.Group();
    q.add(headPart(0xf4f2ea).build(), face(skullFace));
    q.scale.setScalar(2.35);
    q.rotation.set(0.12, -0.3, 0);
    h.add(q);
    return h;
  },
  pistol: () => laid('30132', 0x5b6167, 0, 0, 1.5708),
  scorpion: () => laid('30169', 0x2b2d33, 0.7, 0, -0.75),
  pick: () => laid('30193', 0x9ea4a8, 0.12, -0.62, 1.2),
  balloon: () => balloonKit(new Kit()).build(),
  biplane: () => {
    const g = biplaneKit(new Kit()).build(),
      h = new THREE.Group();
    g.rotation.set(0.25, -0.6, 0.12);
    h.add(g);
    return h;
  },
  lantern: () => lanternKit(new Kit()).build(),
  map: () => {
    const g = new THREE.Group(),
      t = canvasTexture(256, 256, (c) => {
        c.fillStyle = '#d8b06a';
        c.fillRect(0, 0, 256, 256);
        c.fillStyle = '#8a5a2433';
        for (let i = 0; i < 40; i++) {
          c.beginPath();
          c.arc((i * 67) % 256, (i * 101) % 256, 8 + (i % 22), 0, 7);
          c.fill();
        }
        c.strokeStyle = '#c4161c';
        c.lineWidth = 10;
        c.setLineDash([22, 14]);
        c.beginPath();
        c.moveTo(30, 220);
        c.quadraticCurveTo(60, 90, 130, 140);
        c.quadraticCurveTo(200, 180, 196, 70);
        c.stroke();
        c.setLineDash([]);
        c.lineWidth = 14;
        c.beginPath();
        c.moveTo(174, 42);
        c.lineTo(222, 92);
        c.moveTo(222, 42);
        c.lineTo(174, 92);
        c.stroke();
        c.strokeStyle = '#6b431c';
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(40, 80);
        c.lineTo(70, 30);
        c.lineTo(100, 80);
        c.moveTo(80, 60);
        c.lineTo(104, 24);
        c.lineTo(132, 76);
        c.stroke();
      });
    const m = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 2.9, 16, 4),
        new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, side: THREE.DoubleSide }),
      ),
      p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, 0.22 * Math.sin(p.getX(i) * 1.6));
    m.geometry.computeVertexNormals();
    const k = new Kit();
    for (const s of [-1, 1])
      k.cyl(0.26, 0.26, 3.2, 0xc99a50, { x: s * 1.65 })
        .ball(0.24, C.gold, { x: s * 1.65, y: 1.75, gold: true })
        .ball(0.24, C.gold, { x: s * 1.65, y: -1.75, gold: true });
    g.add(m, k.build());
    return g;
  },
  shield: () => {
    const g = new THREE.Group(),
      s = buildShield();
    s.rotation.z = -0.12;
    g.add(s);
    return g;
  },
  helmet: () => {
    const g = new THREE.Group(),
      h = goldHelmet(true);
    h.rotation.y = -1.0;
    g.add(h);
    return g;
  },
  sword: () => {
    const g = new THREE.Group(),
      s = goldSword();
    s.rotation.z = -0.75;
    g.add(s);
    return g;
  },
};
export function balloonKit(k) {
  const T = 0xe8d6a8;
  k.ball(1.75, T, { y: 1.0, sy: 0.95 });
  for (let i = 0; i < 8; i++) k.add(new THREE.TorusGeometry(1.77, 0.05, 6, 30), C.black, { y: 1.0, ry: (i * Math.PI) / 8, sy: 0.95 });
  for (const [y, r] of [
    [1.0, 1.78],
    [1.8, 1.52],
    [0.2, 1.55],
  ])
    k.add(new THREE.TorusGeometry(r, 0.05, 6, 36), C.black, { y, rx: 1.571 });
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ])
    k.cyl(0.05, 0.05, 2.3, C.black, { x: x * 0.62, y: -1.35, z: z * 0.62, rz: x * 0.12, rx: z * -0.12 });
  k.cyl(0.85, 0.72, 0.75, C.brown, { y: -2.55, seg: 10 }).cyl(0.92, 0.92, 0.14, 0xd9bd84, { y: -2.15, seg: 10 });
  for (let i = 0; i < 4; i++) k.box(0.32, 0.36, 0.3, C.yellow, { x: 0.86 * Math.sin(i * 1.571), z: 0.86 * Math.cos(i * 1.571), y: -2.55 });
  return flameParts(k.cyl(0.4, 0.3, 0.14, C.yellow, { y: -1.45 }), 0, -1.38, 0, 0.36);
}
export function biplaneKit(k, prop = true) {
  // faces +z
  k.cyl(0.62, 0.62, 0.9, 0xb0b6bc, { rx: 1.571, z: 0.9, seg: 16 })
    .cyl(0.68, 0.68, 0.3, C.yellow, { rx: 1.571, z: 1.25 })
    .box(0.95, 0.9, 1.5, 0xb0b6bc, { z: -0.2 })
    .box(0.6, 0.6, 1.8, 0x8d9296, { z: -1.6 });
  for (const y of [0.95, -0.35]) {
    k.box(5.6, 0.15, 1.1, C.black, { y, z: 0.3 });
    for (let i = -5; i <= 5; i++) k.stud(i * 0.5, y + 0.07, 0.55, i % 5 === 0 ? C.yellow : C.black, {});
    for (const s of [-1, 1]) k.box(0.5, 0.17, 1.12, C.yellow, { x: s * 1.6, y, z: 0.3 });
  }
  for (const s of [-1, 1])
    k.cyl(0.06, 0.06, 1.3, C.yellow, { x: s * 2.1, y: 0.3, z: 0.5 })
      .cyl(0.06, 0.06, 1.3, C.yellow, { x: s * 0.55, y: 0.3, z: 0.5 })
      .cyl(0.32, 0.32, 0.18, C.black, { x: s * 0.7, y: -1.05, z: 0.7, rz: 1.571 })
      .cyl(0.14, 0.14, 0.2, C.white, { x: s * 0.7, y: -1.05, z: 0.7, rz: 1.571 })
      .cyl(0.05, 0.05, 0.8, 0x8d9296, { x: s * 0.6, y: -0.7, z: 0.6 });
  k.box(1.9, 0.12, 0.6, C.black, { y: 0.1, z: -2.3 })
    .slab(
      [
        [-0.4, 0],
        [0.4, 0],
        [0.4, 0.9],
        [0.1, 0.9],
      ],
      0.12,
      C.yellow,
      { y: 0.1, z: -2.3, ry: 1.571 },
    )
    .ball(0.36, C.yellow, { y: 0.7, z: -0.3 })
    .ball(0.4, 0x6b3a1e, { y: 0.85, z: -0.36, sy: 0.7 });
  if (prop) propParts(k);
  return k;
}
const propParts = (k) => {
  for (let i = 0; i < 3; i++)
    k.slab(
      [
        [-0.1, 0],
        [0.1, 0],
        [0.28, 0.9],
        [0.18, 1.5],
        [-0.12, 1.45],
      ],
      0.07,
      0x7a4a26,
      { z: 1.5, rz: i * 2.094 },
    );
  return k.cyl(0.18, 0.12, 0.3, 0x8d9296, { rx: 1.571, z: 1.6 });
};
export const propKit = () => propParts(new Kit());
function lanternKit(k) {
  k.ball(1.35, 0xe8301a, { sy: 0.86 });
  for (let i = 0; i < 6; i++) k.add(new THREE.TorusGeometry(1.37, 0.05, 6, 30), C.gold, { ry: (i * Math.PI) / 6, sy: 0.86, gold: true });
  return k
    .cyl(0.7, 0.8, 0.3, C.gold, { y: 1.15, gold: true })
    .cyl(0.8, 0.7, 0.3, C.gold, { y: -1.15, gold: true })
    .add(new THREE.TorusGeometry(0.3, 0.07, 8, 16), C.gold, { y: 1.55, gold: true })
    .cone(0.32, 1.1, C.red, { y: -1.85 })
    .ball(0.16, C.gold, { y: -1.35, gold: true });
}
export const RIGS = { tygurah, yeti, junchi, sinister, nganpa, emperor: changwu };
export const CAST = {
  tygurah,
  yeti,
  junchi,
  sinister,
  nganpa,
  emperor: changwu,
  johnny,
  johnnyWinter,
  pippin,
  pippinSafari,
  pippinWinter,
  kilroy,
  jinglee,
  sherpa,
  turbanGuard,
  strawGuard,
  statue,
};
// Lord Sinister's revolver, part 30132 in dark grey, for the inside of a hand: its grip fills the hand like any bar. lens = the muzzle.
export function revolver() {
  const g = new Kit().ld('30132', 0x5b6167, new THREE.Matrix4().makeScale(0.05, 0.05, 0.05)).build(),
    lens = new THREE.Object3D();
  lens.position.set(0, 1.12, 1.22);
  g.add(lens);
  g.lens = lens;
  return g;
}
export { GEAR, flameParts, scimitarParts, SNAP };
// Any of them ready to run: legs on hinges and empty hands. Monsters have one-piece legs, so they hop from foot to foot.
export function runner(id) {
  const q = CAST[id]();
  q.step = null;
  if (!q.beast) {
    q.step = runLegs(...q.legs);
    q.root.children[0].visible = false;
    q.root.add(q.step.root);
  }
  for (const a of [q.armL, q.armR]) if (a.held && !a.keeps) a.held.visible = false;
  return q;
}
// A guard on the run: his scimitar in the air. down = 0 to 1, the cut.
export function brandish(q, a, down = 0) {
  q.armR.held.visible = true;
  q.armR.rotation.x = -1.85 + 0.14 * Math.sin(a * 2) + 1.15 * down;
}
// a = how far through the stride, in radians; scared = arms in the air instead of reaching out
export function stride(q, a, scared) {
  const s = Math.sin(a);
  if (q.step) {
    q.step.L.rotation.x = 0.85 * s;
    q.step.R.rotation.x = -0.85 * s;
  }
  for (const [m, k] of [
    [q.armR, 1],
    [q.armL, -1],
  ]) {
    m.rotation.x = scared ? -2.55 + 0.45 * k * Math.sin(a * 2) : -1.55 + 0.22 * k * s;
    m.rotation.z = -k * (scared ? 0.35 : 0.1);
  }
  q.body.rotation.z = (q.beast ? 0.12 : 0.04) * s;
  return s;
}
