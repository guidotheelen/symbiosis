// UX TEAM: everything on the glass between you and the specimen. Screen coordinates, layer 'ui', flat inks, whole pixels.
import { ACTIONS, NAMES, ASK } from './pad.js';
import { GLYPH } from './art-font.js';
import { INK, COL } from './view.js';
import * as VF from './view-fx.js';
import * as D from './data.js'; import * as FA from './fauna.js';
import { WH } from './sim.js'; import { hypot } from './px.js';
import { Flow } from './ui-flow.js';
import { LOGO } from './ui-logo.js';
import { save, learn } from './save.js';
import { Light } from './ui-light.js';
const { STRATA, SYM, SYN, MODS, MT, M } = D, { min, max, round, floor, abs, sqrt } = Math, clamp = (v, a, b) => min(b, max(a, v));
const FN = {}; // sprite names of the letters, joined once
const SWAP = { 'µ': 'u', '×': 'x', '→': '>', '·': '-', '=': '-', '°': '', '[': '(', ']': ')', _: '-' };
const TYPE = { copy: 'REPLICATION', evolve: 'SELECTION', gene: 'GENE TRANSFER', syntrophy: 'SYNTROPHY', mutation: 'MUTATION' };
const BASIC = { rod: 'Half rod, half sphere. It grazes on dissolved sugar.', clost: 'A strict anaerobe: oxygen kills it.', phage: 'Phages outnumber bacteria about ten to one.', ciliate: 'Hunts other ciliates and swallows them whole.', amoeba: 'Flows around its prey and digests it alive.', cyst: 'Spores survive boiling, drought and radiation.', seg: 'Four of every five animals on Earth are nematodes.', titan: 'Its tail contracts and drives a tube through the wall of its host.' };
const BASIC_DOES = { rod: 'Touch it to eat it.', clost: 'Bites at a touch. It dies in oxygen.', phage: 'Infects a cell, which then bursts into more phages.', ciliate: 'Winds up, then charges in a straight line.', amoeba: 'Slow and large. Do not let it wrap around you.', cyst: 'Sits still. Food breaks out of it when it dies.', seg: 'It aims, then lunges. A wall of biofilm stops it.', titan: 'It hangs above you and stabs down. Biofilm stops the needle.' };
// Every organism by its key: who it is to you, what it does, one fact. New species bring their own texts (fauna.js).
const ROLE = { threat: ['DANGEROUS', 'Dangerous'], helps: ['HELPFUL', 'Helps you'], neutral: ['HARMLESS', 'Harmless'], prey: ['FOOD', 'Food'] }, ROLES = Object.keys(ROLE);
// home: the strata it lives in, from the casts. The notebook lists it under the first one; 9 = everywhere, 8 = in no cast.
const ALL = [0, 1, 2, 3, 4], HOME = { rod: ALL, clost: ALL, phage: ALL, cyst: ALL, ciliate: [1, 2, 3, 4], amoeba: [2, 3, 4], seg: [2], titan: [4] };
const homes = (k, t) => HOME[k] || ALL.filter(l => FA.CAST[l]?.some(c => c.t === t));
export const ORG = Object.entries(M).filter(([, t]) => MT[t]).map(([k, t]) => { const q = MT[t], home = homes(k, t); return { k, t, n: q.n, role: q.helps ? 'helps' : q.prey ? 'prey' : q.neutral ? 'neutral' : 'threat', rare: !!q.rare, does: q.does || BASIC_DOES[k] || '', fact: q.fact || BASIC[k] || '', home, at: home.length > 4 ? 9 : home[0] ?? 8 }; }).sort((a, b) => a.at - b.at || ROLES.indexOf(a.role) - ROLES.indexOf(b.role) || a.t - b.t);
for (const o of ORG) { const [g, q] = o.n.split(' '); o.g = o.t < 8 && o.k !== 'ciliate' && o.k !== 'amoeba' || !q ? o.n : ORG.some(z => z !== o && z.n.split(' ')[0] === g) ? `${g[0]}. ${q}` : g; } // the short name: Paramecium, or D. nasutum when two share a genus
const MEAL = ORG.map(o => ({ o, eats: ORG.filter(z => D.EATS[o.t * D.MAXT + z.t]), by: ORG.filter(z => D.EATS[z.t * D.MAXT + o.t]) })).reduce((m, q) => (m[q.o.k] = q, m), {});
// The caption of a first meeting: its first sentence, and the next ones as long as it stays one short line.
const LINE = 62, brief = t => { let o = ''; for (const q of String(t).match(/[^.]+\.(?=\s|$)/g) || [t]) { if (o && o.length + q.length > LINE) break; o += q; } return o.trim(); };
const CUT = { stentor: 3, plana: 2 }; // the state in which a cut half grows back
const BYTYPE = []; for (const o of ORG) BYTYPE[o.t] = o;
const SPR = { amoeba: 'nucleus', seg: 'stylet' };
const COMBO = D.COMBO, combos = Object.keys(COMBO);
// The way out. The words follow the real state of each plug (sim.seal), never sim.gate, which is set long before anything opens.
const SEAL = { crust: 'mineral crust', skin: 'leathery mat', lining: 'glued lining', roots: 'knot of roots', stoma: 'closed pore' };
const ALLY = { asgard: 'It handed over a partner. Swim to it and let it in.', physar: 'It grew a vein. Follow it: it ends at something good.', elysia: 'Stay beside it. Your cells heal.', mite: 'It is with you now. It guards you for a minute.', nocti: 'Its flash stunned every threat nearby.', kentro: 'It shares its crop. Rest beside it again when the crop is back.', nostoc: 'It feeds you nitrogen. Your biomass grows while you rest here.', wmite: 'It tows you. Steer it. A dash lets go.', magneto: 'The whole crowd swims to the nearest way up. Follow it.', mavir: 'It rides with you. Each one stops one phage.', mesod: 'Its chloroplasts circle you. In light they make sugar.', myxo: 'A spore rides with you. If your nucleus dies, it opens.', halte: 'It eats phages and divides. Keep it near.', thiom: 'It leaks sulfide. Your sulfur bacteria live on that.' };

// What killed you, in plain words. Anything not listed is an organism's own name.
const CAUSE = { tide: 'the phage tide', phage: 'a bacteriophage', worm: 'Nematoda', titan: 'the giant phage', needle: 'the needle of the giant phage', shot: 'a volley from the giant phage' };
const WEAK = 'Weak attacks, no healing.', NUCLEUS = 'Your nucleus is the cell with the bright core. If it dies, every cell dies.', RULE = [NUCLEUS, ...Object.values(D.RULES)];
const PAPER = { H: INK.k, h: INK.k, g: INK.d, d: INK.d }; // the victory plate is printed the other way round: black ink on light
const MANY = { sulfur: 'sulfur oxidisers', aerobe: 'mitochondria', cyano: 'cyanobacteria', cnido: 'cnidocysts', spiro: 'spirochaetes', vibrio: 'light bacteria', kappa: 'kappa particles', rhizo: 'nitrogen fixers', hypha: 'mycorrhiza', bdello: 'hunter bacteria' };
const STRIKE = ['sense', 'lunge', 'aim', 'stab'], HOLD = 180, SHOW = 240, REST = 1500; // ticks a prompt stays readable, and ticks before it may return
const over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
export class UI {
  constructor(R) { this.R = R; this.t = 0; this.dev = 'key'; this.flow = new Flow(this); this.light = new Light(this); this.clear(); }
  clear() { this.labels = []; this.msg = this.next = null; this.hits = []; this.tip = null; this.found = []; this.feed = ''; this.flow.reset(); this.mv = 0; this.did = {}; this.rest = {}; this.nuc = 0; this.chained = this.fed = 0; this.hush = this.gateE = 0; this.rdy = this.no = this.noE = this.dcd = 0; this.intro = 0; this.crowd = false; this.capR = null; this.side = 0; this.put = []; this.capB = 0; this.spot = {}; this.zone = []; this.foe = 0; this.bb = null; this.veil = {}; this.fresh = new Set(); this.meet = this.saw = null; this.meetT = 0; this.hurtT = -999; this.way0 = ''; this.told = {}; this.lowT = 0; this.sealT = -999; }

  // ---- primitives ----------------------------------------------------------
  ch(c) { return GLYPH[c] ? c : SWAP[c] ?? (c === ' ' ? ' ' : ''); }
  width(s) { let w = 0; for (const c of String(s)) { const g = this.ch(c); if (g) w += (GLYPH[g] ?? 2) + 1; } return w - 1; }
  text(s, x, y, c = INK.h, a = 1, align = 0) {
    s = String(s); if (align) x -= this.width(s) * align; x = round(x);
    for (const q of s) { const g = this.ch(q); if (!g) continue; if (g !== ' ') this.R.draw('ui', FN[g] ||= 'f_' + g, 0, x, y, c[0], c[1], c[2], a); x += (GLYPH[g] ?? 2) + 1; } return x;
  }
  wrap(s, w) { const o = []; let l = ''; for (const k of String(s).split(' ')) { if (l && this.width(l + ' ' + k) > w) { o.push(l); l = k; } else l = l ? l + ' ' + k : k; } if (l) o.push(l); return o; }
  para(s, x, y, w, c = INK.g, lh = 10) { for (const l of this.wrap(s, w)) { this.text(l, x, y, c); y += lh; } return y; }
  rect(x, y, w, h, c) { if (w > 0 && h > 0) this.R.fill('ui', x, y, w, h, c); }
  ticks(x, y, w, h, c = INK.d, l = 3) { for (const [a, b, sx, sy] of [[x, y, 1, 1], [x + w - 1, y, -1, 1], [x, y + h - 1, 1, -1], [x + w - 1, y + h - 1, -1, -1]]) { this.rect(sx > 0 ? a : a - l + 1, b, l, 1, c); this.rect(a, sy > 0 ? b : b - l + 1, 1, l, c); } }
  plate(x, y, w, h, c = INK.d) { x = round(x); y = round(y); this.rect(x, y, w, h, INK.k); if (c) this.ticks(x, y, w, h, c); }
  bar(x, y, w, v, c, h = 3) { this.rect(x, y, w, h, INK.s); this.rect(x, y, round(clamp(v, 0, 1) * w), h, c); }
  black() { this.rect(0, 0, this.R.w, this.R.h, INK.k); }
  hit(x, y, w, h, i, extra) { this.hits.push({ x, y, w, h, i, ...extra }); }
  at(m) { for (let k = this.hits.length - 1; k >= 0; k--) { const r = this.hits[k]; if (m.x >= r.x && m.x < r.x + r.w && m.y >= r.y && m.y < r.y + r.h) return r; } return null; }
  // The eyepiece: everything outside a circle is black.
  hole(cx, cy, r) { const { w, h } = this.R; r = floor(r); for (let y = 0; y < h; y++) { const d = y - cy, q = abs(d) < r ? floor(sqrt(r * r - d * d)) : -1; if (q < 0) this.rect(0, y, w, 1, INK.k); else { this.rect(0, y, cx - q, 1, INK.k); this.rect(cx + q, y, w - cx - q, 1, INK.k); } } }
  graticule(cx, cy, r, n = 72) { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, l = i % 6 === 0 ? 5 : 2; for (let k = 0; k < l; k++) this.rect(round(cx + Math.cos(a) * (r + 2 + k)), round(cy + Math.sin(a) * (r + 2 + k)), 1, 1, INK.d); } }
  key(k) {
    const q = { dash: 'dash', ok: 'dash', film: 'film', swap: 'swap', back: 'back' }[k], P = this.pads; // numbered inputs mean nothing to a player: then the action is named as in the setup screen
    if (this.dev === 'pad' && q && P?.custom()) { const l = P.label(q), n = /^(BUTTON|AXIS) /.test(l) ? { dash: 'DASH', ok: 'OK', film: 'BIOFILM', swap: 'EXCHANGE', back: 'BACK' }[k] : l; return n === 'NONE' ? this.keyName(k, 'key') : (q === 'film' || q === 'swap' ? 'HOLD ' : '') + n; } return this.keyName(k, this.dev);
  }
  // Prompts are stored with {dash} and the like, and get the button name when drawn, so they follow the device in use.
  now(t) { return String(t).replace('HOLD E', '{film}').replace(/\{(\w+)\}/g, (_, k) => this.key(k)); }
  act(k, word, gap = ' ') { const q = this.key(k); return q.toLowerCase().endsWith(word) ? q : q + gap + word; } // never "BACK back"
  hint(x, y, w, a = 'choose', two) { const L = [`${this.key('nav')} ${a}`, `${this.key('ok')} select`, this.act('back', 'back')]; let s = L.join('   '); if (two || this.width(s) > w) s = `${L[0]}   ${L[2]}`; this.text(s, x, y, INK.g); }
  keyName(k, dev) { return ({ key: { move: 'W A S D', nav: 'ARROWS', dash: 'SPACE', film: 'HOLD E', swap: 'HOLD Q', ok: 'ENTER', back: 'ESC', pick: 'A / D' }, mouse: { move: 'HOLD LEFT BUTTON', nav: 'POINT', dash: 'RIGHT CLICK', film: 'HOLD RIGHT', swap: 'HOLD MIDDLE', ok: 'CLICK', back: 'ESC', pick: 'POINT' }, pad: { move: 'LEFT STICK', nav: 'STICK', dash: 'A', film: 'HOLD X', swap: 'HOLD Y', ok: 'A', back: 'B', pick: 'STICK' } })[dev][k]; }

  // ---- time: once per simulation step, so nothing runs double speed on a 120 Hz screen
  tick(s, state) {
    this.t++; this.flow.t = this.t; if (state !== 'play') return;
    if (this.hush > 0 && --this.hush === 0 && this.gateE) { this.gateE = 0; this.onEvent({ k: 'gate' }, s); } // let it die in peace, then point at the way out
    if (this.feed && --this.feedT <= 0) this.feed = ''; this.flow.tick(s); for (const l of this.labels) l.t--; this.labels = this.labels.filter(l => l.t > 0);
    this.turn(s); const B = s.boss; if (!B) this.intro = 0; else if (this.intro > 0 && --this.intro === 0) { this.say(B.name, B.sub || '', 300, INK.c).boss = 1; }
    if (this.t % 20 === 0) { let n = 0; for (let i = 0; i < s.n; i++) if (s.on[i] && s.ty[i] !== M.rod && s.ty[i] !== M.cyst && hypot(s.x[i] - s.s.x, s.y[i] - s.s.y) < 130) n++; this.crowd = n > (this.crowd ? 2 : 5); }
    if (this.t % 30 === 0) this.observe(s);
    if (this.dcd > 0 && s.s.dcd <= 0) this.rdy = 14; else if (this.rdy > 0) this.rdy--; this.dcd = s.s.dcd; if (this.no > 0) this.no--; if (this.noE > 0) this.noE--; // the dash: ready again, or refused
    if (s.hid && !this.told.hid && !s.boss && !this.msg && !save.acts.includes('hid')) { this.told.hid = 1; this.say('HIDDEN', 'The debris hides you. Hunters lose your trail.', 260).act = 'hid'; } // once: it counts as read after a second on screen
    this.sealTick(s); this.greet(s); this.guide(s);
  }
  observe(s) {
    const R = this.R; for (let i = 0; i < s.n; i++) {
      if (!s.on[i]) continue; const x = s.x[i] - R.cx, y = s.y[i] - R.cy; if (!(x > 0 && y > 0 && x < R.w && y < R.h)) continue; const o = BYTYPE[s.ty[i]]; if (!o) continue;
      if (this.discover('org', o.k) && !MT[o.t].boss && o.k !== 'rod') this.fresh.add(o.k); if (hypot(s.x[i] - s.s.x, s.y[i] - s.s.y) > 150) continue;
      // Two things worth a word when they happen beside you: a meal that went down whole, and a cut animal that grows back.
      const q = s.gut?.[i] ? BYTYPE[s.gut[i] - 1] : null; if (q && MT[q.t].bio >= 2 && s.gutM[i] - s.gutT[i] < 31 && !save.acts.includes('ate:' + o.k)) this.saw = { i, o, t: this.t, act: 'ate:' + o.k, line: `Swallowed ${q.g}.${o.role === 'helps' ? '' : ' Kill it now and both feed you.'}` };
      if (CUT[o.k] === s.va[i] && !save.acts.includes('cut:' + o.k)) this.saw = { i, o, t: this.t, act: 'cut:' + o.k, line: 'Cut in two. Both halves grow back.' };
    }
  }
  // Too much going on to read about an animal: a boss, a prompt, a caption, a trade, or a body that is nearly dead.
  busy(s) { const p = s.s; return !!(s.boss || this.tip || s.trade || s.over || s.done || p.low || p.cells.length < 3 || this.t - this.hurtT < 120 || this.msg); }
  // A species you never met gets its name and one line written beside it: once, one at a time, with 6 s of rest between two. Rare ones go first.
  greet(s) {
    const m = this.meet, end = rest => { if (m.n >= 60) { if (m.act) this.discover('acts', m.act); } else if (!m.act) this.fresh.add(m.o.k); this.meet = null; this.meetT = m.n < 60 ? 180 : rest; };
    if (m) { if (s.boss || s.s.low || s.s.cells.length < 3) end(360); else { if (!m.gone && s.on[m.i] && s.gen[m.i] === m.g) { m.x = s.x[m.i]; m.y = s.y[m.i]; } else m.gone = 1; if (--m.t <= 0) end(360); } return; } // it may die while you read: then the caption stays where it was
    if (this.meetT > 0) { this.meetT--; return; } if (this.t % 10 || this.busy(s)) return;
    const start = (i, o, line, act) => { this.meet = { i, g: s.gen[i], o, line, act, x: s.x[i], y: s.y[i], t: 220, n: 0 }; }, w = this.saw; this.saw = null;
    if (w && this.t - w.t < 60 && s.on[w.i] && s.ty[w.i] === w.o.t) { this.fresh.delete(w.o.k); start(w.i, w.o, w.line, w.act); return; }
    if (!this.fresh.size) return; let b = -1, bd = 150; for (let i = 0; i < s.n; i++) { const o = s.on[i] && BYTYPE[s.ty[i]]; if (!o || !this.fresh.has(o.k)) continue; const d = hypot(s.x[i] - s.s.x, s.y[i] - s.s.y); if (d < 150 && d - (o.rare ? 200 : 0) < bd) { bd = d - (o.rare ? 200 : 0); b = i; } }
    if (b >= 0) { const o = BYTYPE[s.ty[b]]; this.fresh.delete(o.k); start(b, o, brief(o.does)); }
  }
  discover(list, k) { if (this.log === false || !learn(list, k)) return false; this.found.push([list, k]); return true; }

  // ---- simulation events ---------------------------------------------------
  // A message with `must` stays readable for 3 s: what comes meanwhile waits, and a red one shows first and gives the slot back.
  say(a, b, t, c, must, life = 600) {
    const o = { a, b, t, T: t, c, must, n: 0, end: this.t + life }, m = this.msg, queue = q => { if (!this.next?.must || q.must) this.next = q; };
    if (must && m?.c) queue(o); else if (!m?.must || m.n >= HOLD) this.msg = o; else if (c === INK.c) { queue(m); this.msg = o; } else queue(o); return o;
  }
  // Is the caption slot free for this message now? In a boss fight only red and `must` ones, and none while an attack is being aimed.
  seen(s) { const m = this.msg, b = s.boss; return !!m && !(this.intro > 0) && !s.over && (!b || ((m.c || m.must) && (m.boss || !['aim', 'sense', 'stab', 'lunge'].includes(b.st)))); }
  turn(s) {
    const m = this.msg; if (m) { const on = this.seen(s); if (on) { m.n++; if (m.act && m.n === 60) this.discover('acts', m.act); } if (on || !m.must) m.t--; if (m.t <= 0 || (m.must && !m.n && this.t > m.end) || (this.next && m.must && m.n >= HOLD)) this.msg = null; }
    if (!this.msg && this.next) { const q = this.next; this.next = null; if (this.t < q.end) this.msg = q; }
  }
  onEvent(e, s) {
    if (e.k === 'label') { this.labels.push({ x: e.x, y: e.y, k: e.d, t: 330 }); this.discover('seen', e.d); }
    else if (e.k === 'host' && SYM[e.d]) { this.discover('seen', e.d); this.discover('hosted', e.d); this.say(SYM[e.d].name, [SYM[e.d].does, SYM[e.d].fact], 280); this.did.host = 1; }
    else if (e.k === 'ignite') { if (!save.acts.includes('ignite') && this.msg?.act !== 'ignite' && this.next?.act !== 'ignite') this.say('IGNITION', 'Brine met oxygen. One of your cells is scorched.', 300, undefined, 1).act = 'ignite'; } // it counts as seen once it has been readable
    else if (e.k === 'nodash') { if (e.d === 'energy') this.noE = 40; else this.no = 14; }
    else if (e.k === 'tide') this.say('PHAGE TIDE', 'Infected water is rising. Climb.', 260, INK.c);
    else if (e.k === 'gate') this.hush > 0 ? this.gateE = 1 : s.forced ? this.say('THE TIDE BROKE THE SEAL', 'You are still small. Go up now.', 420, INK.c, 1) : this.say(s.st.boss ? `THE ${s.st.boss === 'worm' ? 'NEMATODE' : 'GIANT PHAGE'} IS DEAD` : 'LARGE ENOUGH', `Swim up and push. The ${SEAL[s.seal?.kind] || 'seal'} will break.`, 360).id = 'ripe';
    else if (e.k === 'sealno') { this.sealT = this.t; const h = e.d?.held, k = h ? 'held' : 'shut'; if (!this.told[k] && !s.boss) { this.told[k] = 1; this.say('THE WAY UP IS SHUT', h ? 'Its keeper is still alive. Kill it first.' : 'Each cell you gain breaks a piece off.', 300).id = 'sealno'; } }
    else if (e.k === 'tier' && SYM[e.d?.k]) { const q = D.TIERS[e.d.k]?.[e.d.tier]; if (q) Object.assign(this.say(q.name.toUpperCase(), q.short || q.desc, 230), { k: e.d.k, tier: e.d.tier }); }
    else if (e.k === 'combo' && COMBO[e.d]) { this.discover('acts', 'combo:' + e.d); this.say(COMBO[e.d].name.toUpperCase(), COMBO[e.d].desc, 340, INK.U, 1); }
    else if (e.k === 'visitor') { const o = ORG.find(q => q.k === e.d); if (o) { this.discover('org', o.k); this.fresh.delete(o.k); this.say(o.n, brief(o.does), 360, undefined, 1); } }
    else if (e.k === 'ally' && MT[M[e.d]]) { if (!this.told[e.d]) { this.told[e.d] = 1; this.say(MT[M[e.d]].n, ALLY[e.d] || brief(MT[M[e.d]].does), 280); } }
    else if (e.k === 'stolen' && SYM[e.d]) this.say('PARTNER STOLEN', `Your ${SYM[e.d].name.toLowerCase()} is inside the thief. Kill it to get it back.`, 340, INK.c);
    else if (e.k === 'spore') this.say('SPORE', 'It opened. You live on, once.', 300);
    else if (e.k === 'pulse') this.say('ELECTRIC PULSE', 'Your biofilm calls. Loose bacteria swim towards it.', 300);
    else if (e.k === 'returned' && SYM[e.d]) this.say(SYM[e.d].name, 'It is free again. Swim to it and let it in.', 260);
    else if (e.k === 'bossdead') { this.msg = this.next = null; this.intro = 0; this.feed = D.BOSS[e.d]?.dead || ''; this.feedT = 260; this.hush = e.d === 'titan' ? 110 : 80; if (s.gate) this.gateE = 1; } // the draft follows a little later
    else if (e.k === 'boss') { if (!this.msg?.must) this.msg = null; this.intro = 60; } // first look at it, then read about it
    else if (e.k === 'level') { this.discover('strata', s.st.id); const no = s.run.level ? [] : this.absent(s), t = `${s.st.age} ago. ${s.st.note}`; this.say(s.st.name, no.length ? no : t, no.length ? 480 : 340); }
    else if (e.k === 'chain' && !s.boss && !this.msg?.must && SYM[e.d?.a] && SYM[e.d.b]) { if (!this.chained && this.log && save.runs < 3) { this.fed = 1; this.say(`${SYM[e.d.a].name} feeds ${SYM[e.d.b].name.toLowerCase()}`, [], 300, INK.H); } this.chained = 1; }
    else if (e.k === 'event' && D.EVENTS[e.d]) this.say(D.EVENTS[e.d].name, D.EVENTS[e.d].desc, 210);
    else if (e.k === 'hurt') { this.hurtT = this.t; const c = s.s.cells[0]; if (c && c.fl > 0 && abs(c.x - e.x) < 1 && abs(c.y - e.y) < 1) this.nuc = 1; }
    else if (e.k === 'shock' && SYM[e.d]) this.say(SYM[e.d].name, 'Its partner died. It stops for 10 s.', 240, undefined, 1, 360);
    else if (e.k === 'dormant' && SYM[e.d]) this.say(SYM[e.d].name, 'Dormant: no fuel for too long.', 150);
    else if (e.k === 'release' && SYM[e.d]) this.say(SYM[e.d].name, 'Released. One cell is vacant.', 160);
    else if (e.k === 'bossphase' && D.BOSS[e.d]) this.say(D.BOSS[e.d].name, D.BOSS[e.d].moult, 200, INK.c);
  }

  // What this run will never offer, in one line.
  absent(s) { const W = s.run.without || {}, a = (W.sym || []).filter(k => MANY[k]).map(k => MANY[k]), l = (W.syn || []).filter(k => SYN[k] && !(W.sym || []).some(q => q === SYN[k].a || q === SYN[k].b)).map(k => SYN[k].name); const A = a.length ? `This ocean has no ${a.length > 1 ? `${a.slice(0, -1).join(', ')} or ${a[a.length - 1]}` : a[0]}.` : '', two = A && this.wrap(A, 230).length > 1, full = `Missing here: ${l.join(', ')}.`;
    return [A, l.length && !two ? this.width(full) <= 230 ? full : `${l.length} links are missing here.` : ''].filter(Boolean); } // never more than two lines

  // ---- the way out -----------------------------------------------------------
  // One plug: shut (you are too small), held (the boss keeps it closed), ripe (push and it breaks), breaking, open.
  // While the boss lives nothing else opens it, not size and not the tide; its death opens it at any size (sim.js).
  plugAt(s, i) { const p = s.seal?.at?.[i]; return !p ? s.gate ? 'open' : 'shut' : p.st !== 'shut' ? p.st : p.held || s.boss ? 'held' : p.ripe ? 'ripe' : 'shut'; }
  wayOut(s) { const o = ['shut', 'held', 'ripe', 'breaking', 'open']; let b = 0; (s.exits || []).forEach((_, i) => { b = max(b, o.indexOf(this.plugAt(s, i))); }); return o[b]; }
  left(s) { return s.ready ? 0 : max(0, s.st.need - s.s.cells.length); }
  more(s) { const n = this.left(s); return n === 1 ? '1 more cell' : `${n} more cells`; }
  sealTick(s) {
    const w = this.wayOut(s), was = this.way0; if (w === was) return; this.way0 = w; if (!was || s.done) return;
    if (w === 'breaking') { if (!s.forced) this.discover('acts', 'seal'); if (['ripe', 'sealno'].includes(this.msg?.id)) this.msg = null; }
    else if (w === 'ripe' && this.msg?.id === 'sealno') this.msg = null;
    else if (w === 'open' && !s.forced) this.say('THE WAY IS OPEN', 'Swim up through it.', 180).id = 'open';
  }
  // Beside each plug you can see: what it still needs. One line, on the side with room, never across the way. Never across the boss either.
  seals(s) {
    const R = this.R, p = s.s, T = s.boss, foe = !T ? [] : T.k === 'titan' ? [{ x: T.x - 29 - R.cx, y: T.y - 59 - R.cy, w: 58, h: 72 }] : T.segs.map(m => ({ x: s.x[m] - s.sz[m] - R.cx, y: s.y[m] - s.sz[m] - R.cy, w: s.sz[m] * 2, h: s.sz[m] * 2 })); (s.seal?.at || []).forEach((q, i) => {
      const st = this.plugAt(s, i), y = q.bot - R.cy, d = hypot(q.x - p.x, q.bot - p.y); if (y < 8 || d > 250 || st === 'breaking' || st === 'open' || (st === 'shut' && !this.left(s))) return; if (st === 'ripe' && this.msg?.id === 'ripe' && this.msg.n > 60) this.msg = null; // the line beside it says the same
      const no = this.t - this.sealT < 100, t = st === 'ripe' ? 'Push up to break it' : st === 'held' ? s.st.boss === 'worm' ? 'The nematode holds it shut' : 'Shut until the giant phage dies' : no ? `Too small. ${this.more(s)}` : this.more(s);
      const w = this.width(t) + 8, x = q.x - R.cx, X = [x + q.hw + 10, x - q.hw - 10 - w], Y = [y - 8, y - 26, y + 10, y + 28, y + 46].map(v => clamp(v, 6, R.h - 80));
      const low = max(...p.cells.map(c => c.y + c.r)) - R.cy + 8, at = [...Y.flatMap(yy => (p.x > q.x ? [X[1], X[0]] : X).map(xx => [xx, yy])), ...[0, 16, 32].map(k => [clamp(x - w / 2, 4, R.w - w - 22), low + k])]; // no room beside it: under your body
      for (const [xx, yy] of at) { const b = { x: round(xx), y: round(yy), w, h: 12 }; if (b.x < 4 || b.x + w > R.w - 22 || b.y + 12 > R.h - 4 || this.put.some(z => over(z, b)) || foe.some(z => over(z, b)) || p.cells.some(c => over(b, { x: c.x - c.r - R.cx - 2, y: c.y - c.r - R.cy - 2, w: c.r * 2 + 4, h: c.r * 2 + 4 }))) continue; this.put.push(b); this.tag(t, b.x, b.y, no || (st === 'ripe' && (this.t >> 4) & 1) ? INK.H : INK.h); return; }
    });
  }

  // ---- first minutes: one instruction at a time, gone for good once done -----
  guide(s) {
    if (!save.set.guide || this.teach === false || s.done || s.over) { this.tip = null; return; }
    const p = s.s, d = save.tut, near = (r, f) => { let b = null, bd = r; for (let i = 0; i < s.n; i++) if (s.on[i] && f(s.ty[i])) { const q = hypot(s.x[i] - p.x, s.y[i] - p.y); if (q < bd) { bd = q; b = { x: s.x[i], y: s.y[i], d: q }; } } return b; };
    this.mv += hypot(p.vx, p.vy); if (this.mv > 45) this.did.swim = 1; if (s.run.total > 2.5) this.did.eat = 1; if (s.run.div > 1) this.did.divide = 1; for (const k in s.acts) if (s.acts[k]) this.did[k] = 1;
    let nd = false; for (const k in this.did) if (this.did[k] && !d[k]) { d[k] = 1; nd = true; } if (nd) { learn('strata', s.st.id); this.dirty = true; }
    // A prompt stays until it is done or has been readable long enough. Then it rests before it may return.
    let T = this.tip; if (T && d[T.id]) T = this.tip = null; if (T && (!s.trade || this.failing(s))) T.n++; for (const k in this.rest) if (this.rest[k] > 0) this.rest[k]--;
    const wild = s.wild.filter(o => !o.stray).map(o => ({ x: o.x, y: o.y, d: hypot(o.x - p.x, o.y - p.y) })).sort((a, b) => a.d - b.d)[0];
    const L = [
      ['nucleus', () => this.nuc, 'Your nucleus was hit', 'Guard the cell with the bright core. If it dies, you die.', () => p.cells[0] && { x: p.cells[0].x, y: p.cells[0].y, d: 0 }],
      ['climb', () => s.tideOn && s.tide - p.y < 420, 'Climb', s.boss ? `The red water kills. The way out opens when the ${s.boss.k === 'worm' ? 'nematode' : 'phage'} dies.` : 'The red water kills. Go up.'],
      ['swim', () => true, '{move}', 'Swim'],
      ['eat', () => d.swim, 'Eat', 'Touch the small grey cells. Food is energy and growth.', () => near(150, t => t === M.rod)],
      ['goal', () => d.eat && s.run.level === 0 && this.wayOut(s) === 'shut', `Grow to ${s.st.need} cells`, 'Then you can break the seal at the top.'],
      ['host', () => (d.eat || s.trade) && s.vacant() && wild?.d < 210, 'Trade', 'Stay close to it. It moves in and works for you.', () => wild],
      ['dash', () => d.eat && near(74, t => t !== M.rod && t !== M.cyst), '{dash}', 'Dash through threats', () => near(90, t => t !== M.rod && t !== M.cyst)],
      ['film', () => d.eat && near(110, t => t !== M.rod && t !== M.cyst) && p.en > 8, '{film}', 'Swim away. The wall of biofilm lands behind you.'],
      ['dig', () => d.host && this.soft(s), 'Dig', 'Soft crust gives way. Push into it.', () => this.soft(s)],
      ['divide', () => d.eat && s.run.bio / s.need() > .6, 'Grow', 'When biomass is full you divide and choose.'],
    ];
    if (T) {
      const q = L.find(q => q[0] === T.id); T.b = q[3]; const on = (this.t % 10 === 0 || T.n >= SHOW) && q[1](); if (this.t % 10 === 0 || T.id === 'nucleus') T.at = q[4]?.() || T.at; if (T.n < SHOW) return;
      if (T.id === 'nucleus' || T.id === 'goal' || (T.id === 'climb' && !on)) this.did[T.id] = 1; // read once is enough
      else if (['swim', 'eat', 'host', 'climb'].includes(T.id) && on && (!this.nuc || d.nucleus)) return;
      this.rest[T.id] = REST; this.tip = null; return;
    }
    if (this.t % 10) return; const f = L.find(q => !d[q[0]] && !(this.rest[q[0]] > 0) && q[1]()); if (f) this.tip = { id: f[0], a: f[2], b: f[3], at: f[4]?.() || null, n: 0 };
  }
  failing(s) { const c = s.s.cells[0]; return !!c && c.hp < c.max * .35; }
  // Why there is no energy, from the real state of the body.
  hunger(s) {
    const p = s.s, burner = p.cells.some(c => c.sym === 'aerobe'); if (p.sug <= (burner ? 1 : 3)) return 'No sugar left.';
    const can = k => this.flow.can(s, k), has = k => p.cells.some(c => c.sym === k); if (!burner) return can('aerobe') ? 'You need a proto-mitochondrion.' : 'Only food helps here.';
    return s.flux?.aerobe?.lim === 'ox' ? has('cyano') ? s.flux.cyano?.lim === 'lt' ? 'No oxygen: too dark here.' : 'Your cyanobacterium makes too little oxygen.' : can('cyano') && s.env?.lt > .05 ? 'No oxygen. Find a cyanobacterium.' : 'No oxygen in this water.' : 'Your guests spend more than you make.';
  }
  soft(s) { const p = s.s; let b = null, bd = 60; for (let j = -14; j <= 14; j += 2) for (let i = -14; i <= 14; i += 2) { const x = p.x + i * 4, y = p.y + j * 4; if (s.tile(x, y) === 2) { const d = hypot(i, j) * 4; if (d < bd) { bd = d; b = { x, y, d }; } } } return b; }

  // ---- in play ---------------------------------------------------------------
  um(s) { return parseFloat(s.st.bar) / 40; }
  dist(s, px) { const v = px * this.um(s); return v >= 1000 ? (v / 1000).toFixed(1) + ' mm' : (v < 10 ? v.toFixed(1) : round(v)) + ' µm'; }
  tag(a, x, y, c = INK.h, align = 0) { const w = this.width(a) + 8; x = round(clamp(x - w * align, 2, this.R.w - w - 2)); y = round(y); this.rect(x, y, w, 12, INK.k); this.text(a, x + 4, y + 2, c); return { x, y, w, h: 12 }; }
  hud(s, quiet) {
    const R = this.R, p = s.s, bx = min(...p.cells.map(c => c.x - c.r)) - R.cx, by0 = min(...p.cells.map(c => c.y - c.r)) - R.cy; this.box = { x: bx, y: by0, w: max(...p.cells.map(c => c.x + c.r)) - R.cx - bx, h: max(...p.cells.map(c => c.y + c.r)) - R.cy - by0 }; const run = s.run, W = R.w, H = R.h, sx = p.x - R.cx, sy = p.y - R.cy, zoomed = (R.zoom || 1) > 1; if (zoomed || s.over) return; // nothing is written over a death
    const body = 12 + sqrt(p.cells.length) * 7, n = p.cells.length, need = s.st.need;
    // growth: biomass towards the next division, cells towards the aperture
    const cnt = s.ready ? `${n} cells` : `${n}/${need} cells`, cw = max(this.width(`${n}/${need} cells`), this.width('biomass')), pw = max(need, n) * 5 - 1, gw = pw + cw + 16; this.zone = this.zones(s); this.put = [];
    if (this.free('grow', 6, 6, gw, 26)) { this.plate(6, 6, gw, 26); this.bar(11, 12, pw, run.bio / s.need(), INK.h, 3); this.text('biomass', 17 + pw, 9, INK.g); for (let i = 0; i < (s.ready ? n : max(need, n)); i++) { const x = 11 + i * 5, on = i < n; if (on) this.rect(x, 21, 4, 5, i >= need ? INK.g : INK.h); else { this.rect(x, 21, 4, 5, INK.d); this.rect(x + 1, 22, 2, 3, INK.k); } }
    const no = this.t - this.sealT < 100; this.text(cnt, 17 + pw, 20, n >= need || no ? INK.H : INK.h); if (no && (this.t >> 3) & 1) this.ticks(3, 3, gw + 6, 32, INK.H, 6); }
    // instrument: scale bar and magnification
    const by = H - 20; if (this.free('scale', 6, by - 4, 92, 18) && !(this.bb?.low && s.boss)) { this.plate(6, by - 4, 92, 18, null); this.rect(10, by + 7, 41, 1, INK.h); this.rect(10, by + 4, 1, 4, INK.h); this.rect(50, by + 4, 1, 4, INK.h); this.text(s.st.bar.replace('um', 'µm'), 11, by - 3, INK.h); this.hit(6, by - 4, 92, 18, 0, { pause: 1 }); this.text(this.over ? 'PAUSE' : '×' + s.st.mag, 94, by + 1, this.over ? INK.h : INK.g, 1, 1); }
    this.flow.small(s, W - 6, H - 6, quiet); this.capB = 0; if (!quiet) this.caption(s, 12 + gw, W - 24); this.depth(s);
    if (quiet) return; this.put.push({ x: 6, y: 0, w: gw, h: 32 }, { x: 6, y: by - 4, w: 92, h: 18 }); if (this.capR) this.put.push(this.capR); if (this.flow.rect) this.put.push({ ...this.flow.rect, y: this.flow.rect.y - 16, h: this.flow.rect.h + 16 }); this.flow.say(sx, sy, body); if (this.flow.noteR) this.put.push(this.flow.noteR); this.seals(s); this.edges(s); if (!this.tip && !s.boss && !s.trade && !(p.rel > 0) && !this.warn) this.names(s, sx, sy);
    // on the organism: dash recovery, starvation, exchange
    if ((p.dcd > 0 || this.rdy > 0) && !(this.capR && over(this.capR, { x: sx - 9, y: sy + body + 3, w: 19, h: 5 }))) { const w = 17, f = p.dcd > 0 ? round(w * (1 - p.dcd / p.dashCd)) : w, no = this.no > 0; this.rect(sx - 9, sy + body + 3, w + 2, no ? 5 : 3, INK.k); this.rect(sx - 8, sy + body + 4, no ? w : f, no ? 3 : 1, no ? INK.d : INK.F); if (no || p.dcd <= 0) this.rect(sx - 8, sy + body + 4, f, no ? 3 : 1, INK.H); }
    if (this.noE > 0 && this.flow.rect) { const q = this.flow.rect; this.ticks(q.x - 2, q.y - 2, q.w + 4, q.h + 4, INK.U, 8); }
    // Survival warnings come first: a failing nucleus silences the exchange plate, and other plates keep off a warning.
    const fail = this.failing(s), fight = !!s.boss, aim = fight && ['aim', 'sense', 'stab', 'lunge'].includes(s.boss.st); this.warn = null; if (this.flow.rect) this.put.push(this.flow.rect); this.put.push({ x: W - 18, y: 8, w: 14, h: min(150, H - 96) + 20 });
    if (fail) { const q = this.warn = this.place('warn', this.width('nucleus failing') + 8, 12, sx, sy, body); if (q && (this.t >> 4) & 1) this.tag('nucleus failing', q.x, q.y, INK.c); }
    this.low = !!p.low; if (this.low && !fail) { const calm = !fight && !this.crowd, a = 'Starving. Eat.', t = calm ? this.hunger(s) : WEAK, o = {}, z = this.size(a, t, o), q = this.warn = this.place('warn', z.w, z.h, sx, sy, body); if (q) this.two(a, t, q.x + q.w / 2, q.y, INK.U, o); }
    const T = fail ? null : s.trade; if (T && fight) this.plead(s, T, sx, sy, body, aim); else if (T) { const q = SYM[T.k]; const n = this.flow.count(s); if (!T.full) this.beside(s, 'Stay close', '', sx, sy, body, null, { rows: [{ k: T.k, n }] }); else { if (T.swap && SYM[T.swap]) {
      const out = p.cells.filter(c => c.sym === T.swap).sort((a, b) => a.eff - b.eff)[0], kinds = Object.keys(n).filter(k => k !== T.k).length, m = { ...n }; if (!--m[T.swap]) delete m[T.swap]; if (out) this.ticks(round(out.x - R.cx) - 7, round(out.y - R.cy) - 7, 15, 15, (this.t >> 4) & 1 ? INK.H : INK.g, 4);
      this.beside(s, this.act('swap', 'exchange', '   '), '', sx, sy, body, null, { rows: [{ k: T.swap, n: m, off: 1 }, { k: T.k, n: m }], d: kinds > 1 && s.run.without ? `${this.key('swap').replace('HOLD ', 'TAP ')}   another one leaves` : '' }); } else this.beside(s, 'No vacant cell', 'Divide first, then come back.', sx, sy, body); } }
    if (fight) { if (p.rel > 0 && p.relK && SYM[p.relK]) this.line('rel', `Releasing ${SYM[p.relK].name.toLowerCase()}`, sx, sy, body); } else if (p.rel > 0 && p.relK && SYM[p.relK]) { const r = this.two('Releasing', SYM[p.relK].name, sx, sy + body + 12); this.rect(r.x + 4, r.y + r.h - 3, round((r.w - 8) * clamp(p.rel, 0, 1)), 1, INK.h); }
    if (this.tip && !T && !aim) { const q = this.tip; if (q.id === 'goal') this.ticks(3, 3, gw + 6, 32, (this.t >> 4) & 1 ? INK.H : INK.g, 6); else if (q.at && (q.id === 'nucleus' || q.at.d > body + 8)) this.lead(q.at.x - R.cx, q.at.y - R.cy); if (fight) { const a = this.now(q.a), t = this.now(q.b), z = this.size(a, t), r = this.place('tip', z.w, z.h, sx, sy, body); if (r) this.two(a, t, r.x + r.w / 2, r.y); } else this.beside(s, this.now(q.a), this.now(q.b), sx, sy, body, q.id === 'nucleus' ? null : q.at); }
  }
  // A trade in a boss fight: one line where nothing happens, and none at all while a strike is aimed.
  plead(s, T, sx, sy, body, aim) {
    const out = T.full && T.swap ? s.s.cells.filter(c => c.sym === T.swap).sort((a, b) => a.eff - b.eff)[0] : null; if (aim) return; if (out) this.ticks(round(out.x - this.R.cx) - 7, round(out.y - this.R.cy) - 7, 15, 15, (this.t >> 4) & 1 ? INK.H : INK.g, 4);
    this.line('trade', !T.full ? 'Stay close' : out ? `${this.act('swap', 'exchange')}   ${this.key('swap').replace('HOLD ', 'TAP ')} other` : 'No vacant cell', sx, sy, body);
  }
  // The one caption slot, along the top edge between the growth plate and the depth ruler: a message, else the boss.
  caption(s, x0, x1) {
    const R = this.R, b = s.boss, m = this.seen(s) ? this.msg : null; this.capR = null; if (this.intro > 0) return;
    if (b) this.settle(s, x0, x1); else this.bb = null; const B = this.bb, H = this.R.h, w0 = B ? B.w - 12 : min(230, x1 - x0 - 12), mid = clamp(round(this.R.w / 2), x0 + w0 / 2 + 6, x1 - w0 / 2 - 6);
    const l0 = !B && this.sink(s, mid), wr = l0 && !l0.tight ? min(w0, l0.b - l0.a - 12 - (m?.k ? 24 : 0)) : w0; const keep = (w, h) => { const y = B?.low || (l0 && !l0.tight) ? H - 6 - h : l0 ? l0.y - h : 6, x = B ? B.low ? B.xl : B.xt : l0 && !l0.tight ? round(clamp(R.w / 2 - w / 2, l0.a, l0.b - w)) : round(clamp(mid - w / 2, 4, R.w - w - 22)); this.capB = y > 6 ? 0 : 6 + h; this.capR = { x, y, w, h }; return this.capR; };
    if (m) {
      const l = [m.b].flat().flatMap((q, i, A) => this.wrap(this.now(q), wr).map(t => [t, A.length > 1 && !i ? INK.h : INK.g])), art = m.k && !B ? 24 : 0, { x, y, w, h } = keep(B ? B.w : max(this.width(m.a) + (m.tier ? 26 : 0), ...l.map(q => this.width(q[0]))) + 12 + art, 17 + l.length * 10 + (b ? 6 : 0));
      this.plate(x, y, w, h, m.c || (m.tier ? INK.H : INK.d)); const tx = x + 6 + art, e = this.text(m.a, tx, y + 4, m.c || (m.tier ? INK.H : INK.h)); if (art) this.R.draw('ui', 'sym_' + m.k, 0, x + 16, y + round(h / 2)); if (m.tier) this.pips(e + 5, y + 5, m.tier, m.n < 50); l.forEach((q, i) => this.text(q[0], tx, y + 15 + i * 10, q[1])); if (b) this.bar(x + 6, y + h - 7, w - 12, b.hp / b.max, INK.c);
    } else if (b) {
      const on = ['aim', 'sense'].includes(b.st), q = keep(B.w, 24), x = q.x + 6, y = q.y, w = q.w - 12; this.plate(q.x, y, q.w, 24, INK.c); this.text(on ? `Swim away and ${this.key('film')}` : b.name, x, y + 4, on ? INK.H : INK.h); this.bar(x, y + 16, w, b.hp / b.max, INK.c); for (let q = 1; q < 4; q++) this.rect(x + round(w * q / 4), y + 16, 1, 3, INK.k);
    }
  }
  // Near the roof the top edge is where you look: the caption goes down to the bottom edge, and comes back a second after you left.
  sink(s, mid, w = 230, h = 37) {
    const R = this.R, q = { x: mid - w / 2 - 12, y: 0, w: w + 24, h: h + 20 }, hit = s.s.cells.some(c => over(q, { x: c.x - c.r - R.cx, y: c.y - c.r - R.cy, w: c.r * 2, h: c.r * 2 })) || (s.seal?.at || []).some(p => over(q, { x: p.x - p.hw - R.cx, y: p.top - R.cy, w: p.hw * 2, h: p.bot - p.top + 8 }));
    if (hit) this.lowT = this.t; if (!hit && !(this.lowT && this.t - this.lowT < 60)) return null; const f = this.flow.rect, a = f && this.flow.left ? max(104, f.x + f.w + 6) : 104, b = f && !this.flow.left ? f.x - 6 : R.w - 22;
    return { a, b, tight: b - a < 116, y: (f ? min(R.h - 24, f.y) : R.h - 24) - 20 };
  }
  // The boss bar has two places, top and bottom, and one width for the whole fight. It never moves in a warning or a strike, and stays 2 s after a move:
  // keeping still matters more than never touching a tail. What it does keep clear, when it may choose: the head, you, and the lane where it passes you.
  settle(s, x0, x1) {
    const R = this.R, b = s.boss, p = s.s, n = p.cells.length; if (!this.bb) { // the phage hangs in the middle, above you: there the bar is narrow enough to sit beside both
      const T = b.k === 'titan', a = x0 + max(0, 28 - max(s.st.need, n)) * 5, w = max(min(202, T ? x1 - R.w / 2 - 34 : x1 - a), this.width(`Swim away and ${this.key('film')}`) + 12); this.bb = { w: round(w), xt: round(T ? x1 - w : clamp((R.w - w) / 2, min(a, x1 - w), x1 - w)), xl: T ? 6 : round(max(6, R.w - 178 - w)), low: false, t: -999 }; }
    const B = this.bb; if (STRIKE.includes(b.st) || this.t - B.t < 120) return;
    const worm = b.k !== 'titan', rage = b.phase === 2 ? 1.2 : 1, soon = B.t < 0 || (worm ? b.st === 'hunt' && b.stT > 190 / rage : b.st === 'hover' && b.stT > 285), z = [], at = (x, y, w, h, k) => z.push({ x: x - R.cx, y: y - R.cy, w, h, k });
    for (const c of p.cells) at(c.x - c.r, c.y - c.r, c.r * 2, c.r * 2, 4);
    if (worm) at(b.x - 14, b.y - 14, 28, 28, 2); else at(b.x - 29, b.y - 60, 58, 74, 2);
    if (soon && !worm) at(p.x + p.vx * 16 - 29, p.y - 156, 58, 74, 1); // where it will aim from
    if (soon && worm) { const d = hypot(p.x - b.x, p.y - b.y) || 1, near = 30 + sqrt(n) * 7; for (let i = 14; i < 290; i += 12) { const x = b.x + (p.x - b.x) / d * i, y = b.y + (p.y - b.y) / d * i; if (hypot(x - p.x, y - p.y) < near) at(x - 9, y - 9, 18, 18, 1); } }
    for (const q of s.seal?.at || []) if (q.st !== 'open') at(q.x - q.hw, q.top, q.hw * 2, q.bot - q.top, 3);
    const cost = low => { const q = { x: low ? B.xl : B.xt, y: low ? R.h - 49 : 6, w: B.w, h: 43 }, hit = {}; for (const r of z) if (over(r, q)) hit[r.k] = 1; return Object.keys(hit).reduce((a, k) => a + +k, 0); };
    if (cost(!B.low) < cost(B.low)) { B.low = !B.low; B.t = this.t; } else if (B.t < 0) B.t = this.t - 120;
  }
  // What no floating plate may cover: the boss, the lane it aims along, and your own cells. In screen pixels.
  zones(s) {
    const R = this.R, b = s.boss, o = [], at = (x, y, w, h) => o.push({ x: x - R.cx, y: y - R.cy, w, h }); if (b?.k === 'titan') { const w = b.vul > 1 ? 58 : 50; at(b.x - 29, b.y - 60, 58, 74); at(b.x - w, b.y + 4, w * 2, 34); if (['aim', 'stab'].includes(b.st)) at(b.x - 9, b.y + 34, 19, 160); }
    else if (b) { for (const m of b.segs) at(s.x[m] - s.sz[m] - 2, s.y[m] - s.sz[m] - 2, s.sz[m] * 2 + 4, s.sz[m] * 2 + 4); if (['sense', 'lunge'].includes(b.st)) for (let i = 14; i < 290; i += 12) at(b.x + Math.cos(b.a) * i - 10, b.y + Math.sin(b.a) * i - 10, 20, 20); }
    this.foe = o.length; for (const c of s.s.cells) at(c.x - c.r - 2, c.y - c.r - 2, c.r * 2 + 4, c.r * 2 + 4); o.push(...this.plugs(s)); return o;
  }
  plugs(s) { const R = this.R; return (s.seal?.at || []).filter(q => q.st !== 'open' && q.bot > R.cy).map(q => ({ x: q.x - q.hw - R.cx - 2, y: q.top - R.cy - 2, w: q.hw * 2 + 4, h: q.bot - q.top + 6, plug: 1 })); }
  // An instrument in a corner disappears while the boss or, in its fight, your body is behind it, and half a second longer.
  free(k, x, y, w, h) { if (this.foe && this.zone.some(z => !z.plug && over(z, { x, y, w, h }))) this.veil[k] = this.t; return !(this.t - this.veil[k] < 30); }
  // A free place for a w x h plate near your body, or null. It stays where it is while that is free, so it does not hop about.
  place(k, w, h, sx, sy, body) {
    const R = this.R, X1 = R.w - w - 20, Y1 = R.h - h - 4, hold = k === 'trade', T = this.spot.trade, bars = hold && this.bb ? [{ x: this.bb.xt, y: 6, w: this.bb.w, h: 43 }, { x: this.bb.xl, y: R.h - 49, w: this.bb.w, h: 43 }] : [], block = [...this.zone, ...this.put, ...bars, ...(!hold && T && this.t - T.t0 < 120 && this.t - T.t < 120 ? [T] : [])], ok = (x, y, m = 2) => x >= 4 && y >= 4 && x <= X1 && y <= Y1 && !block.some(q => over(q, { x: x - m, y: y - m, w: w + m * 2, h: h + m * 2 })), old = this.spot[k];
    const put = (x, y) => { this.spot[k] = { x, y, w, h, t: this.t, t0: old && old.x === x && old.y === y ? old.t0 : this.t }; const q = { x, y, w, h }; this.put.push(q); return q; }; if (hold && old && this.t - old.t0 < 120) return put(old.x, old.y); if (old && this.t - old.t < (hold ? 120 : 12) && ok(old.x, old.y) && hypot(old.x + w / 2 - sx, old.y + h / 2 - sy) < body + w / 2 + 60) return put(old.x, old.y);
    let best = null, bd = 1e9, far = hold ? 16 : 2; const try1 = (x, y, e) => { x = round(x); y = round(y); const d = hypot((x + w / 2 - sx) * .7, y + h / 2 - sy) + e; if (d < bd && ok(x, y, far)) { bd = d; best = [x, y]; } }; // a line that will stay put for 2 s starts with some room around it
    try1(clamp(sx - w / 2, 4, X1), sy - body - h - 6, -30); try1(clamp(sx - w / 2, 4, X1), sy + body + 8, -30); if (!best) for (let y = 4; y <= Y1; y += 8) for (let x = 4; x <= X1; x += 8) try1(x, y, 0);
    if (!best && hold) { far = 2; for (let y = 4; y <= Y1; y += 8) for (let x = 4; x <= X1; x += 8) try1(x, y, 0); } return best && put(...best);
  }
  line(k, a, sx, sy, body, c = INK.h) { const q = this.place(k, this.width(a) + 8, 12, sx, sy, body); if (q) this.tag(a, q.x, q.y, c); return q; }
  // Three steps of a partner. `fresh` makes the newest one change colour, never look empty.
  pips(x, y, tier, fresh) { for (let i = 0; i < 3; i++) { const on = i < tier; this.rect(x + i * 6, y, 5, 5, !on ? INK.d : fresh && i === tier - 1 && (this.t >> 3) & 1 ? INK.U : INK.H); if (!on) this.rect(x + i * 6 + 1, y + 1, 3, 3, INK.k); } return x + 18; }
  ink(k) { return VF.RGB[VF.PAY[k]]?.[2] || INK.h; }
  // four ticks around the thing an instruction is about
  lead(x, y) { const r = 9 + ((this.t >> 4) & 1); this.ticks(round(x) - r, round(y) - r, r * 2 + 1, r * 2 + 1, INK.h); }
  // The size of a small plate: a title, a second line or rows that show partners as chains, and a last line.
  size(a, b, o = {}) { const rows = o.rows || []; return { w: max(this.width(a), b ? this.width(b) : 0, o.d ? this.width(o.d) : 0, ...rows.map(r => this.flow.chain(r.k, r.n, 0, 0, 0, false) + (rows.length > 1 ? 22 : 0))) + 12, h: 16 + (b ? 11 : 0) + rows.length * 15 + (o.d ? 12 : 0) }; }
  two(a, b, cx, y, c = INK.h, o = {}) { const { w, h } = this.size(a, b, o), x = round(clamp(cx - w / 2, 4, this.R.w - w - 14)), r = { x, y: round(y), w, h }; this.plate(x, r.y, w, h); this.text(a, x + w / 2, r.y + 4, c, 1, .5); if (b) this.text(b, x + w / 2, r.y + 15, INK.g, 1, .5);
    let q = r.y + 22; for (const l of o.rows || []) { const two = o.rows.length > 1; if (two) this.text(l.off ? 'OUT' : 'IN', x + 6, q - 3, l.off ? INK.g : INK.H); this.flow.chain(l.k, l.n, x + 6 + (two ? 22 : 0), q, l.off, true); q += 15; } if (o.d) this.text(o.d, x + w / 2, r.y + h - 12, INK.h, 1, .5); return r; }
  // A two-line plate next to your body: below by default, never over a partner, the diagram or the caption. It keeps its side while that side is free.
  beside(s, a, b, sx, sy, body, at, o) {
    const B = this.box; body = max(body, sx - B.x, sy - B.y, B.x + B.w - sx, B.y + B.h - sy); const R = this.R, { w, h } = this.size(a, b, o), f = this.flow.rect, cl = (v, m, M) => round(clamp(v, m, M)), X = v => cl(v, 4, R.w - w - 20), Y = v => cl(v, max(36, this.capB + 4), R.h - h - 28);
    const keep = [...s.wild, ...(at ? [at] : [])].map(o => ({ x: o.x - R.cx - 15, y: o.y - R.cy - 15, w: 30, h: 30 })), you = { x: B.x - 3, y: B.y - 3, w: B.w + 6, h: B.h + 6 }; if (f) keep.push({ ...f, y: f.y - 16, h: f.h + 16 }); if (this.flow.noteR) keep.push(this.flow.noteR); if (this.warn) keep.push(this.warn, this.warn); if (this.capR) keep.push(this.capR); const plugs = this.plugs(s); keep.push(...plugs, ...plugs);
    const spots = [[X(sx - w / 2), Y(sy + body + 12)], [X(sx - w / 2), Y(sy - body - h - 12)], [X(sx - body - w - 14), Y(sy - h / 2)], [X(sx + body + 14), Y(sy - h / 2)], [X(sx - body - w), Y(sy + body + 6)], [X(sx + body), Y(sy + body + 6)], [X(sx - body - w), Y(sy - body - h - 6)], [X(sx + body), Y(sy - body - h - 6)], [X(sx - w / 2), Y(sy + body + 40)], [4, Y(sy + body)], [X(R.w), Y(sy + body)], [4, Y(sy - h / 2)]];
    const cost = i => { const q = { x: spots[i][0], y: spots[i][1], w, h }; return keep.reduce((n, r) => n + (over(q, r) ? 10 : 0), over(q, you) ? 25 : 0) + (i === this.side ? -1 : i * .1); }; let best = 0; for (let i = 1; i < spots.length; i++) if (cost(i) < cost(best)) best = i; this.side = best;
    return this.two(a, b, spots[best][0] + w / 2, spots[best][1], INK.h, o);
  }
  // depth ruler on the right edge: the whole stratum, you, the tide, the way out
  depth(s) {
    const R = this.R, p = s.s, h = min(150, R.h - 96), x = R.w - 14, y = 22, Y = v => y + round(clamp(v / WH, 0, 1) * h), way = this.wayOut(s), open = way === 'open' || way === 'breaking'; this.rect(x - 4, y - 14, 14, h + 20, INK.k);
    for (let i = 0; i <= 10; i++) this.rect(x + (i % 5 ? 3 : 0), y + round(h * i / 10), i % 5 ? 3 : 6, 1, INK.d); this.rect(x + 6, y, 1, h + 1, INK.d);
    if (s.tideOn) { const t = Y(s.tide); this.rect(x + 1, t, 5, y + h - t + 1, INK.c); }
    for (let i = 0; i < 4; i++) this.rect(x + 3 - i, y - 10 + i, i * 2 + 1, 1, open ? ((this.t >> 4) & 1 ? INK.H : INK.g) : way === 'ripe' ? INK.h : INK.s);
    if (!open) this.rect(x, y - 13, 7, 2, way === 'ripe' ? (this.t >> 4) & 1 ? INK.H : INK.d : way === 'held' ? INK.c : INK.g); // a lid on the way up
    const v = Y(p.y); this.rect(x - 3, v - 1, 8, 3, INK.H);
    const d = s.tide - p.y; if (s.tideOn && d < 420) this.put.push({ tide: 1, ...this.tag(d > 0 ? 'tide ' + this.dist(s, d) : 'in the tide', x - 6, clamp(Y(s.tide) - 6, max(y, this.capB + 3), y + h - 8), d < 120 && (this.t >> 3) & 1 ? INK.H : INK.c, 1) });
  }
  names(s, sx, sy) {
    if (this.meet) { this.meeting(this.meet, sx, sy); return; } const R = this.R, p = s.s, hid = (x, y, m = 0) => this.put.some(q => over(q, { x: x - m, y: y - m, w: m * 2 + 1, h: m * 2 + 1 })), l = this.labels.filter(l => { const x = l.x - R.cx, y = l.y - R.cy; return x > 8 && y > 8 && x < R.w - 26 && y < R.h - 8 && !hid(x, y, 6); }).sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y))[0]; if (!l) return;
    const x = l.x - R.cx, y = l.y - R.cy, S = SYM[l.k], w = max(this.width(S.name), this.width(S.verb)) + 10, d = x >= sx ? 1 : -1, u = y > sy ? 1 : -1, px = round(clamp(d > 0 ? x + 24 : x - 24 - w, 4, R.w - w - 22)), py = round(clamp(u > 0 ? y + 12 : y - 38, 50, R.h - 104)), ex = d > 0 ? px : px + w, ey = py + 13, n = max(abs(ex - x), abs(ey - y)); if (this.put.some(q => over(q, { x: px, y: py, w, h: 26 }))) return; for (let i = 14; i < n; i += 2) if (hid(x + (ex - x) * i / n, y + (ey - y) * i / n)) return;
    for (let i = 14; i < n; i++) this.rect(round(x + (ex - x) * i / n), round(y + (ey - y) * i / n), 1, 1, INK.h);
    this.plate(px, py, w, 26); this.text(S.name, px + 5, py + 4, INK.h); this.text(S.verb.replace(/>/g, '→'), px + 5, py + 15, COL[l.k]);
  }
  // The caption beside an animal: its Latin name and one line, broken in two to stay narrow. The rest is in the notebook.
  meeting(m, sx, sy) {
    const R = this.R, x = m.x - R.cx, y = m.y - R.cy, o = m.o, rad = MT[o.t].r; if (x < 4 || y < 4 || x > R.w - 20 || y > R.h - 4) return; const say = this.wrap(m.line, 172);
    const w = max(this.width(o.n), ...say.map(l => this.width(l))) + 10, h = 16 + say.length * 10, r = min(40, rad + 10), X = [x + r + 14, x - r - 14 - w, x - w / 2].map(v => clamp(v, 4, R.w - w - 22)), Y = [y - h - 10, y + 12, y - h - r - 8, y + r + 8], B = this.box, body = { x: B.x - 6, y: B.y - 6, w: B.w + 12, h: B.h + 12 };
    const free = q => q.y > 4 && q.y + h < R.h - 4 && !this.put.some(z => over(z, q)) && !this.zone.some(z => z.plug && over(z, q)) && !over(q, { x: x - r, y: y - r, w: r * 2, h: r * 2 }); let b = null, bc = 1e9;
    if (m.px !== undefined) { const q = { x: round(x + m.px), y: round(y + m.py), w, h }; if (q.x >= 4 && q.x + w <= R.w - 20 && free(q) && !over(q, body)) b = q; }
    if (!b) for (const px of X) for (const py of Y) { const q = { x: round(px), y: round(py), w, h }, d = -hypot(px + w / 2 - sx, py + h / 2 - sy) * .4 + hypot(px + w / 2 - x, py + h / 2 - y); if (d < bc && !over(q, body) && free(q)) { bc = d; b = q; } } if (!b) return; m.px = b.x - x; m.py = b.y - y; m.n++;
    if (!m.gone) { const ex = clamp(x, b.x, b.x + w - 1), ey = clamp(y, b.y, b.y + h - 1), n = max(abs(ex - x), abs(ey - y)); for (let i = min(n, rad + 3); i < n; i++) this.rect(round(x + (ex - x) * i / n), round(y + (ey - y) * i / n), 1, 1, INK.h); }
    this.plate(b.x, b.y, w, h); this.text(o.n, b.x + 5, b.y + 4, INK.H); say.forEach((l, i) => this.text(l, b.x + 5, b.y + 15 + i * 10, INK.g)); this.put.push(b);
  }
  // The way out, off-screen: a thick bar on the very edge of the glass, with the name of what lies behind it.
  gate(o, dx, dy, last) {
    const { w: W, h: H } = this.R, m = min(W / 2 / (abs(dx) || 1), H / 2 / (abs(dy) || 1)), side = W / 2 / (abs(dx) || 1) < H / 2 / (abs(dy) || 1), x = round(clamp(W / 2 + dx * m, 22, W - 23)), y = round(clamp(H / 2 + dy * m, 22, H - 23)), nm = 'Way up: ' + (last ? 'the light' : (MODS[o.mod]?.name || '').toLowerCase()), w = this.width(nm) + 8;
    if (side) this.rect(dx < 0 ? 0 : W - 3, y - 20, 3, 41, INK.H); else this.rect(x - 20, dy < 0 ? 0 : H - 3, 41, 3, INK.H);
    if (o.shut) { if (side) this.rect(dx < 0 ? 0 : W - 3, y - 6, 3, 13, INK.k); else this.rect(x - 6, dy < 0 ? 0 : H - 3, 13, 3, INK.k); } // a gap in the bar: not open yet
    const q = { x: round(clamp(side ? (dx < 0 ? 6 : W - 24 - w) : x - w / 2, 4, W - 24 - w)), y: round(side ? y - 6 : dy < 0 ? 6 : H - 18), w, h: 12 }; for (let k = 0; k < 5; k++) { const p = this.put.find(p => over(p, q)); if (!p) break; q.y = side || dy < 0 ? p.y + p.h + 2 : p.y - 14; } this.put.push(q); this.tag(nm, q.x, q.y, INK.h);
  }
  // off-screen things: the boss first, then ways out, then wild partners while a cell is vacant
  edges(s) {
    const R = this.R, W = R.w, H = R.h, p = s.s, go = [], put = this.put, last = s.run.level >= STRATA.length - 1, off = o => { const x = o.x - R.cx, y = o.y - R.cy; return x < 6 || y < 6 || x > W - 6 || y > H - 6; }, f = this.flow.rect, b = s.boss?.segs;
    if (b?.length && b.every(m => off({ x: s.x[m], y: s.y[m] }))) { const D = q => hypot(s.x[q] - p.x, s.y[q] - p.y), m = b.reduce((a, q) => D(q) < D(a) ? q : a); go.push({ x: s.x[m], y: s.y[m], boss: 1 }); }
    const gate = s.gate && !(this.hush > 0), st = s.exits.map((_, i) => this.plugAt(s, i)), free = i => st[i] === 'open' || st[i] === 'breaking'; if (gate) s.exits.forEach((e, i) => go.push({ ...e, exit: 1, shut: !free(i) })); const cure = this.flow.cure, far = o => hypot(o.x - p.x, o.y - p.y), near = cure && s.wild.filter(o => o.k === cure && !o.left && o.y < s.tide - 30).sort((a, b) => far(a) - far(b))[0]; if (near) { if (off(near)) go.push({ x: near.x, y: near.y, k: near.k }); else this.lead(near.x - R.cx, near.y - R.cy); } else if (!gate && s.vacant()) go.push(...s.wild.filter(o => o.y < s.tide - 30).map(o => ({ x: o.x, y: o.y, k: o.k, d: hypot(o.x - p.x, o.y - p.y) })).sort((a, b) => a.d - b.d).slice(0, 1));
    if (gate) for (const [i, e] of s.exits.entries()) if (free(i) && !off(e) && hypot(e.x - p.x, e.y - p.y) > 110) { const nm = last ? 'The light' : MODS[e.mod]?.name || '', x = e.x - R.cx, rt = x + 30 + this.width(nm) < W - 26; put.push(this.tag(nm, x + (rt ? 26 : -26), clamp(e.y - R.cy + 12, max(44, this.capB + 4), H - 80), INK.h, rt ? 0 : 1)); } // beside the shaft of light, never across it
    for (const o of go) {
      if (!off(o)) continue; const cx = W / 2, cy = H / 2, dx = o.x - R.cx - cx, dy = o.y - R.cy - cy, L = hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
      if (o.exit) { this.gate(o, dx, dy, last); continue; }
      const e = o.boss ? 26 : 12, top = max(o.boss ? 50 : 46, this.capB + e + 6), m = min((cx - (o.boss ? 46 : 34)) / (abs(dx) || 1), (cy - (dy > 0 ? e + 6 : top)) / (abs(dy) || 1)); let x = round(cx + dx * m), y = max(top, round(cy + dy * m)); if (f && x > f.x - 14 && x < f.x + f.w + 14 && y > f.y - e - 10) y = f.y - e - 10; if (x < 116 && y > H - 42) y = H - 42;
      const box = () => ({ x: x - e, y: y - e, w: e * 2, h: e * 2 }); for (let k = 0; k < 4; k++) { const q = put.find(q => over(q, box())); if (!q) break; const l = q.x - e - 2, t = q.x + q.w + e + 2; if (q.tide) y = q.y + q.h + e + 2; else x = round((x < q.x + q.w / 2 && l > e) || t > W - 22 - e ? l : t); } const cover = () => this.zone.some(z => over(z, box())) || put.some(q => over(q, box())); if (cover()) { if (o.k) continue; const X = x, Y = y; for (const [a, b] of [[50, 0], [-50, 0], [0, 50], [0, -50], [90, 0], [-90, 0], [0, 90], [0, -90]]) { x = clamp(X + a, e + 4, W - e - 22); y = clamp(Y + b, top, H - e - 24); if (!cover()) break; x = X; y = Y; } if (cover()) continue; } put.push(box());
      if (o.k) { R.draw('ui', 'sym_' + o.k, 0, x, y); for (let i = 9; i < 13; i++) { const a = round(x + ux * i), b = round(y + uy * i); this.rect(a - 1, b - 1, 3, 3, INK.k); } for (let i = 9; i < 13; i++) this.rect(round(x + ux * i), round(y + uy * i), 1, 1, INK.H); continue; }
      const r = 12; this.rect(x - r, y - r, r * 2 + 1, r * 2 + 1, INK.k); const ax = round(x + ux * 20), ay = round(y + uy * 20), q = 'boss_' + s.boss.k; this.rect(ax - 10, ay - 10, 21, 21, INK.k); if (R.spr[q]) R.draw('ui', q, 0, x, y); this.ticks(x - r, y - r, r * 2 + 1, r * 2 + 1, INK.c, 4);
      for (let i = 0; i < 8; i += .5) { const w = 7 - i, k = i - 3; for (let q = -w; q <= w; q += .5) this.rect(round(ax + ux * k - uy * q), round(ay + uy * k + ux * q), 1, 1, INK.c); }
    }
  }

  // ---- menus -----------------------------------------------------------------
  menu(items, sel, x, y, align = 0, lh = 14, K = INK) { items.forEach((it, i) => { const s = i === sel, w = this.width(it); this.text(it, x, y + i * lh, s ? K.H : K.g, 1, align); const l = x - w * align; if (s) this.rect(l - 8, y + 3 + i * lh, 5, 1, K.H); this.hit(l - 10, y - 3 + i * lh, w + 20, lh, i); }); }
  logo(y, k = 1) { const R = this.R, x = round((R.w - LOGO.w) / 2), f = save.set.flash ? 0 : floor(this.t / 16) % LOGO.frames; for (let c = 0; c < LOGO.cols * k; c++) R.draw('ui', 'logo', f * LOGO.cols + c, x + c * LOGO.col, y); LOGO.guests.forEach((g, i) => { if (g.x < LOGO.cols * k * LOGO.col - 8) R.draw('ui', 'sym_' + g.k, 0, x + g.x + (floor(this.t / 40 + i) % 4 === 0 ? 1 : 0), y + g.y); }); }
  title(items, sel, it, run) {
    const R = this.R, cx = round(R.w / 2), cy = round(R.h / 2), full = round(R.h * .455), r = full * clamp((it - 20) / 90, 0, 1); this.hole(cx, cy, r); if (it > 110) this.graticule(cx, cy, full); if (it < 130) return;
    this.logo(cy - round(full * .6), clamp((it - 130) / 60, 0, 1)); if (it < 200) return;
    const n = items[sel] === 'CONTINUE' ? [run.st.name, `${run.s.cells.length} cells`, 'From the start of this layer'] : items[sel] === 'NEW RUN' || items[sel] === 'PRESS AGAIN TO START' ? ['Replaces the run you left'] : this.pads?.unknown() ? ['Unknown controller layout', 'Settings, Controller sets it up'] : [], my = R.h - 16 - items.length * 14;
    if (n.length) { const w = max(...n.map(q => this.width(q))), y = my - 14 - n.length * 11; this.rect(10, y - 6, w + 18, n.length * 11 + 9, INK.k); n.forEach((q, i) => this.text(q, 20, y + i * 11, i ? INK.g : INK.h)); }
    this.menu(items, sel, 20, my); const b = save.best; if (b) { this.text('BEST SPECIMEN', R.w - 14, R.h - 40, INK.g, 1, 1); this.text(b.won ? 'Reached the light' : STRATA[b.level]?.name || '', R.w - 14, R.h - 28, INK.h, 1, 1); this.text(`${b.cells} ${b.cells === 1 ? 'cell' : 'cells'}`, R.w - 14, R.h - 16, INK.h, 1, 1); } else this.text('3.8 Ga', R.w - 14, R.h - 16, INK.g, 1, 1);
  }
  // Six wheels under the eyepiece. sel 0 to 5 is a digit, 6 START, 7 RANDOM.
  seed(v, sel, kept) {
    const R = this.R, cx = round(R.w / 2), cy = round(R.h / 2), r = min(92, cy - 56), x0 = cx - 69, set = +v > 0; this.hole(cx, cy, r); this.graticule(cx, cy, r); this.rect(cx - 84, cy - 24, 168, 49, INK.k); this.ticks(cx - 84, cy - 24, 168, 49, INK.g, 5);
    this.text('SEED', cx, 14, INK.H, 1, .5); this.text('The same number grows the same five layers.', cx, 27, INK.g, 1, .5);
    [...v].forEach((d, i) => { const x = x0 + i * 24, on = sel === i; if (on) { for (const s of [-1, 1]) for (let k = 0; k < 3; k++) this.rect(x + 9 - k, cy + s * (17 - k), k * 2 + 1, 1, INK.U); this.rect(x + 1, cy + 9, 17, 1, INK.H); } this.text(d, x + 10, cy - 4, on ? INK.H : set ? INK.h : INK.g, 1, .5); this.hit(x - 2, cy - 22, 23, 22, i, { turn: -1 }); this.hit(x - 2, cy, 23, 22, i, { turn: 1 }); });
    const y = cy + r + 14; this.menu(['START'], sel === 6 ? 0 : -1, cx - 58, y); this.hits[this.hits.length - 1].i = 6; this.menu(['RANDOM'], sel === 7 ? 0 : -1, cx + 22, y); this.hits[this.hits.length - 1].i = 7; if (sel === 6 && (!set || kept)) this.text(set ? 'Replaces the run you left.' : 'Choose a number first.', cx, y + 14, INK.g, 1, .5); this.hint(14, R.h - 14, R.w - 28, 'turn, or type it');
  }
  partner(list, sel, seed = '') {
    const R = this.R, W = R.w, cx = round(W / 2), cy = round(R.h * .44), r = min(60, round(R.h / 2) - 66), c = list[sel], S = SYM[c.k], lx = max(14, cx - 208); this.hole(round(R.w / 2), round(R.h / 2), r); this.graticule(round(R.w / 2), round(R.h / 2), r); const my = round(R.h / 2);
    this.text('FIRST CONTACT', cx, 14, INK.H, 1, .5); this.text(seed ? `One of them moves in with you. Who?   Seed ${seed}` : 'One of them moves in with you. Who?', cx, 27, INK.g, 1, .5); let y = my - 34;
    if (c.locked) { this.text('NOT YET HOSTED', lx, y, INK.h); this.para('Host this microbe once in the wild and it can be your first partner.', lx, y + 14, 124); }
    else {
      if (c.hard) this.text('HARD START', lx, y - 14, INK.g); this.text(S.name, lx, y, INK.H); this.text(S.latin, lx, y + 12, INK.g); this.para(S.does, lx, y + 28, 124, INK.h); this.text('IN THE WILD', cx + 78, y, INK.g); this.para(S.fact, cx + 78, y + 12, min(126, W - cx - 86), INK.h);
      const q = 27 + ((this.t >> 5) & 1); R.draw('ui', 'sym_' + c.k, 0, round(R.w / 2) + q, my - 14, 1, 1, 1, 1, 0, 1); this.ticks(round(R.w / 2) + q - 9, my - 23, 19, 19, INK.g); for (let i = 11; i < 18; i += 2) this.rect(round(R.w / 2) + i, my - 5 - floor((i - 11) / 2), 1, 1, INK.U);
    }
    const n = list.length, sw = 30, x0 = round(cx - n * sw / 2), ty = R.h - 58; list.forEach((o, i) => { const x = x0 + i * sw, on = i === sel; this.ticks(x + 2, ty, 26, 26, on ? INK.H : INK.d, on ? 5 : 3); if (o.locked) { for (const [a, b] of [[12, 12], [15, 12], [12, 15], [15, 15]]) this.rect(x + a, ty + b, 1, 1, INK.d); } else R.draw('ui', 'sym_' + o.k, 0, x + 15, ty + 13); this.hit(x, ty, sw, 26, i); });
    this.text(`${this.key('pick')} choose    ${this.key('ok')} let it in    ${this.act('back', 'back')}`, cx, R.h - 18, INK.g, 1, .5);
  }
  cardRects(n) { const R = this.R, w = 124, g = 8, h = R.h < 254 ? 84 : 108, x0 = round((R.w - n * w - (n - 1) * g) / 2), y = R.h < 254 ? R.h - h - 8 : min(R.h - h - 20, round(R.h / 2) - 2); return Array.from({ length: n }, (_, i) => ({ x: x0 + i * (w + g), y, w, h })); }
  draft(cards, sel, s, lock = 0) {
    const R = this.R, H = R.h, W = R.w; if (lock > 14) { const q = round(H / 2 * (1 - (lock - 14) / 14)); this.rect(0, 0, W, q, INK.k); this.rect(0, H - q, W, q, INK.k); return; }
    this.black(); const c = cards[sel] || cards[0], rs = this.cardRects(cards.length), top = rs[0].y; const tight = rs[0].h < 100, ic = tight ? 'sym_' : 'card_', dy = tight ? 22 : 32, fy = max(tight ? 15 : 20, top - 118), fx = round((W - 356) / 2);
    this.text(s.pending > 1 ? `DIVISION, ${s.pending - 1} more` : 'DIVISION', fx, fy - 13, INK.H); if (this.feed) this.text(this.feed, W / 2, fy - 13, INK.h, 1, .5); this.text(`cell ${s.s.cells.length + 1}${s.s.cells.length < s.st.need ? ` of ${s.st.need}` : ''}`, fx + 356, fy - 13, INK.g, 1, 1);
    this.flow.big(s, fx, fy, c.type === 'copy' || c.type === 'gene' || c.type === 'evolve' ? c.k : null, c.type === 'syntrophy' ? c.k : null); this.text(this.flow.effect(s, c), W / 2, top - 14, INK.h, 1, .5);
    rs.forEach((r, i) => {
      const q = cards[i], on = i === sel, S = SYM[q.k], syn = q.type === 'syntrophy' && SYN[q.k]; this.plate(r.x, r.y, r.w, r.h, on ? INK.H : INK.d); if (on) { this.rect(r.x, r.y, r.w, 1, INK.H); this.rect(r.x, r.y + r.h - 1, r.w, 1, INK.H); } this.hit(r.x, r.y - 2, r.w, r.h + 4, i);
      this.text(TYPE[q.type] || q.type.toUpperCase(), r.x + 7, r.y + 7, INK.g); this.text(i + 1, r.x + r.w - 7, r.y + 7, INK.g, 1, 1);
      if (S) R.draw('ui', ic + q.k, 0, r.x + r.w / 2, r.y + dy); else if (syn) { R.draw('ui', ic + syn.a, 0, r.x + r.w / 2 - 22, r.y + dy); R.draw('ui', ic + syn.b, 0, r.x + r.w / 2 + 22, r.y + dy); this.rect(r.x + r.w / 2 - 5, r.y + dy, 11, 1, INK.U); } else R.draw('ui', R.spr['mut_' + q.k] ? 'mut_' + q.k : 'nucleus', 0, r.x + r.w / 2, r.y + dy); if (!S && !syn && !tight) { const X = round(r.x + r.w / 2), Y = r.y + dy; R.draw('ui', 'ring12', 0, X, Y, ...(on ? INK.h : INK.g)); for (const d of [-1, 1]) { this.rect(X + d * 15 - 2, Y, 5, 1, INK.g); this.rect(X, Y + d * 14 - (d > 0 ? 0 : 1), 1, 2, INK.g); } }
      const lv = q.lv > 1 ? ' ' + q.lv : ''; this.text((S ? S.name : q.name) + (S ? '' : lv), r.x + 7, r.y + (tight ? 31 : 50), on ? INK.H : INK.h); this.cardBody(s, q, r, r.y + (tight ? 42 : 63), tight, on);
    });
    this.text(`${cards.length > 1 ? `${this.key('pick')} choose    ` : ''}${this.key('ok')} divide`, W / 2, tight ? H + 9 : H - 13, INK.g, 1, .5);
  }

  // What a card gives, in one glance: a new step (its name and what it does), or how far the next step is; which ink it brings; what it completes.
  cardBody(s, q, r, y, tight, on) {
    const x = r.x + 7, w = r.w - 14, S = SYM[q.k], fy = r.y + r.h - (tight ? 11 : 14), fits = t => !tight || this.wrap(t, w).length < 4, foot = (t, c) => { if (fits(q.desc)) this.text(t, x, fy, c); }, info = (k, n) => s.tierInfo(k, n);
    if (S && (q.type === 'copy' || q.type === 'evolve') && info(q.k)) {
      const a = info(q.k), b = info(q.k, 1), up = b.tier > a.tier; this.pips(r.x + r.w - 25, r.y + (tight ? 32 : 51) - (tight ? 0 : 20), b.tier, up);
      if (up) { this.text('NEW: ' + b.now.name.toUpperCase(), x, y, INK.U); this.para(b.now.short || b.now.desc, x, y + 11, w, INK.h); }
      else { this.text(q.type === 'copy' ? 'One more, all hit harder.' : 'All hit harder.', x, y, INK.g); if (b.next) this.text(`${b.next.left} more: ${b.next.name}`, x, y + 11, INK.h); if (b.next && !tight) for (let i = 0; i < b.next.at; i++) this.rect(x + i * 8, y + 24, 6, 3, i < a.score ? INK.h : i < b.score ? (this.t >> 4) & 1 ? INK.H : INK.g : INK.s); }
      return;
    }
    if (S) { // a new partner: what it does, and which ink its presence gives to every attack
      this.para(S.does, x, y, w, INK.g); const n = D.FROM_INK[q.k], ink = n && D.INKS[n - 1], own = s.pays || [], other = ink && !own.some(o => o.ink === ink) && own.find(o => o.ink !== ink);
      if (ink && fits(S.does)) { this.rect(x, fy + 1, 5, 5, this.ink(ink)); this.text(other ? `${D.INK[ink].name} + ${D.INK[other.ink].name.toLowerCase()} explode` : `Attacks carry ${D.INK[ink].name.toLowerCase()}`, x + 9, fy, other ? INK.U : INK.h); } return;
    }
    this.para(q.desc, x, y, w, on ? INK.h : INK.g);
    if (q.type === 'syntrophy') { const has = [...s.run.syn, q.k], c = combos.find(k => { const N = COMBO[k].needs; return Array.isArray(N) ? N.includes(q.k) && N.every(z => has.includes(z)) : has.length === N; }); if (c) { const t = 'Wakes ' + COMBO[c].name.toUpperCase(); foot(this.width(t) <= w ? t : '+ ' + COMBO[c].name.toUpperCase(), INK.U); }; }
    else if (q.k === 'express') { const n = [...new Set(s.s.cells.map(c => c.sym).filter(Boolean))].filter(k => info(k) && info(k, 1).tier > info(k).tier).length; if (n) foot(n === 1 ? '1 partner moves up' : `${n} partners move up`, INK.U); }
  }

  // ---- between strata: the objective changes, everything you were becomes small
  change(from, to, t, cells, forced) {
    const R = this.R, W = R.w, cx = round(W / 2), y0 = max(-8, round(R.h / 2) - 134), k = clamp((t - 30) / 76, 0, 1), e = k * k * (3 - 2 * k), w = min(360, W - 50), x0 = round((W - w) / 2), um = q => parseFloat(q.bar), mix = (a, b) => 10 ** (Math.log10(a) + (Math.log10(b) - Math.log10(a)) * e), lg = v => x0 + (Math.log10(v) + 1) / 5 * w, r = 50, oy = y0 + 68; this.black();
    // the field: your whole body, cell by cell, falling back into the distance
    this.graticule(cx, oy, r, 72); const z = 10 * mix(from.mag, to.mag) / from.mag, D = [12, 8, 6, 5, 3].find(q => q <= z + .5) || 0; for (let i = 0; i < cells; i++) { const a = i * 2.4, q = i ? sqrt(i * .75 + .6) * max(1.4, (D || z) * 2) : 0, x = round(cx + Math.cos(a) * q), y = round(oy + Math.sin(a) * q); if (hypot(x - cx, y - oy) > r - max(1, D)) continue; if (D) R.draw('ui', 'ring' + D, 0, x, y, ...INK.H); else this.rect(x, y, z > 1.2 ? 2 : 1, z > 1.2 ? 2 : 1, INK.H); if (D > 4) this.rect(x - 1, y - 1, 2, 2, i ? INK.g : INK.H); }
    const mag = mix(from.mag, to.mag); this.text('OBJECTIVE', cx + r + 18, oy - 12, INK.g); this.text('×' + (mag >= 1000 ? round(mag / 50) * 50 : mag >= 100 ? round(mag / 10) * 10 : round(mag)), cx + r + 18, oy, INK.H); this.text('SPECIMEN', cx - r - 18, oy - 12, INK.g, 1, 1); this.text(`${cells} cells`, cx - r - 18, oy, INK.H, 1, 1); const lamp = (e > .5 ? to : from).opticsName; if (lamp) this.text(lamp, cx + r + 18, oy + 12, e > .5 ? INK.H : INK.g); if (forced) this.text('escaped the tide', cx - r - 18, oy + 12, INK.g, 1, 1);
    const sy = y0 + 158, fx = round(lg(mix(um(from), um(to)))); this.rect(x0, sy, w + 1, 1, INK.d); for (let d = 0; d < 5; d++) for (let q = 1; q < 10; q++) this.rect(round(lg(10 ** (d - 1) * q)), sy - (q === 1 ? 7 : 3), 1, q === 1 ? 7 : 3, INK.d); this.rect(x0 + w, sy - 7, 1, 8, INK.d); ['0.1 µm', '1 µm', '10 µm', '0.1 mm', '1 mm', '1 cm'].forEach((l, i) => this.text(l, lg(10 ** (i - 1)), sy + 5, INK.g, 1, .5)); for (let i = 0; i < 5; i++) this.rect(fx - i, sy - 14 + 4 - i, i * 2 + 1, 1, INK.H);
    if (t > 44) { this.text(to.name, cx, y0 + 194, INK.H, 1, .5); this.text(`${to.age} ago`, cx, y0 + 207, INK.g, 1, .5); this.wrap(to.note, 260).forEach((l, i) => this.text(l, cx, y0 + 222 + i * 10, INK.h, 1, .5)); }
  }

  // ---- pause and settings -------------------------------------------------------
  frame(title, w, h) { const R = this.R, x = round((R.w - w) / 2), y = round((R.h - h) / 2); this.hits = []; this.plate(x, y, w, h, INK.g); this.text(title, x + 14, y + 12, INK.H); this.rect(x + 14, y + 23, w - 28, 1, INK.d); return { x, y }; }
  pause(items, sel, s, saved, gone) {
    const R = this.R, w = min(R.w - 12, 424), h = min(R.h - 12, 240), f = this.frame(gone ? 'CONTROLLER DISCONNECTED' : 'PAUSED', w, h), x = f.x + 14, X = f.x + 166, end = f.x + w - 14, n = this.flow.count(s); this.text(`${s.st.name}, ${s.s.cells.length} cells`, end, f.y + 12, INK.g, 1, 1); this.menu(items, sel, f.x + 24, f.y + 33);
    // left: the inks your attacks carry, and the links you made
    let y = f.y + 40 + items.length * 14; const pays = s.pays || []; if (pays.length) { this.text('ATTACKS CARRY', x, y, INK.g); y += 11; let q = x; for (const p of pays) { const t = D.INK[p.ink]?.name || p.ink, l = this.width(t) + 16; if (q + l > X - 12) { q = x; y += 11; } this.rect(q, y + 1, 5, 5, this.ink(p.ink)); this.text(t, q + 8, y, INK.h); q += l; } y += 11; if (pays.length > 1) { this.text('Two on one enemy explode.', x, y, INK.U); y += 11; } y += 4; }
    const syn = [...s.run.syn].filter(k => SYN[k]), foot = f.y + h - 41; if (syn.length) { if (y + 11 < foot) { this.text(s.combo && COMBO[s.combo] ? COMBO[s.combo].name.toUpperCase() : 'SYNTROPHIES', x, y, s.combo ? INK.U : INK.g); y += 11; } for (const k of syn) { if (y + 9 > foot) break; const c = s.combo && COMBO[s.combo]?.needs; this.text(SYN[k].name, x, y, c && (!Array.isArray(c) || c.includes(k)) ? INK.U : INK.h); y += 10; } }
    // right: every partner, its step, and how far the next one is
    const K = Object.keys(n).filter(k => SYM[k]).map(k => ({ k, i: s.tierInfo(k) })).filter(q => q.i).sort((a, b) => b.i.tier - a.i.tier || b.i.score - a.i.score), room = foot - f.y - 33, lh = K.length * 23 <= room ? 23 : max(12, floor(room / max(1, K.length))), thin = lh < 21; this.rect(X - 8, f.y + 31, 1, foot - f.y - 37, INK.d);
    K.forEach(({ k, i }, q) => { const Y = f.y + 33 + q * lh; if (Y + 9 > foot) return; R.draw('ui', 'sym_' + k, 0, X + 6, Y + (thin ? 4 : 8)); this.text(`${n[k]}x`, X + 17, Y, INK.g); const e = this.text(i.now.name, X + 34, Y, i.tier ? INK.H : INK.h); this.pips(end - 17, Y + 1, i.tier); const nx = i.next ? `${i.next.left} more: ${i.next.name}` : 'complete'; if (thin) this.text(nx, end - 24, Y, INK.g, 1, 1); else { this.text(nx, end - 24, Y, INK.g, 1, 1); this.text(this.fit(i.now.short || i.now.desc, end - X - 34), X + 34, Y + 10, INK.g); } });
    if (!K.length) this.para('No partners yet. A partner you host shows up here with its next step.', X, f.y + 33, end - X, INK.g);
    this.rect(x, foot - 1, w - 28, 1, INK.d); const tip = gone ? 'Turn it on again, or play on with the keyboard.' : saved && sel === 2 ? 'You can continue this run later, from the start of this layer.' : this.pads?.unknown() ? 'This controller has an unknown layout. Set it up under Settings, Controller.' : ''; this.para(tip || RULE[floor(s.tick / 7) % RULE.length].replace(/^Hold /, `Hold ${this.key('swap').replace('HOLD ', '')} `), x, foot + 5, w - 28, INK.h); this.text(`seed ${String(s.seed).padStart(6, '0')}`, end, f.y + h - 14, INK.g, 1, 1); this.hint(x, f.y + h - 14, w - 100);
  }
  fit(t, w) { if (this.width(t) <= w) return t; const l = this.wrap(t, w - 8)[0]; return l + '...'; }
  settings(rows, sel) {
    const f = this.frame('SETTINGS', 250, 58 + rows.length * 16); this.hint(f.x + 14, f.y + 42 + rows.length * 16, 222, 'change'); rows.forEach((r, i) => { const y = f.y + 34 + i * 16, on = i === sel; this.text(r.name, f.x + 24, y, on ? INK.H : INK.g); if (on) this.rect(f.x + 14, y + 3, 5, 1, INK.H); this.hit(f.x + 10, y - 4, 120, 16, i);
      if (r.max) { for (let q = 0; q < r.max; q++) this.rect(f.x + 140 + q * 8, y + (q < r.v ? 0 : 3), 5, q < r.v ? 7 : 1, q < r.v ? (on ? INK.H : INK.h) : INK.d); for (let q = 0; q <= r.max; q++) this.hit(f.x + 132 + q * 8, y - 4, 8, 16, i, { set: q }); } else { this.text(r.label, f.x + 140, y, on ? INK.H : INK.h); this.hit(f.x + 130, y - 4, 110, 16, i, { ok: 1 }); } });
  }

  // The controller screen: what each control is now, lit while it is pressed; or, during setup, the one question being asked.
  controller(items, sel) {
    const P = this.pads, L = P.learn, p = P.pad, f = this.frame('CONTROLLER', 280, 228), x = f.x + 14, on = P.down || {}; let nm = P.name(); while (nm.length > 4 && this.width(nm) > 160) nm = nm.slice(0, -1); this.text(nm, f.x + 266, f.y + 12, INK.g, 1, 1);
    if (!p) { this.text('No controller found', x, f.y + 38, INK.H); this.para('Connect it, then press any of its buttons.', x, f.y + 52, 252, INK.h); this.menu(items, sel, f.x + 24, f.y + 192); return; }
    const m = L ? L.map : P.map(), lit = k => !L && (k === 'right' ? abs(P.x) > .5 && !on.left2 && !on.right2 : k === 'down' ? abs(P.y) > .5 && !on.up2 && !on.down2 : on[k]);
    ACTIONS.forEach((k, i) => { const y = f.y + 32 + i * 11, now = L && L.i === i, c = now || lit(k) ? INK.H : L && i > L.i ? INK.d : INK.h, q = m[k]; if (now || lit(k)) this.rect(x, y + 3, 5, 1, INK.H); this.text(NAMES[k], x + 10, y, now || lit(k) ? INK.H : INK.g); this.text(now ? '...' : L && i > L.i ? '' : q?.length ? q.map(o => P.word(o)).join(', ') : 'none', x + 126, y, c); });
    const y = f.y + 162; this.rect(x, y - 4, 252, 1, INK.d);
    if (L) { this.text(ASK[ACTIONS[L.i]], x, y + 4, INK.H); this.text(`${L.i + 1} of ${ACTIONS.length}`, f.x + 266, y + 4, INK.g, 1, 1); this.text(L.note, x, y + 18, INK.h); this.text('On the keyboard: ENTER skips, ESC stops', x, y + 42, INK.g); return; }
    this.text(P.saved ? 'Saved. Press the buttons to check them.' : P.custom() ? 'Your own layout. Press a button to check it.' : P.unknown() ? 'Unknown layout. These buttons are a guess.' : 'Standard layout. Press a button to check it.', x, y + 2, P.unknown() ? INK.H : INK.h); this.menu(items, sel, f.x + 24, y + 19);
  }

  // ---- field notebook -------------------------------------------------------------
  static TABS = ['PARTNERS', 'SYNTROPHIES', 'ORGANISMS', 'WORLD'];
  pages(tab) { return [Object.keys(SYM).map(k => ({ k, on: save.seen.includes(k) || save.hosted.includes(k), n: SYM[k].name })), [...Object.keys(SYN).map(k => ({ k, on: save.syn.includes(k), n: SYN[k].name })), ...combos.map(k => ({ k, on: save.acts.includes('combo:' + k), n: COMBO[k].name, combo: 1, head: 'THIRD LEVEL' }))],
    ORG.map(o => ({ k: o.k, on: save.org.includes(o.k), n: o.n, o, head: o.at === 9 ? 'EVERYWHERE' : STRATA[o.at]?.name.toUpperCase() || 'ELSEWHERE' })), [...STRATA.map((q, i) => ({ k: q.id, on: save.strata.includes(q.id), i, n: q.name })), { k: 'seal', on: save.acts.includes('seal'), n: 'The seal', act: 1 }, { k: 'ignite', on: save.acts.includes('ignite'), n: 'Ignition', act: 1 }]][tab]; }
  // As many names as fit on one line, then a count. Species you have not met only count.
  some(L, w) { const S = L.filter(o => o.sure || save.org.includes(o.k)).map(o => o.g), n = L.length, end = k => { const m = n - k; return !m ? '' : !k ? `${m} not observed` : ` + ${m}`; }; let k = S.length; while (k > 1 && this.width(S.slice(0, k).join(', ') + end(k)) > w) k--; return S.slice(0, k).join(', ') + end(k); }
  notebook(tab, sel) {
    const R = this.R, W = R.w, w = min(400, W - 16), x = round((W - w) / 2), y = max(8, round((R.h - 258) / 2)), L = this.pages(tab), c = L[sel] || L[0]; this.black(); this.text('FIELD NOTEBOOK', x, y, INK.H); this.text(`${L.filter(q => q.on).length} of ${L.length}`, x + w, y, INK.g, 1, 1);
    let tx = x; UI.TABS.forEach((t, i) => { const q = this.width(t); this.text(t, tx, y + 18, i === tab ? INK.H : INK.g); if (i === tab) this.rect(tx, y + 28, q, 1, INK.H); this.hit(tx - 4, y + 13, q + 8, 18, -1, { tab: i }); tx += q + 18; });
    this.rect(x, y + 29, w, 1, INK.d); const lh = L.length > 12 ? 12 : 18, H1 = min(R.h - 30, y + 236), T1 = y + 36, view = H1 - T1, Y = []; let Q = 0; L.forEach((q, i) => { if (q.head && q.head !== L[i - 1]?.head) Q += i ? 18 : 12; Y.push(Q); Q += lh; });
    const off = clamp(Y[L.indexOf(c)] - view / 2 + 12, 0, max(0, Q - view)), seen = v => v >= T1 - 1 && v + 9 <= H1 + 1; // a long list slides under the selected line
    L.forEach((q, i) => { const ly = round(T1 + 2 + Y[i] - off), on = q === c; if (q.head && q.head !== L[i - 1]?.head && seen(ly - 12)) { const g = L.filter(z => z.head === q.head); this.text(q.head, x + 10, ly - 12, INK.g); this.text(`${g.filter(z => z.on).length}/${g.length}`, x + 130, ly - 12, INK.g, 1, 1); } if (!seen(ly)) return; if (on) this.rect(x, ly + 3, 5, 1, INK.H); this.text(q.on ? this.short(q.n, 122) : 'not observed', x + 10, ly, on ? INK.H : q.on ? INK.h : INK.d); this.hit(x, ly - (lh - 8 >> 1), 134, lh, i); });
    if (Q > view) { const h = round(view * view / Q); this.rect(x + 137, T1, 1, view, INK.s); this.rect(x + 137, T1 + round((view - h) * off / (Q - view)), 1, h, INK.g); }
    this.hint(x, min(R.h - 12, y + 248), w, 'choose', true);
    const px = x + 146, pw = w - 146, py = y + 38, big = y => { this.ticks(px, py, pw, 78, INK.d, 5); return y; }; big();
    const mid = px + pw / 2, spr = (n, X) => { if (R.spr[n]) R.draw('ui', n, 0, X, py + 39); };
    // a small species is shown the way a slide shows it: many of them, at the size they have in the water
    const herd = (n, key) => { const f = R.spr[n]?.[0]; if (!f) return; const Q = R.spr[key]?.length >= 16 && f.h < 30 ? key : n, w = max(f.w, 8), h = max(f.h, 8), turn = Q !== n || R.spr[n].length >= 16, s = turn ? max(w, h) : 0; if (f.h > 38 || f.w > pw * .3) return spr(n, mid); const at = [[mid, py + 39]]; R.draw('ui', Q, 0, mid, py + 39); for (let i = 1; i < 46 && at.length < 16; i++) { const a = i * 2.4 + n.length, l = sqrt(i / 46), x = round(mid + Math.cos(a) * l * (pw / 2 - 10 - w / 2)), y = round(py + 39 + Math.sin(a) * l * (37 - h / 2)); if (at.some(([p, q]) => turn ? hypot(p - x, q - y) < s * 1.12 : abs(p - x) < w + 3 && abs(q - y) < h + 3)) continue; at.push([x, y]); R.draw('ui', Q, turn ? (at.length * 5) % 16 : 0, x, y, 1, 1, 1, 1, turn ? 0 : at.length & 1); } };
    if (!c.on) { this.text('No specimen', mid, py + 35, INK.g, 1, .5); this.para(c.combo ? 'Keep the right syntrophies alive at the same time.' : tab === 1 ? 'Host both partners at once, then divide.' : tab === 0 ? 'Meet it in the wild.' : tab === 2 ? 'Bring it into the field of view.' : c.k === 'seal' ? 'Something closes the way up. Grow, then push.' : c.act ? 'Brine and oxygen do not mix. Arrive fast.' : 'Climb.', px, py + 90, pw); }
    else if (tab === 0) { const S = SYM[c.k]; spr('pic_' + c.k, mid); let q = py + 88; this.text(S.latin, px, q, INK.g); this.text(S.verb.replace(/>/g, '→'), px, q + 13, COL[c.k]); q = this.para(S.does, px, q + 27, pw, INK.h); this.para(S.fact, px, q + 5, pw); this.text(save.hosted.includes(c.k) ? 'Hosted. Available as a first partner where it can live.' : 'Seen, never hosted.', px, min(R.h - 26, y + 234), INK.g); }
    else if (c.combo) { const S = COMBO[c.k], need = Array.isArray(S.needs) ? S.needs : [], P = [...new Set(need.flatMap(k => [SYN[k].a, SYN[k].b]))]; if (P.length) P.forEach((k, i) => R.draw('ui', 'card_' + k, 0, mid + (i - (P.length - 1) / 2) * 40 | 0, py + 39)); else this.text(`${S.needs} SYNTROPHIES`, mid, py + 35, INK.H, 1, .5); let q = py + 88; q = this.para(need.length ? need.map(k => SYN[k].name).join(' + ') : `Any ${S.needs} syntrophies at once`, px, q, pw, INK.g); q = this.para(S.desc, px, q + 4, pw, INK.h); this.para(S.fact, px, q + 5, pw); }
    else if (tab === 1) { const S = SYN[c.k]; spr('pic_' + S.a, mid - 44); spr('pic_' + S.b, mid + 44); this.rect(mid - 12, py + 39, 25, 1, INK.U); let q = py + 88; this.text(`${SYM[S.a].name} + ${SYM[S.b].name}`, px, q, INK.g); q = this.para(S.desc, px, q + 14, pw, INK.h); this.para(S.fact, px, q + 5, pw); }
    else if (tab === 2) {
      const o = c.o, n = R.spr['plate_' + o.k] ? 'plate_' + o.k : SPR[o.k] || o.k, web = MEAL[o.k], end = min(R.h - 14, y + 246); herd(n, o.k);
      this.text(o.n, px, py + 84, INK.H); this.text(ROLE[o.role][1], px + pw, py + 84, o.role === 'threat' ? INK.c : o.role === 'helps' ? INK.H : o.role === 'prey' ? INK.U : INK.g, 1, 1);
      // The food web, at the foot of the page. A species you have not met stays a number.
      const F = [['Eats', web.eats], ['Eaten by', web.by], ['Also in', o.at === 9 ? [] : o.home.slice(1).map(l => ({ g: STRATA[l].name, sure: 1 }))]].filter(q => q[1].length), fy = end - F.length * 11; F.forEach(([a, L], i) => { this.text(a, px, fy + i * 11, INK.g); this.text(this.some(L, pw - 48), px + 48, fy + i * 11, a === 'Eats' ? INK.U : INK.h); }); if (F.length) this.rect(px, fy - 5, pw, 1, INK.d);
      let q = py + 97; for (const [t, c] of [[o.does, INK.h], [o.fact, INK.g]]) { for (const l of this.wrap(t, pw)) { if (q + 8 > fy - (F.length ? 6 : 0)) break; this.text(l, px, q, c); q += 10; } q += 4; }
    }
    else if (c.k === 'seal') { this.text('TOO SMALL, NO WAY OUT', mid, py + 35, INK.H, 1, .5); const q = this.para('A plug closes every way up. Each cell you gain breaks a piece off it. When you are large enough, push up and it breaks.', px, py + 88, pw, INK.h); this.para('In some layers a large enemy keeps it shut. The tide can break it too.', px, q + 5, pw); }
    else if (c.act) { this.text('H2S + O2', mid, py + 35, INK.H, 1, .5); this.text('Dash into oxygen beside brine, and it ignites.', px, py + 88, INK.h); this.para('The blast burns everything near. The price is one scorched cell.', px, py + 102, pw); }
    else { const q = STRATA[c.i]; this.text('×' + q.mag, mid, py + 20, INK.H, 1, .5); if (q.opticsName) this.text(q.opticsName, mid, py + 33, INK.h, 1, .5); this.rect(mid - 20, py + 48, 41, 1, INK.h); this.text(q.bar.replace('um', 'µm'), mid, py + 52, INK.g, 1, .5); this.text(`${q.name}, ${q.age} ago`, px, py + 88, INK.h); this.para(q.note, px, py + 102, pw); }
  }

  // ---- the end: a phylogenetic tree of this run ---------------------------------------
  cause(s) { const k = s.run.killer, n = s.s.cells.length - 1; return `Killed by ${CAUSE[k] || k || 'the water'}. ${n > 0 ? `Your nucleus died, and the other ${n === 1 ? 'cell' : n + ' cells'} with it.` : 'Your nucleus was the last cell.'}`; }
  end(s, won, hist = [], better = false, items = [], sel = 0, peak = s.s.cells.length, grow = 1) {
    const R = this.R, W = R.w, w = min(440, W - 24), x = round((W - w) / 2), y = 10, K = won ? PAPER : INK; if (won) this.rect(0, 0, W, R.h, INK.H); else this.black();
    this.text(won ? 'YOU REACHED THE LIGHT' : 'EXTINCT', x, y, won ? K.H : INK.c); this.text(`${better ? 'best specimen so far.  ' : ''}Seed ${String(s.seed).padStart(6, '0')}`, x + w, y, K.g, 1, 1);
    this.text(won ? 'You let others in. Together you are something new.' : this.cause(s), x, y + 13, K.h);
    this.text(`${s.st.name}, ${s.st.age} ago.  ${peak} ${peak === 1 ? 'cell' : 'cells'} at most.  ${s.run.kills} lysed.  ${s.run.lost} lost.  ${floor(s.run.time / 3600)} min ${floor(s.run.time / 60) % 60} s`, x, y + 25, K.g);
    this.tree(s, hist, x, y + 44, w, R.h - 98, won, K, grow); if (grow < 1) return;
    const f = this.found.filter(q => q[0] === 'hosted' || q[0] === 'syn').map(q => q[0] === 'syn' ? SYN[q[1]]?.name : SYM[q[1]]?.name).filter(Boolean); const sp = this.found.filter(q => q[0] === 'org').length; if (sp) f.push(sp === 1 ? '1 animal' : `${sp} animals`); if (f.length) this.text(`New in the notebook: ${f.length > 3 ? `${f.slice(0, 2).join(', ')}, ${sp ? f[f.length - 1] : f[2]} and more` : f.join(', ')}`, x, R.h - 31, K.h);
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
  short(t, w) { t = t.replace('Candidatus ', ''); if (this.width(t) > w) t = t.replace(/^([A-Z])[a-z]+ (?=[a-z]+$)/, '$1. '); while (this.width(t) > w) t = t.slice(0, -1); return t; }
}
