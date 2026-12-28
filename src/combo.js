// SYSTEMS TEAM: how partners stack and combine. sim.js asks, this file answers. Same rules as sim.js: no browser code, only sim.r for chance.
// STACK   copies + evolution levels of a partner = its score. At CB.at it reaches tier 1, 2, 3 and its behaviour changes kind (texts: TIERS in data.js).
// PAYLOAD some partners give an ink to every attack: tox lit ox sul sug gro. Attacks carry the inks your body holds in turn.
// REACT   a second, different ink on one body reacts: a blast in both inks. A blast that reaches a field of another ink detonates that field, and so on.
// Everything that sets off something else goes through one queue (boom) with a depth and a budget per tick, so a chain always ends.
import { SY, SYN, MT, THREAT, STILL, BOSSY, FROM_INK as FROM, INKS, TIER_AT, COMBO } from './data.js';
import { breakFloc } from './matter.js'; import { hypot } from './px.js';
import { TW, TH, W, SOFT, DET, FILM, MAT, solid } from './gen.js';
const { max, min, sin, cos, floor, sqrt, atan2, abs, PI } = Math, TAU = PI * 2;
export const TOX = 1, LIT = 2, OX = 3, SUL = 4, SUG = 5, GRO = 6;
// Every number of the effects. Arrays run over tier 0..3.
export const CB = {
  at: TIER_AT, size: [30, 60, 110, 210], life: [14, 14, 20, 30], gap2: 20, gap3: 60, // blast radius and picture time per tier; tier 2 and 3 are rationed (ticks between them)
  depth: 4, fires: 1, queue: 48, space: 26, maxFields: 14, maxClouds: 24, maxHarps: 140, maxHunters: 80, bossHits: 2,
  mark: 200, spent: 45, reactR: [24, 40, 66, 110], reactD: [7, 12, 20, 34], detD: [8, 14, 24, 40], split: .3,
  poison: [70, 100, 130, 170], poisonD: [.7, 1.1, 1.7, 2.6], burstR: [16, 24, 36, 54], burstD: [3, 5, 8, 13], arcR: [46, 60, 80, 110], arcD: [3, 5, 8, 13], numb: [16, 26, 38, 55], heal: [.25, .5, .9, 1.5], healMax: 5,
  fieldR: [22, 32, 65, 130], fieldT: [120, 150, 240, 360], fieldD: [1, 1.6, 2.6, 4], fieldP: .3,
  fan: .24, jumps: [0, 0, 3, 6], lanceEvery: 90, lance: 420, lanceW: 14, lanceD: 11,
  whirlEvery: [0, 0, 46, 105], whirlR: [0, 0, 60, 128], whirlD: 3.4, webEvery: [0, 60, 60, 100], webN: [0, 3, 8, 20], webR: [0, 46, 100, 200], webD: [0, 5, 8, 14],
  flashR: [0, 20, 60, 160], flashD: [1, 1.1, 1.5, 2.4], cloudR: [0, 10, 34, 80], brood: [0, 1, 2, 3], hold: [1, 1.5, 2, 3], swarmR: [0, 0, 34, 80], swarmD: [0, 0, 5, 12],
  burnAt: .8, burnEvery: 160, burnCost: .12, burnR: [0, 60, 110, 210], burnD: [0, 10, 18, 34], ventEvery: [0, 320, 260, 220], sporeEvery: 170, sporeR: [0, 0, 80, 150], sporeD: [0, 0, 4, 9], nodule: 1200,
  loopEvery: 300, cableEvery: 72, sunEvery: 230, columnEvery: 260, column: 46, wake: [.6, 1, 1.6, 2.4], shove: [0, 26, 34, 44, 56], // shove: radius of the membrane kick per level
};
const nm = p => p ? INKS[p - 1] : '', tag = (car, p, q, t) => car + ':' + nm(p) + (q ? '+' + nm(q) : '') + ':' + t;
export const reset = s => { s.tier = Object.fromEntries(SY.map(k => [k, 0])); s.pays = []; s.inkT = new Uint8Array(8); s.bq = []; s.fields = []; s.combo = null; s.ownWake = false; s.cb = { pi: 0, t2: -999, t3: -999, boss: 0, heal: 0, fires: 0, column: false, sea: false, holo: false, whirl: 0, lance: 0, web: 0, burn: 0, sul: 0, ox: 0, spore: 0, loop: 0, cable: 0, sun: 0, col: 0, nod: 0, shove: 0, path: null, p: 0 }; count(s, true); s.peak = { ...s.tier }; };
export const score = (s, k) => { const n = s.count(k); return n ? n + s.run.lv[k] + (s.run.mut.express || 0) : 0; };
const rank = v => v >= CB.at[2] ? 3 : v >= CB.at[1] ? 2 : v >= CB.at[0] ? 1 : 0;
// What tier a partner has, and what the next one needs. extra: copies you are about to add.
export function tierInfo(s, k, T, extra = 0) { const v = score(s, k) + extra, t = rank(v); return { tier: t, score: v, now: T[t], next: t < 3 ? { tier: t + 1, at: CB.at[t], left: CB.at[t] - v, ...T[t + 1] } : null }; }
export function count(s, quiet) {
  const c = s.cb, best = s.inkT; best.fill(0); for (const k of SY) { const full = rank(score(s, k)), t = s.tier[k] = s.s.low ? max(0, full - 1) : full; if (!quiet && t > s.peak[k]) { s.peak[k] = t; s.ev('tier', s.s.x, s.s.y, { k, tier: t }); s.snd('tier:' + k + ':' + t, s.s.x); } }
  for (const e of s.s.cells) if (e.sym && !e.dorm && !e.shock && FROM[e.sym]) best[FROM[e.sym]] = max(best[FROM[e.sym]], s.tier[e.sym] + 1);
  s.pays.length = 0; for (let p = 1; p < 7; p++) if (best[p]) s.pays.push({ p, ink: INKS[p - 1], tier: best[p] - 1 });
  const on = Object.keys(SYN).filter(k => s.syn(k)), was = s.combo; c.column = COMBO.column.needs.every(k => on.includes(k)); c.sea = COMBO.sea.needs.every(k => on.includes(k)); c.holo = on.length >= COMBO.holo.needs;
  s.combo = c.holo ? 'holo' : c.sea ? 'sea' : c.column ? 'column' : null; if (s.combo && s.combo !== was && !quiet && !s.comboSeen.has(s.combo)) { s.comboSeen.add(s.combo); s.ev('combo', s.s.x, s.s.y, s.combo); s.snd('combo:' + s.combo, s.s.x); }
}
const lvl = (s, p) => max(0, s.inkT[p] - 1);
export function pay(s) { const P = s.pays; return P.length ? P[s.cb.pi++ % P.length].p : 0; } // the next ink in turn
export function pay2(s, p) { const P = s.pays, n = P.length; if (s.cb.holo) for (let q = 0; q < n; q++) { const o = P[(s.cb.pi + q) % n].p; if (o !== p) return o; } return 0; } // a holobiont carries two at once
// Reactions share a ration of big pictures. What the whole colony does (own) always shows at full size; stepCombo spaces those out.
function grant(s, t, own) { const c = s.cb, k = s.tick; if (own) { if (t > 2) c.t3 = k; else if (t > 1) c.t2 = k; return t; } if (t > 2) { if (k - c.t3 >= CB.gap3) { c.t3 = k; return 3; } t = 2; } if (t > 1) { if (k - c.t2 >= CB.gap2) { c.t2 = k; return 2; } t = 1; } return t; }

// ---- one hit on one organism --------------------------------------------------
export function strike(s, i, d, p = 0, kx = 0, ky = 0, dep = 0) {
  if (!s.on[i]) return false; if (p) land(s, i, p, dep); const a = s.cp, b = s.cq; s.cp = p; s.cq = dep; const dead = s.hit(i, d, kx, ky); s.cp = a; s.cq = b; return dead;
}
function land(s, i, p, dep) {
  const k = s.tick, m = s.mk[i], x = s.x[i], y = s.y[i], ty = s.ty[i], t = lvl(s, p), fresh = s.mt[i] > k, boss = BOSSY[ty];
  if (fresh && m && m < 7 && m !== p) { s.mk[i] = 7; s.mt[i] = k + CB.spent; if (dep < CB.depth && (!boss || s.cb.boss <= k)) { if (boss) s.cb.boss = k + 30; const q = min(3, (t + lvl(s, m) + 1) >> 1); boom(s, x, y, CB.reactR[q], CB.reactD[q], p, m, q, dep + 1, 3); } }
  else if (!fresh || m === p) { s.mk[i] = p; s.mt[i] = k + CB.mark; }
  if (p === TOX) { if (!boss) { s.poi[i] = max(s.poi[i], CB.poison[t]); } }
  else if (p === LIT) { if (dep < CB.depth - 1 && s.r() < .4) arc(s, x, y, i, t, dep + 1); }
  else if (p === OX) { const f = s.fi(x, y); s.o2[f] = min(1, s.o2[f] + .3); }
  else if (p === SUL) { if (!STILL[ty] && s.stun[i] < k - 70) s.stun[i] = k + CB.numb[t] * (MT[ty].r > 10 ? .5 : 1); }
  else if (p === GRO) mend(s, CB.heal[t]);
}
function mend(s, v) { const c = s.cb; if (c.heal <= 0) return; v = min(v, c.heal); c.heal -= v; let b = null; for (const e of s.s.cells) if (e.hp < e.max && (!b || e.hp / e.max < b.hp / b.max)) b = e; if (b) b.hp = min(b.max, b.hp + v); }
// What a dead threat leaves behind. Called by sim.kill, after it was removed. Returns the ink that killed it.
export function death(s, t, x, y, p, poison, mark, dep) {
  p = p || (poison > 0 ? TOX : mark < 7 ? mark : 0); if (!p || BOSSY[t]) return p; const q = lvl(s, p), big = MT[t].r > 4 ? 1.6 : 1, r = s.r;
  if ((p === TOX || poison > 0) && dep < CB.depth) boom(s, x, y, CB.burstR[q] * big * (s.syn('killer') ? 1.8 : 1), CB.burstD[q], TOX, 0, min(q, big > 1 ? 3 : 1), dep + 1, 5);
  if (p === LIT && dep < CB.depth - 1) arc(s, x, y, -1, q, dep + 1); if (p === SUG) s.drop(x, y, MT[t].bio * .35 * (1 + q), MT[t].e * .5);
  if (p === GRO) { mend(s, CB.heal[q] * 2); if (s.syn('wood')) s.drop(x, y, MT[t].bio * .5, MT[t].e * .5); const c = (y >> 2) * TW + (x >> 2); if (s.g[c] === W && y > 60) { s.g[c] = MAT; s.dirty = true; } }
  if (r() < CB.fieldP * big && (q || big > 1)) field(s, x, y, CB.fieldR[q] * .5 * big, p, q); return p;
}

// ---- areas --------------------------------------------------------------------
export function area(s, x, y, R, d, p, o = {}) {
  let b = 0; const q = o.p2 || 0, kick = o.kick || 0; s.near(x, y, R, (i, dx, dy) => { const t = s.ty[i]; if (!THREAT[t] || (BOSSY[t] && ++b > CB.bossHits)) return; if (!o.thru && !s.los(x, y, s.x[i], s.y[i])) return; const e = hypot(dx, dy) || 1, g = kick * (kick < 0 ? min(1, e / 40) : 1); strike(s, i, d, q && s.r() < CB.split ? q : p, dx / e * g, dy / e * g, o.dep || 0); });
}
export function field(s, x, y, r, p, t, p2 = 0, T = CB.fieldT[t], list = s.fields) {
  if (s.sol(x, y)) return null; const cap = CB.fieldR[t]; r = min(r, cap);
  for (const f of list) if (f.p === p && f.T - f.t < 200 && hypot(f.x - x, f.y - y) < (f.r + r) * .75) { const n = min(max(cap, f.r), sqrt(f.r * f.r + r * r * .6)), w = r * r / (f.r * f.r + r * r); f.x += (x - f.x) * w * .6; f.y += (y - f.y) * w * .6; f.r = n; f.t = max(f.t, T * .8); f.tier = max(f.tier, t); return f; }
  if (list.length >= (list === s.fields ? CB.maxFields : CB.maxClouds)) return null; const f = { x, y, r, p, ink: INKS[p - 1], ink2: p2 ? INKS[p2 - 1] : null, p2, tier: t, t: T, T, sd: s.r() * 99, d: CB.fieldD[t] }; list.push(f); return f;
}
// Queue an explosion. t: ticks to wait, so that a chain is seen to travel.
export function boom(s, x, y, R, d, p, p2, tier, dep = 1, t = 3, o) {
  if (!o) for (const b of s.bq) if (!b.arc && !b.own && b.car === 'flash' && b.p === p && b.R < 90 && hypot(b.x - x, b.y - y) < (b.R + R) * .55) { const w = R * R / (b.R * b.R + R * R); b.x += (x - b.x) * w; b.y += (y - b.y) * w; b.R = min(96, sqrt(b.R * b.R + R * R)); b.d = max(b.d, d) * 1.05; b.p2 = b.p2 || p2; b.tier = max(b.tier, tier, b.R > 74 ? 2 : b.R > 36 ? 1 : 0); b.dep = max(b.dep, dep); return; } // neighbours become one bigger blast
  if (s.bq.length < CB.queue && dep <= CB.depth + 1) s.bq.push({ x, y, R, d, p, p2, tier, dep, t, arc: false, not: -1, car: 'flash', thru: false, kick: 1.6, ...o }); }
function arc(s, x, y, not, t, dep) { if (s.bq.length < CB.queue * .7) s.bq.push({ x, y, R: CB.arcR[t], d: CB.arcD[t], p: LIT, p2: 0, tier: t, dep, t: 2, arc: true, not }); }
function fire(s, b) {
  if (b.arc) { const j = s.target(b.x, b.y, b.R, b.not); if (j < 0) return; s.fx('blow', b.x, b.y, b.R, { car: 'thread', ink: 'lit', tier: 1, T: 8, x1: s.x[j], y1: s.y[j], pts: [b.x, b.y, s.x[j], s.y[j]] }); strike(s, j, b.d, LIT, 0, 0, b.dep); return; }
  const g = grant(s, b.tier, b.own), R = min(b.R, CB.size[max(g, 1)] * (g ? 1 : .6)), thru = b.thru || g > 2; s.fx('blow', b.x, b.y, R, { car: b.car, ink: nm(b.p) || null, ink2: nm(b.p2) || null, tier: max(1, g), T: CB.life[g], thru }); s.snd(tag('blast', b.p, b.p2, g), b.x);
  area(s, b.x, b.y, R, b.d, b.p2 || b.p, { kick: b.kick, dep: b.dep, thru }); const f = s.fi(b.x, b.y); s.lum[f] = 1; if (g) breakFloc(s, b.x, b.y, R);
  if (b.dep < CB.depth) for (const L of [s.fields, s.clouds]) for (let q = L.length - 1; q >= 0; q--) { const a = L[q]; if (!b.p || a.p === b.p || a.p === b.p2 || a.T - a.t < 24 || hypot(a.x - b.x, a.y - b.y) > R + a.r * .7) continue; L.splice(q, 1); const t = a.r > 90 ? 3 : a.r > 48 ? 2 : a.r > 28 ? 1 : 0; boom(s, a.x, a.y, a.r * 1.3, CB.detD[t], a.p, b.p, t, b.dep + 1, 6); }
  if ((b.p === OX || b.p2 === OX) && g) { const cx = b.x >> 2, cy = b.y >> 2, n = floor(R / 9); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const X = cx + i, Y = cy + j; if (i * i + j * j <= n * n && X > 3 && Y > 11 && X < TW - 4 && Y < TH - 4 && s.g[Y * TW + X] === SOFT && s.r() < .5) s.put(Y * TW + X, s.r() < .3 ? DET : W); } } // burning breaks soft ground
}
// A straight bar through everything in its way. Stops at rock unless thru.
export function lance(s, x, y, a, L, w, d, p, o = {}) {
  const ux = cos(a), uy = sin(a); let e = 0; while (e < L && (o.thru || e < 14 || !solid(s.tile(x + ux * e, y + uy * e)) || s.tile(x + ux * e, y + uy * e) === FILM)) e += 4; if (e < 24) return 0; let n = 0, b = 0;
  s.near(x + ux * e / 2, y + uy * e / 2, e / 2 + w, (i, dx, dy) => { if (!THREAT[s.ty[i]]) return; const u = dx * ux + dy * uy, v = dx * -uy + dy * ux; if (abs(u) > e / 2 + 4 || abs(v) > w + s.sz[i] || (BOSSY[s.ty[i]] && ++b > CB.bossHits)) return; n++; strike(s, i, d, p, ux * 2.4 - uy * -v * .06, uy * 2.4 - ux * v * .06, 0); });
  s.fx('blow', x, y, e, { car: 'harpoon', ink: nm(p) || null, tier: o.tier || 1, T: [0, 8, 14, 22][o.tier || 1], x1: x + ux * e, y1: y + uy * e, a, w: w * 2, thru: !!o.thru }); return n;
}
// The direction with the most threats in plain sight.
function thick(s, x, y, R) { const h = new Float32Array(16); let any = 0; s.near(x, y, R, (i, dx, dy) => { if (!THREAT[s.ty[i]] || (s.r() < .5 && any > 40) || !s.los(x, y, s.x[i], s.y[i])) return; any++; const a = floor((atan2(dy, dx) / TAU + 1) * 16 + .5) % 16; h[a] += BOSSY[s.ty[i]] ? 4 : MT[s.ty[i]].r > 4 ? 5 : 1; }); if (!any) return null; let b = 0; for (let k = 1; k < 16; k++) if (h[k] > h[b]) b = k; return b / 16 * TAU; }
// Threads that jump from body to body. Returns how many they caught.
export function web(s, x, y, n, R, d, p, tier, hold, thru, car = 'web') {
  const C = [], pts = [x, y]; s.near(x, y, R, i => { if (THREAT[s.ty[i]] && C.length < 90) C.push(i); }); if (!C.length) return 0; let cx = x, cy = y, m = 0, boss = 0;
  while (m < n && C.length) { let b = -1, bd = 1e9; for (let q = 0; q < C.length; q++) { const d2 = (s.x[C[q]] - cx) ** 2 + (s.y[C[q]] - cy) ** 2; if (d2 < bd) { bd = d2; b = q; } } const i = C[b]; C[b] = C[C.length - 1]; C.pop(); if (!s.on[i] || (BOSSY[s.ty[i]] && ++boss > CB.bossHits) || (!thru && !s.los(cx, cy, s.x[i], s.y[i]))) continue; cx = s.x[i]; cy = s.y[i]; pts.push(cx, cy); m++; if (hold && !STILL[s.ty[i]] && s.stun[i] < s.tick - 40) s.stun[i] = s.tick + hold; const e = hypot(x - cx, y - cy) || 1; strike(s, i, d, p, (x - cx) / e * 1.2, (y - cy) / e * 1.2, 1); }
  if (!m) return 0; const g = max(1, grant(s, tier, car === 'web')); s.fx('blow', x, y, R, { car: 'thread', ink: nm(p) || null, tier: g, T: [0, 10, 16, 24][g], pts, x1: pts[2], y1: pts[3], thru }); s.snd(tag(car, p, 0, g), x); return m;
}
export function ring(s, x, y, R, d, p, tier, o = {}) { const g = tier ? grant(s, tier, true) : 0, T = CB.life[g] + (g ? 0 : 2); s.rings.push({ x, y, R, t: 0, T, d, p, p2: o.p2 || 0, ink: nm(p) || null, ink2: nm(o.p2) || null, tier: g, thru: g > 2, fed: o.fed, b: 0, kick: o.kick ?? 1 }); return g; }

// ---- the body as one: attacks that a whole colony makes together ------------------
const any = (s, x, y, R) => { let f = false; s.near(x, y, R, i => { if (THREAT[s.ty[i]]) { f = true; return false; } }); return f; };
export function stepCombo(s) {
  const c = s.cb, k = s.tick, p = s.s, T = s.tier, run = s.run, n = p.cells.length, body = 8 + sqrt(n) * 6, x = p.x, y = p.y, weak = p.low ? .5 : 1; if (k % 60 === 0) c.heal = CB.healMax * (1 + lvl(s, GRO)); c.fires = CB.fires;
  const room = k - c.t3 > CB.space, clear = t => t < 3 || room, wake = e => e.sym && !e.dorm && !e.shock, num = q => { let m = 0; for (const e of p.cells) if (e.sym === q && wake(e)) m++; return m; };
  // A starving colony loses a tier (count) and does nothing together: feeding is what keeps a stack alive.
  if (!p.low) {
  if (T.spiro > 1 && c.whirl <= k && p.en > 1 && clear(T.spiro)) { const t = T.spiro, m = num('spiro'), R = CB.whirlR[t] + body * .6; if (m && any(s, x, y, R)) { c.whirl = k + CB.whirlEvery[t]; p.en -= .5; const q = pay(s), d = CB.whirlD * run.pow.spiro * sqrt(m) * weak; let g = t; c.spin = (c.spin || 0) + 2.1;
    if (t > 2) { area(s, x, y, R * 1.15, d * .3, 0, { kick: -3, thru: true }); boom(s, x, y, R, d * 1.6, q, pay2(s, q), 3, 0, 14, { own: true, car: 'whip', thru: true, kick: 4.5 }); } else { g = grant(s, 2, true); s.fx('blow', x, y, R, { car: 'whip', ink: nm(q) || null, tier: g, T: 12, a: c.spin, arc: 4.2 }); area(s, x, y, R, d, q, { p2: pay2(s, q), kick: 2.6 }); }
    s.snd(tag('whirl', q, 0, g), x); if (s.syn('mixo')) for (let h = 0; h < 6 + t * 2 && s.hunters.length < CB.maxHunters; h++) { const a = h / (6 + t * 2) * TAU + c.spin; s.hunters.push({ x: x + cos(a) * body, y: y + sin(a) * body, vx: cos(a) * 5, vy: sin(a) * 5, tg: -1, tn: 0, hp: 2, fed: false, sd: s.r() * 99, an: a, cd: 0, p: q, ink: nm(q) || null, tier: T.bdello, life: 200 }); } } else c.whirl = k + 6; }
  if (T.cnido > 2 && c.lance <= k && p.en > 2 && room) { const m = num('cnido'), a = m ? thick(s, x, y, 250) : null; if (a !== null) { c.lance = k + CB.lanceEvery; p.en -= 1; const q = pay(s); c.t3 = k; lance(s, x, y, a, CB.lance, CB.lanceW, CB.lanceD * run.pow.cnido * sqrt(m) * weak, q, { tier: 3 }); s.snd(tag('lance', q, 0, 3), x); } else c.lance = k + 9; }
  if (T.hypha && c.web <= k && clear(T.hypha)) { const t = T.hypha, m = num('hypha'); if (m && web(s, x, y, CB.webN[t] * (s.syn('wood') ? 2 : 1), CB.webR[t] + body, CB.webD[t] * sqrt(run.pow.hypha) * weak, pay(s) || GRO, t, 30 + t * 18, t > 2)) c.web = k + CB.webEvery[t]; else c.web = k + 10; }
  if (T.aerobe && c.burn <= k && p.en > p.store * CB.burnAt && clear(T.aerobe) && num('aerobe')) { const t = T.aerobe, R = CB.burnR[t] + body * .5; if (any(s, x, y, R * .9)) { c.burn = k + CB.burnEvery; p.en -= p.store * CB.burnCost; const g = ring(s, x, y, R, CB.burnD[t] * run.pow.aerobe ** .6, SUG, t, { p2: pay2(s, SUG), kick: 2.2 }); s.snd(tag('burn', SUG, 0, g), x); } else c.burn = k + 8; }
  for (const [q, o, key] of [['sulfur', SUL, 'sul'], ['cyano', OX, 'ox']]) if (T[q] && c[key] <= k && s.flux[q].rate > .2 && num(q)) { const t = T[q]; if (!any(s, x, y, 150 + t * 20)) { c[key] = k + 15; continue; } c[key] = k + CB.ventEvery[t]; const at = s.target(x, y, 90 + t * 20), ax = at < 0 ? x - p.dx * body : (x + s.x[at]) / 2, ay = at < 0 ? y - p.dy * body : (y + s.y[at]) / 2; if (field(s, ax, ay, CB.fieldR[t], o, t)) s.snd(tag('vent', o, 0, t), ax); }
  if (T.rhizo > 1 && c.spore <= k && num('rhizo') && p.en > 4 && clear(T.rhizo)) { const t = T.rhizo, R = CB.sporeR[t] + body * .5; if (any(s, x, y, R)) { c.spore = k + CB.sporeEvery; p.en -= 1; const g = ring(s, x, y, R, CB.sporeD[t] * sqrt(run.pow.rhizo), GRO, t, { kick: 1.6 }); s.snd(tag('flash', GRO, 0, g), x); } else c.spore = k + 12; }
  if (T.rhizo > 2 && ++c.nod > CB.nodule) { c.nod = 0; if (n < s.st.need && !s.regrow.length) s.regrow.push(null), s.regrowGap = 5; }
  // named syntrophies
  if (c.loop <= k && s.syn('loop') && s.flux.cyano.rate > .15 && s.flux.aerobe.rate > .15) { if (any(s, x, y, body + 90)) { c.loop = k + CB.loopEvery; for (let q = 0; q < 6; q++) { const a = q / 6 * TAU + k * .01; boom(s, x + cos(a) * (body + 42), y + sin(a) * (body + 42), 46, 13 * sqrt(run.pow.cyano * run.pow.aerobe), OX, SUG, 1, 2, 2 + q * 4); } } else c.loop = k + 15; }
  if (c.cable <= k && s.syn('cable') && num('aerobe')) c.cable = k + (web(s, x, y, 6 + 2 * T.sulfur, 130 + body, 5 * sqrt(run.pow.sulfur * run.pow.aerobe), SUL, 1 + (T.sulfur > 1 ? 1 : 0), 24, false) ? CB.cableEvery : 9);
  if (c.sun <= k && s.syn('lantern') && num('vibrio')) { if (any(s, x, y, 170)) { c.sun = k + CB.sunEvery; const m = 6 + T.vibrio * 2; for (let q = 0; q < m; q++) lance(s, x, y, q / m * TAU + k * .013, 180 + T.vibrio * 20, 5, 10 * run.pow.vibrio, LIT, { tier: 1, thru: true }); s.snd(tag('flash', LIT, 0, 2), x); } else c.sun = k + 12; }
  // the third level: syntrophies that meet
  if (c.column && c.col <= k && room) { if (any(s, x, y, 150)) { c.col = k + CB.columnEvery; field(s, x, y - body, CB.fieldR[2], OX, 2); field(s, x, y + body, CB.fieldR[2], SUL, 2); boom(s, x, y, 180, CB.column, SUL, OX, 3, 1, 32, { own: true, thru: true }); s.snd('vent:sul+ox:3', x); } else c.col = k + 15; }
  }
  // the queue
  const Q = s.bq; if (Q.length) { let w = 0; const L = Q.length; for (let q = 0; q < L; q++) { const b = Q[q]; if (--b.t > 0 || (c.fires <= 0 && !b.own)) { Q[w++] = b; continue; } if (!b.own) c.fires--; fire(s, b); } for (let q = L; q < Q.length; q++) Q[w++] = Q[q]; Q.length = w; }
  // rings roll outward, fields and clouds work on what floats in them
  for (let q = s.rings.length - 1; q >= 0; q--) { const o = s.rings[q]; if (++o.t > o.T) { s.rings.splice(q, 1); continue; } if (!o.tier) continue; const r0 = o.R * (o.t - 1) / o.T, r1 = o.R * o.t / o.T; s.near(o.x, o.y, r1, (i, dx, dy) => { const e = hypot(dx, dy) || 1; if (e < r0 || e >= r1 || !THREAT[s.ty[i]] || (BOSSY[s.ty[i]] && ++o.b > CB.bossHits) || (!o.thru && !s.los(o.x, o.y, s.x[i], s.y[i]))) return; strike(s, i, o.d, o.p2 && s.r() < CB.split ? o.p2 : o.p, dx / e * o.kick, dy / e * o.kick, 0); }); }
  for (const L of [s.fields, s.clouds]) for (let q = L.length - 1; q >= 0; q--) { const f = L[q]; if (--f.t <= 0) { L.splice(q, 1); continue; } if ((f.t + floor(f.sd)) % 12) continue; let b = 0;
    if (f.tier > 1 && L === s.clouds) { const j = s.target(f.x, f.y, f.r + 70); if (j >= 0) { const dx = s.x[j] - f.x, dy = s.y[j] - f.y, e = hypot(dx, dy) || 1; f.x += dx / e * 5; f.y += dy / e * 5; } }
    s.near(f.x, f.y, f.r, i => { if (THREAT[s.ty[i]] && !(BOSSY[s.ty[i]] && ++b > CB.bossHits)) strike(s, i, f.d, f.p2 && s.r() < CB.split ? f.p2 : f.p, 0, 0, 1); }); if (f.p === GRO && hypot(f.x - x, f.y - y) < f.r + body) mend(s, .5); }
  dash(s, body);
}
// The water you dashed through is hit by what you carry.
function dash(s, body) {
  const c = s.cb, p = s.s, jet = s.run.mut.jet || 0; if (p.dash > 0) { if (!c.path) { c.path = []; c.p = pay(s); s.ownWake = !!(c.p || jet); } if (s.tick % 3 === 0) c.path.push(p.x, p.y); return; }
  const P = c.path; if (!P) return; c.path = null; if (!s.ownWake || P.length < 4) return; P.push(p.x, p.y); const g = max(1, grant(s, min(3, jet), jet < 3)); s.fx('blow', p.x, p.y, body, { car: 'dash', ink: nm(c.p) || null, tier: g, T: [0, 20, 60, 150][g], w: body * 1.6, pts: P });
  for (let q = 0; q < P.length; q += 4) { area(s, P[q], P[q + 1], body + 8, p.dashDmg * CB.wake[jet], c.p, { kick: 1.5 }); if (c.p && jet > 1) field(s, P[q], P[q + 1], body, c.p, min(jet, 2)); } if (jet > 2) boom(s, p.x, p.y, 170, p.dashDmg * 1.4, c.p, pay2(s, c.p), 3, 0, 2, { own: true, thru: true, kick: 4 });
}
