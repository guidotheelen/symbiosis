// WORLD TEAM. Procedural strata, Terraria-style: base geometry per stratum in layers, set pieces, landmarks, then a guaranteed way through.
//
// generate(seed, stratumId, mods) returns (all coordinates in tiles, multiply by T for pixels):
//   g        Uint8Array TW*TH of tile types     start {x,y}     exits [{x,y} x2]     r, n  the world's rng and noise
//   vents    [{x,y,p}] sulfide sources; p >= 1 is a chimney that erupts BRINE, p .7 a nodule that weeps it
//   seeps    [{x,y}] points that keep a brine lake topped up
//   open     [{x,y}] open spawn points connected to the start; never inside a sealed site
//   calm     radius around the start where brine boils off (0 = none)
//   spot(minD, sep, list, y0, y1)  a spawn point away from the start and from everything in list
//   sites    [{x, y, kind, r, sealed, rare}] discoveries and tactical places, (x,y) is open water you can swim or dig to
//     kinds: lake     basin of BRINE under a gallery; outside the vent often with oxygen under the roof: do not splash
//            geode    crystal lined cavity (SULF or BONE), gas under the roof (not in the vent: no oxygen yet)         sealed
//            chamber  quiet room behind a soft plug     sealed, rare: true = put a rare symbiont here
//            nodule   the same, grown inside a root     sealed, rare
//            chimney  collapsed vent chimney lying on its side, hollow, sulfur walls
//            dome     giant stromatolite with an oxygen pocket under it
//            fall     dead whale: spine, ribs and skull in a hall full of detritus
//            fossil   ammonite     druse  leaf crystal     stoma  leaf breathing chamber
//            arena    wide hall on a main route     choke  narrow stretch of a main route
//   nests    [{kind, x, y, r, a}] places made for one species of src/fauna.js: (x,y) is open water, a the angle that points out of a hole
//   habs     [{kind, x, y, r, spots: [{x, y, a}]}] places for small life; spots are in open or loose water, a points away from the surface
//            floc  debris clump, all strata     veil  sulfur threads under an overhang (vent)     net  cyanobacterial threads across the water (mat)
//            shell  empty diatom (sediment)     grain  sand grain with a coat of threads (soil)     moss  leaflet of closed cells with living mat inside (leaf)
//   threads  tile indices where THREAD belongs; matter.js lets it grow back there
//   plugs    one per exit: the seal that closes its throat. {x, bot, hw, bits} in tiles; each bit is a chunk of tiles that comes off as one piece:
//            {o: 0..1 when it goes as the seal gives way, bind: part of the last layer, x, y, c: [tile indices]}. src/seal.js brings them to life.
//   Plugs of sealed sites are SOFT, so the unmodified body can always dig in and out. No brine starts near the player in the first two strata.
import { rng, hypot } from './px.js';
export const TW = 304, TH = 368, T = 4, WW = TW * T, WH = TH * T;
export const W = 0, ROCK = 1, SOFT = 2, DET = 3, SULF = 4, FILM = 5, ROOT = 6, BONE = 7;
// Moving matter (never solid; body and organisms pass through): acid sulfide brine, oxygen bubble, living microbial mat. Effects on cells live in matter.js.
export const BRINE = 8, GAS = 9, MAT = 10;
// The closed exits: SEAL is the bulk and BIND the last layer. Solid for everybody, nothing but src/seal.js may change them. RUBBLE is what falls off: loose, not food, never in the way.
export const SEAL = 11, BIND = 12, RUBBLE = 13, sealed = t => t === SEAL || t === BIND;
// Habitats. FLOC: loose clump of debris, hides small life, tears when dashed through. THREAD: bacterial threads, slow large hunters. Both let everybody through. GLASS: empty shell of a diatom, solid and too hard to digest.
export const FLOC = 14, THREAD = 15, GLASS = 16;
const HARD = Uint8Array.from({ length: 256 }, (_, t) => +((t !== W && t !== DET && t < 8) || t === SEAL || t === BIND || t === GLASS));
export const solid = t => HARD[t] === 1;
const { floor, sin, cos, abs, min, max, PI } = Math;
const AT9 = [0, 0, -1, 0, 1, 0, 0, -1, 0, 1, -1, -1, 1, -1, -1, 1, 1, 1];
export function noise(seed) { const h = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 982451653) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const v = (x, y) => { const i = floor(x), j = floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - w) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * w; };
  const f = (x, y, o = 3) => { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += v(x, y) * a; t += a; x *= 2.03; y *= 2.03; a *= .5; } return s / t; };
  // Voronoi: distance to nearest and second nearest feature point, plus a cell id
  f.vor = (x, y, jit = .9) => { const i = floor(x), j = floor(y); let a = 9, b = 9, I = 0, J = 0; for (let k = 0; k < 9; k++) { const X = i + AT9[k * 2], Y = j + AT9[k * 2 + 1], far = b + jit / 2 + 1e-9; if (abs(X + .5 - x) > far || abs(Y + .5 - y) > far) continue; // its own cell first: most of the others are then too far to matter
    const dx = X + .5 + (h(X, Y) - .5) * jit - x, dy = Y + .5 + (h(X + 91, Y - 37) - .5) * jit - y, d = hypot(dx, dy); if (d < a) { b = a; a = d; I = X; J = Y; } else if (d < b) b = d; } return [a, b, h(I + 7, J + 3)]; };
  return f; }
export const THROAT = { hw: 11, bot: 14, bind: 5, top: 3 }; // half width and rows of the way out, in tiles
// The seal of one exit, cut into chunks that belong to the stratum. Lower chunks always go first, so it thins and is never pierced: rows top..bind stay whole until the end.
function plug(g, n, id, e) {
  const { hw, bot, bind, top } = THROAT, bits = new Map(), N = (a, b) => n(a + e.x * 3.7, b + 11, 1);
  for (let y = 0; y <= bot; y++) for (let i = -hw - 5; i <= hw + 5; i++) { const w = y > 6 && y < 12 ? hw + 3 : hw, c = y * TW + e.x + i; if (abs(i) > w) { g[c] = ROCK; continue; } g[c] = W; if (y < top) continue;
    const u = i / hw, B = y <= bind; let a, b, o; // a, b: which chunk; o: 0 goes first
    if (B) { a = floor((i + 40) / 4); b = 99; o = min(1, abs(u)); }
    else {
      if (y > bot - (id === 'leaf' ? 0 : id === 'mat' ? 0 : 1) - floor(u * u * 2.6 + (id === 'vent' ? N(i * .4, 3) * 1.6 : 0))) continue; // the lower face sags in the middle
      const d = bot - y; // 0 at the lower face
      if (id === 'mat') { b = d / 2 | 0; a = floor((i + 40 + b * 3) / 7); } // sheets that peel
      else if (id === 'sediment') { b = d / 3 | 0; a = floor((i + 40 + (b & 1) * 2) / 4); } // grains
      else if (id === 'soil') { b = d / 3 | 0; a = floor((i + 40 + (y % 3) + b * 2) / 5); } // slanting strands
      else if (id === 'leaf') { b = d / 3 | 0; a = floor((abs(i) + 1) / 4) * (i < 0 ? -1 : 1) + 40; } // two guard cells, opening from the slit
      else { b = d / 3 | 0; a = floor((i + 40 + floor(N(b * 5, 9) * 4)) / 4); } // angular plates
      o = id === 'leaf' ? b + min(1, abs(u)) * .95 : b + N(a * 7.3, b * 5.1) * .95; }
    const k = a + b * 1000; let q = bits.get(k); if (!q) bits.set(k, q = { o, bind: B, x: 0, y: 0, c: [] }); q.o = min(q.o, o); q.x += e.x + i; q.y += y; q.c.push(c); g[c] = B ? BIND : SEAL; }
  const L = [...bits.values()].sort((p, q) => p.bind - q.bind || p.o - q.o), m = L.filter(q => !q.bind).length; L.forEach((q, k) => { q.x /= q.c.length; q.y /= q.c.length; q.o = q.bind ? 1 : k / m; });
  return { x: e.x, bot, hw, bits: L };
}
// Places for the larger animals. They have their own random stream and stay clear of the landmarks (keep).
function dens(id, { g, r, n, set, get, keep, main, start }) {
  const out = [], free = (x, y, a, b) => { if (x - a < 7 || x + a > TW - 8 || y - b < 26 || y + b > TH - 12) return false; for (let j = -b; j <= b; j += 2) for (let i = -a; i <= a; i += 2) if (keep[(y + j) * TW + x + i]) return false; return hypot(x - start.x, y - start.y) > a + 26 && out.every(o => abs(o.x - x) > a + o.r + 4 || abs(o.y - y) > b + 10); };
  // an oval hall at a point of a main route, moved aside by dx; y0..y1 is the depth range, 0 at the top
  const hall = (kind, a, b, y0, y1, dx = 0, floorAt = b) => { for (let k = 0; k < 160; k++) { const m = r.pick(main), p = r.pick(m), x = (p.x + dx * r.pick([-1, 1])) | 0, y = p.y | 0; if (y < TH * y0 || y > TH * y1 || !free(x, y, a, b)) continue;
    for (let j = -b; j <= floorAt; j++) for (let i = -a; i <= a; i++) if ((i / a) ** 2 + (j < 0 ? (j / b) ** 2 : floorAt < b ? 0 : (j / b) ** 2) <= .84 + n((x + i) * .16, (y + j) * .16, 2) * .32) set(x + i, y + j, W); const o = { kind, x, y, r: a, a: -PI / 2 }; out.push(o); return o; } return null; };
  if (id === 'mat') {
    for (let k = 0; k < 3; k++) hall('volvox', 11, 8, .08, .42);
    // pockets in the side of a wall: 5 high, 6 deep, a solid rind all round
    for (let k = 0, m = 0; k < 9000 && m < 7; k++) { const x = r.i(16, TW - 17), y = r.i(32, TH - 40), s = r.pick([-1, 1]); if (get(x, y) || !solid(get(x + s, y)) || !solid(get(x + s * 8, y)) || !free(x, y, 9, 5)) continue; let wall = 0, water = 0; for (let j = -3; j <= 3; j++) { for (let d = 1; d < 9; d++) if (solid(get(x + s * d, y + j))) wall++; for (let d = 0; d < 5; d++) if (abs(j) < 3 && !get(x - s * d, y + j)) water++; } if (wall < 34 || water < 21) continue;
      for (let d = 1; d < 9; d++) for (let j = -4; j <= 4; j++) { const hole = d < 7 && abs(j) < 3 && !(d === 6 && abs(j) === 2); if (hole) set(x + s * d, y + j, W); else if (d > 1 && !solid(get(x + s * d, y + j))) set(x + s * d, y + j, SOFT); } out.push({ kind: 'lacry', x: x + s * 3, y, r: 3, a: s > 0 ? PI : 0 }); m++; }
  } else if (id === 'sediment') { const o = hall('gromia', 24, 10, .2, .85, 14, 4); if (o) { for (let i = -25; i <= 25; i++) for (let j = 5; j < 8; j++) if (!solid(get(o.x + i, o.y + j))) set(o.x + i, o.y + j, ROCK); for (const q of [-17, -7, 4, 15]) { const R = r.i(2, 3), c = q + r.i(-1, 1); for (let i = -R - 1; i <= R + 1; i++) for (let j = 0; j < R; j++) if ((i / (R + 1.4)) ** 2 + (j / R) ** 2 < 1) set(o.x + c + i, o.y + 4 - j, SOFT); } } }
  else if (id === 'soil') hall('physar', 9, 6, .5, .86, 11);
  else if (id === 'leaf') hall('elysia', 16, 10, .1, .48);
  return out;
}
// Habitats of solid matter: beside a main route, clear of every way, landmark and nest, with a tunnel to the route.
function shelters(id, { g, r, n, set, keep, main, links, nests, start }) {
  const out = []; if (id !== 'sediment' && id !== 'soil' && id !== 'leaf') return out;
  const ways = [...main, ...links.map(l => l.path)], clear = (x, y, a, b) => { if (x - a < 9 || x + a > TW - 10 || y - b < 48 || y + b > TH - 14 || hypot(x - start.x, y - start.y) < a + 24) return false; for (const w of ways) for (let k = 0; k < w.length; k += 3) if (abs(w[k].x - x) < a + 6 && abs(w[k].y - y) < b + 6) return false; if (nests.some(o => abs(o.x - x) < a + o.r + 5 && abs(o.y - y) < b + 15) || out.some(o => abs(o.x - x) < a + o.r + 8 && abs(o.y - y) < b + 24)) return false; for (let j = -b - 2; j <= b + 2; j += 2) for (let i = -a - 2; i <= a + 2; i += 2) if (keep[(y + j) * TW + x + i]) return false; return true; };
  const place = (a, b, y0, y1) => { for (let k = 0; k < 220; k++) { const p = r.pick(r.pick(main)), s = r.pick([-1, 1]), x = (p.x + s * (a + r.i(7, 22))) | 0, y = (p.y + r.i(-6, 6)) | 0; if (y < TH * y0 || y > TH * y1 || !clear(x, y, a, b)) continue; return { x, y, s: -s, to: p }; } return null; }; // s: side of the route
  const way = (x, y, to) => { const L = hypot(to.x - x, to.y - y); for (let k = 0; k <= L; k++) { const X = (x + (to.x - x) * k / L) | 0, Y = (y + (to.y - y) * k / L) | 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (i * i + j * j < 11 && !keep[(Y + j) * TW + X + i]) set(X + i, Y + j, W); } };
  if (id === 'sediment') for (let q = 0; q < 3; q++) { const round = q === 1, a = round ? 13 : r.i(16, 19), b = round ? 13 : 9, o = place(a + 2, b + 2, .14, .9); if (!o) continue; way(o.x + o.s * (a + 3), o.y, o.to); // boat or drum, ribs inside, one end broken off
    for (let j = -b - 2; j <= b + 2; j++) for (let i = -a - 2; i <= a + 2; i++) { const e = (i / a) ** 2 + (j / b) ** 2; if (e <= (1 + 2.2 / b) ** 2) set(o.x + i, o.y + j, W); if (e > 1 || (o.s * i > a - 5 && abs(j) < 5)) continue; const f = (i / (a - 2)) ** 2 + (j / (b - 2)) ** 2, u = round ? abs((Math.atan2(j, i) / PI * 6 + 12.5) % 1 - .5) * hypot(i, j) : abs(((i + 40) % 5) - 2), rib = round ? hypot(i, j) > b - 5 && u < .9 : u < .5 && abs(j) > b * .32; if (f > 1 || rib) set(o.x + i, o.y + j, GLASS); }
    out.push({ kind: 'shell', x: o.x, y: o.y, r: a, spots: [{ x: o.x, y: o.y, a: o.s > 0 ? 0 : PI }, { x: o.x - o.s * 5, y: o.y, a: o.s > 0 ? 0 : PI }, { x: o.x + o.s * 5, y: o.y, a: o.s > 0 ? 0 : PI }, { x: o.x, y: o.y - b - 1, a: -PI / 2 }] }); }
  else if (id === 'soil') for (let q = 0; q < 3; q++) { const R = r.i(8, 11), o = place(R + 5, R + 5, .12, .9); if (!o) continue; way(o.x + o.s * (R + 3), o.y, o.to); const f = [0, 1, 2, 3, 4, 5, 6].map(k => [k / 7 * 2 * PI + r.r(-.25, .25), R * r.r(.84, 1)]); // a broken crystal: flat faces
    for (let j = -R - 5; j <= R + 5; j++) for (let i = -R - 5; i <= R + 5; i++) { if (hypot(i, j) > R + 4.6) continue; set(o.x + i, o.y + j, f.every(([a, d]) => i * cos(a) + j * sin(a) <= d) ? ROCK : W); }
    const spots = []; for (let k = 0; k < 8; k++) { const a = k / 8 * 2 * PI; let d = R - 4; while (d < R + 4 && solid(g[((o.y + sin(a) * d) | 0) * TW + ((o.x + cos(a) * d) | 0)])) d += .5; spots.push({ x: (o.x + cos(a) * (d + .5)) | 0, y: (o.y + sin(a) * (d + .5)) | 0, a }); } out.push({ kind: 'grain', x: o.x, y: o.y, r: R, spots }); }
  else for (let q = 0; q < 2; q++) { const a = r.i(17, 21), b = 9, o = place(a + 2, b + 2, q ? .3 : .1, q ? .8 : .5); if (!o) continue; way(o.x + o.s * (a + 2), o.y, o.to); // one layer of cells, pointed at both ends, a middle rib
    for (let j = -b - 2; j <= b + 2; j++) for (let i = -a - 2; i <= a + 2; i++) { const w = b * (1 - (i / a) ** 2), m = floor(sin(i * .16) * 1.5), y = j - m; if (abs(y) <= w + 2.4) set(o.x + i, o.y + j, W); if (abs(i) > a || abs(y) > w) continue; const row = floor((y + 40) / 5), c = (i + 60 + (row & 1) * 3) % 6 | 0, wall = abs(y) > w - 1.2 || c === 0 || (y + 40) % 5 < 1 || abs(i) > a - 2; set(o.x + i, o.y + j, wall ? SOFT : c === 1 || c === 5 || (y + 40) % 5 === 1 ? MAT : (y + 40) % 5 === 4 ? DET : W); }
    const spots = []; for (const i of [-10, -4, 3, 9]) for (const s of [-1, 1]) spots.push({ x: o.x + i, y: Math.round(o.y + floor(sin(i * .16) * 1.5) + s * (b * (1 - (i / a) ** 2) + 1.6)), a: s * PI / 2 }); out.push({ kind: 'moss', x: o.x, y: o.y, r: a, spots }); }
  return out;
}
// Loose habitats: threads and debris clumps. They only fill open water and stop nobody.
function loose(id, { g, r, n, open, main, start, habs }) {
  const threads = [], at = (x, y) => (y | 0) * TW + (x | 0), put = (x, y, t) => { if (x < 6 || x > TW - 7 || y < 46 || y > TH - 8) return false; const c = at(x, y); if (g[c] !== W && g[c] !== DET) return g[c] === t; g[c] = t; if (t === THREAD) threads.push(c); return true; };
  if (id === 'vent') for (let q = 0, m = 0; q < 1500 && m < 3; q++) { const o = r.pick(open), x = o.x; let y = o.y; while (y > 48 && !g[at(x, y - 1)]) y--; if (y < 50 || !solid(g[at(x, y - 1)]) || o.y - y > 40 || hypot(x - start.x, y - start.y) < 30 || habs.some(h => hypot(h.x - x, h.y - y) < 50)) continue; const w = r.i(8, 12), spots = []; // hangs from the roof like a curtain
    let c = 0; for (let i = -w; i <= w; i += 2) { let Y = y - 6; while (Y < y + 8 && !(solid(g[at(x + i, Y - 1)]) && !g[at(x + i, Y)])) Y++; if (Y >= y + 8) continue; const L = r.i(7, 17), f = r() * 9; for (let k = 0; k < L; k++) { const X = x + i + Math.round(sin(k * .3 + f) * k * .09); if (!put(X, Y + k, THREAD)) break; if (k === (L >> 1)) spots.push({ x: X, y: Y + k, a: PI / 2 }); c++; } } if (c > 30) { habs.push({ kind: 'veil', x, y: y + 6, r: w, spots }); m++; } }
  if (id === 'mat') for (let q = 0, m = 0; q < 1500 && m < 3; q++) { const o = m ? r.pick(open) : r.pick(r.pick(main)), x = o.x | 0, y = o.y | 0; if (y < 60 || y > TH * (q < 900 ? .5 : .7) || hypot(x - start.x, y - start.y) < 34 || habs.some(h => hypot(h.x - x, h.y - y) < 46)) continue; const ends = []; // from wall to wall through one point
    for (let k = 0; k < 9; k++) { const a = k / 9 * 2 * PI + r.r(-.2, .2); let d = 2; while (d < 27 && !solid(g[at(x + cos(a) * d, y + sin(a) * d)])) d++; if (d > 5 && d < 27) ends.push([x + cos(a) * d, y + sin(a) * d, a]); } if (ends.length < 5) continue; const spots = [];
    ends.forEach(([ex, ey], k) => { const [fx, fy, fa] = ends[(k + 2) % ends.length], L = hypot(fx - ex, fy - ey) | 0, b = r.r(-3, 3), mx = (x - (ex + fx) / 2) * .35, my = (y - (ey + fy) / 2) * .35; for (let j = 0; j <= L * 1.3; j++) { const u = j / (L * 1.3), v = sin(u * PI), X = ex + (fx - ex) * u + mx * v + sin(u * 9 + b) * 1.2, Y = ey + (fy - ey) * u + my * v + b * v; put(X, Y, THREAD); if (j === (L * .65 | 0) && !solid(g[at(X, Y)])) spots.push({ x: X | 0, y: Y | 0, a: fa }); } }); habs.push({ kind: 'net', x, y, r: 20, spots }); m++; }
  if (id === 'soil') for (const h of habs) for (let j = -h.r - 4; j <= h.r + 4; j++) for (let i = -h.r - 4; i <= h.r + 4; i++) { const X = h.x + i, Y = h.y + j; if (g[at(X, Y)] !== W) continue; let d = 9; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if ((i + a) ** 2 + (j + b) ** 2 <= h.r * h.r && solid(g[at(X + a, Y + b)])) d = min(d, hypot(a, b)); const f = n(Math.atan2(j, i) * 7 + h.x, 4, 1); if (d < 1.2 + f * 2.6 && (d < 1.5 || (floor(Math.atan2(j, i) * h.r * 1.2) & 1))) put(X, Y, THREAD); }
  // debris clumps: the first one near the start, so everybody meets one early
  const want = r.i(12, 16); for (let q = 0, m = 0; q < 1200 && m < want; q++) { const o = r.pick(open), d = hypot(o.x - start.x, o.y - start.y); if (o.y < 54 || (m ? d < 26 : (d < 20 || d > 38) && q < 900)) continue; if (habs.some(h => hypot(h.x - o.x, h.y - o.y) < (h.kind === 'floc' ? 14 + h.r : h.r + 14))) continue; const a = m % 4 === 2 ? r.i(11, 15) : r.i(5, 9), b = max(4, a * r.r(.6, .9)), sd = r() * 99; let c = 0; const spots = [];
    for (let j = -a; j <= a; j++) for (let i = -a - 2; i <= a + 2; i++) { const e = (i / (a + 1)) ** 2 + (j / b) ** 2, v = n((o.x + i) * .24 + sd, (o.y + j) * .24, 2); if (e + (v - .5) * 2.6 < .8 && n((o.x + i) * .5 + sd, (o.y + j) * .5, 1) > .24 && put(o.x + i, o.y + j, FLOC)) c++; }
    if (c < 18) continue; for (let k = 0; k < 40 && spots.length < 6; k++) { const A = r() * 2 * PI, D = r() * a, X = (o.x + cos(A) * D) | 0, Y = (o.y + sin(A) * D) | 0; if (g[at(X, Y)] === FLOC) spots.push({ x: X, y: Y, a: A }); } habs.push({ kind: 'floc', x: o.x, y: o.y, r: a, n: c, spots }); m++; }
  return threads;
}
const BEDS = [[26, 20, .16], [15, 11, .13], [22, 18, .2], [31, 24, .15]]; // sediment beds from the top down: grain width, height, gap
const col = (o, c) => (o[c - TW] ? 1 : 0) + (o[c] ? 1 : 0) + (o[c + TW] ? 1 : 0);
export function generate(seed, id, mods = []) {
  const r = rng(seed), n = noise(seed | 0), N = TW * TH, g = new Uint8Array(N), at = (x, y) => y * TW + x, por = mods.includes('porous') ? .06 : 0, calm = id === 'vent' || id === 'mat' ? 44 : 0;
  let vents = []; const seeps = [], sites = [];
  const set = (x, y, t) => { x |= 0; y |= 0; if (x > 1 && y > 1 && x < TW - 2 && y < TH - 2) g[at(x, y)] = t; };
  const get = (x, y) => x < 0 || y < 0 || x >= TW || y >= TH ? ROCK : g[at(x | 0, y | 0)];
  // ovals have a rough outline: wob is how far noise may push the wall inward, the same everywhere so shells and fillings agree
  const isIn = (x, y, a, b, i, j, wob) => (i * i / (a * a) + j * j / (b * b)) * (1 + wob * n((x + i) * .13, (y + j) * .13, 2)) <= 1.02;
  const oval = (x, y, a, b, t, wob = 0) => { x |= 0; y |= 0; for (let j = -Math.ceil(b); j <= b; j++) for (let i = -Math.ceil(a); i <= a; i++) if (isIn(x, y, a, b, i, j, wob)) set(x + i, y + j, t); };
  const disc = (x, y, R, t, only) => { for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (i * i + j * j <= R * R + 1 && (only === undefined || get(x + i, y + j) === only)) set(x + i, y + j, t); };
  // ---- 1. base geometry. d runs 0 at the bottom to 1 at the top: every stratum changes as you climb.
  for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
    let t = W; const d = 1 - y / TH, bent = id !== 'soil' && id !== 'leaf', wx = bent ? x + (n(x * .03, y * .03) - .5) * 34 : x, wy = bent ? y + (n(x * .03 + 50, y * .03) - .5) * 34 : y;
    if (id === 'vent') { // massive footings, tall shafts, then hanging shelves of crust
      const Y = TH * .34, c = n(wx * .034, wy > Y ? wy * .013 : Y * .013 - (Y - wy) * .028, 4) + max(0, .2 - d) * .12 - max(0, d - .66) * .04;
      t = c > .53 + por ? ROCK : c > .485 + por ? SOFT : W; if (t === ROCK && abs(n(x * .05 + 80, y * .02, 2) - .5) < .02) t = SULF;
    } else if (id === 'mat') { // rotten layers below, clean laminae, then separate columns near the light
      const dome = sin(x * .11 + n(x * .02, 3) * 9) * 5 + n(x * .05, y * .012) * 26, P = d < .3 ? 19 : 25, l = ((y + dome) % P + P) % P, hole = n(wx * .045, wy * .045, 3), col = d > .66 ? n(x * .06 + 30, y * .008, 2) : 0;
      t = l < P * .47 && hole < .58 - por && col < .56 ? (l > P * .32 || l < 2 ? SOFT : ROCK) : W; if (hole > .66 + por && l > P * .47) t = SOFT; if (d < .3 && t === ROCK) t = SOFT;
    } else if (id === 'sediment') { // graded beds: silt, sand and gravel separated by bedding planes
      const q = (y + (n(x * .018, 7) - .5) * 40) / TH * 4, k = max(0, min(3, floor(q))), [A, B, G] = BEDS[k], [a, b, c] = n.vor(wx / A + k * 31, wy / B, .85), f = q - k;
      t = b - a > G + n(x * .02, y * .02) * .15 + por && !(k && f < .045) ? (c < .03 ? BONE : c < .36 ? SOFT : ROCK) : W; if (t === W && n(x * .07 + 9, y * .07) > .66) t = SOFT;
    } else if (id === 'soil') { // crumbs are thrown below
    } else { // spongy tissue with big air spaces below, packed palisade columns above
      const [a, b] = n.vor(x / 24 + (n(x * .02, y * .02) - .5) * .6, y / (d > .5 ? 34 : 23), .62), gate = n(x * .09, y * .09, 2) > .55 + (d > .5 ? .05 : -.03) - por * 1.6;
      t = b - a < .12 - por * .4 && !gate ? (n(x * .06 + 5, y * .06) > .5 ? ROCK : SOFT) : W;
    }
    if (x < 5 || y < 5 || x >= TW - 5 || y >= TH - 5) t = ROCK; g[at(x, y)] = t;
  }
  if (id === 'soil') { // round aggregates with pores between them: stones first, then crumbs of falling size, clumped by noise and coarser with depth
    const H = 12, gw = Math.ceil(TW / H), cells = Array.from({ length: gw * Math.ceil(TH / H) }, () => []), gap = por ? 2.6 : 1.5;
    const pack = (tries, r0, r1, thr, y0, rock) => { for (let k = 0; k < tries; k++) { const x = r.i(4, TW - 5), y = r.i(TH * y0 | 0, TH - 5), R = r.r(r0, r1) * (.92 + .1 * y / TH); if (n(x * .022, y * .03, 2) < thr + por) continue; const cx = x / H | 0, cy = y / H | 0; let ok = true;
      for (let j = max(0, cy - 1); ok && j <= min(cells.length / gw - 1, cy + 1); j++) for (let i = max(0, cx - 1); ok && i <= min(gw - 1, cx + 1); i++) for (const c of cells[j * gw + i]) if (hypot(c.x - x, c.y - y) < c.R + R + gap) { ok = false; break; } if (!ok) continue; cells[cy * gw + cx].push({ x, y, R });
      const t = rock || r() < .12 ? ROCK : SOFT, c = Math.ceil(R + 1); for (let j = -c; j <= c; j++) for (let i = -c; i <= c; i++) if (hypot(i, j) <= R * (.86 + .28 * n((x + i) * .3, (y + j) * .3, 1)) + .3) set(x + i, y + j, t); } };
    pack(260, 4.6, 5.4, .5, .55, true); pack(4200, 2.9, 3.5, .3, 0, false); pack(6000, 2.4, 2.8, .28, 0, false); }
  for (let k = 0; k < 2; k++) { const o = g.slice(); for (let y = 2; y < TH - 2; y++) for (let c = at(2, y), e = at(TW - 2, y), l = col(o, c - 1), m = col(o, c); c < e; c++) { const r = col(o, c + 1), s = l + m + r; l = m; m = r; if (s < 4) g[c] = W; else if (s > 6 && !o[c]) g[c] = o[c + TW] || o[c + 1] || SOFT; } }
  // no crumbs of matter: solid masses smaller than m tiles go
  const seen0 = new Uint8Array(N), q0 = new Int32Array(N), sweep = m => { seen0.fill(0); for (let c0 = 0; c0 < N; c0++) if (solid(g[c0]) && !seen0[c0]) { let e = 1; q0[0] = c0; seen0[c0] = 1; for (let k = 0; k < e; k++) for (let z = 0; z < 4; z++) { const c = q0[k] + (z === 0 ? 1 : z === 1 ? -1 : z === 2 ? TW : -TW); if (c >= 0 && c < N && !seen0[c] && solid(g[c])) { seen0[c] = 1; q0[e++] = c; } } if (e < m) for (let k = 0; k < e; k++) g[q0[k]] = W; } };
  sweep(16);
  const start = { x: (TW / 2 + r.i(-50, 50)) | 0, y: TH - 34 }, exits = [{ x: (TW * r.r(.16, .3)) | 0, y: 17 }, { x: (TW * r.r(.7, .84)) | 0, y: 17 }];
  disc(start.x, start.y, 15, W); for (const e of exits) disc(e.x, e.y, 10, W);
  // ---- 2. set pieces of the stratum
  if (id === 'vent') {
    const chimney = (x, y, h, k) => { for (let j = 0; j < h; j++) { const w = 2 + (1 - j / h) * 4 + sin(j * .5 + k) * .9; for (let i = -Math.ceil(w); i <= w; i++) set(x + i, y - j, abs(i) < 1 ? W : abs(i) > w - 1.2 ? ROCK : SULF); if (j % 7 === 0) x += r.i(-1, 1); } disc(x, y - h - 3, 4, W); vents.push({ x, y: y - h, p: hypot(x - start.x, y - h - start.y) < 60 ? .9 : 1 }); };
    // the first thing you see is a chimney: the start opens into a hall with one standing on its floor
    const side = start.x < TW / 2 ? 1 : -1, cx = start.x + side * r.i(27, 33); oval(start.x + side * 17, start.y - 4, 36, 21, W, .7); let fy = start.y - 4; while (fy < TH - 8 && !get(cx, fy)) fy++; chimney(cx, fy, r.i(22, 28), 1);
    for (let k = 0; k < (mods.includes('sulfidic') ? 19 : 12); k++) { const x = r.i(16, TW - 16); let y = r.i(70, TH - 14); if ((abs(x - start.x) < 24 || abs(x - cx) < 13) && y > TH - 90) continue; while (y < TH - 8 && !get(x, y)) y++; chimney(x, y, r.i(14, 38), k); } }
  else for (let k = 0; k < (id === 'mat' ? 7 : 4) + (mods.includes('sulfidic') ? 5 : 0); k++) { const x = r.i(16, TW - 16), y = r.i(TH * .2, TH - 16) | 0; disc(x, y, r.i(3, 6), SULF, ROCK); disc(x, y, r.i(3, 6), SULF, SOFT); disc(x, y, 2, W); vents.push({ x, y, p: .7 }); }
  if (id === 'soil') {
    // taproots run the full depth in lanes close enough together that one is nearly always in view; laterals reach out between them
    const blob = (x, y, R) => { const c = Math.ceil(R); for (let j = -c; j <= c; j++) for (let i = -c; i <= c; i++) if (i * i + j * j <= R * R + .5) set(x + i, y + j, ROOT); };
    const lateral = (x, y, a, w, l) => { for (let k = 0; k < l && w > 1 && x > 6 && x < TW - 6 && y < TH - 8; k++) { blob(x, y, w); a += r.r(-.13, .13) + (PI / 2 - a) * .006; x += cos(a); y += sin(a); w *= l > 100 ? .9925 : .982; } };
    const lane = start.x + r.pick([-1, 1]) * r.i(27, 32), tap = X => { const p = r() * 9, big = r.r(6, 7.5); let next = r.i(20, 34), s = r.pick([-1, 1]); const fork = r.i(60, 210); for (let y = 4; y < TH - 6; y++) { const x = max(12, min(TW - 13, X + sin(y * .017 + p) * 13 * min(1, y / 60) + (n(X, y * .022, 2) - .5) * 44)), w = (big - (big - 3.2) * min(1, y / TH * 1.15)) * (.92 + .22 * n(X + 40, y * .07)); blob(x, y, w); if (y === fork) lateral(x, y, PI / 2 - s * .45, w * .95, 150); if (y === next && y < TH - 40) { lateral(x, y, PI / 2 - s * r.r(.7, 1.4), w * r.r(.4, .62), r.i(34, 70)); if (r() < .75) s = -s; next += r.i(18, 52); } } };
    tap(lane); for (let x = lane - r.i(78, 90); x > 20; x -= r.i(78, 90)) tap(x); for (let x = lane + r.i(78, 90); x < TW - 20; x += r.i(78, 90)) tap(x);
    for (let k = 0; k < 9; k++) { let x = r.i(20, TW - 20), y = r.i(40, TH - 30), a = r() * 6.28; for (let j = 0; j < 90; j++) { disc(x | 0, y | 0, 4, W, SOFT); disc(x | 0, y | 0, 4, W, ROCK); a += r.r(-.3, .3); x += cos(a) * 1.5; y += sin(a) * .9; } } }
  if (id === 'leaf') for (let k = 0; k < 6; k++) { let x = r.i(10, TW - 10), y = r.i(110, TH - 20), a = r.r(-.4, .4); for (let j = 0; j < 90; j++) { disc(x | 0, y | 0, 2, ROOT); a += r.r(-.09, .09); x += cos(a) * 1.4; y += sin(a) * 1.4; if (x < 8 || x > TW - 8) break; } }
  // ---- 3. the main routes are planned now, landmarks are placed beside them, and the routes are carved last
  const route = (a, b, wig = 1.05) => { const o = []; let x = a.x, y = a.y, k = 0; const p = r() * 9; while (hypot(b.x - x, b.y - y) > 3 && k++ < 1500) { const near = min(1, hypot(b.x - x, b.y - y) / 30), an = Math.atan2(b.y - y, b.x - x) + sin(k * .06 + p) * wig * near; x = max(12, min(TW - 13, x + cos(an))); y = max(14, min(TH - 13, y + sin(an))); o.push({ x, y }); } o.push(b); return o; };
  const main = exits.map(e => route(start, e)), keep = new Uint8Array(N);
  const nearest = (x, y, maxY = TH) => { let b = null, bd = 1e9; for (const m of main) for (let k = 0; k < m.length; k += 3) { const p = m[k], d = hypot(p.x - x, p.y - y) + (p.y > maxY ? 60 : 0); if (d < bd) { bd = d; b = p; } } return b; };
  const clearOf = (x, y, a, b) => { for (const m of main) for (let k = 0; k < m.length; k += 2) if (((m[k].x - x) / (a + 9)) ** 2 + ((m[k].y - y) / (b + 9)) ** 2 < 1) return false; return true; };
  const placed = [], links = [];
  // find room for an a by b oval beside a route, within the depth range y0..y1 (0 is the top)
  const room = (a, b, y0 = .1, y1 = .92, far = 26, ok = null) => { for (let k = 0; k < 260; k++) { const x = r.i(a + 9, TW - a - 10), y = r.i(max(b + 14, TH * y0) | 0, min(TH - b - 10, TH * y1) | 0); if (hypot(x - start.x, y - start.y) < a + far || exits.some(e => hypot(x - e.x, y - e.y) < a + 20)) continue; if (placed.some(o => abs(o.x - x) < o.a + a + 6 && abs(o.y - y) < o.b + b + 6) || !clearOf(x, y, a, b) || (ok && !ok(x, y))) continue; const o = { x, y, a, b, k: placed.length + 1 }; placed.push(o); for (let j = -b - 3; j <= b + 3; j++) for (let i = -a - 3; i <= a + 3; i++) if ((i / (a + 3)) ** 2 + (j / (b + 3)) ** 2 <= 1) keep[at(x + i, y + j)] = o.k; return o; } return null; };
  const site = (kind, x, y, R, sealed = false, rare = false) => sites.push({ x: x | 0, y: y | 0, kind, r: R, sealed, rare });
  // an entrance on the side facing the route; dy shifts it up or down; plug = SOFT door
  const side = o => nearest(o.x, o.y).x < o.x ? -1 : 1;
  const door = (o, dy, plug, s = side(o)) => { const f = Math.sqrt(max(0, 1 - (dy / o.b) ** 2)), x = o.x + s * (o.a * f + 5), y = o.y + dy; links.push({ p: nearest(x, y, y + 6), o, x, y, ix: o.x + s * o.a * f * .6, plug }); };
  const shell = (o, t, wob, w = 3) => { o.wob = wob; o.w = w; oval(o.x, o.y, o.a + w, o.b + w, t, wob); oval(o.x, o.y, o.a, o.b, W, wob); };
  const fill = (o, t, from, to) => { for (let j = Math.ceil(o.b * from); j <= o.b * to; j++) for (let i = -o.a; i <= o.a; i++) if (isIn(o.x, o.y, o.a, o.b, i, j, o.wob || 0) && get(o.x + i, o.y + j) === W) set(o.x + i, o.y + j, t); };
  const lake = (a, b, y0, y1) => { const o = room(a, b, y0, y1, calm || 26); if (!o) return; shell(o, ROCK, .6); fill(o, BRINE, .25, 1); if (id !== 'vent' && r() < .7) fill(o, GAS, -1, -.72); const i = r.i(-a / 3, a / 3); oval(o.x + i, o.y + (b * .4 | 0), a * .2, b * .3, SULF); seeps.push({ x: o.x + (i > 0 ? -a / 2 : a / 2) | 0, y: (o.y + Math.ceil(b * .25)) | 0 }); vents.push({ x: o.x, y: o.y + (b * .25 | 0), p: .5 }); door(o, -b * .4 | 0, false); site('lake', o.x, o.y - b * .4, a); };
  const geode = (t, y0, y1) => { const R = r.i(11, 15), o = room(R, R - 1, y0, y1); if (!o) return; shell(o, ROCK, .15); const m = r.i(9, 12); for (let k = 0; k < m; k++) { const a = k / m * 6.283 + r.r(-.15, .15), L = R * r.r(.3, .52); for (let q = -1; q < L; q += .5) { const w = (1 - q / L) * 2.4; for (let e = -w; e <= w; e += .5) set(o.x + cos(a) * (R - q) - sin(a) * e, o.y + sin(a) * (R - 1 - q) + cos(a) * e, t); } } disc(o.x, o.y, 4, W); if (id !== 'vent') fill(o, GAS, -1, -.35); door(o, 0, true); site('geode', o.x, o.y, R, true); };
  const chamber = (kind, t, y0, y1, gas) => { const o = room(r.i(10, 13), r.i(8, 10), y0, y1); if (!o) return; shell(o, t, .5); if (gas) { fill(o, GAS, -1, -.2); } fill(o, DET, .8, 1); door(o, 2, true); site(kind, o.x, o.y + 2, o.a, true, true); };
  if (id === 'vent') {
    const o = room(34, 12, .25, .85); if (o) { const a = r.pick([-1, 1]) * r.r(.1, .2), s = side(o); for (let q = -34; q <= 34; q += .5) { const w = 8 + sin(q * .35) * 1.2 - abs(q) * .04, cx = o.x + cos(a) * q, cy = o.y + sin(a) * q; for (let e = -w; e <= w; e += .5) set(cx - sin(a) * e, cy + cos(a) * e, abs(e) < w - 3.4 || (abs(q - 9) < 3.5 && e < 0) ? W : abs(e) > w - 1.6 ? ROCK : SULF); }
      links.push({ p: nearest(o.x + s * 38, o.y), o, x: o.x + s * 38, y: o.y + (sin(a) * s * 34 | 0), ix: o.x + s * 28, plug: false }); site('chimney', o.x, o.y, 34); }
    lake(27, 13, .5, .85); lake(20, 10, .15, .5); geode(SULF, .15, .8); chamber('chamber', ROCK, .1, .6, false);
  } else if (id === 'mat') {
    const o = room(30, 19, .2, .75); if (o) { const s = side(o); oval(o.x, o.y, 32, 21, W); for (let j = -19; j <= 19; j++) for (let i = -30; i <= 30; i++) { const q = hypot(i / 30, (j - 12) / 31); if (q < 1 && q > .42) set(o.x + i, o.y + j, floor(q * 13) % 3 ? ROCK : SOFT); } fill({ x: o.x, y: o.y + 12, a: 12, b: 13 }, GAS, -1, -.45); disc(o.x, o.y + 11, 4, W);
      links.push({ p: nearest(o.x + s * 33, o.y + 13), o, x: o.x + s * 33, y: o.y + 13, ix: o.x, plug: false }); site('dome', o.x, o.y + 12, 30); }
    lake(22, 10, .45, .88); chamber('chamber', ROCK, .1, .7, true); geode(SULF, .3, .9);
  } else if (id === 'sediment') {
    const o = room(40, 17, .25, .85); if (o) { shell(o, SOFT, .15, 2); const s = r.pick([-1, 1]); for (let q = -30; q <= 22; q++) { const x = o.x + s * q, y = o.y - 9 + (q / 30) ** 2 * 5, m = ((q % 6) + 6) % 6; if (m < 4) for (let e = -1; e < 2; e++) set(x, y + e, BONE); if (m === 1 && abs(q) < 20) { const L = 17 - abs(q) * .35; for (let e = 0; e < L; e += .5) { const bx = x + s * sin(e / L * 2.2) * 4; set(bx, y + 2 + e, BONE); set(bx + 1, y + 2 + e, BONE); } } } // spine and ribs
      oval(o.x + s * 29, o.y - 2, 8, 5, BONE); disc(o.x + s * 27, o.y - 3, 1, W); for (let q = 0; q < 13; q++) for (let e = 0; e < 2; e++) set(o.x + s * (24 + q), o.y + 5 + q * .12 + e, BONE); // skull, eye, jaw
      fill(o, DET, .74, 1); door(o, 3, false, -1); door(o, 3, false, 1); site('fall', o.x, o.y + 11, 40); }
    lake(24, 10, .55, .92); geode(BONE, .1, .7); chamber('chamber', ROCK, .1, .6, false);
  } else if (id === 'soil') {
    for (let k = 0; k < 2; k++) chamber('nodule', ROOT, k ? .45 : .12, k ? .85 : .45, false);
    geode(BONE, .55, .92); lake(18, 9, .5, .9); chamber('chamber', SOFT, .2, .8, true);
  } else {
    const o = room(32, 20, .45, .88); if (o) { shell(o, SOFT, .5, 2); fill(o, GAS, -1, -.55); door(o, 0, false); site('stoma', o.x, o.y, 32); }
    for (let k = 0; k < 2; k++) { const o = room(16, 16, k ? .1 : .5, k ? .5 : .9); if (!o) continue; oval(o.x, o.y, 16, 16, W); const m = r.i(7, 9); for (let a = 0; a < m; a++) for (let q = 0; q < 11; q += .5) { const w = (1 - q / 11) * 2.8, an = a / m * 6.283 + k; for (let e = -w; e <= w; e += .5) set(o.x + cos(an) * q - sin(an) * e, o.y + sin(an) * q + cos(an) * e, BONE); } door(o, 13, false); site('druse', o.x, o.y + 14, 12); }
    chamber('chamber', ROOT, .15, .85, true); lake(17, 10, .3, .85);
  }
  for (const l of links) { l.x = max(10, min(TW - 11, l.x)); l.path = route(l.p, { x: l.x, y: l.y }, .7); }
  // ammonites get their own protected room, away from every planned tunnel
  if (id === 'sediment') for (let k = 0; k < 6; k++) { const R = r.i(9, 19), o = room(R, R, .1, .92, 26, (x, y) => links.every(l => l.path.every(p => hypot(p.x - x, p.y - y) > R + 8))); if (!o) continue; const { x, y } = o; oval(x, y, R + 1, R + 1, W); for (let a = 0; a < 6.28 * 3.2; a += .02) { const q = R * Math.pow(.84, a); for (let w = 0; w < 2; w++) set(x + cos(a) * (q - w), y + sin(a) * (q - w), BONE); if (floor(a * 3.2) % 2 === 0 && a < 6.6) for (let w = 0; w < q * .36; w++) if (floor(a * 50) % 32 < 2) set(x + cos(a) * (q - w), y + sin(a) * (q - w), BONE); } sites.push({ x, y, kind: 'fossil', r: R, sealed: false, rare: false }); }
  vents = vents.filter(v => v.p < .6 || !keep[at(v.x, v.y)]);
  // ---- 4. rhythm on the way up: narrow squeezes and wide halls
  const span = main.map(m => m.map(p => 4 + (n(p.x * .05 + 11, p.y * .05) > .5 ? 1 : 0)));
  main.forEach((m, q) => { for (const f of [.3, .56, .8]) { const k = floor(m.length * (f + r.r(-.07, .07))), p = m[k]; if (hypot(p.x - start.x, p.y - start.y) < 40 || p.y < 50) continue; const x = p.x | 0, y = p.y | 0;
    if ((f === .56) !== (q === 1)) { const R = r.i(13, 18); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (x + i > 6 && x + i < TW - 6 && y + j > 12 && y + j < TH - 8 && !keep[at(x + i, y + j)] && hypot(i, j * 1.35) < R - 2 + n(x + i * .2, y + j * .2) * 4) set(x + i, y + j, W); site('arena', x, y, R); }
    else { for (let j = -13; j <= 13; j++) for (let i = -13; i <= 13; i++) if (y + j > 12 && x + i > 5 && x + i < TW - 6 && y + j < TH - 6 && !keep[at(x + i, y + j)] && !get(x + i, y + j) && hypot(i, j) < 9 + n(x + i * .3, y + j * .3) * 5) set(x + i, y + j, SOFT); for (let e = -10; e <= 10; e++) if (m[k + e]) span[q][k + e] = 3; site('choke', x, y, 11); } } });
  // ---- 5. side tunnels to the landmarks, then the two main routes. Nothing solid is written after this.
  // a roof of rock without gaps, so the throats are the only way up
  for (let x = 0; x < TW; x++) for (let y = 0, b = 11 + n(x * .09, 90, 2) * 5; y < b; y++) if (g[at(x, y)] !== ROOT && !keep[at(x, y)]) g[at(x, y)] = ROCK;
  const tube = (x, y, R, own) => { x |= 0; y |= 0; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (i * i + j * j <= R * R + 1) { const X = x + i, Y = y + j; if (X < 5 || Y < 5 || X > TW - 6 || Y > TH - 6) continue; const c = at(X, Y); if ((!keep[c] || keep[c] === own) && solid(g[c])) g[c] = W; } };
  for (const l of links) { const s = Math.sign(l.ix - l.x) || 1; for (const p of l.path) tube(p.x, p.y, 3, 0); for (let x = l.x; (l.ix - x) * s >= 0; x += s) tube(x, l.y, 3, l.o.k); if (l.plug) { const o = l.o; for (let x = l.x | 0; (l.ix - x) * s >= 0; x += s) for (let y = l.y - 4; y <= l.y + 4; y++) if (!get(x, y) && isIn(o.x, o.y, o.a + o.w, o.b + o.w, x - o.x, y - o.y, o.wob) && !isIn(o.x, o.y, o.a, o.b, x - o.x, y - o.y, o.wob)) set(x, y, SOFT); } }
  main.forEach((m, q) => m.forEach((p, k) => tube(p.x, p.y, span[q][k], 0)));
  disc(start.x, start.y, 13, W); 
  const nests = dens(id, { g, r: rng((seed ^ 0x5eed) | 0), n, set, get, keep, main, start });
  if (id === 'mat' || id === 'sediment') { main.forEach((m, q) => m.forEach((p, k) => k & 1 || tube(p.x, p.y, span[q][k], 0))); for (const l of links) for (let k = 0; k < l.path.length; k += 2) tube(l.path[k].x, l.path[k].y, 3, 0); } // where dens wrote matter the ways are opened again
  for (const e of exits) for (let y = THROAT.bot + 1; y < 43; y++) for (let i = -15; i <= 15; i++) { const j = y - 23; if ((i / 14.5) ** 2 + (j / (j < 0 ? 11 : 18)) ** 2 < .8 + n((e.x + i) * .15, y * .15 + 30, 2) * .4 && !keep[at(e.x + i, y)]) set(e.x + i, y, W); } // a deep chamber under each throat: no wall within 100 px for a large body to hang on
  const habs = shelters(id, { g, r: rng((seed ^ 0xf10c) | 0), n, set, keep, main, links, nests, start });
  sweep(9); // shards left by the carving
  // ---- 6. spawn points: reachable by swimming or digging soft ground, never inside a sealed site
  const seen = new Uint8Array(N), q = new Int32Array(N); q[0] = at(start.x, start.y); seen[q[0]] = 1; for (let k = 0, e = 1; k < e; k++) for (let z = 0; z < 4; z++) { const m = q[k] + (z === 0 ? 1 : z === 1 ? -1 : z === 2 ? TW : -TW); if (m >= 0 && m < N && !seen[m] && (!solid(g[m]) || g[m] === SOFT)) { seen[m] = 1; q[e++] = m; } }
  const inside = new Uint8Array(placed.length + 1); for (const s of sites) { if (s.sealed) inside[keep[at(s.x, s.y)]] = 1; for (let k = 1; k < 26 * 26 && !seen[at(s.x, s.y)]; k++) { const a = k * 2.4, x = (s.x + cos(a) * Math.sqrt(k) * .7) | 0, y = (s.y + sin(a) * Math.sqrt(k) * .7) | 0; if (x > 5 && y > 11 && x < TW - 6 && y < TH - 6 && seen[at(x, y)] && !solid(g[at(x, y)])) { s.x = x; s.y = y; } } s.reach = !!seen[at(s.x, s.y)]; }
  for (let k = sites.length - 1; k >= 0; k--) if (!sites[k].reach || solid(g[at(sites[k].x, sites[k].y)])) sites.splice(k, 1); // buried or cut off: not a destination
  const open = []; for (let k = 0; k < 9000; k++) { const x = r.i(8, TW - 9), y = r.i(26, TH - 14), c = at(x, y); if (seen[c] && !inside[keep[c]] && !g[c] && !g[c + 2] && !g[c - 2] && !g[c + TW * 2] && !g[c - TW * 2]) open.push({ x, y }); }
  for (let k = 0; k < 260; k++) { const p = r.pick(open); if (hypot(p.x - start.x, p.y - start.y) > 12) set(p.x, p.y, DET); }
  // first patches of living mat where there is light; matter.js grows them from here
  if (id !== 'vent') for (let k = 0, m = 0; k < 9000 && m < 260; k++) { const x = r.i(8, TW - 9), y = r.i(16, id === 'mat' ? TH - 60 : TH * .4) | 0, c = at(x, y); if (g[c] || inside[keep[c]] || !(solid(g[c + TW]) || solid(g[c - 1]) || solid(g[c + 1])) || n(x * .06 + 70, y * .06) < .5) continue; g[c] = MAT; m++; }
  const spot = (minD, sep, list, y0 = 0, y1 = 1) => { for (let k = 0; k < 500; k++) { const p = r.pick(open), f = p.y / TH; if (f < y0 || f > y1) continue; if (hypot(p.x - start.x, p.y - start.y) < minD) continue; if (list.every(o => hypot(o.x - p.x, o.y - p.y) > sep * (1 - k / 520))) return p; } return r.pick(open); };
  const plugs = exits.map(e => plug(g, n, id, e));
  const threads = loose(id, { g, r: rng((seed ^ 0x7ead) | 0), n, open, main, start, habs });
  return { g, start, exits, plugs, vents, seeps, sites, nests, habs, threads, open, spot, calm, r, n };
}
