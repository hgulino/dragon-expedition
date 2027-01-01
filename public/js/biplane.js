// Lord Sinister's biplane, built part by part after the instructions of set 7417 (steps 1 to 19). It faces +z; 1 = one stud.
import { THREE, Kit, C } from './models.js';
import { part, place } from './ldraw.js';
const LIGHT = 0x9ba19d,
  DARK = 0x6d6e5c,
  BROWN = 0x583927,
  TURN = { 0: [], 90: [0, 0, 1, 0, 1, 0, -1, 0, 0], 180: [-1, 0, 0, 0, 1, 0, 0, 0, -1], 270: [0, 0, -1, 0, 1, 0, 1, 0, 0] };
// part, colour, turned by, and then where (x, down, back), once or more: the coordinates of LDraw, 20 to a stud
const PARTS = [
  ['2445', LIGHT, 90, [0, 0, 0]],
  ['3034', BROWN, 0, [0, 8, -60]],
  ['3710', LIGHT, 0, [0, 8, -90], [0, -8, -90]],
  ['4871', LIGHT, 90, [0, -8, -120]],
  ['3023b', C.yellow, 0, [0, 0, -130]],
  ['3032', C.black, 90, [0, -8, -20]],
  ['3005', C.orange, 0, [10, -24, -110], [-10, -24, -110]],
  ['3829c01', C.yellow, 0, [0, -16, -90]],
  ['4079', BROWN, 0, [0, -16, -20]],
  ['41769a', C.black, 180, [20, -8, 80]],
  ['41770a', C.black, 180, [-20, -8, 80]],
  ['3701', LIGHT, 0, [0, -32, -130]],
  ['3622', LIGHT, 90, [30, -32, -90], [-30, -32, -90]],
  ['43337', LIGHT, 90, [30, -32, -20]],
  ['43337', LIGHT, 270, [-30, -32, -20]],
  ['41767', LIGHT, 180, [20, -32, 60]],
  ['41768', LIGHT, 180, [-20, -32, 60]],
  ['3747b', LIGHT, 180, [0, -32, 110]],
  ['3039', LIGHT, 270, [10, -56, -120]],
  ['3039', LIGHT, 90, [-10, -56, -120]],
  ['4266', C.yellow, 180, [0, -22, -165]],
  // the tail
  ['3022', C.yellow, 0, [0, -40, 100]],
  ['3034', C.black, 0, [0, -40, 140]],
  ['3794a', LIGHT, 0, [0, -48, 90], [0, -48, 110], [0, -48, 130], [0, -48, 150]],
  ['2340', DARK, 0, [0, -120, 160]],
  // the wings and what carries the upper ones
  ['2413', C.black, 270, [110, 0, -60], [130, -96, -100]],
  ['2413', C.black, 90, [-110, 0, -60], [-130, -96, -100]],
  ['2340', DARK, 180, [70, -72, -100], [-70, -72, -100]],
  ['3023b', C.yellow, 90, [70, -80, -100], [-70, -80, -100]],
  ['3034', BROWN, 0, [0, -88, -100]],
  ['3021', C.black, 90, [20, -96, -110], [-20, -96, -110]],
  ['4150', C.yellow, 0, [140, -104, -100], [-140, -104, -100]],
  ['2555', DARK, 0, [10, -104, -110], [-10, -104, -110]],
  ['30141', DARK, 0, [10, -100, -66], [-10, -100, -66]],
  // the wheels
  ['3062b', C.black, 0, [10, 16, -110], [-10, 16, -110]],
  ['4287a', BROWN, 180, [30, 16, -90], [-30, 16, -90]],
  ['30157a', LIGHT, 0, [0, 40, -100]],
  ['42610', LIGHT, 90, [52, 51, -100], [-52, 51, -100]],
  ['51011', C.black, 90, [52, 51, -100], [-52, 51, -100]],
  ['2655', C.yellow, 0, [0, 8, 100]],
  ['3464b', LIGHT, 90, [0, 22, 100]],
];
const S = new THREE.Matrix4().makeScale(0.05, 0.05, 0.05);
export const NOSE = [0, 1.1, 10.3]; // the middle of the propeller
// The plane without its propeller, as one mesh, in the given kit
export function planeKit(k) {
  for (const [n, col, turn, ...where] of PARTS) for (const w of where) k.ld(n, col, S.clone().multiply(place(...w, ...TURN[turn])));
  return k;
}
// The propeller on its axle, with the wheel behind it that fills the cowling. It turns about z; at = where its middle is.
export function propKit(k = new Kit(), at = [0, 0, 0]) {
  const m = new THREE.Matrix4().makeTranslation(...at).multiply(S),
    on = (...w) => m.clone().multiply(place(...w));
  return k
    .ld('15790', BROWN, on(0, 0, 0))
    .ld('3705', C.black, on(0, 0, 27, ...TURN[90]))
    .ld('4185a', LIGHT, on(0, 0, 25))
    .cyl(0.42, 0.42, 0.5, LIGHT, { x: at[0], y: at[1], z: at[2] - 0.75, rx: Math.PI / 2 })
    .cyl(0.4, 0.4, 0.16, C.black, { x: at[0], y: at[1], z: at[2] + 0.58, rx: Math.PI / 2 });
}
const glass = () =>
  new THREE.MeshStandardMaterial({
    color: 0xe6f4fa,
    roughness: 0.04,
    transparent: true,
    opacity: 0.3,
    envMapIntensity: 1.6,
    depthWrite: false,
  });
// The whole plane: .spin is the propeller; who = the figure that sits at the wheel (a runner)
export function biplane(who) {
  const g = new THREE.Group(),
    spin = propKit().build(),
    pane = new THREE.Group();
  for (const e of part('30010')) pane.add(new THREE.Mesh(e.g.clone().applyMatrix4(S.clone().multiply(place(0, -80, -110))), glass()));
  spin.position.set(...NOSE);
  g.add(planeKit(new Kit()).build(), spin, pane);
  // what you see of the blades while they turn fast
  const haze = new THREE.Mesh(
    new THREE.RingGeometry(0.5, 4.55, 40),
    new THREE.MeshStandardMaterial({
      color: 0x7a5238,
      roughness: 0.6,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  haze.position.set(...NOSE);
  haze.visible = false;
  g.add(haze);
  // a = how far the propeller has turned, fast = 0 to 1
  g.whirl = (a, fast = 0) => {
    spin.rotation.z = a;
    haze.material.opacity = 0.34 * fast;
    haze.visible = fast > 0.02;
  };
  Object.assign(g, { spin, pane });
  if (who) {
    who.root.position.set(0, -0.1, 0.62);
    who.step.L.rotation.x = who.step.R.rotation.x = -1.5;
    for (const a of [who.armL, who.armR]) a.rotation.x = -1.15;
    g.add(who.root);
    g.pilot = who;
  }
  return g;
}
