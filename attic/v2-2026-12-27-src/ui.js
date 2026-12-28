// UX TEAM: everything on the glass between you and the specimen. Screen coordinates, layer 'ui', flat inks, whole pixels.
import { GLYPH } from './art-font.js';
import { INK, COL } from './view.js';
import * as D from './data.js';
import { WH } from './sim.js';
import { Flow } from './ui-flow.js';
import { LOGO } from './ui-logo.js';
import { save, learn } from './save.js';
import { Light } from './ui-light.js';
const { STRATA, SYM, SYN, MODS, MT, M } = D, { min, max, round, floor, hypot, abs, sqrt } = Math, clamp = (v, a, b) => min(b, max(a, v));
const SWAP = { 'µ': 'u', '×': 'x', '→': '>', '·': '-', '=': '-', '°': '', '[': '(', ']': ')', _: '-' };
const TYPE = { copy: 'REPLICATION', evolve: 'SELECTION', gene: 'GENE TRANSFER', syntrophy: 'SYNTROPHY', mutation: 'MUTATION' };
export const ORG = [['rod', 'Half rod, half sphere. It grazes on dissolved sugar.'], ['clost', 'A strict anaerobe: oxygen kills it.'], ['phage', 'Phages outnumber bacteria about ten to one.'], ['ciliate', 'Hunts other ciliates and swallows them whole.'], ['amoeba', 'Flows around its prey and digests it alive.'], ['cyst', 'Spores survive boiling, drought and radiation.'], ['seg', 'Four of every five animals on Earth are nematodes.'], ['titan', 'Its tail contracts and drives a tube through the wall of its host.']];

// What killed you, in plain words. Anything not listed is an organism's own name.
const CAUSE = { tide: 'the phage tide', phage: 'a bacteriophage', worm: 'Nematoda', titan: 'the giant phage', needle: 'the needle of the giant phage', shot: 'a volley from the giant phage' };
const NUCLEUS = 'Your nucleus is the cell with the bright core. If it dies, every cell dies.', RULE = [...(D.RULES?.nucleus ? [] : [NUCLEUS]), ...Object.values(D.RULES || {})];
const PAPER = { H: INK.k, h: INK.k, g: INK.d, d: INK.d }; // the victory plate is printed the other way round: black ink on light
const SHOW = 240, REST = 1500; // ticks a prompt stays readable, and ticks before it may return
const over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
export class UI {
  constructor(R) { this.R = R; this.t = 0; this.dev = 'key'; this.flow = new Flow(this); this.light = new Light(this); this.clear(); }
  clear() { this.labels = []; this.msg = null; this.hits = []; this.tip = null; this.tipT = 0; this.found = []; this.feed = ''; this.flow.reset(); this.mv = 0; this.did = {}; this.rest = {}; this.nuc = 0; this.side = 0; this.put = []; this.capB = 0; }

  // ---- primitives ----------------------------------------------------------
  ch(c) { return GLYPH[c] ? c : SWAP[c] ?? (c === ' ' ? ' ' : ''); }
  width(s) { let w = 0; for (const c of String(s)) { const g = this.ch(c); if (g) w += (GLYPH[g] ?? 2) + 1; } return w - 1; }
  text(s, x, y, c = INK.h, a = 1, align = 0) {
    s = String(s); if (align) x -= this.width(s) * align; x = round(x);
    for (const q of s) { const g = this.ch(q); if (!g) continue; if (g !== ' ') this.R.draw('ui', 'f_' + g, 0, x, y, ...c, a); x += (GLYPH[g] ?? 2) + 1; } return x;
  }
  wrap(s, w) { const o = []; let l = ''; for (const k of String(s).split(' ')) { if (l && this.width(l + ' ' + k) > w) { o.push(l); l = k; } else l = l ? l + ' ' + k : k; } if (l) o.push(l); return o; }
  para(s, x, y, w, c = INK.g, lh = 10) { for (const l of this.wrap(s, w)) { this.text(l, x, y, c); y += lh; } return y; }
  rect(x, y, w, h, c) { if (w > 0 && h > 0) this.R.rect('ui', x, y, w, h, ...c); }
  ticks(x, y, w, h, c = INK.d, l = 3) { for (const [a, b, sx, sy] of [[x, y, 1, 1], [x + w - 1, y, -1, 1], [x, y + h - 1, 1, -1], [x + w - 1, y + h - 1, -1, -1]]) { this.rect(sx > 0 ? a : a - l + 1, b, l, 1, c); this.rect(a, sy > 0 ? b : b - l + 1, 1, l, c); } }
  plate(x, y, w, h, c = INK.d) { x = round(x); y = round(y); this.rect(x, y, w, h, INK.k); if (c) this.ticks(x, y, w, h, c); }
  bar(x, y, w, v, c, h = 3) { this.rect(x, y, w, h, INK.s); this.rect(x, y, round(clamp(v, 0, 1) * w), h, c); }
  black() { this.rect(0, 0, this.R.w, this.R.h, INK.k); }
  hit(x, y, w, h, i, extra) { this.hits.push({ x, y, w, h, i, ...extra }); }
  at(m) { for (let k = this.hits.length - 1; k >= 0; k--) { const r = this.hits[k]; if (m.x >= r.x && m.x < r.x + r.w && m.y >= r.y && m.y < r.y + r.h) return r; } return null; }
  // The eyepiece: everything outside a circle is black.
  hole(cx, cy, r) { const { w, h } = this.R; r = floor(r); for (let y = 0; y < h; y++) { const d = y - cy, q = abs(d) < r ? floor(sqrt(r * r - d * d)) : -1; if (q < 0) this.rect(0, y, w, 1, INK.k); else { this.rect(0, y, cx - q, 1, INK.k); this.rect(cx + q, y, w - cx - q, 1, INK.k); } } }
  graticule(cx, cy, r, n = 72) { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, l = i % 6 === 0 ? 5 : 2; for (let k = 0; k < l; k++) this.rect(round(cx + Math.cos(a) * (r + 2 + k)), round(cy + Math.sin(a) * (r + 2 + k)), 1, 1, INK.d); } }
  key(k) { return ({ key: { move: 'W A S D', dash: 'SPACE', film: 'HOLD E', swap: 'HOLD Q', ok: 'ENTER', back: 'ESC', pick: 'A / D' }, mouse: { move: 'HOLD LEFT BUTTON', dash: 'RIGHT CLICK', film: 'HOLD RIGHT', swap: 'HOLD MIDDLE', ok: 'CLICK', back: 'ESC', pick: 'POINT' }, pad: { move: 'LEFT STICK', dash: 'A', film: 'HOLD X', swap: 'HOLD Y', ok: 'A', back: 'B', pick: 'STICK' } })[this.dev][k]; }

  // ---- time: once per simulation step, so nothing runs double speed on a 120 Hz screen
  tick(s, state) {
    this.t++; this.flow.t = this.t; if (state !== 'play') return;
    this.feed = ''; this.flow.tick(s); for (const l of this.labels) l.t--; this.labels = this.labels.filter(l => l.t > 0);
    if (this.msg && --this.msg.t <= 0) this.msg = null;
    if (this.t % 30 === 0) this.observe(s);
    this.guide(s);
  }
  observe(s) { const R = this.R; for (let i = 0; i < s.n; i++) { if (!s.on[i]) continue; const x = s.x[i] - R.cx, y = s.y[i] - R.cy; if (x > 0 && y > 0 && x < R.w && y < R.h) this.discover('org', ORG[s.ty[i]]?.[0]); } }
  discover(list, k) { if (this.log !== false && learn(list, k)) this.found.push([list, k]); }

  // ---- simulation events ---------------------------------------------------
  say(a, b, t, c) { this.msg = { a, b, t, T: t, c }; }
  onEvent(e, s) {
    if (e.k === 'label') { this.labels.push({ x: e.x, y: e.y, k: e.d, t: 330 }); this.discover('seen', e.d); }
    else if (e.k === 'host' && SYM[e.d]) { this.discover('seen', e.d); this.discover('hosted', e.d); this.say(SYM[e.d].name, [SYM[e.d].does, SYM[e.d].fact], 360); this.did.host = 1; }
    else if (e.k === 'tide') this.say('PHAGE TIDE', 'Infected water is rising. Climb.', 260, INK.c);
    else if (e.k === 'gate') s.forced ? this.say('A WAY OUT', 'The tide tore it open early. You go up short of cells, but alive. Go now.', 420) : this.say('APERTURE OPEN', 'The way up is open. Follow the marker.', 300);
    else if (e.k === 'bossdead') { this.msg = null; if (s.pending > 0) this.feed = D.BOSS?.[e.d]?.dead || ''; }
    else if (e.k === 'boss') this.say(s.boss?.name || '', (s.boss?.sub || '').replace('HOLD E', this.key('film')), 300, INK.c);
    else if (e.k === 'level') { this.discover('strata', s.st.id); this.say(s.st.name, `${s.st.age} ago. ${s.st.note}`, 340); }
    else if (e.k === 'event' && D.EVENTS?.[e.d]) this.say(D.EVENTS[e.d].name, D.EVENTS[e.d].desc, 280);
    else if (e.k === 'hurt') { const c = s.s.cells[0]; if (c && c.fl > 0 && abs(c.x - e.x) < 1 && abs(c.y - e.y) < 1) this.nuc = 1; }
    else if (e.k === 'dormant' && SYM[e.d]) this.say(SYM[e.d].name, 'Dormant. It has been without fuel for too long.', 220);
    else if (e.k === 'release' && SYM[e.d]) this.say(SYM[e.d].name, 'Released. One cell is vacant.', 160);
    else if (e.k === 'bossphase' && D.BOSS?.[e.d]) this.say(D.BOSS[e.d].name, D.BOSS[e.d].moult, 200, INK.c);
  }

  // ---- first minutes: one instruction at a time, gone for good once done -----
  guide(s) {
    if (!save.set.guide || this.teach === false || s.done || s.over) { this.tip = null; return; }
    const p = s.s, d = save.tut, near = (r, f) => { let b = null, bd = r; for (let i = 0; i < s.n; i++) if (s.on[i] && f(s.ty[i])) { const q = hypot(s.x[i] - p.x, s.y[i] - p.y); if (q < bd) { bd = q; b = { x: s.x[i], y: s.y[i], d: q }; } } return b; };
    this.mv += hypot(p.vx, p.vy); if (this.mv > 45) this.did.swim = 1; if (s.run.total > 2.5) this.did.eat = 1; if (s.run.div > 1) this.did.divide = 1;
    let nd = false; for (const k in this.did) if (this.did[k] && !d[k]) { d[k] = 1; nd = true; } if (nd) { learn('strata', s.st.id); this.dirty = true; }
    // A prompt stays until it is done or has been readable long enough. Then it rests before it may return.
    let T = this.tip; if (T && d[T.id]) T = this.tip = null; if (T && (!s.trade?.full || this.failing(s))) T.n++; for (const k in this.rest) if (this.rest[k] > 0) this.rest[k]--;
    const K = k => this.key(k), wild = s.wild.filter(o => !o.stray).map(o => ({ x: o.x, y: o.y, d: hypot(o.x - p.x, o.y - p.y) })).sort((a, b) => a.d - b.d)[0];
    const L = [
      ['nucleus', () => this.nuc, 'Your nucleus was hit', 'Guard the cell with the bright core. If it dies, you die.', () => p.cells[0] && { x: p.cells[0].x, y: p.cells[0].y, d: 0 }],
      ['climb', () => s.tideOn && s.tide - p.y < 420, 'Climb', 'The red water kills. Go up.'],
      ['swim', () => true, K('move'), 'Swim'],
      ['eat', () => d.swim, 'Eat', 'Touch the grey cells. Food is energy and growth.', () => near(150, t => t === M.rod)],
      ['goal', () => d.eat && s.run.level === 0 && !s.gate, `Grow to ${s.st.need} cells`, 'Then climb to an opening, before the tide.'],
      ['host', () => (d.eat || s.trade) && s.vacant() && wild?.d < 210, 'Trade', 'Stay close to it. It moves in and works for you.', () => wild],
      ['dash', () => d.eat && near(74, t => t !== M.rod && t !== M.cyst), K('dash'), 'Dash through threats', () => near(90, t => t !== M.rod && t !== M.cyst)],
      ['film', () => d.eat && near(110, t => t !== M.rod && t !== M.cyst) && p.en > 8, K('film'), 'Swim away. The wall of biofilm lands behind you.'],
      ['dig', () => d.host && this.soft(s), 'Dig', 'Soft crust gives way. Push into it.', () => this.soft(s)],
      ['divide', () => d.eat && s.run.bio / s.need() > .6, 'Grow', 'When biomass is full you divide and choose.'],
    ];
    if (T) {
      const q = L.find(q => q[0] === T.id), on = (this.t % 10 === 0 || T.n >= SHOW) && q[1](); if (this.t % 10 === 0 || T.id === 'nucleus') T.at = q[4]?.() || T.at; if (T.n < SHOW) return;
      if (T.id === 'nucleus' || T.id === 'goal' || (T.id === 'climb' && !on)) this.did[T.id] = 1; // read once is enough
      else if (['swim', 'eat', 'host', 'climb'].includes(T.id) && on && (!this.nuc || d.nucleus)) return;
      this.rest[T.id] = REST; this.tip = null; return;
    }
    if (this.t % 10) return; const f = L.find(q => !d[q[0]] && !(this.rest[q[0]] > 0) && q[1]()); if (f) this.tip = { id: f[0], a: f[2], b: f[3], at: f[4]?.() || null, n: 0 };
  }
  failing(s) { const c = s.s.cells[0]; return !!c && c.hp < c.max * .35; }
  // Why there is no energy, from the real state of the body.
  hunger(s) {
    const p = s.s, burner = p.cells.some(c => c.sym === 'aerobe'); if (p.sug <= (burner ? 1 : 3)) return 'No sugar left. Eat.';
    return !burner ? 'Sugar, but nothing to burn it. Host a proto-mitochondrion.' : s.flux?.aerobe?.lim === 'ox' ? 'Sugar, but no oxygen to burn it.' : 'Your guests spend more than you make.';
  }
  soft(s) { const p = s.s; let b = null, bd = 60; for (let j = -14; j <= 14; j += 2) for (let i = -14; i <= 14; i += 2) { const x = p.x + i * 4, y = p.y + j * 4; if (s.tile(x, y) === 2) { const d = hypot(i, j) * 4; if (d < bd) { bd = d; b = { x, y, d }; } } } return b; }

  // ---- in play ---------------------------------------------------------------
  um(s) { return parseFloat(s.st.bar) / 40; }
  dist(s, px) { const v = px * this.um(s); return v >= 1000 ? (v / 1000).toFixed(1) + ' mm' : (v < 10 ? v.toFixed(1) : round(v)) + ' µm'; }
  tag(a, x, y, c = INK.h, align = 0) { const w = this.width(a) + 8; x = round(clamp(x - w * align, 2, this.R.w - w - 2)); y = round(y); this.rect(x, y, w, 12, INK.k); this.text(a, x + 4, y + 2, c); return { x, y, w, h: 12 }; }
  hud(s, quiet) {
    const R = this.R, p = s.s, run = s.run, W = R.w, H = R.h, sx = p.x - R.cx, sy = p.y - R.cy, zoomed = (R.zoom || 1) > 1; if (zoomed) return;
    const body = 12 + sqrt(p.cells.length) * 7, n = p.cells.length, need = s.st.need;
    // growth: biomass towards the next division, cells towards the aperture
    const cnt = `${n}/${need} cells`, cw = max(this.width(cnt), this.width('biomass')), pw = max(need, n) * 5 - 1, gw = pw + cw + 16; this.plate(6, 6, gw, 26); this.bar(11, 12, pw, run.bio / s.need(), INK.h, 3); this.text('biomass', 17 + pw, 9, INK.g);
    for (let i = 0; i < max(need, n); i++) { const x = 11 + i * 5, on = i < n; if (on) this.rect(x, 21, 4, 5, i >= need ? INK.g : INK.h); else { this.rect(x, 21, 4, 5, INK.d); this.rect(x + 1, 22, 2, 3, INK.k); } }
    this.text(cnt, 17 + pw, 20, n >= need ? INK.H : INK.h);
    // instrument: scale bar and magnification
    const by = H - 20; this.plate(6, by - 4, 92, 18, null); this.rect(10, by + 7, 41, 1, INK.h); this.rect(10, by + 4, 1, 4, INK.h); this.rect(50, by + 4, 1, 4, INK.h); this.text(s.st.bar.replace('um', 'µm'), 11, by - 3, INK.h); this.hit(6, by - 4, 92, 18, 0, { pause: 1 }); this.text(this.over ? 'PAUSE' : '×' + s.st.mag, 94, by + 1, this.over ? INK.h : INK.g, 1, 1);
    this.flow.small(s, W - 6, H - 6); this.put = []; this.capB = 0; if (!quiet) this.caption(s, 12 + gw, W - 24); this.depth(s);
    if (quiet) return; this.edges(s); if (!this.tip && !s.boss && !s.trade?.full && !(p.rel > 0)) this.names(s, sx, sy);
    // on the organism: dash recovery, starvation, exchange
    if (p.dcd > 0) { const w = 17, f = round(w * (1 - p.dcd / p.dashCd)); this.rect(sx - 9, sy + body + 3, w + 2, 3, INK.k); this.rect(sx - 8, sy + body + 4, f, 1, INK.F); }
    // Survival warnings come first: a failing nucleus silences the exchange plate, and other plates keep off a warning.
    const fail = this.failing(s); this.warn = null; if (fail) { this.warn = { x: sx - 40, y: sy - body - 17, w: 80, h: 14 }; if ((this.t >> 4) & 1) this.tag('nucleus failing', sx, sy - body - 16, INK.c, .5); }
    this.low = p.en < p.store * (this.low ? .16 : .08); if (this.low && !fail && !s.boss) this.warn = this.two('Starving', this.hunger(s), sx, max(this.capB + 4, sy - body - 39), INK.U); else if (this.low && !fail && (this.t >> 4) & 1) this.tag('starving', sx, sy - body - 16, INK.U, .5);
    const T = fail ? null : s.trade; if (T) { const q = SYM[T.k]; if (T.full) { if (T.swap && SYM[T.swap]) { this.beside(s, this.key('swap'), `Exchange your ${SYM[T.swap].name.toLowerCase()} for this ${q.name.toLowerCase()}`, sx, sy, body); } else this.beside(s, 'No vacant cell', 'Divide first, then come back.', sx, sy, body); } }
    if (p.rel > 0 && p.relK && SYM[p.relK]) { const r = this.two('Releasing', SYM[p.relK].name, sx, sy + body + 12); this.rect(r.x + 4, r.y + r.h - 3, round((r.w - 8) * clamp(p.rel, 0, 1)), 1, INK.h); }
    if (this.tip && !T?.full) { const q = this.tip; if (q.id === 'goal') this.ticks(3, 3, gw + 6, 32, (this.t >> 4) & 1 ? INK.H : INK.g, 6); else if (q.at && (q.id === 'nucleus' || q.at.d > body + 8)) this.lead(q.at.x - R.cx, q.at.y - R.cy); this.beside(s, q.a, q.b, sx, sy, body, q.id === 'nucleus' ? null : q.at); }
  }
  // The one caption slot, along the top edge between the growth plate and the depth ruler: a message, else the boss.
  caption(s, x0, x1) {
    const b = s.boss, m = b && (!this.msg?.c || ['aim', 'sense', 'stab', 'lunge'].includes(b.st)) ? null : this.msg, w0 = min(230, x1 - x0 - 12), mid = clamp(round(this.R.w / 2), x0 + w0 / 2 + 6, x1 - w0 / 2 - 6);
    if (m) {
      const l = [m.b].flat().flatMap((q, i, A) => this.wrap(q, w0).map(t => [t, A.length > 1 && !i ? INK.h : INK.g])), w = max(this.width(m.a), ...l.map(q => this.width(q[0]))) + 12, x = round(mid - w / 2), h = 17 + l.length * 10 + (b ? 6 : 0); this.plate(x, 6, w, h, m.c || INK.d); this.text(m.a, x + 6, 10, m.c || INK.h); l.forEach((q, i) => this.text(q[0], x + 6, 21 + i * 10, q[1])); this.capB = 6 + h;
      if (b) this.bar(x + 6, h - 1, w - 12, b.hp / b.max, INK.c);
    }
    else if (b) { this.capB = 30; const w = min(190, w0), x = round(mid - w / 2); this.plate(x - 6, 6, w + 12, 24, INK.c); this.text(['aim', 'sense'].includes(b.st) ? `Swim away and ${this.key('film')}` : b.name, x, 10, ['aim', 'sense'].includes(b.st) ? INK.H : INK.h); this.rect(x, 22, w, 3, INK.s); this.rect(x, 22, round(w * clamp(b.hp / b.max, 0, 1)), 3, INK.c); for (let q = 1; q < 4; q++) this.rect(x + round(w * q / 4), 22, 1, 3, INK.k); }
  }
  // four ticks around the thing an instruction is about
  lead(x, y) { const r = 9 + ((this.t >> 4) & 1); this.ticks(round(x) - r, round(y) - r, r * 2 + 1, r * 2 + 1, INK.h); }
  two(a, b, cx, y, c = INK.h) { const w = max(this.width(a), this.width(b)) + 12, x = round(clamp(cx - w / 2, 4, this.R.w - w - 14)), r = { x, y: round(y), w, h: 27 }; this.plate(x, r.y, w, 27); this.text(a, x + w / 2, r.y + 4, c, 1, .5); this.text(b, x + w / 2, r.y + 15, INK.g, 1, .5); return r; }
  // A two-line plate next to your body: below by default, never over a partner, the diagram or the caption. It keeps its side while that side is free.
  beside(s, a, b, sx, sy, body, at) {
    const R = this.R, w = max(this.width(a), this.width(b)) + 12, h = 27, f = this.flow.rect, cl = (v, m, M) => round(clamp(v, m, M)), X = v => cl(v, 4, R.w - w - 20), Y = v => cl(v, max(36, this.capB + 4), R.h - h - 28);
    const keep = [...s.wild, ...(at ? [at] : [])].map(o => ({ x: o.x - R.cx - 15, y: o.y - R.cy - 15, w: 30, h: 30 })), you = { x: sx - body, y: sy - body, w: body * 2, h: body * 2 }; if (f) keep.push({ ...f, y: f.y - 16, h: f.h + 16 }); if (this.warn) keep.push(this.warn, this.warn);
    const spots = [[X(sx - w / 2), Y(sy + body + 12)], [X(sx - w / 2), Y(sy - body - h - 12)], [X(sx - body - w - 14), Y(sy - h / 2)], [X(sx + body + 14), Y(sy - h / 2)], [X(sx - body - w), Y(sy + body + 6)], [X(sx + body), Y(sy + body + 6)], [X(sx - body - w), Y(sy - body - h - 6)], [X(sx + body), Y(sy - body - h - 6)]];
    const cost = i => { const q = { x: spots[i][0], y: spots[i][1], w, h }; return keep.reduce((n, r) => n + (over(q, r) ? 10 : 0), over(q, you) ? 6 : 0) + (i === this.side ? -1 : i * .1); }; let best = 0; for (let i = 1; i < spots.length; i++) if (cost(i) < cost(best)) best = i; this.side = best;
    return this.two(a, b, spots[best][0] + w / 2, spots[best][1]);
  }
  // depth ruler on the right edge: the whole stratum, you, the tide, the way out
  depth(s) {
    const R = this.R, p = s.s, h = min(150, R.h - 96), x = R.w - 14, y = 22, Y = v => y + round(clamp(v / WH, 0, 1) * h), open = !!s.gate; this.rect(x - 4, y - 14, 14, h + 20, INK.k);
    for (let i = 0; i <= 10; i++) this.rect(x + (i % 5 ? 3 : 0), y + round(h * i / 10), i % 5 ? 3 : 6, 1, INK.d); this.rect(x + 6, y, 1, h + 1, INK.d);
    if (s.tideOn) { const t = Y(s.tide); this.rect(x + 1, t, 5, y + h - t + 1, INK.c); }
    for (let i = 0; i < 4; i++) this.rect(x + 3 - i, y - 10 + i, i * 2 + 1, 1, open ? ((this.t >> 4) & 1 ? INK.H : INK.g) : INK.s);
    const v = Y(p.y); this.rect(x - 3, v - 1, 8, 3, INK.H);
    const d = s.tide - p.y; if (s.tideOn && d < 420) this.put.push({ tide: 1, ...this.tag(d > 0 ? 'tide ' + this.dist(s, d) : 'in the tide', x - 6, clamp(Y(s.tide) - 6, max(y, this.capB + 3), y + h - 8), d < 120 && (this.t >> 3) & 1 ? INK.H : INK.c, 1) });
  }
  names(s, sx, sy) {
    const R = this.R, p = s.s, l = this.labels.filter(l => { const x = l.x - R.cx, y = l.y - R.cy; return x > 0 && y > 0 && x < R.w && y < R.h; }).sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y))[0]; if (!l) return;
    const x = l.x - R.cx, y = l.y - R.cy, S = SYM[l.k], w = max(this.width(S.name), this.width(S.verb)) + 10, d = x >= sx ? 1 : -1, u = y > sy ? 1 : -1, px = round(clamp(d > 0 ? x + 24 : x - 24 - w, 4, R.w - w - 22)), py = round(clamp(u > 0 ? y + 12 : y - 38, 50, R.h - 104)), ex = d > 0 ? px : px + w, ey = py + 13, n = max(abs(ex - x), abs(ey - y)); if (this.put.some(q => over(q, { x: px, y: py, w, h: 26 }))) return;
    for (let i = 14; i < n; i++) this.rect(round(x + (ex - x) * i / n), round(y + (ey - y) * i / n), 1, 1, INK.h);
    this.plate(px, py, w, 26); this.text(S.name, px + 5, py + 4, INK.h); this.text(S.verb.replace(/>/g, '→'), px + 5, py + 15, COL[l.k]);
  }
  // off-screen things: the boss first, then ways out, then wild partners while a cell is vacant
  edges(s) {
    const R = this.R, W = R.w, H = R.h, p = s.s, go = [], put = this.put, last = s.run.level >= STRATA.length - 1, off = o => { const x = o.x - R.cx, y = o.y - R.cy; return x < 6 || y < 6 || x > W - 6 || y > H - 6; }, f = this.flow.rect, b = s.boss?.segs;
    if (b?.length && b.every(m => off({ x: s.x[m], y: s.y[m] }))) { const D = q => hypot(s.x[q] - p.x, s.y[q] - p.y), m = b.reduce((a, q) => D(q) < D(a) ? q : a); go.push({ x: s.x[m], y: s.y[m], boss: 1 }); }
    if (s.gate) for (const e of s.exits) go.push({ ...e, exit: 1 }); else if (s.vacant()) go.push(...s.wild.filter(o => o.y < s.tide - 30).map(o => ({ x: o.x, y: o.y, k: o.k, d: hypot(o.x - p.x, o.y - p.y) })).sort((a, b) => a.d - b.d).slice(0, 2));
    if (s.gate) for (const e of s.exits) if (!off(e) && hypot(e.x - p.x, e.y - p.y) > 110) put.push(this.tag(last ? 'The light' : MODS[e.mod]?.name || '', e.x - R.cx, clamp(e.y - R.cy + 48, max(44, this.capB + 4), H - 80), INK.h, .5));
    for (const o of go) {
      if (!off(o)) continue; const cx = W / 2, cy = H / 2, dx = o.x - R.cx - cx, dy = o.y - R.cy - cy, nm = o.exit && !last ? MODS[o.mod]?.name : '', L = hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, r = o.boss ? 12 : 9, e = o.boss ? 26 : 19, bw = max(e * 2, nm ? this.width(nm) + 10 : 0), bh = e * 2 + (nm ? 6 : 0);
      const top = max(50, this.capB + e + 6), m = min((cx - (o.boss ? 46 : 34)) / (abs(dx) || 1), (cy - (dy > 0 ? e + 6 : top)) / (abs(dy) || 1)); let x = round(cx + dx * m), y = max(top, round(cy + dy * m)); if (nm) x = round(clamp(x, bw / 2 + 4, W - 22 - bw / 2)); if (f && x > f.x - 14 && y > f.y - e - 10) y = f.y - e - 10; if (x < 116 && y > H - 42) y = H - 42;
      const box = () => ({ x: x - bw / 2, y: y - e, w: bw, h: bh }); for (let k = 0; k < 4; k++) { const q = put.find(q => over(q, box())); if (!q) break; const l = q.x - bw / 2 - 2, t = q.x + q.w + bw / 2 + 2; if (q.tide) y = q.y + q.h + e + 2; else x = round((x < q.x + q.w / 2 && l > bw / 2) || t > W - 22 - bw / 2 ? l : t); } put.push(box());
      this.rect(x - r, y - r, r * 2 + 1, r * 2 + 1, INK.k); const g = o.boss ? 8 : 5, n = o.boss ? 8 : 4, ax = round(x + ux * (r + g)), ay = round(y + uy * (r + g)), c = o.boss ? INK.c : INK.h; this.rect(ax - g - (o.boss ? 2 : 0), ay - g - (o.boss ? 2 : 0), g * 2 + (o.boss ? 5 : 1), g * 2 + (o.boss ? 5 : 1), INK.k);
      if (o.exit) for (let i = 0; i < 5; i++) this.rect(x - i, y - 4 + i, i * 2 + 1, 1, (this.t >> 4) & 1 ? INK.H : INK.g); else if (o.k) R.draw('ui', 'sym_' + o.k, 0, x, y); else { const q = 'boss_' + s.boss.k; if (R.spr[q]) R.draw('ui', q, 0, x, y); this.ticks(x - r, y - r, r * 2 + 1, r * 2 + 1, INK.c, 4); } if (nm) this.tag(nm, x, y + 11, INK.h, .5);
      for (let i = 0; i < n; i += .5) { const w = n - 1 - i, k = i - (o.boss ? 3 : 1); for (let q = -w; q <= w; q += .5) this.rect(round(ax + ux * k - uy * q), round(ay + uy * k + ux * q), 1, 1, c); }
    }
  }

  // ---- menus -----------------------------------------------------------------
  menu(items, sel, x, y, align = 0, lh = 14, K = INK) { items.forEach((it, i) => { const s = i === sel, w = this.width(it); this.text(it, x, y + i * lh, s ? K.H : K.g, 1, align); const l = x - w * align; if (s) this.rect(l - 8, y + 3 + i * lh, 5, 1, K.H); this.hit(l - 10, y - 3 + i * lh, w + 20, lh, i); }); }
  logo(y, k = 1) { const R = this.R, x = round((R.w - LOGO.w) / 2), f = floor(this.t / 16) % LOGO.frames; for (let c = 0; c < LOGO.cols * k; c++) R.draw('ui', 'logo', f * LOGO.cols + c, x + c * LOGO.col, y); LOGO.guests.forEach((g, i) => { if (g.x < LOGO.cols * k * LOGO.col - 8) R.draw('ui', 'sym_' + g.k, 0, x + g.x + (floor(this.t / 40 + i) % 4 === 0 ? 1 : 0), y + g.y); }); }
  title(items, sel, it) {
    const R = this.R, cx = round(R.w / 2), cy = round(R.h / 2), full = round(R.h * .455), r = full * clamp((it - 20) / 90, 0, 1); this.hole(cx, cy, r); if (it > 110) this.graticule(cx, cy, full); if (it < 130) return;
    this.logo(round(R.h * .15), clamp((it - 130) / 60, 0, 1)); if (it < 200) return;
    this.menu(items, sel, 20, R.h - 16 - items.length * 14); const b = save.best; if (b) { this.text('BEST SPECIMEN', R.w - 14, R.h - 40, INK.g, 1, 1); this.text(b.won ? 'Reached the light' : STRATA[b.level]?.name || '', R.w - 14, R.h - 28, INK.h, 1, 1); this.text(`${b.cells} ${b.cells === 1 ? 'cell' : 'cells'}`, R.w - 14, R.h - 16, INK.h, 1, 1); } else this.text('3.8 Ga', R.w - 14, R.h - 16, INK.g, 1, 1);
  }
  partner(list, sel) {
    const R = this.R, W = R.w, cx = round(W / 2), cy = round(R.h * .44), r = min(60, round(R.h / 2) - 66), c = list[sel], S = SYM[c.k], lx = max(14, cx - 208); this.hole(round(R.w / 2), round(R.h / 2), r); this.graticule(round(R.w / 2), round(R.h / 2), r); const my = round(R.h / 2);
    this.text('FIRST CONTACT', cx, 14, INK.H, 1, .5); this.text('One of them moves in with you. Who?', cx, 27, INK.g, 1, .5); let y = my - 34;
    if (c.locked) { this.text('NOT YET HOSTED', lx, y, INK.h); this.para('Host this microbe once in the wild and it can be your first partner.', lx, y + 14, 124); }
    else {
      if (c.hard) this.text('HARD START', lx, y - 14, INK.g); this.text(S.name, lx, y, INK.H); this.text(S.latin, lx, y + 12, INK.g); this.para(S.does, lx, y + 28, 124, INK.h); this.text('IN THE WILD', cx + 78, y, INK.g); this.para(S.fact, cx + 78, y + 12, min(126, W - cx - 86), INK.h);
      const q = 32 + ((this.t >> 5) & 1); R.draw('ui', 'sym_' + c.k, 0, round(R.w / 2) + q, my - 14, 1, 1, 1, 1, 0, 1); this.ticks(round(R.w / 2) + q - 9, my - 23, 19, 19, INK.g); for (let i = 16; i < 24; i += 2) this.rect(round(R.w / 2) + i, my - 5 - floor((i - 16) / 2), 1, 1, INK.U);
    }
    const n = list.length, sw = 30, x0 = round(cx - n * sw / 2), ty = R.h - 58; list.forEach((o, i) => { const x = x0 + i * sw, on = i === sel; this.ticks(x + 2, ty, 26, 26, on ? INK.H : INK.d, on ? 5 : 3); if (o.locked) { for (const [a, b] of [[12, 12], [15, 12], [12, 15], [15, 15]]) this.rect(x + a, ty + b, 1, 1, INK.d); } else R.draw('ui', 'sym_' + o.k, 0, x + 15, ty + 13); this.hit(x, ty, sw, 26, i); });
    this.text(`${this.key('pick')} choose    ${this.key('ok')} let it in    ${this.key('back')} back`, cx, R.h - 18, INK.g, 1, .5);
  }
  cardRects(n) { const R = this.R, w = 124, g = 8, h = R.h < 254 ? 84 : 108, x0 = round((R.w - n * w - (n - 1) * g) / 2), y = R.h < 254 ? R.h - h - 8 : min(R.h - h - 20, round(R.h / 2) - 2); return Array.from({ length: n }, (_, i) => ({ x: x0 + i * (w + g), y, w, h })); }
  draft(cards, sel, s, lock = 0) {
    const R = this.R, H = R.h, W = R.w; if (lock > 14) { const q = round(H / 2 * (1 - (lock - 14) / 14)); this.rect(0, 0, W, q, INK.k); this.rect(0, H - q, W, q, INK.k); return; }
    this.black(); const c = cards[sel] || cards[0], rs = this.cardRects(cards.length), top = rs[0].y; const tight = rs[0].h < 100, ds = tight ? 1 : 2, dy = tight ? 25 : 32, fy = max(tight ? 15 : 20, top - 118), fx = round((W - 356) / 2);
    this.text(s.pending > 1 ? `DIVISION, ${s.pending - 1} more` : 'DIVISION', fx, fy - 13, INK.H); if (this.feed) this.text(this.feed, W / 2, fy - 13, INK.h, 1, .5); this.text(`cell ${s.s.cells.length + 1}${s.s.cells.length < s.st.need ? ` of ${s.st.need}` : ''}`, fx + 356, fy - 13, INK.g, 1, 1);
    this.flow.big(s, fx, fy, c.type === 'copy' || c.type === 'gene' || c.type === 'evolve' ? c.k : null, c.type === 'syntrophy' ? c.k : null); this.text(this.flow.effect(s, c), W / 2, top - 14, INK.h, 1, .5);
    rs.forEach((r, i) => {
      const q = cards[i], on = i === sel, S = SYM[q.k], syn = q.type === 'syntrophy' && SYN[q.k]; this.plate(r.x, r.y, r.w, r.h, on ? INK.H : INK.d); if (on) { this.rect(r.x, r.y, r.w, 1, INK.H); this.rect(r.x, r.y + r.h - 1, r.w, 1, INK.H); } this.hit(r.x, r.y - 2, r.w, r.h + 4, i);
      this.text(TYPE[q.type] || q.type.toUpperCase(), r.x + 7, r.y + 7, INK.g); this.text(i + 1, r.x + r.w - 7, r.y + 7, INK.g, 1, 1);
      if (S) R.draw('ui', 'sym_' + q.k, 0, r.x + r.w / 2, r.y + dy, 1, 1, 1, 1, 0, ds); else if (syn) { R.draw('ui', 'sym_' + syn.a, 0, r.x + r.w / 2 - 20, r.y + dy, 1, 1, 1, 1, 0, ds); R.draw('ui', 'sym_' + syn.b, 0, r.x + r.w / 2 + 20, r.y + dy, 1, 1, 1, 1, 0, ds); this.rect(r.x + r.w / 2 - 5, r.y + dy, 11, 1, INK.U); } else R.draw('ui', R.spr['mut_' + q.k] ? 'mut_' + q.k : 'nucleus', 0, r.x + r.w / 2, r.y + dy, 1, 1, 1, 1, 0, ds);
      const lv = q.lv > 1 ? ' ' + q.lv : ''; this.text((S ? S.name : q.name) + lv, r.x + 7, r.y + (tight ? 36 : 50), on ? INK.H : INK.h); this.para(q.desc, r.x + 7, r.y + (tight ? 48 : 63), r.w - 14, INK.g);
    });
    this.text(`${cards.length > 1 ? `${this.key('pick')} choose    ` : ''}${this.key('ok')} divide`, W / 2, tight ? H + 9 : H - 13, INK.g, 1, .5);
  }

  // ---- between strata: the objective changes, everything you were becomes small
  change(from, to, t, cells, forced) {
    const R = this.R, W = R.w, cx = round(W / 2), y0 = max(-8, round(R.h / 2) - 134), k = clamp((t - 30) / 76, 0, 1), e = k * k * (3 - 2 * k), w = min(360, W - 50), x0 = round((W - w) / 2), um = q => parseFloat(q.bar), mix = (a, b) => 10 ** (Math.log10(a) + (Math.log10(b) - Math.log10(a)) * e), lg = v => x0 + (Math.log10(v) + 1) / 5 * w, r = 50, oy = y0 + 68; this.black();
    // the field: your whole body, cell by cell, falling back into the distance
    this.graticule(cx, oy, r, 72); const z = 10 * mix(from.mag, to.mag) / from.mag, D = [12, 8, 6, 5, 3].find(q => q <= z + .5) || 0; for (let i = 0; i < cells; i++) { const a = i * 2.4, q = i ? sqrt(i * .75 + .6) * max(1.4, (D || z) * 2) : 0, x = round(cx + Math.cos(a) * q), y = round(oy + Math.sin(a) * q); if (hypot(x - cx, y - oy) > r - max(1, D)) continue; if (D) R.draw('ui', 'ring' + D, 0, x, y, ...INK.H); else this.rect(x, y, z > 1.2 ? 2 : 1, z > 1.2 ? 2 : 1, INK.H); if (D > 4) this.rect(x - 1, y - 1, 2, 2, i ? INK.g : INK.H); }
    const mag = mix(from.mag, to.mag); this.text('OBJECTIVE', cx + r + 18, oy - 12, INK.g); this.text('×' + (mag >= 1000 ? round(mag / 50) * 50 : mag >= 100 ? round(mag / 10) * 10 : round(mag)), cx + r + 18, oy, INK.H); this.text('SPECIMEN', cx - r - 18, oy - 12, INK.g, 1, 1); this.text(`${cells} cells`, cx - r - 18, oy, INK.H, 1, 1); if (forced) this.text('escaped the tide', cx - r - 18, oy + 12, INK.g, 1, 1);
    const sy = y0 + 158, fx = round(lg(mix(um(from), um(to)))); this.rect(x0, sy, w + 1, 1, INK.d); for (let d = 0; d < 5; d++) for (let q = 1; q < 10; q++) this.rect(round(lg(10 ** (d - 1) * q)), sy - (q === 1 ? 7 : 3), 1, q === 1 ? 7 : 3, INK.d); this.rect(x0 + w, sy - 7, 1, 8, INK.d); ['0.1 µm', '1 µm', '10 µm', '0.1 mm', '1 mm', '1 cm'].forEach((l, i) => this.text(l, lg(10 ** (i - 1)), sy + 5, INK.g, 1, .5)); for (let i = 0; i < 5; i++) this.rect(fx - i, sy - 14 + 4 - i, i * 2 + 1, 1, INK.H);
    if (t > 44) { this.text(to.name, cx, y0 + 194, INK.H, 1, .5); this.text(`${to.age} ago`, cx, y0 + 207, INK.g, 1, .5); this.wrap(to.note, 260).forEach((l, i) => this.text(l, cx, y0 + 222 + i * 10, INK.h, 1, .5)); }
  }

  // ---- pause and settings -------------------------------------------------------
  frame(title, w, h) { const R = this.R, x = round((R.w - w) / 2), y = round((R.h - h) / 2); this.hits = []; this.plate(x, y, w, h, INK.g); this.text(title, x + 14, y + 12, INK.H); this.rect(x + 14, y + 23, w - 28, 1, INK.d); return { x, y }; }
  pause(items, sel, s) { const f = this.frame('PAUSED', 250, 44 + items.length * 14 + 62); this.menu(items, sel, f.x + 24, f.y + 33); const y = f.y + 40 + items.length * 14; this.text(`${s.st.name}, ${s.s.cells.length} cells`, f.x + 14, y, INK.g); this.text(`seed ${s.seed}`, f.x + 236, y, INK.g, 1, 1); this.para(RULE[floor(s.tick / 7) % RULE.length].replace(/^Hold /, `Hold ${this.key('swap').replace('HOLD ', '')} `), f.x + 14, y + 18, 222, INK.h); }
  settings(rows, sel) {
    const f = this.frame('SETTINGS', 250, 52 + rows.length * 16); rows.forEach((r, i) => { const y = f.y + 34 + i * 16, on = i === sel; this.text(r.name, f.x + 24, y, on ? INK.H : INK.g); if (on) this.rect(f.x + 14, y + 3, 5, 1, INK.H); this.hit(f.x + 10, y - 4, 120, 16, i);
      if (r.max) { for (let q = 0; q < r.max; q++) this.rect(f.x + 140 + q * 8, y + (q < r.v ? 0 : 3), 5, q < r.v ? 7 : 1, q < r.v ? (on ? INK.H : INK.h) : INK.d); for (let q = 0; q <= r.max; q++) this.hit(f.x + 132 + q * 8, y - 4, 8, 16, i, { set: q }); } else { this.text(r.label, f.x + 140, y, on ? INK.H : INK.h); this.hit(f.x + 130, y - 4, 110, 16, i, { ok: 1 }); } });
  }

  // ---- field notebook -------------------------------------------------------------
  static TABS = ['PARTNERS', 'SYNTROPHIES', 'ORGANISMS', 'STRATA'];
  pages(tab) { return [Object.keys(SYM).map(k => ({ k, on: save.seen.includes(k) || save.hosted.includes(k), spr: 'sym_' + k })), Object.keys(SYN).map(k => ({ k, on: save.syn.includes(k) })), ORG.filter((_, i) => MT[i]).map(([k], i) => ({ k, on: save.org.includes(k), i, spr: k })), STRATA.map((q, i) => ({ k: q.id, on: save.strata.includes(q.id), i }))][tab]; }
  notebook(tab, sel) {
    const R = this.R, W = R.w, w = min(400, W - 16), x = round((W - w) / 2), y = max(8, round((R.h - 258) / 2)), L = this.pages(tab), c = L[sel] || L[0]; this.black(); this.text('FIELD NOTEBOOK', x, y, INK.H); this.text(`${L.filter(q => q.on).length} of ${L.length}`, x + w, y, INK.g, 1, 1);
    let tx = x; UI.TABS.forEach((t, i) => { const q = this.width(t); this.text(t, tx, y + 18, i === tab ? INK.H : INK.g); if (i === tab) this.rect(tx, y + 28, q, 1, INK.H); this.hit(tx - 4, y + 13, q + 8, 18, -1, { tab: i }); tx += q + 18; });
    this.rect(x, y + 29, w, 1, INK.d); L.forEach((q, i) => { const ly = y + 38 + i * 18, on = i === sel; if (on) this.rect(x, ly + 3, 5, 1, INK.H); const nm = !q.on ? 'not observed' : tab === 0 ? SYM[q.k].name : tab === 1 ? SYN[q.k].name : tab === 2 ? MT[q.i].n : STRATA[q.i].name; this.text(nm, x + 10, ly, on ? INK.H : q.on ? INK.h : INK.g); this.hit(x, ly - 5, 130, 18, i); });
    const px = x + 146, pw = w - 146, py = y + 38, big = y => { this.ticks(px, py, pw, 78, INK.d, 5); return y; }; big();
    const mid = px + pw / 2, spr = (n, X, sc) => { if (R.spr[n]) R.draw('ui', n, 0, X, py + 39, 1, 1, 1, 1, 0, sc); };
    if (!c.on) { this.text('No specimen', mid, py + 35, INK.g, 1, .5); this.para(tab === 1 ? 'Host both partners at once, then divide.' : tab === 0 ? 'Meet it in the wild.' : tab === 2 ? 'Bring it into the field of view.' : 'Climb.', px, py + 90, pw); }
    else if (tab === 0) { const S = SYM[c.k]; spr('sym_' + c.k, mid, 4); let q = py + 88; this.text(S.latin, px, q, INK.g); this.text(S.verb.replace(/>/g, '→'), px, q + 13, COL[c.k]); q = this.para(S.does, px, q + 27, pw, INK.h); this.para(S.fact, px, q + 5, pw); this.text(save.hosted.includes(c.k) ? 'Hosted. Available as a first partner where it can live.' : 'Seen, never hosted.', px, min(R.h - 12, y + 236), INK.g); }
    else if (tab === 1) { const S = SYN[c.k]; spr('sym_' + S.a, mid - 40, 4); spr('sym_' + S.b, mid + 40, 4); this.rect(mid - 12, py + 39, 25, 1, INK.U); let q = py + 88; this.text(`${SYM[S.a].name} + ${SYM[S.b].name}`, px, q, INK.g); q = this.para(S.desc, px, q + 14, pw, INK.h); this.para(S.fact, px, q + 5, pw); }
    else if (tab === 2) { const n = { rod: 'rod', clost: 'clost', phage: 'phage', ciliate: 'ciliate', amoeba: 'nucleus', cyst: 'cyst', seg: 'stylet', titan: 'titan' }[c.k]; const h = R.spr[n]?.[0].h || 9; spr(n, mid, max(1, floor(60 / h))); this.text(MT[c.i].n, px, py + 88, INK.h); this.para(ORG[c.i][1], px, py + 102, pw); }
    else { const q = STRATA[c.i]; this.text('×' + q.mag, mid, py + 28, INK.H, 1, .5); this.rect(mid - 20, py + 48, 41, 1, INK.h); this.text(q.bar.replace('um', 'µm'), mid, py + 52, INK.g, 1, .5); this.text(`${q.name}, ${q.age} ago`, px, py + 88, INK.h); this.para(q.note, px, py + 102, pw); }
  }

  // ---- the end: a phylogenetic tree of this run ---------------------------------------
  cause(s) { const k = s.run.killer, n = s.s.cells.length - 1; return `Killed by ${CAUSE[k] || k || 'the water'}. ${n > 0 ? `Your nucleus died, and the other ${n === 1 ? 'cell' : n + ' cells'} with it.` : 'Your nucleus was the last cell.'}`; }
  end(s, won, hist = [], better = false, items = [], sel = 0, peak = s.s.cells.length, grow = 1) {
    const R = this.R, W = R.w, w = min(440, W - 24), x = round((W - w) / 2), y = 10, K = won ? PAPER : INK; if (won) this.rect(0, 0, W, R.h, INK.H); else this.black();
    this.text(won ? 'YOU REACHED THE LIGHT' : 'EXTINCT', x, y, won ? K.H : INK.c); this.text(better ? 'best specimen so far' : '', x + w, y, K.g, 1, 1);
    this.text(won ? 'You let others in. Together you are something new.' : this.cause(s), x, y + 13, K.h);
    this.text(`${s.st.name}, ${s.st.age} ago.  ${peak} ${peak === 1 ? 'cell' : 'cells'} at most.  ${s.run.kills} lysed.  ${s.run.lost} lost.  ${floor(s.run.time / 3600)} min ${floor(s.run.time / 60) % 60} s`, x, y + 25, K.g);
    this.tree(s, hist, x, y + 44, w, R.h - 98, won, K, grow); if (grow < 1) return;
    const f = this.found.filter(q => q[0] === 'hosted' || q[0] === 'syn').map(q => q[0] === 'syn' ? SYN[q[1]]?.name : SYM[q[1]]?.name).filter(Boolean); if (f.length) this.text(`New in the notebook: ${f.slice(0, 3).join(', ')}${f.length > 3 ? ` and ${f.length - 3} more` : ''}`, x, R.h - 31, K.h);
    let q = x + 10; items.forEach((it, i) => { this.menu([it], sel === i ? 0 : -1, q, R.h - 15, 0, 14, K); this.hits[this.hits.length - 1].i = i; q += this.width(it) + 34; });
  }
  // grow 0..1 draws it branch by branch, in the order it happened
  tree(s, hist, x, y, w, h, won, K = INK, grow = 1) {
    const ev = hist.filter(e => ['host', 'copy', 'stratum', 'syn', 'lost', 'mutation', 'evolve', 'boss', 'release'].includes(e.kind)), all = [...new Set(ev.filter(e => e.kind === 'host' && SYM[e.k]).map(e => e.k))], n = max(1, ev.length), lw = 112, B = won ? 2 : 1, tx = i => round(x + lw + 6 + (w - lw - 54) * (i + .5) / n), hy = y + 24, rh = clamp(floor((h - 46) / max(1, all.length)), 10, 17), end = x + w - 40, now = round(x + 24 + (end - x - 24) * grow), seen = i => tx(i) <= now;
    this.text('Host', x, hy - 3, K.H); this.rect(x + 24, hy, now - x - 24, B, K.H); let last = -99; const boss = won ? K.H : INK.c;
    ev.forEach((e, i) => { const X = tx(i); if (!seen(i)) return; if (e.kind === 'stratum') { const nm = (STRATA.find(q => q.id === e.k)?.id || '').toUpperCase(), q = max(X, last); this.rect(X, y + 9, 1, hy - y - 9, K.d); this.text(nm, q, y, K.g); last = q + this.width(nm) + 5; }
      else if (e.kind === 'mutation') this.rect(X, hy - 4, 1, 4, K.h); else if (e.kind === 'boss') this.rect(X - 2, hy - 7, 5, 5, boss); else if (e.kind === 'syn') this.rect(X - 1, hy - 4, 3, 3, won ? K.d : INK.U); });
    all.forEach((k, r) => { const Y = hy + 13 + r * rh, c = won ? K.h : COL[k], own = ev.map((e, i) => [e, i]).filter(([e]) => e.k === k && ['host', 'copy', 'lost', 'evolve'].includes(e.kind)), at = own.find(([e]) => e.kind === 'host')[1], f = tx(at); if (!seen(at)) return;
      const go = grow >= 1 ? 1e4 : (now - f) * 3, down = min(Y - hy, go + 1), left = max(x + lw, f - max(0, go - (Y - hy))); this.rect(f, hy + B, B, down, c); if (go > Y - hy) this.rect(left, Y, f - left + B, B, c);
      if (left <= x + lw) { this.text(this.short(SYM[k].name, lw - 16), x + 15, Y - 3, K.g); if (won) this.rect(x - 2, Y - 6, 15, 13, INK.k); this.R.draw('ui', 'sym_' + k, 0, x + 5, Y); }
      for (const [e, i] of own) { const X = tx(i); if (X === f || !seen(i)) continue; if (e.kind === 'lost') { this.rect(X, hy + B + 1, 1, 4, K.d); this.rect(X - 1, hy + B + 5, 3, 1, K.d); } else this.rect(X, hy + B + 1, 1, 3, c); } });
    if (grow < 1) return; if (won) this.text(`${s.s.cells.length} cells`, end + 5, hy - 3, K.H); else { this.rect(end, hy - 4, 1, 9, INK.c); this.text('extinct', end + 5, hy - 3, INK.c); }
    if (!all.length) this.text('You died alone. Nothing lives long alone.', x + lw, hy + 24, K.g);
    let q = x; const ly = y + h - 4, has = k => ev.some(e => e.kind === k); for (const [k, name, W, H, c] of [['syn', 'syntrophy', 3, 3, won ? K.d : INK.U], ['boss', 'predator killed', 5, 5, boss], ['mutation', 'mutation', 1, 5, K.h], ['lost', 'cell lost', 1, 5, K.d]]) if (has(k)) { this.rect(q + 1, ly + 3 - (H >> 1), W, H, c); if (k === 'lost') this.rect(q, ly + 6, 3, 1, c); q = this.text(name, q + 10, ly, K.g) + 12; }
  }
  short(t, w) { t = t.replace('Candidatus ', ''); while (this.width(t) > w) t = t.slice(0, -1); return t; }
}
