// The first thing in every expedition: a treasure wheel decides how many studs the explorers set off with. The server has already drawn the slice.
import { SPR } from './sprites.js';
import { T, tween, wait, comma, TITLE } from './core.js';
import { canvas } from './util.js';
const TAU = Math.PI * 2;

// The turning part, painted once: a slice for every amount, gold studs as pegs, and the compass from the map in the middle.
function face(fx, list, size) {
  const c = canvas(size);
  const g = c.getContext('2d'),
    R = size / 2,
    n = list.length,
    step = TAU / n,
    top = Math.max(...list),
    next = Math.max(...list.filter((v) => v < top));
  g.translate(R, R);
  g.imageSmoothingQuality = 'high';
  let loot = 0;
  list.forEach((v, i) => {
    const best = v === top,
      good = v === next,
      dark = !best && (good || i % 2 === 0),
      col = best ? ['#fff0a0', '#e89a16'] : good ? ['#2f9a5c', '#0e4a28'] : dark ? ['#c4262a', '#7a0c12'] : ['#f6e2b4', '#dcae66'],
      q = g.createRadialGradient(0, 0, R * 0.25, 0, 0, R * 0.92);
    q.addColorStop(0, col[0]);
    q.addColorStop(1, col[1]);
    g.save();
    g.rotate(i * step);
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, R * 0.93, -Math.PI / 2 - step / 2, -Math.PI / 2 + step / 2);
    g.closePath();
    g.fillStyle = q;
    g.fill();
    g.lineWidth = R * 0.008;
    g.strokeStyle = '#3a1408';
    g.stroke();
    const pic = best ? SPR.dragon.still : good ? SPR.orb.still : SPR['loot' + (loot++ % 6)].still,
      z = R * (best || good ? 0.27 : 0.25);
    g.drawImage(pic, -z / 2, -R * 0.78 - z / 2, z, z);
    const t = comma(v);
    g.font = `400 100px ${TITLE}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const px = Math.min(R * (top < 100 ? 0.17 : 0.1), ((R * 0.29) / g.measureText(t).width) * 100, 1e3);
    g.font = `400 ${px}px ${TITLE}`;
    g.lineJoin = 'round';
    g.lineWidth = px * 0.2;
    g.strokeStyle = dark ? '#3a0508' : '#fff6d8';
    g.strokeText(t, 0, -R * 0.59);
    g.fillStyle = dark ? '#ffe9a0' : '#8c0c12';
    g.fillText(t, 0, -R * 0.59);
    g.restore();
  });
  // the red and cream border of the box art, bent round the rim
  g.lineWidth = R * 0.055;
  g.strokeStyle = '#f0dcae';
  g.beginPath();
  g.arc(0, 0, R * 0.935, 0, TAU);
  g.stroke();
  g.strokeStyle = '#b8231a';
  for (let i = 0; i < 48; i += 2) {
    g.beginPath();
    g.arc(0, 0, R * 0.935, (i * TAU) / 48, ((i + 1) * TAU) / 48);
    g.stroke();
  }
  g.lineWidth = R * 0.008;
  g.strokeStyle = '#4a1408';
  for (const r of [0.907, 0.963]) {
    g.beginPath();
    g.arc(0, 0, R * r, 0, TAU);
    g.stroke();
  }
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) * step - Math.PI / 2,
      z = R * 0.1;
    g.drawImage(SPR.stud100.still, Math.cos(a) * R * 0.935 - z / 2, Math.sin(a) * R * 0.935 - z / 2, z, z);
  }
  const q = g.createRadialGradient(0, 0, 0, 0, 0, R * 0.42);
  q.addColorStop(0, '#f8e6bc');
  q.addColorStop(1, '#d9a65c');
  g.beginPath();
  g.arc(0, 0, R * 0.42, 0, TAU);
  g.fillStyle = q;
  g.fill();
  g.lineWidth = R * 0.022;
  g.strokeStyle = '#7a4a12';
  g.stroke();
  fx.compass(g, 0, 0, R * 0.29);
  return c;
}

// Behind the wheel: a slow sunburst, the temple gate it hangs in, and the explorers who can hardly wait. They cheer once it has stopped.
function scenery(g, w, cy) {
  const { x, R, W, H } = w,
    s = R / 10.1,
    G = SPR.gateway,
    tall = H > W,
    z = tall ? R * 0.62 : Math.min(H * 0.42, (x - R) * 0.95);
  g.save();
  g.translate(x, cy);
  g.rotate(w.t * 0.05);
  g.fillStyle = 'rgba(214,60,26,.2)';
  for (let i = 0; i < 14; i++) {
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, H + W, (i * TAU) / 14, ((i + 0.5) * TAU) / 14);
    g.fill();
  }
  g.restore();
  g.drawImage(G.img, x - G.w * s, cy - G.up * s, G.w * 2 * s, (G.up + G.down) * s);
  const beat = Math.floor(w.t * 12),
    who = tall
      ? [
          ['kilroy', z * 0.42, cy + R * 0.99, 0],
          ['pippin', W - z * 0.42, cy + R * 0.99, 9],
        ]
      : [
          ['kilroy', (x - R) * 0.36, H * 0.79 + cy - w.y, 0],
          ['johnny', (x - R) * 0.86, H * 0.8 + cy - w.y, 14],
          ['pippin', W - (x - R) * 0.55, H * 0.79 + cy - w.y, 7],
        ];
  for (const [id, X, Y, off] of who) {
    const L = SPR.host[id],
      n = (((beat + off) % 34) % 24) * ((beat + off) % 34 < 24 ? 1 : 0),
      hop = w.lit ? Math.abs(Math.sin(w.t * 9 + off)) * z * 0.12 : 0;
    g.drawImage(L[n], X - z / 2, Y - z / 2 - hop, z, z);
    for (const f of L.flash)
      if (n >= f && n < f + 3 && L[n].lens) {
        const k = z * [0.9, 0.7, 0.35][n - f],
          [a, b] = L[n].lens;
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.drawImage(SPR.bulb, X + (a - 0.5) * z - k / 2, Y + (b - 0.5) * z - hop - k / 2, k, k);
        g.restore();
      }
  }
}

// The wheel stands there, turning slowly, until somebody presses the button. q: { list, i: the slice that wins, once it is known }. o: as below.
export function showWheel(fx, q, o) {
  const { W, H, u } = fx,
    n = q.list.length,
    step = 360 / n,
    R = Math.min(W * 0.46, H * 0.37, u * 48),
    x = W / 2,
    y = H > W ? H * 0.47 : H * 0.565,
    img = face(fx, q.list, Math.min(1500, Math.round(R * 2 * o.dpr)));
  const w = (fx.wheel = { q, W, H, x, y, R, step, idle: true, up: 0, rot: 0, kick: 0, lit: 0, t: 0 }),
    blade = SPR.loot3.still;
  w.draw = (g) => {
    w.t += 1 / 60;
    if (w.idle) w.rot = (w.rot + 0.12) % 360;
    w.kick *= 0.86;
    const cy = y + (1 - w.up) * H * 1.1;
    g.save();
    g.fillStyle = `rgba(16,4,2,${0.8 * Math.min(1, Math.max(0, w.up))})`;
    g.fillRect(0, 0, W, H);
    scenery(g, w, cy);
    g.translate(x, cy);
    g.beginPath();
    g.arc(0, 0, R * 1.05, 0, TAU);
    const m = g.createLinearGradient(-R, -R, R, R);
    m.addColorStop(0, '#ffe9a0');
    m.addColorStop(0.45, '#b8791c');
    m.addColorStop(1, '#5a3208');
    g.fillStyle = m;
    g.fill();
    // the scales of the Golden Dragon round the rim
    g.lineWidth = R * 0.006;
    g.strokeStyle = '#6b3c0c';
    for (let i = 0; i < 72; i++) {
      const a = (i * TAU) / 72;
      g.beginPath();
      g.arc(Math.cos(a) * R * 1.0, Math.sin(a) * R * 1.0, R * 0.045, a - 1.5, a + 1.5);
      g.stroke();
    }
    for (let i = 0; i < 24; i++) {
      const a = (i * TAU) / 24,
        on = w.lit ? Math.floor(w.t * 8 + i) % 2 : Math.floor(w.t * 14 - i) % 6 === 0;
      g.beginPath();
      g.arc(Math.cos(a) * R * 1.012, Math.sin(a) * R * 1.012, R * 0.017, 0, TAU);
      g.fillStyle = on ? '#fffbe0' : '#7a3a10';
      g.fill();
    }
    g.save();
    g.rotate((w.rot * Math.PI) / 180);
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, -R, -R, R * 2, R * 2);
    g.restore();
    if (w.lit) {
      g.save();
      g.rotate(((w.rot + w.q.i * step) * Math.PI) / 180);
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.16 + 0.16 * Math.sin(w.t * 11);
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, R * 0.92, -Math.PI / 2 - Math.PI / n, -Math.PI / 2 + Math.PI / n);
      g.closePath();
      g.fillStyle = '#ffe27a';
      g.fill();
      g.restore();
    }
    // the Golden Sword points at the winner, and every peg knocks it
    const z = R * 0.46;
    g.translate(0, -R * 1.2);
    g.rotate(-0.34 * w.kick + Math.PI * 0.75);
    g.shadowColor = '#0009';
    g.shadowBlur = R * 0.03;
    g.drawImage(blade, -z / 2, -z / 2, z, z);
    g.restore();
  };
  o.sfx('whoosh');
  w.ready = tween(
    620,
    (t) => {
      w.up = t;
    },
    [0.2, 0.7, 0.3, 1.08],
    true,
  );
  return w;
}
// Takes it away again without a turn.
export async function hideWheel(fx) {
  const w = fx.wheel;
  if (!w?.idle) return;
  w.idle = false;
  const a = w.up;
  await tween(300, (t) => {
    w.up = a * (1 - t);
  });
  if (fx.wheel === w) fx.wheel = null;
}

// Turns it. q: { i, list, say: [two words above, what the number means] }. o: { sfx, word(text, x, y, size, ms), dpr }
export async function runWheel(fx, q, o) {
  const { W, H, u } = fx,
    [say, what] = q.say || ['Studs!', 'Studs!'],
    w = fx.wheel?.idle && fx.wheel.q.list.join() === q.list.join() ? fx.wheel : showWheel(fx, q, o),
    { x, y, R, step } = w;
  w.q = q;
  w.idle = false;
  try {
    await w.ready;
    {
      const ms = T('wheel.spinMs') * 0.8;
      if (H > W) o.word('Spin for ' + say, x, y + R * 1.05 + u * 11, 10, ms);
      else {
        const X = (x - R * 1.05) / 2,
          z = Math.min(11, X / u / 2.4);
        o.word('Spin for', X, y - u * z * 0.7, z, ms);
        o.word(say, X, y + u * z * 0.7, z * 1.15, ms);
      }
    }
    await wait(350, true);
    const from = w.rot,
      end = 360 * 7 - q.i * step + (Math.random() - 0.5) * step * 0.72;
    let peg = Math.floor((from + step / 2) / step),
      heard = 0;
    await tween(
      T('wheel.spinMs'),
      (t) => {
        w.rot = from + (end - from) * t;
        const p = Math.floor((w.rot + step / 2) / step);
        if (p !== peg) {
          peg = p;
          w.kick = 1;
          const now = performance.now();
          if (now - heard > 70) {
            heard = now;
            o.sfx('tap');
          }
        }
      },
      'wheel.spin',
      true,
    );
    await wait(260, true);
    w.lit = 1;
    o.sfx('big');
    fx.bang('255,226,140', 0.4);
    fx.burst(x, y - R * 0.75, 50);
    if (!q.say) fx.coins(60);
    o.word(comma(q.list[q.i]) + ' ' + what, x, y, 11, 2200);
    await wait(2300, true);
    o.sfx('whoosh');
    await tween(
      380,
      (t) => {
        w.up = 1 - t;
      },
      [0.5, 0, 0.9, 0.6],
      true,
    );
  } finally {
    fx.wheel = null;
  }
}
