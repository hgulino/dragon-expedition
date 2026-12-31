// Expedition tickets, the phones that own them, and the high score boards.
// A ticket is given at the end of the finale, and is worth the studs the player had left. Only whole expeditions count for the boards. The first phone that scans its QR code owns it.
import { randomInt } from 'node:crypto';

const ABC = 'ABCDEFGHJKMNPQRTUVWXY346789';
const newCode = () => Array.from({ length: 10 }, () => ABC[randomInt(ABC.length)]).join('');
const deviceName = (ua = '') =>
  /iPhone/.test(ua)
    ? 'iPhone'
    : /iPad/.test(ua)
      ? 'iPad'
      : /Android/.test(ua)
        ? /Mobile/.test(ua)
          ? 'Android phone'
          : 'Android tablet'
        : /Macintosh|Windows|Linux|CrOS/.test(ua)
          ? 'Computer'
          : 'Phone';
const cleanName = (s) =>
  String(s ?? '')
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N} .'\-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 14);
export const isPhoneId = (s) => typeof s === 'string' && /^[0-9a-f]{32}$/.test(s);
const MAX_PHONES = 5000;

export function makeScores({ load, save, config }) {
  const data = { next: 1, nextPhone: 1, dayStart: Date.now(), showStart: Date.now(), tickets: [], phones: {}, ...load('tickets.json') };
  const byCode = new Map(data.tickets.map((t) => [t.code, t]));
  let timer = null;
  const flush = () => {
    clearTimeout(timer);
    timer = null;
    save('tickets.json', data);
  };
  const touch = () => {
    timer ||= setTimeout(flush, 1500);
  }; // phones save often, so writes are bundled

  // ---------- phones ----------
  // A web page cannot read a phone's serial number. Its browser keeps a random id instead, and we give each id a short number.
  function phone(id, ua) {
    if (!isPhoneId(id)) return null;
    let p = data.phones[id];
    if (!p) {
      if (Object.keys(data.phones).length >= MAX_PHONES) return null;
      p = data.phones[id] = { no: data.nextPhone++, name: '', device: deviceName(ua), first: Date.now(), last: Date.now(), game: null };
    }
    p.last = Date.now();
    touch();
    return p;
  }
  const label = (t) => {
    const p = t.phone && data.phones[t.phone];
    return p?.name || (p ? `Phone ${p.no}` : `Ticket ${t.n}`);
  };

  // ---------- tickets ----------
  function issue({ value, spins, from, phone: id = null, practice = false }) {
    const t = {
      n: data.next++,
      code: newCode(),
      value: Math.floor(value),
      spins,
      from,
      at: Date.now(),
      phone: id,
      claimedAt: id ? Date.now() : null,
      done: true,
      practice,
      void: false,
      won: false,
    };
    data.tickets.push(t);
    byCode.set(t.code, t);
    flush();
    return t;
  }
  function claim(code, id) {
    const t = byCode.get(String(code).toUpperCase());
    if (!t || t.void) return { error: 'That ticket is not valid. Ask at the machine.' };
    if (t.phone && t.phone !== id) return { error: `Ticket ${t.n} was already saved on another phone.` };
    if (!t.phone) {
      t.phone = id;
      t.claimedAt = Date.now();
      flush();
    }
    return { ticket: t };
  }

  // ---------- boards ----------
  const counts = (t, since) => !t.void && t.done && !t.practice && t.at >= since && (t.from === 'big' || config.phoneScores);
  // Best ticket of each player, highest first; equal scores go to whoever was first.
  function board(since, n) {
    const best = new Map();
    for (const t of data.tickets) {
      if (!counts(t, since)) continue;
      const k = t.phone || 't' + t.n,
        b = best.get(k);
      if (!b || t.value > b.value) best.set(k, t);
    }
    return [...best.values()].sort((a, b) => b.value - a.value || a.at - b.at).slice(0, n);
  }
  const open = (t) => ({ n: t.n, name: label(t), value: t.value }); // what everybody may see
  const boards = () => ({ day: board(data.dayStart, 5).map(open), show: board(data.showStart, 5).map(open) });
  const full = (t) => ({
    ...open(t),
    check: t.code.slice(-4),
    at: t.at,
    spins: t.spins,
    from: t.from,
    void: t.void,
    done: !!t.done && !t.practice,
    won: t.won,
    phone: t.phone ? { no: data.phones[t.phone]?.no, device: data.phones[t.phone]?.device, named: !!data.phones[t.phone]?.name } : null,
  });
  const adminView = () => ({
    day: board(data.dayStart, 10).map(full),
    show: board(data.showStart, 10).map(full),
    recent: data.tickets.slice(-25).reverse().map(full),
    dayStart: data.dayStart,
    showStart: data.showStart,
    phones: Object.keys(data.phones).length,
    tickets: data.tickets.length,
  });
  const mine = (id) =>
    data.tickets
      .filter((t) => t.phone === id && !t.void)
      .slice(-20)
      .reverse()
      .map((t) => ({
        n: t.n,
        value: t.value,
        at: t.at,
        check: t.code.slice(-4),
        from: t.from,
        won: t.won,
        counts: !!t.done && !t.practice && (t.from === 'big' || config.phoneScores),
      }));
  const find = (n) => data.tickets.find((t) => t.n === n);

  return {
    data,
    phone,
    issue,
    claim,
    boards,
    adminView,
    mine,
    find,
    flush,
    touch,
    label,
    rename(id, name) {
      const p = data.phones[id];
      if (p) {
        p.name = cleanName(name);
        flush();
      }
    },
    // attendant
    resetDay() {
      data.dayStart = Date.now();
      flush();
    },
    resetShow() {
      data.showStart = data.dayStart = Date.now();
      flush();
    },
    toggleVoid(n) {
      const t = find(n);
      if (t) {
        t.void = !t.void;
        flush();
      }
    },
    clearName(n) {
      const p = data.phones[find(n)?.phone];
      if (p) {
        p.name = '';
        flush();
      }
    },
    giveTo(n) {
      const t = find(n);
      if (t && !t.void) {
        t.won = !t.won;
        flush();
      }
    },
    given: () => data.tickets.some((t) => t.won && t.at >= data.showStart),
  };
}
