// WORLD TEAM. The seal over each way out: a plug that closes the throat in the roof. One rule in all five strata: a small body cannot get through, a grown one can.
//
// Every cell you gain makes a piece fall off the lower face. When you are large enough only the last layer is left (ripe): press against it and it breaks.
// Too small and you press: it gives a little, sheds grains and pushes you back. In a boss layer the last layer holds as long as the boss lives (held).
//   vent crust    mineral crust precipitated over the opening          mat skin     leathery sheets of the mat itself
//   sediment lining  grains glued by the nematode, which keeps repairing it          soil roots   strands grown across
//   leaf stoma    two guard cells pressed shut: a leaf keeps its stomata closed while it is infected, so the giant phage must die first
// When the tide forces the way it bursts at once, both exits, without you.
//
// sim.seal = { kind, st 'shut' | 'breaking' | 'open' (of the exit that is furthest), t, k 0..1, touch, ripe, held, at: [plug], plugs: the same array }
// plug     = { x, y, w, h (px, centre and size), hw, top, bot (px), st, t, k, ripe, held, forced, touch (ticks since pressed, 9999 = never), push 0..1, bulge (px, + is up) }
// Sounds: sealpress:kind  sealstep:kind:percent  sealcrack:kind  sealbreak:kind  sealburst:kind  sealopen:kind.   fx: sealgrit sealstep sealbreak sealburst sealopen.   event: sealno {need, have, held}
// Nothing is saved: everything here follows from the world and the body on entering a layer.
import { TW, TH, T, W, RUBBLE, THROAT, sealed } from './gen.js';
import { PREY, BOSSY } from './data.js';
import { stepLight } from './matter.js'; import { hypot } from './px.js';
const { min, max, abs, floor } = Math, FW = TW >> 1, FN = FW * (TH >> 1);
export const KIND = { vent: 'crust', mat: 'skin', sediment: 'lining', soil: 'roots', leaf: 'stoma' };
export const SEALT = { press: 24, strain: 34, open: 70, burst: 24, drop: 5, near: 700, hit: 9, exit: 44 }; // ticks: between two refusals, pressing until it breaks, breaking, bursting, between two falling pieces; px; damage; px from the top at which you are through
export function initSeal(s) {
  const at = (s.w.plugs || []).map((p, i) => ({ x: p.x * T + 2, y: (THROAT.top + p.bot + 1) * T / 2, w: (p.hw * 2 + 1) * T, h: (p.bot + 1 - THROAT.top) * T, hw: (p.hw + .5) * T, top: THROAT.top * T, bot: (p.bot + 1) * T, i, bits: p.bits, next: 0, n: p.bits.filter(b => !b.bind).length,
    st: 'shut', t: 0, k: 0, ripe: false, held: false, forced: false, touch: 9999, push: 0, press: 0, strain: 0, bulge: 0, bv: 0 }));
  s.seal = { kind: KIND[s.st.id], st: 'shut', t: 0, k: 0, touch: 9999, ripe: false, held: false, base: s.s.cells.length, at, plugs: at };
}
// one piece comes off: some of it falls as rubble, the rest is gone
function drop(s, b, share = .5) { s.unseal = true; for (const c of b.c) if (sealed(s.g[c])) s.put(c, s.r() < share ? RUBBLE : W); s.unseal = false; }
const say = (s, name, p, tail = '') => s.snd(name + ':' + s.seal.kind + tail, p.x);
// a cell of yours touches the lower face
function touching(s, p, reach) {
  let n = 0; for (const c of s.s.cells) { if (abs(c.x - p.x) > p.hw + 4 || c.y > p.bot + c.r + 6) continue; for (let q = -1; q < 2; q++) { const y = (c.y - c.r - reach) >> 2, x = (c.x + q * 4) >> 2; if (y >= 0 && x >= 0 && x < TW && sealed(s.g[y * TW + x])) { n++; break; } } } return n;
}
function start(s, p, forced) {
  p.st = 'breaking'; p.t = 0; p.forced = forced; p.k = 1; p.push = 0; p.bv = forced ? 5 : 3; const at = p.bits.slice(p.next); for (const b of at) b.at = forced ? 1 + floor(s.r() * 8) : 2 + floor((.12 + .62 * min(1, abs(b.x * T + 2 - p.x) / p.hw) + s.r() * .2) * (SEALT.open - 8)); // from the middle outwards
  say(s, forced ? 'sealburst' : 'sealbreak', p); s.fx(forced ? 'sealburst' : 'sealbreak', p.x, p.y, p.w); s.ev('shake', p.x, p.bot); s.ev(forced ? 'sealburst' : 'sealbreak', p.x, p.bot);
}
// called when you are large enough and nothing holds it any more, or when the tide forces the way
export function openSeal(s, forced) {
  const S = s.seal; if (!S) return; S.k = 1; S.held = false; S.ripe = !forced; for (const p of S.at) { if (p.st !== 'shut') continue; p.held = false; p.k = 1; if (forced) start(s, p, true); else p.ripe = true; }
}
// falling pieces crush small life, the rush of water throws it aside
function shove(s, p, R, dmg) { s.near(p.x, p.bot + 14, R, (i, dx, dy) => { if (BOSSY[s.ty[i]]) return; const d = hypot(dx, dy) || 1; if (dmg && !PREY[s.ty[i]]) s.hit(i, dmg, dx / d * 3, 2); else { s.vx[i] += dx / d * .5; s.vy[i] += .5; } }); }
function shut(s, p) {
  const S = s.seal, me = s.s, I = s.in; p.k = S.k; p.held = S.held; p.ripe = S.ripe;
  const due = p.ripe || p.held ? p.n : floor(p.k * p.n + 1e-6), far = hypot(p.x - me.x, p.bot - me.y); // pieces that should be gone by now come off one after the other
  if (p.next < due && s.tick % SEALT.drop === 0) { const b = p.bits[p.next++], first = !p.fall; p.fall = p.next < due; drop(s, b, .7); s.fx('sealstep', b.x * T + 2, b.y * T + 4, b.c.length); p.bv += .5; if (first && far < SEALT.near) say(s, 'sealstep', p, ':' + Math.round(p.k * 100)); shove(s, { x: b.x * T, bot: b.y * T }, 22, SEALT.hit); }
  const n = far < 260 ? touching(s, p, 4) || (p.ripe ? touching(s, p, 9) : 0) : 0, up = I.y < -.25 || me.dash > 0; let want = 0;
  if (n && p.ripe) { // large enough: it creaks, then it goes
    p.touch = 0; p.strain += up ? 1 : .4; want = 7; p.push = min(1, p.strain / SEALT.strain); if (p.strain >= (p.cr || 0) * 12 + 1) { p.cr = (p.cr || 0) + 1; say(s, 'sealcrack', p); s.fx('sealgrit', p.x + s.r.r(-p.hw, p.hw) * .8, p.bot - 32, 6); }
    if (p.strain >= SEALT.strain) { start(s, p, false); return; }
  } else if (n && up) { // too small: it gives, then it pushes back
    if (p.touch > 240) s.ev('sealno', p.x, p.bot, { need: s.st.need, have: me.cells.length, held: p.held }); p.touch = 0; p.press++; p.push = min(1, p.press / 12); want = 6;
    if (p.press % SEALT.press === 10) {
      say(s, 'sealpress', p); p.bv = -2.6; let gx = 0, gy = 0, m = 0; for (const c of me.cells) if (abs(c.x - p.x) < p.hw + 10 && c.y < p.bot + 60) { c.vy += 2.4; gx += c.x; gy = max(gy, c.y); m++; } gx = m ? gx / m : p.x; s.fx('sealgrit', gx, p.bot - 4, 4);
      for (let q = 0; q < 3; q++) { const x = floor((gx + s.r.r(-26, 26)) / T); for (let y = THROAT.bot + 2; y > THROAT.bind; y--) { const c = y * TW + x; if (s.g[c] === W && sealed(s.g[c - TW])) { s.put(c, RUBBLE); break; } } }
    }
  } else { p.press = 0; p.push = max(0, p.push - .08); if (p.strain > 0) p.strain -= .25; else p.cr = 0; }
  p.bv = (p.bv + (want - p.bulge) * .1) * .84; p.bulge += p.bv;
}
function breaking(s, p) {
  const end = p.forced ? SEALT.burst : SEALT.open; for (const b of p.bits) if (b.at && p.t >= b.at) { b.at = 0; drop(s, b, p.forced ? .3 : .6); s.fx('sealstep', b.x * T + 2, b.y * T + 4, b.c.length); }
  if (p.t === (p.forced ? 3 : 20)) shove(s, p, p.forced ? 110 : 64, SEALT.hit * (p.forced ? 2 : 1)); p.bulge *= .8;
  if (p.t < end) return;
  p.st = 'open'; p.t = 0; p.bulge = p.bv = 0; for (const b of p.bits) drop(s, b, 0); s.dirty = true; stepLight(s); s.bfs(); say(s, 'sealopen', p); s.fx('sealopen', p.x, p.y, p.w);
}
// the rush after it opened: first the water from above falls in and clears the chamber, then the way draws you up. Light comes with it
function rush(s, p) {
  const age = p.t + (p.st === 'open' ? (p.forced ? SEALT.burst : SEALT.open) : 0); if (age > 190) return;
  if (age < 90 && age % 2 === 0) shove(s, p, 90, 0);
  if (p.st === 'open') for (const c of s.s.cells) if (abs(c.x - p.x) < p.hw + 30 && c.y < p.bot + 110) { c.vy -= p.forced ? .09 : .035; c.vx += (p.x - c.x) * .0012; }
  const deep = min(20, age >> 2); for (let y = 0; y < deep; y++) for (let x = -5 - (y >> 2); x <= 5 + (y >> 2); x++) { const c = y * FW + (p.x >> 3) + x; if (c >= 0 && c < FN && !s.block[c]) s.lum[c] = 1; }
}
const RANK = { shut: 0, breaking: 1, open: 2 };
export function stepSeal(s) {
  const S = s.seal; if (!S) return; const need = s.st.need - S.base, have = s.s.cells.length - S.base; S.k = max(S.k, s.ready ? 1 : need > 0 ? max(0, min(1, have / need)) : 1); S.held = S.k >= 1 && !!s.st.boss && !s.bossDone;
  for (const p of S.at) { p.t++; if (p.touch < 9999) p.touch++; if (p.st === 'shut') shut(s, p); else { if (p.st === 'breaking') breaking(s, p); rush(s, p); } }
  let b = S.at[0]; for (const p of S.at) if (RANK[p.st] > RANK[b.st] || (p.st === b.st && p.touch < b.touch)) b = p; if (b) { S.st = b.st; S.t = b.t; S.touch = b.touch; }
}
// the exit you are swimming out through, or null
export function exitAt(s) {
  const S = s.seal; if (!S) return null; for (const p of S.at) if (p.st === 'open' && p.t > 20 && abs(s.s.x - p.x) < p.hw + 8 && s.s.y < SEALT.exit) return s.exits[p.i]; return null;
}
