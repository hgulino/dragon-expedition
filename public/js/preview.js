// The previews of the tuning page: any animation on its own.
import { skip, wait, T } from './core.js';
import { REGIONS } from './regions.js';
import { sfx, music, roll, lastPlace } from './audio.js';
import { game, reels, fx } from './shared.js';
import { stopAttract, film } from './attract.js';
import { treasureWheel } from './round.js';
import { tkOn } from './signs.js';
import { land, celebrate, bigWin, luck, poundReels, tossChests, oneLeft, lightsUp, drumRoll, burn } from './bonus.js';
import { gameOver, outOfStuds, showSaver, riskItAll } from './endings.js';
import { travel, guardianCard, enterRegion, award, finale, cover, finishStory } from './journey.js';
import { drawTrail } from './layout.js';
import { setWin, say, kick, countUp, winPos, refresh } from './hud.js';

const STORY = {
  theft: { at: 0, needs: 'NEEDS SET 7411 IN THE JUNGLE (SCENE EDITOR)' },
  hideout: { at: 2, needs: "NEEDS SET 7412 AT THE YETI'S HIDEOUT (SCENE EDITOR)" },
  summit: { at: 3, needs: 'NEEDS SET 7417 AT MOUNT EVEREST (SCENE EDITOR)' },
  passage: { at: 4, needs: 'NEEDS SET 7413 AT THE PASSAGE OF JUN-CHI (SCENE EDITOR)' },
};

// ---------- previews from the tuning page ----------
let latest = 0;
// One that is asked for while something else is on comes right after it. Asked for twice, only the last one comes.
export async function preview(what) {
  const me = ++latest;
  while (game.playing || game.busyLocal || game.waiting) {
    if (me !== latest) return;
    skip.on();
    await wait(50);
  }
  if (me !== latest || game.handpay) return;
  stopAttract();
  game.busyLocal = true;
  game.cycle++;
  reels.hl = null;
  game.idleSince = performance.now();
  skip.off();
  const saved = game.server?.bet || { total: 50, lines: 50, mult: 1, denom: 1 },
    rnd = () =>
      Array.from({ length: 5 }, () =>
        Array.from({ length: 3 }, () => ({
          s: ['A', 'K', 'Q', 'J', 'sword', 'shield', 'helmet', 'explorer'][Math.floor(Math.random() * 7)],
        })),
      );
  try {
    if (what === 'wheel') {
      const list = game.server.wheel?.length
        ? game.server.wheel
        : [1000, 200, 300, 200, 300, 200, 500, 200, 300, 200, 300, 200].map((v) => v * 1000);
      await treasureWheel({ i: Math.floor(Math.random() * list.length), list });
    }
    if (what === 'film') await film(() => !game.waiting && !game.playing && !tkOn);
    if (what === 'spin') await reels.spin(rnd(), false, land);
    if (what === 'tease') {
      const q = rnd();
      q[1][0] = q[2][2] = { s: 'gate' };
      await reels.spin(q, false, land);
    }
    if (what === 'giant') {
      const q = rnd();
      for (const c of [1, 2, 3]) q[c] = [0, 1, 2].map(() => ({ s: 'emperor' }));
      await reels.spin(q, true, land);
      await wait(700);
      reels.useGiant = false;
    }
    if (what === 'strike') {
      await game.stage.dragonStrike(() => sfx('roar'));
      await game.stage.dragonReturn();
    }
    if (what === 'gesture') await game.stage.gesture(true);
    if (what === 'clap') {
      game.stage.acts.applaud();
      await wait(5000);
      game.stage.acts.applaud(false);
    }
    if (what === 'chase') await game.stage.chase();
    if (what === 'gameover') {
      game.busyLocal = false;
      await gameOver(true);
      await wait(3500);
      outOfStuds({ out: false, demo: true });
    }
    if (what === 'saver') {
      const at = Math.random(),
        q = { stake: saved.total * 0.6, bet: saved.total, at, plain: 0.6, chance: 0.75, won: at < 0.75 };
      showSaver(q);
      await wait(2600);
      await riskItAll(q);
      await game.stage.acts.unhost();
    }
    if (what === 'push') {
      await game.stage.pushIn();
      await wait(500);
      await game.stage.pushIn(false);
    }
    if (what === 'travel') {
      const back = game.region,
        to = (game.region + 1) % 6;
      await travel(to);
      await guardianCard();
      await wait(1200);
      await enterRegion(back);
    }
    if (what === 'loot') {
      await award();
      game.held = game.region;
      drawTrail();
    }
    if (what === 'finale') {
      const back = game.region;
      if (back !== 5) await enterRegion(5);
      game.held = 6;
      drawTrail();
      await finale();
      await enterRegion(back);
      music('base');
    }
    if (what === 'party') {
      const back = game.region;
      if (back !== 5) await enterRegion(5);
      const spins = ['dragon', 'emperor', 'explorer'].map((g, i) => {
        const grid = rnd();
        for (const c of [1, 2, 3]) grid[c] = [0, 1, 2].map(() => ({ s: g }));
        grid[0][1] = { s: i ? g : 'K' };
        return { grid, giant: g, win: saved.total * 3, wins: [{ line: 0, path: [1, 1, 1, 1, 1], s: g, n: 4, pay: saved.total * 3 }] };
      });
      game.playing = { bet: saved, base: {} };
      game.wonSoFar = 0;
      await celebrate({ i: 0, list: [3, 8, 6, 10, 5, 12, 6, 8, 5, 15, 7, 10], spins, total: saved.total * 9 });
      game.playing = null;
      await game.stage.acts.unhost();
      await enterRegion(back);
      setWin(0);
      music('base');
    }
    if (what === 'airlift') {
      const back = game.region;
      if (REGIONS[back].id !== 'everest') await enterRegion(3, game.held);
      await game.stage.ready;
      if (game.stage.play) game.stage.play.half = true; // only the flight, without the story around it
      await cover(async () => game.stage.acts.lurk());
      game.stage.acts.host();
      await wait(11000);
      burn(1.6);
      await wait(1500);
      game.stage.set.crash?.();
      await wait(6000);
      await enterRegion(back, game.held);
    }
    // the story of a place as it is told around a bonus: one half, a look at the monster behind the reels, and the other half
    const there = STORY[what];
    if (there) {
      const back = game.region;
      if (back !== there.at) await enterRegion(there.at, game.held);
      for (let i = 0; i < 60 && !game.stage.play; i++) await wait(50);
      if (!game.stage.play) say(there.needs);
      else {
        game.stage.play.reset();
        await cover(async () => game.stage.acts.lurk());
        game.stage.acts.host();
        await Promise.race([game.stage.acts.up, wait(5000)]);
        await wait(3000);
        await finishStory();
        await wait(3000);
        if (back === there.at) await enterRegion(there.at, game.held);
      }
      if (back !== there.at) await enterRegion(back, game.held);
    }
    if (what === 'sounds') {
      await roll((n) => say('SOUND: ' + n.toUpperCase()));
    }
    if (what === 'power')
      for (const [i, t] of ['LUCKY SPIN!', 'SPEED!', '+1,500 STRENGTH'].entries()) {
        kick(i, t);
        await wait(900);
      }
    if (what === 'card') await guardianCard();
    if (what === 'lightning') game.stage.lightning();
    if (what === 'wall') await fx.trap();
    if (what === 'win') {
      const q = rnd();
      q.forEach((c) => {
        c[1] = { s: 'emperor' };
      });
      await reels.spin(q, false, land);
      reels.highlight([{ line: 0, path: [1, 1, 1, 1, 1], n: 5 }]);
      sfx('win', 5);
      await countUp(0, saved.total * 8, setWin, 8);
      await wait(1800);
      reels.hl = null;
      setWin(0);
    }
    if (what === 'bigwin') {
      game.playing = { bet: saved, base: {} };
      await bigWin(saved.total * 30, 0);
      setWin(0);
    }
    if (what === 'luck') {
      const hold = game.cycle % 2 === 0,
        q = rnd(),
        pearl = (x) => ({ s: 'orb', v: saved.total * x });
      let next = { s: 'gate' };
      if (hold) {
        next = pearl(3);
        q[0][1] = pearl(1);
        q[1][0] = pearl(0.5);
        q[1][2] = pearl(1);
        q[2][1] = pearl(2);
        q[3][0] = pearl(1);
      } else q[1][1] = q[2][2] = { s: 'gate' };
      const l = { kind: hold ? 'hold' : 'free', col: hold ? 4 : 3, next, grid: q };
      await reels.spin(q, false, land, l);
      await luck(l);
      reels.hl = null;
    }
    if (what === 'pound') {
      const o = [
        [0, 0],
        [1, 1],
        [2, 0],
        [3, 2],
        [4, 1],
        [2, 2],
      ].map(([c, r]) => ({ c, r, s: 'orb', v: saved.total }));
      reels.enterHold(o);
      game.stage.acts.host();
      await game.stage.acts.up;
      await poundReels(
        [
          { c: 1, r: 1, v: saved.total * 2 },
          { c: 3, r: 2, v: saved.total * 2 },
        ],
        o,
        () => {},
        REGIONS[game.region].card.name.join(' ').toUpperCase(),
      );
      await wait(1200);
      game.stage.acts.unhost();
      reels.exitHold();
    }
    if (what === 'last') {
      // one empty place, two spins: nothing, then a chest
      const o = Array.from({ length: 15 }, (_, i) => ({ c: i % 5, r: Math.floor(i / 5), s: 'orb', v: saved.total * (1 + (i % 4)) })),
        last = o.splice(7, 1)[0];
      reels.enterHold(o);
      reels.theme = 'hold';
      music('hold');
      game.stage.acts.host();
      await game.stage.acts.up;
      await wait(1500);
      await oneLeft('1 EMPTY PLACE LEFT');
      for (const list of [[], [last]]) {
        await reels.holdSpin(
          list,
          (q) => {
            land('orb', q.c, q.r, 15);
            game.stage.impact(1);
          },
          drumRoll,
        );
        if (!list.length) lastPlace.miss(true);
        await wait(700);
      }
      lightsUp(true);
      sfx('big');
      fx.coins(40);
      await wait(3000);
      game.stage.acts.unhost();
      reels.exitHold();
      reels.theme = 'base';
      music('base');
    }
    if (what === 'toss') {
      const at = [
          [0, 0],
          [1, 1],
          [2, 0],
          [3, 2],
          [4, 1],
          [2, 2],
        ],
        o = at.map(([c, r]) => ({ c, r, s: 'orb', v: saved.total }));
      reels.enterHold(o);
      game.stage.acts.host();
      await tossChests(
        [
          { c: 0, r: 2, s: 'orb', v: saved.total },
          { c: 3, r: 0, s: 'orb', v: saved.total * 5 },
        ],
        true,
        (q) => {
          land('orb', q.c, q.r, 8);
          game.stage.impact(1);
        },
      );
      await wait(1200);
      game.stage.acts.unhost();
      reels.exitHold();
    }
    if (what === 'pearl') {
      const o = [
          [0, 0],
          [1, 1],
          [2, 0],
          [3, 2],
          [4, 1],
          [2, 2],
        ].map(([c, r]) => ({ c, r, s: 'orb', v: 100 })),
        more = [
          { c: 0, r: 2, s: 'orb', v: 250 },
          { c: 3, r: 0, s: 'orb', v: 1000, j: 'mini' },
        ];
      reels.enterHold(o);
      await reels.holdSpin(more, (q, n) => {
        land('orb', q.c, q.r, n);
        game.stage.impact(1);
      });
      await wait(500);
      const [tx, ty] = winPos(),
        size = Math.min(reels.L.cw, reels.L.ch),
        jobs = [];
      for (const q of [...o, ...more]) {
        reels.remove(q.c, q.r);
        jobs.push(
          fx
            .arc(...reels.center(q.c, q.r), tx, ty, T('hold.collectMs'), (c, x, y, t) => reels.item(c, q, x, y, size * (1 - 0.55 * t)))
            .then(() => {
              sfx('collect', 2);
              fx.burst(tx, ty, 8);
            }),
        );
        await wait(T('hold.collectGapMs'));
      }
      await Promise.all(jobs);
      reels.exitHold();
    }
  } finally {
    game.busyLocal = false;
    if (what === 'bigwin' || what === 'party') game.playing = null;
    refresh();
  }
}
