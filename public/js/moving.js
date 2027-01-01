// Takes one of the models from the scene editor apart again, so that pieces of it can move. The file with every part of it (<id>.raw) says which
// face belongs to which part; the finished model (<id>.bin) says how much light each corner gets, so it looks the same as when it stands still.
import { THREE, print, canvasTexture } from './models.js';
import { archPrint } from './prints.js';
import { expand, cutUp } from './bake.js';
import { MATERIAL } from './builds.js';

const HIDDEN = 0.5, // the light on faces that nobody could see while the model was whole
  linear = Float32Array.from({ length: 256 }, (_, i) => new THREE.Color().setRGB(i / 255, 0, 0, THREE.SRGBColorSpace).r);

// The set of the Jungle, 7411 Tygurah's Roar. Which piece a part belongs to, by its LDraw number and where it stands, measured from the
// green baseplate. x: along the bridge, towards the arch. null: it never moves.
const SLIDE = new Set(['3020', '4510', '4162', '3176', '2431', '3068b', '4085c', '30374', '4589']);
function roar(list) {
  const base = list.find((q) => q.p === '3865.dat')?.m;
  if (!base || base[3] < 0.99 || base[7] < 0.99) return null; // built facing another way: it stays as it is
  const planks = [],
    bushes = [];
  const of = list.map(({ p, m }, i) => {
    const n = p.replace('.dat', ''),
      x = m[0] - base[0],
      up = base[1] - m[1];
    if (n === '30153') return 'gem';
    if (n === '6126a') return m[2] > base[2] ? 'fireFar' : 'fireNear';
    if (n === '30239') return (bushes.push([m[2], i]), 'bush');
    if (n === '2431' && up > 108) return (planks.push([x, i]), 'plank');
    if (SLIDE.has(n) && ((up > 80 && up < 106) || (x < -140 && up > 80 && up < 180 && n !== '3176'))) return 'drawer'; // the frame that holds the floor up slides out, with the torches on it
    return null;
  });
  planks.sort((a, b) => b[0] - a[0]).forEach(([, i], k) => (of[i] = 'plank' + k)); // plank 0 is the one next to the arch
  bushes.sort((a, b) => a[0] - b[0]).forEach(([, i], k) => (of[i] = k ? 'bushFar' : 'bushNear'));
  if (planks.length < 4 || bushes.length !== 2 || !of.includes('gem') || !of.includes('drawer')) return null;
  const at = {}; // where the first part of each piece stands
  of.forEach((name, i) => (at[name] ||= list[i].m));
  return { of, base, planks: planks.length, at };
}
// The set of the Yeti, 7412 Yeti's Hideout: the ice wall with everything that hangs on it, which is a door on a hinge brick (3831 turns with it, 3830
// stays), and the drawer whose string pulls it open.
const ON_WALL = new Set(['6083', '3831', '3004', '3040b', '3040', '6141', '4085c', '30374', '3647', '572a']),
  IN_DRAWER = new Set(['3020', '6141', '3023b', '3023', '4865a', '30236', '3048b', '572a']);
function hideout(list) {
  const base = list.find((q) => q.p === '3865.dat')?.m,
    wall = list.find((q) => q.p === '6083.dat')?.m,
    knob = list.find((q) => q.p === '30236.dat')?.m;
  if (!base || !wall || !knob || base[3] < 0.99 || base[7] < 0.99) return null;
  const of = list.map(({ p, m }) => {
    const n = p.replace('.dat', ''),
      up = base[1] - m[1],
      z = m[2] - base[2],
      near = (q, r) => Math.abs(m[0] - q[0]) <= r;
    if (n === '30153') return 'gem';
    if (n === '4495a') return 'flag';
    if (/rope/.test(n)) return 'string';
    if (IN_DRAWER.has(n) && near(knob, 12) && up > 14 && up < 82 && z > -14 && z < 54) return 'drawer';
    if (ON_WALL.has(n) && near(wall, 82) && up > 30 && up < 190 && z < 12) return 'wall';
    if (n === '30374' && up > 190) return 'icicle';
    return null;
  });
  if (!['gem', 'drawer', 'wall'].every((k) => of.includes(k))) return null;
  const at = {};
  of.forEach((name, i) => (at[name] ||= list[i].m));
  return { of, base, at };
}
// The set of Jun-Chi, 7413 Passage of Jun-Chi: everything that is built on the turntable goes round on it (part 3680c01, whose top half turns on its
// bottom half). The gate stands round it and stays. The torch at the left end of the wall is on a click hinge, and can tip over.
function passage(list) {
  const base = list.find((q) => q.p === '3865.dat')?.m,
    table = list.find((q) => q.p === '3680c01.dat')?.m;
  if (!base || !table || base[3] < 0.99 || base[7] < 0.99 || Math.hypot(table[0] - base[0], table[2] - base[2]) > 1) return null;
  const of = list.map(({ p, m }) => {
    const n = p.replace('.dat', ''),
      x = m[0] - base[0],
      up = base[1] - m[1],
      far = Math.hypot(x, m[2] - base[2]);
    if (far > 93 || up < 12) return null; // the gate begins just outside that
    if (n === '30153') return 'gem';
    if (n === '4589') return 'cone';
    if (n === '6126a') return x < 0 ? 'fireL' : 'fireR';
    if (x < 0 && (n === '30553' || n === '6587')) return 'torch';
    return up < 200 || n === '43899' ? 'turn' : null;
  });
  if (!['gem', 'cone', 'fireL', 'fireR', 'torch', 'turn'].every((k) => of.includes(k))) return null;
  const at = {};
  of.forEach((name, i) => (at[name] ||= list[i].m));
  at.turn = table;
  return { of, base, at };
}
// The set of Mount Everest, 7417 Temple of Mount Everest, from its white baseplate. The bridge lies on two pins, and a third one at its left end keeps
// it from rolling over. The doors, held shut by a bar; behind them a pair of axes on an axle under the roof, and a flap in the floor that throws
// whoever steps on it out again. Under the floor a wall of ice that slides aside, and behind it the sword, between two flames.
function temple(list) {
  const base = list.find((q) => q.p === '3857.dat')?.m,
    wall = list.find((q) => q.p === '6083.dat' && q.m[0] - (base?.[0] ?? 0) > 200)?.m;
  if (!base || !wall || base[3] < 0.99 || base[7] < 0.99) return null;
  const flags = [],
    fires = [];
  const of = list.map(({ p, m }, i) => {
    const n = p.replace('.dat', ''),
      x = m[0] - base[0],
      up = base[1] - m[1],
      z = m[2] - base[2],
      near = (a, b, r = 12) => Math.hypot(x - a, up - b) < r;
    if (n === '30153') return 'gem';
    if (n === '59') return 'sword';
    if (n === '4495a') return (flags.push([x, i]), 'flag');
    if (n === '6126a') return (fires.push([up, x, z, i]), 'fire');
    if (n === '30284') return 'shoes';
    if (/^6636p/.test(n)) return 'bar';
    if (n === '2549' || (n === '3701' && x > -280 && x < 40)) return 'bridge';
    if (x < -260 && up > 140 && up < 170 && (n === '4519' || n === '4589')) return 'pin';
    if (x > 85 && x < 125 && up > 200 && ['30223', '3710', '2540'].includes(n)) return z < (n === '30223' ? 60 : 59) ? 'doorN' : 'doorF';
    if (x > 165 && up > 335 && ['4438', '6538b', '6553', '3708', '32039', '3849', '3713'].includes(n)) return 'axes';
    if (n === '30042' || (n === '3020' && up > 170) || (n === '3068b' && up > 180)) return 'flap';
    if (x > 200 && x < 240 && up > 120 && up < 165 && ['3941', '44294', '2736', '32039'].includes(n)) return 'crank';
    if (
      z < -40 &&
      up > 20 &&
      up < 185 &&
      (i === list.indexOf(wall) || ['6083', '3004', '3005', '3040b'].includes(n)) &&
      x > 130 &&
      !near(310, 24)
    )
      return 'wall';
    return null;
  });
  flags.sort((a, b) => a[0] - b[0]).forEach(([, i], k) => (of[i] = 'flag' + k)); // 0 is the one on the mast
  // 0 and 1 stand beside the sword, 2 and 3 on the skulls outside
  fires.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]).forEach(([, , , i], k) => (of[i] = 'fire' + k));
  if (!['gem', 'sword', 'bar', 'bridge', 'pin', 'doorN', 'doorF', 'axes', 'flap', 'wall', 'fire3'].every((k) => of.includes(k)))
    return null;
  const at = {};
  of.forEach((name, i) => (at[name] ||= list[i].m));
  return { of, base, at };
}
const PLANS = { jungle: roar, yeti: hideout, junchi: passage, everest: temple };

// raw, bin: the two files of a model. Gives { box, piece: { name: a group for each piece }, where: { name: its place },
// at(x, up, z): a point measured from the baseplate }, or null if this is no model with moving pieces.
export function takeApart(raw, bin, place = 'jungle') {
  const E = expand(raw),
    plan = PLANS[place](E.list);
  if (!plan) return null;
  // the light, by corner
  const [n] = new Uint32Array(bin, 0, 4),
    scale = new Float32Array(bin, 16, 1)[0],
    P = new Int16Array(bin, 32, n * 4),
    C = new Uint16Array(bin, 32 + n * 8, n * 4),
    N = new Int8Array(bin, 32 + n * 16, n * 4),
    light = new Map(),
    q15 = (v) => Math.round((v / scale) * 32767);
  for (let i = 0; i < n * 4; i += 4) light.set(`${P[i]},${P[i + 1]},${P[i + 2]},${N[i]},${N[i + 1]},${N[i + 2]}`, i);
  const box = new THREE.Group(),
    piece = {},
    kinds = [0, E.count[0], E.count[0] + E.count[1], E.faces],
    made = {}; // piece -> for each kind of plastic { pos, nor, col, idx, ids }
  const corner = (g, v, c) => {
    const L = Math.hypot(v[3], v[4], v[5]) || 1,
      nx = Math.round((v[3] / L) * 127),
      ny = Math.round((v[4] / L) * 127),
      nz = Math.round((v[5] / L) * 127),
      place = `${q15(v[0])},${q15(v[1])},${q15(v[2])},${nx},${ny},${nz}`,
      key = `${place},${c}`;
    let id = g.ids.get(key);
    if (id !== undefined) return id;
    g.ids.set(key, (id = g.ids.size));
    const rgb = [E.col[c], E.col[c + 1], E.col[c + 2]].map((k) => linear[k]),
      top = rgb.indexOf(Math.max(...rgb)),
      o = light.get(place),
      lit = o === undefined ? HIDDEN : Math.min(1, C[o + top] / 65535 / (rgb[top] || 1));
    g.pos.push(v[0], v[1], v[2]);
    g.nor.push(nx, ny, nz);
    g.col.push(...rgb.map((k) => Math.round(65535 * k * lit)), E.col[c + 3] * 257);
    return id;
  };
  const shades = new Map(); // one number for each colour, so corners of the same colour are shared
  for (let kind = 0; kind < 3; kind++)
    for (let f = kinds[kind]; f < kinds[kind + 1]; f++) {
      const name = plan.of[E.part[f]] || 'still',
        g = ((made[name] ||= [])[kind] ||= { pos: [], nor: [], col: [], idx: [], ids: new Map() }),
        k = f * 4,
        paint = (E.col[k] << 16) | (E.col[k + 1] << 8) | E.col[k + 2];
      if (!shades.has(paint)) shades.set(paint, k);
      const c = shades.get(paint),
        v = [0, 1, 2].map((i) => {
          const o = f * 9 + i * 3;
          return [E.pos[o], E.pos[o + 1], E.pos[o + 2], E.nor[o] / 127, E.nor[o + 1] / 127, E.nor[o + 2] / 127];
        });
      cutUp((...three) => g.idx.push(...three.map((w) => corner(g, w, c))), ...v);
    }
  for (const [name, list] of Object.entries(made)) {
    const o = (piece[name] = new THREE.Group());
    list.forEach((g, kind) => {
      const s = new THREE.BufferGeometry();
      s.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(g.pos), 3));
      s.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(g.nor), 3, true));
      s.setAttribute('color', new THREE.BufferAttribute(Uint16Array.from(g.col), 4, true));
      s.setIndex(g.idx);
      const m = new THREE.Mesh(s, MATERIAL[kind]);
      m.receiveShadow = true;
      m.castShadow = /^(plank|bush|wall|drawer|flag|icicle|turn|torch|cone|bridge|pin|door|bar|axes|flap|sword|shoes)/.test(name);
      o.add(m);
    });
    box.add(o);
  }
  // the arch wears its print (part 4088, which the library only has blank): on the side towards the bridge
  const arch = E.list.find((q) => q.p === '4088.dat');
  if (arch) {
    const [x, y, z, a, b, d, g, h, i, j, k, l] = arch.m,
      o = new THREE.Mesh(
        new THREE.PlaneGeometry(4, 2.4).translate(0, -1.2, 0.507),
        print(
          canvasTexture(1280, 768, (c) => {
            archPrint(c, 1280);
          }),
        ),
      );
    o.receiveShadow = true;
    o.applyMatrix4(new THREE.Matrix4().set(a, -b, -d, 0, -g, h, i, 0, -j, k, l, 0, 0, 0, 0, 1).setPosition(E.at(x, y, z)));
    box.add(o);
  }
  const [bx, by, bz] = plan.base;
  const where = Object.fromEntries(Object.entries(plan.at).map(([k, m]) => [k, E.at(m[0], m[1], m[2])]));
  // which way a piece was turned in the model, for one that somebody is going to hold
  const turned = Object.fromEntries(
    Object.entries(plan.at).map(([k, [, , , a, b, d, g, h, i, j, l, n]]) => [
      k,
      new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().set(a, -b, -d, 0, -g, h, i, 0, -j, l, n, 0, 0, 0, 0, 1)),
    ]),
  );
  return { box, piece, where, turned, planks: plan.planks, at: (x, up, z) => E.at(bx + x, by - up, bz + z) };
}
// Lets a piece turn about a point of its own
export function hinge(o, p) {
  o.position.copy(p);
  for (const m of o.children) m.geometry.translate(-p.x, -p.y, -p.z);
  o.userData.home = p.clone();
  return o;
}
