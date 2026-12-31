// When the studs run low or run out: the Wager Saver and the game over scene.
import { skip, $, comma, T, tween, wait } from './core.js';
import { SPR } from './sprites.js';
import { REGIONS } from './regions.js';
import { hush, duck, music, cut, sfx, cry } from './audio.js';
import { game, fx, reels } from './shared.js';
import { hideBanner, bubble, banner } from './words.js';
import { low, guards } from './bonus.js';
import { setWin, say, kick } from './hud.js';
import { stopAttract, attracting } from './attract.js';

// Out of studs: the explorers fall apart, and a new expedition starts by itself after a while or when the player asks (server/game.js).
export let outOn = null;
export function outOfStuds(s) {
  if (s.out && !outOn && !game.playing && !game.busyLocal && !game.handpay) gameOver();
  else if (!s.out && outOn && (!outOn.demo || s.demo)) {
    outOn = null;
    game.busyLocal = false;
    document.body.classList.remove('story');
    game.stage.resetFinale();
    fx.setDrift(REGIONS[game.region].weather.kind);
    hush(false);
    duck(1, 0);
    document.querySelectorAll('.bubble').forEach((b) => b.remove());
    hideBanner();
    low(false);
    music('base');
    setWin(0);
    game.idleSince = performance.now();
  }
}
export async function gameOver(demo = false) {
  const me = (outOn = { demo }),
    on = () => outOn === me;
  game.busyLocal = true;
  game.idleSince = Infinity;
  stopAttract();
  game.cycle++;
  reels.hl = null;
  skip.off();
  document.body.classList.add('story');
  say('NO STUDS LEFT...');
  cut('base');
  const name = REGIONS[game.region].card.name.join(' ');
  const CREW = ['kilroy', 'johnny', 'pippin'],
    side = (x) => ((2 * x) / game.L.W - 1) * 0.7;
  await game.stage.gameOver({
    dark: () => {
      if (on()) {
        fx.setDrift(null);
        hush(true);
        duck(0.3, 24000);
      }
    },
    sad: (x, y) => {
      if (on()) {
        bubble("WE'RE OUT OF STUDS...", x, y - game.L.u * 5, 1900);
      }
    },
    quake: () => {
      if (on()) {
        sfx('rumble', 1500);
        sfx('collapse');
        fx.quake = 1.2;
      }
    },
    yell: (i, x) => {
      if (on()) sfx('panic', CREW[i], 0.75, side(x));
    },
    pop: (i, x, y) => {
      if (!on()) return;
      sfx('breakup', i, side(x));
      fx.burst(x, y, 14);
      fx.coins(5, x, y, 0.6);
      fx.quake = 0.5;
    },
    rise: () => {
      if (!on()) return;
      say(guards() ? 'CHANG WU SENDS IN HIS GUARDS!' : `${name.toUpperCase()} IS HERE TO END IT ALL!`);
      if (!cry('roar')) sfx('laugh');
      fx.quake = 0.6;
      // they look up at him: one gasp after the other, and Pippin screams
      [
        [900, 'panic', 0],
        [1250, 'scream', 2],
        [1700, 'panic', 1],
      ].forEach(([ms, what, i]) =>
        wait(ms).then(() => {
          if (on()) sfx(what, CREW[i], 0.8, (i - 1) * 0.4);
        }),
      );
    },
    slam: (last) => {
      if (!on()) return;
      sfx('smash');
      fx.quake = last ? 1.8 : 1;
      if (last) fx.bang('255,190,90', 0.2);
    },
    shot: () => {
      if (on()) {
        sfx('shot');
        fx.quake = 0.5;
      }
    },
    slash: () => {
      if (on()) {
        sfx('slash');
        fx.quake = 0.6;
      }
    },
    punch: (x, y) => {
      if (on()) {
        sfx('punch');
        fx.burst(x, y, 9);
        fx.quake = 0.6;
      }
    },
    bravo: (x, y) => {
      if (on()) {
        bubble('Bravo. Oh, well played.', x, y - game.L.u * 5, 2200);
        say('LORD SINISTER APPLAUDS...');
      }
    },
    ouch: (x, y) => {
      if (on()) {
        sfx('punch');
        fx.burst(x, y, 7);
        fx.quake = 0.35;
        bubble('*Ouch! Blasted hook!*', x, y - game.L.u * 5, 2100);
      }
    },
  });
  if (!on()) return;
  low(true);
  if (!cry('roar')) sfx('laugh');
  await banner(
    'GAME OVER',
    '',
    `${name === 'Yeti' ? 'The Yeti' : guards() ? "Chang Wu's guards" : name} ended this expedition. A new one starts at the first stop!`,
    true,
  );
}
// ---------- Wager Saver: too few studs for the bet ----------
export const saver = $('#saver');
export function showSaver(q = null) {
  const h = q || (!game.playing && !game.busyLocal && !game.handpay && !attracting && game.server?.short),
    was = game.saverOn;
  game.saverOn = !!h;
  saver.style.display = h ? 'flex' : 'none';
  if (!h) {
    if (was && !game.playing) game.idleSince = performance.now();
    if (was) game.stage.acts.unhost();
    return;
  }
  const chance = h.chance,
    luck = Math.round(chance * 100) - Math.round(h.plain * 100),
    stake = q ? q.stake : game.server.credits,
    bet = q ? q.bet : game.server.bet.total;
  saver.style.top = reels.L.y + 'px';
  saver.style.height = reels.L.h + 'px';
  saver.style.left = reels.L.x + 'px';
  saver.style.width = reels.L.cw * 5 + 'px';
  const pct = chance * 100,
    txt = pct < 1 ? 'under 1' : Math.min(99, Math.round(pct));
  saver.children[1].textContent = `Risk your last ${comma(stake)} studs for a full ${comma(bet)} spin?`;
  saver.querySelector('.go').style.width = h.plain * 100 + '%';
  {
    const c = saver.querySelector('.clover');
    c.style.left = h.plain * 100 + '%';
    c.style.width = (chance - h.plain) * 100 + '%';
    if (!c.firstChild) {
      const m = new Image();
      m.src = SPR.factor[0].toDataURL();
      c.append(m);
    }
  }
  saver.children[3].textContent = q
    ? ''
    : `${txt}% chance to spin${luck > 0 ? ` (your Luck adds ${luck}%)` : ''}. Miss, and the expedition is over. Choose on the buttons!`;
  // this place's villain climbs up over the board to see how it ends
  if (!was) {
    if (game.stage.chasing) {
      game.stage.stopChase();
      game.stage.acts.lurk();
    }
    if (!game.stage.acts.hosting || q === null) game.stage.acts.host();
  }
  if (!was) {
    stopAttract();
    game.idleSince = Infinity;
    game.cycle++;
    reels.hl = null;
    sfx('gong');
    saver.querySelector('u').style.left = '0%';
  }
}
function breakSaver() {
  for (const [d, cut] of [
    [-1, '0 0,54% 0,47% 22%,56% 41%,45% 63%,53% 82%,48% 100%,0 100%'],
    [1, '100% 0,54% 0,47% 22%,56% 41%,45% 63%,53% 82%,48% 100%,100% 100%'],
  ]) {
    const half = saver.cloneNode(true);
    half.style.clipPath = `polygon(${cut})`;
    half.style.transformOrigin = d < 0 ? '0 100%' : '100% 100%';
    document.body.append(half);
    half.animate(
      [
        { transform: 'none' },
        { transform: `translate(${d * 3}vmin,1vmin) rotate(${d * 5}deg)`, offset: 0.25 },
        { transform: `translate(${d * 16}vmin,120vh) rotate(${d * 38}deg)` },
      ],
      { duration: 1150, easing: 'cubic-bezier(.4,0,.8,.6)', fill: 'forwards' },
    );
    setTimeout(() => half.remove(), 1200);
  }
  saver.style.visibility = 'hidden';
}
export async function riskItAll(q) {
  saver.children[3].textContent = 'GOOD LUCK!';
  showSaver(q);
  saver.children[3].textContent = 'GOOD LUCK!';
  const u = saver.querySelector('u'),
    end = q.at * 100;
  let last = 0;
  sfx('tease', T('over.saverMs'));
  // three times across the bar and back, slowing down, to the place the server drew
  await tween(
    T('over.saverMs'),
    (t) => {
      const d = (600 + end) * t,
        m = d % 200,
        x = m > 100 ? 200 - m : m;
      u.style.left = x + '%';
      if (Math.floor(d / 25) > last) {
        last = Math.floor(d / 25);
        sfx('tap');
      }
    },
    [0.15, 0.55, 0.3, 1],
  );
  u.style.left = end + '%';
  await wait(350);
  saver.classList.add(q.won ? 'won' : 'lost');
  saver.children[3].textContent = q.won
    ? q.at >= q.plain
      ? 'SAVED BY YOUR LUCK! HERE COMES YOUR SPIN!'
      : 'SAVED! HERE COMES YOUR SPIN!'
    : 'GONE! ALL OF IT!';
  const A = game.stage.acts,
    name = REGIONS[game.region].card.name.join(' ').toUpperCase();
  if (q.won) {
    if (q.at >= q.plain) kick(0, 'LUCKY SAVE!', true);
    sfx('big');
    fx.coins(40);
    await wait(1500);
    A.unhost();
  } else {
    // he ends it: both fists come down and the board breaks in two
    sfx('stamp');
    await Promise.race([A.up, wait(5000)]);
    await wait(450);
    say(`${name} HAS SEEN ENOUGH!`);
    if (!cry('roar')) sfx('laugh');
    await A.pound();
    sfx('smash');
    fx.quake = 1.8;
    game.stage.impact(1.6);
    reels.kick = T('reel.thump') * 3.4;
    fx.puff(game.L.W * 0.5, reels.L.y + reels.L.h * 0.3, 6, 1.5);
    fx.bang('255,190,90', 0.45);
    breakSaver();
    await wait(1500);
  }
  saver.classList.remove('won', 'lost');
  saver.style.visibility = '';
  game.saverOn = false;
  saver.style.display = 'none';
}
