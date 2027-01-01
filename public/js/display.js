// The main screen: starts everything up, and runs the loop that draws each frame.
import { loadFonts } from './cards.js';
import { loadParts } from './ldraw.js';
import { loadMonsters } from './monsters.js';
import { Sharpness } from './sharpness.js';
import { PHONE, tick, wait, T, $, mine, connect, skip, setTuning, curveOf, short, load } from './core.js';
import { initSprites, bakeRegion, SPR } from './sprites.js';
import { loadDragon } from './dragon.js';
import { paperCss } from './parchment.js';
import { Stage } from './stage.js';
import { setWind, startAudio, music, sfx, audition } from './audio.js';
import { game, reels, fx, g, params, glc } from './shared.js';
import { sharp, layout } from './layout.js';
import { waitingWheel, playWhenFree } from './round.js';
import { attracting, attract, stopAttract } from './attract.js';
import { tkOn, showState } from './signs.js';
import { comic, bn, banner, bubble, say1 } from './words.js';
import { enterRegion, warp } from './journey.js';
import { preview } from './preview.js';
import { say, setWin, drawPips } from './hud.js';
import { watch, watched } from './soundlog.js';
import { builds } from './builds.js';
import './pages.js';

// ---------- main loop ----------
let last = 0,
  gloom = 0;
const sharpness = new Sharpness(
  (k) => {
    game.glDpr = k;
    game.stage.renderer.shadowMap.enabled = game.stage.key.castShadow = k > 0.7;
    sharp();
    game.stage.update(0);
  },
  PHONE ? 0.64 : 0.5,
);
function step(dt) {
  tick(dt);
  reels.update(dt);
  game.stage.thump = reels.kick;
  if (!game.stage.still) game.stage.update(dt);
  fx.gust = game.stage.gust;
  setWind(game.stage.gust);
  fx.update(dt);
  g.setTransform(game.dpr, 0, 0, game.dpr, 0, 0);
  g.clearRect(0, 0, game.L.W, game.L.H);
  gloom += ((game.stage.ending && game.stage.vault ? 1 : 0) - gloom) * Math.min(1, dt * 3);
  const k = fx.quake * game.L.u * 0.55 * T('cam.shake'),
    qx = k * (Math.random() - 0.5) * 2,
    qy = k * (Math.random() - 0.5) * 2;
  if (k || shook) {
    $('#hud').style.transform = k ? `translate(${qx}px,${qy}px)` : '';
    shook = !!k;
  }
  if (fx.quake > 0.2) game.stage.shake = Math.max(game.stage.shake, fx.quake * 0.5);
  if (k) g.translate(qx, qy);
  if (game.film) {
    // nothing but the picture, and no dust on the black bars; only the stones that end it cover everything
    g.save();
    g.beginPath();
    g.rect(0, fx.wall ? 0 : game.film.top, game.L.W, fx.wall ? game.L.H : game.film.h);
    g.clip();
    fx.draw(g);
    g.restore();
    return;
  }
  game.stage.paintFront(g, game.L.u);
  reels.draw(g);
  if (gloom > 0.01) {
    const B = reels.board;
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = `rgba(2,3,7,${gloom * T('over.reels')})`;
    g.fillRect(B.x, B.y - 99, B.w, B.h + 199);
    g.globalCompositeOperation = 'source-over';
  }
  drawPips(g);
  game.stage.paintHands(g, game.L.u);
  fx.draw(g);
}
const watchSounds = (on) => watch(on, (list) => game.net?.send({ t: 'heard', list }));
let shook = false,
  began = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const real = (now - last) / 1000;
  last = now;
  step(Math.min(0.1, Math.max(0, real)));
  // On slower devices, trade 3D sharpness for smoothness.
  if (!params.has('hq')) sharpness.frame(real, !game.busyLocal && now - began > 8000);
  waitingWheel();
  if (!game.playing && !game.busyLocal && !game.handpay && !attracting && !tkOn && !PHONE && game.server && now - game.idleSince > 25000)
    attract();
}

async function boot() {
  document.body.classList.toggle('phone', PHONE);
  paperCss();
  layout();
  await Promise.all([loadParts(), loadMonsters(), loadFonts()]);
  await loadDragon();
  await initSprites();
  game.region = (
    await load('/api/region', mine)
      .then((r) => r.json())
      .catch(() => ({ region: 0 }))
  ).region;
  await bakeRegion(game.region, (p) => {
    $('#load').textContent = `Unpacking the expedition... ${Math.round(p * 100)}%`;
  });
  game.stage = new Stage(glc);
  fx.onBoulder = comic;
  reels.onStop = (i) => (i < 0 ? game.stage.acts.spin() : game.stage.acts.stop(i));
  game.stage.mayChase = () =>
    !game.busyLocal &&
    !game.handpay &&
    !fx.map &&
    !fx.wall &&
    !game.stage.busy &&
    bn.style.display !== 'flex' &&
    (!game.playing || !(game.playing.luck || game.playing.base?.hold || game.playing.free)) &&
    $('#card').style.display !== 'flex';
  await enterRegion(game.region);
  layout();
  game.stage.update(0.016);
  addEventListener('resize', layout);
  $('#load').textContent = PHONE ? 'TAP HERE TO START' : 'TAP TO START';
  const go = () => {
    $('#start').style.display = 'none';
    startAudio().catch(console.error);
    music('base');
    if (!params.has('auto') && !PHONE) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
    navigator.wakeLock?.request('screen').catch(() => {});
    game.idleSince = performance.now();
    last = performance.now();
    requestAnimationFrame(frame);
    game.net = connect('display', {
      open: () => {
        $('#offline').style.display = 'none';
      },
      close: () => {
        $('#offline').textContent = 'Reconnecting to the game server...';
        $('#offline').style.display = 'block';
      },
      state: showState,
      round: (m) => playWhenFree(m.round),
      warp: (m) => warp(m.i),
      slam: () => skip.on(),
      tuning: (m) => {
        setTuning(m.tuning);
        game.stage.setPaths();
        game.stage.fitVillain();
      },
      preview: (m) => preview(m.what),
      builds: async () => {
        // something was changed on the scene editor: build this place again as soon as nothing is going on
        await builds(true);
        while (game.playing || game.busyLocal || game.waiting || game.handpay || game.stage.busy) await wait(300);
        if (!game.stage.region.party) await enterRegion(game.region, game.held);
      },
      sounds: (m) => (m.play ? audition(m.play) : watchSounds(m.on ?? !watched())),
      attract: () => {
        game.idleSince = -Infinity;
      },
      broke: () => {
        stopAttract();
        say('NOT ENOUGH STUDS FOR THAT BET. PICK A SMALLER ONE');
      },
      handpayCleared: () => {},
      still: (m) => {
        if (m.on) say('STILL THERE? TAP THE BUTTON DECK');
      },
      welcome: (m) => {
        stopAttract();
        setWin(0);
        game.idleSince = performance.now();
        sfx('big');
        say(`WELCOME, ${m.name}!`);
      },
      locked: () => {
        $('#offline').textContent = 'This screen is locked out. The attendant can unlock screens.';
        $('#offline').style.display = 'block';
      },
    });
  };
  if (params.has('sounds')) watchSounds(true);
  if (params.has('auto')) go();
  else $('#start').addEventListener('click', go, { once: true });
  addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !e.repeat) {
      e.preventDefault();
      game.net?.send({ t: 'play' });
    }
    if (e.code === 'KeyS' && !e.repeat) watchSounds(!watched());
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      navigator.wakeLock?.request('screen').catch(() => {});
      startAudio();
    }
  });
}
if (params.has('debug'))
  window.dbg = {
    reels,
    fx,
    banner,
    bubble,
    comic,
    say1,
    get stage() {
      return game.stage;
    },
    step,
    SPR,
    get playing() {
      return game.playing;
    },
    T,
    curveOf,
    short,
  };
boot().catch((e) => {
  console.error(e);
  $('#load').textContent = 'Could not start 3D graphics: ' + e.message;
});
