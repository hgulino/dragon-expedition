// Worn-map artwork in the style of the box art: stained paper, burnt torn edges, red dashed trails and ink sketches.
import { rng, canvas } from './util.js';

// A torn outline around the rectangle, as a list of points. rough = how deep the tears go.
export function tornPath(x, y, w, h, rough, seed = 3) {
  const r = rng(seed),
    P = [],
    step = Math.max(4, rough * 0.8),
    side = (len, f) => {
      let d = 0,
        notch = 0;
      for (let i = 0; i < len; i += step * (0.6 + r())) {
        if (notch-- <= 0 && r() < 0.05) notch = 3;
        d = d * 0.55 + r() * rough * 0.45 + (notch > 0 ? rough * 0.9 : 0) * 0.5;
        P.push(f(i, d));
      }
    };
  side(w, (i, d) => [x + i, y + d]);
  side(h, (i, d) => [x + w - d, y + i]);
  side(w, (i, d) => [x + w - i, y + h - d]);
  side(h, (i, d) => [x + d, y + h - i]);
  return P;
}
export const trace = (g, P) => {
  g.beginPath();
  P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
};

export function drawParchment(g, x, y, w, h, o = {}) {
  const u = o.unit || Math.min(w, h) / 100,
    seed = o.seed || 7,
    r = rng(seed),
    P = tornPath(x, y, w, h, o.rough ?? u * 3, seed);
  g.save();
  g.shadowColor = 'rgba(0,0,0,.6)';
  g.shadowBlur = u * 3;
  g.shadowOffsetY = u;
  trace(g, P);
  g.fillStyle = '#c8924a';
  g.fill();
  g.restore();
  g.save();
  trace(g, P);
  g.clip();
  const G = g.createLinearGradient(x, y, x + w, y + h);
  G.addColorStop(0, '#d9a65c');
  G.addColorStop(0.35, '#e6bd78');
  G.addColorStop(0.7, '#cf9850');
  G.addColorStop(1, '#dcae66');
  g.fillStyle = G;
  g.fillRect(x, y, w, h);
  for (let i = 0; i < 90; i++) {
    const cx = x + r() * w,
      cy = y + r() * h,
      R = u * (3 + r() * 16),
      q = g.createRadialGradient(cx, cy, 0, cx, cy, R),
      dark = r() < 0.6;
    q.addColorStop(0, dark ? 'rgba(120,66,18,.13)' : 'rgba(255,226,160,.16)');
    q.addColorStop(1, 'rgba(120,66,18,0)');
    g.fillStyle = q;
    g.fillRect(cx - R, cy - R, R * 2, R * 2);
  }
  g.lineWidth = Math.max(1, u * 0.15);
  for (let i = 0; i < 5; i++) {
    const v = r() < 0.5;
    g.strokeStyle = 'rgba(90,48,14,.22)';
    g.beginPath();
    let a = v ? x + r() * w : x,
      b = v ? y : y + r() * h;
    g.moveTo(a, b);
    for (let j = 0; j < 14; j++) {
      if (v) {
        b += h / 14;
        a += (r() - 0.5) * u * 1.4;
      } else {
        a += w / 14;
        b += (r() - 0.5) * u * 1.4;
      }
      g.lineTo(a, b);
    }
    g.stroke();
  }
  // scorched rim
  g.lineJoin = 'round';
  for (const [k, a] of [
    [7, 0.1],
    [4.5, 0.16],
    [2.6, 0.28],
    [1.1, 0.6],
  ]) {
    trace(g, P);
    g.lineWidth = u * k * (o.burn ?? 1);
    g.strokeStyle = `rgba(66,28,6,${a})`;
    g.stroke();
  }
  g.restore();
  return P;
}
// The red and cream ruler border seen on every Orient Expedition box.
export function mapBorder(g, x, y, w, h, t, off = 0) {
  g.save();
  g.lineWidth = t;
  g.strokeStyle = '#f0dcae';
  g.strokeRect(x, y, w, h);
  g.setLineDash([t * 2.4, t * 1.7]);
  g.lineDashOffset = -off;
  g.strokeStyle = '#b8231a';
  g.strokeRect(x, y, w, h);
  g.setLineDash([]);
  g.lineWidth = Math.max(1, t * 0.18);
  g.strokeStyle = '#6b1c10';
  g.strokeRect(x - t / 2, y - t / 2, w + t, h + t);
  g.strokeRect(x + t / 2, y + t / 2, w - t, h - t);
  g.restore();
}
export const sheet = (w, h, o) => {
  const c = canvas(w, h);
  drawParchment(c.getContext('2d'), 0, 0, w, h, o);
  return c;
};
// Paper backgrounds for HTML boxes, through CSS variables.
export function paperCss() {
  const c = canvas(512, 256),
    g = c.getContext('2d');
  drawParchment(g, 0, 0, 512, 256, { unit: 2.2, rough: 7, seed: 21, burn: 1.5 });
  const url = `url(${c.toDataURL('image/png')})`;
  document.documentElement.style.setProperty('--paper', url);
}
