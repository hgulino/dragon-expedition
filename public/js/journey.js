// The expedition itself: travelling between the six places, the villain's card, the treasures and the finale.
import { cardBack, FACTORS } from './cards.js';
import { T, $, tween, wait, skip, PHONE } from './core.js';
import { bakeRegion, SPR } from './sprites.js';
import { REGIONS, PARTY, FLIGHT } from './regions.js';
import { liftOff, throughCloud } from './liftoff.js';
import { rand, canvas } from './util.js';
import { setRegion as audioRegion, sfx, duck, cry, cut, settle } from './audio.js';
import { game, reels, fx, logo } from './shared.js';
import { drawTrail, film, lights } from './layout.js';
import { dealCard, cardUp, now, nowCard, showPower, say, kick, refresh, pips } from './hud.js';
import { bn, banner, hideBanner, say1, bubble, thought } from './words.js';
import { low, celebrate } from './bonus.js';
import { introduce, unmask } from './intro.js';
import { attracting, stopAttract } from './attract.js';

// The villain's symbol, while Dr. Kilroy has his place on the reels: nothing else on them changes in the air.
let own = null;
// Dress the whole screen for a place. The caller hides the change behind the map or a wall.
export async function enterRegion(i, got = i) {
  const landing = i === game.region && own;
  own = null;
  game.told = false;
  if (game.stage.region) game.stage.resetFinale();
  game.region = i;
  game.held = got;
  const R = REGIONS[i];
  game.foe = !R.hero;
  if (landing) SPR.emperor = landing;
  await Promise.all([landing || bakeRegion(i), game.stage.fetch(i)]);
  game.stage.setRegion(i);
  game.stage.warm([game.stage.near.group, game.stage.drg.group]);
  reels.region = R;
  reels.buildFrame(game.dpr);
  fx.setDrift(R.weather.kind);
  audioRegion(R, attracting);
  document.documentElement.style.setProperty('--glow', R.glow);
  drawTrail();
  dealCard();
  now.style.visibility = '';
}
// After the finale: outside, in daylight, with Johnny in front, the others beside him and the dragon free in the sky.
export async function enterParty() {
  game.stage.resetFinale();
  await Promise.all([bakeRegion(PARTY), game.stage.fetch(PARTY)]);
  game.stage.setRegion(PARTY);
  game.stage.warm([game.stage.near.group, game.stage.drg.group]);
  reels.region = PARTY;
  reels.buildFrame(game.dpr);
  fx.setDrift(PARTY.weather.kind);
  audioRegion(REGIONS[4]);
  document.documentElement.style.setProperty('--glow', PARTY.glow);
  now.style.visibility = 'hidden';
  drawTrail();
}
// Up into the Aero Nomad, for the bonus on Mount Everest.
async function enterFlight() {
  own = SPR.emperor;
  await Promise.all([bakeRegion(FLIGHT), game.stage.fetch(FLIGHT)]);
  game.stage.setRegion(FLIGHT);
  game.stage.warm([game.stage.near.group, game.stage.drg.group]);
  fx.setDrift(FLIGHT.weather.kind);
  audioRegion(FLIGHT);
}
// Hides the screen while a bonus is set up behind it: falling stones, or on Mount Everest the balloon that has come for them.
export async function cover(mid) {
  const q = game.stage.play;
  if (!q && !game.foe) await introduce(); // no film without a model of the set
  const air = REGIONS[game.region].id === 'everest' && !game.stage.region.party,
    told = q && !q.half && !q.running;
  let mood;
  if (told) mood = await playStory();
  if (!air)
    return fx.trap(async () => {
      if (told) {
        endStory();
        game.stage.setMood(mood, true);
      }
      await mid?.();
    });
  if (game.stage.region.flight) return throughCloud(fx, mid);
  say('THE AERO NOMAD! DR. KILROY TO THE RESCUE!');
  const f = game.film;
  bubble('*Grab the rope!* I am most certainly not landing here!', game.L.W * 0.5, f ? f.top + f.h * 0.9 : game.L.H * 0.6, 2200);
  return liftOff(fx, async () => {
    if (told) endStory();
    await enterFlight();
    game.told = told;
    await mid?.();
  });
}
// Where a monster lives, the comic from the set's instructions is told around the bonus: on the way in somebody takes the gem and the monster wakes up
// (Dr. Kilroy in theft.js, Pippin Reed in hideout.js, Johnny Thunder in passage.js), and there it stops, until everything the bonus has won is counted.
// On Mount Everest (summit.js) it stops where only a balloon can help. This plays whichever half is next. The stones, or the balloon, that hide the screen
// come on top of the first one. dark: the lights are out already.
async function playStory(dark) {
  const S = game.stage,
    q = S.play,
    u = game.L.u,
    top = (y) => Math.max(game.film.top + u * 7, Math.min(game.film.top + game.film.h - u * 7, y)), // words stay on the picture
    // a tap on the button hurries to the end: then nobody says a word any more, and only the crash is heard
    speak = (...a) => skip.active || bubble(...a),
    shout = (...a) => skip.active || say1(...a),
    hear = (...a) => skip.active || sfx(...a),
    hush = () => document.querySelectorAll('.bubble,.comic').forEach((e) => e.remove());
  const glitter = (x, y) => {
      hear('gate', 1);
      for (let i = 0; i < 4; i++) wait(i * 170).then(() => fx.burst(x + rand(-4, 4) * u, y + rand(-4, 3) * u, 9));
    },
    roar = (text, x, y) => {
      if (!skip.active && !cry('roar')) sfx('roar');
      fx.quake = 0.9;
      shout(text, x, top(y), 9, -5, 1450, 'ad');
    },
    said = {
      meet: () => {
        hush();
        return introduce();
      },
      say: (text, at, ms) => speak(text, at()[0], top(at()[1]), ms),
      word: (text, at, size, tilt, ms) => shout(text, at()[0], top(at()[1]), size, tilt, ms, 'ad'),
      find: glitter,
      wake: () => {
        hush();
        hear('rumble', 900);
      },
    };
  const TALE = {
    jungle: () => ({
      ...said,
      step: (run) => hear('board', run),
      rustle: () => hear('bush'),
      pocket: () => hear('paper'),
      reveal: () => {
        hush();
        skip.active || S.lightning(); // thunder
      },
      bump: (x, y) => {
        hush();
        hear('slide');
        shout('Clonk!', x, top(y), 6, -8, 700, 'ad');
      },
      clatter: () => hear('board'),
      drop: () => hear('brick'),
      grab: (x, y) => {
        hear('collect', 6, fx.coin);
        fx.burst(x, y, 16);
      },
      roar: (x, y) => roar('Grrrrooooaarrr!', x, y),
      scream: () => hear('panic', 'kilroy', 0.9),
      slide: () => hear('slide'),
      crash: (n, x, y) => {
        if (skip.active) hush();
        if (!skip.active || n) sfx(['crack', 'smash'][n]);
        fx.quake = [0.5, 1.3][n];
        fx.puff(x, y, 3 + 2 * n, 0.8);
        shout(['Krrrk!', 'Crash!'][n], x + [u * 14, u * 8][n], top(y + [2, 0][n] * u), [6, 9][n], [-9, -8][n], 1000, 'ad');
      },
      stars: () => {
        if (!skip.active) cry('idle');
        speak('*Ouch!*', ...q.screen(q.cat.x, q.cat.up + 190, 0), 1700);
      },
    }),
    yeti: () => ({
      ...said,
      step: () => hear('snow'),
      snap: (n, x, y) => {
        hush();
        hear('snap', 0);
        fx.bang('255,255,255', 0.5);
        shout(n ? '?!' : 'Blitzz!', x + u * (n ? 4 : 9), top(y - u * 3), 7, 7, 900, n ? 'ad' : 'w');
      },
      pull: (x, y) => {
        hear('drawer');
        shout('Click!', x + u * 9, y - u * 7, 6, -6, 800, 'ad');
      },
      grab: (x, y) => {
        hear('collect', 6, fx.coin);
        fx.burst(x, y, 16);
      },
      creak: () => hear('door', 0.6),
      shut: () => hear('thud'),
      swing: (x, y) => {
        hush();
        hear('door', 1);
        shout('Wweerkk!', x, top(y), 8, -7, 1000, 'ad'); // as the hinge does in the comic
      },
      open: (x, y) => {
        sfx('icewall');
        fx.quake = 1.2;
        fx.puff(x, y, 6, 1, 'powder');
        fx.puff(x + u * 9, y, 3, 0.8, 'powder');
      },
      roar: (x, y) => roar('Rrrroooaarrr!', x, y),
      scream: (at) => {
        hush();
        hear('scream', 'pippin', 0.9);
        shout('Aaaaaah!', at()[0], top(at()[1]), 7, 6, 1100, 'w');
      },
      stomp: (x, y) => {
        hear('stomp');
        fx.quake = 0.5;
        fx.puff(x, y, 1, 0.5, 'powder');
      },
      trip: (x, y) => {
        hear('flop');
        fx.puff(x, y, 2, 0.5, 'powder');
      },
      blind: (x, y) => {
        hush();
        hear('snap', 0.3);
        fx.bang('255,255,255', 1);
        shout('Flaaash!', x, top(y - u * 12), 8, -6, 750, 'w');
      },
      grumf: (at) => shout('Grumf?!', at()[0], top(at()[1]), 7, 7, 1300, 'ad'),
      bump: (x, y) => {
        if (!skip.active) cry('idle');
        hear('thud');
        fx.quake = 1.1;
        fx.puff(x, y - u * 6, 4, 0.7, 'powder');
        shout('Klonk!', x - u * 8, top(y - u * 16), 7, -9, 1000, 'ad');
      },
    }),
    junchi: () => ({
      ...said,
      step: () => hear('patter'),
      click: (x, y) => {
        hush();
        hear('click');
        shout('Click!', x + u * 12, top(y + u * 6), 8, -14, 1000, 'ad');
      },
      jolt: (x, y) => {
        hush();
        hear('rumble', 2400);
        fx.quake = 0.5;
        fx.puff(x, y, 3, 0.7);
      },
      turn: (ms) => {
        hear('table', ms, 0.7, 1.1);
        shout('Rrii …', game.L.W * 0.3, top(1e5), 7, -6, 1100, 'ad');
      },
      whirl: (ms) => {
        hush();
        hear('table', ms, 1, 1.9);
        hear('gale', ms);
        hear('panic', 'johnny', 1);
        shout('Rrrrrr!', game.L.W * 0.24, top(0), 9, -12, 2100, 'ad');
      },
      lose: () => hear('whoosh'),
      klang: (x, y) => {
        hush();
        sfx('klang');
        fx.quake = 1.2;
        fx.burst(x, y, 22);
        shout('Klang!', x + u * 5, top(y + u * 12), 9, 9, 1100, 'ad');
      },
      back: (ms) => hear('table', ms, 1, 0.6),
      grr: (at) => {
        if (!skip.active && !cry('idle')) sfx('growl');
        shout('Grr …', at()[0], top(at()[1]), 5, -9, 1300, 'w');
      },
      roar: (x, y) => roar('Grrrooaarrr!', x, y),
      ram: (x, y) => {
        hush();
        hear('ram');
        skip.active || cry('roar');
        fx.quake = 0.7;
        shout('Uuhhh!', x + u * 8, top(y - u * 18), 9, -9, 1100, 'ad');
      },
      swung: (x, y) => {
        hush();
        hear('whoosh');
        hear('table', 2200, 1, 1.8);
        shout('Swunng!', x, top(y), 7, 5, 1200, 'w');
      },
      vrrr: (x, y, ms) => {
        hush();
        hear('table', ms, 1.7, 2.3);
        hear('gale', ms);
        shout('Vrrrr!', x, top(y), 10, -14, 1500, 'ad');
      },
      scream: (at) => {
        hear('scream', 'johnny', 1);
        shout('Aaaaah!', at()[0] + u * 12, top(at()[1]), 8, -12, 1100, 'ad');
      },
      land: (x, y) => {
        hush();
        hear('thud');
        fx.puff(x, y, 4, 0.8);
      },
      got: (x, y) => {
        hear('collect', 6, fx.coin);
        fx.burst(x, y, 16);
      },
      growl: (at) => {
        if (!skip.active && !cry('idle')) sfx('growl');
        shout('Ggggg!', at()[0], top(at()[1]), 5, -16, 1500, 'w');
      },
      dream: (at, ms) => skip.active || thought(SPR.loot5.still, at()[0], top(at()[1]), ms),
    }),
    everest: () => ({
      ...said,
      step: () => hear('snow'),
      powder: (x, y, n) => skip.active || fx.puff(x, y, n, 0.6, 'powder'),
      dive: (ms) => hear('plane', ms),
      vroom: (at) => shout('Vroooom!', at()[0] + u * 16, top(at()[1] - u * 12), 9, -9, 1300, 'ad'),
      sputter: (ms) => hear('sputter', ms),
      wrrr: (x, y) => shout('Wrrrr …', x, top(y), 8, 9, 1500, 'ad'),
      klonk: (x, y) => {
        hush();
        hear('bar');
        fx.quake = 0.4;
        shout('Klonk!', x - u * 10, top(y - u * 14), 7, -8, 900, 'ad');
      },
      creak: () => hear('creak'),
      tick: () => hear('pin'),
      plot: (at, ms) => skip.active || thought(crossed(SPR.explorer.still), at()[0], top(at()[1]), ms, 19),
      lens: (on) => (fx.lens = on ? () => game.film : null),
      hop: (x, y) => {
        hear('board', true);
        hear('creak');
        fx.puff(x, y, 1, 0.4, 'powder');
      },
      snap: (x, y) => {
        hush();
        hear('unpin');
        fx.burst(x, y, 10);
        shout('Snap!', x + u * 10, top(y - u * 9), 8, -8, 800, 'ad');
      },
      pluk: (x, y) => {
        hush();
        hear('bridge');
        hear('panic', 'johnny', 1);
        shout('Pluk!', x, top(y), 10, -10, 1000, 'ad');
      },
      vuak: (x, y) => {
        hush();
        hear('grab');
        fx.quake = 0.6;
        shout('Vuak!', x + u * 14, top(y - u * 10), 8, 7, 1000, 'ad');
      },
      help: (at) => speak('I take that back …', at()[0], top(at()[1]), 1900),
      burn: () => hear('burner', 1),
      pad: () => hear('board'),
      dig: (x, y) => {
        hear('flop');
        fx.puff(x, y, 3, 0.7, 'powder');
      },
      lift: () => hear('slide'),
      door: () => hear('creak'),
      axes: (x, y) => {
        hush();
        hear('axes');
        shout('Fmuuu!', x, top(y), 9, -10, 800, 'ad');
      },
      bam: (x, y) => {
        hear('ram');
        hear('panic', 'johnny', 1);
        fx.quake = 0.9;
        fx.puff(x, y, 2, 0.6, 'powder');
      },
      thump: (x, y) => {
        hush();
        hear('flop');
        fx.quake = 0.5;
        fx.puff(x, y, 4, 0.8, 'powder');
      },
      click: (x, y) => {
        hush();
        hear('click');
        shout('Click!', x, top(y + u * 4), 8, -14, 1000, 'ad');
      },
      svung: (x, y) => {
        hush();
        hear('svung');
        fx.quake = 0.9;
        shout('Svung!', x, top(y), 10, -7, 1200, 'ad');
      },
      yell: () => hear('scream', 'sinister', 1),
      splat: () => hear('flop'),
      grind: (ms) => hear('table', ms, 1, 0.8),
      got: (x, y) => {
        hear('collect', 6, fx.coin);
        fx.burst(x, y, 16);
      },
      dream: (at, ms) => skip.active || thought(SPR.site.fortress, at()[0], top(at()[1]), ms, 19),
    }),
  };
  document.body.classList.add('story');
  S.pushIn(false);
  if (dark) S.away = 1;
  else {
    await S.duck(true); // whoever stands at the glass leaves it and turns up in the scene
    await lights(false);
  }
  film(true);
  const mood = S.mood;
  S.setMood('base', true); // the colours of a bonus stay with the reels
  try {
    const tale = q.run(TALE[S.region.id]());
    lights(true);
    await tale;
    return mood;
  } catch (e) {
    endStory();
    throw e;
  }
}
// The head of somebody's symbol, crossed out in red
function crossed(pic) {
  const w = 460,
    h = 380,
    c = canvas(w, h),
    g = c.getContext('2d'),
    z = pic.width * 0.7,
    fade = g.createRadialGradient(w / 2, w / 2, w * 0.43, w / 2, w / 2, w * 0.5);
  g.drawImage(pic, pic.width * 0.13, pic.height * 0.06, z, (z * h) / w, 0, 0, w, h);
  fade.addColorStop(0, '#000');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in';
  g.scale(1, h / w);
  g.fillStyle = fade;
  g.fillRect(0, 0, w, w);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.strokeStyle = '#e0201c';
  g.lineWidth = w * 0.055;
  g.lineCap = 'round';
  for (const [a, b, y] of [
    [0.14, 0.86, 0.08],
    [0.87, 0.12, 0.11],
  ]) {
    g.beginPath();
    g.moveTo(w * a, h * y);
    g.lineTo(w * b, h * 0.92);
    g.stroke();
  }
  return c;
}
// Called where nobody can see it
function endStory() {
  if (!game.foe) unmask(); // somebody was in a hurry
  game.stage.play?.clear();
  game.stage.away = 0;
  fx.lens = null;
  document.querySelectorAll('.bubble,.comic').forEach((e) => e.remove());
  document.body.classList.remove('story');
  film(false);
}
// The other half of the story, when the bonus is over: how it ends for the monster, and who goes home with the gem. Then the adventurer stands at
// the glass again. mid: what else has to change while the screen is dark. Gives false where there is nothing left to tell.
export async function finishStory(mid) {
  const S = game.stage,
    air = S.region.flight && game.told;
  if (!air && (!S.play?.half || S.play.done)) return false;
  skip.off();
  duck(0.55, 90000); // the band plays on, but not over what is heard in the story
  if (air) {
    // down again on Mount Everest, where everything stands as it was left
    await lights(false);
    await enterRegion(game.region, game.held);
    await S.ready;
    S.play?.middle();
  }
  if (S.play) {
    await playStory(air);
    skip.off();
    await lights(false);
    endStory();
  }
  mid?.();
  S.take('hero');
  unmask(false);
  if (!S.heroUp) {
    if (!S.villain.beast) S.away = 1;
    S.duck(false); // nobody else ever stands there: the villain climbs up again
  }
  duck(1, 0);
  await lights(true);
  S.gesture(true);
  return true;
}
// The dragon is nowhere to be seen at Dragon Fortress until the finale has set him free.
export const dragonFree = () => game.region !== 5 || !!reels.region.party;
export async function travel(to, mid) {
  game.cycle++;
  sfx('whip');
  await fx.travel(game.region, to, async () => {
    await enterRegion(to);
    mid?.();
  });
}
// Arrival card in the style of the board game's character cards.
// The place's villain, or the adventurer where a monster is still hiding, arrives as a face-down card, spins up out of the dark and flips over.
export async function guardianCard() {
  if (T('map.cardMs') <= 0) return;
  const k = $('#card'),
    spin = k.firstElementChild,
    [front, back] = spin.children;
  for (const [c, src] of [
    [front, cardUp()],
    [back, (SPR.cardBack ||= cardBack(logo))],
  ]) {
    c.width = src.width;
    c.height = src.height;
    c.getContext('2d').drawImage(src, 0, 0);
  }
  const turn = (y, z, up, s) => {
      spin.style.transform = `translateY(${up}vh) rotateZ(${z}deg) rotateY(${y}deg) scale(${s})`;
    },
    mid = () => {
      const b = spin.getBoundingClientRect();
      return [b.left + b.width / 2, b.top + b.height / 2];
    };
  nowCard.style.opacity = 0;
  turn(180, 14, 90, 0.6);
  k.style.opacity = 1;
  k.style.display = 'flex';
  sfx('whoosh');
  duck(0.4, 1800);
  await tween(
    T('card.inMs'),
    (t) => {
      k.style.setProperty('--dark', Math.min(1, Math.max(0, t)));
      turn(180 - 360 * (1 - t), 14 * (1 - t) - 2, 90 * (1 - t), 0.6 + 0.34 * t);
    },
    'card.in',
    true,
  );
  sfx('paper');
  await wait(260, true);
  sfx('whoosh');
  let hit = false;
  await tween(
    T('card.flipMs'),
    (t) => {
      turn(180 * (1 - t), -2 * (1 - t), 0, 0.94 + 0.06 * t + 0.16 * Math.sin(Math.PI * Math.max(0, Math.min(1, t))));
      if (!hit && t > 0.6) {
        hit = true;
        sfx('stamp');
        if (!game.foe)
          sfx('win'); // one of us
        else if (!cry('roar')) sfx(game.region === 5 || game.region === 1 || game.region === 3 ? 'laugh' : 'growl');
        game.stage.gesture(true);
        fx.bang('255,220,150', 0.4);
        fx.burst(...mid(), 40);
      }
    },
    'card.flip',
    true,
  );
  k.classList.add('shine');
  await wait(T('map.cardMs'), true);
  k.classList.remove('shine');
  // it shrinks into its place under the logo and hands over its factors
  const a = spin.getBoundingClientRect(),
    b = nowCard.getBoundingClientRect(),
    dx = b.left + b.width / 2 - a.left - a.width / 2,
    dy = b.top + b.height / 2 - a.top - a.height / 2,
    z = b.width / a.width;
  sfx('whoosh');
  await tween(
    480,
    (t) => {
      k.style.setProperty('--dark', 1 - t);
      k.style.background = `rgba(0,0,0,${0.6 * (1 - Math.min(1, t))})`;
      spin.style.transform = `translate(${dx * t}px,${dy * t}px) scale(${1 + (z - 1) * t})`;
    },
    [0.5, 0, 0.3, 1],
    true,
  );
  k.style.display = 'none';
  k.style.background = '';
  nowCard.style.opacity = 1;
  if (game.server?.power) {
    showPower(game.server.power);
    say(game.server.power.map((p, i) => `${FACTORS[i][0]} +${p.now}`).join(' \u00b7 ') + ` \u00b7 FOR ${game.server.power[0].left} SPINS`);
    for (const i of [0, 1, 2]) {
      kick(i, '', true);
      await wait(140, true);
    }
  }
}
const slotPos = (i) => {
  const b = $('#trail').getBoundingClientRect();
  return [b.left + b.width * (0.1 + 0.16 * i), b.top + b.height * (0.5 + (i % 2 ? 0.02 : -0.02))];
};
// A finished bonus earns this stop's treasure.
export async function award(i = game.region) {
  const L = REGIONS[i].loot;
  duck(0.6, 1500);
  sfx('loot');
  fx.bang();
  bn.classList.add('low');
  banner(L.name, '', i < 5 ? `Treasure ${i + 1} of 6` : 'That is all six!');
  await fx.showLoot(i);
  fx.burst(L_().x, L_().y, 40);
  await wait(T('loot.holdMs'), true);
  hideBanner();
  const [x, y] = slotPos(i),
    s0 = fx.u * 46,
    s1 = fx.u * 6;
  fx.loot = null;
  sfx('whoosh');
  await fx.arc(
    L_().x,
    L_().y,
    x,
    y,
    T('loot.flyMs'),
    (g, px, py, t) => {
      const z = s0 + (s1 - s0) * t;
      g.drawImage(SPR['loot' + i].still, px - z / 2, py - z / 2, z, z);
    },
    'loot.fly',
    true,
  );
  game.held = i + 1;
  drawTrail();
  sfx('lock', i);
  fx.burst(x, y, 26);
  await wait(650, true);
  bn.classList.remove('low');
}
const L_ = () => ({ x: game.L.W / 2, y: game.L.H * 0.36 });
// All six pieces join the stone Guardian and win over the dragon.
export async function finale() {
  skip.off();
  cut('base');
  sfx('gong');
  const Y = (y) => Math.max(game.L.u * 9, y);
  document.body.classList.add('story');
  await game.stage.finale({
    start: () => {
      say('INSIDE THE TEMPLE OF THE GUARDIAN');
      duck(0.4, 2500);
    },
    hit: (i, x, y) => {
      sfx('lock', i);
      fx.burst(x, y, 34);
      fx.bang('255,220,130', 0.35);
    },
    wake: () => {
      sfx('wake');
      say('THE GUARDIAN AWAKENS!');
    },
    word: (t, x, y, size, tilt, ms = 1300) => {
      say1(t, x, Y(y), size, tilt, ms, 'ad');
      if (t === 'CLANK!') sfx('brick');
    },
    bubble,
    rumble: (ms) => {
      sfx('rumble', ms);
      fx.fountain = 0;
      say('RRUUUMMMMBLE!');
    },
    collapse: () => {
      sfx('collapse');
      fx.quake = 1.2;
      for (let i = 0; i < 14; i++) wait(i * 70).then(() => fx.puff(Math.random() * game.L.W, game.L.H * 0.36 * Math.random(), 1, 1.6));
    },
    reveal: () => {
      document.querySelectorAll('.bubble').forEach((e) => e.remove());
      say('THE GOLDEN DRAGON!');
      sfx('growl');
    },
    flash: () => {
      sfx('snap');
      fx.bang('255,255,255', 0.28);
    },
    claim: () => {
      sfx('roar');
      fx.bang('255,230,150', 1);
      low(true);
      banner('DRAGON CLAIMED!', '', 'Shield, sword and helmet united. The expedition is complete!', true);
      sfx('big');
    },
  });
  await wait(2600, true);
  fx.fountain = 0;
  await hideBanner();
  low(false);
  game.stage.dragonReturn();
  game.stage.pushIn(false);
  await wait(350, true);
  wait(2300).then(() => document.body.classList.remove('story'));
  say1('The End ...?', game.L.W / 2, game.L.H * 0.3, 11, -4, 2300, 'ad');
  await wait(2200, true);
}
// Leaving a feature: on to the next stop if the bonus earned one, otherwise the booby trap again.
export async function leave(mid) {
  const to = game.playing?.travel;
  if (!REGIONS[to]) {
    const again = () => {
      mid?.();
      game.stage.play?.reset();
      game.stage.take('hero');
      unmask(false);
    };
    if (await finishStory(again)) return;
    return game.stage.region.flight
      ? throughCloud(fx, async () => {
          mid?.();
          await enterRegion(game.region, game.held);
        })
      : fx.trap(async () => again());
  }
  const tidy = () => {
    pips(null);
    reels.exitHold();
    reels.useGiant = false;
    reels.theme = 'base';
    game.stage.excite = 0;
  };
  if (!(await finishStory(tidy))) {
    skip.off();
    tidy();
  }
  await award();
  if (game.region === 5) {
    await finale();
    if (game.playing.party) await celebrate(game.playing.party);
  }
  skip.off();
  if (game.playing.last && !PHONE && game.playing.party) {
    mid?.();
    return;
  } // the ticket comes next, and the party goes on around it until it is scanned
  if (game.playing.last)
    return fx.trap(async () => {
      mid?.();
      await (PHONE ? enterRegion(to) : enterRegion(game.region, 6));
    }); // the end of the game: the ticket comes next, and the story stays here until it is scanned
  say(`NEXT STOP: ${REGIONS[to].name.toUpperCase()}`);
  settle();
  await travel(to, mid);
  skip.off();
  await guardianCard();
}
// The server moved us while idle: the attract tour or the location switcher. In a new game the wheel comes first, then the journey.
export async function catchUp() {
  if (
    game.playing ||
    game.busyLocal ||
    !game.server ||
    game.server.region === game.region ||
    (game.server.spun === false && game.server.wheel?.length && (game.server.busy || !attracting))
  )
    return;
  game.busyLocal = true;
  if (!game.waiting) skip.off();
  const att = attracting;
  if (att) bn.style.display = 'none';
  try {
    while (game.server.region !== game.region) await travel(game.server.region);
    await guardianCard();
  } finally {
    game.busyLocal = false;
    if (!att && game.idleSince !== Infinity) game.idleSince = performance.now();
    refresh();
  }
}
export async function warp(i) {
  while (game.busyLocal || game.playing) await wait(50);
  game.busyLocal = true;
  stopAttract();
  game.cycle++;
  reels.hl = null;
  try {
    await enterRegion(i);
  } finally {
    game.busyLocal = false;
    game.idleSince = performance.now();
    refresh();
  }
}
