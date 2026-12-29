// SYSTEMS TEAM: the whole game state and its rules. No browser code, no Math.random: a seed plus inputs replays exactly.
import { rng, hypot, clamp } from './px.js';
import { STRATA, SYM, SY, SYN, MUT, MODS, INKS, TIERS, ARMS, M, MT, MAXT, OWN, EATS, PREY, THREAT, STILL, BOSSY, BURST, BOSS, CARD, RX } from './data.js';
import * as FA from './fauna.js'; import * as SL from './seal.js'; import * as GEN from './gen.js';
import { generate, TW, TH, T, WW, WH, W, ROCK, SOFT, DET, SULF, FILM, ROOT, BONE, solid, sealed } from './gen.js';
import * as CO from './combo.js';
import { stepMatter, stepChem, stepLight, inFloc } from './matter.js';
export { TW, TH, WW, WH };
export const FW = TW >> 1, FH = TH >> 1, FN = FW * FH, MAXM = 7000, HC = 16, HW = WW / HC, HH = Math.ceil(WH / HC), MAXCELLS = 28;
const { max, min, sin, cos, floor, sqrt, abs, PI, atan2 } = Math, TAU = PI * 2;
const FAR = 380; // px above or below your nucleus. A landscape window is at most 375 px high, also where the camera stops at the edge of the world. Never sideways: a window can be as wide as the world
const WALL = Uint8Array.from({ length: 256 }, (_, t) => solid(t) ? t === FILM ? 17 : 1 : 0); // for blk(): solid tiles in the low four bits, biofilm in the high ones
const NOPE = 30000, AROUND = [0, 1, -1, FW, -FW];
// Balance numbers in one place. Rates are per tick (60 per second).
export const BAL = {
  base: .014, upkeep: .004, crowd: .0006, regen: .022, evolve: 1.3, copy: 1.12, link: 1.33, dormant: 900, oxBurn: 24, oxDmg: .012, oxLeak: .014, oxFloor: .5, choke: .22, lossInv: 45,
  growA: 62, growB: 8, growC: 1.5, eat: .1, sugar: .22, ferment: .5, burnE: 1.7, cost: 2.4, regrow: .5, tideAt: 80, tideV: .062, tideTop: 230, bossAt: 225, hpL: [1.1, 3.5, 6.5, 15, 19], hpBig: [1, 2.4, 4.2, 12, 13], bioL: [1, .5, .35, .35, .28], oldL: [1, 1, .9, .7, .55], castGap: [75, 70, 55, 45, 36], dmgL: .36, // hpL: small foes, hpBig: r > 4; oldL: share of the swarm for clostridia, phages, Didinium and amoebae
 
  spawn0: .8, spawn1: 1.15, spawn2: .32, eventAt: 45, eventGap: 50, filmJam: 5, filmReach: 60, lockWorm: 16, aim: 90, aimAgain: 55, lockNeedle: 30, lockAgain: 12, wormHp: 14000, titanHp: 50000, dashKeep: 8, bossHold: 120, scent: 1.12,
  sulfE: .8, whip: .06, lowOn: 5, lowOff: 14, lowRate: .22, lowDmg: .4, lowUp: .5, lowSwim: .8, pair: 1.35, shock: 600, holdSwap: 12, wormCalm: .5, snow: .8, rodMin: 130, hidR: 40, hidN: .5, gutMax: 40, sated: 4, engulf: .12, gutDrop: 1.5, spill: .25, meals: 3, crowdL: [1.1, 3, 2.9, 8.5, 4], biteL: [1, 1.7, 1.65, 2.35, 1.85], seep: .095, fedCost: .5, geneW: 1.1, start: .6,
};
const PAIRS = Object.values(SYN), partner = (a, b) => PAIRS.some(p => (p.a === a && p.b === b) || (p.a === b && p.b === a));
// Who feeds whom, straight from the metabolism table: the pool one guest fills and the other uses.
const INNER = ['en', 'sug', 'ox', 'co'], feeds = (a, b) => (a !== b && RX[a].out.find(p => INNER.includes(p) && RX[b].in.includes(p))) || null;
const DISC = []; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (i * i + j * j < 6) DISC.push(j * TW + i);
const SAVE_V = 2, KEEP = ['en', 'store', 'sug', 'ox', 'co', 'spd', 'pull', 'dig', 'mem', 'dashCd', 'dashDmg', 'dashT', 'crispr', 'ferm', 'pow', 'film'], POSITIVE = ['store', 'spd', 'mem', 'dashCd', 'dashDmg', 'dashT', 'ferm', 'pow', 'film'];
const CELL = ['r', 'hp', 'max', 'cd', 'fl', 'born', 'act', 'sd', 'hun', 'dorm', 'link', 'eff', 'lost', 'fuel', 'stab', 'burnt'], NOTE = ['lost', 'host', 'syn', 'copy', 'gene', 'evolve', 'mutation', 'release', 'stratum', 'boss'];

export class Sim {
  constructor(seed = 1, hooks = {}) {
    this.seed = seed; this.r = rng(seed); this.snd = hooks.snd || (() => {}); this.fx = hooks.fx || (() => {});
    const f = () => new Float32Array(MAXM), i16 = () => new Int16Array(MAXM);
    this.x = f(); this.y = f(); this.vx = f(); this.vy = f(); this.hp = f(); this.an = f(); this.sz = f();
    this.ty = new Uint8Array(MAXM); this.on = new Uint8Array(MAXM); this.gen = new Uint16Array(MAXM); this.fl = new Uint8Array(MAXM); this.tm = i16(); this.inf = i16(); this.pt = new Int32Array(MAXM);
    this.va = f(); this.vb = f(); this.vc = f(); this.hx = f(); this.hy = f(); this.stun = new Int32Array(MAXM); this.poi = i16(); this.mk = new Uint8Array(MAXM); this.mt = new Int32Array(MAXM); this.cp = this.cq = 0; this.comboSeen = new Set(); // state of the species in fauna.js; stun holds for every threat
    // Food web. gut: type id + 1 of the meal, gutT: ticks until it is digested, gutM: gutT when it was swallowed, gutB: its food value, fed: meals since the last young, tg + tgG: the prey it is after.
    this.rows = MT; this.gut = new Uint8Array(MAXM); this.gutT = i16(); this.gutM = i16(); this.gutB = f(); this.fed = new Uint8Array(MAXM); this.tg = new Int32Array(MAXM); this.tgG = new Uint16Array(MAXM);
    this.free = []; this.n = 0; this.alive = 0; this.foes = 0; this.cnt = new Int32Array(MAXT); this.mz = 13;
    this.hs = new Int32Array(HW * HH + 1); this.hq = new Int32Array(HW * HH); this.hi = new Int32Array(MAXM); this.hc = new Int32Array(MAXM);
    const F = () => new Float32Array(FN); this.o2 = F(); this.su = F(); this.sg = F(); this.lt = F(); this.lum = F(); this.tmp = F();
    this.block = new Uint8Array(FN); this.flow = new Int16Array(FN); this.q = new Int32Array(FN); this.film = new Int16Array(TW * TH);
    const each = v => Object.fromEntries(SY.map(k => [k, typeof v === 'function' ? v() : v]));
    this.run = { level: 0, div: 1, bio: 0, total: 0, kills: 0, time: 0, syn: new Set(), mut: {}, pow: each(1), lv: each(0), log: [], seen: new Set(), mods: [], lost: 0, taken: 0, chains: new Set(), without: null }; this.leaveOut([]);
    this.s = { cells: [], x: 0, y: 0, vx: 0, vy: 0, dx: 0, dy: -1, en: 30, store: 50, sug: 5, ox: 2, co: 5, spd: 1.22, pull: 30, dig: 1, mem: 1, dash: 0, dcd: 0, dashCd: 70, dashDmg: 8, dashT: 14, crispr: false, ferm: 1, pow: 1, film: 1, rel: 0, relK: null, relOk: true };
    this.in = { x: 0, y: 0, dash: false, film: false, swap: false, next: false }; this.events = []; this.over = false; this.pending = 0; this.regrow = []; this.owed = 0; this.hold = 0; this.overT = 0; this.tick = 0; this.acts = { dash: 0, film: 0, dig: 0 }; // what the player has done, for the tutorial
    this.fluxT = {}; this.flux = each(() => ({ n: 0, rate: 0, lim: null, idle: 0, starved: false })); this.env = { su: 0, lt: 0, o2: 0 }; this.links = [];
    this.addCell(null); this.addCell(null);
  }
  // Every run lacks three kinds of partner and at least two syntrophies. What you start with is never among them, nor is a producer: without one the later strata cannot be fed.
  leaveOut(start) {
    const r = rng(this.seed * 7 + 5), mix = a => a.map(k => [r(), k]).sort((p, q) => p[0] - q[0]).map(p => p[1]), sym = []; let arms = 0;
    for (const k of mix(['rhizo', 'hypha', ...ARMS])) { if (sym.length > 2 || start.includes(k) || (ARMS.includes(k) && arms > 1)) continue; if (ARMS.includes(k)) arms++; sym.push(k); }
    const syn = [], can = []; for (const k of mix(Object.keys(SYN))) (sym.includes(SYN[k].a) || sym.includes(SYN[k].b) ? syn : can).push(k); while (syn.length < 2 && can.length > 2) syn.push(can.pop()); this.run.without = { sym, syn };
  }
  allowed(k) { return !this.run.without.sym.includes(k); }
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = floor(this.r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // ---- body ----------------------------------------------------------------
  addCell(sym, x, y) {
    const s = this.s, a = this.r() * TAU, nuc = !s.cells.length, h = (nuc ? 60 : 30) * s.mem;
    const c = { x: x ?? s.x + cos(a) * 9, y: y ?? s.y + sin(a) * 9, vx: 0, vy: 0, r: nuc ? 8 : 6.6, hp: h, max: h, sym, cd: this.r.i(0, 40), fl: 0, born: 30, act: 0, sd: this.r() * 99, hun: 0, dorm: 0, link: 0, eff: .5, fed: 0, by: null, ran: -999, shock: 0 };
    s.cells.push(c); return c;
  }
  // Division: the new cell starts inside its parent and is pushed out towards the most open side over 36 ticks.
  bud(sym) {
    const cs = this.s.cells, mates = sym ? cs.filter(c => c.sym && (feeds(c.sym, sym) || feeds(sym, c.sym))) : [], poor = mates.filter(c => !(c.fed > 0)), from = poor.length ? poor : mates.length ? mates : cs, m = from[floor(this.r() * from.length)], a0 = this.r() * TAU; let best = -1, ba = a0;
    for (let k = 0; k < 8; k++) { const a = a0 + k / 8 * TAU, x = m.x + cos(a) * 12, y = m.y + sin(a) * 12; let v = this.sol(x, y) ? 0 : 20; if (v) for (const c of cs) if (c !== m) v = min(v, hypot(c.x - x, c.y - y)); if (v > best) { best = v; ba = a; } }
    const c = this.addCell(sym, m.x + cos(ba) * 2.5, m.y + sin(ba) * 2.5); c.vx = m.vx; c.vy = m.vy; c.born = 36; c.from = m; return c;
  }
  vacant(x, y) { let b, bd = 1e9; this.s.cells.forEach((c, i) => { if (!i || c.sym) return; const d = x === undefined ? 0 : hypot(c.x - x, c.y - y); if (d < bd) { bd = d; b = c; } }); return b; }
  count(k) { let n = 0; for (const c of this.s.cells) if (c.sym === k) n++; return n; }
  has(k) { return this.s.cells.some(c => c.sym === k); }
  syn(k) { if (!this.run.syn.has(k)) return false; const S = SYN[k]; return this.has(S.a) && this.has(S.b); }
  note(kind, k) { this.run.log.push({ t: this.run.time, l: this.run.level, kind, k }); }
  ev(k, x, y, d) { this.events.push({ k, x, y, d }); }
  // The guest that earns its place least: dormant first, then lowest recent activity.
  idlest(not, only) { let b = null, bv = 9; for (const c of this.s.cells) { if (!c.sym || c.sym === not || (only && c.sym !== only)) continue; const v = (c.dorm && !c.shock ? -1 : 0) + c.eff; if (v < bv) { bv = v; b = c; } } return b; }

  // ---- stratum -------------------------------------------------------------
  // Each stratum gets its own random stream, so a run can be continued from here exactly.
  startLevel(mods = [], key = floor(this.r() * 4294967296)) {
    if (!this.run.level && this.s.cells.some(c => c.sym && !this.allowed(c.sym))) this.leaveOut(this.s.cells.map(c => c.sym)); this.r = rng(key); this.entry = this.snapshot(mods, key); this.fluxT = {}; this.links = []; this.pace = {}; this.env = { su: 0, lt: 0, o2: 0 }; for (const k of SY) this.flux[k] = { n: 0, rate: 0, lim: null, idle: 0, starved: false };
    Object.assign(this.s, { rel: 0, relK: null, relOk: true, burn: false, low: false, held: 0, dq: 0, dx: 0, dy: -1 }); this.mz = 13; this.tmp.fill(0);
    const run = this.run, r = this.r, lv = run.level, S = STRATA[lv], s = this.s; run.mods = mods; this.st = S;
    this.w = generate(this.seed * 13 + lv * 101 + (mods.length ? mods[0].length : 0), S.id, mods); this.g = this.w.g; this.dirty = true; this.lt_ = 0; this.film.fill(0);
    this.on.fill(0); this.hc.fill(-1); this.hs.fill(0); this.free.length = 0; this.n = 0; this.alive = this.foes = 0; this.cnt.fill(0); this.veins = []; this.fa = {}; this.seal = null; this.acc = 0;
    this.morsels = []; this.shots = []; this.harps = []; this.clouds = []; this.hunters = []; this.threads = []; this.rings = []; this.wild = []; this.trade = null; this.event = null; CO.reset(this); this.nextEvent = BAL.eventAt * 60; this.castGap = BAL.castGap[lv];
    this.boss = null; this.hold = this.owed = 0; this.bossDone = !S.boss; this.hid = false; this.hide = 0; this.ready = false; this.forced = false; this.gate = 0; this.exitT = 0; this.exit = null; this.done = false;
    for (const f of [this.o2, this.su, this.sg, this.lum]) f.fill(0); this.tide = WH + 40; this.tideOn = false;
    const px = this.w.start.x * T, py = this.w.start.y * T; s.x = px; s.y = py; s.vx = s.vy = s.dash = s.dcd = s.rel = 0;
    s.cells.forEach((c, i) => { c.x = px + cos(i * 2.4) * sqrt(i) * 7; c.y = py + sin(i * 2.4) * sqrt(i) * 7; c.vx = c.vy = 0; c.hp = c.max; c.hun = c.dorm = 0; c.lost = c.fed = c.shock = 0; c.to = null; c.ran = -999; c.by = null; }); s.inv = 120; s.en = max(s.en, s.store * BAL.start); s.ox = min(s.ox, BAL.oxBurn / 2);
    const ex = this.shuffle(Object.keys(MODS)); this.exits = this.w.exits.map((e, i) => ({ x: e.x * T + 2, y: e.y * T - 20, mod: ex[i] })); SL.initSeal(this);
    this.blocks(); stepLight(this); for (let i = 0; i < 40; i++) stepChem(this); if (lv > 0 && lv < 4) this.gradient(); this.bfs();
    // wild partners: two within sight of the start, the rest spread upward
    const near = this.w.open.filter(p => { const d = hypot(p.x - this.w.start.x, p.y - this.w.start.y); return d > 14 && d < 44; });
    const avail = SY.filter(k => SYM[k].from <= lv && this.allowed(k)), fresh = this.shuffle(avail.filter(k => !this.has(k))), L = [], nw = 5 + lv + (mods.includes('diverse') ? 4 : 0);
    for (let i = 0; i < nw; i++) {
      const p = i < 2 && near.length ? r.pick(near) : this.w.spot(26, 46, L, 0, i < 4 ? .95 : .7); L.push(p);
      let k = i % 3 === 2 && s.cells.length > 2 ? r.pick(avail) : fresh.length ? fresh.pop() : r.pick(avail); if (lv === 0 && i === 0) { const q = this.has('sulfur') ? avail.find(a => ARMS.includes(a)) : 'sulfur'; if (avail.includes(q)) k = q; }
      // the water changes, so a producer that runs here is always near
      if (lv && (i === 0 || (i === 1 && lv === 2))) { const q = (lv === 2 ? [...STRATA[lv].runs, 'sulfur'] : STRATA[lv].runs).filter(a => avail.includes(a) && !L.some(p => p.k === a)); k = q.find(a => !this.has(a)) || q[0] || k; p.k = k; } this.addWild(p.x * T, p.y * T, k);
    }
    for (const q of this.w.sites || []) if (q.rare) this.addWild(q.x * T, q.y * T, r.pick(avail), { rare: 1 });
    const nr = 190 + (mods.includes('rich') ? 130 : 0); for (let i = 0; i < nr; i++) { const p = r.pick(this.w.open); this.spawn(M.rod, p.x * T, p.y * T); }
    const C = []; for (let i = 0; i < 4 + lv * 2; i++) { const p = this.w.spot(52, 34, C); C.push(p); this.spawn(M.cyst, p.x * T, p.y * T); }
    for (let i = 0; i < lv * 2; i++) { const p = this.w.spot(60, 20, C); this.spawn(M.amoeba, p.x * T, p.y * T); }
    FA.placeFauna(this);
    // Marine snow: a body that arrives smaller than it should finds more food sinking around the start.
    const miss = lv ? max(0, STRATA[lv - 1].need - s.cells.length - this.pending) : 0; if (near.length) for (let v = miss * this.need() * BAL.snow; v > 0; v -= 4) { const p = r.pick(near); this.drop(p.x * T, p.y * T, 4, 4); }
    this.note('stratum', S.id); this.ev('level', px, py);
  }
  addWild(x, y, k, o = {}) { const w = { x, y, k, t: 0, sd: this.r() * 99, vx: 0, vy: 0, ...o }; this.wild.push(w); return w; }
  tile(x, y) { x = x >> 2; y = y >> 2; return x < 0 || x >= TW || y >= TH ? ROCK : y < 0 ? W : this.g[y * TW + x]; }
  sol(x, y) { return solid(this.tile(x, y)); }
  // Only seal.js may change the plug in the way up (it sets sim.unseal).
  put(i, t) { if (sealed(this.g[i]) && !this.unseal) return; this.g[i] = t; this.dirty = true; this.blk((i % TW) >> 1, floor(i / TW) >> 1); }
  // block: 0 open, 1 terrain, 2 biofilm (stops water and light, but enemies path to it and chew through)
  blk(x, y) { const g = this.g, o = y * 2 * TW + x * 2, v = WALL[g[o]] + WALL[g[o + 1]] + WALL[g[o + TW]] + WALL[g[o + TW + 1]], n = v & 15; this.block[y * FW + x] = n > 2 ? n - (v >> 4) > 2 ? 1 : 2 : 0; }
  blocks() { for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) this.blk(x, y); }
  fi(x, y) { return clamp(y >> 3, 0, FH - 1) * FW + clamp(x >> 3, 0, FW - 1); }
  bfs(out = this.flow, tx = this.s.x, ty = this.s.y, lim = 9999) {
    out.fill(NOPE); const q = this.q, b = this.block, s = this.fi(tx, ty); out[s] = 0; q[0] = s; let e = 1;
    for (let k = 0; k < e; k++) {
      const c = q[k], d = out[c] + 1, x = c % FW; if (d > lim) break;
      if (x > 0 && out[c - 1] === NOPE && b[c - 1] !== 1) { out[c - 1] = d; q[e++] = c - 1; }
      if (x < FW - 1 && out[c + 1] === NOPE && b[c + 1] !== 1) { out[c + 1] = d; q[e++] = c + 1; }
      if (c >= FW && out[c - FW] === NOPE && b[c - FW] !== 1) { out[c - FW] = d; q[e++] = c - FW; }
      if (c < FN - FW && out[c + FW] === NOPE && b[c + FW] !== 1) { out[c + FW] = d; q[e++] = c + FW; }
    }
  }

  // ---- checkpoints: the state on entering a stratum, as plain JSON ----------
  snapshot(mods, key) {
    const { syn, seen, chains, mods: _, ...run } = this.run, body = {}; for (const k of KEEP) body[k] = this.s[k];
    return JSON.stringify({ v: SAVE_V, seed: this.seed, key, mods, tick: this.tick, pending: this.pending, run: { ...run, syn: [...syn], seen: [...seen], chains: [...chains] }, body, cells: this.s.cells.map(c => Object.fromEntries(CELL.map(k => [k, c[k] ?? 0]).concat([['sym', c.sym]]))) });
  }
  export() { return this.entry ? JSON.parse(this.entry) : null; }
  // A sim at the start of that stratum, or null when the data cannot be trusted.
  static restore(data, hooks) {
    try {
      const d = JSON.parse(JSON.stringify(data)), num = (v, a = 0, b = 1e9) => typeof v === 'number' && v >= a && v <= b, int = (v, a, b) => num(v, a, b) && Number.isInteger(v), all = (l, f) => Array.isArray(l) && l.every(f), sym = k => Object.hasOwn(SYM, k), R = d.run, B = d.body;
      if (d.v !== SAVE_V || !Number.isInteger(d.seed) || !int(d.key, 0, 4294967295) || !all(d.mods, k => Object.hasOwn(MODS, k)) || d.mods.length > 6 || !int(d.tick) || !int(d.pending, 0, 99)) return null;
      if (!int(R.level, 0, STRATA.length - 1) || !['div', 'kills', 'time', 'lost', 'taken'].every(k => int(R[k])) || !num(R.bio) || !num(R.total) || !all(R.syn, k => Object.hasOwn(SYN, k)) || !all(R.seen, sym) || !all(R.chains, k => typeof k === 'string' && k.split('>').length === 2 && k.split('>').every(sym)) || !all(R.without.sym, sym) || !all(R.without.syn, k => Object.hasOwn(SYN, k))) return null;
      if (!SY.every(k => num(R.pow[k], 1, 1e6) && int(R.lv[k], 0, 5)) || !Object.entries(R.mut).every(([k, n]) => Object.hasOwn(MUT, k) && int(n, 1, MUT[k].max))) return null;
      if (!all(R.log, e => num(e.t) && int(e.l, 0, STRATA.length - 1) && NOTE.includes(e.kind) && (e.k == null || [SYM, SYN, MUT, BOSS].some(o => Object.hasOwn(o, e.k)) || STRATA.some(q => q.id === e.k)))) return null;
      if (!KEEP.every(k => k === 'crispr' ? typeof B[k] === 'boolean' : num(B[k], POSITIVE.includes(k) ? 1e-3 : 0, 1e6)) || B.en > B.store) return null;
      if (!all(d.cells, c => (c.sym === null || sym(c.sym)) && CELL.every(k => num(c[k], k === 'cd' ? -1e3 : 0)) && c.max > 0 && c.hp > 0 && c.hp <= c.max * 1.001 && c.r > 0) || !d.cells.length || d.cells.length > MAXCELLS || d.cells[0].sym) return null;
      const m = new Sim(d.seed, hooks); m.tick = d.tick; m.pending = d.pending; for (const k of ['level', 'div', 'kills', 'time', 'lost', 'bio', 'total', 'mut', 'log', 'taken', 'without']) m.run[k] = R[k]; m.run.chains = new Set(R.chains);
      for (const k of SY) { m.run.pow[k] = R.pow[k]; m.run.lv[k] = R.lv[k]; } m.run.syn = new Set(R.syn); m.run.seen = new Set(R.seen); for (const k of KEEP) m.s[k] = B[k];
      m.s.cells = d.cells.map(c => { const q = { x: 0, y: 0, vx: 0, vy: 0, sym: c.sym }; for (const k of CELL) q[k] = c[k]; return q; }); m.startLevel(d.mods, d.key); return m;
    } catch { return null; }
  }

  // Inside a clump of debris: after half a second hunters beyond BAL.hidR lose you. Most of the body has to be covered. A dash gives you away.
  cover() {
    const s = this.s, C = s.cells; let n = 0; if (s.dash <= 0 && inFloc(this, s.x, s.y)) for (const c of C) if (inFloc(this, c.x, c.y)) n++;
    this.hide = n >= C.length * BAL.hidN && n ? this.hide + 1 : 0; if (this.hide === 3) this.snd('floc', s.x); this.hid = this.hide > 2;
  }

  // ---- organisms -----------------------------------------------------------
  spawn(t, x, y) {
    let i; if (this.free.length) i = this.free.pop(); else if (this.n < MAXM) i = this.n++; else return -1;
    this.on[i] = 1; this.alive++; this.foes += THREAT[t]; this.cnt[t]++; this.va[i] = this.vb[i] = this.stun[i] = this.poi[i] = this.mk[i] = this.mt[i] = 0; this.vc[i] = this.tg[i] = -1; this.gut[i] = this.gutT[i] = this.gutB[i] = this.fed[i] = 0; this.hx[i] = x; this.hy[i] = y; this.ty[i] = t; this.x[i] = x; this.y[i] = y; this.vx[i] = this.vy[i] = 0; this.an[i] = this.r() * TAU; this.fl[i] = 0; this.inf[i] = 0;
    this.tm[i] = this.r.i(0, 60); this.sz[i] = MT[t].r; this.pt[i] = 0; this.hc[i] = -1; this.hp[i] = this.maxHp(t); return i;
  }
  maxHp(t) { return MT[t].hp * (THREAT[t] ? (MT[t].r > 4 ? BAL.hpBig : BAL.hpL)[this.run.level] : 1); }
  remove(i) { if (!this.on[i]) return; this.on[i] = 0; this.gen[i]++; this.alive--; this.foes -= THREAT[this.ty[i]]; this.cnt[this.ty[i]]--; this.free.push(i); }
  hit(i, d, kx = 0, ky = 0, own = true) {
    if (!this.on[i]) return false; const t = this.ty[i]; if (own) d *= this.s.pow;
    if (t >= OWN) { d = FA.hitFauna(this, i, d, kx, ky, own); if (!(d > 0) || !this.on[i]) return false; }
    if (BOSSY[t]) {
      const b = this.boss; if (!b) return false; d *= b.vul || 1; b.hp -= d; b.lost = (b.lost || 0) + d; this.fl[i] = 5; this.snd('bosshit', this.x[i]);
      if (b.lost > b.max * .02) { b.lost = 0; this.drop(this.x[i], this.y[i], 6, 4); } if (b.hp <= 0) this.bossDie(); return false;
    }
    this.hp[i] -= d; if (this.fl[i] < 3) this.fl[i] = 5; if (!STILL[t] && t !== M.amoeba) { this.vx[i] += kx; this.vy[i] += ky; }
    if (this.hp[i] <= 0) { this.kill(i); return true; } this.snd('hit', this.x[i]); return false;
  }
  drop(x, y, b, e) {
    const m = this.morsels, r = this.r; if (m.length > 1100) { const q = m[floor(r() * m.length)]; q.b += b; q.e += e; return; }
    const n = b > 4 ? 6 : 1; for (let k = 0; k < n; k++) m.push({ x: x + (n > 1 ? r.r(-7, 7) : 0), y: y + (n > 1 ? r.r(-7, 7) : 0), vx: r.r(-.5, .5), vy: r.r(-.5, .5), b: b / n, e: e / n, t: 0 });
  }
  kill(i) {
    const t = this.ty[i], D = MT[t], x = this.x[i], y = this.y[i], inf = this.inf[i], r = this.r; if (t >= OWN) FA.dieFauna(this, i); const meal = this.meal(i), was = this.gut[i] - 1, poi = this.poi[i], mk = this.mt[i] > this.tick ? this.mk[i] : 0, vx = this.vx[i], vy = this.vy[i]; this.remove(i); this.run.kills++;
    this.drop(x, y, D.bio * (THREAT[t] ? BAL.bioL[this.run.level] : 1) * (this.run.mods.includes('bloom') ? 1.35 : 1) + meal * BAL.gutDrop, D.e + meal * BAL.gutDrop); if (meal > .5) { this.fx('spill', x, y, D.r, { meal: was, v: meal }); this.snd('spill::' + Math.round(D.r * 2), x); } const by = THREAT[t] ? CO.death(this, t, x, y, this.cp, poi, mk, this.cq) : 0; if (PREY[t]) this.fx('pop', x, y, t); else this.fx('die', x, y, D.r, { type: t, by: by ? INKS[by - 1] : null, kx: vx, ky: vy }); this.snd(t === M.cyst ? 'cyst' : 'pop::' + D.r * 2, x);
    if (inf) for (let k = this.cnt[M.phage] > 1500 ? 0 : BURST[t]; k > 0; k--) this.spawn(M.phage, x + r.r(-5, 5), y + r.r(-5, 5));
    if (t === M.cyst) { this.ev('cyst', x, y); for (let k = 0; k < 5; k++) this.spawn(M.rod, x + r.r(-9, 9), y + r.r(-9, 9)); }
  }
  // ---- the food web: who eats whom stands in the rows (eats: [keys]) ----------
  eats(i, j) { return EATS[this.ty[i] * MAXT + this.ty[j]] === 1; }
  full(i) { return this.gutT[i] > 0; }
  meal(i) { return this.gutT[i] > 0 ? this.gutB[i] * this.gutT[i] / this.gutM[i] : 0; } // food value still in its gut
  larder(t) { let n = 0; for (let j = 0; j < MAXT; j++) if (EATS[t * MAXT + j]) n += this.cnt[j]; return n; } // how much prey lives here for type t
  // The nearest prey in sight, or -1. Looks around once in 16 ticks and remembers, so it may be called every tick. An animal with a real meal in it (worth 2 or more) does not hunt.
  hunt(i, R = 70) {
    if (this.gutT[i] > 0 && this.meal(i) >= 2) return -1; let j = this.tg[i]; if (j >= 0 && (!this.on[j] || this.gen[j] !== this.tgG[i])) j = this.tg[i] = -1; return (this.tick + i) % 16 ? j : this.scan(i, R);
  }
  // Functions with a closure stay out of organisms() and other long loops: one captured variable puts all of them on the heap, for every organism in every tick.
  scan(i, R) {
    const { hs, hi, on, ty, x: X, y: Y, sz } = this, o = ty[i] * MAXT, x = X[i], y = Y[i], q = R + this.mz, x0 = max(0, (x - q) >> 4), x1 = min(HW - 1, (x + q) >> 4), y1 = min(HH - 1, (y + q) >> 4); let j = -1, bd = 1e9; // near() written out: 100 calls of a function per look cost more than the look
    for (let c = max(0, (y - q) >> 4); c <= y1; c++) for (let k = hs[c * HW + x0], e = hs[c * HW + x1 + 1]; k < e; k++) { const m = hi[k]; if (!EATS[o + ty[m]] || !on[m] || m === i) continue; const dx = X[m] - x, dy = Y[m] - y, d = dx * dx + dy * dy, r = R + sz[m]; if (d < bd && d < r * r) { bd = d; j = m; } }
    if (j >= 0 && !this.los(x, y, this.x[j], this.y[j])) j = -1; this.tg[i] = j; if (j >= 0) this.tgG[i] = this.gen[j]; return j;
  }
  // i swallows j whole. T: ticks to digest it. An infected meal infects the eater. Close to you, a quarter of it is spilled as crumbs.
  eat(i, j, T = 0) {
    if (i === j || !this.on[i] || !this.on[j] || BOSSY[this.ty[j]]) return false; const t = this.ty[j], D = MT[t], b = D.bio * (THREAT[t] ? BAL.bioL[this.run.level] : 1), had = this.meal(i), x = this.x[j], y = this.y[j], top = this.maxHp(this.ty[i]);
    if (!had || b >= had * .5) this.gut[i] = t + 1; this.gutB[i] = min(BAL.gutMax, had + b); this.gutM[i] = this.gutT[i] = T || clamp(180 + D.bio * 60, 200, 900); if (this.fed[i] < 250) this.fed[i]++; this.tg[i] = -1;
    if (this.inf[j] && !this.inf[i] && BURST[this.ty[i]]) this.infect(i); if (t >= OWN) FA.dieFauna(this, j, true); this.remove(j); if (this.hp[i] < top) this.hp[i] = min(top, this.hp[i] + top * .1);
    if (abs(x - this.s.x) < 260 && abs(y - this.s.y) < 180) { this.fx('pop', x, y, t); if (D.bio >= 1) { this.drop(x, y, b * BAL.spill, D.e * BAL.spill); this.snd('gulp::' + Math.round(D.r * 2), x); } } return true;
  }
  // The meal is gone. Well fed animals with a row field breed: n multiply, up to n alive.
  digest(i) {
    this.gut[i] = this.gutB[i] = 0; const t = this.ty[i], n = MT[t].breed || 0; if (!n || this.fed[i] < BAL.meals || this.cnt[t] >= n || (THREAT[t] && this.hostile() >= this.cap())) return; this.fed[i] = 0;
    const a = this.an[i] + TAU / 4, d = MT[t].r + 2, x = this.x[i] + cos(a) * d, y = this.y[i] + sin(a) * d; if (this.sol(x, y)) return; const j = this.spawn(t, x, y); if (j >= 0) this.an[j] = this.an[i];
  }
  hash() {
    const s = this.hs, n = this.n, q = this.hq; s.fill(0); let mz = 8;
    for (let i = 0; i < n; i++) { if (!this.on[i]) { this.hc[i] = -1; continue; } if (this.sz[i] > mz) mz = this.sz[i]; const c = clamp(this.y[i] >> 4, 0, HH - 1) * HW + clamp(this.x[i] >> 4, 0, HW - 1); this.hc[i] = c; s[c + 1]++; }
    this.mz = mz + 4; for (let c = 0; c < HW * HH; c++) s[c + 1] += s[c]; q.set(s.subarray(0, HW * HH)); for (let i = 0; i < n; i++) if (this.hc[i] >= 0) this.hi[q[this.hc[i]]++] = i;
  }
  near(x, y, r, fn) {
    const q = r + this.mz, x0 = max(0, (x - q) >> 4), x1 = min(HW - 1, (x + q) >> 4), y0 = max(0, (y - q) >> 4), y1 = min(HH - 1, (y + q) >> 4); if (x1 < 0 || y1 < 0 || x0 >= HW) return;
    const { hs, hi, on, x: X, y: Y, sz } = this; for (let j = y0; j <= y1; j++) for (let k = hs[j * HW + x0], e = hs[j * HW + x1 + 1]; k < e; k++) { const i = hi[k]; if (!on[i]) continue; const dx = X[i] - x, dy = Y[i] - y, R = r + sz[i]; if (dx * dx + dy * dy < R * R && fn(i, dx, dy) === false) return; }
  }
  // A clear line. Loose debris hides what is behind it once the line has crossed three tiles of it.
  los(x0, y0, x1, y1) { const d = hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 4); let f = 0; for (let k = 1; k < n; k++) { const t = this.tile(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n); if ((solid(t) && t !== FILM) || (t === GEN.FLOC && ++f > 2)) return false; } return true; }
  target(x, y, r, not = -1) { let b = -1, bd = 1e9; const L = typeof not === 'object' ? not : null; this.near(x, y, r, (i, dx, dy) => { if (!THREAT[this.ty[i]] || i === not || (L && L.includes(i))) return; const d = dx * dx + dy * dy; if (d < bd * .8 && this.los(x, y, this.x[i], this.y[i])) { bd = d; b = i; } }); return b; }
  organisms() {
    // The arrays of the living as local names: they are made once, in the constructor, and so no call in this loop can replace one.
    const { x: Px, y: Py, vx: Vx, vy: Vy, an: An, ty: Ty, on: On, fl: Fl, tm: Tm, inf: Inf, poi: Poi, gutT: Gt, stun: St, sz: Sz, hs: Hs, hi: Hi, hc: Hc, o2: O2 } = this;
    const s = this.s, r = this.r, k = this.tick, B = this.block, F = this.flow, cells = s.cells, spdL = 1 + this.run.level * .05, rich = this.run.mods.includes('rich') ? 140 : 0;
    let bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9; for (const c of cells) { bx0 = min(bx0, c.x); bx1 = max(bx1, c.x); by0 = min(by0, c.y); by1 = max(by1, c.y); } bx0 -= 30; bx1 += 30; by0 -= 30; by1 += 30;
    const far = i => { const X = Px[i], Y = Py[i]; return X < bx0 || X > bx1 || Y < by0 || Y > by1; }; // from your whole body: nearly all of them
    // The far world is sleepy: beyond every window an organism lives every second tick, so at half speed. Bosses, the infected and the poisoned never sleep.
    const py = s.y, asleep = (i, t) => (Py[i] < py - FAR || Py[i] > py + FAR) && !BOSSY[t] && !Inf[i] && !(Poi[i] > 0);
    for (let i = 0; i < this.n; i++) {
      if (!On[i]) continue; const t = Ty[i], D = MT[t]; if ((k + i) & 1 && asleep(i, t)) continue; if (Fl[i]) Fl[i]--;
      if (BOSSY[t]) { if (!far(i)) this.touch(i, D.dmg, 34); continue; }
      if (Tm[i] > 0) Tm[i]--; let x = Px[i], y = Py[i], vx = Vx[i], vy = Vy[i]; const c = this.fi(x, y);
      if (Inf[i] && --Inf[i] <= 1) { Inf[i] = 1; this.kill(i); continue; }
      if (Poi[i] > 0 && --Poi[i] % 15 === 0 && CO.strike(this, i, CO.CB.poisonD[max(0, this.inkT[1] - 1)] * this.run.pow.kappa, 0, 0, 0, 2)) continue;
      if (Gt[i] > 0 && --Gt[i] === 0) this.digest(i);
      if (t >= OWN) { FA.stepFauna(this, i); continue; }
      const held = St[i] > k && !STILL[t]; if (held) { vx *= .88; vy *= .88; }
      else if (t === M.rod) {
        if ((k + i) % 34 === 0) { An[i] += r.r(-1.3, 1.3); const g = this.sg; if (g[c + 1] - g[c - 1] > .01) An[i] *= .6; if (g[c] > .16 && this.cnt[0] < 300 + rich && r() < .035) this.spawn(M.rod, x + 2, y); }
        vx = (vx + cos(An[i]) * .012) * .95; vy = (vy + sin(An[i]) * .012) * .95;
      } else if (t === M.cyst) {
        if (F[c] < 60 && Tm[i] <= 0) { Tm[i] = max(70, 210 - this.run.level * 24); if (this.hostile() < this.cap()) { for (let q = 0; q < 2 + (this.run.level >> 1); q++) this.spawn(M.clost, x + r.r(-6, 6), y + r.r(-6, 6)); Fl[i] = 3; } }
        if (!far(i)) this.touch(i, D.dmg, 40); continue;
      } else {
        let sp = D.sp * spdL * (Inf[i] ? .7 : 1), ax = 0, ay = 0; const f = this.hid && hypot(s.x - x, s.y - y) > BAL.hidR ? NOPE : F[c], eater = t === M.amoeba || t === M.ciliate, sated = eater && Gt[i] > 0 && this.meal(i) > BAL.sated; let j = eater && !sated ? this.hunt(i, 80) : -1; if (j >= 0 && f * 8 < hypot(Px[j] - x, Py[j] - y)) j = -1; // hungry: whatever is nearest, you or its prey
        if (sated && f > 3) { sp *= .3; if ((k + i) % 40 === 0) An[i] += r.r(-1, 1); ax = cos(An[i]); ay = sin(An[i]); }
        else if (j >= 0) { ax = Px[j] - x; ay = Py[j] - y; if (t === M.ciliate) { sp *= 1.8; if (ax * ax + ay * ay < 130) this.eat(i, j); } }
        else if (f < 9) { this.nearBody(x, y); ax = this.nx - x; ay = this.ny - y; }
        else if (f < (t === M.phage ? 34 : t === M.amoeba ? 40 : 120)) {
          let bd = f; const cx = c % FW;
          for (let j = -1; j < 2; j++) for (let q = -1; q < 2; q++) { if (cx + q < 0 || cx + q >= FW) continue; const m = c + j * FW + q; if (m < 0 || m >= FN) continue; if (j && q && (B[c + q] || B[c + j * FW])) continue; if (F[m] < bd) { bd = F[m]; ax = q; ay = j; } }
          if (f < 26 && t !== M.amoeba) { ax += sin(i * 1.7) * .35; ay += cos(i * 2.3) * .35; }
        } else { if ((k + i) % 40 === 0) An[i] = r() * TAU; ax = cos(An[i]); ay = sin(An[i]); sp *= .4; }
        const d = hypot(ax, ay) || 1; ax /= d; ay /= d;
        if (t === M.clost && O2[c] > .22 && (k + i) % 18 === 0 && this.hit(i, 1 + O2[c] * 3, 0, 0, false)) continue;
        if (t === M.phage) { ax += r.r(-.8, .8); ay += r.r(-.8, .8); if ((k + i) % 60 === 0 && this.lt[c] > .8 && this.hit(i, .9, 0, 0, false)) continue; }
        if (t === M.ciliate) {
          if (Tm[i] <= 0 && f < 12 && d < 92) Tm[i] = 130; // 26 ticks coiled (telegraph), then 18 ticks of charge
          if (Tm[i] > 104) sp *= -.25; else if (Tm[i] > 86) { sp *= 4.6; if (k % 3 === 0) this.ram(i, x, y, vx * .5, vy * .5); if (!On[i]) continue; }
        }
        if (t === M.amoeba && (k + i) % 6 === 0) this.engulf(i, x, y);
        if (t === M.phage && (k + i) % 10 === 0) { this.enter(i, x, y); if (!On[i]) continue; }
        vx += (ax * sp - vx) * .13; vy += (ay * sp - vy) * .13; if (t !== M.phage || k % 3 === 0) An[i] = atan2(vy, vx);
        const hc = Hc[i]; if ((k + i) % 2 === 0 && hc >= 0) { const a = Hs[hc], n = min(Hs[hc + 1] - a, 60); if (n > 1) for (let q = 0; q < 4; q++) { const j = Hi[a + ((i * 7 + k + q * 5) % n)]; if (j === i || !On[j] || PREY[Ty[j]]) continue; const dx = x - Px[j], dy = y - Py[j], dd = dx * dx + dy * dy, m = Sz[i] + Sz[j]; if (dd < m * m) { const f2 = .3 / (sqrt(dd) + .5); vx += dx * f2; vy += dy * f2; } } }
      }
      if (vx * vx + vy * vy > 11) { const m = hypot(vx, vy); if (m > 3.4) { vx *= 3.4 / m; vy *= 3.4 / m; } } // 3.4 squared is 11.56: slow bodies need no root
      const nx = x + vx, ny = y + vy; let tt = this.tile(nx, y), free = true; if (!solid(tt)) x = nx; else { free = false; vx *= -.3; if (tt === FILM) this.chew(nx, y, D.dmg || 0, i); else if (t === M.rod) An[i] += 2; }
      tt = this.tile(x, ny); if (!solid(tt)) y = ny; else { free = false; vy *= -.3; if (tt === FILM) this.chew(x, ny, D.dmg || 0, i); else if (t === M.rod) An[i] -= 2; }
      if (!free && solid(this.tile(x, y))) { x += r.r(-3, 3); y += r.r(-3, 3); }
      Px[i] = clamp(x, 8, WW - 8); Py[i] = clamp(y, 8, WH - 8); Vx[i] = vx; Vy[i] = vy; if (t !== M.rod && !held && !far(i)) this.touch(i, D.dmg, t === M.clost ? 45 : 60);
    }
  }
  // a charging ciliate, a feeding amoeba, a phage that finds a host
  ram(i, x, y, kx, ky) { this.near(x, y, 3, j => { if (j !== i && this.ty[j] !== M.ciliate && !STILL[this.ty[j]]) this.hit(j, 9, kx, ky, false); }); }
  engulf(i, x, y) { const t = this.ty[i]; this.near(x, y, 4, j => { const q = this.ty[j]; if ((q !== M.clost && EATS[t * MAXT + q]) || (q === M.clost && this.r() < BAL.engulf)) { if (this.inf[j] && !this.inf[i]) this.inf[i] = 400; this.eat(i, j); this.hp[i] = min(this.hp[i] + 3, max(this.hp[i], this.maxHp(t) * 1.6)); this.sz[i] = min(17, this.sz[i] + .12); } }); }
  enter(i, x, y) { this.near(x, y, 2, j => { const q = this.ty[j]; if (BURST[q] && !this.inf[j] && this.on[i]) { this.infect(j); this.remove(i); return false; } }); }
  infect(j) { const r = MT[this.ty[j]].r; this.inf[j] = r > 10 ? 400 : r > 6 ? 240 : 130; }
  chew(x, y, d, who = -1) { if (!d) return; if (who >= 0 && this.run.mut.slime && this.stun[who] < this.tick - 60) this.stun[who] = this.tick + 60 * this.run.mut.slime; const i = (y >> 2) * TW + (x >> 2); if ((this.film[i] -= d) <= 0) this.put(i, W); }
  nearBody(x, y) { let bd = 1e9; for (const c of this.s.cells) { const d = (c.x - x) ** 2 + (c.y - y) ** 2; if (d < bd) { bd = d; this.nx = c.x; this.ny = c.y; } } }
  touch(i, dmg, cd) {
    const x = this.x[i], y = this.y[i], s = this.s, t = this.ty[i], big = BOSSY[t];
    for (const c of s.cells) {
      const dx = c.x - x, dy = c.y - y, R = c.r + this.sz[i]; if (dx * dx + dy * dy >= R * R) continue; const d = hypot(dx, dy) || 1;
      if (s.dash > 0) { CO.strike(this, i, s.dashDmg * (MT[t].r < 4 ? 2 : .35), this.cb.p, -dx / d * 2.4, -dy / d * 2.4); return; }
      if (t === M.phage) { if (FA.guard(this, i)) return; this.remove(i); this.hurt(c, dmg * (1 + this.run.level * BAL.dmgL) * BAL.biteL[this.run.level] * (s.crispr ? .35 : 1), 'phage', x, y); if (s.crispr) { let q = 0; this.near(x, y, 60, j => { if (THREAT[this.ty[j]] && BURST[this.ty[j]] && !this.inf[j]) { this.infect(j); if (++q > 2) return false; } }); } this.snd('phage', x); this.fx('inject', x, y); return; }
      if (big) { c.vx += dx / d * .8; c.vy += dy / d * .8; }
      if (this.pt[i] > this.tick) return; this.pt[i] = this.tick + cd; this.hurt(c, dmg * (1 + this.run.level * BAL.dmgL) * BAL.biteL[this.run.level], big ? this.boss?.k : MT[t].n, x, y); if (!big) { this.vx[i] -= dx / d * 1.6; this.vy[i] -= dy / d * 1.6; } return;
    }
  }
  hurt(c, d, by, hx, hy) {
    const s = this.s; if (this.god || this.hold || s.inv > 0 || this.over || this.done || !s.cells.includes(c)) return; if (c === s.cells[0] && s.cells.length > 1) d *= .3;
    c.hp -= d; c.fl = 6; if (hx !== undefined) { const q = hypot(hx - c.x, hy - c.y) || 1; c.hx = (hx - c.x) / q; c.hy = (hy - c.y) / q; } this.hurtBy = by; this.ev('hurt', c.x, c.y); this.snd('hurt', c.x); const sh = this.run.mut.membrane; if (sh && this.cb.shove <= this.tick && hx !== undefined) { this.cb.shove = this.tick + 30; CO.boom(this, c.x, c.y, CO.CB.shove[sh], 4 * sh, 0, 0, sh > 2 ? 1 : 0, 1, 1, { kick: 4, car: 'whip' }); } if (c.hp > 0) return;
    if (c === s.cells[0]) { if (FA.spare(this, c)) return; this.over = true; this.run.killer = by; this.fx('celldie', c.x, c.y); this.snd('gameover', c.x); this.ev('dead', c.x, c.y); return; }
    for (const k in SYN) if (c.sym && this.syn(k) && (SYN[k].a === c.sym || SYN[k].b === c.sym)) { const o = SYN[k].a === c.sym ? SYN[k].b : SYN[k].a; let q = null, bd = 1e9; for (const e of s.cells) { const d = hypot(e.x - c.x, e.y - c.y); if (e.sym === o && !e.shock && d < bd) { bd = d; q = e; } } if (q) { q.shock = BAL.shock; q.dorm = 1; this.ev('shock', q.x, q.y, o); } }
    s.cells.splice(s.cells.indexOf(c), 1); this.run.lost++; this.fx('celldie', c.x, c.y); this.snd('celllost', c.x); this.ev('celllost', c.x, c.y, c.sym); s.inv = BAL.lossInv; this.note('lost', c.sym);
    if (c.sym) this.addWild(c.x, c.y, c.sym, { vx: this.r.r(-1, 1), vy: this.r.r(-1, 1), stray: 1 }); if (by === 'phage' && !s.crispr) for (let k = 0; k < 4; k++) this.spawn(M.phage, c.x + this.r.r(-5, 5), c.y + this.r.r(-5, 5));
  }
  hostile() { return this.foes; } // threats only: neutral animals and helpers never take their place
  crowd() { return BAL.crowdL[this.run.level] * (this.boss?.k === 'worm' ? BAL.wormCalm : 1); } // small life keeps away from a hunting nematode
  cap() { const l = this.run.level; return this.crowd() * (130 + l * 210 + (this.boss ? 80 : 0) + (this.tideOn ? 200 + l * 260 : 0)); }
  spawner() {
    const l = this.run.level, sec = this.lt_ / 60, r = this.r, bloom = this.run.mods.includes('bloom');
    this.acc += (l === 0 ? min(1, sec / 50) : 1) * this.crowd() * BAL.oldL[l] * (BAL.spawn0 + l * BAL.spawn1 + l * l * BAL.spawn2) * (1 + sec / 130) / 60; let guard = 0;
    while (this.acc > 1 && guard++ < 30) {
      this.acc--; if (this.hostile() > this.cap() * BAL.oldL[l]) continue; const c = floor(r() * FN), f = this.flow[c]; if (f < 30 || f > 95 || this.block[c]) { this.acc += .82; continue; }
      const x = (c % FW) * 8 + 4, y = floor(c / FW) * 8 + 4, q = r(); if (bloom && r() < .3) for (let k = 0; k < 3; k++) this.spawn(M.phage, x + r.r(-3, 3), y + r.r(-3, 3)); // on top of the hosts they breed in
      if (l > 1 && q < .012 + l * .004) this.spawn(M.amoeba, x, y); else if (l > 0 && q < (l > 2 ? .045 : .05 + l * .015)) this.spawn(M.ciliate, x, y);
      else if (q < .3 && (l > 0 || sec > 80)) for (let k = 0; k < 3; k++) this.spawn(M.phage, x + r.r(-3, 3), y + r.r(-3, 3)); else for (let k = 0; k < 2; k++) this.spawn(M.clost, x + r.r(-3, 3), y + r.r(-3, 3));
    }
    // The bottom of the food web never runs dry: when bacteria get scarce, new ones drift in out of sight.
    if (this.tick % 20 === 0 && this.cnt[M.rod] < BAL.rodMin) for (let k = 0; k < 6; k++) { const c = floor(r() * FN), f = this.flow[c]; if (f < 24 || f > 140 || this.block[c]) continue; this.spawn(M.rod, (c % FW) * 8 + 4, floor(c / FW) * 8 + 4); break; }
    FA.castFauna(this);
    // the phage tide: infected water climbing from below. It never stops, so no stratum can stall.
    if (sec > BAL.tideAt && !this.tideOn && !this.done) { this.tideOn = true; this.snd('tide'); this.ev('tide', this.s.x, this.s.y); }
    if (!this.tideOn) return; const still = this.run.mods.includes('still') ? .55 : 1;
    if (this.tide > -40) this.tide -= (BAL.tideV + l * .004) * still * (this.tide - this.s.y > 520 ? 2.2 : 1) * (this.boss ? min(1.6, .35 + max(0, this.boss.t / 60 - 90) / 100) : 1); // slow at first in a boss fight, then faster: no stalemates
    if (this.hostile() < this.cap()) for (let k = 0; k < 1 + l * .7; k++) { const x = r.r(12, WW - 12), y = this.tide + r.r(4, 90); if (y < WH - 12 && y > 8 && abs(x - this.s.x) < 340 && !this.sol(x, y) && r() < .28) this.spawn(M.phage, x, y); }
    if (this.tick % 24 === 0) for (const c of [...this.s.cells]) if (c.y > this.tide + 6) this.hurt(c, 3.4, 'tide', c.x, c.y + 9);
  }
  // ---- events in the water: warned, then active --------------------------------
  // Sulfide seeps up from below, light falls in from above: low down the sulfur oxidiser works, higher up the cyanobacterium.
  gradient() { for (let y = 0; y < FH; y++) { const v = BAL.seep * clamp((y / FH - .3) / .3, 0, 1); if (v) for (let c = y * FW; c < (y + 1) * FW; c++) if (!this.block[c] && this.su[c] < v) this.su[c] = v; } }
  water() {
    const r = this.r, L = this.st.ev; if (!L || this.done) return;
    if (!this.event) { if (this.lt_ < this.nextEvent || this.boss) return; const k = r.pick(L); let x = this.s.x, y = this.s.y; if (k === 'bloom') { let p = null; for (let q = 0; q < 60; q++) { const o = r.pick(this.w.open), f = this.flow[this.fi(o.x * T, o.y * T)]; if (f > 16 && f < 55 && o.y * T < this.tide - 120) { p = o; break; } } if (!p) return; x = p.x * T; y = p.y * T; } this.event = { k, t: 0, warn: 210, T: 210 + { plume: 600, oxic: 480, bloom: 420, epidemic: 60 }[k], x, y }; this.ev('event', x, y, k); this.snd('event', x); return; }
    const e = this.event; if (++e.t < e.warn) return; if (e.t >= e.T) { this.event = null; this.nextEvent = this.lt_ + (BAL.eventGap + r() * 25) * 60; return; }
    if (e.k === 'plume') { if (this.tick % 4 === 0) for (const v of this.w.vents) { const c = this.fi(v.x * T, v.y * T - 8); for (let j = -3; j < 3; j++) for (let i = -3; i <= 3; i++) { const m = c + j * FW + i; if (m > 0 && m < FN && !this.block[m]) this.su[m] = min(1, this.su[m] + .25); } } }
    else if (e.k === 'oxic') { for (let i = 0; i < 700; i++) { const c = floor(r() * FN); if (!this.block[c]) this.o2[c] = min(1, this.o2[c] + .35); } this.s.ox = min(30, this.s.ox + .09); }
    else if (e.k === 'bloom') { if (e.t % 6 === 0) this.spawn(M.rod, e.x + r.r(-26, 26), e.y + r.r(-26, 26)); if (e.t === e.warn) for (let i = 0; i < 26; i++) this.drop(e.x + r.r(-24, 24), e.y + r.r(-24, 24), .6, 1); if (e.t === e.warn + 150) for (let i = 0; i < 1 + this.run.level; i++) this.spawn(this.run.level ? M.ciliate : M.clost, e.x + r.r(-20, 20), e.y + r.r(-20, 20)); }
    else if (e.k === 'epidemic' && e.t === e.warn) for (let i = 0; i < this.n; i++) if (this.on[i] && THREAT[this.ty[i]] && BURST[this.ty[i]] && !this.inf[i] && r() < .45) this.infect(i);
  }

  // ---- you -----------------------------------------------------------------
  player() {
    const s = this.s, I = this.in, cs = s.cells, n = cs.length; let ix = I.x, iy = I.y, m = hypot(ix, iy); if (m > 1) { ix /= m; iy /= m; m = 1; } if (m > .35) { s.dx = ix / m; s.dy = iy / m; }
    if (s.inv > 0) s.inv--; if (s.dcd > 0 && --s.dcd <= 0) this.ev('dashready', s.x, s.y); const sp = s.spd * (1 + min(.5, this.count('spiro') * .09)) * (this.done ? 0 : 1) * (s.low ? BAL.lowSwim : 1);
    // A press a little too early is kept for a few ticks. A refused one is told once.
    if (I.dash && !s.dq && !this.done) { if (s.dcd > BAL.dashKeep) this.ev('nodash', s.x, s.y, 'wait'); else if (s.en <= 3 && s.dcd <= 0) this.ev('nodash', s.x, s.y, 'energy'); else s.dq = BAL.dashKeep + 1; }
    if (s.dq && --s.dq === 0 && !(s.dcd <= 0 && s.en > 3)) this.ev('nodash', s.x, s.y, s.en <= 3 ? 'energy' : 'wait'); else if (s.dq && s.dcd <= 0 && s.en > 3 && !this.done) { s.dq = 0; s.dash = s.dashT; s.dcd = s.dashCd; s.en -= 3; this.acts.dash++; this.snd('dash'); this.fx('jet', s.x, s.y); } I.dash = false;
    ix *= sp; iy *= sp; if (s.dash > 0) { s.dash--; ix = s.dx * 4; iy = s.dy * 4; m = 1; }
    const recoil = .3 * m; // at rest the nucleus is not pushed around by its own cells, so the body stays put
    for (let a = 0; a < n; a++) {
      const c = cs[a]; if (c.fl) c.fl--; if (c.born && !--c.born) c.from = null; if (c.act) c.act--; const k = s.dash > 0 ? .4 : .16; c.vx += (ix * (a ? .93 : 1) - c.vx) * k; c.vy += (iy * (a ? .93 : 1) - c.vy) * k;
      if (c.to && s.dash <= 0) { const dx = c.to.x - c.x, dy = c.to.y - c.y, d = hypot(dx, dy) || 1; c.vx += dx / d * .06; c.vy += dy / d * .06; }
      if (a) { // cohesion; a cell cut off by terrain is drawn back through the body after 1.5 s
        const dx = cs[0].x - c.x, dy = cs[0].y - c.y, d = hypot(dx, dy) || 1, f = min(1.6, d * .011); c.vx += dx / d * f * .5; c.vy += dy / d * f * .5;
        c.lost = d > 24 + sqrt(n) * 9 ? (c.lost || 0) + 1 : 0; if (d > 130 || c.lost > 90) { c.x = cs[0].x + dx / d; c.y = cs[0].y + dy / d; c.vx = cs[0].vx; c.vy = cs[0].vy; c.lost = 0; }
      }
      for (let b = a + 1; b < n; b++) { const e = cs[b], dx = e.x - c.x, dy = e.y - c.y, q = max(c.from ? c.born : 0, e.from ? e.born : 0), R0 = (c.r + e.r) * .9, R = q ? 3 + (R0 - 3) * (1 - q / 36) : R0, dd = dx * dx + dy * dy; if (dd < R * R) { const d = sqrt(dd) || .1, f = (R - d) * .13; c.vx -= dx / d * f * (a ? 1 : recoil); c.vy -= dy / d * f * (a ? 1 : recoil); e.vx += dx / d * f; e.vy += dy / d * f; } }
      if (!s.low && c.hp < c.max) c.hp = min(c.max, c.hp + BAL.regen * s.mem);
    }
    for (const c of cs) { c.x += c.vx; c.y += c.vy; this.collide(c); } s.x = cs[0].x; s.y = cs[0].y; s.vx = cs[0].vx; s.vy = cs[0].vy; if (this.done) return;
    if (I.film && s.en > 1.5 && this.tick % 4 === 0 && !this.walled()) {
      const R = 10 + sqrt(n) * 6.2, half = max(4, Math.round(sqrt(n) * 1.6)), bx = s.x - s.dx * R, by = s.y - s.dy * R; let p = 0;
      for (let w = -half; w <= half; w++) for (let q = 0; q < 2; q++) { const x = bx - s.dy * w * 4 - s.dx * q * 3, y = by + s.dx * w * 4 - s.dy * q * 3, i = (y >> 2) * TW + (x >> 2); if (x < 16 || y < 48 || x > WW - 16 || y > WH - 16 || (this.g[i] !== W && (this.g[i] < 8 || solid(this.g[i]))) || cs.some(c => hypot(c.x - x, c.y - y) < c.r + 3)) continue; this.put(i, FILM); this.film[i] = 1600 / s.film; p++; }
      if (p) { s.en -= p * .16 * s.film; this.acts.film++; this.snd('secrete', bx); }
    }
    this.near(s.x, s.y, 12 + sqrt(n) * 9, i => { if (this.ty[i] !== M.rod) return; for (const c of cs) if (hypot(c.x - this.x[i], c.y - this.y[i]) < c.r + 4) { this.remove(i); this.feed(MT[0].bio, MT[0].e, this.x[i], this.y[i]); return; } });
    const M_ = this.morsels, pull = s.pull + sqrt(n) * 8; let w = 0;
    for (const q of M_) {
      q.t++; const dx = s.x - q.x, dy = s.y - q.y, d = hypot(dx, dy) || 1;
      if (q.got || (d < pull && q.t > 10)) { q.got = 1; const v = min(5.5, 1 + (q.v = (q.v || 0) + .14)); q.x += dx / d * v; q.y += dy / d * v; if (d < 9) { this.feed(q.b, q.e, q.x, q.y); continue; } }
      else { if (this.sol(q.x + q.vx, q.y)) q.vx *= -.4; else q.x += q.vx; if (this.sol(q.x, q.y + q.vy)) q.vy = 0; else q.y += q.vy; q.vx *= .93; q.vy = q.vy * .93 + .004; if (q.t > 2400) continue; } M_[w++] = q;
    } M_.length = w;
  }
  // Is there already a wall close behind the body? Then holding costs nothing until it is broken or left behind.
  walled() {
    const s = this.s, n = s.cells.length, R = 10 + sqrt(n) * 6.2, half = max(4, Math.round(sqrt(n) * 1.6)); let ok = 0;
    for (let w = -half; w <= half; w++) for (let q = R - 4; q < R + BAL.filmReach; q += 3) if (this.tile(s.x - s.dx * q - s.dy * w * 4, s.y - s.dy * q + s.dx * w * 4) === FILM) { ok++; break; }
    return ok >= (half * 2 + 1) * .85;
  }
  collide(c) {
    const s = this.s, r = c.r;
    for (let pass = 0; pass < 2; pass++) {
      const x0 = (c.x - r) >> 2, x1 = (c.x + r) >> 2, y0 = (c.y - r) >> 2, y1 = (c.y + r) >> 2;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        if (y < 0) continue; const out = x < 0 || x >= TW || y >= TH, i = y * TW + x, t = out ? ROCK : this.g[i]; if (t === W || t === FILM || (t > 7 && !solid(t))) continue;
        const qx = clamp(c.x, x * 4, x * 4 + 4), qy = clamp(c.y, y * 4, y * 4 + 4), dx = c.x - qx, dy = c.y - qy, d = hypot(dx, dy); if (d >= r) continue;
        if (t === DET) { if (d < r - 1) { this.put(i, W); this.feed(.8, 1, x * 4, y * 4); } continue; }
        const p = t === SOFT || t === SULF ? .035 * s.dig + (s.dash > 0 ? .3 : 0) : t === ROOT ? .01 * s.dig : t === ROCK && s.dig > 1 ? .006 * (s.dig - 1) + (s.dash > 0 ? .02 : 0) : 0;
        if (p && !out && x > 1 && x < TW - 2 && y > 9 && y < TH - 2 && this.r() < p) { this.digTile(i, x, y, .16); continue; }
        if (d > .01) { const q = (r - d) * .55; c.x += dx / d * q; c.y += dy / d * q; c.vx *= .96; c.vy *= .96; } else { c.x += (s.x - c.x) * .1 + this.r.r(-.5, .5); c.y += (s.y - c.y) * .1 - .4; }
      }
    }
    c.x = clamp(c.x, 14, WW - 14); c.y = clamp(c.y, 12, WH - 14);
  }
  digTile(i, x, y, b) { const t = this.g[i]; this.put(i, W); if (this.syn('wood')) b *= 3; this.feed(b, t === SULF ? .6 : .15, x * 4, y * 4, true); if (t === SULF) this.su[(y >> 1) * FW + (x >> 1)] = 1; this.fx('crumb', x * 4 + 2, y * 4 + 2, t); this.acts.dig++; this.snd('dig', x * 4); if (this.syn('wood')) for (const c of this.s.cells) c.hp = min(c.max, c.hp + .25); }
  feed(b, e, x, y, quiet) { const s = this.s, run = this.run; run.bio += b; run.total += b; s.en = min(s.store, s.en + e * BAL.eat * s.ferm); s.sug = min(30, s.sug + e * BAL.sugar); if (!quiet) this.snd('eat', x); while (run.bio >= this.need()) { run.bio -= this.need(); run.div++; this.owe(); } }
  // One division to give out. While a boss is dying it waits.
  owe() { if (this.hold) this.owed++; else { this.pending++; this.ev('divide', this.s.x, this.s.y); } }
  // Cost of the next division. Lost cells are cheaper to replace, so one bad fight does not end a run.
  need() { const d = this.run.div, l = d - max(0, d - (this.s.cells.length - 2)) * BAL.regrow; return Math.round(BAL.growA + l * BAL.growB + l * l * BAL.growC); }

  // ---- metabolism: the heart of the game -------------------------------------
  // did: how hard this guest worked just now, 0..1. lim: the pool it is waiting for.
  mark(c, did, lim = null) {
    const k = c.sym, F = this.flux[k]; F.rate += (did - F.rate) * .12; F.lim = did > .25 ? null : lim;
    if (did > .25 && c.fed > 0 && c.by && !this.run.chains.has(c.by + '>' + k)) { this.run.chains.add(c.by + '>' + k); this.ev('chain', c.x, c.y, { a: c.by, b: k, pool: feeds(c.by, k) }); } c.eff += (did - c.eff) * .06; if (did > 0) { this.fluxT[k] = this.tick; c.hun = 0; if (c.dorm) c.dorm = 0; }
  }
  // Fed but without a target: awake and waiting.
  rest(c) { const F = this.flux[c.sym]; c.hun = c.dorm = 0; if (F.lim === 'en' && !this.s.low) F.lim = null; }
  earn(v) { const s = this.s; s.en = min(s.store, s.en + v); }
  metabolism() {
    const s = this.s, run = this.run, k = this.tick, loop = this.syn('loop') ? 1.6 : 1, vig = s.low ? BAL.lowDmg : 1, lit = this.syn('lantern') ? .3 : 0, r = this.r; let guests = 0;
    if (k % 15 === 0) this.census(); const f0 = this.fi(s.x, s.y); this.env.su += (this.su[f0] - this.env.su) * .1; this.env.lt += (max(this.lt[f0], this.lum[f0]) - this.env.lt) * .1; this.env.o2 += (this.o2[f0] - this.env.o2) * .1;
    s.co = min(20, s.co + .01); if (k % 20 === 0 && s.sug > .3 && s.en < s.store) { s.sug -= .3; s.co = min(20, s.co + .1); this.earn(BAL.ferment * s.ferm); } // your own cell ferments: slow and wasteful
    for (let a = 1; a < s.cells.length; a++) {
      const c = s.cells[a], y = c.sym; if (!y) continue; if (c.shock) { if (--c.shock) continue; c.dorm = c.hun = 0; } if (!c.dorm) { guests++; if (++c.hun > BAL.dormant) { c.dorm = 1; this.ev('dormant', c.x, c.y, y); } }
      const arm = ARMS.includes(y); c.cd -= (c.link ? BAL.link : 1) * (this.pace[y] || 1) * (arm && s.low ? BAL.lowRate : 1); if (c.cd > 0) continue; const pw = run.pow[y] * (arm ? vig : 1), pm = pw * s.pow, fed = c.fed > 0, price = BAL.cost * (fed ? BAL.fedCost : 1), spare = c.cd, f = this.fi(c.x, c.y); // pw for damage (hit applies s.pow), pm for everything else
      switch (y) {
        case 'sulfur': {
          c.cd = 18; const h = this.su[f], l = 1.2 * h / (h + .12); if (h > .02) { this.su[f] *= .94; s.sug = min(30, s.sug + l * pm); this.earn(l * BAL.sulfE * pm); c.act = 14; c.ran = k; }
          this.mark(c, h > .02 ? min(1, l) : 0, 'su'); if (h > .03 && s.sug > .5 && this.syn('cable')) { s.sug -= .5; this.earn(BAL.burnE * .8 * s.pow); } break; }
        case 'cyano': {
          c.cd = 20 / loop; const I = max(this.lt[f], this.lum[f] * .2, lit), l = 1.2 * I / (I + .15), ok = I > .02 && s.co > .4; if (ok) { s.co -= .4; s.sug = min(30, s.sug + l * 1.1 * pm); s.ox = min(30, s.ox + l * .75 * pm); for (const q of AROUND) if (f + q > 0 && f + q < FN) this.o2[f + q] = min(1, this.o2[f + q] + .2 * l * pm); c.act = 14; c.ran = k; }
          this.mark(c, ok ? min(1, l) : 0, I > .02 ? 'co' : 'lt'); break; }
        case 'aerobe': {
          c.cd = 16 / loop; if (s.ox < 2 && this.o2[f] > .08) { this.o2[f] *= .8; s.ox += .8; } else if (s.ox > BAL.oxBurn - 4) s.ox -= 1; // a respiring partner mops up what would burn you
          const choke = this.su[f] > BAL.choke && !this.syn('cable') ? .5 : 1;
          if (s.sug > .5 && s.ox > .5) { s.sug -= .5; s.ox -= .5; s.co = min(20, s.co + .5); this.earn(BAL.burnE * pm * choke); c.act = 12; c.ran = k; this.mark(c, choke, 'su'); }
          else if (s.sug > 1) { s.sug -= .3; this.earn(.45 * pm); this.mark(c, .2, 'ox'); } else this.mark(c, 0, s.sug > .5 ? 'ox' : 'sug'); break; }
        case 'cnido': {
          if (s.en < .7) { c.cd = 10; this.mark(c, 0, 'en'); break; } const i = this.target(c.x, c.y, 128); if (i < 0) { c.cd = 7; this.rest(c); break; }
          const dx = this.x[i] - c.x, dy = this.y[i] - c.y, d = hypot(dx, dy) || 1; const T_ = this.tier.cnido, ink = CO.pay(this), ink2 = CO.pay2(this, ink), one = (ux, uy) => { if (this.harps.length < CO.CB.maxHarps) this.harps.push({ x: c.x, y: c.y, vx: ux * 6, vy: uy * 6, t: 0, d: 7.6 * pw, p: 2 + run.lv.cnido, ox: c.x, oy: c.y, hit: [], fed, tier: T_, pay: ink, pay2: ink2, ink: ink ? INKS[ink - 1] : null, j: CO.CB.jumps[T_] }); }, fire = (ux, uy) => { one(ux, uy); if (T_) for (const a of [-CO.CB.fan, CO.CB.fan]) one(ux * cos(a) - uy * sin(a), uy * cos(a) + ux * sin(a)); }; fire(dx / d, dy / d);
          if (fed) { const j = this.target(c.x, c.y, 128, i), ex = j < 0 ? 0 : this.x[j] - c.x, ey = j < 0 ? 0 : this.y[j] - c.y, e = hypot(ex, ey); if (e) fire(ex / e, ey / e); else fire((dx * .98 - dy * .2) / d, (dy * .98 + dx * .2) / d); } s.en -= .55 * price; c.cd = 30; c.act = 8; this.snd('harpoon:' + (ink ? INKS[ink - 1] : '') + ':' + T_, c.x); this.mark(c, 1); break; }
        case 'spiro': {
          c.cd = 11; let n = 0; if (s.en < .3) { this.mark(c, 0, 'en'); break; } const T_ = this.tier.spiro, ink = CO.pay(this); let wx = 0, wy = 0; const wr = (fed ? 27 : 17) + run.lv.spiro * 2 + (T_ ? 17 : 0); this.near(c.x, c.y, wr, (i, dx, dy) => { if (!THREAT[this.ty[i]] || n > (fed ? 14 : 7)) return; n++; const d = hypot(dx, dy) || 1; wx = dx; wy = dy; CO.strike(this, i, 3.7 * pw, ink, dx / d * 1.5, dy / d * 1.5); });
          this.rest(c); if (n) { s.en -= BAL.whip * price; c.act = 9; this.snd('whip:' + (ink ? INKS[ink - 1] : '') + ':' + T_, c.x); if (T_ && this.tick % 3 === 0) this.fx('blow', c.x, c.y, wr + c.r, { car: 'whip', ink: ink ? INKS[ink - 1] : null, tier: 1, T: 8, a: atan2(wy, wx), arc: 2 }); this.mark(c, 1); } break; }
        case 'vibrio': {
          for (let j = -4; j <= 4; j++) for (let q = -4; q <= 4; q++) { const m = f + j * FW + q; if (m > 0 && m < FN) this.lum[m] = max(this.lum[m], .5 * (1 - hypot(j, q) / 5.5)); }
          c.fuel = (c.fuel || 0) + 1; c.cd = 12; if (s.en < 2.4) { this.mark(c, 0, 'en'); break; } this.rest(c); if (c.fuel < (this.cb.sea ? 5 : 9)) break; const T_ = this.cb.sea ? 3 : this.tier.vibrio, all = T_ > 1 ? s.cells.filter(e => e.sym === 'vibrio' && !e.dorm && !e.shock) : [c], R = (54 + run.lv.vibrio * 7) * (fed ? 1.4 : 1) + CO.CB.flashR[T_], foe = i => THREAT[this.ty[i]]; let any = 0; this.near(c.x, c.y, R, i => { if (foe(i)) { any = 1; return false; } }); if (!any) break;
          for (const e of all) { e.fuel = 0; e.act = 16; } s.en -= 1.8 * price * min(3, sqrt(all.length)); const D_ = 10 * pw * CO.CB.flashD[T_] * sqrt(all.length), ink2 = this.cb.holo ? CO.pay2(this, 2) : CO.pay(this) % 7; if (!T_) CO.area(this, c.x, c.y, R, D_, 2, { kick: .8, p2: ink2 === 2 ? 0 : ink2, thru: true });
          for (let j = -7; j <= 7; j++) for (let q = -7; q <= 7; q++) { const m = f + j * FW + q; if (m > 0 && m < FN && hypot(j, q) < 7) this.lum[m] = 1; } const g_ = CO.ring(this, T_ > 1 ? s.x : c.x, T_ > 1 ? s.y : c.y, R, D_, 2, T_, { fed, p2: ink2 === 2 ? 0 : ink2 }); this.snd('flash:lit:' + g_, c.x); this.mark(c, 1);
          if (this.syn('quorum')) this.hunters.forEach((h, q) => { if (q < 16) CO.boom(this, h.x, h.y, 30, 6 * run.pow.bdello * vig, h.p || 2, 0, 1, 2, 2 + q, { car: 'hunter' }); }); break; }
        case 'kappa': {
          if (s.en < 2) { c.cd = 20; this.mark(c, 0, 'en'); break; } const i = this.target(c.x, c.y, 78); if (i < 0) { c.cd = 14; this.rest(c); break; }
          s.en -= 1.5 * price; { const T_ = this.tier.kappa, q = CO.pay(this); this.cloud((this.x[i] + c.x) / 2, (this.y[i] + c.y) / 2, 2.6 * pw, (27 + run.lv.kappa * 3) * (fed ? 1.4 : 1) + CO.CB.cloudR[T_], (fed ? 210 : 150) + T_ * 50, fed, T_, q === 1 ? 0 : q); } c.cd = 112; c.act = 16; this.mark(c, 1); break; }
        case 'rhizo': {
          c.cd = 50; if (s.en < 3) { this.mark(c, 0, 'en'); break; } const hurt = s.cells.reduce((m, q) => q.hp / q.max < m.hp / m.max ? q : m); if (hurt.hp < hurt.max) {
            // Three beats are saved up and arrive as one pulse. What one cell cannot use goes to the next, so nothing is lost.
            s.en -= .7; c.act = 12; const m = 1 + (fed || this.tier.rhizo ? 1 + this.tier.rhizo : 0); c.bank = (c.bank || 0) + 5 * pm * min(m, s.cells.filter(e => e.hp < e.max).length);
            if ((c.beat = (c.beat || 0) + 1) > 2) { c.beat = 0; const H = s.cells.filter(e => e.hp < e.max).sort((a, b) => a.hp / a.max - b.hp / b.max), part = c.bank / min(m, H.length); for (const cap of [part, 1e9]) H.forEach((q, i) => { if (c.bank <= 0 || (cap === part && i >= m)) return; const v = min(cap, c.bank, q.max - q.hp); if (v <= 0) return; q.hp += v; c.bank -= v; if (q.mended !== this.tick) { q.mended = this.tick; this.fx('blow', q.x, q.y, i ? 24 : min(66, 28 + Math.sqrt(s.cells.length) * 6 + 5 * this.tier.rhizo), { car: 'flash', ink: 'gro', tier: 1, T: 22, heal: true }); } }); c.bank = 0; } }
          this.feed(.35 * pm * (1 + run.level * .3), 0, c.x, c.y, true); this.mark(c, hurt.hp < hurt.max ? 1 : .5); break; }
        case 'hypha': {
          c.cd = this.tier.hypha > 1 ? 12 : 24; const R = 6 + run.lv.hypha, cx = c.x >> 2, cy = c.y >> 2, soft = t => t === SOFT || t === SULF, digs = t => soft(t) || t === ROCK || t === BONE; let bi = -1, bd = 99, bx, by, did = 0;
          for (let q = 0; q < 26; q++) { const x = cx + r.i(-R, R) + Math.round(s.dx * 3), y = cy + r.i(-R, R) + Math.round(s.dy * 3); if (x < 3 || y < 11 || x > TW - 4 || y > TH - 4) continue; const i = y * TW + x, t = this.g[i]; if (!digs(t)) continue; const d = hypot(x - cx, y - cy) + (soft(t) ? 0 : 3); if (d < bd) { bd = d; bi = i; bx = x; by = y; } }
          if (bi >= 0) { did = .7; for (const o of DISC) { const q = bi + o, x = q % TW, y = floor(q / TW); if (y > 9 && y < TH - 3 && x > 2 && x < TW - 3 && digs(this.g[q])) this.digTile(q, x, y, .08 * pm); } this.threads.push({ x0: c.x, y0: c.y, x1: bx * 4 + 2, y1: by * 4 + 2, t: 16, sd: r() * 99, tier: this.tier.hypha, ink: 'gro' }); c.act = 12; }
          this.near(c.x, c.y, 24, i => { if (THREAT[this.ty[i]]) { did = 1; this.threads.push({ x0: c.x, y0: c.y, x1: this.x[i], y1: this.y[i], t: 9, sd: r() * 99 }); CO.strike(this, i, 2.4 * pw, CO.pay(this)); return false; } }); this.mark(c, did, 'rock'); break; }
        case 'bdello': {
          c.cd = 34 / (1 + this.tier.bdello * .5); if (this.hunters.length >= this.brood()) { if (s.en > 1.2) this.rest(c); break; } if (s.en <= 1.2) { this.mark(c, 0, 'en'); break; }
          s.en -= .5 * price; this.hunters.push({ x: c.x, y: c.y, vx: r.r(-1, 1), vy: r.r(-1, 1), tg: -1, tn: 0, hp: fed ? 9 : 5, fed, sd: r() * 99, an: 0, cd: 0, ...this.ink_() }); c.act = 9; this.mark(c, 1); break; }
      }
      c.cd += spare; // carry the fraction over, so 60% faster means 60%
    }
    s.en = clamp(s.en + BAL.base - guests * (BAL.upkeep + guests * BAL.crowd) * (s.low ? BAL.lowUp : 1), 0, s.store);
    // Out of energy: defenders fire slowly and weakly, and nothing heals, until the store has recovered a little.
    if (!s.low && s.en < BAL.lowOn) { s.low = true; this.ev('low', s.x, s.y); } else if (s.low && s.en > BAL.lowOff) { s.low = false; this.ev('lowend', s.x, s.y); }
    if (s.ox > BAL.oxBurn) s.ox -= BAL.oxLeak * (1 + s.ox - BAL.oxBurn); // the excess leaks away; only a steady source keeps it burning
    s.burn = s.ox > BAL.oxBurn + .6; if (s.burn) // below that, repair keeps up
      for (const c of s.cells) if (c.hp > c.max * BAL.oxFloor) c.hp -= BAL.oxDmg * c.max * .1 * (s.ox - BAL.oxBurn);
    this.weapons();
  }
  // Four times a second: who touches whom, and how many guests of each kind are awake.
  census() {
    const cs = this.s.cells, s = this.s, k = this.tick, run = t => k - t < 60; for (const k of SY) { const F = this.flux[k]; F.n = F.idle = 0; F.rate *= .97; } this.links.length = 0; CO.count(this);
    this.pace = {}; for (const q in SYN) if (q !== 'loop' && this.syn(q)) this.pace[SYN[q].a] = this.pace[SYN[q].b] = BAL.pair;
    for (const c of cs) { c.link = 0; c.fed = max(0, c.fed - 15); if (c.sym) { const F = this.flux[c.sym]; F.n++; if (c.dorm && !c.shock) F.idle++; } }
    for (let a = 1; a < cs.length; a++) for (let b = a + 1; b < cs.length; b++) {
      const c = cs[a], e = cs[b]; if (!c.sym || !e.sym || c.sym === e.sym || c.shock || e.shock || hypot(c.x - e.x, c.y - e.y) >= c.r + e.r + 2) continue; const pair = partner(c.sym, e.sym); let L = null; if (pair) c.link = e.link = 1;
      for (const [p, q] of [[c, e], [e, c]]) { const pool = feeds(p.sym, q.sym); if (!pool || !run(p.ran) || (s.low && pool === 'en')) continue; q.fed = 30; q.by = p.sym; if (!L) { L = [p, q]; L.pool = pool; } }
      if (!L && pair) { L = [c, e]; L.pool = null; } if (L) this.links.push(L);
    }
    // adhesion: a guest that could be fed creeps towards the nearest producer that runs and has room beside it
    for (const c of cs) { c.to = null; if (!c.sym || c.fed > 0 || c.shock) continue; let bd = 1e9; for (const e of cs) if (e.sym && !e.shock && run(e.ran) && feeds(e.sym, c.sym)) { const d = hypot(e.x - c.x, e.y - c.y); if (d < bd) { bd = d; c.to = e; } } }
    for (const k of SY) { const F = this.flux[k]; F.starved = F.n > 0 && (RX[k].in[0] === 'en' ? s.low : F.idle === F.n || (!!F.lim && F.rate < .15)); if (s.low && RX[k].in[0] === 'en') F.lim = 'en'; }
  }
  brood() { return min(CO.CB.maxHunters, floor(this.count('bdello') * (4 + this.run.lv.bdello) * CO.CB.hold[this.tier.bdello] * (this.syn('mixo') ? 2 : 1))); }
  ink_() { const p = CO.pay(this); return { p, ink: p ? INKS[p - 1] : null, tier: this.tier.bdello }; }
  tierInfo(k, extra = 0) { return CO.tierInfo(this, k, TIERS[k], extra); } // { tier, score, now: { name, desc }, next: { tier, at, left, name, desc } or null }
  weapons() {
    const s = this.s, run = this.run, k = this.tick, H = this.hunters, hs = this.syn('mixo') ? 2.9 : 2.2; for (let q = H.length - 1; q >= 0; q--) if (H[q].life && --H[q].life <= 0) H.splice(q, 1); if (k % 30 === 0 && H.length > this.brood() * 1.5) H.shift(); // hunters do not outlive their host for long
    for (let q = H.length - 1; q >= 0; q--) {
      const h = H[q], ring = 30 + sqrt(s.cells.length) * 7 + (H.length > 14 ? q % 4 * 15 : 0); if (h.cd) h.cd--; const live = () => h.tg >= 0 && this.on[h.tg] && this.gen[h.tg] === h.tn; if ((!live() || (k + q) % 49 === 0) && (k + q) % 7 === 0) { h.tg = this.target(h.x, h.y, 100); h.tn = h.tg >= 0 ? this.gen[h.tg] : 0; }
      let tx = s.x + cos(q * 2.4 + k * .013) * ring, ty = s.y + sin(q * 2.4 + k * .013) * ring; const far = hypot(h.x - s.x, h.y - s.y), ok = live() && far < 190 && !h.cd; if (ok) { tx = this.x[h.tg]; ty = this.y[h.tg]; }
      const dx = tx - h.x, dy = ty - h.y, d = hypot(dx, dy) || 1; h.vx += (dx / d * hs - h.vx) * .12; h.vy += (dy / d * hs - h.vy) * .12; const nx = h.x + h.vx, ny = h.y + h.vy, a = this.tile(nx, h.y), b = this.tile(h.x, ny);
      if (!solid(a) || a === FILM || far > 150) h.x = nx; else h.vx *= -.5; if (!solid(b) || b === FILM || far > 150) h.y = ny; else h.vy *= -.5; h.an = atan2(h.vy, h.vx);
      if (ok && d < this.sz[h.tg] + 4) { const T_ = this.tier.bdello, dead = CO.strike(this, h.tg, 3.6 * run.pow.bdello * (h.fed ? 1.4 : 1) * (s.low ? BAL.lowDmg : 1), h.p || 0, h.vx * .4, h.vy * .4); if (dead && T_) for (let b = CO.CB.brood[T_]; b > 0 && H.length < min(CO.CB.maxHunters, this.brood() * 1.5); b--) H.push({ x: h.x, y: h.y, vx: this.r.r(-3, 3), vy: this.r.r(-3, 3), tg: -1, tn: 0, hp: 4, fed: h.fed, sd: this.r() * 99, an: 0, cd: 12, ...this.ink_() }); this.fx('spark', h.x, h.y); this.snd('swarm:' + (h.ink || '') + ':' + T_, h.x); h.vx *= -.9; h.vy *= -.9; h.cd = 9; if (--h.hp <= 0) { if (T_ > 1) CO.boom(this, h.x, h.y, CO.CB.swarmR[T_], CO.CB.swarmD[T_] * run.pow.bdello, h.p || 0, 0, T_, 2, 1, { car: 'hunter' }); H.splice(q, 1); } } else if (far > 420) { h.x = s.x; h.y = s.y; }
    }
    for (let q = this.harps.length - 1; q >= 0; q--) { const h = this.harps[q]; h.t++; h.x += h.vx; h.y += h.vy; const t = this.tile(h.x, h.y); let dead = h.t > 26 || (solid(t) && t !== FILM); if (!dead) this.near(h.x, h.y, 3, i => { if (!THREAT[this.ty[i]] || h.hit.includes(i)) return; h.hit.push(i); const px = this.x[i], py = this.y[i], ty = this.ty[i]; CO.strike(this, i, h.d, h.pay2 && this.r() < .3 ? h.pay2 : h.pay || 0, h.vx * .22, h.vy * .22); if (h.hit.length === 1 && this.syn('killer') && this.r() < .4) this.cloud(h.x, h.y, 1.5 * run.pow.kappa, 17, 80, false, min(1, this.tier.kappa));
      if (h.j > 0) { // the thread stays: it drags this one towards the next
        const j = this.target(h.x, h.y, 90, h.hit); if (j >= 0) { h.j--; const ex = this.x[j] - h.x, ey = this.y[j] - h.y, e = hypot(ex, ey) || 1; this.threads.push({ x0: px, y0: py, x1: this.x[j], y1: this.y[j], t: 9, sd: h.t, tier: h.tier, ink: h.ink }); if (this.on[i] && !STILL[ty]) { this.vx[i] += ex / e * 2.6; this.vy[i] += ey / e * 2.6; } if (!STILL[this.ty[j]]) { this.vx[j] -= ex / e * 2.6; this.vy[j] -= ey / e * 2.6; } h.vx = ex / e * 6; h.vy = ey / e * 6; h.ox = h.x; h.oy = h.y; h.t = 0; return false; } }
      if (--h.p <= 0) { dead = true; return false; } }); if (dead) this.harps.splice(q, 1); }
    for (let q = this.threads.length - 1; q >= 0; q--) if (--this.threads[q].t <= 0) this.threads.splice(q, 1);
    CO.stepCombo(this);
  }
  cloud(x, y, d, r = 26, t = 150, fed = false, tier = 0, p2 = 0) {
    const L = this.clouds, lim = max(r, CO.CB.fieldR[tier]); this.snd('toxin:tox' + (p2 ? '+' + INKS[p2 - 1] : '') + ':' + tier, x);
    if (tier) for (const f of L) if (hypot(f.x - x, f.y - y) < (f.r + r) * .7) { f.r = min(max(f.r, lim), sqrt(f.r * f.r + r * r * .6)); f.d = max(f.d, d) + d * .15; f.t = max(f.t, t); f.tier = tier; f.p2 = p2; f.ink2 = p2 ? INKS[p2 - 1] : null; return; }
    if (L.length < CO.CB.maxClouds) L.push({ x, y, d, r, t, T: t, fed, sd: this.r() * 99, p: 1, ink: 'tox', p2, ink2: p2 ? INKS[p2 - 1] : null, tier });
  }

  // ---- wild symbionts: trade energy until they trust you, exchange, release -----
  hosting() {
    const s = this.s, I = this.in; this.trade = null; s.held = I.swap ? s.held + 1 : 0;
    for (let q = this.wild.length - 1; q >= 0; q--) {
      const o = this.wild[q]; o.an = this.tick * .02 + o.sd; const vx = cos(o.an) * .1 + o.vx, vy = sin(o.an * 1.3) * .1 + o.vy; o.vx *= .95; o.vy *= .95; if (!this.sol(o.x + vx, o.y + vy)) { o.x += vx; o.y += vy; }
      let d = 1e9; for (const c of s.cells) d = min(d, hypot(c.x - o.x, c.y - o.y) - c.r); if (o.left && d > 60) o.left = 0;
      if (d < 90 && !this.run.seen.has(o.k)) { this.run.seen.add(o.k); this.ev('label', o.x, o.y, o.k); this.snd('label', o.x); }
      if (d < 13 && !o.left && !this.trade) {
        this.trade = o; const v = this.vacant(o.x, o.y), kinds = SY.filter(k => k !== o.k && this.has(k)); if (I.next && kinds.length && !v) { const at = kinds.includes(o.pick) ? o.pick : this.idlest(o.k)?.sym; o.pick = kinds[(kinds.indexOf(at) + 1) % kinds.length]; } const out = v ? null : this.idlest(o.k, kinds.includes(o.pick) ? o.pick : null); o.full = !v; o.swap = out ? out.sym : null;
        if ((v || (out && s.held > BAL.holdSwap)) && s.en > .2) {
          s.en -= .1; o.t++; if (o.t % 6 === 0) { this.snd('exchange:' + o.k + ':' + floor(o.t / (o.stray ? 35 : 85) * 100), o.x); this.fx('trade', o.x, o.y); }
          if (o.t > (o.stray ? 35 : 85)) { this.wild.splice(q, 1); if (!v) this.release(out); this.host(v || out, o.k, o.rare); }
        } else if (!v && o.t > 0 && this.tick % 3 === 0) o.t--;
      } else { o.full = false; o.swap = o.pick = null; if (o.t > 0 && this.tick % 3 === 0) o.t--; }
    }
    I.next = false;
    // hold with nobody near: let the idlest guest go
    const c = I.swap && !this.trade ? this.idlest() : null; s.relK = c ? c.sym : null; if (!c) { s.rel = 0; s.relOk = !I.swap; } else if (s.relOk && (s.rel += 1 / 60) >= 1) { s.rel = 0; s.relOk = false; this.release(c); }
  }
  release(c) { const k = c.sym; if (!k) return; c.sym = null; c.hun = c.dorm = c.shock = c.fed = 0; const a = this.r() * TAU; this.addWild(c.x, c.y, k, { vx: cos(a) * 1.6, vy: sin(a) * 1.6, stray: 1, left: 1 }); this.ev('release', c.x, c.y, k); this.note('release', k); this.fx('ring', c.x, c.y); }
  host(c, k, rare) { c.sym = k; c.born = 30; c.from = null; c.act = 20; c.cd = 20; c.hun = c.dorm = c.shock = c.fed = 0; c.ran = -999; c.eff = .5; if (rare && this.run.lv[k] < 5) this.evolve(k); this.snd('host:' + k + ':' + this.s.cells.length, c.x); this.ev('host', c.x, c.y, k); this.fx('ring', c.x, c.y); this.note('host', k); this.run.seen.add(k); }
  evolve(k) { this.run.lv[k]++; this.run.pow[k] *= BAL.evolve; }

  // ---- bosses: every attack is announced by b.st and b.tel (0..1), every miss opens b.vul ------
  spawnBoss() {
    const s = this.s, k = this.st.boss, segs = [], B = BOSS[k], add = (t, x, y, z) => { const m = this.spawn(t, x, y); if (m >= 0) { this.sz[m] = z; segs.push(m); } }; while (this.alive > MAXM - 60) { const i = this.on.lastIndexOf(1); this.remove(i); }
    const b = this.boss = { k, segs, t: 0, st: 'hunt', stT: 0, tel: 0, vul: 1, phase: 1, name: B.name, sub: B.sub }; this.snd('bossroar');
    if (k === 'worm') { b.x = s.x > WW / 2 ? 90 : WW - 90; b.y = clamp(s.y - 60, 120, WH - 280); b.a = 0; b.hp = b.max = BAL.wormHp; for (let i = 0; i < 34; i++) add(M.seg, b.x, b.y + i * 7, i < 3 ? 8 + i : max(4, 11 - i * .2)); }
    else { b.x = WW / 2; b.y = 130; b.st = 'hover'; b.len = 190; b.hp = b.max = BAL.titanHp; for (const z of [22, 18, 9, 9, 9]) add(M.titan, b.x, b.y, z); }
    this.note('boss', k); this.ev('boss', b.x, b.y, k);
  }
  bossState(st) { const b = this.boss; b.st = st; b.stT = 0; b.tel = 0; b.vul = st === 'stuck' || st === 'anchor' ? 2.5 : st === 'moult' ? 1.6 : 1; }
  bossAI() { const b = this.boss; b.t++; b.stT++; if (b.phase === 1 && b.hp < b.max * .5) { b.phase = 2; if (b.k === 'worm') this.bossState('moult'); this.ev('bossphase', b.x, b.y, b.k); this.snd('bossroar', b.x); } if (b.k === 'worm') this.worm(b); else this.titan(b); }
  worm(b) {
    const s = this.s, r = this.r, rage = b.phase === 2 ? 1.2 : 1, turn = (want, v) => { const da = ((want - b.a + PI) % TAU + TAU) % TAU - PI; b.a += clamp(da, -v, v); }; let sp = 0;
    if (b.st === 'hunt') { sp = BAL.scent * rage; turn(atan2(s.y - b.y, s.x - b.x) + sin(b.t * .035) * 1.05, .03 * rage); const d = hypot(s.x - b.x, s.y - b.y); if (b.stT > 200 / rage && d < 260 && d > 50) { this.bossState('sense'); b.lockAt = BAL.lockWorm; this.snd('bossroar', b.x); } }
    else if (b.st === 'sense') { b.tel = b.stT / 60; if (b.stT < b.lockAt) turn(atan2(s.y + s.vy * 14 - b.y, s.x + s.vx * 14 - b.x), .12); if (b.stT >= 60) { this.bossState('lunge'); b.jam = 0; this.ev('shake', b.x, b.y); } }
    else if (b.st === 'lunge') { sp = 4.4 * rage; for (let q = 0; q < 14; q += 4) { const t = this.tile(b.x + cos(b.a) * q, b.y + sin(b.a) * q); if (t === FILM) b.jam += BAL.filmJam; else if (t === ROCK || t === BONE) b.jam++; } if (b.jam > 12) { this.bossState('stuck'); this.ev('shake', b.x, b.y); this.snd('bosshit', b.x); } else if (b.stT > 52) this.bossState('hunt'); }
    else if (b.st === 'stuck') { if (b.stT > 170) this.bossState('hunt'); }
    else if (b.st === 'moult') { b.tel = b.stT / 150; if (b.stT > 150) this.bossState('hunt'); }
    b.x = clamp(b.x + cos(b.a) * sp, 30, WW - 30); b.y = clamp(b.y + sin(b.a) * sp, 60, WH - 30); let px = b.x, py = b.y;
    b.segs.forEach((m, i) => { if (!i) { this.x[m] = px; this.y[m] = py; this.an[m] = b.a; return; } const dx = this.x[m] - px, dy = this.y[m] - py, d = hypot(dx, dy) || 1; if (d > 7) { this.x[m] = px + dx / d * 7; this.y[m] = py + dy / d * 7; } this.an[m] = atan2(-dy, -dx); px = this.x[m]; py = this.y[m]; });
    if (sp && b.t % 3 === 0) { const cx = b.x >> 2, cy = b.y >> 2; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (i * i + j * j < 11) { const x = cx + i, y = cy + j, t = this.g[y * TW + x]; if (x > 3 && y > 11 && x < TW - 4 && y < TH - 4 && solid(t) && !sealed(t) && !(t === FILM && b.st !== 'hunt')) { this.put(y * TW + x, r() < .06 ? DET : W); if (r() < .25) this.fx('crumb', x * 4, y * 4, 1); } } }
    if (b.t % 90 === 0 && this.hostile() < this.cap()) { const m = b.segs[b.segs.length - 1]; for (let k = 0; k < 6; k++) this.spawn(M.clost, this.x[m], this.y[m]); }
  }
  titan(b) {
    const s = this.s, r = this.r, rage = b.phase === 2 ? 1.3 : 1, c = b.stT;
    if (b.st === 'hover') { b.x += clamp((s.x - b.x) * .02, -1.5 * rage, 1.5 * rage); b.y += clamp((s.y - 118 - b.y) * .02, -1.2, 1.2); b.tel = max(0, (c % floor(66 / rage)) / (66 / rage) - .5) * 2; if (c % floor(66 / rage) === 0) for (let k = 0; k < 11; k++) { const a = k / 11 * TAU + b.t * .01; this.shots.push({ x: b.x + cos(a) * 20, y: b.y - 24 + sin(a) * 20, vx: cos(a) * 1.15, vy: sin(a) * 1.15, t: 0 }); } if (c > 300) { b.hits = b.phase; this.bossState('aim'); } }
    else if (b.st === 'aim') { const T0 = b.again ? BAL.aimAgain : BAL.aim; b.lockAt = b.again ? BAL.lockAgain : BAL.lockNeedle; b.tel = c / T0; if (c < b.lockAt) { b.x += clamp((s.x + s.vx * 16 - b.x) * .09, -3, 3); b.y += clamp((s.y - 96 - b.y) * .06, -2, 2); } if (c >= T0) { this.bossState('stab'); this.strike(b); } }
    else if (b.st === 'stab') { for (const o of [...s.cells]) if (abs(o.x - b.x) < o.r + 5 && o.y > b.y && o.y < b.y + b.len && !(o.stab > this.tick)) { o.stab = this.tick + 40; this.hurt(o, 26, 'needle', b.x, o.y - 6); } if (c > 18) { b.again = --b.hits > 0; this.bossState(b.again ? 'aim' : 'anchor'); } }
    else if (b.st === 'anchor') { if (c > 150) this.bossState('burst'); }
    else { b.y += clamp((130 - b.y) * .01, -1, 1); if (c % 5 === 0 && c < 200 && this.hostile() < this.cap() + 500) for (let k = 0; k < 3 * rage; k++) { const m = this.spawn(M.phage, b.x + r.r(-14, 14), b.y - 24 + r.r(-14, 14)); if (m >= 0) { this.vx[m] = r.r(-3, 3); this.vy[m] = r.r(-3, 1); } } if (c > 300) this.bossState('hover'); }
    b.x = clamp(b.x, 60, WW - 60); b.y = clamp(b.y, 70, WH - 60); const P = [[0, -26], [0, 0], [0, 22], [-22, 34], [22, 34]]; b.segs.forEach((m, i) => { this.x[m] = b.x + P[i][0]; this.y[m] = b.y + P[i][1]; });
    if (b.t % 6 === 0) for (let j = -9; j <= 5; j++) for (let i = -5; i <= 5; i++) { const x = (b.x >> 2) + i, y = (b.y >> 2) + j; if (x > 3 && y > 11 && x < TW - 4 && y < TH - 4 && solid(this.g[y * TW + x]) && !sealed(this.g[y * TW + x]) && r() < .4) this.put(y * TW + x, W); }
  }
  // The needle pierces terrain but not biofilm: b.len is how far it reached.
  strike(b) { this.snd('bossroar', b.x); this.ev('shake', b.x, b.y); b.len = 190; for (let y = b.y + 20; y < b.y + 190; y += 4) { let stop = false; for (let q = -1; q < 2; q++) { const i = (y >> 2) * TW + (b.x >> 2) + q; if (y < 48 || y > WH - 20) continue; if (this.g[i] === FILM) stop = true; if (solid(this.g[i])) this.put(i, W); } if (stop) { b.len = y - b.y; b.hits = 1; break; } } }
  // The worm feeds the body back to full size: at most three drafts, the rest grows back by itself.
  // Lost cells return first, with the partner they carried. What was never there comes back vacant.
  refill() {
    const run = this.run, miss = max(0, this.st.need - this.s.cells.length - this.pending - this.owed), cards = min(miss, max(0, 3 - this.pending - this.owed));
    for (let k = 0; k < cards; k++) { run.div++; this.owe(); }
    const lost = run.log.filter(e => e.kind === 'lost' && e.l === run.level).reverse().map(e => e.k || null).sort((a, b) => !a - !b);
    for (let k = cards; k < miss; k++) { if (k - cards >= lost.length) run.div++; this.regrow.push(lost[k - cards] || null); }
    this.regrowGap = max(5, floor(60 / max(1, this.regrow.length)));
  }
  growBack() {
    const s = this.s, k = this.regrow.shift(); if (s.cells.length >= MAXCELLS) return; const c = this.bud(k);
    if (k) this.note('host', k); this.snd('regrow:' + (k || '') + ':' + s.cells.length, c.x); this.ev('regrow', c.x, c.y, k);
  }
  bossDie() {
    const b = this.boss; if (this.over) { b.hp = 1; return; } this.boss = null; this.hold = BAL.bossHold; this.bossDone = true; this.ready = true; if (b.k === 'worm') this.refill(); for (const m of b.segs) { this.drop(this.x[m], this.y[m], b.k === 'worm' ? 4.2 : 30, 6); this.remove(m); } // view.js draws the death
    this.snd(b.k === 'worm' ? 'wormdead' : 'titandead', b.x); this.ev('bossdead', b.x, b.y, b.k); this.shots.length = 0; for (let i = 0; i < this.n; i++) if (this.on[i] && THREAT[this.ty[i]] && hypot(this.x[i] - b.x, this.y[i] - b.y) < 320) { this.inf[i] = 0; this.kill(i); }
  }

  // ---- main step -----------------------------------------------------------
  step() {
    if (this.over) { this.closing(); return; } const k = ++this.tick; this.lt_++; this.run.time++; this.hash(); this.player(); if (this.done) { this.exitT++; return; }
    if (k % 14 === 0) this.bfs(); if (k % 30 === 0 && this.run.level > 0 && this.run.level < 4) this.gradient(); if (k % 4 === 0) stepChem(this); if (k % 45 === 0) stepLight(this); if (k % 3 === 0) { const L = this.lum; for (let i = 0; i < FN; i++) if (L[i] > 0) L[i] = L[i] < .03 ? 0 : L[i] * .9; }
    stepMatter(this); if (k % 10 === 0 || this.s.dash > 0) this.cover(); this.water(); this.spawner(); this.organisms(); this.metabolism(); this.hosting(); if (this.hold && !--this.hold) for (; this.owed; this.owed--) { this.pending++; this.ev('divide', this.s.x, this.s.y); } if (!this.hold && !this.pending && this.regrow.length && k % this.regrowGap === 0) this.growBack(); if (this.boss) this.bossAI();
    const P = this.shots; for (let q = P.length - 1; q >= 0; q--) { const p = P[q]; p.t++; p.x += p.vx; p.y += p.vy; if (p.t > 260 || this.tile(p.x, p.y) === FILM) { P.splice(q, 1); continue; } for (const c of this.s.cells) if (hypot(c.x - p.x, c.y - p.y) < c.r + 2) { if (this.s.dash <= 0) this.hurt(c, 8, 'shot', p.x, p.y); P.splice(q, 1); break; } }
    SL.stepSeal(this); this.progress();
  }
  // After the nucleus dies the water goes on: the swarm closes in on the empty place. Nothing here can hurt, feed or count.
  closing() {
    const s = this.s, k = ++this.tick, B = this.block, F = this.flow; this.overT++; this.hash(); if (k % 4 === 0) stepChem(this);
    for (const c of s.cells) { if (c.fl) c.fl--; if (c.born) c.born--; if (c.act) c.act--; c.vx *= .94; c.vy = c.vy * .94 + .003; if (!this.sol(c.x + c.vx, c.y + c.vy)) { c.x += c.vx; c.y += c.vy; } }
    for (let i = 0; i < this.n; i++) {
      if (!this.on[i]) continue; const t = this.ty[i]; if (this.fl[i]) this.fl[i]--; if (STILL[t]) continue;
      if (t >= OWN) { const vx = this.vx[i] *= .96, vy = this.vy[i] *= .96; if (!this.sol(this.x[i] + vx, this.y[i] + vy)) { this.x[i] += vx; this.y[i] += vy; } continue; }
      let x = this.x[i], y = this.y[i], vx = this.vx[i], vy = this.vy[i], ax = 0, ay = 0, sp = t === M.rod ? .12 : MT[t].sp * 1.15; const c = this.fi(x, y), f = F[c], dx = s.x - x, dy = s.y - y, d = hypot(dx, dy) || 1, stop = 20 + this.sz[i];
      if (t === M.rod) { ax = cos(this.an[i]); ay = sin(this.an[i]); }
      else if (d < stop + 40) { const q = clamp((d - stop) / 14, -1, 1), side = i & 1 ? .35 : -.35; ax = dx / d * q - dy / d * side; ay = dy / d * q + dx / d * side; if (d < stop + 10) sp *= .5; }
      else if (f < 160) { let bd = f; const cx = c % FW; for (let j = -1; j < 2; j++) for (let q = -1; q < 2; q++) { const m = c + j * FW + q; if (cx + q < 0 || cx + q >= FW || m < 0 || m >= FN || (j && q && (B[c + q] || B[c + j * FW]))) continue; if (F[m] < bd) { bd = F[m]; ax = q; ay = j; } } const e = hypot(ax, ay) || 1; ax = ax / e + sin(i * 1.7 + k * .05) * .3; ay = ay / e + cos(i * 2.3 + k * .05) * .3; }
      else { ax = cos(this.an[i]) * .4; ay = sin(this.an[i]) * .4; }
      vx += (ax * sp - vx) * .13; vy += (ay * sp - vy) * .13;
      const hc = this.hc[i]; if (t !== M.rod && hc >= 0) { const a = this.hs[hc], n = min(this.hs[hc + 1] - a, 60); for (let q = 0; q < 4 && n > 1; q++) { const j = this.hi[a + ((i * 7 + k + q * 5) % n)]; if (j === i || !this.on[j] || PREY[this.ty[j]]) continue; const ex = x - this.x[j], ey = y - this.y[j], dd = ex * ex + ey * ey, m = this.sz[i] + this.sz[j]; if (dd < m * m) { const g = .3 / (sqrt(dd) + .5); vx += ex * g; vy += ey * g; } } }
      if (this.sol(x + vx, y)) vx *= -.3; else x += vx; if (this.sol(x, y + vy)) vy *= -.3; else y += vy; this.x[i] = clamp(x, 8, WW - 8); this.y[i] = clamp(y, 8, WH - 8); this.vx[i] = vx; this.vy[i] = vy; if (t !== M.rod) this.an[i] = atan2(vy, vx);
    }
    const b = this.boss; if (b) { b.t++; b.st = b.k === 'worm' ? 'hunt' : 'hover'; b.stT = 1; if (b.k === 'worm') this.worm(b); else this.titan(b); b.tel = 0; }
    for (const p of this.shots) { p.t++; p.x += p.vx; p.y += p.vy; } for (const h of this.harps) { h.t++; h.x += h.vx; h.y += h.vy; } for (const h of this.hunters) { h.vx *= .97; h.vy *= .97; if (!this.sol(h.x + h.vx, h.y + h.vy)) { h.x += h.vx; h.y += h.vy; } }
    this.shots = this.shots.filter(p => p.t < 260 && !this.sol(p.x, p.y)); this.harps = this.harps.filter(h => h.t < 26 && !this.sol(h.x, h.y)); this.clouds = this.clouds.filter(c => --c.t > 0); this.rings = this.rings.filter(o => ++o.t < o.T); this.fields = this.fields.filter(f => --f.t > 0); this.bq.length = 0; this.threads = this.threads.filter(o => --o.t > 0);
  }
  // Ready once, ready for good: cells lost afterwards do not close the way again.
  progress() {
    const high = this.tide < BAL.tideTop; if (this.s.cells.length >= this.st.need) this.ready = true;
    if (this.st.boss && !this.bossDone && !this.boss && (this.ready || high || this.lt_ > BAL.bossAt * 60)) this.spawnBoss();
    if (!this.gate && this.bossDone && !this.hold && (this.ready || high)) { this.gate = 1; this.forced = !this.ready; SL.openSeal(this, this.forced); if (!this.forced) this.snd('gate'); this.ev('gate', this.s.x, this.s.y); }
    if (!this.gate) return; if (this.gate < 60) this.gate++; const e = SL.exitAt(this);
    if (e) { this.done = true; this.exitT = 0; this.exit = e; this.snd('ascend'); this.ev('ascend', e.x, e.y); return; }
  }
  nextLevel() { this.pending += this.owed; while (this.regrow.length) this.growBack(); this.run.level++; this.startLevel(this.exit ? [this.exit.mod] : []); }

  // ---- division draft ------------------------------------------------------
  stackDesc(k) { const i = this.tierInfo(k, 1); return CARD.stack(i, i.tier > this.tierInfo(k).tier); }
  draft(n = 3) {
    const run = this.run, o = [], p = [], full = this.s.cells.length >= MAXCELLS, have = [...new Set(this.s.cells.map(c => c.sym).filter(Boolean))];
    if (!full) for (const k of have) p.push({ id: 'rep_' + k, type: 'copy', k, w: 1.25, name: CARD.copy, desc: this.stackDesc(k) });
    for (const k of have) if (run.lv[k] < 5) p.push({ id: 'evo_' + k, type: 'evolve', k, w: .85, name: CARD.evolve, desc: this.stackDesc(k), lv: run.lv[k] + 1 });
    if (!full) for (const k of SY) if (!have.includes(k) && SYM[k].from <= run.level && this.allowed(k)) p.push({ id: 'hgt_' + k, type: 'gene', k, w: STRATA[run.level].runs.includes(k) ? BAL.geneW : .22, name: CARD.gene, desc: SYM[k].does + CARD.ink(k) });
    for (const k in SYN) if (!run.syn.has(k) && !run.without.syn.includes(k) && this.has(SYN[k].a) && this.has(SYN[k].b)) p.push({ id: 'syn_' + k, type: 'syntrophy', k, w: 2.4, name: SYN[k].name, desc: SYN[k].desc, fact: SYN[k].fact });
    for (const k in MUT) if (!MUT[k].spare && (run.mut[k] || 0) < MUT[k].max) p.push({ id: 'mut_' + k, type: 'mutation', k, w: .5, name: MUT[k].name, desc: MUT[k].desc, lv: (run.mut[k] || 0) + 1 });
    // The first division always offers the other half of a chain that works in this water.
    if (!run.taken && !run.level) { const armed = have.some(k => ARMS.includes(k)), q = p.filter(c => c.type === 'gene' && (!have.includes('sulfur') && armed ? c.k === 'sulfur' : ARMS.includes(c.k))); if (q.length) o.push(p.splice(p.indexOf(q[floor(this.r() * q.length)]), 1)[0]); }
    while (o.length < n && p.length) {
      let t = p.reduce((a, c) => a + c.w, 0) * this.r(), i = 0; while (i < p.length - 1 && (t -= p[i].w) > 0) i++; const c = p.splice(i, 1)[0];
      if ((c.type === 'copy' || c.type === 'evolve' || c.type === 'gene') && o.some(q => q.k === c.k)) continue; if (c.type === 'mutation' && o.filter(q => q.type === 'mutation').length > 1) continue; o.push(c);
    }
    if (!o.length) o.push({ id: 'mut_reserve', type: 'mutation', k: 'reserve', name: MUT.reserve.name, desc: MUT.reserve.desc }); return o;
  }
  take(c) {
    const run = this.run, s = this.s; run.taken++; if (s.cells.length < MAXCELLS) { const own = c.type === 'copy' || c.type === 'gene'; const q = this.bud(own ? c.k : null); this.snd('divide:' + (own ? c.k : '') + ':' + s.cells.length, q.x); if (own) run.seen.add(c.k); if (c.type === 'copy') run.pow[c.k] *= BAL.copy; }
    for (const q of s.cells) q.hp = min(q.max, q.hp + q.max * .25);
    if (c.type === 'gene') this.note('host', c.k); else if (c.type === 'syntrophy') { run.syn.add(c.k); this.note('syn', c.k); this.snd('syntrophy'); } else this.note(c.type, c.k);
    if (c.type === 'evolve') this.evolve(c.k); if (c.type === 'mutation') { run.mut[c.k] = (run.mut[c.k] || 0) + 1; MUT[c.k].f(s); }
  }
}
