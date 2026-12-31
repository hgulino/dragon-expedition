// The show that runs while nobody is playing.
import { T, wait, $ } from './core.js';
import { runFilm } from './film.js';
import { sfx } from './audio.js';
import { bn, banner, hideBanner } from './words.js';
import { game, reels, fx } from './shared.js';
import { saver } from './endings.js';
import { tkOn, codes, withWifi, boardList, picOk, floatPrize, picUrl } from './signs.js';
import { setWin } from './hud.js';
import { dragonFree } from './journey.js';

// ---------- attract mode ----------
export let attracting = false;
export function stopAttract() {
  if (attracting) {
    attracting = false;
    bn.style.display = 'none';
  }
}
export async function attract() {
  attracting = true;
  if (game.saverOn) {
    game.saverOn = false;
    saver.style.display = 'none';
    game.stage.acts.unhost();
  }
  const mine = () => attracting && !game.playing && !game.handpay && !tkOn;
  let i = 0;
  game.cycle++;
  reels.hl = null;
  setWin(0);
  while (mine()) {
    const cards = [
      ['LOGO', '', "Tap the button deck to play. It's free!"],
      game.server?.prizeGone
        ? ['PLAY FREE', '', 'Treasure, dragons and big wins']
        : [
            'WIN A',
            game.server?.prize || '',
            {
              ticket: 'Finish the expedition with the most studs. The highest ticket at the end of the show wins it!',
              jackpot: 'Fill all 15 spots with treasure chests for the GRAND',
              both: 'Win the GRAND: fill all 15 spots with treasure chests. No GRAND today? Whoever finishes the expedition with the most studs wins it!',
            }[game.server?.prizeMode] || '',
            true,
          ],
      ...(T('film.panelMs') > 0 ? [['FILM']] : []),
      ...(game.server?.playUrl
        ? [
            [
              'SCAN TO PLAY',
              '',
              'Free on your phone, or sign in for the big screen',
              false,
              codes(withWifi(game.server.playUrl, 'SCAN TO PLAY')),
            ],
          ]
        : []),
      ...(game.server?.boards?.show.length
        ? [
            [
              'TOP TICKETS',
              '',
              game.server.boards.day.length ? 'Today' : 'Of the show',
              false,
              boardList(game.server.boards.day.length ? game.server.boards.day : game.server.boards.show),
            ],
          ]
        : []),
      ['THRILLS! CHILLS! ACTION!'],
      ['FIND THE LOOT', '', 'Every bonus wins a treasure. Unite all six to claim the dragon and get your ticket!'],
    ];
    if (!game.server?.prizeGone) cards.splice(cards.length - 1, 0, cards[1]); // the prize comes round twice
    const c = cards[i++ % cards.length];
    if (c[0] === 'FILM') {
      await film(mine);
      if (!mine()) break;
      await wait(1500);
      continue;
    }
    if (i % 2) {
      game.stage.gesture(true);
      if (i % 4 === 1 && dragonFree()) {
        game.stage
          .dragonStrike(() => {
            if (mine()) {
              sfx('roar');
              const [x, y] = game.stage.mouthScreen();
              for (let k = 0; k < 5; k++) fx.fire(x, y, reels.L.x + reels.L.cw * (k + 0.5), reels.L.y + reels.L.h / 2, 10);
            }
          })
          .then(() => game.stage.dragonReturn());
      }
    }
    let away = null;
    const pic = c[3] && picOk && document.body.classList.contains('haspic');
    if (pic) {
      const p = banner(c[0], c[1] || '', c[2] || '', true, true);
      away = await floatPrize($('#banner img.prize'), T('attract.holdMs'), mine);
      await p;
    } else await banner(c[0], c[1] || '', c[2] || '', true, c[3], c[4]);
    if (!pic) await wait(c[4] ? 9000 : 3600);
    if (!mine()) {
      await away?.back();
      break;
    }
    await Promise.all([away?.back(), hideBanner()]);
    await wait(2600);
    if (i % 2 === 0 && mine()) {
      game.net.send({ t: 'tour' });
      await wait(400);
      while (game.busyLocal) await wait(200);
      await wait(4500);
    }
  }
}

// The comic strip: the story so far, how it works, what to avoid. An expedition that somebody left behind is told from where it stands.
export const film = (on) =>
  runFilm({
    stop: game.server.canNew ? game.server.region : 0,
    found: game.server.canNew ? game.server.region : 0,
    going: !!game.server.canNew && game.server.region > 0,
    s: game.server,
    prize: picOk && !game.server.prizeGone ? picUrl : null,
    sfx,
    on,
  });
