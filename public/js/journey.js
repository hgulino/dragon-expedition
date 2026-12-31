// The expedition itself: travelling between the six places, the villain's card, the treasures and the finale.
import { cardBack, FACTORS } from './cards.js';
import { T, $, tween, wait, skip, PHONE } from './core.js';
import { bakeRegion, SPR } from './sprites.js';
import { REGIONS, PARTY, FLIGHT } from './regions.js';
import { liftOff, throughCloud } from './liftoff.js';
import { setRegion as audioRegion, sfx, duck, cry, cut, settle } from './audio.js';
import { game, reels, fx, logo } from './shared.js';
import { drawTrail } from './layout.js';
import { dealCard, now, nowCard, showPower, say, kick, refresh, pips } from './hud.js';
import { bn, banner, hideBanner, say1, bubble } from './words.js';
import { low, celebrate } from './bonus.js';
import { attracting, stopAttract } from './attract.js';

// Dress the whole screen for a place. The caller hides the change behind the map or a wall.
export async function enterRegion(i, got = i) {
  if (game.stage.region) game.stage.resetFinale();
  game.region = i;
  game.held = got;
  const R = REGIONS[i];
  await Promise.all([bakeRegion(i), game.stage.fetch(i)]);
  game.stage.setRegion(i);
  game.stage.warm([game.stage.near.group, game.stage.drg.group]);
  reels.region = R;
  reels.buildFrame(game.dpr);
  fx.setDrift(R.weather.kind);
  audioRegion(R);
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
  await Promise.all([bakeRegion(FLIGHT), game.stage.fetch(FLIGHT)]);
  game.stage.setRegion(FLIGHT);
  game.stage.warm([game.stage.near.group, game.stage.drg.group]);
  fx.setDrift(FLIGHT.weather.kind);
  audioRegion(FLIGHT);
}
// Hides the screen while a bonus is set up behind it: falling stones, or on Mount Everest the balloon that has come for them.
export async function cover(mid) {
  if (REGIONS[game.region].id !== 'everest' || game.stage.region.party) return fx.trap(mid);
  if (game.stage.region.flight) return throughCloud(fx, mid);
  say('THE AERO NOMAD! DR. KILROY TO THE RESCUE!');
  bubble('*Grab the rope!* I am most certainly not landing here!', game.L.W * 0.5, game.L.H * 0.6, 2200);
  return liftOff(fx, async () => {
    await enterFlight();
    await mid?.();
  });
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
// The place's villain arrives as a face-down card, spins up out of the dark and flips over.
export async function guardianCard() {
  if (T('map.cardMs') <= 0) return;
  const k = $('#card'),
    spin = k.firstElementChild,
    [front, back] = spin.children;
  for (const [c, src] of [
    [front, SPR.card],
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
        if (!cry('roar')) sfx(game.region === 5 || game.region === 1 || game.region === 3 ? 'laugh' : 'growl');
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
      banner('DRAGON CLAIMED!', '', 'All six treasures united. The expedition is complete!', true);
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
  if (!REGIONS[to])
    return game.stage.region.flight
      ? throughCloud(fx, async () => {
          mid?.();
          await enterRegion(game.region, game.held);
        })
      : fx.trap(mid);
  skip.off();
  pips(null);
  reels.exitHold();
  reels.useGiant = false;
  reels.theme = 'base';
  game.stage.excite = 0;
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
