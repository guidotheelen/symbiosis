// UX TEAM: the metabolism diagram. Pools are gauges, symbionts are reactions, arrows carry a pulse only when the reaction really fires.
import * as D from './data.js';
import { INK } from './view.js';
const { SYM, SYN } = D;

const { RX, POOL } = D, word = i => /\d/.test(POOL[i]) ? { O2: 'oxygen' }[POOL[i]] || POOL[i] : POOL[i].toLowerCase();
const PCOL = { su: INK.o, lt: INK.h, sug: INK.U, ox: INK.F, co: INK.g, en: INK.U };
const MAKERS = ['sulfur', 'cyano', 'aerobe'], INNER = ['sug', 'ox', 'co', 'su', 'lt'];
export const OUT = { cnido: 'HARPOON', spiro: 'WHIP', vibrio: 'FLASH', kappa: 'TOXIN', rhizo: 'REPAIR', hypha: 'DIG', bdello: 'HUNTERS' };
const clamp = v => Math.max(0, Math.min(1, v || 0));

export class Flow {
  constructor(ui) { this.ui = ui; this.reset(); this.t = 0; }
  reset() { this.v = {}; this.food = 0; this.last = 0; this.rect = this.noteR = this.cure = null; this.left = false; }
  // Once per simulation step. Uses sim.flux rates when Systems provides them, else a moving average of cell activity.
  tick(s) {
    const act = {}; if (!s.flux) for (const c of s.s.cells) if (c.sym && c.act > 0) act[c.sym] = 1;
    for (const k in RX) this.v[k] = s.flux ? s.flux[k]?.rate || 0 : (this.v[k] || 0) * .96 + (act[k] ? .04 : 0);
    const d = s.run.total - this.last; this.last = s.run.total; this.food = Math.min(1, this.food * .97 + (d > 0 ? .3 : 0));
  }
  on(k) { return (k === 'food' ? this.food : this.v[k] || 0) > .1; }
  lim(s, k) { return s.flux?.[k]?.lim || null; }
  blink() { return (this.t >> 4) & 1; }
  // Orthogonal arrow. Lit paths are solid, unlit ones dotted; live ones carry pulses.
  path(pts, col, live, seed = 0, lit = true) {
    const R = this.ui.R, seg = []; let len = 0;
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const [a, b, c, d] = pts.slice(i, i + 4), l = Math.abs(c - a) + Math.abs(d - b), dx = Math.sign(c - a), dy = Math.sign(d - b); seg.push([a, b, dx, dy, l, len]); len += l;
      if (lit) R.rect('ui', Math.min(a, c), Math.min(b, d), Math.abs(c - a) + 1, Math.abs(d - b) + 1, ...(live ? col : INK.d)); else for (let q = 0; q <= l; q += 3) R.rect('ui', a + dx * q, b + dy * q, 1, 1, ...INK.d);
    }
    const [ex, ey] = pts.slice(-2), z = seg[seg.length - 1], c = lit && live ? col : INK.d;
    for (let i = 1; i < 3; i++) R.rect('ui', z[2] ? ex - z[2] * i : ex - i, z[2] ? ey - i : ey - z[3] * i, z[2] ? 1 : i * 2 + 1, z[2] ? i * 2 + 1 : 1, ...c);
    if (live) for (let p = (this.t * .55 + seed * 7) % 14; p < len - 2; p += 14) for (const [x, y, dx, dy, l, o] of seg) if (p >= o && p < o + l) R.rect('ui', x + dx * (p - o) - 1, y + dy * (p - o) - 1, 3, 3, ...INK.h);
  }
  node(k, x, y, n, pre) {
    const R = this.ui.R;
    if (!n && !pre) { for (const [a, b] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) R.rect('ui', x + a, y + b, 1, 1, ...INK.d); return; }
    R.draw('ui', 'sym_' + k, 0, x, y); if (n > 1) this.ui.text('x' + n, x + 8, y - 12, INK.g); if (pre) this.ui.ticks(x - 9, y - 9, 19, 19, this.blink() ? INK.H : INK.d);
  }
  count(s) { const n = {}; for (const c of s.s.cells) if (c.sym) n[c.sym] = (n[c.sym] || 0) + 1; return n; }
  gauge(id, name, x, y, w, v, max, lit, wait) { const u = this.ui, R = u.R; u.text(name, x, y - 5, lit && !(wait && this.blink()) ? INK.h : INK.d); R.rect('ui', x, y + 4, w, 2, ...INK.s); R.rect('ui', x, y + 4, Math.round(w * clamp(v / max)), 2, ...PCOL[id]); }

  // ---- the large plate, used while choosing a card. pre = symbiont the card would add, syn = syntrophy it would add
  big(s, x, y, pre, syn) {
    const u = this.ui, R = u.R, p = s.s, n = this.count(s), pair = SYN[syn], hot = k => k === pre || k === pair?.a || k === pair?.b, has = k => !!n[k] || k === pre, live = k => this.on(k) || hot(k);
    const P = (a, c, k, i) => this.path(a.map((v, j) => v + (j & 1 ? y : x)), c, has(k) && live(k), i, has(k)), T = (t, a, b, c) => u.text(t, x + a, y + b - 3, c), gas = has('cyano') || has('aerobe');
    T('FOOD', 0, 4, INK.h); this.path([x + 26, y + 4, x + 220, y + 4], INK.U, this.on('food'), 0, true);
    T('H2S', 0, 26, has('sulfur') ? INK.o : INK.d); P([20, 26, 47, 26], INK.o, 'sulfur', 1); P([69, 26, 103, 26], INK.U, 'sulfur', 2);
    T('LIGHT', 0, 56, has('cyano') ? INK.h : INK.d); P([28, 56, 47, 56], INK.h, 'cyano', 3); P([69, 59, 103, 59], INK.F, 'cyano', 4); P([69, 53, 86, 53, 86, 32, 103, 32], INK.U, 'cyano', 5);
    this.node('sulfur', x + 58, y + 26, n.sulfur, hot('sulfur')); this.node('cyano', x + 58, y + 56, n.cyano, hot('cyano'));
    this.gauge('sug', 'SUGAR', x + 108, y + 28, 32, p.sug, 30, gas || has('sulfur')); this.gauge('ox', 'O2', x + 108, y + 58, 32, p.ox, 30, gas); this.gauge('co', 'CO2', x + 108, y + 84, 32, p.co, 20, gas);
    P([144, 28, 172, 28, 172, 33], INK.U, 'aerobe', 6); P([144, 58, 170, 58, 170, 53], INK.F, 'aerobe', 7); P([186, 43, 220, 43], INK.U, 'aerobe', 8); P([182, 53, 182, 84, 144, 84], INK.g, 'aerobe', 9);
    this.node('aerobe', x + 176, y + 43, n.aerobe, hot('aerobe')); P([103, 84, 58, 84, 58, 67], INK.g, 'cyano', 10);
    const wired = [...s.run.syn, syn]; // Cable Bacteria: sulfide stands in for oxygen
    if (wired.includes('cable') && !(syn === 'cable' && this.blink())) { for (let q = 58; q <= 180; q += 3) R.rect('ui', x + q, y + 14, 2, 1, ...INK.o); for (let q = 14; q < 33; q += 3) R.rect('ui', x + 180, y + q, 1, 2, ...INK.o); }
    const tx = x + 224, f = Math.round(86 * clamp(p.en / p.store)); R.rect('ui', tx, y, 9, 90, ...INK.d); R.rect('ui', tx + 1, y + 1, 7, 88, ...INK.k); R.rect('ui', tx + 2, y + 88 - f, 5, f, ...INK.U);
    const outs = Object.keys(OUT).filter(k => n[k] || k === pre); u.text('ENERGY', x + 238, y + 83, INK.U);
    outs.forEach((k, i) => { const ox = x + 236 + (i > 3 ? 62 : 0), oy = y + 8 + (i % 4) * 19; if (i < 4) this.path([ox - 2, oy, ox + 5, oy], INK.U, live(k) && RX[k].in.includes('en'), i, true); this.node(k, ox + 14, oy, 1, hot(k)); u.text(OUT[k], ox + 24, oy - 3, INK.g); });
  }

  // ---- the small plate in play. The energy tank never moves; the plate grows to the left as you gain reactions.
  small(s, rx, by, quiet) {
    const u = this.ui, R = u.R, p = s.s, n = this.count(s), outs = Object.keys(OUT).filter(k => n[k]), cols = Math.max(1, Math.ceil(outs.length / 3)); let mk = MAKERS.some(k => n[k]), w = ((n.sulfur || n.cyano) && n.aerobe ? 118 : mk ? 78 : 0) + Math.max(38, 22 + cols * 14); const body = 14 + Math.sqrt(p.cells.length) * 7;
    // Near the floor the body sinks under this plate: then the plate steps aside to the other corner.
    if (!s.boss) this.left = p.y - R.cy + body > by - (this.left ? 63 : 55) && p.x - R.cx + body > rx - w - (this.left ? 20 : 4);
    else if (!(this.t - this.sideT < 120)) { // in a boss fight: the side where it covers nothing, else only the tank, else the least
      const thin = Math.max(38, 22 + cols * 14), hits = (left, w) => { const x = left ? 6 : rx - w, y = by - (left ? 107 : 53), T = u.spot.trade, held = T && this.t - T.t < 12 ? [T] : []; return [...u.zone, ...held].reduce((n, z, i) => n + (z.x < x + w && x < z.x + z.w && z.y < y + 53 && y < z.y + z.h ? i < u.foe ? 1 : 3 : 0), 0); };
      const L = this.left, best = [[L, 0], [!L, 0], [L, 1], [!L, 1]].map(([l, t]) => ({ l, t, n: hits(l, t ? thin : w) })).reduce((a, q) => q.n < a.n ? q : a); if (best.l !== L || best.t !== (this.thin || 0)) { this.left = best.l; this.thin = best.t; this.sideT = this.t; }
    }
    if (!s.boss) this.thin = 0; if (this.thin) { mk = false; w = Math.max(38, 22 + cols * 14); }
    if (this.left) { rx = 6 + w; by -= s.boss ? 54 : 22; } // in a boss fight the bar may lie below it
    const x = rx - w, y = by - 53, tx = rx - Math.max(14, cols * 14) - 14; u.plate(x, y, w, 53); this.rect = { x, y, w, h: 53 };
    const f = Math.round(30 * clamp(p.en / p.store)), low = p.low; R.rect('ui', tx, y + 4, 7, 32, ...INK.d); R.rect('ui', tx + 1, y + 5, 5, 30, ...INK.k); if (!low || this.blink()) R.rect('ui', tx + 1, y + 35 - f, 5, f, ...INK.U); u.text('ENERGY', rx - 4, y + 43, low ? INK.h : INK.g, 1, 1);
    // A defender that gets no energy is a dimmed shape.
    outs.forEach((k, i) => { const ox = tx + 15 + Math.floor(i / 3) * 14, oy = y + 9 + (i % 3) * 12, dry = this.starved(s, k), q = dry ? .35 : 1; R.draw('ui', 'sym_' + k, 0, ox, oy, q, q, q); if (!dry && this.on(k) && RX[k].in.includes('en')) R.rect('ui', tx + 7, oy, 2, 1, ...INK.U); });
    if (quiet) this.noteR = this.noteQ = null; else this.note(s, n, rx, x, y); if (!mk) return;
    const o = tx - (n.aerobe ? 118 : 78), P = (a, c, k, i) => n[k] && this.path(a.map((v, j) => v + (j & 1 ? y : o)), c, this.on(k), i), lim = MAKERS.filter(k => n[k]).map(k => this.lim(s, k)), wait = id => lim.includes(id), src = (id, yy, c) => { if (!(wait(id) && this.blink())) R.rect('ui', o, y + yy - 1, 3, 3, ...c); };
    if (n.sulfur) { src('su', 8, INK.o); P([4, 8, 10, 8], INK.o, 'sulfur', 0); R.draw('ui', 'sym_sulfur', 0, o + 17, y + 8); P([25, 8, 42, 8], INK.U, 'sulfur', 1); }
    if (n.cyano) { src('lt', 25, INK.h); P([4, 25, 10, 25], INK.h, 'cyano', 2); R.draw('ui', 'sym_cyano', 0, o + 17, y + 25); P([25, 28, 42, 28], INK.F, 'cyano', 3); P([25, 23, 34, 23, 34, 13, 42, 13], INK.U, 'cyano', 4); P([44, 43, 17, 43, 17, 33], INK.g, 'cyano', 5); }
    this.gauge('sug', 'SUGAR', o + 46, y + 10, 25, p.sug, 30, 1, wait('sug')); if (n.cyano || n.aerobe) { this.gauge('ox', 'O2', o + 46, y + 26, 25, p.ox, 30, 1, wait('ox')); this.gauge('co', 'CO2', o + 46, y + 41, 25, p.co, 20, 1, wait('co')); }
    if (n.aerobe) { P([74, 8, 91, 8, 91, 12], INK.U, 'aerobe', 6); P([74, 31, 87, 31, 87, 27], INK.F, 'aerobe', 7); R.draw('ui', 'sym_aerobe', 0, o + 92, y + 20); P([101, 20, 115, 20], INK.U, 'aerobe', 8); P([97, 27, 97, 43, 74, 43], INK.g, 'aerobe', 9); }
  }
  // A mycorrhiza with nothing to dig is only idle, not hungry.
  starved(s, k) { const f = s.flux?.[k]; return !!f && f.lim !== 'rock' && (f.starved ?? (f.n > 0 && (f.idle >= f.n || (f.lim === 'en' && f.rate < .05)))); }

  // ---- one partner as a line: who feeds it, what it takes, what it makes, who eats that. n is the rest of the body. Draws only when `draw`; returns its width.
  chain(k, n, x, y, off, draw) {
    const u = this.ui, r = RX[k], own = Object.keys(n).filter(q => q !== k && n[q]), c = off ? INK.d : INK.h, x0 = x, spr = q => { if (draw) u.R.draw('ui', 'sym_' + q, 0, x + 6, y, ...(off ? [.45, .45, .45] : [1, 1, 1])); x += 15; }, word = (t, col) => { if (draw) u.text(t, x, y - 3, col); x += u.width(t) + 4; }, arrow = col => { if (draw) this.path([x, y, x + 8, y], col, false, 0, true); if (draw && !off) { u.rect(x, y, 9, 1, col); u.rect(x + 7, y - 1, 1, 3, col); u.rect(x + 6, y - 2, 1, 5, col); } x += 13; };
    const ins = r.in.filter(i => i !== 'co'), out = r.out.filter(i => i !== 'co'), from = own.filter(q => ins.some(i => i !== 'en' && RX[q].out.includes(i))), to = own.filter(q => out.some(i => i !== 'en' && RX[q].in.includes(i)));
    from.forEach(spr); if (from.length) arrow(PCOL[ins.find(i => RX[from[0]].out.includes(i))] || INK.h); word(ins.map(i => POOL[i]).join(' + '), c); arrow(PCOL[ins[0]] || INK.h); spr(k); arrow(PCOL[out[0]] || INK.U); word(out.length ? out.map(i => POOL[i]).join(' + ') : OUT[k], c); if (to.length) { arrow(PCOL[out.find(i => RX[to[0]].in.includes(i))] || INK.h); to.forEach(spr); } return x - x0;
  }

  // ---- what is wrong, and which partner would fix it. this.cure is that partner: the nearest one gets a marker.
  can(s, k) { return SYM[k].from <= s.run.level && !s.run.without?.sym?.includes(k); }
  maker(s, n, i) { return i === 'ox' ? 'cyano' : i === 'co' ? 'aerobe' : i === 'sug' ? (this.can(s, 'cyano') && s.env?.lt > .05 ? 'cyano' : 'sulfur') : i === 'en' ? (n.aerobe || s.s.sug <= 3 ? 'sulfur' : 'aerobe') : null; }
  trouble(s, n) {
    const p = s.s, low = k => SYM[k].name.toLowerCase(), a = low('aerobe');
    if (p.burn) {
      if (!n.aerobe) return this.can(s, 'aerobe') ? { t: `Oxygen burns you. A ${a} would eat it.`, k: 'aerobe', c: INK.F } : { t: 'Oxygen burns you. Swim out of it.', c: INK.F };
      const dry = s.flux?.aerobe?.lim === 'sug'; return { t: dry ? `Oxygen burns you. Your ${a} has no sugar.` : `Oxygen burns you. One more ${a} would help.`, k: dry ? this.maker(s, n, 'sug') : 'aerobe', c: INK.F };
    }
    const dry = Object.keys(OUT).find(k => n[k] && this.starved(s, k)), held = dry || MAKERS.find(k => n[k] && s.flux?.[k]?.lim && s.flux[k].rate < .05), wl = held && (s.flux[held].lim || 'en'); this.held = wl && wl === this.wl ? (this.held || 0) + 1 : 0; this.wl = wl; if (!wl || this.held < 90) return null;
    const m = this.maker(s, n, wl), ok = m && !n[m] && this.can(s, m); return { t: `${SYM[held].name} ${dry ? 'starves' : `waits for ${word(wl)}`}.${ok ? ` A ${low(m)} makes ${word(wl)}.` : wl === 'su' && s.run.level > 0 && s.run.level < 4 ? ' It wells up from below.' : wl === 'lt' && s.run.level ? ' It comes from above.' : ''}`, k: ok ? m : null, c: INK.g };
  }
  note(s, n, rx, x, y) { const q = this.trouble(s, n); this.cure = q?.k || null; this.noteR = null; this.noteQ = q && (s.s.burn || !this.ui.low) ? { ...q, burn: s.s.burn, x, y: y - 14, w: this.ui.width(q.t) + 8, h: 12 } : null; }
  // Above the panel; if that would cover you or a boss, only a burning is still told, elsewhere.
  say(sx, sy, body) {
    const q = this.noteQ, u = this.ui; this.noteQ = null; if (!q) return; if (!this.left) q.x = this.rect.x + this.rect.w - q.w; q.x = Math.max(2, Math.min(u.R.w - q.w - 2, q.x));
    if (!u.zone.some(z => z.x < q.x + q.w && q.x < z.x + z.w && z.y < q.y + q.h && q.y < z.y + z.h)) this.noteR = u.tag(q.t, q.x, q.y, q.c); else if (q.burn) this.noteR = u.line('burn', q.t, sx, sy, body, q.c);
  }

  // ---- one honest sentence about what a card would connect to
  effect(s, c) {
    const n = this.count(s), name = k => SYM[k].name.toLowerCase(), own = Object.keys(n), r = RX[c.k];
    if (c.type === 'syntrophy') { const S = SYN[c.k]; return S ? `Links them for good. If one dies, the other stops for 10 s.` : ''; }
    if (c.k === 'reserve') return 'Nothing new to gain here. The new cell stays empty.';
    if (c.type === 'mutation') return 'Changes the host. The new cell stays empty: room for a wild partner.';
    if (!r) return '';
    if (c.type === 'copy' || c.type === 'evolve') { const a = s.tierInfo?.(c.k), b = s.tierInfo?.(c.k, 1); if (b?.next && b.tier === a.tier) return `Next step, ${b.next.name}: ${b.next.short || b.next.desc}`; }
    if (c.type === 'evolve') return 'This partner works harder. The new cell stays empty.';
    if (r.in.includes('lt') && s.st.id === 'vent') return 'Needs light. There is none here: idle until the next stratum.';
    const share = (a, b) => a.filter(i => INNER.includes(i) && b.includes(i)).map(word).join(' and '), feeds = own.filter(q => q !== c.k && share(r.out, RX[q]?.in || [])), fed = own.filter(q => q !== c.k && share(r.in, RX[q]?.out || []));
    if (feeds.length && feeds.some(q => fed.includes(q))) return `Closes a loop: your ${name(feeds.find(q => fed.includes(q)))} feeds it, and it feeds back.`;
    if (feeds.length) return `Its ${share(r.out, RX[feeds[0]].in)} feeds your ${name(feeds[0])}.`;
    if (fed.length) return `Runs on the ${share(r.in, RX[fed[0]].out)} from your ${name(fed[0])}.`;
    if (c.k === 'sulfur') return 'Turns sulfide in the water into sugar and energy. Stay near the plumes.';
    if (c.k === 'aerobe') return 'Burns sugar with oxygen. Nothing in you makes oxygen yet.';
    if (r.out.includes('en')) return 'A new source of energy.';
    if (r.in.includes('en')) return MAKERS.some(k => n[k]) ? 'Spends energy. Your metabolism pays for it.' : 'Spends energy. So far only food pays for it.';
    return 'Works for free.';
  }
}
