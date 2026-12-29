// WORLD TEAM: the matter simulation (cellular automaton), chemistry diffusion and light. All take the Sim instance.
// Solid changes go through s.put(index, type) so walkability stays in sync; loose matter is written directly and marks s.dirty.
//
//   DET    falls, sinks through gas, rots into sugar. Food.
//   BRINE  acid sulfide water. Falls, pools, fills the su field. Eats SOFT, ROOT, BONE and is used up by it. ROCK, SULF and FILM resist.
//   GAS    oxygen. Rises, pools under ceilings, leaks into the o2 field (which burns anaerobes).
//   MAT    one-tile film on any surface. Lives on light or sulfide, in light it bubbles GAS and leaks sugar. Dead mat falls as DET.
//   RUBBLE what falls off a seal (src/seal.js). Sinks fast through everything loose, passes through bodies, crumbles away. SEAL and BIND: nothing here touches them.
//   FLOC   clump of debris that hangs in the water. Gives way to a slow body, tears when dashed through, shot or burnt: one tile in eight falls as DET. Loose ends rot.
//   THREAD bacterial threads. A body passes, a dash cuts them, large hunters are held up. In the vent they take up sulfide, in lit mat they give oxygen and sugar. They grow back (s.w.threads).
//   Pools of oxygen under a soft ledge and acid eating through it from above are how accidents start.
//   Dashing through a pool splashes it; lakes often have oxygen under the roof.
//   BRINE + GAS  flash: heat hurts everything close, and native sulfur (SULF) precipitates as a crust. 2 H2S + O2 > 2 S + 2 H2O
//   BRINE + dissolved oxygen  a still surface slowly crusts over with SULF: hosting cyanobacteria next to a lake turns it into ore.
//   Dashing into oxygen with brine close by, or straight up out of a brine pool,  ignites the pocket on purpose: one big flash per dash, paid for with one scorched cell.
//   BRINE + MAT  the mat dies and falls as DET.
// Contact effects on the player and on organisms are applied here (contact, flash), nowhere else.
import { TW, TH, T, W, SOFT, DET, SULF, FILM, ROOT, BONE, BRINE, GAS, MAT, SEAL, BIND, RUBBLE, FLOC, THREAD, solid } from './gen.js';
import { PREY, THREAT, STILL, BOSSY } from './data.js'; import { hypot } from './px.js'; import { lamp } from './fauna.js';
const FW = TW >> 1, FH = TH >> 1, FN = FW * FH, { min, max, floor, abs } = Math;
export const TUNE = {
  acid: 2.5, acidEvery: 24, acidDrag: .93,      // damage per cell per interval while in brine; one sulfur host halves it, two are immune
  acidFoe: 4, burnFoe: 4,                       // per 8 ticks: phage, ciliate, amoeba in brine; clostridium in oxygen
  flash: 3, flashEvery: 20, flashFoe: 6, flashR: 15, // brine meets oxygen; a cell is burnt at most once per interval
  igniteReach: 4, igniteWet: 60, igniteR: 64, igniteFoe: 28, igniteEvery: 30, // a dash into oxygen with brine within reach (tiles), or with a body that was in brine less than igniteWet ticks ago: one blast per dash, radius in px, damage to organisms
  splash: 6,                                    // squared speed (px per tick) above which a body throws brine around; a dash is 16
  oxygen: 1.2, graze: .5, grazeE: .8,           // pool oxygen per bubble; biomass and energy per mat tile
  maxBrine: 1500, maxGas: 700, maxMat: 1500, maxDet: 900,
  crumb: .1, snag: .55,                        // share of a torn clump that is food; speed a large hunter keeps per 2 ticks in threads
};
// light at the top of each stratum, and how much of it a solid block lets through (mats and leaves are translucent). Systems balances photosynthesis on this: do not make mat darker
const CLEAR = { vent: .74, mat: .88, sediment: .78, soil: .78, leaf: .9 };
// the roof of rock (gen.js) lets through what the broken ground there used to: ROOF is the share of CLEAR it applies, chosen so that the strata are as light as before it was closed
export const ROOF = { vent: 1, mat: .07, sediment: .31, soil: .15, leaf: 0 }, ROOF0 = 3, ROOF1 = 8; // field rows
const TOP = { vent: 0, mat: .95, sediment: .4, soil: .5, leaf: 1 };
export function stepLight(s) {
  const L = s.lt, g = s.block, top = TOP[s.st.id], wall = CLEAR[s.st.id], roof = wall ** ROOF[s.st.id]; for (let x = 0; x < FW; x++) L[x] = top;
  for (let y = 1; y < FH; y++) for (let x = 0, thru = y >= ROOF0 && y < ROOF1 ? roof : wall; x < FW; x++) { const u = (y - 1) * FW + x, a = L[u - (x > 0 ? 1 : 0)], b = L[u + (x < FW - 1 ? 1 : 0)]; L[y * FW + x] = (L[u] * .7 + (a + b) * .15) * (g[y * FW + x] ? thru : .9965); }
}
function diffuse(s, f, d, dec) {
  const { tmp, block } = s;
  for (let y = 1; y < FH - 1; y++) for (let c = y * FW + 1, e = y * FW + FW - 1; c < e; c++) { if (block[c]) { tmp[c] = 0; continue; } const v = f[c]; let q = 0; if (!block[c - 1]) q += f[c - 1] - v; if (!block[c + 1]) q += f[c + 1] - v; if (!block[c - FW]) q += f[c - FW] - v; if (!block[c + FW]) q += f[c + FW] - v; tmp[c] = (v + q * d) * dec; }
  f.set(tmp);
}
export function stepChem(s) {
  diffuse(s, s.o2, .2, .9965); diffuse(s, s.su, .21, .997); diffuse(s, s.sg, .17, .996);
  const V = s.w.vents; for (let i = 0; i < V.length; i++) { const v = V[i], c = s.fi(v.x * T, v.y * T - 8); for (let k = 0; k < 4; k++) { const q = c + (k === 1 ? -FW : k === 2 ? -1 : k === 3 ? 1 : 0); if (q < 0) continue; s.su[q] = min(1, s.su[q] + .5 * v.p); s.sg[q] = min(1, s.sg[q] + .06); } }
  if (s.st.id !== 'vent') for (let i = 0; i < 260; i++) { const c = floor(s.r() * FN); if (!s.block[c] && s.lt[c] > .3) { s.o2[c] = min(1, s.o2[c] + s.lt[c] * .4); s.sg[c] = min(1, s.sg[c] + .15); } }
}
let sim = null, heat = 0; const burn = k => { if (!PREY[sim.ty[k]] && !BOSSY[sim.ty[k]]) sim.hit(k, heat); }; // shared so a flash allocates nothing
let flashes = 0; // per tick, only limits effects
const add = (f, c, v) => { f[c] = min(1, f[c] + v); };
const clearOfBody = (s, x, y, d) => { const C = s.s.cells; for (let k = 0; k < C.length; k++) if (abs(C[k].x - x) < d && abs(C[k].y - y) < d) return false; return true; };
const anchored = (g, i) => solid(g[i + TW]) || solid(g[i - TW]) || solid(g[i + 1]) || solid(g[i - 1]);
// brine at i meets oxygen at j
function flash(s, i, j) {
  const g = s.g, x = i % TW * T + 2, y = floor(i / TW) * T + 2; g[i] = g[j] = W; s.dirty = true;
  if (s.r() < .5 && (anchored(g, i) || g[i + TW] === BRINE) && clearOfBody(s, x, y, 26)) s.put(i, SULF);
  if (flashes++ > 5) return; const f = s.fi(x, y); for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const q = f + b * FW + a; if (q >= 0 && q < FN) s.lum[q] = 1; }
  s.fx('spark', x, y); if (flashes === 1) s.snd('flash', x);
  sim = s; heat = TUNE.flashFoe; s.near(x, y, TUNE.flashR, burn);
  if (s.s.dash > 0 || s.mc.lit > s.tick) return; // while dashing only the ignition itself burns you
  const C = s.s.cells; for (let k = C.length - 1; k >= 0; k--) { const c = C[k]; if (c && hypot(c.x - x, c.y - y) < c.r + TUNE.flashR * .6 && !(c.burnt > s.tick)) { c.burnt = s.tick + TUNE.flashEvery; s.hurt(c, TUNE.flash, 'flash'); } }
}
// open water sideways with a way on (down for brine, up for gas) within a few tiles; anything else keeps pools flat and still
const seek = (g, i, dir, fall) => { for (let d = 1; d < 7; d++) { const c = i + dir * d; if (g[c] !== W) return false; if (g[c + fall] === W) return true; } return false; };
// brine() and gas() return 1 when they moved one tile to the right, so the scan does not pick them up again
function brine(s, i, y) {
  const g = s.g, r = s.r, k = r() < .5 ? 1 : -1, d = i + TW, b = g[d], w = s.w; if (w.calm && y > w.start.y - w.calm && abs(i % TW - w.start.x) < w.calm && r() < .12) { g[i] = W; s.dirty = true; return 0; } add(s.su, (y >> 1) * FW + (i % TW >> 1), .03);
  let to = -1; if (b === W) to = d; else if (b === GAS) return flash(s, i, d), 0; else if (g[i + 1] === GAS) return flash(s, i, i + 1), 0; else if (g[i - 1] === GAS) return flash(s, i, i - 1), 0; else if (g[i - TW] === GAS) return flash(s, i, i - TW), 0;
  else if (g[i + k] === W && g[d + k] === W) to = d + k; else if (g[i + k] === W && (g[i - TW] === BRINE || seek(g, i, k, TW))) to = i + k;
  if (to >= 0) { g[i] = W; g[to] = BRINE; s.dirty = true; return to - i === 1 ? 1 : 0; }
  // settled: gnaw at whatever holds it
  const q = r(), j = i + (q < .4 ? TW : q < .6 ? 1 : q < .8 ? -1 : -TW), t = g[j], jy = floor(j / TW), jx = j % TW; if (t === MAT) { if (r() < .2) { g[j] = DET; s.dirty = true; } return 0; }
  if (t === DET) { if (r() < .02) { g[j] = W; s.dirty = true; } return 0; }
  if ((t === SOFT || t === ROOT || t === BONE) && jx > 4 && jx < TW - 5 && jy > 9 && jy < TH - 5 && r() < (t === SOFT ? .02 : .005)) { s.put(j, t === ROOT ? DET : W); s.fx('crumb', jx * T + 2, jy * T + 2, 4); if (r() < .4) { g[i] = W; s.dirty = true; } return 0; }
  const f = (y >> 1) * FW + (i % TW >> 1); if (s.o2[f] > .4 && g[i - TW] === W && r() < .004) { s.o2[f] -= .3; if (clearOfBody(s, i % TW * T + 2, y * T + 2, 26)) s.put(i, SULF); return 0; }
  if (g[i - TW] === W && r() < (b === BRINE ? .0005 : .004)) { g[i] = W; s.dirty = true; } return 0;
}
function gas(s, i, y) {
  const g = s.g, r = s.r, f = (y >> 1) * FW + (i % TW >> 1), u = i - TW, k = r() < .5 ? 1 : -1; add(s.o2, f, .02);
  if (y < 4) { g[i] = W; s.dirty = true; return 0; }
  let to = -1; if (g[u] === W) to = r() < .8 ? u : -1; else if (g[i + k] === W && g[u + k] === W) to = u + k; else if (g[i + k] === W && (g[i + TW] === GAS || seek(g, i, k, -TW))) to = i + k;
  if (to >= 0) { g[i] = W; g[to] = GAS; s.dirty = true; return to - i === 1 ? 1 : 0; }
  if (g[i + TW] === W && s.o2[f] < .8 && r() < .0012) { g[i] = W; add(s.o2, f, .5); s.dirty = true; } return 0;
}
function mat(s, i, y, n) {
  const g = s.g, r = s.r, x = i % TW, f = (y >> 1) * FW + (x >> 1); if (!anchored(g, i)) { g[i] = DET; s.dirty = true; return; }
  const l = max(s.lt[f], s.lum[f]), h = s.su[f]; if (l < .1 && h < .1) { if (r() < .1) { g[i] = DET; s.dirty = true; } return; }
  if (l >= .1) { add(s.o2, f, .06); add(s.sg, f, .05); if (n.gas < TUNE.maxGas && r() < .1 * l) { const u = i + (g[i - TW] === W ? -TW : g[i + TW] === W ? TW : r() < .5 ? 1 : -1); if (g[u] === W) { g[u] = GAS; s.dirty = true; } } } else s.su[f] *= .85;
  if (r() < .02) { g[i] = DET; s.dirty = true; return; }
  if (n.mat < TUNE.maxMat && r() < .3) { const a = floor(r() * 3) - 1, b = floor(r() * 3) - 1, j = i + b * TW + a; if (g[j] === W && y > 10 && anchored(g, j)) { g[j] = MAT; s.dirty = true; } }
}
function thread(s, i, x, y) {
  const g = s.g, f = (y >> 1) * FW + (x >> 1); let c = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const t = g[i + b * TW + a]; if ((a || b) && (t === THREAD || solid(t))) c++; }
  if (!c) { g[i] = W; s.dirty = true; return; } if (s.st.id === 'vent') s.su[f] *= .7; else if (s.st.id === 'mat' && s.lt[f] > .1) { add(s.o2, f, .16); add(s.sg, f, .12); }
}
// Is this point well inside a clump of debris? Hunters may lose sight of what hides there.
export function inFloc(s, x, y) { x >>= 2; y >>= 2; if (x < 2 || y < 2 || x > TW - 3 || y > TH - 3) return false; const i = y * TW + x; let c = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (s.g[i + b * TW + a] === FLOC) c++; return c > 4; }
const torn = (s, i) => { s.g[i] = s.r() < TUNE.crumb ? DET : W; s.dirty = true; };
const flocFx = (s, x, y, n) => { s.fx('floc', x, y, n); if (!(s.mc.tore > s.tick)) { s.mc.tore = s.tick + 12; s.snd('floc', x); } };
// A burst in open water tears the clumps within R px. Returns how many tiles went.
export function breakFloc(s, x, y, R) {
  const g = s.g, X = x >> 2, Y = y >> 2, Q = min(16, Math.ceil(R / T)); let n = 0; for (let b = -Q; b <= Q; b++) for (let a = -Q; a <= Q; a++) if (a * a + b * b <= Q * Q && X + a > 1 && Y + b > 1 && X + a < TW - 2 && Y + b < TH - 2) { const i = (Y + b) * TW + X + a; if (g[i] === FLOC) { torn(s, i); n++; } } if (n) flocFx(s, x, y, n); return n;
}
// threads grow back where they were, big hunters are held up in them, harpoons go through clumps
function habitat(s) {
  const L = s.w.threads, g = s.g, r = s.r; if (L && L.length) { const i = L[floor(r() * L.length)]; if (g[i] === W && r() < .3 && (anchored(g, i) || g[i + 1] === THREAD || g[i - 1] === THREAD || g[i + TW] === THREAD || g[i - TW] === THREAD) && clearOfBody(s, i % TW * T + 2, floor(i / TW) * T + 2, 12)) { g[i] = THREAD; s.dirty = true; }
    for (let k = s.tick & 1; k < s.n; k += 2) { if (!s.on[k] || s.sz[k] < 6 || !THREAT[s.ty[k]] || BOSSY[s.ty[k]]) continue; const x = s.x[k] >> 2, y = s.y[k] >> 2; if (x > 0 && y > 0 && x < TW && y < TH && g[y * TW + x] === THREAD) { s.vx[k] *= TUNE.snag; s.vy[k] *= TUNE.snag; } } }
  for (const h of s.harps) if (s.tile(h.x, h.y) === FLOC) breakFloc(s, h.x, h.y, 6);
}
let four = new Int32Array(1); // the tiles in groups of four
export function stepMatter(s) {
  const g = s.g, r = s.r, o = s.tick % 6, o3 = o % 3, m = s.mc || (s.mc = { w: null, brine: 0, gas: 0, mat: 0, det: 0, b: 0, g: 0, m: 0, d: 0, wet: 0, lit: 0 });
  if (m.w !== s.w) { m.w = s.w; m.wet = m.lit = 0; m.brine = m.gas = m.mat = m.det = m.b = m.g = m.m = m.d = 0; } else if (o3 === 0) { m.brine = m.b; m.gas = m.g; m.mat = m.m; m.det = m.d; m.b = m.g = m.m = m.d = 0; } flashes = 0; if (four.buffer !== g.buffer) four = new Int32Array(g.buffer);
  // every third row from the bottom up: nothing can move twice in one pass, whichever way it goes
  for (let y = TH - 3 - o3; y > 1; y -= 3) for (let x = 2, i = y * TW + 2; x < TW - 2; x++, i++) { if (!(i & 3) && !(four[i >> 2] + 0x7d7d7d7d & 0x80808080)) { x += 3; i += 3; continue; } const t = g[i]; // four tiles at once: water and rock (types below DET) never do anything
    if (t < DET || (t > DET && t < BRINE && t !== FILM) || t === SEAL || t === BIND || t > THREAD) continue;
    if (t === DET) { m.d++; const q = r(); if (q < .0002) { g[i] = W; add(s.sg, (y >> 1) * FW + (x >> 1), .4); s.dirty = true; continue; } if (q < .7) continue; const d = i + TW, k = q < .85 ? 1 : -1, a = g[d], to = a === W || a === GAS || (a === BRINE && q > .95) ? d : g[d + k] === W && g[i + k] === W ? d + k : -1; if (to >= 0) { g[i] = to === d ? a : W; g[to] = DET; s.dirty = true; } }
    else if (t === BRINE) { m.b++; const k = brine(s, i, y); x += k; i += k; } else if (t === GAS) { m.g++; const k = gas(s, i, y); x += k; i += k; } else if (t === MAT) { m.m++; if (r() < .03) mat(s, i, y, m); }
    else if (t === RUBBLE) { const q = r(); if (q < .08) continue; const d = i + TW, k = q < .54 ? 1 : -1, a = g[d], to = a === W || a === GAS || a === BRINE ? d : g[d + k] === W && g[i + k] === W ? d + k : -1; if (to >= 0) { g[i] = to === d ? a : W; g[to] = RUBBLE; s.dirty = true; } else if (q > .996) { g[i] = W; s.dirty = true; } }
    else if (t === FLOC) { if (r() < .004) { let c = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (g[i + b * TW + a] === FLOC) c++; if (c < 3) { g[i] = r() < .3 ? DET : W; s.dirty = true; } } }
    else if (t === THREAD) { if (r() < .06) thread(s, i, x, y); }
    else if (o < 3 && --s.film[i] <= 0) s.put(i, W); }
  if (s.tick % 26 === 0 && m.det < TUNE.maxDet) { const p = r.pick(s.w.open); if (p.y < TH * .8 && g[p.y * TW + p.x] === W && hypot(p.x * T - s.s.x, p.y * T - s.s.y) > 150) { g[p.y * TW + p.x] = DET; s.dirty = true; } }
  source(s, m); habitat(s); contact(s);
}
// chimneys erupt and sulfide nodules weep in turns, lakes refill from their seep
function source(s, m) {
  const g = s.g, k = s.tick, S = s.w.seeps; if (k % 10 === 0) for (let i = 0; i < S.length; i++) { const c = S[i].y * TW + S[i].x; if (g[c] === W) { g[c] = BRINE; s.dirty = true; } }
  if (k % 9 || m.brine > TUNE.maxBrine) return; const V = s.w.vents; for (let i = 0; i < V.length; i++) { const v = V[i]; if (v.p < .7 || (v.p < 1 && k % 27) || (k + i * 317) % 1300 > 260) continue; let c = (v.y - 2) * TW + v.x; if (v.p === .7) for (let n = 0, rind = false; n < 14 && c < TW * (TH - 6) && (g[c] !== W || !rind); n++) { rind ||= solid(g[c]); c += TW; } if (g[c] === W) { g[c] = BRINE; s.dirty = true; } }
}
// a fast body throws droplets out of the pool, up to fourteen tiles high; under an oxygen roof that ends badly
function splash(s, i, x, y) {
  const g = s.g; if (s.r() > .3) return; let c = i, n = 0; while (n < 14 && g[c] === BRINE) { c -= TW; n++; } if (g[c] !== W) return; const top = 2 + floor(s.r() * 13), k = floor(s.r() * 3) - 1;
  for (let h = 0; h < top; h++) { const u = c - TW + (h % 2 ? k : 0), t = g[u]; if (t === GAS) return void flash(s, i, u); if (t !== W || floor(u / TW) < 5) break; c = u; } g[i] = W; g[c] = BRINE; s.dirty = true;
}
// nearest brine within reach of a gas tile, or -1
function brineNear(g, i) { const x = i % TW, y = floor(i / TW), R = TUNE.igniteReach; let best = -1, bd = R * R + 1; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const X = x + a, Y = y + b, d = a * a + b * b; if (d < bd && X > 1 && Y > 1 && X < TW - 2 && Y < TH - 2 && g[Y * TW + X] === BRINE) { bd = d; best = Y * TW + X; } } return best; }
// the player dashes into oxygen beside brine on purpose: the pocket around the spot burns in one blast, and the cell that touched it is scorched
// (view.js and ui.js read s.mc.wet, s.mc.lit, TUNE.ignite* and c.burnt, and listen for 'ignite': keep the names)
function ignite(s, c, i, j) {
  const g = s.g, x = j % TW, y = floor(j / TW), px = x * T + 2, py = y * T + 2; if (i >= 0) g[i] = W; s.mc.wet = 0; // the acid it carried is spent
  for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (a * a + b * b < 11 && x + a > 1 && x + a < TW - 2 && y + b > 1 && y + b < TH - 2 && g[j + b * TW + a] === GAS) g[j + b * TW + a] = W;
  s.dirty = true; lamp(s, px, py, 6);
  breakFloc(s, px, py, TUNE.igniteR); s.fx('ignite', px, py); s.snd('ignite', px); s.ev('ignite', px, py); sim = s; heat = TUNE.igniteFoe; s.near(px, py, TUNE.igniteR, burn);
  if (!(c.burnt > s.tick)) { c.burnt = s.tick + TUNE.flashEvery; s.hurt(c, TUNE.flash, 'flash'); }
}
function contact(s) {
  const g = s.g, k = s.tick, C = s.s.cells, p = s.s, m = s.mc; let host = -1, tore = 0;
  cells: for (let a = C.length - 1; a >= 0; a--) { const c = C[a]; if (!c) continue; const R = c.r, x0 = max(0, (c.x - R) >> 2), x1 = min(TW - 1, (c.x + R) >> 2), y0 = max(0, (c.y - R) >> 2), y1 = min(TH - 1, (c.y + R) >> 2); let acid = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * TW + x, t = g[i]; if (t < BRINE || (t > MAT && t !== FLOC && t !== THREAD)) continue; const dx = x * T + 2 - c.x, dy = y * T + 2 - c.y; if (dx * dx + dy * dy > R * R) continue;
      if (t === FLOC) { if (p.dash > 0) { torn(s, i); tore++; } else if (((k + i) & 3) === 0) { const j = i + (abs(dx) > abs(dy) ? Math.sign(dx) : Math.sign(dy) * TW); if (g[j] === W) { g[j] = FLOC; g[i] = W; s.dirty = true; } } continue; } // it gives way
      if (t === THREAD) { if (p.dash > 0) { g[i] = W; s.dirty = true; s.feed(.25, .3, x * T, y * T, true); s.fx('thread', x * T + 2, y * T + 2); } else { c.vx *= .985; c.vy *= .985; } continue; }
      if (t === GAS && p.dash > 0 && !(m.lit > k)) { const b = brineNear(g, i); if (b >= 0 || (m.wet > 0 && k - m.wet < TUNE.igniteWet)) { m.lit = k + TUNE.igniteEvery; ignite(s, c, b, i); continue cells; } }
      if (t === BRINE) { acid++; if (!(m.lit > k) && c.vx * c.vx + c.vy * c.vy > TUNE.splash) splash(s, i, x, y); } else { g[i] = W; s.dirty = true; if (t === GAS) { p.ox = min(30, p.ox + TUNE.oxygen); s.fx('trade', x * T, y * T); } else s.feed(TUNE.graze, TUNE.grazeE, x * T, y * T); } }
    if (acid) { m.wet = k; c.vx *= TUNE.acidDrag; c.vy *= TUNE.acidDrag; if (acid > 1 && (k + a * 5) % TUNE.acidEvery === 0) { if (host < 0) host = s.count('sulfur'); if (host < 2) s.hurt(c, TUNE.acid / (1 + host), 'brine'); } } }
  if (tore) flocFx(s, p.x, p.y, tore);
  for (let i = k & 7; i < s.n; i += 8) { if (!s.on[i]) continue; const ty = s.ty[i]; if (!THREAT[ty] || STILL[ty] || BOSSY[ty]) continue; const x = s.x[i] >> 2, y = s.y[i] >> 2; if (x < 0 || y < 0 || x >= TW || y >= TH) continue; const t = g[y * TW + x]; if (t === BRINE) { if (s.vx[i] * s.vx[i] + s.vy[i] * s.vy[i] > TUNE.splash) splash(s, y * TW + x, x, y); if (ty !== 1) s.hit(i, TUNE.acidFoe); } else if (t === GAS && ty === 1) { g[y * TW + x] = W; s.dirty = true; s.hit(i, TUNE.burnFoe); } }
}
