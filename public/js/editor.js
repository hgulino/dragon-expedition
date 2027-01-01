// The scene editor (/scenes.html): puts LEGO models from Studio or any LDraw program into the places of the game.
import { THREE } from './models.js';
import { OrbitControls } from '../vendor/addons/controls/OrbitControls.js';
import { $, comma } from './core.js';
import { signIn } from './login.js';
import { REGIONS, HIDE } from './regions.js';
import { Stage } from './stage.js';
import { loadParts } from './ldraw.js';
import { loadMonsters } from './monsters.js';
import { loadDragon } from './dragon.js';
import { loadFonts } from './cards.js';
import { builds, unpack, stand, MATERIAL } from './builds.js';
import { expand, rough, bake } from './bake.js';

// The part of the screen above the reels, and what lies over it: name, left, top, width, height as shares of it
const SCREENS = {
  'iPad sideways': {
    screen: { w: 1194, h: 834 },
    h: 397,
    frame: { top: 54, hip: 376, width: 478 }, // the room for the villain, as layout.js gives it
    boxes: [
      ['Logo', 0.02, 0.076, 0.347, 0.441],
      ['Grand prize', 0.659, 0.021, 0.321, 0.32],
      ['Jackpots', 0.207, 0.731, 0.587, 0.16],
    ],
  },
  'iPad upright': {
    screen: { w: 834, h: 1194 },
    h: 627,
    frame: { top: 154, hip: 606, width: 550 },
    boxes: [
      ['Logo', 0.02, 0.048, 0.388, 0.218],
      ['Grand prize', 0.435, 0.013, 0.545, 0.217],
      ['Jackpots', 0.03, 0.811, 0.94, 0.12],
    ],
  },
  Phone: {
    screen: { w: 412, h: 892 },
    h: 524,
    frame: { top: 76, hip: 513, width: 272 },
    boxes: [
      ['Logo', 0.02, 0.028, 0.388, 0.129],
      ['Grand prize', 0.435, 0.008, 0.545, 0.128],
      ['Jackpots', 0.03, 0.888, 0.94, 0.071],
    ],
  },
};
const FIELDS = [
  ['x', 'Left, right', -20, 20, 0.1],
  ['z', 'Far, near', -40, 6, 0.1],
  ['y', 'Down, up', -10, 15, 0.1],
  ['turn', 'Turn', -180, 180, 1],
  ['size', 'Size', 0.05, 2, 0.01],
];
const HEAVY = 400000; // faces in one place that an older tablet can still draw smoothly

let key = '', // proves to the server that somebody signed in
  list = { hide: {}, items: [] },
  place = 0,
  chosen = null,
  stage = null,
  shape = 'iPad sideways',
  orbit = null,
  looking = false,
  actors = true,
  dirty = false,
  busy = false;
const models = new Map(); // id -> { full: every face of it, box: what is on show, stale: has to be baked again }

const note = (t) => {
  $('#note').textContent = t;
};
const progress = (k) => {
  $('#bar').style.visibility = k === null ? 'hidden' : 'visible';
  $('#bar b').style.width = (k || 0) * 100 + '%';
};
const here = () => list.items.filter((i) => i.place === REGIONS[place].id);
const press = (text, go, kind = '') => Object.assign(document.createElement('button'), { textContent: text, onclick: go, className: kind });
const change = () => {
  dirty = true;
  note('Not saved yet.');
};

async function send(path, body) {
  const r = await fetch(path, { method: 'POST', headers: { 'X-Key': key, 'Content-Type': 'application/octet-stream' }, body }),
    m = await r.json();
  if (!r.ok) throw new Error(m.error || 'That did not work.');
  return m;
}
async function bytes(path) {
  const r = await fetch(path);
  if (!r.ok) throw new Error('A file of this model is missing. Take it out and add it again.');
  return r.arrayBuffer();
}

// ---------- models ----------
const put = (i, box) => {
  const m = models.get(i.id) || {};
  m.box?.removeFromParent();
  m.box?.traverse((o) => o.geometry?.dispose());
  m.box = box;
  box.userData.item = i;
  stand(box, i);
  models.set(i.id, m);
  if (i.place === REGIONS[place].id) {
    stage.set.group.add(box);
    settle();
  }
  return m;
};
// What grows in a place makes room for the models, as it does in the game
const settle = () =>
  stage.set.nature?.settle(
    here()
      .map((i) => models.get(i.id)?.box)
      .filter((o) => o?.parent),
    stage.set.hide.includes('plate'),
  );
// All of a model, not only what the game's camera sees: needed as soon as it is moved, or looked at from another side.
async function whole(i) {
  const m = models.get(i.id) || {};
  if (m.full) return m;
  return (m.loading ||= (async () => {
    const full = expand(await bytes(`/builds/${i.id}.raw`));
    put(i, rough(full, MATERIAL)).full = full;
    return models.get(i.id);
  })());
}
async function showPlace(n) {
  place = n;
  chosen = null;
  $('#places').childNodes.forEach((b, i) => b.classList.toggle('p', i === n));
  for (const m of models.values()) m.box?.removeFromParent(); // they stay in memory; the place itself is thrown away
  const R = REGIONS[n];
  await stage.photo(n);
  stage.setRegion(n);
  rebuild(); // setRegion brings the saved models; here they have to be the ones that are being moved
  for (const i of here()) {
    const m = models.get(i.id);
    if (m?.box) put(i, m.box);
    else put(i, unpack(await bytes(`/builds/${i.id}.bin?v=${i.v}`)));
  }
  panel();
  $('#hide').replaceChildren(
    ...Object.entries(HIDE).map(([k, text]) => {
      const l = document.createElement('label'),
        c = Object.assign(document.createElement('input'), { type: 'checkbox', checked: !!list.hide[R.id]?.includes(k) });
      l.className = 'tick';
      c.onchange = () => {
        const s = new Set(list.hide[R.id]);
        c.checked ? s.add(k) : s.delete(k);
        list.hide[R.id] = [...s];
        change();
        rebuild();
      };
      l.append(c, text);
      return l;
    }),
  );
  cast();
}
// The place again, without what was taken out
function rebuild() {
  for (const m of models.values()) m.box?.removeFromParent();
  stage.dress(list.hide[REGIONS[place].id] || []);
  for (const i of here()) if (models.get(i.id)?.box) stage.set.group.add(models.get(i.id).box);
  settle();
}
function panel() {
  const items = here();
  $('#models').replaceChildren(
    ...(items.length
      ? items.map((i) => press(`${i.name}  (${comma(i.parts)} parts)`, () => choose(i), i === chosen ? 'p' : ''))
      : [Object.assign(document.createElement('p'), { className: 'dim', textContent: 'None yet.' })]),
  );
  $('#fields').replaceChildren();
  if (!chosen) return;
  for (const [k, text, min, max, step] of FIELDS) {
    const row = document.createElement('div'),
      r = Object.assign(document.createElement('input'), { type: 'range', min, max, step, value: chosen[k] }),
      n = Object.assign(document.createElement('input'), { type: 'number', step, value: +chosen[k].toFixed(2) });
    row.className = 'row';
    r.setAttribute('aria-label', text);
    n.setAttribute('aria-label', text + ', number');
    r.oninput = () => {
      n.value = r.value;
      move({ [k]: +r.value });
    };
    n.onchange = () => {
      if (n.value === '' || !Number.isFinite(+n.value)) return;
      r.value = n.value;
      move({ [k]: +n.value });
    };
    row.append(Object.assign(document.createElement('span'), { textContent: text }), r, n);
    $('#fields').append(row);
  }
  $('#fields').append(
    press('Stand on the ground', () => {
      move({ y: 0 });
      panel();
    }),
    press('Take out', () => {
      if (!confirm(`Take ${chosen.name} out of this place? Its file here is deleted when you save.`)) return;
      models.get(chosen.id)?.box?.removeFromParent();
      models.delete(chosen.id);
      list.items = list.items.filter((i) => i !== chosen);
      chosen = null;
      settle();
      change();
      panel();
    }),
  );
}
async function choose(i) {
  chosen = i;
  panel();
  try {
    await whole(i);
  } catch (e) {
    note(e.message);
  }
}
function move(o) {
  if (!chosen || busy) return;
  Object.assign(chosen, o);
  const m = models.get(chosen.id);
  if (!m) return;
  m.stale = true;
  stand(m.box, chosen);
  settle();
  change();
}
async function add(file) {
  if (busy) return;
  busy = true;
  try {
    note(`Reading ${file.name}...`);
    const m = await send('/api/builds/new', file),
      full = expand(await bytes(`/builds/${m.id}.raw`)),
      // big enough to be the landmark of the place, never bigger than it is in real life next to the figures
      size = Math.min(1, 15 / full.size[0], 12 / full.size[1], 14 / full.size[2]),
      i = {
        id: m.id,
        name: file.name.replace(/\.\w+$/, '').slice(0, 80),
        place: REGIONS[place].id,
        x: 0,
        y: 0,
        z: -8.6,
        turn: 0,
        size: +size.toFixed(3),
        parts: m.parts,
        faces: 0,
        v: 0,
      };
    list.items.push(i);
    Object.assign(put(i, rough(full, MATERIAL)), { full, stale: true });
    chosen = i;
    dirty = true;
    panel();
    const groups = m.missing.filter((n) => /group|submodel/.test(n)),
      parts = m.missing.filter((n) => !groups.includes(n)),
      swapped = Object.entries(m.swapped);
    note(
      [
        `${i.name}: ${comma(m.parts)} parts. Not saved yet.`,
        groups.length &&
          `${groups.length} groups of parts are not in this file, so pieces of it are missing. Studio leaves groups inside groups out of LDraw exports. Add the Studio file (.io) instead.`,
        parts.length && `Parts that Studio's library does not have: ${parts.slice(0, 12).join(', ')}${parts.length > 12 ? '...' : ''}`,
        swapped.length &&
          `Shown without their print or in another version: ${swapped
            .slice(0, 8)
            .map((s) => s[0])
            .join(', ')}${swapped.length > 8 ? '...' : ''}`,
      ]
        .filter(Boolean)
        .join('\n'),
    );
  } catch (e) {
    note(e.message);
  }
  busy = false;
}
async function save() {
  if (busy) return;
  busy = true;
  $('#save').disabled = true;
  try {
    const todo = list.items.filter((i) => models.get(i.id)?.stale);
    for (const [n, i] of todo.entries()) {
      note(`Getting ${i.name} ready...`);
      const m = await whole(i),
        done = await bake(m.full, i, (k) => progress((n + k) / todo.length));
      await send('/api/builds/' + i.id, done.data);
      i.faces = done.faces;
      i.v = Date.now();
      m.stale = false;
      m.loading = m.full = null;
      put(i, unpack(done.data)); // what the game will show from now on
    }
    await send('/api/builds', JSON.stringify(list));
    dirty = false;
    const n = here().reduce((s, i) => s + i.faces, 0);
    note(
      `Saved. The main screen shows it as soon as no spin is playing.\nThis place now has ${comma(n)} faces of your models: ${n > HEAVY ? 'a lot, older tablets may slow down. Take out a model or parts nobody sees.' : 'fine for the tablet.'}`,
    );
  } catch (e) {
    note(e.message);
  }
  progress(null);
  $('#save').disabled = false;
  busy = false;
}

// ---------- the picture ----------
function cast() {
  const S = stage;
  S.drg.group.removeFromParent(); // the dragon would fly through the picture
  if (!S.villain) return;
  if (actors) S.scene.add(S.villain.root);
  else S.villain.root.removeFromParent();
}
function fit() {
  const { screen, h, frame, boxes } = SCREENS[shape],
    room = $('#see').clientWidth,
    tall = Math.max(320, innerHeight - 190),
    k = Math.min(room / screen.w, tall / h),
    f = $('#frame');
  f.style.width = screen.w * k + 'px';
  f.style.height = h * k + 'px';
  stage.frame = frame;
  stage.resize(screen.w, h, Math.min(2, k * devicePixelRatio), 0, screen);
  stage.renderer.domElement.style.width = stage.renderer.domElement.style.height = '100%';
  f.querySelectorAll('i').forEach((e) => e.remove());
  for (const [text, x, y, w, hh] of boxes) {
    const e = document.createElement('i');
    e.textContent = text;
    Object.assign(e.style, { left: x * 100 + '%', top: y * 100 + '%', width: w * 100 + '%', height: hh * 100 + '%' });
    f.append(e);
  }
}
function pointer() {
  const cv = $('#frame canvas'),
    ray = new THREE.Raycaster(),
    spot = (e, y) => {
      const b = cv.getBoundingClientRect();
      ray.setFromCamera(
        new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2),
        stage.camera,
      );
      const p = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), new THREE.Vector3());
      return p && p.z < 12 && p.z > -70 ? p : null;
    };
  let grab = null;
  cv.addEventListener('pointerdown', (e) => {
    if (looking || !chosen) return;
    cv.setPointerCapture(e.pointerId);
    grab = { p: spot(e, chosen.y), x: chosen.x, z: chosen.z, turn: chosen.turn, at: e.clientX };
  });
  cv.addEventListener('pointermove', (e) => {
    if (!grab || !chosen) return;
    if (e.shiftKey) move({ turn: ((((grab.turn + (e.clientX - grab.at) * 0.5 + 180) % 360) + 360) % 360) - 180 });
    else {
      const p = spot(e, chosen.y);
      if (p && grab.p) move({ x: +(grab.x + p.x - grab.p.x).toFixed(2), z: +Math.min(6, grab.z + p.z - grab.p.z).toFixed(2) });
    }
  });
  cv.addEventListener('lostpointercapture', () => {
    grab = null;
    panel();
  });
  cv.addEventListener(
    'wheel',
    (e) => {
      if (looking || !chosen) return;
      e.preventDefault();
      move({ size: +Math.min(10, Math.max(0.01, chosen.size * Math.exp(-e.deltaY * 0.0008))).toFixed(3) });
      panel();
    },
    { passive: false },
  );
}
async function start() {
  note('Unpacking the expedition...');
  await Promise.all([loadParts(), loadMonsters(), loadFonts()]);
  await loadDragon();
  list = { hide: {}, items: [], ...(await builds(true)) };
  stage = new Stage($('#frame canvas'));
  REGIONS.forEach((R, i) => $('#places').append(press(`${i + 1}. ${R.name}`, () => showPlace(i))));
  await showPlace(0);
  fit();
  addEventListener('resize', fit);
  pointer();
  orbit = new OrbitControls(stage.camera, $('#frame canvas'));
  orbit.enabled = false;
  let last = performance.now();
  const frame = (now) => {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = Math.min(0.1, Math.max(0, now - last) / 1000);
    last = now;
    if (!looking) return stage.update(dt);
    const p = stage.camera.position.clone(),
      q = stage.camera.quaternion.clone();
    stage.update(dt);
    stage.camera.position.copy(p);
    stage.camera.quaternion.copy(q);
    orbit.update();
    stage.renderer.render(stage.scene, stage.camera);
  };
  requestAnimationFrame(frame);
  for (const k in SCREENS) $('#screen').append(new Option(k));
  $('#screen').onchange = (e) => {
    shape = e.target.value;
    fit();
  };
  $('#around').onclick = async () => {
    looking = orbit.enabled = !looking;
    $('#around').textContent = looking ? 'Back to the view of the game' : 'Look around';
    if (!looking) return;
    orbit.target.set(chosen?.x || 0, 4, chosen?.z ?? -6);
    for (const i of here()) await whole(i).catch(() => {});
  };
  $('#cast').onclick = () => {
    actors = !actors;
    $('#cast').textContent = actors ? 'Hide the characters' : 'Show the characters';
    cast();
  };
  $('#guides').onclick = () => {
    const on = $('#frame').classList.toggle('bare');
    $('#frame')
      .querySelectorAll('i')
      .forEach((e) => (e.hidden = on));
    $('#guides').textContent = on ? 'Show the outlines' : 'Hide the outlines';
  };
  const drop = $('#drop'),
    file = $('#file');
  drop.onclick = () => file.click();
  drop.onkeydown = (e) => ['Enter', ' '].includes(e.key) && (e.preventDefault(), file.click());
  file.onchange = () => {
    if (file.files[0]) add(file.files[0]);
    file.value = '';
  };
  addEventListener('dragover', (e) => {
    e.preventDefault();
    drop.classList.add('on');
  });
  addEventListener('dragleave', () => drop.classList.remove('on'));
  addEventListener('drop', (e) => {
    e.preventDefault();
    drop.classList.remove('on');
    if (e.dataTransfer.files[0]) add(e.dataTransfer.files[0]);
  });
  $('#save').onclick = save;
  addEventListener('beforeunload', (e) => dirty && e.preventDefault());
  note('');
  if (location.search.includes('debug')) window.dbg = { stage, list, models, THREE };
}
signIn({ admin: (m) => (key = m.uploadKey) }, start);
