// UX TEAM: game controllers. Turns whatever a pad reports into actions, and learns the layout of a pad that reports it in its own way.
// An input is { b: button } or { a: axis, on: value when pressed, off: value at rest }, plus hat: 1 when one axis carries the whole d-pad in 8 steps.
const { abs, min, max, hypot, round } = Math, STEP = 2 / 7;
export const ACTIONS = ['right', 'down', 'up2', 'down2', 'left2', 'right2', 'dash', 'film', 'swap', 'back', 'pause'];
const CROSS = ['up2', 'down2', 'left2', 'right2'], LETTER = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'SELECT', 'START', 'L3', 'R3', 'UP', 'DOWN', 'LEFT', 'RIGHT', 'HOME'];
const DEFAULT = { right: [{ a: 0, on: 1, off: 0 }], down: [{ a: 1, on: 1, off: 0 }], up2: [{ b: 12 }], down2: [{ b: 13 }], left2: [{ b: 14 }], right2: [{ b: 15 }], dash: [{ b: 0 }], film: [{ b: 2 }, { b: 7 }], swap: [{ b: 3 }], back: [{ b: 1 }], pause: [{ b: 9 }] };
const num = v => typeof v === 'number' && Number.isFinite(v), idx = v => Number.isInteger(v) && v >= 0 && v < 64;
const okIn = q => !!q && (idx(q.b) || (idx(q.a) && num(q.on) && num(q.off) && abs(q.on - q.off) > .3));
// A stored layout, checked: unknown actions and damaged inputs are dropped; without a dash button it is useless.
export function cleanMap(m) { if (!m || typeof m !== 'object') return null; const o = {}; for (const k of ACTIONS) o[k] = (Array.isArray(m[k]) ? m[k] : []).filter(okIn).slice(0, 2).map(q => idx(q.b) ? { b: q.b } : { a: q.a, on: q.on, off: q.off, ...(q.hat ? { hat: 1 } : {}) }); return o.dash.length ? o : null; }

const pressed = (p, i) => { const b = p.buttons[i]; return !!b && (b.pressed || b.value > .5); };
const eighth = v => (v + 1) / STEP; // a hat axis: 0 up, 2 right, 4 down, 6 left, outside at rest
// How far an input is pressed, 0..1; a stick axis also goes to -1.
function amount(p, q) {
  if (q.b !== undefined) return pressed(p, q.b) ? 1 : 0; const v = p.axes[q.a]; if (!num(v)) return 0;
  if (q.hat) { const e = eighth(v), n = round(e), d = abs(n - round(eighth(q.on))); return n >= 0 && n <= 7 && abs(e - n) < .15 && min(d, 8 - d) <= 1 ? 1 : 0; }
  return max(-1, min(1, (v - q.off) / (q.on - q.off)));
}

export class Pads {
  constructor(store) { this.store = store; this.cur = -1; this.base = {}; this.prev = {}; this.hits = {}; this.learn = null; this.clear(); }
  clear() { this.on = this.far = false; this.x = this.y = this.mx = this.my = 0; this.down = {}; this.film = this.swap = this.ok = false; }
  // window.__pads: controllers the Mac app reads itself, because WebKit does not show them (mac/pads.swift).
  list() { try { return [...(navigator.getGamepads?.() || []), ...(globalThis.__pads || [])].filter(q => q && q.connected !== false && q.buttons.length >= 4 && q.axes.length >= 2); } catch { return []; } }
  get pad() { return this.list().find(q => q.index === this.cur) || null; }
  map(p = this.pad) { return p && this.store.pads[p.id] || DEFAULT; }
  custom(p = this.pad) { return !!(p && this.store.pads[p.id]); }
  // Its buttons are a guess: the browser does not know this pad, and nobody has set it up.
  unknown(p = this.pad) { return !!p && p.mapping !== 'standard' && !this.custom(p); }
  name(p = this.pad) { return p ? String(p.id).replace(/\(.*?\)/g, '').replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, '').replace(/\s+/g, ' ').trim() || 'Controller' : ''; }
  word(q, p = this.pad) { return !q ? 'NONE' : q.b !== undefined ? (p?.mapping === 'standard' ? LETTER[q.b] : '') || `BUTTON ${q.b + 1}` : `AXIS ${q.a + 1}`; }
  label(k) { const p = this.pad, q = this.map(p)[k]?.[0]; return !this.custom(p) && q?.b !== undefined ? LETTER[q.b] : this.word(q, p); }

  // Short and rare: a new pulse only starts when the last one is over, unless it is stronger.
  rumble(ms, k) { const v = this.pad?.vibrationActuator, now = performance.now(); if (!v?.playEffect || (now < (this.rumT || 0) && k <= this.rumK)) return; this.rumT = now + ms + 60; this.rumK = k; try { v.playEffect('dual-rumble', { duration: ms, strongMagnitude: k, weakMagnitude: min(1, k + .2) })?.catch?.(() => {}); } catch { /* no motor */ } }
  rank(p) { return this.custom(p) ? 2 : p.mapping === 'standard' ? 1 : 0; }

  // Once per frame. The pad that was touched last is the one in use; the others may lie on the table.
  // One controller can be listed twice: then its known layout wins, and it does not flip between the two.
  poll() {
    const L = this.list(), lives = []; let touched = false; this.n = (this.n || 0) + 1; this.lost = false;
    for (const p of L) {
      const b = p.buttons.map((_, i) => pressed(p, i)), o = this.base[p.index]; if (!o || o.id !== p.id) { this.base[p.index] = { id: p.id, b, axes: [...p.axes] }; if (!b.some(Boolean)) continue; }
      const B = this.base[p.index], live = b.some((v, i) => v && !B.b[i]) || p.axes.some((v, i) => abs(v - B.axes[i]) > .5) || (!o && b.some(Boolean)); B.b = b; if (live) p.axes.forEach((v, i) => { B.axes[i] = v; });
      if (live) lives.push(p);
    }
    if (lives.length) {
      const cur = L.find(q => q.index === this.cur), best = lives.reduce((a, q) => this.rank(q) > this.rank(a) ? q : a), mine = lives.some(q => q.index === this.cur); if (mine) this.curN = this.n;
      const idle = !cur || (!mine && this.n - (this.curN ?? -999) > 40); touched = mine;
      if (best.index !== this.cur && (idle || this.rank(best) > this.rank(cur)) && (!this.learn || !this.learn.i)) { this.cur = best.index; this.curN = this.n; this.prev = {}; touched = true; if (this.learn) this.begin(); }
    }
    if (!L.some(p => p.index === this.cur)) { const p = L.find(q => q.mapping === 'standard') || L[0]; this.lost = this.cur >= 0; this.curN = -999; this.cur = p ? p.index : -1; this.prev = {}; if (this.learn) this.learn = null; }
    const p = L.find(q => q.index === this.cur); if (!p) { this.clear(); this.hits = {}; return touched; }
    if (this.learn) { this.capture(p); this.clear(); this.hits = {}; this.prev = null; return touched; }
    const m = this.map(p), val = k => (m[k] || []).reduce((n, q) => { const v = amount(p, q); return abs(v) > abs(n) ? v : n; }, 0), down = {}; for (const k of ACTIONS) down[k] = val(k) > .6; // a trigger can read halfway until its first touch
    let x = val('right'), y = val('down'); const raw = hypot(x, y); this.far = raw > .5; if (raw <= .22) { x = down.right2 - down.left2; y = down.down2 - down.up2; }
    this.hits = {}; for (const k of ['dash', 'film', 'swap', 'back', 'pause']) this.hits[k] = down[k] && !!this.prev && !this.prev[k]; this.prev = down; this.down = down;
    const t = i => pressed(p, i) && p.mapping === 'standard'; this.tab = (t(5) && !this.sh) - (t(4) && !this.sh); this.sh = t(4) || t(5); // shoulders turn notebook pages
    this.on = true; this.x = x; this.y = y; // for menus; in play the stick is smooth: nothing at .18, full speed at .92
    const sx = val('right'), sy = val('down'), q = raw > .18 ? min(1, (raw - .18) / .74) / raw : 0, cross = !q && (x || y) ? 1 / hypot(x, y) : 0; this.mx = cross ? x * cross : sx * q; this.my = cross ? y * cross : sy * q; this.film = down.film; this.swap = down.swap; this.ok = down.dash; return touched || this.far || Object.keys(down).some(k => down[k] && k !== 'right' && k !== 'down');
  }

  // ---- learning a layout: hold, settle, let go. What an axis returns to afterwards is its true rest, whatever it said before the first touch.
  begin() { const p = this.pad; if (!p) return false; this.saved = false; this.learn = { i: 0, map: {}, st: 'rest', note: '', at: [], still: 0 }; return true; }
  cancel() { this.learn = null; this.prev = null; }
  skip() { const L = this.learn; if (!L) return; if (ACTIONS[L.i] === 'dash') { L.note = 'This one is needed'; return; } L.map[ACTIONS[L.i]] = []; this.next(); }
  next() { const L = this.learn; L.i++; L.st = 'rest'; L.note = ''; if (L.i >= ACTIONS.length) this.finish(); }
  finish() {
    const m = this.learn.map, p = this.pad, hats = CROSS.flatMap(k => m[k]).filter(q => q.a !== undefined && (q.off > 1.05 || (abs(q.on) < .9 && abs(eighth(q.on) - round(eighth(q.on))) < .15))).map(q => q.a);
    for (const k of CROSS) for (const q of m[k]) if (hats.includes(q.a)) q.hat = 1; // one axis for the whole cross
    const o = cleanMap(m); if (o && p) { this.store.pads[p.id] = o; this.store.write(); } this.cancel(); this.saved = !!o;
  }
  reset() { const p = this.pad; if (p) { delete this.store.pads[p.id]; this.store.write(); } this.prev = null; }
  capture(p) {
    const L = this.learn, k = ACTIONS[L.i], stick = L.i < 2, b = p.buttons.map((_, i) => pressed(p, i)), a = [...p.axes];
    if (L.at.length === a.length && a.every((v, i) => abs(v - L.at[i]) < .06)) L.still++; else { L.still = 0; L.at = a; }
    if (L.st === 'rest') { const quick = L.b0 && b.some((v, i) => v && !L.b0[i]); if (L.still < 6 && !quick) return; L.a0 = quick ? L.a0 : a; L.b0 = quick ? L.b0 : b; L.ax = a.map(() => null); L.st = 'wait'; }
    if (L.st === 'held') { if (!b[L.b]) this.take({ b: L.b }); return; }
    if (!stick) { const i = b.findIndex((v, i) => v && !L.b0[i]); L.b0 = b; if (i >= 0) { L.b = i; L.st = 'held'; return; } } // a trigger can be both; its button is steadier
    a.forEach((v, i) => { let m = L.ax[i]; if (!m) { if (abs(v - L.a0[i]) < .04) return; m = L.ax[i] = { first: v, lo: v, hi: v }; } m.lo = min(m.lo, v); m.hi = max(m.hi, v); });
    if (L.still < 8) return; let best = null, bd = .5; L.ax.forEach((m, i) => { if (!m) return; const on = abs(m.hi - a[i]) > abs(m.lo - a[i]) ? m.hi : m.lo, d = abs(on - a[i]); if (d > bd) { bd = d; best = { i, on, m }; } });
    if (!best) return; const { i, on, m } = best, v = a[i], z = L.a0[i], woke = abs(z) < .01 && m.first <= -.5; // at rest a trigger is -1, but it says 0 until it is touched
    const free = abs(v - z) < .25 || abs(v) > 1.05 || (abs(z) < .01 && (woke ? v - m.first < .25 : v <= -.9 && on > .5)); if (free) this.take({ a: i, on, off: v });
  }
  take(q) {
    const L = this.learn, k = ACTIONS[L.i], same = o => q.b !== undefined ? o.b === q.b : o.a === q.a && (abs(o.on - q.on) < .15 || L.map.right?.includes(o) || L.map.down?.includes(o)), dup = Object.keys(L.map).find(n => L.map[n].some(same));
    if (dup) { L.note = `Already used for ${NAMES[dup]}`; L.st = 'rest'; return; } L.map[k] = [q]; this.next();
  }
}
export const NAMES = { right: 'Stick right', down: 'Stick down', up2: 'D-pad up', down2: 'D-pad down', left2: 'D-pad left', right2: 'D-pad right', dash: 'Dash, OK', film: 'Biofilm', swap: 'Exchange', back: 'Back', pause: 'Pause' };
export const ASK = { right: 'Push the left stick right, then let go', down: 'Pull the left stick down, then let go', up2: 'Press up on the d-pad', down2: 'Press down on the d-pad', left2: 'Press left on the d-pad', right2: 'Press right on the d-pad', dash: 'Press the button for: Dash', film: 'Press the button for: Biofilm', swap: 'Press the button for: Exchange', back: 'Press the button for: Back', pause: 'Press the button for: Pause' };
