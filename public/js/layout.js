// Where everything goes on the screen, for any size and shape.
import { cardBack } from './cards.js';
import { PHONE, $, T, tween } from './core.js';
import { SPR } from './sprites.js';
import { REGIONS } from './regions.js';
import { game, fxc, reels, glc, fx, logo } from './shared.js';

// ---------- layout ----------
export let sharp = () => {};
export function layout() {
  const W = innerWidth,
    H = innerHeight,
    u = Math.min(W, H) / 100,
    tall = H > W * 1.05;
  document.body.classList.toggle('wide', !tall); // first, because what is measured below depends on it
  document.body.classList.toggle('snug', PHONE && !tall && W < H * 1.3);
  game.dpr = Math.min(PHONE ? 3 : 2, devicePixelRatio || 1);
  if (W * H * game.dpr * game.dpr > 4.2e6) game.dpr = Math.sqrt(4.2e6 / (W * H));
  fxc.width = W * game.dpr;
  fxc.height = H * game.dpr;
  const foot = PHONE ? u * 0.6 : Math.max(u * (tall ? 7 : 4.8), $('#legal').offsetHeight + u * 0.4),
    barH = u * 10,
    msgH = u * 4.6,
    jpH = u * (tall ? 9 : 7.6),
    jpUp = jpH + u * 3.2,
    pad = u * 2.1,
    top = H * (tall ? 0.5 : 0.44);
  const availH = H - top - barH - msgH - u * 6.5 - foot,
    cw = Math.min((W - pad * 4) / 5, (availH / 3) * (tall ? 1.5 : 1.45)),
    ch = Math.min(availH / 3, cw * 1.02);
  const rw = cw * 5,
    x = (W - rw) / 2,
    y = top + Math.max(0, (availH - ch * 3) / 2) + u * 1.6;
  reels.L = { x, y, cw, ch, w: rw, h: ch * 3, pad };
  if (game.stage) reels.buildFrame(game.dpr);
  game.L = { W, H, u, top };
  const stageH = Math.min(H, y + u * 2),
    more = Math.min(H - stageH, u * 15);
  glc.style.width = W + 'px';
  glc.style.height = stageH + more + 'px';
  glc.style.clipPath = `inset(0 0 ${more}px 0)`; // drawn a little lower than it shows: room for a monster's hands over the reels
  sharp = () => game.stage?.resize(W, stageH, Math.min(game.dpr, PHONE ? 2.5 : 1.75) * game.glDpr, more);
  sharp();
  if (game.stage) {
    const above = tall ? $('#logo').getBoundingClientRect().bottom - u * 1.5 : u * 6.5;
    game.stage.frame = { top: above, hip: y - u * 0.5, width: W * (tall ? 0.66 : 0.4) };
    game.stage.fitVillain();
  }
  const jw = tall ? Math.max(rw, W - u * 6) : Math.max(rw, u * 84),
    jx = (W - jw) / 2,
    set = (e, o) => {
      for (const k in o) $(e).style[k] = o[k] + 'px';
    };
  set('#jps', { left: jx, width: jw, height: jpH, top: y - jpUp });
  {
    const b = $('#grand').getBoundingClientRect();
    const w = b.width * 0.76;
    set('#trail', { left: b.right - w, width: w, height: w / 6.2, top: b.bottom + u * 0.4 });
  }
  /* the route hangs under the prize, out of the way of the scene */ {
    const m = $('#menu'),
      out = !tall && jx > m.offsetWidth + u * 3;
    set(
      '#menu',
      out
        ? { right: (jx - m.offsetWidth) / 2, top: H - barH / 2 - m.offsetHeight / 2 - u * 1.2 - foot }
        : { right: jx, top: H - barH - msgH - u * 1.1 - foot },
    );
  }
  set('#bar', { left: jx, width: jw, height: barH, top: H - barH - u * 1.2 - foot });
  set('#msg', { top: H - barH - msgH - u * 1.0 - foot });
  {
    const sx = jx + jw + u * 3.5,
      e = $('#side');
    e.classList.toggle('on', !PHONE && !tall && W - sx > u * 24);
    set('#side', { left: sx, top: top + u * 5, width: Math.min(W - sx - u * 2.5, u * 46) });
  }
  {
    const room = jx - u * 4.5,
      thin = !tall && room < u * 29,
      n = $('#now'),
      snug = thin && u * 27 + Math.min(room, u * 16) * 1.538 + u * 22 > y - jpUp,
      shelf = snug && room > u * 17 && H - y > u * 44,
      flat = snug && !shelf,
      cw1 = Math.min(room - u, u * 20, (H - y - foot - u * 14) / 1.538);
    n.classList.toggle('shelf', shelf);
    n.style.left = shelf ? (jx - cw1) / 2 + 'px' : '';
    n.style.top = shelf ? y + u * 1.5 + 'px' : '';
    n.classList.toggle('thin', thin);
    n.classList.toggle('flat', flat);
    n.style.setProperty(
      '--w',
      (shelf ? cw1 : flat ? 0 : tall ? u * 13 : thin ? Math.min(room, u * 16) : Math.min(u * 24, room - u * 15.5)) + 'px',
    );
  } // the card stands above the reels, or beside them on a wide screen (shelf)
  if (game.stage) {
    drawTrail();
    const [a, b] = $('#jps').children,
      p = a.getBoundingClientRect(),
      q = b.getBoundingClientRect();
    game.stage.acts.gap = W / 2 - (p.right + q.left) / 2;
    game.stage.acts.wide = tall ? W * 0.425 : game.stage.acts.gap; // on a tall screen the hands go to the corners, clear of the amounts
    game.stage.acts.slim = tall ? 0.74 : 1;
    game.stage.signs = [y - jpUp - u * 2.2, Math.min(stageH, y)];
    game.stage.reelTop = { edge: y - pad * 0.7, board: y - pad * 1.5, end: stageH + more, u };
  }
  fx.resize(W, H); // a monster holding the reels puts his hands between the jackpot signs
  if (game.film) cinema(W, H, tall);
}
// While a story plays (play.js) the screen is a cinema: a wide picture between black bars, and nothing else but the logos where they fit.
// The 3D picture is only as big as what shows, so this costs no more than the ordinary one.
function cinema(W, H, tall) {
  const h = Math.round(Math.min(H, W / T('theft.wide'))),
    top = Math.round((H - h) * (tall ? 0.42 : 0.5)),
    S = game.stage;
  Object.assign(glc.style, { top: top + 'px', height: h + 'px', clipPath: '' });
  sharp = () => S.resize(W, h, Math.min(game.dpr, PHONE ? 2.5 : 1.75) * game.glDpr);
  sharp();
  S.band = game.film = { top, h };
  S.frame = { top: 0, hip: h, width: W };
  S.signs = null;
}
// Into the cinema and out again. The lights go down first; the way back is behind the falling stones.
export async function film(on) {
  const dark = (a, b, ms) => tween(ms, (t) => ($('#curtain').style.opacity = a + (b - a) * t), undefined, true);
  if (on) await dark(0, 1, 380);
  game.film = on;
  document.body.classList.toggle('film', on);
  if (!on) {
    game.stage.band = null;
    game.stage.backdrop();
    glc.style.top = '';
  }
  layout();
  if (on) return () => dark(1, 0, 520);
  $('#curtain').style.opacity = 0;
}

// ---------- HUD ----------
// The trail: six stops, the current one marked, like the route on the box art.
export function drawTrail() {
  const c = $('#trail'),
    b = c.getBoundingClientRect();
  if (!b.width) return;
  c.width = b.width * game.dpr;
  c.height = b.height * game.dpr;
  const q = c.getContext('2d'),
    W = c.width,
    H = c.height;
  const X = (i) => W * (0.085 + 0.166 * i),
    Y = (i) => H * (0.5 + (i % 2 ? 0.02 : -0.02));
  q.setLineDash([H * 0.1, H * 0.06]);
  q.lineWidth = H * 0.065;
  q.shadowColor = 'rgba(30,8,0,.9)';
  q.shadowBlur = H * 0.05;
  for (let i = 0; i < 5; i++) {
    q.strokeStyle = i < Math.max(game.region, game.held - 1) ? '#ff4a2a' : 'rgba(255,240,205,.75)';
    q.beginPath();
    q.moveTo(X(i), Y(i));
    q.lineTo(X(i + 1), Y(i + 1));
    q.stroke();
  }
  q.setLineDash([]);
  q.shadowBlur = 0;
  q.shadowColor = 'transparent';
  // cards already won lie face up with their treasure on them; the ones ahead are still face down
  const tr = c.getBoundingClientRect(),
    ch = Math.min(H * 0.86, W * 0.215);
  fx.found = [];
  REGIONS.forEach((R, i) => {
    const on = i === game.region && game.held <= i,
      up = i < game.held || on,
      h = ch * (on ? 1.08 : 0.94),
      w = h * 0.65,
      x = X(i) - (i < game.held ? w * 0.14 : 0),
      y = Y(i);
    q.save();
    q.shadowColor = on ? '#ffe27a' : 'rgba(40,14,0,.7)';
    q.shadowBlur = H * (on ? 0.14 : 0.04);
    q.translate(x, y);
    q.rotate(on ? 0 : i % 2 ? 0.05 : -0.05);
    if (!up) q.globalAlpha = 0.9;
    q.drawImage(up ? (on && !game.foe && SPR.heroes[i]) || SPR.cards[i] : (SPR.cardBack ||= cardBack(logo)), -w / 2, -h / 2, w, h);
    q.restore();
    if (on) {
      q.strokeStyle = '#ffd54a';
      q.lineWidth = H * 0.03;
      q.beginPath();
      q.roundRect ? q.roundRect(x - w / 2, y - h / 2, w, h, w * 0.08) : q.rect(x - w / 2, y - h / 2, w, h);
      q.stroke();
    }
    if (i < game.held) {
      const z = ch * 0.62,
        lx = X(i) + w * 0.3,
        ly = y + h * 0.2;
      q.save();
      q.shadowColor = 'rgba(0,0,0,.75)';
      q.shadowBlur = H * 0.05;
      q.drawImage(SPR['loot' + i].still, lx - z / 2, ly - z / 2, z, z);
      q.restore();
      fx.found.push([i, tr.left + lx / game.dpr, tr.top + ly / game.dpr, z / game.dpr]);
    }
  });
}
