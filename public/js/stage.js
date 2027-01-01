// The 3D top half: the current location, its guardian (Chang Wu only at Dragon Fortress), the dragon and the weather.
import { THREE, buildChangWu, makeEnvironment } from './models.js';
import { Dragon } from './dragon.js';
import { modelsOf, hidden } from './builds.js';
import { loadFlight } from './flight.js';
import { gesture } from './gestures.js';
import { RIGS, CAST, runner, stride, brandish, magnifier, SNAP } from './cast.js';
import { statue, shimmer } from './treasure.js';
import { runFinale } from './finale.js';
import { runGameOver, fallBits, poseSad, poseRun, poseDoom } from './gameover.js';
import { buildScene, buildWeather } from './scenes.js';
import { REGIONS } from './regions.js';
import { T, curveOf, tween, wait, asset } from './core.js';
import { sfx, cry } from './audio.js';
import { Acts } from './acts.js';
import { Theft } from './theft.js';
import { Hideout } from './hideout.js';
import { starRing } from './stars.js';
import { mix, canvas } from './util.js';

const V = (a) => new THREE.Vector3(...a);
// Features tint the region's own sky instead of replacing it: [colours, how strongly]
const TINT = {
  hold: [{ top: 0x1d0206, mid: 0x9c0f0c, low: 0xff5a12, key: 0xffb27a, rim: 0xff2b10, sun: 0xff7a2a, amb: 0.7 }, 0.72],
  free: [{ top: 0x03102f, mid: 0x0c5a78, low: 0x63e0b4, key: 0xd6f2ff, rim: 0x35d0ff, sun: 0xf2ffff, amb: 0.8 }, 0.6],
};

export class Stage {
  constructor(canvas) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' }));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.12;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.env = this.scene.environment = makeEnvironment(r);
    this.camera = new THREE.PerspectiveCamera(36, 1.5, 0.1, 200);
    this.orbit = [];
    this.time = 0;
    this.push = 0;
    this.shake = 0;
    this.strike = 0;
    this.still = false; // the picture is frozen: see intro.js
    this.jaw = 0;
    this.lap = 0;
    this.excite = 0;
    this.dragonIn = this.dim = this.house = 1; // house: the lights of the whole picture, villain and painted sky alike
    this.zoom = this.low = 0;
    this.arms = { l: 0, r: 0 };
    this.busy = false;
    this.away = 0;
    this.chasing = null;
    this.nextChase = 0;
    this.mayChase = () => false;
    this.mood = 'base';
    this.gust = 1;
    this.wx = 0;
    this.wy = 0;
    this.bolt = 0;
    this.nextBolt = 6;
    this.lights();
    this.makeSky();
    this.emperor();
    this.drg = new Dragon();
    this.near = new Dragon();
    this.near.group.visible = false;
    this.near.group.traverse((m) => m.layers.enable(1));
    this.side = 1;
    this.scene.add(this.drg.group, this.near.group);
    this.acts = new Acts(this);
    this.setPaths();
  }

  lights() {
    const s = this.scene;
    this.hemi = new THREE.HemisphereLight(0xffe0c0, 0x40201a, 0.85);
    this.key = new THREE.DirectionalLight(0xffe0b0, 2.6);
    this.key.position.set(-6, 14, 11);
    this.key.castShadow = true;
    const c = this.key.shadow.camera;
    c.left = -11;
    c.right = 11;
    c.top = 12;
    c.bottom = -10;
    c.far = 40;
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.bias = -0.0015;
    this.key.shadow.normalBias = 0.03;
    this.rim = new THREE.DirectionalLight(0xff6a2a, 2.4);
    this.rim.position.set(7, 6, -9);
    s.add(this.hemi, this.key, this.rim);
  }

  makeSky() {
    const s = this.scene;
    // Sky gradient with a huge sun, in one shader so moods can cross-fade.
    this.sky = new THREE.Mesh(
      new THREE.PlaneGeometry(220, 50),
      new THREE.ShaderMaterial({
        depthWrite: false,
        fog: false,
        uniforms: {
          top: { value: new THREE.Color() },
          mid: { value: new THREE.Color() },
          low: { value: new THREE.Color() },
          sun: { value: new THREE.Color() },
          t: { value: 0 },
          aur: { value: 0 },
          flash: { value: 0 },
          lit: { value: 1 },
          pic: { value: null },
          on: { value: 0 },
          fit: { value: new THREE.Vector4(60, 40, 0.2, 0) },
          tone: { value: new THREE.Color(1, 1, 1) },
          tk: { value: 0 },
          turn: { value: 0 },
        },
        vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 u; uniform vec3 top,mid,low,sun; uniform float t,aur,flash,on,tk,lit,turn; uniform sampler2D pic; uniform vec4 fit; uniform vec3 tone;
        void main(){ vec3 c=mix(low,mid,smoothstep(.28,.5,u.y)); c=mix(c,top,smoothstep(.45,.86,u.y));
          vec2 d=(u-vec2(.5,.56))*vec2(220.,50.); float r=length(d), a=atan(d.y,d.x);
          float rays=smoothstep(.35,.65,.5+.5*sin(a*18.+t*.12)); c+=sun*rays*.13*smoothstep(26.,4.,r);
          c=mix(c,sun,smoothstep(8.6,8.4,r)*.93); c+=sun*.35*exp(-max(r-8.5,0.)*.3)*step(8.5,r);
          // the painting, mirrored at its edges so any screen shape is covered
          if(on>.5){ vec2 w=(u-.5)*vec2(275.,62.5)+vec2(0.,5.), p=vec2(w.x/fit.x+.5+fit.w+turn,(w.y+1.)/fit.y+fit.z); p.x=1.-abs(mod(p.x,2.)-1.); p.y=min(p.y,.998); c=texture2D(pic,p).rgb; float L=dot(c,vec3(.3,.55,.15)); c=mix(c,tone*(L*1.5+.05),tk); c+=sun*rays*.05*smoothstep(26.,4.,r); }
          float w=.60+.07*sin(u.x*14.+t*.25)+.03*sin(u.x*37.-t*.4), k=exp(-pow((u.y-w)*(u.y>w?9.:34.),2.))*(.55+.45*sin(u.x*90.+sin(u.x*23.+t*.6)*4.)); c+=aur*k*mix(vec3(.05,.75,.4),vec3(.4,.15,.8),smoothstep(.0,.14,u.y-w));
          c+=flash*vec3(.5,.45,.7);
          gl_FragColor=vec4(c*lit,1.); 
          #include <colorspace_fragment>
        }`,
      }),
    );
    this.photos = {};
    this.sky.scale.setScalar(1.25);
    s.add(this.sky);
    this.backdrop();
  }
  // The painting stands behind the place, like scenery. In a story the camera looks every way, so it comes round with the camera (c),
  // and another part of the landscape slides into view.
  // far: how many studs away. Nearer than usual it is drawn last, and so hides the ground behind it.
  backdrop(c, far = 47.6) {
    this.sky.renderOrder = far < 47 ? 1 : 0;
    const d = c ? c.getWorldDirection(new THREE.Vector3()) : new THREE.Vector3(0, 0, -1),
      a = Math.atan2(d.x, -d.z);
    this.sky.rotation.y = -a;
    this.sky.position.set((c?.position.x || 0) + far * Math.sin(a), 5, (c ? c.position.z : 17.6) - far * Math.cos(a));
    this.sky.material.uniforms.turn.value = a * 0.9;
  }

  discard(list) {
    for (const o of list)
      if (o) {
        o.removeFromParent();
        o.traverse((m) => {
          if (m.userData.keep) return;
          m.geometry?.dispose();
          if (m.isPoints || m.material?.map) {
            m.material.map?.dispose();
            m.material.dispose();
          }
        });
      }
  }
  // Takes the explorers and any loose treasure off the stage, so nothing carries over to the next place or the next lap.
  resetFinale() {
    this.doom?.done();
    this.ending = this.doom = null;
    this.emp.root.scale.setScalar(this.emp.size || 1);
    this.daze(false);
    this.discard((this.bits || []).map((b) => b.g));
    this.bits = [];
    this.stopChase();
    this.acts.reset();
    this.emp.root.rotation.y = 0;
    this.emp.body.rotation.x = 0;
    this.discard([this.vault?.group, ...(this.crew || []).map((o) => o.root), ...(this.orbit || []).map((o) => o.g)]);
    this.drg.gild(0);
    this.excite = 0;
    this.finaleOn = false;
    this.stonePose = null;
    this.orbit = [];
    this.crew = [];
    this.vault = this.cage = null;
    if (this.region && this.moodNow) {
      this.scene.fog?.color.set(this.region.fog[0]);
      this.key.color.copy(this.moodNow.key);
      this.rim.color.copy(this.moodNow.rim);
    }
    this.dragonIn = 1;
    this.dim = this.house = 1;
    this.zoom = this.low = 0;
    this.key.shadow.intensity = 1;
    this.scene.environmentIntensity = 1;
    this.renderer.domElement.style.opacity = 1;
    for (const o of [this.set?.group, this.weather, this.sky]) if (o) o.visible = true;
    if (this.stone) this.stone.root.visible = false;
    for (const l of this.set?.lanterns || []) l.visible = true;
    this.emp.root.visible = this.villain === this.emp;
  }

  // The landscape painting behind a place. Fetched while the map is up; without one the painted sky stays.
  photo(i) {
    const R = REGIONS[i] || i,
      id = R.paint || R.id;
    return (this.photos[id] ||= new THREE.TextureLoader().loadAsync(asset(`/art/bg/${id}.webp`)).then(
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.generateMipmaps = false;
        t.minFilter = THREE.LinearFilter;
        return t;
      },
      () => null,
    ));
  }
  // Everything a place needs from outside, so that it is there when the screen opens on it
  fetch(i) {
    if ((REGIONS[i] || i).id === 'everest') loadFlight(); // the way out by balloon is painted while the map is up
    return Promise.all([this.photo(i), modelsOf((REGIONS[i] || i).id)]);
  }
  // The place itself, without the villain, the sky and the weather. hide: what to leave out
  dress(hide) {
    this.discard([this.set?.group]);
    this.play = null; // the story on the way into a bonus, if there is a model for it: see play.js
    const set = (this.set = buildScene(this.region, hide));
    this.scene.add(set.group);
    return set;
  }
  // Swap the whole location. Called while a map or brick wall hides the screen.
  setRegion(i) {
    const R = (this.region = REGIONS[i] || i),
      S = this.scene;
    this.resetFinale();
    this.discard([
      this.weather,
      ...[this.boss, this.hero].map((q) => q !== this.emp && q?.root),
      this.stone?.root,
      ...(this.pair || []).map((q) => q.root),
      ...(this.guests || []).map((q) => q.box),
    ]);
    const set = this.dress(hidden(R.id));
    this.sky.visible = !R.flight;
    document.body.classList.toggle('fly', !!R.flight);
    // the LEGO models that were added on the scene editor
    if (!R.flight)
      modelsOf(R.id).then((list) => {
        if (this.set !== set || !list.length) return;
        set.group.add(...list);
        const m = !R.party && list.find((o) => o.userData.moving);
        if (m) this.play = new { jungle: Theft, yeti: Hideout }[R.id](this, m.userData.moving);
      });
    {
      const u = this.sky.material.uniforms,
        [wide, band, shift] = R.photo || [56, 0.2, 0];
      u.on.value = 0;
      this.photo(i).then((t) => {
        if (this.region !== R || !t) return;
        u.pic.value = t;
        u.on.value = 1;
        u.fit.value.set(wide, (wide * t.image.height) / t.image.width, band, shift || 0);
      });
    }
    this.weather = buildWeather(R.weather);
    this.wx = this.wy = 0;
    S.add(this.weather);
    this.resizeWeather();
    S.fog = new THREE.FogExp2(R.fog[0], R.fog[1]);
    this.sky.material.uniforms.aur.value = R.sky.aurora || 0;
    // One guardian per place. Chang Wu appears only at his own Dragon Fortress.
    const home = R.id === 'fortress' && !R.party;
    this.emp.size = 1.12;
    const front = (id) => {
      const g = (RIGS[id] || CAST[id])();
      g.size = g.beast ? 1.16 : 1.12;
      g.root.traverse((m) => {
        m.castShadow = true;
        m.layers.enable(1);
      });
      if (g.beast) for (const a of [g.armL, g.armR]) a.hand.traverse((m) => m.layers.enable(2));
      S.add(g.root);
      return g;
    };
    this.boss = home ? this.emp : front(R.skins.emperor);
    // Where a monster lives, the adventurer stands in front until the story on the way into the bonus shows it. Every other villain is there all the time.
    this.emp.root.visible = false;
    this.hero = R.surprise && T('scene.heroFirst') ? front(R.skins.explorer) : null;
    if (this.hero) {
      this.hero.armL.rotation.set(-0.2, 0, 0.12);
      this.hero.armR.rotation.set(this.hero.armR.held ? -0.7 : -0.2, 0, -0.12);
      this.hero.act = this.hero.own = gesture(R.skins.explorer, this.hero);
      if (R.skins.explorer === 'kilroy') {
        this.hero.glass = magnifier();
        this.hero.armR.grip.add(this.hero.glass);
        this.hero.search = gesture('kilroySearch', this.hero);
      }
    }
    // They stand right up against the glass: only the top half shows above the reels.
    for (const v of [this.boss, this.hero]) {
      if (!v) continue;
      const b = new THREE.Box3();
      v.root.position.set(0, 0, 0);
      v.root.scale.setScalar(1);
      v.root.updateMatrixWorld(true);
      for (const o of v.body.children) if (o !== v.armL && o !== v.armR && o !== v.cape) b.expandByObject(o);
      v.reach = b.max.y - v.hip;
      v.root.scale.setScalar(v.size);
    }
    this.villain = null;
    this.take(this.hero ? 'hero' : 'boss');
    // This place's explorer and a second copy of the villain, for the chase across the background
    // Chang Wu never runs himself: two of his guards do it.
    this.guests = [];
    if (R.party)
      for (const [n, [id, x, z]] of [
        ['kilroy', -4.1, 1.6],
        ['pippin', 4.1, 1.6],
      ].entries()) {
        const q = CAST[id](),
          box = new THREE.Group();
        if (q.lens) q.armR.rotation.x = -0.9;
        box.add(q.root);
        box.position.set(x, 0, z);
        box.rotation.y = -Math.sign(x) * 0.3;
        box.scale.setScalar(1.25);
        q.root.traverse((m) => {
          m.castShadow = true;
        });
        S.add(box);
        this.guests.push({ ...q, box, act: gesture(id === 'kilroy' ? 'kilroyGlad' : id, q), off: n * 0.45 });
      } // the others cheer on either side of Johnny
    this.pair =
      R.party || R.flight
        ? []
        : [R.skins.explorer, ...(home ? ['strawGuard', 'strawGuard'] : [R.skins.emperor])].map((id) => {
            const q = runner(id);
            q.root.visible = false;
            S.add(q.root);
            return q;
          });
    this.nextChase = this.time + 12;
    // The stone Guardian stands inside the temple, so he is only seen in the finale.
    this.stone = null;
    if (home) {
      const q = (this.stone = statue());
      q.root.visible = false;
      S.add(q.root);
    }
    return this.setMood('base', true);
  }
  get heroUp() {
    return !!this.hero && this.villain === this.hero;
  }
  // Who stands in front: 'hero' or 'boss'. They change places at once, so call it while nobody can see them.
  take(who) {
    const v = who === 'hero' ? this.hero : this.boss;
    if (!v || v === this.villain) return;
    this.acts.reset();
    this.daze(false);
    this.away = 0;
    this.chasing = this.ducking = null;
    this.heroAct = null;
    if (this.hero?.glass) {
      this.hero.glass.visible = false;
      this.hero.act = this.hero.own;
    }
    for (const q of [this.boss, this.hero]) if (q) q.root.visible = q === v;
    this.villain = v;
    this.guard = v === this.emp ? null : v; // everybody but Chang Wu sways the same way
    this.fitVillain();
  }
  // A bonus is won: Dr. Kilroy pulls out his magnifying glass. Says whether it is he who stands there.
  search() {
    const q = this.hero;
    if (!this.heroUp || !q.search) return false;
    q.act = q.search;
    this.heroAct = 0;
    return true;
  }
  // Stars round the villain's head, after a hard landing. They stay for the whole bonus.
  daze(on = true) {
    this.dizzy?.o.removeFromParent();
    this.dizzy = null;
    const v = this.villain;
    if (!on || !v?.beast) return;
    const o = (this.ring ||= starRing(1.55, 0.36)); // the same stars every time
    o.position.y = v.reach * T('theft.starsHigh');
    v.body.add(o);
    this.dizzy = { o, t: 0 };
  }
  // Work out where the villain has to stand so that his hips sit at screen height frame.hip and his head just fits under frame.top.
  fitVillain() {
    const v = this.villain,
      F = this.frame;
    if (!v) return;
    if (v.beast) {
      v.at = new THREE.Vector3(0, 0.95, -0.7);
      return;
    } // only a mark on the ground: where a monster really is, holding on to the reels, is worked out in acts.js
    if (!F) return;
    const cam = this.camera,
      tan = Math.tan(cam.fov / 114.592),
      k = Math.min((F.hip - F.top) / (v.reach * v.size), F.width / (4.7 * v.size)) * T('emperor.close'),
      d = this.h / 2 / tan / k,
      off = cam.view?.enabled ? cam.view.offsetY : 0;
    const c = new THREE.Object3D(),
      eye = new THREE.Vector3(0, 5.2, 17.6);
    c.position.copy(eye);
    c.up.set(0, 1, 0);
    const m = new THREE.Matrix4().lookAt(eye, new THREE.Vector3(0, 3.55, 0), c.up);
    v.at = new THREE.Vector3(0, (1 - (2 * (F.hip + off)) / this.h) * tan * d, -d).applyMatrix4(m).add(eye);
    v.at.y += T('emperor.height') - v.hip * v.size;
  }
  // The villain drops out of sight behind the reels, or comes back up.
  duck(on) {
    if (this.villain?.beast) return on ? this.acts.dive() : this.acts.emerge();
    const a = this.away,
      b = on ? 1 : 0,
      me = (this.ducking = {});
    return tween(
      T('chase.duckMs'),
      (t) => {
        if (this.ducking === me) this.away = a + (b - a) * t;
      },
      on ? [0.5, -0.35, 0.8, 1] : [0.25, 0, 0.3, 1.25],
    );
  }
  stopChase() {
    const gone = this.away || this.acts.name === 'away';
    this.chasing = this.ducking = null;
    this.away = 0;
    if (gone && this.villain?.beast) this.acts.emerge();
    this.nextChase = this.time + T('chase.everySec');
    for (const q of this.pair || []) q.root.visible = false;
  }
  // He ducks away, chases this place's explorer across the background, and pops back up.
  async chase() {
    if (this.chasing || this.finaleOn || this.strike || !this.pair?.length) return;
    const c = (this.chasing = { t: 0, dir: Math.random() < 0.5 ? -1 : 1, n: 0 }),
      on = () => this.chasing === c;
    cry('idle', 8);
    await this.duck(true);
    if (!on()) return;
    c.run = true;
    const edge = (this.edge = Math.tan(this.camera.fov / 114.592) * this.camera.aspect * 21 + 2);
    await tween(T('chase.ms') * Math.max(1, edge / 14) * (this.villain.beast ? T('chase.heavy') : 1), (t) => {
      c.t = t;
    });
    if (!on()) return;
    for (const q of this.pair) q.root.visible = false;
    c.run = false;
    await this.duck(false);
    if (on()) {
      this.chasing = null;
      this.nextChase = this.time + T('chase.everySec') * (0.7 + 0.6 * Math.random());
    }
  }
  poseChase() {
    const c = this.chasing;
    if (!c?.run) return;
    const E = this.edge,
      gap = T('chase.gap'),
      front = -E + (2 * E + gap * (this.pair.length - 1)) * c.t;
    this.pair.forEach((q, i) => {
      const x = front - i * gap,
        a = (x / 2.1) * Math.PI,
        look = i ? 0 : Math.sin(Math.PI * Math.max(0, Math.min(1, (c.t - 0.3) / 0.35)));
      stride(q, a, !i);
      if (!i) {
        const cries = [0.1, 0.4, 0.72].filter((k) => c.t > k).length; // screaming all the way across
        if (cries > (c.cries || 0)) {
          c.cries = cries;
          sfx(cries === 2 ? 'scream' : 'panic', this.region.skins.explorer, 0.45, (c.dir * x) / E);
        }
      }
      if (i && this.region.id === 'fortress') brandish(q, a);
      q.root.visible = Math.abs(x) < E + 1;
      q.root.scale.setScalar(1.12);
      q.root.position.set(c.dir * x, T('chase.height') + Math.abs(Math.cos(a)) * 0.34, this.play ? 3.4 : -3.3); // round the temple, never through it
      q.root.rotation.set(0.13, c.dir * 1.2, 0, 'YXZ');
      q.head.rotation.y = -c.dir * 1.0 * look;
      if (q.lens && !!i === false) {
        const k = c.t > 0.62 ? 2 : c.t > 0.38 ? 1 : 0;
        if (k !== (c.pics || 0)) {
          c.pics = k;
          this.flash(q);
          sfx('snap', x / E);
        }
      } // Pippin gets her picture even on the run
      if (!i) {
        const n = Math.floor(a / Math.PI);
        if (n !== c.n) {
          c.n = n;
          sfx('patter', (c.dir * x) / E);
        }
      }
    });
  }
  resizeWeather() {
    if (this.weather) this.weather.material.uniforms.px.value = this.renderer.domElement.height / (2 * Math.tan(this.camera.fov / 114.6));
  }

  emperor() {
    this.emp = buildChangWu();
    this.emp.root.scale.setScalar(1.12);
    this.emp.root.position.set(0, 1.2, -0.6);
    this.emp.root.traverse((m) => m.layers.enable(1));
    this.scene.add(this.emp.root);
  }

  setPaths() {
    this.loop = new THREE.CatmullRomCurve3(T('dragon.path').map(V), true, 'centripetal');
    this.loopLen = this.loop.getLength();
    this.lunge = T('dragon.strikePath').map(V);
  }

  setMood(name, now) {
    if (this.region.flight) name = 'base'; // the light of the high mountains stays as it is
    this.mood = name;
    const base = this.region.sky,
      [tint, k] = TINT[name] || [null, 0];
    const from = this.moodNow && { ...this.moodNow },
      to = {};
    for (const c of ['top', 'mid', 'low', 'sun', 'key', 'rim']) {
      to[c] = new THREE.Color(base[c]);
      if (tint) to[c].lerp(new THREE.Color(tint[c]), k);
    }
    to.amb = tint ? tint.amb : base.amb;
    to.tk = tint ? k * 0.85 : 0;
    to.tone = new THREE.Color(tint ? tint.mid : 0xffffff);
    if (tint) to.tone.lerp(new THREE.Color(tint.low), 0.45);
    const apply = (t) => {
      const m = {};
      for (const k in to)
        m[k] = k === 'amb' || k === 'tk' ? (from ? from[k] + (to[k] - from[k]) * t : to[k]) : from ? from[k].clone().lerp(to[k], t) : to[k];
      const u = this.sky.material.uniforms;
      for (const k of ['top', 'mid', 'low', 'sun', 'tone']) u[k].value.copy(m[k]);
      u.tk.value = m.tk;
      this.key.color.copy(m.key);
      this.rim.color.copy(m.rim);
      this.hemi.intensity = m.amb;
      this.moodNow = m;
    };
    return now ? (apply(1), Promise.resolve()) : tween(900, apply);
  }

  // h: the height the view is framed for. more: extra height drawn below it, hidden behind the reels, for a monster's hands.
  // this.band: set while a story is shown as a film (layout.js); the picture then lies that far down the screen.
  resize(w, h, dpr, more = 0, screen = { w: innerWidth, h: innerHeight }) {
    const H = (this.H = h + more);
    this.w = w;
    this.h = h;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, H, false);
    const a = w / h;
    this.camera.aspect = a;
    this.camera.fov = a < 1.5 ? 2 * Math.atan((Math.tan(0.314) * 1.5) / a) * 57.2958 : 36; // keep the fortress width in view
    const tall = screen.h > screen.w * 1.05;
    this.camera.fov *= tall ? 1.18 : 1.28;
    this.camera.setViewOffset(w, h, 0, tall ? -h * 0.115 + screen.w * 0.068 : h * 0.045, w, H); // leave room for the header
    this.camera.updateProjectionMatrix();
    this.resizeWeather();
    this.fitVillain();
  }

  impact(n = 1) {
    this.shake = Math.min(1.6, this.shake + 0.35 * n);
  }

  finale(on) {
    return runFinale(this, on);
  }
  gameOver(on) {
    return runGameOver(this, on);
  }
  toScreen(o) {
    const p = o.getWorldPosition(new THREE.Vector3()).project(this.camera);
    return [((p.x + 1) / 2) * this.w, ((1 - p.y) / 2) * this.H];
  }

  // Pippin's flashbulb
  flash(h) {
    if (!this.bulb) {
      const c = canvas(128);
      const g = c.getContext('2d'),
        G = g.createRadialGradient(64, 64, 0, 64, 64, 60);
      G.addColorStop(0, 'rgba(255,255,255,1)');
      G.addColorStop(0.25, 'rgba(255,252,220,.7)');
      G.addColorStop(1, 'rgba(255,240,170,0)');
      g.fillStyle = G;
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = 'rgba(255,255,240,.95)';
      g.beginPath();
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * 6.2832,
          d = i % 2 ? 14 : i % 4 ? 42 : 62;
        g.lineTo(64 + d * Math.cos(a), 64 + d * Math.sin(a));
      }
      g.fill();
      this.bulb = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: new THREE.CanvasTexture(c),
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
          fog: false,
        }),
      );
      this.bulb.renderOrder = 60;
      this.scene.add(this.bulb);
    }
    const b = this.bulb,
      on = (this.flashing = {});
    b.visible = true;
    tween(
      260,
      (t) => {
        if (this.flashing !== on) return;
        h.lens.getWorldPosition(b.position);
        b.scale.setScalar(0.01 + 4.2 * Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.15)));
        b.material.opacity = 1 - t * t;
      },
      [0, 0, 1, 1],
    ).then(() => {
      if (this.flashing === on) b.visible = false;
    });
  }

  // Thunder and lightning over the fortress.
  lightning() {
    this.bolt = 1;
    sfx('thunder');
  }

  // Chang Wu and the guardian throw their arms up. Returns when they are back down.
  async gesture(big = false) {
    if (this.busy) return;
    this.busy = true;
    if (!this.region.party && !this.heroUp) cry(big ? 'roar' : 'idle', big ? 6 : 15);
    const c = curveOf('emperor.gesture'),
      ms = T('emperor.gestureMs');
    await tween(ms, (t) => {
      this.arms.r = c(t);
      this.arms.l = big ? c(t) : 0;
    });
    await wait(big ? 900 : 450);
    await tween(
      ms,
      (t) => {
        this.arms.r = 1 - t;
        this.arms.l = big ? 1 - t : 0;
      },
      [0.4, 0, 0.3, 1],
    );
    this.busy = false;
  }
  pushIn(on = true) {
    const a = this.push,
      b = on ? 1 : 0;
    return tween(
      T('cam.pushMs'),
      (t) => {
        this.push = a + (b - a) * t;
      },
      T('cam.curve'),
    );
  }

  // The dragon sweeps in from the left or the right, rears up with his head high, and calls onRoar at full extension.
  // Afterwards he flies out on the other side. (In his cage in the finale he lunges straight out instead.)
  async dragonStrike(onRoar) {
    const a = this.strike;
    if (!a) {
      this.side = -this.side;
      this.leaving = false;
      if (!this.acts.hosting) this.acts.home();
    }
    await tween(
      T('dragon.strikeMs'),
      (t) => {
        this.strike = a + (1 - a) * t;
        this.jaw = Math.max(0, t);
      },
      T('dragon.strike'),
    );
    this.jaw = 1;
    this.impact(1.5);
    onRoar?.();
    await wait(T('dragon.strikeHold'));
  }
  async dragonReturn() {
    const a = this.strike;
    this.leaving = true;
    await tween(
      T('dragon.strikeMs') * 1.5,
      (t) => {
        this.strike = a * (1 - t);
        this.jaw = 1 - t;
      },
      [0.5, 0, 0.3, 1],
    );
    this.strike = 0;
    this.jaw = 0;
  }

  mouthScreen() {
    const p = (this.cage ? this.drg : this.near).mouth.getWorldPosition(new THREE.Vector3()).project(this.camera);
    return [((p.x + 1) / 2) * this.w, ((1 - p.y) / 2) * this.H];
  }

  // k: 0 = out of sight beside the screen, 1 = in front of you with his head up.
  nearDragon(t, k, flap) {
    const D = this.near,
      g = D.group,
      F = this.frame;
    g.visible = !this.cage && k !== 0 && !!F;
    if (!g.visible) return;
    const kk = Math.max(0, Math.min(1, k)),
      s = this.side,
      from = this.leaving ? -s : s,
      c = this.camera,
      tan = Math.tan(c.fov / 114.592),
      off = c.view?.enabled ? c.view.offsetY : 0;
    const at = (sx, sy, d) =>
        c.localToWorld(new THREE.Vector3(((2 * sx) / this.w - 1) * tan * c.aspect * d, (1 - (2 * (sy + off)) / this.h) * tan * d, -d)),
      H = F.hip - F.top,
      d = T('dragon.strikeDist'),
      px = this.h / 2 / tan / d,
      size = T('dragon.strikeSize') * Math.min(1, H / px / 2.75);
    const end = at(this.w / 2 + s * this.w * T('dragon.headX'), F.top + H * T('dragon.headY'), d),
      out = at(this.w / 2 + from * (this.w / 2 + px * 5 * size), F.top + H * 0.75, d + 2.5),
      p = out.lerp(end, k);
    p.y += 0.9 * Math.sin(Math.PI * kk) + 0.07 * Math.sin(t * 2.4);
    // side-on while he flies, then he swings round to face you
    const fly = (this.leaving ? from : -from) * 1.35,
      face = s * T('dragon.strikeTurn'),
      turn = kk * kk * (3 - 2 * kk);
    g.rotation.set(-0.12 * turn, fly + (face - fly) * turn, (this.leaving ? 1 : -1) * from * 0.3 * Math.sin(Math.PI * kk), 'YXZ');
    g.scale.setScalar(size);
    g.position.copy(p).sub(new THREE.Vector3(0, 0.75, 0.95).multiplyScalar(size).applyEuler(g.rotation)); // it is the head that goes to the chosen spot; the body hangs below it
    D.pose({
      t,
      jaw: Math.min(1.1, 0.12 + 0.95 * this.jaw),
      flap: flap + (0.8 + 0.12 * Math.sin(t * 5) - flap) * turn * 0.8,
      tuck: 1 - 0.85 * turn,
      wave: T('dragon.wave'),
      freq: T('dragon.waveFreq'),
      speed: T('dragon.waveSpeed'),
    });
  }

  update(dt) {
    const t = (this.time += dt),
      S = this.scene;
    this.sky.material.uniforms.t.value = t;
    for (const l of this.set.lanterns) {
      l.rotation.z = 0.09 * Math.sin(t * 1.1 + l.userData.p);
      l.rotation.x = 0.05 * Math.sin(t * 0.9 + l.userData.p * 2);
    }
    for (const m of this.set.movers) m.f(m.o, t);

    // Weather: gusts rise and fall, and features whip it up
    const W = this.region.weather,
      wu = this.weather.material.uniforms,
      stormy = this.mood === 'hold' ? 1.7 : 1,
      gust = (this.gust = (0.75 + 0.35 * Math.sin(t * 0.37) + 0.25 * Math.sin(t * 0.91 + 1)) * stormy),
      blow = W.wind * gust * T('weather.wind');
    this.wx -= blow * dt;
    this.wy -= W.fall * dt * T('weather.fall');
    wu.move.value.set(this.wx, this.wy);
    wu.t.value = t;
    wu.amt.value = T('weather.amount') * (this.play?.calm ?? 1);
    wu.slant.value = Math.max(-0.6, Math.min(0.6, -blow / Math.max(1, W.fall * T('weather.fall')))) * -1;
    this.scene.fog.density = this.region.fog[1] * (0.7 + 0.5 * gust) * Math.min(1.6, T('weather.amount') + 0.2) * (this.vault ? 0.15 : 1);
    if (this.vault?.fog) this.scene.fog.density = this.vault.fog;
    if (W.storm && !this.vault && t > this.nextBolt) {
      this.nextBolt = t + 7 + Math.random() * 12;
      this.lightning();
    }
    this.bolt = Math.max(0, this.bolt - dt * 1.8);
    const fl = this.bolt > 0.75 || (this.bolt < 0.6 && this.bolt > 0.35) ? this.bolt : this.bolt * 0.25;
    this.sky.material.uniforms.flash.value = fl;
    this.sky.material.uniforms.lit.value = this.house;
    this.renderer.toneMappingExposure = 1.12 * this.house;
    this.hemi.intensity = (this.moodNow.amb * (this.play?.shade ?? 1) + fl * 1.6) * this.dim;
    this.key.intensity = 2.6 * this.dim;
    this.rim.intensity = this.vault ? 0 : 2.4;
    this.vault?.tick(t, dt);

    for (const q of this.guests || []) {
      const k = (t / 2 + q.off) % 1.5;
      q.act(k < 1 ? k : 0);
      q.box.position.x = Math.sign(q.box.position.x) * (this.camera.aspect > 1.6 ? 6.6 : 4.1);
      q.box.position.y = 0.3 * Math.abs(Math.sin(t * 4.5 + q.off * 5)) * (this.excite > 0.5 ? 1.6 : 1);
      for (const s of q.act.snap) if (k >= s && q.last < s) this.flash(q);
      q.last = k;
    }
    if (this.stone) shimmer(t, this.env);
    // Guardian: sways, breathes and roars along with Chang Wu
    if (this.guard) {
      const q = this.guard,
        id = T('emperor.idle'),
        a = Math.max(this.arms.l, this.arms.r),
        wild = q.beast ? 1 : 0.5;
      q.body.rotation.z = 0.03 * id * wild * Math.sin(t * 1.1 + 2);
      q.body.position.y = (q.hip || 1.7) + 0.04 * id * Math.sin(t * 1.9 + 1) + 0.14 * Math.max(0, a);
      (q.beast ? q.body : q.head).rotation.y = (q.beast ? 0.16 : 0.28) * id * Math.sin(t * 0.6 + 2) * (1 - a);
      if (!q.beast) q.body.rotation.y = 0; // a gesture below turns him, afresh in every picture
      q.head.rotation.x = 0.05 * id * Math.sin(t * 1.0) - 0.22 * a;
      const up = q.beast ? 2.35 : 1.6;
      q.armL.rotation.x = -0.2 + 0.09 * id * Math.sin(t * 1.4) - up * a;
      q.armR.rotation.x = (q.armR.held ? -0.7 : -0.2) + 0.09 * id * Math.sin(t * 1.4 + 2) - (q.armR.held ? 0.95 : up) * a;
      q.armL.rotation.z = 0.12 + 0.3 * a;
      q.armR.rotation.z = -0.12 - 0.3 * a;
      q.root.scale.setScalar(q.size * (1 + 0.06 * Math.max(0, a)));
      // now and then the adventurer does what is typical of him or her
      if (this.heroUp && this.heroAct !== null && q.act) {
        const J = [q.armR, q.armL, q.body, q.head],
          was = J.map((m) => m.rotation.clone()),
          y = q.body.position.y,
          k = this.heroAct;
        q.act(0);
        const base = J.map((m) => m.rotation.clone()),
          y0 = q.body.position.y;
        q.act(Math.min(1, (this.heroAct += dt / 2)));
        J.forEach((m, i) => m.rotation.set(...['x', 'y', 'z'].map((d) => was[i][d] + m.rotation[d] - base[i][d])));
        q.body.position.y += y - y0;
        for (const s of q.act.snap) if (q.lens && k < s && this.heroAct >= s) (this.flash(q), sfx('snap', 0));
        if (q.glass) q.glass.visible = q.act === q.search && this.heroAct > 0.17;
        if (this.heroAct >= 1 && q.act !== q.search) this.heroAct = null;
      }
    }

    // Up close, but out of the way when the dragon lunges past or while he is off chasing someone
    if (this.villain && !this.finaleOn) {
      const v = this.villain,
        down = this.region.flight ? 0 : Math.max(this.away, Math.min(1.05, Math.max(0, this.strike) * 1.7));
      if (v.at) v.root.position.copy(v.at).add(this.acts.off);
      v.root.position.z -= this.push * T('cam.push') * 0.85;
      const up = Math.max(0, this.arms.l, this.arms.r);
      if (v.beast && !this.acts.front) v.root.position.z += down * 4;
      v.root.position.y -=
        ((v.beast && down > 0 ? down * down : down) * (v.reach + (v.beast ? v.hip + 1.4 : 0.8)) +
          up * (v.beast ? 0 : (0.14 + 0.06 * v.hip + 0.17 * v.reach) * 0.2)) *
        v.size;
      /* a roar swells him, so he crouches to keep his face in view */ v.root.visible = down < 0.999;
    }
    if (T('chase.everySec') > 0 && t > this.nextChase && !this.chasing) {
      if (this.play)
        this.nextChase = t + 60; // here he is a statue, or behind his wall, until somebody takes the gem
      else if (this.mayChase() && this.acts.name === 'home') this.chase();
      else this.nextChase = t + 3;
    }
    this.poseChase();

    if (this.stone) {
      const q = this.stone,
        P = this.stonePose;
      q.armR.rotation.set(P ? P.ax : -0.75, 0, P ? P.az : -0.1);
      q.armL.rotation.set(P ? P.lx : -0.5, 0, 0.12);
      q.head.rotation.y = P ? 0 : 0.06 * Math.sin(t * 0.3);
    }
    // Explorers: carry their treasure, reach out with a key hand, hop when they cheer
    fallBits(this, dt);
    for (const h of this.crew || []) {
      if (h.sad !== undefined) {
        if (!h.gone) (h.run ? poseRun : poseSad)(h, h.run ? dt : t);
        continue;
      }
      if (h.scared) {
        h.root.position.y = 0.12 * Math.abs(Math.sin(t * 9 + h.x));
        h.armR.rotation.x = -2.5 + 0.35 * Math.sin(t * 13 + h.x);
        h.armL.rotation.x = -2.5 - 0.35 * Math.sin(t * 13 + h.x);
        h.body.rotation.z = 0.06 * Math.sin(t * 11 + h.x);
        h.head.rotation.x = -0.25;
        continue;
      }
      h.head.rotation.x = 0;
      // the last picture, seen from behind: Pippin takes photographs, the others look up in wonder
      if (h.back !== undefined) {
        const c = Math.max(0, Math.min(1, h.cheer)),
          w = Math.sin(t * 1.7 + h.back * 2);
        h.root.position.y = c * 0.24 * Math.abs(Math.sin(t * 5 + h.x));
        h.body.rotation.z = 0.02 * w;
        h.head.rotation.x = -0.12;
        {
          const p = this.drg.mouth.getWorldPosition(new THREE.Vector3()).sub(h.root.position),
            to = Math.atan2(p.x, p.z),
            d = Math.atan2(Math.sin(to - h.root.rotation.y), Math.cos(to - h.root.rotation.y)),
            turn = d * (1 - Math.exp(-dt * 5));
          h.root.rotation.y += turn;
          h.head.rotation.y = Math.max(-0.6, Math.min(0.6, (d - turn) * 0.7));
          h.head.rotation.x = -Math.max(0, Math.min(0.3, 0.6 * Math.atan2(p.y - 3, Math.hypot(p.x, p.z))));
        }
        /* everybody keeps looking at the dragon, wherever he goes: the head first, then the rest */ for (const [a, s] of [
          [h.armR, 1],
          [h.armL, -1],
        ]) {
          a.rotation.order = 'YXZ';
          if (h.lens) a.rotation.set(a.keeps ? SNAP - 0.12 : -1.5, a.keeps ? 0 : -0.62, 0);
          else a.rotation.set(mix(-0.35 - (h.back % 2 ? 0 : 0.55) * (s > 0 ? 1 : 0) + 0.05 * w * s, -2.75, c), 0, -s * 0.12);
        }
        continue;
      }
      const c = Math.max(0, Math.min(1, h.cheer));
      if (c >= 1) h.root.position.y = h.y + Math.abs(Math.sin(t * 5 + h.x)) * 0.22;
      const two = h.item === 'helmet' && !h.given,
        low = h.given ? -0.3 : -0.75,
        up = mix(mix(low, -2.75, c), -1.75, h.give || 0),
        key = h.aim ?? -0.95,
        other = h.hand === 'armR' ? 'armL' : 'armR';
      h[h.hand].rotation.x = mix(up, key, h.reach);
      h[other].rotation.x = two || h.given ? up : -0.3;
      for (const [a, s] of [
        [h.armR, 1],
        [h.armL, -1],
      ]) {
        a.rotation.order = 'YXZ';
        a.rotation.y = two ? 0.42 * s * (1 - c) : 0;
      }
      h.body.rotation.z = 0.02 * Math.sin(t * 2 + h.x);
    }
    for (const p of this.orbit)
      if (!p.done) {
        const k = Math.max(0, Math.min(1, p.dive)),
          C = new THREE.Vector3(),
          Q = new THREE.Quaternion(),
          V = new THREE.Vector3();
        p.hero.root.updateWorldMatrix(true, true);
        p.hero.m.matrixWorld.decompose(C, Q, V);
        let z = V.x;
        if (p.dive) {
          const m = this.stone.mounts[p.item];
          m.updateWorldMatrix(true, false);
          const B = new THREE.Vector3();
          m.matrixWorld.decompose(B, Q, V);
          C.copy(p.from).lerp(B, p.dive);
          C.y += 1.8 * Math.sin(k * Math.PI);
          Q.copy(p.q0.clone().slerp(Q, k));
          z = (p.s0 + (V.x - p.s0) * k) * (1 + 0.35 * Math.sin(k * Math.PI));
        }
        p.g.position.copy(C);
        p.g.quaternion.copy(Q);
        p.g.scale.setScalar(Math.max(0.001, z));
      }

    // Emperor
    const e = this.emp,
      idle = T('emperor.idle'),
      { l, r } = this.arms;
    e.body.rotation.z = 0.018 * idle * Math.sin(t * 1.3);
    e.body.position.y = e.hip + 0.03 * idle * Math.sin(t * 2.1) + 0.12 * Math.max(l, 0);
    e.head.rotation.y = 0.32 * idle * Math.sin(t * 0.55) * (1 - Math.max(l, r));
    e.head.rotation.x = 0.05 * idle * Math.sin(t * 0.9) - 0.16 * Math.max(l, r);
    e.armR.rotation.x = -0.15 + 0.06 * idle * Math.sin(t * 1.3) - 1.75 * r;
    e.armR.rotation.z = -0.1 - 0.45 * r;
    e.armL.rotation.x = -0.15 + 0.06 * idle * Math.sin(t * 1.3 + 1) - 1.75 * l;
    e.armL.rotation.z = 0.1 + 0.45 * l;
    const cp = e.cape.geometry.attributes.position,
      rest = e.cape.geometry.userData.rest,
      wind = T('emperor.capeWind') * (1 + 2.2 * Math.max(l, r));
    for (let i = 0; i < cp.count; i++) {
      const x = rest[i * 3],
        y = rest[i * 3 + 1],
        v = (1.55 - y) / 3;
      cp.array[i * 3 + 2] = rest[i * 3 + 2] + wind * v * 0.13 * Math.sin(t * 3 + x * 1.8 + v * 3);
      cp.array[i * 3] = x * (1 + 0.1 * v * Math.max(l, r));
    }
    cp.needsUpdate = true;
    e.cape.geometry.computeVertexNormals();
    this.acts.update(dt);
    if (this.dizzy) {
      const q = this.dizzy,
        b = this.villain.body.rotation,
        k = T('theft.dizzy') * (0.35 + 0.65 * Math.exp(-q.t / 7));
      q.t += dt;
      q.o.next(t, Math.min(1, q.t * 1.5));
      b.z += 0.075 * k * Math.sin(t * 1.9);
      b.y += 0.12 * k * Math.sin(t * 1.3 + 1);
    }
    this.play?.update(t, dt);
    this.set.fly?.(this, dt);
    if (this.doom) poseDoom(this, dt);

    // Dragon: flies its loop. A strike blends it onto the lunge path and turns it to face the player.
    this.lap = (this.lap + (dt * (1 + this.excite)) / T('dragon.lapSec')) % 1;
    const all = this.strike,
      k = this.cage ? all : 0,
      kk = Math.max(0, Math.min(1, k)),
      g = this.drg.group,
      p0 = this.loop.getPointAt(this.lap),
      dir = this.loop.getTangentAt(this.lap),
      m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      up = new THREE.Vector3(0, 1, 0),
      O = new THREE.Vector3();
    const hz = T('dragon.flapHz') * (1 + 0.5 * this.excite + 0.9 * kk * (1 - this.jaw));
    this.beat = ((this.beat || 0) + dt * hz) % 1;
    const c = curveOf('dragon.flap'),
      b = this.beat < 0.5 ? c(this.beat * 2) : 1 - c(this.beat * 2 - 1),
      flap = 0.5 + (b - 0.5) * T('dragon.flapSize');
    p0.y += T('dragon.bob') * (0.5 - b) * -1 + 0.12 * Math.sin(t * 0.8);
    const ahead = this.loop.getTangentAt((this.lap + 0.02) % 1),
      bank = (dir.x * ahead.z - dir.z * ahead.x) * 4;
    dir.y *= 0.6;
    dir.normalize();
    const cage = this.cage;
    m.lookAt(dir, O, up);
    g.quaternion.setFromRotationMatrix(m);
    g.rotateZ(Math.max(-0.5, Math.min(0.5, bank)) * T('dragon.bank'));
    if (cage) {
      p0.copy(cage.p);
      p0.y += 0.05 * Math.sin(t * 1.6);
      g.quaternion.setFromEuler(new THREE.Euler(0, cage.ry + 0.08 * Math.sin(t * 0.7), 0));
    }
    if (k !== 0) {
      const path = new THREE.CatmullRomCurve3([p0.clone(), ...this.lunge], false, 'centripetal'),
        end = path.getPoint(kk);
      if (k > 1) end.addScaledVector(path.getTangent(1), (k - 1) * 4);
      if (k < 0) end.addScaledVector(dir, k * 4);
      p0.copy(end);
      m.lookAt(this.camera.position, p0, up);
      q.setFromRotationMatrix(m);
      q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.05, T('dragon.strikeTurn'), 0)));
      g.quaternion.slerp(q, kk);
    }
    const near = cage || this.region.party || T('dragon.everywhere') > 0,
      here = near ? 1 : 0;
    if (!cage) p0.y += 10 * Math.max(0, Math.min(1, all * 1.6)); // the one in the distance climbs out of view while the big one is here
    g.position.copy(p0);
    g.scale.setScalar(
      here *
        mix(cage ? 0.8 * cage.size : T('dragon.size'), T('dragon.strikeSize') * (cage ? 1.15 : 1), kk) *
        Math.max(0.001, this.dragonIn),
    );
    g.visible = this.dragonIn > 0.01 && here > 0.01;
    this.drg.pose({
      t,
      jaw: Math.min(1.1, 0.12 + 0.1 * Math.sin(t * 2) + 0.95 * this.jaw),
      flap: cage ? 0.34 + 0.05 * Math.sin(t * 2) + (flap - 0.34) * kk : flap + (0.95 - flap) * kk * 0.6,
      tuck: cage ? 0.3 * kk : 1 - 0.7 * kk,
      wave: T('dragon.wave') * (1 + 0.4 * this.excite),
      freq: T('dragon.waveFreq'),
      speed: T('dragon.waveSpeed'),
    });
    this.nearDragon(t, all, flap);
    this.drg.glow(0.3 + 0.12 * Math.sin(t * 2.2) + 0.5 * this.excite * 0.4 + 0.9 * this.jaw);

    // Camera
    this.shake *= Math.exp(-dt * 6);
    const dr = T('cam.drift'),
      sh = this.shake * T('cam.shake') * 0.28,
      p = this.push * T('cam.push');
    this.camera.position.set(
      0.55 * dr * Math.sin(t * 0.23) + sh * Math.sin(t * 71),
      5.2 - this.low + 0.2 * dr * Math.sin(t * 0.31) + sh * Math.cos(t * 83),
      17.6 - p - this.zoom,
    );
    this.camera.lookAt(0, 3.55 + 0.1 * p - this.low, this.low ? -this.zoom : 0); // low: the camera has come down as well, looking the same way as before
    this.play?.aim(this.camera);
    this.cutout();
    this.renderer.render(S, this.camera);
  }

  // A monster who has come close stands in front of the jackpot signs but behind the reels. The signs are part of the page, on top of this
  // picture, so the slice of him that crosses them is drawn on its own first and display.js lays it over the signs (paintFront).
  // Draw things once where nobody sees it, so the graphics chip has them ready and nothing stutters when they first appear.
  warm(roots) {
    const was = [];
    for (const o of roots)
      o?.traverse((m) => {
        was.push([m, m.visible, m.frustumCulled]);
        m.visible = true;
        m.frustumCulled = false;
      });
    this.renderer.render(this.scene, this.camera);
    this.renderer.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 0, 1), 1e5)];
    this.renderer.render(this.scene, this.camera);
    this.renderer.clippingPlanes = [];
    for (const [m, v, c] of was) {
      m.visible = v;
      m.frustumCulled = c;
    }
  }

  // His arms go behind his chin and in front of his chest like the rest of him; only what reaches past the top of the reel frame
  // is drawn a second time, to lie over the frame (paintHands): the hands, once they have folded over the edge, and only the front
  // jaw of each C. The back jaw stays behind the reels, so the edge really sits in the grip.
  cutout() {
    const y = this.signs,
      r = this.renderer,
      c = this.camera,
      S = this.scene,
      v = this.villain;
    this.sliced = this.held = null;
    if (this.finaleOn) this.acts.grip = 0;
    const hold = this.acts.hands();
    const drg = this.near.group.visible && this.strike > 0.02;
    if (!y || this.finaleOn || !(drg || (this.acts.front && v?.root.visible))) return;
    const n = r.getPixelRatio(),
      F = this.reelTop,
      W = Math.round(this.w * n);
    const take = (key, layer, a, b) => {
      const H = Math.round((b - a) * n),
        Y = Math.round(a * n),
        o = (this[key] ||= { cv: document.createElement('canvas'), sh: document.createElement('canvas') }),
        { cv, sh } = o;
      if (H <= 0) return null;
      o.a = Y / n;
      o.b = (Y + H) / n;
      if (cv.width !== W || cv.height !== H) {
        cv.width = W;
        cv.height = H;
        sh.width = Math.ceil(this.w / 9);
        sh.height = Math.ceil((b - a) / 9);
      }
      c.layers.set(layer);
      r.setScissor(0, this.H - b - 1, this.w, b - a + 2);
      r.render(S, c);
      const g = cv.getContext('2d');
      g.clearRect(0, 0, W, H);
      g.drawImage(r.domElement, 0, Y, W, H, 0, 0, W, H);
      if (layer === 1) {
        const f = Math.max(2, F.u * 0.6 * n),
          G = g.createLinearGradient(0, 0, 0, f);
        G.addColorStop(0, '#000');
        G.addColorStop(1, '#0000');
        g.globalCompositeOperation = 'destination-out';
        g.fillStyle = G;
        g.fillRect(0, 0, W, f);
        g.globalCompositeOperation = 'source-over';
      } // no hairline where this slice meets the picture above
      const q = sh.getContext('2d');
      q.globalCompositeOperation = 'source-over';
      q.clearRect(0, 0, sh.width, sh.height);
      q.drawImage(cv, 0, 0, sh.width, sh.height);
      q.globalCompositeOperation = 'source-in';
      q.fillStyle = '#1c0a00';
      q.fillRect(0, 0, sh.width, sh.height); // tiny and black, so it blurs when enlarged: his shadow
      return o;
    };
    if (!this.lit) {
      this.lit = true;
      for (const l of [this.hemi, this.key, this.rim]) {
        l.layers.enable(1);
        l.layers.enable(2);
      }
    }
    const bg = S.background,
      auto = r.shadowMap.autoUpdate,
      alpha = r.getClearAlpha();
    S.background = null;
    r.shadowMap.autoUpdate = false;
    r.setClearAlpha(0);
    r.setScissorTest(true);
    try {
      if (drg) {
        // the dragon is nearer than the signs and the reels, and hides the villain anyway
        const was = v?.root.visible;
        if (v) v.root.visible = false;
        const o = (this.held = take('claws', 1, y[0], F.end));
        if (v) v.root.visible = was;
        if (o) {
          o.top = true;
          const g = o.cv.getContext('2d'),
            H = o.cv.height,
            f = F.u * 6 * n,
            G = g.createLinearGradient(0, H - f, 0, H);
          G.addColorStop(0, '#0000');
          G.addColorStop(1, '#000');
          g.globalCompositeOperation = 'destination-out';
          g.fillStyle = G;
          g.fillRect(0, H - f, W, f);
          g.globalCompositeOperation = 'source-over';
        }
        return;
      }
      this.sliced = take('slice', 1, y[0], y[1]);
      if (hold?.over.length) {
        const both = [v.armL.hand, v.armR.hand];
        for (const h of both) h.visible = hold.over.includes(h);
        r.clippingPlanes = hold.cut ? [hold.cut] : [];
        this.held = take('grips', 2, y[0], F.end);
        r.clippingPlanes = [];
        for (const h of both) h.visible = true;
      }
    } finally {
      S.background = bg;
      r.shadowMap.autoUpdate = auto;
      c.layers.set(0);
      r.setClearAlpha(alpha);
      r.setScissorTest(false);
    }
  }
  lay(g, u, o, from, to, alpha = 1) {
    const h = o.b - o.a;
    const box = (y) => {
      g.beginPath();
      g.rect(0, y, this.w, to - y);
      g.clip();
    };
    g.save();
    box(from);
    g.imageSmoothingEnabled = true;
    g.save();
    box(from + 3);
    g.globalAlpha = 0.45 * alpha;
    g.drawImage(o.sh, -u * 0.8, o.a + u * 0.9, this.w + u * 3.2, h);
    g.restore();
    g.globalAlpha = alpha;
    g.drawImage(o.cv, 0, o.a, this.w, h);
    g.restore();
  }
  paintFront(g, u) {
    const b = this.sliced;
    if (b) this.lay(g, u, b, b.a, b.b);
  }
  paintHands(g, u) {
    const a = this.held;
    if (a) this.lay(g, u, a, a.a, a.b, a.top ? 1 : Math.min(1, this.acts.grip * 1.6));
  }
}
