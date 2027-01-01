// The way out of Mount Everest: for the bonus Dr. Kilroy picks everybody up with the Aero Nomad (set 7415). The mountains are flat paintings
// (public/art/flight) that slide past each other at different speeds, all drawn at once by one shader, so this costs a tablet next to nothing.
// The only real models are the basket, the burner and whoever is aboard.
import { THREE, Kit, C } from './models.js';
import { T, asset } from './core.js';
import { CAST, runner } from './cast.js';
import { biplane } from './biplane.js';
import { sfx } from './audio.js';
import { brickFlame, FRAME12 } from './flame.js';
import { clamp, rng, canvas } from './util.js';

const LAYERS = ['sky', 'far', 'mid', 'near', 'crag', 'cloud'];
let art = null;
export const loadFlight = () =>
  (art ||= Promise.all(
    LAYERS.map(async (n) => {
      const t = await new THREE.TextureLoader().loadAsync(asset(`/art/flight/${n}.webp`));
      t.wrapS = THREE.RepeatWrapping;
      t.premultiplyAlpha = true;
      return t;
    }),
  ).catch(() => (art = null)));

// Sizes are in shares of the picture: one unit is about as wide as what fits between Kilroy and the edge of a tablet.
const painting = () =>
  new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    fog: false,
    uniforms: {
      ...Object.fromEntries(LAYERS.map((n) => [n, { value: null }])),
      size: { value: new THREE.Vector4(2, 1, 1, 0) }, // width and height of the picture, how much more is drawn below it, roll
      go: { value: 0 },
      up: { value: 0 },
      sway: { value: 0 },
      lit: { value: 1 },
    },
    vertexShader:
      'varying vec2 u; void main(){ u = vec2(position.x * .5 + .5, .5 - position.y * .5); gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: `varying vec2 u; uniform vec4 size; uniform float go,up,sway,lit; uniform sampler2D sky,far,mid,near,crag,cloud;
      // one painting: its scale, where its top edge is, how far it has slid. Below its lower edge the last row goes on.
      vec4 lay(sampler2D t, vec2 p, vec2 wh, float k, float top, float x){ vec2 q = vec2((p.x + x) / (wh.x * k), (p.y - top) / (wh.y * k)); if(q.y < .001) return vec4(0.); return texture2D(t, vec2(q.x, 1. - min(q.y, .998))); }
      vec4 puff(vec2 p, float k, float top, float x){ vec2 q = vec2((p.x + x) / (2.048 * k), (p.y - top) / (.36 * k)); if(q.y < .002 || q.y > .998) return vec4(0.); return texture2D(cloud, vec2(q.x, 1. - q.y)); }
      void over(inout vec3 c, vec4 a, float k){ c = c * (1. - a.a * k) + a.rgb * k; }
      void main(){
        vec2 p = vec2((u.x - .5) * size.x, u.y * size.y * size.z), o = vec2(0., .45);
        float s = sin(size.w), n = cos(size.w); p = mat2(n, s, -s, n) * (p - o) + o; p.x += sway;
        vec3 c = texture2D(sky, vec2(p.x / 1.7 + go * .003, 1. - clamp((p.y + .06) / .72, 0., .99))).rgb;
        over(c, lay(far, p, vec2(2.56,.741), .75, .055 + up * .02, 1.32 + go * .005), 1.);
        over(c, puff(p, 1.05, .30 + up * .05, .4 + go * .011), .95);
        over(c, lay(mid, p, vec2(2.56,1.039), .8, .035 + up * .09, 2.62 + go * .011), 1.);
        over(c, puff(p, 1.3, .46 + up * .16, 1.3 + go * .021), .9);
        over(c, lay(near, p, vec2(2.56,.707), .85, .34 + up * .26, .35 + go * .024), 1.);
        over(c, puff(p, 1.7, .62 + up * .38, 2.1 + go * .04), .75);
        over(c, lay(crag, p, vec2(2.56,.667), .95, .47 + up * .5, 1.1 + go * .055), 1.);
        over(c, puff(p, 2.6, .30 + .5 * fract(go * .004) + up * .3, go * .11), .5);
        gl_FragColor = vec4(c * lit, 1.);
      }`,
  });

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const CRAFT = 0.8; // the basket, compared with the people in it
const TAN = 0xd8bb7c,
  SKIN = 0xe2d2a8,
  FLOOR = 0x5c1614,
  BURNER = 11,
  LADDER = [4.45, -0.45, 3], // where the foot of each ladder stands (from the middle, height) and how far it leans out (degrees)
  RIG = 4, // the same for the rigging
  JOINT = [LADDER[0] + 7.2 * Math.sin((LADDER[2] * Math.PI) / 180), LADDER[1] + 7.2 * Math.cos((LADDER[2] * Math.PI) / 180)],
  BAG = JOINT[1] + 15 * Math.cos((RIG * Math.PI) / 180) - 0.2; // the middle of the balloon, at the upper end of the rigging
// Built after the instructions of set 7415. Four ladders (part 6020) stand around a round railing. Their clips hold the lowest bar of the
// rigging (6057), which goes on up at a slight angle to the widest place of the balloon.
function basket() {
  const k = new Kit(),
    LD = 1 / 20,
    put = (name, col, m) => k.ld(name, col, m);
  for (let i = 0; i < 4; i++) {
    const at = Math.PI / 4 + (i * Math.PI) / 2,
      out = V(Math.sin(at), 0, Math.cos(at)),
      wide = V(Math.cos(at), 0, -Math.sin(at)),
      girder = (name, lean, bar) => {
        const r = (lean * Math.PI) / 180,
          up = out.clone().multiplyScalar(Math.sin(r)).setY(Math.cos(r)),
          m = new THREE.Matrix4()
            .makeBasis(wide, up.clone().cross(wide), up)
            .multiply(new THREE.Matrix4().makeScale(LD, LD, LD))
            .multiply(name === '6057' ? new THREE.Matrix4().makeRotationY(Math.PI) : new THREE.Matrix4())
            .multiply(new THREE.Matrix4().makeTranslation(0, 0, -bar));
        put(name, C.black, m.premultiply(new THREE.Matrix4().makeTranslation(out.x * JOINT[0], JOINT[1], out.z * JOINT[0])));
      };
    girder('6020', LADDER[2], 0);
    girder('6057', RIG, 150);
    // the railing, a red plate on it behind every ladder, and the small yellow barrels hanging outside
    put(
      '30056',
      TAN,
      new THREE.Matrix4()
        .makeRotationY((i * Math.PI) / 2)
        .multiply(new THREE.Matrix4().makeScale(LD, LD, LD))
        .setPosition(0, 2.4, 0),
    );
    k.box(1.9, 0.4, 0.9, C.red, { x: out.x * 3.5, y: 2.6, z: out.z * 3.5, ry: at });
    for (const n of [-0.45, 0.45]) k.stud(out.x * 3.5 + wide.x * n, 2.8, out.z * 3.5 + wide.z * n, C.red);
    const [bx, bz] = [Math.sin(at - 0.52) * 4.35, Math.cos(at - 0.52) * 4.35];
    k.box(0.9, 0.36, 0.9, C.yellow, { x: bx, y: 2.0, z: bz, ry: at - 0.52 })
      .cyl(0.44, 0.44, 0.62, C.yellow, { x: bx, y: 1.48, z: bz })
      .cyl(0.44, 0.34, 0.22, C.yellow, { x: bx, y: 1.07, z: bz });
  }
  k.cyl(4, 4, 0.4, FLOOR, { y: -0.2, seg: 32 }).box(9, 0.4, 2, 0x4a5058, { y: -0.6 }).box(2, 0.4, 9, 0x4a5058, { y: -0.6 });
  // the red fuel tank with its gauge and black wheel
  k.cyl(0.95, 0.95, 2.6, C.red, { x: 2.1, y: 1.4, z: -1.2, seg: 24 })
    .add(new THREE.SphereGeometry(0.95, 24, 10, 0, 7, 0, Math.PI / 2), C.red, { x: 2.1, y: 2.7, z: -1.2, sy: 0.9 })
    .cyl(0.32, 0.32, 0.5, 0x9ba1a6, { x: 2.1, y: 3.7, z: -1.2 })
    .add(new THREE.TorusGeometry(0.62, 0.1, 6, 20), C.black, { x: 2.1, y: 4.0, z: -1.2, rx: Math.PI / 2 })
    .box(1.3, 0.12, 0.14, C.black, { x: 2.1, y: 4.0, z: -1.2 })
    .cyl(0.42, 0.42, 0.14, C.white, { x: 1.75, y: 2.5, z: -0.24, rx: Math.PI / 2 - 0.1, seg: 16 })
    .box(0.09, 0.36, 0.05, C.red, { x: 1.78, y: 2.56, z: -0.15, rz: -0.6 });
  // the burner: a yellow plate hanging from the balloon on a black axle, with a white hose down to the basket
  k.cyl(0.24, 0.24, BAG - 4.8 - BURNER, C.black, { y: (BAG - 4.8 + BURNER) / 2, seg: 10 })
    .cyl(2.0, 2.0, 0.3, C.yellow, { y: BURNER, seg: 32 })
    .add(new THREE.TorusGeometry(1.92, 0.12, 8, 32), C.yellow, { y: BURNER + 0.16, rx: Math.PI / 2 })
    .cyl(0.6, 0.38, 1.0, C.yellow, { y: BURNER - 0.62 })
    .cyl(0.42, 0.42, 0.5, C.white, { y: BURNER - 1.3 });
  for (let i = 0; i < 4; i++)
    k.cyl(0.4, 0.4, 0.3, 0x9ba1a6, { x: Math.sin(i * 1.571 + 0.785) * 1.25, y: BURNER + 0.28, z: Math.cos(i * 1.571 + 0.785) * 1.25 });
  const hose = new THREE.CatmullRomCurve3([
    V(0, BURNER - 1.5, 0),
    V(0.15, BURNER - 2.1, 0.1),
    V(0.9, BURNER - 2.5, -0.1),
    V(1.45, BURNER - 3.5, -0.5),
    V(1.9, 5.4, -1.0),
    V(2.1, 3.9, -1.2),
  ]);
  k.add(new THREE.TubeGeometry(hose, 30, 0.13, 8), 0xf0f0ec);
  const g = k.build();
  g.children.forEach((m) => (m.castShadow = false));
  return g;
}
// The balloon: two octagonal canopies (part 2598), one on top of the other, and the knotted net of the set thrown over the upper one: a
// square cloth whose four corners hang down and are tied with yellow cords. The net is part of the material, so it follows the plastic.
export function aeroBalloon() {
  const g = new THREE.Group(),
    k = new Kit(),
    LD = 1 / 20,
    S = new THREE.Matrix4().makeScale(LD, LD, LD);
  k.ld('2598', SKIN, S.clone().setPosition(0, 4.8, 0));
  k.ld('2598', SKIN, new THREE.Matrix4().makeRotationX(Math.PI).multiply(S).setPosition(0, -4.8, 0));
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.38,
    envMapIntensity: 0.6,
    emissive: 0xff7a1a,
    emissiveIntensity: 0,
  });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vNet;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvNet = position;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vNet;
        const float CELLS = 6.5;
        // x: rope here (0 to 1), y: how near the middle of it
        vec2 rope(vec2 q, float w, float soft){
          vec2 a = abs(q), f = abs(q - floor(q + .5));
          float aa = max(fwidth(q.x), fwidth(q.y)) * .8 + soft, d = min(a.x > CELLS + .3 ? 9. : f.x + step(CELLS + .5, a.y) * 9., a.y > CELLS + .3 ? 9. : f.y + step(CELLS + .5, a.x) * 9.);
          float k = max(a.x, a.y) > CELLS ? 9. : length(f) - w * 1.1;
          d = min(d, max(0., k));
          return vec2(1. - smoothstep(w - aa, w + aa, d), 1. - clamp(d / w, 0., 1.));
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float isRope = 0.;
        if(vNet.y > -.6){
          vec3 n = normalize(vNet + vec3(1e-4, 0., 1e-4));
          vec2 q = normalize(n.xz) * acos(clamp(n.y, -1., 1.)) / .19;
          diffuseColor.rgb *= 1. - .45 * rope(q + vec2(.05, -.13), .1, .09).x;
          vec2 r = rope(q, .085, 0.);
          isRope = r.x;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012, .012, .014) + .05 * r.y * r.y, r.x);
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .85, isRope);',
      );
  };
  const [geo] = k.geometries(),
    m = new THREE.Mesh(geo, mat),
    c = new Kit();
  c.add(new THREE.CylinderGeometry(4.75, 4.75, 1.9, 8, 1, true), 0xb8a478, { ry: Math.PI / 8 }); // closes the notches in the two rims
  // the corners of the net, tied at the four sides, and the cords that run from there to the axle
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2,
      p = (r, y, t = 0) => V(Math.sin(a) * r + Math.cos(a) * t, y, Math.cos(a) * r - Math.sin(a) * t);
    c.cyl(0.2, 0.2, 0.34, C.yellow, { x: p(5.12, 0).x, y: 0.35, z: p(5.12, 0).z });
    for (const t of [-0.13, 0.13]) {
      const w = [p(5.12, 0.4, t), p(5.12, -1.3, t * 2), p(4.05, -3.2, t * 2.2), p(1.3, -4.9, t)];
      c.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(w, false, 'catmullrom', 0.2), 18, 0.075, 6), 0xf2b61c);
    }
  }
  g.add(m, c.build());
  g.traverse((o) => (o.castShadow = false));
  g.skin = m;
  return g;
}
// All of the Aero Nomad as it looks from outside, with its fire on. who: everybody in the basket
export function nomad(...who) {
  const g = new THREE.Group(),
    bag = aeroBalloon(),
    fire = brickFlame(0);
  bag.position.y = BAG;
  bag.rotation.y = 0.12;
  fire.position.y = BURNER + 0.35;
  fire.scale.multiplyScalar(1.7);
  g.add(basket(), bag, fire);
  who.forEach((q, i) => {
    q.root.position.set(-0.4 + 2.2 * i, 0, 1.2);
    q.root.scale.setScalar(1 / CRAFT);
    g.add(q.root);
  });
  g.scale.setScalar(CRAFT);
  g.fire = fire;
  return g;
}
// The dark red propeller behind the basket that pushes them along
function propeller() {
  const box = new THREE.Group(),
    k = new Kit(),
    p = new Kit();
  k.box(1.0, 1.5, 1.2, 0x4a5058, { z: -0.9 })
    .cyl(0.42, 0.42, 1.2, 0x9ba1a6, { z: -0.2, rx: Math.PI / 2 })
    .cyl(0.4, 0.4, 2.3, 0x9ba1a6, { z: -0.9 });
  p.ld('15790', 0x4e140c, new THREE.Matrix4().makeScale(1 / 20, 1 / 20, 1 / 20));
  const spin = p.build();
  spin.position.z = 0.6;
  box.add(k.build(), spin);
  box.spin = spin;
  return box;
}
// The tool box of the set, swinging on its line: dark red, a red handle, pickaxe, shovel and spanner sticking out.
function crate() {
  const hook = new THREE.Group(),
    k = new Kit(),
    x = 4.4;
  k.add(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([V(0, 0, 0), V(0.9, -0.12, 0), V(2.1, -0.1, 0), V(3.0, 0.3, 0), V(3.6, 0.6, 0)]),
      24,
      0.075,
      6,
    ),
    0x23262b,
  );
  k.box(2.4, 1.15, 1.4, 0x5c1614, { x, y: -0.1 })
    .box(2.48, 0.14, 1.48, 0x74201c, { x, y: 0.42 })
    .box(0.2, 0.9, 0.9, C.red, { x: x - 0.75, y: 0.85, rz: 0.1 })
    .box(0.2, 0.9, 0.9, C.red, { x: x + 0.15, y: 0.85, rz: -0.1 })
    .cyl(0.13, 0.13, 1.0, C.red, { x: x - 0.3, y: 1.25, rz: Math.PI / 2 })
    .cyl(0.09, 0.09, 1.7, 0x6a3a1c, { x: x + 0.75, y: 0.95, z: 0.3, rz: -0.35 })
    .add(new THREE.TorusGeometry(0.75, 0.09, 6, 12, 1.5), 0x9ba1a6, { x: x + 0.78, y: 1.05, z: 0.3, rz: 0.47 })
    .cyl(0.1, 0.1, 1.5, 0x9ba1a6, { x: x + 0.4, y: 0.95, z: -0.35, rz: -0.15 })
    .cyl(0.28, 0.28, 0.16, 0x9ba1a6, { x: x + 0.51, y: 1.65, z: -0.35, rx: Math.PI / 2 });
  hook.add(k.build());
  return hook;
}

// Lord Sinister in his biplane, as in the comic of the set's instructions, with its noise written behind it
function raider() {
  const box = new THREE.Group(),
    model = biplane(runner('pilot')),
    say = noise('VROOOOM!', '#ff5a3a', '#c8100c'),
    bang = noise('SPLUUUFF!', '#d8f4ff', '#2a62d8'),
    snow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), transparent: true, depthWrite: false, fog: false }));
  box.add(model, say, snow, bang);
  box.visible = false;
  model.traverse((m) => (m.castShadow = false));
  Object.assign(box, { model, say, bang, snow });
  return box;
}
// A noise written the way the comic writes it
function noise(text, top, low) {
  const c = canvas(512, 144),
    g = c.getContext('2d'),
    G = g.createLinearGradient(0, 30, 0, 118);
  G.addColorStop(0, top);
  G.addColorStop(0.8, low);
  g.font = '92px Ad, Impact, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 16;
  g.strokeStyle = '#0c0406';
  g.fillStyle = G;
  g.strokeText(text, 256, 76, 480);
  g.fillText(text, 256, 76, 480);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false }));
}

// Takes the place of the scenery (see buildScene in scenes.js). fly() is called every frame once the villain's stand-in has his pose.
export function buildFlight(R) {
  const group = new THREE.Group(),
    back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), painting()),
    craft = new THREE.Group(),
    bag = aeroBalloon(),
    prop = propeller(),
    plane = raider(),
    box = crate(),
    fires = [],
    U = back.material.uniforms,
    r = rng(12);
  back.frustumCulled = false;
  back.renderOrder = -30;
  back.visible = false;
  loadFlight().then((l) => {
    if (!l) return;
    LAYERS.forEach((n, i) => (U[n].value = l[i]));
    back.visible = true;
  });
  craft.add(basket(), bag, box, prop);
  bag.position.y = BAG;
  bag.rotation.y = 0.12;
  box.position.set(4.9, 4.6, -0.4);
  prop.position.set(6.1, 9.6, -2.6);
  prop.rotation.set(0, 0.95, 0);
  for (let i = 0; i < 6; i++) {
    const f = brickFlame(i);
    const a = i * 1.571 + 0.785,
      r = i < 4 ? 1.25 : 0.55;
    f.position.set(Math.sin(a) * r, BURNER + 0.35, Math.cos(a) * r);
    f.home = f.scale.x * 1.5;
    craft.add(f);
    fires.push(f);
  }
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowMap(),
      color: 0xff9a3a,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      fog: false,
    }),
  );
  glow.position.set(0, BURNER + 2, 0.4);
  craft.add(glow);
  // Johnny Thunder keeps watch beside him
  const mate = CAST[R.skins.explorer]();
  mate.root.scale.setScalar(1.12);
  mate.root.position.set(-2.1, 0, -0.5);
  mate.root.rotation.y = -0.25;
  craft.add(mate.root);
  // the cord he pulls to feed the flame
  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 1, 6),
    new THREE.MeshStandardMaterial({ color: 0xf0dca0, roughness: 0.7 }),
  );
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), new THREE.MeshStandardMaterial({ color: 0xc4161c, roughness: 0.3 }));
  craft.add(cord, knob);
  group.add(back, plane, craft);
  // The jackpot signs hang behind the basket: this layer is drawn a second time, over them (cutout in stage.js)
  craft.traverse((m) => m.layers.enable(1));

  const out = {
    group,
    flames: [],
    lanterns: [],
    movers: [],
    hide: [],
    craft,
    burn: 0,
    tug: 0,
    up: 0,
    go: r() * 40,
    roll: 0,
    next: 0,
    pass: 1,
  };
  // One pull on the cord. n: how hard
  out.pull = (n = 1) => {
    out.burn = Math.max(out.burn, n);
    out.tug = 1;
  };
  // The end of the comic: he comes round once more and buries himself in the snow.
  out.crash = () => {
    if (out.sunk) return;
    out.sunk = true;
    out.pass = 0;
    out.way = 1;
    sfx('buzz');
  };
  out.fly = (S, dt) => {
    const t = S.time,
      v = S.villain,
      sway = T('flight.sway'),
      gust = S.gust || 1;
    out.burn *= Math.exp(-dt * 1.15);
    out.tug *= Math.exp(-dt * 2.6);
    out.go += dt * T('flight.speed') * (0.7 + 0.5 * gust);
    // up and away: fast at first, then slower; every pull lifts them a little, and between pulls they sink again
    out.up += ((S.frame ? 0.55 + 0.45 * Math.min(1, out.burn) : 0.5) - out.up) * Math.min(1, dt * 0.32);
    out.roll = sway * (0.034 * Math.sin(t * 0.62) + 0.016 * Math.sin(t * 1.07 + 2));
    const w = S.w || 1,
      h = S.h || 1,
      unit = Math.sqrt(w * h) * 0.88;
    U.size.value.set(w / unit, h / unit, (S.H || h) / h, out.roll * -0.8);
    U.go.value = out.go;
    U.up.value = out.up + 0.03 * Math.sin(t * 0.8);
    U.sway.value = sway * 0.02 * Math.sin(t * 0.37 + 1);
    U.lit.value = S.house;
    if (!v) return;
    // the basket hangs around him, and he sways with it
    v.root.position.y += 0.1 * sway * Math.sin(t * 0.8 + 0.6);
    v.root.rotation.z = out.roll;
    // We look up at them from below, so the balloon leans away from us and gets smaller, as on the pages of the comic.
    const lean = (T('flight.tilt') * Math.PI) / 180,
      wide = S.w > S.h * 1.3;
    v.root.rotation.x = -lean * 0.45;
    craft.rotation.set(-lean, 0, out.roll);
    craft.scale.copy(v.root.scale).multiplyScalar(CRAFT);
    craft.position.copy(v.root.position).sub(V(0.35, 0, 1.7).multiply(craft.scale).applyEuler(craft.rotation));
    const A = S.acts,
      busy = clamp(Math.max(A.toss.r, A.clapK * 1.6, A.p.cheer * 1.4)),
      m = v.armR;
    // one hand stays on the cord
    m.rotation.x += (-2.72 + 0.62 * Math.sin(Math.min(1, out.tug * 1.15) * Math.PI * 0.5) - m.rotation.x) * (1 - busy);
    m.rotation.z += (-0.1 - m.rotation.z) * (1 - busy);
    v.head.rotation.x -= 0.16 * out.tug * (1 - busy);
    craft.updateMatrixWorld(true);
    v.root.updateMatrixWorld(true);
    const top = V(-0.5, BURNER - 0.2, 0.7),
      hand = craft.worldToLocal((m.grip || m.hand || m).getWorldPosition(V(0, 0, 0))),
      end = hand.clone().lerp(V(-0.6, 5.2, 1.2), busy),
      d = top.clone().sub(end);
    cord.position.copy(end).addScaledVector(d, 0.5);
    cord.scale.y = d.length() + 0.25;
    knob.position.copy(end).addScaledVector(d, -0.16 / Math.max(0.5, d.length()));
    cord.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    // LEGO flames: more of them and bigger ones when he pulls, never stretched
    const n = FRAME12(t),
      hot = clamp(out.burn),
      lit = 3 + Math.round(hot * 3);
    if (n !== out.last)
      fires.forEach((f, i) => {
        f.next(n, i);
        f.visible = i < lit;
        f.scale.setScalar(f.home * (1.15 + 1.25 * hot * (0.85 + 0.3 * (((n * 7 + i * 3) % 5) / 5))));
      });
    out.last = n;
    glow.material.opacity = 0.35 + 0.6 * hot;
    glow.scale.setScalar(6 + 6 * hot + 0.5 * ((n * 5) % 3));
    bag.skin.material.emissiveIntensity = 0.3 * hot;
    box.position.y = wide ? 7.4 : 6.6; // clear of the amount on the sign
    box.rotation.set(0.12 * Math.sin(t * 1.3), 0.25 * Math.sin(t * 0.5), -0.16 + 0.13 * Math.sin(t * 0.9) - out.roll * 2);
    prop.spin.rotation.z = -t * 15;
    // Johnny holds on to his hat in the wind and looks out for the plane
    const seen = out.pass > 0 && out.pass < 1 ? 1 : 0;
    out.look = (out.look || 0) + (seen - (out.look || 0)) * Math.min(1, dt * 4);
    mate.armL.rotation.set(-0.9 - 1.3 * out.look - 0.1 * Math.sin(t * 7) * out.look, 0, 0.12);
    mate.armR.rotation.set(-2.5 + 0.08 * Math.sin(t * 3.1), 0, 0.12);
    mate.head.rotation.y = 0.35 * Math.sin(t * 0.45) * (1 - out.look) + clamp((plane.position.x - craft.position.x) / 14, -1, 1) * out.look;
    mate.root.position.y = 0.04 * Math.sin(t * 1.9);
    // Lord Sinister in his biplane, buzzing them again and again, as in the comic
    out.next ||= t + 6;
    if (S.frame && out.pass >= 1 && t > out.next && !out.sunk) {
      out.pass = 0;
      out.way = out.way === 1 ? -1 : 1;
      sfx('buzz');
    }
    if (out.pass < 1) {
      out.pass = Math.min(1, out.pass + dt / (out.sunk ? 4.6 : 3.4));
      if (out.pass >= 1) out.next = t + T('flight.planeSec') * (0.8 + 0.4 * Math.abs(Math.sin(t)));
      const q = out.pass,
        z = -9 + 3 * Math.sin(q * 3.1),
        half = (17.6 - z) * 0.3 * Math.max(0.55, w / h) + 7;
      plane.position.set(out.way * half * (1 - 2 * q), craft.position.y + (wide ? 5 : 7.5) - 3.2 * Math.sin(q * 3.14) + 2 * q, z);
      plane.rotation.set(0.12 * Math.sin(t * 2.2), out.way > 0 ? -1.35 : 1.35, 0.25 * out.way * Math.sin(q * 3.1) + 0.08 * Math.sin(t * 3));
      plane.model.scale.setScalar(0.46);
      plane.model.whirl(t * 40, 1);
      plane.say.position.set(out.way * 7.4, 2.6, -0.4);
      plane.say.material.rotation = -0.16 * out.way;
      plane.say.scale.set(8.4, 2.36, 1).multiplyScalar(0.8 + 0.08 * Math.sin(t * 9));
      const hit = 0.52,
        gone = out.sunk && q > hit;
      plane.model.visible = plane.say.visible = !gone;
      plane.bang.visible = plane.snow.visible = gone;
      if (out.sunk) {
        // away from us, down into the snow on the slope at the right
        const k = Math.min(1, q / hit),
          far = -8 - 34 * k * k,
          side = (17.6 - far) * 0.3 * Math.max(0.55, w / h);
        plane.position.set(side * (wide ? 1 - 0.18 * k : 1.35 - 0.2 * k), craft.position.y + (wide ? 9 : 13) - 3 * k - 3 * k * k, far);
        plane.rotation.set(0.5 * k, Math.PI + 0.5, 0.9 * k * Math.sin(t * 7));
        plane.say.position.set(5.5, 5.5, 0);
        if (gone && !out.boom) {
          out.boom = true;
          sfx('rumble', 1300);
        }
        const e = clamp((q - hit) / (1 - hit)),
          pop = Math.min(1, e * 7) * (1 + 0.25 * Math.sin(Math.min(1, e * 5) * 3.14));
        plane.rotation.z *= gone ? 0 : 1;
        if (gone) plane.rotation.set(0, 0, 0);
        plane.snow.scale.setScalar(6 + 20 * Math.sqrt(e));
        plane.snow.material.opacity = 1 - e;
        plane.bang.position.set(0, (wide ? -3 : 3.5) + 2 * e, 1);
        plane.bang.scale.set(17, 4.8, 1).multiplyScalar(pop * (wide ? 1 : 0.62));
        plane.bang.material.rotation = 0.14;
        plane.bang.material.opacity = clamp((1 - e) * 5);
      }
    }
    plane.visible = out.pass < 1;
  };
  return out;
}
let glowPic = null;
function glowMap() {
  if (glowPic) return glowPic.clone();
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'),
    q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  q.addColorStop(0, 'rgba(255,255,255,.9)');
  q.addColorStop(0.35, 'rgba(255,255,255,.35)');
  q.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = q;
  g.fillRect(0, 0, 64, 64);
  glowPic = new THREE.CanvasTexture(c);
  return glowPic.clone();
}
