// ART TEAM: every sprite, drawn in code. Flat ink, few pixels, no faces, 1px black edge. Rotating organisms are baked at 16 angles.
// Frame 0 of every sprite is the canonical glyph (the UI uses it). Beating organisms hold a second set of 16 frames.
import { C } from './pal.js'; import { Px, art, ANG } from './px.js'; import { font } from './art-font.js'; import { fauna } from './art-fauna.js';
const TAU = Math.PI * 2, { abs, hypot, max, sin, cos, round, floor } = Math;
// f(x, y, phase) gives an ink key for a point in body space (x points forward)
const rot = (size, f, phases = 1) => Array.from({ length: ANG * phases }, (_, i) => { const p = new Px(size, size), a = (i % ANG) / ANG * TAU, c = cos(a), s = sin(a), m = (size - 1) / 2, ph = floor(i / ANG); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x - m, v = y - m, k = f(u * c + v * s, -u * s + v * c, ph); if (k) p.set(x, y, C[k]); } return p.outline(C.k); });
const cap = (x, y, x0, x1) => hypot(x < x0 ? x0 - x : x > x1 ? x - x1 : 0, y);
export const GLYPHS = {
  sulfur: ['...OOO...', '..OoooO..', '..OoooO..', '.OOOoOOO.', 'OoooOoooO', 'OoooOoooO', 'OoooOoooO', '.OOO.OOO.'],
  aerobe: ['...pppppp..', '.ppPPPPPPp.', 'pPpPPpPPpPp', 'pPpPPpPPpPp', 'pPPpPPpPPPp', '.pPPPPPPpp.', '..pppppp...'],
  cyano: ['...GGG...', '.GG111GG.', '.G1GGG1G.', 'G1G111G1G', 'G1G1G1G1G', 'G1G111G1G', '.G1GGG1G.', '.GG111GG.', '...GGG...'],
  cnido: ['....h....', '....h....', '...hhh...', '..hsssh..', '.hsgggsh.', '.hsssgsh.', '.hsggssh.', '.hssgssh.', '..hhhhh..'],
  spiro: ['.FF......FF', 'F..F....F..', '...F....F..', '....F..F...', '....F..F...', '.....FF....'],
  vibrio: ['...FFFF.', '.FFFFFF.', 'FFFFF...', 'FFF.....', 'FFF.....', 'FFFF..F.', '.FFFFFF.', '...FFF..'],
  kappa: ['....v....', '...vVv...', '..vVVVv..', '.vVVvVVv.', 'vVVvVvVVv', '.vVVvVVv.', '..vVVVv..', '...vVv...', '....v....'],
  rhizo: ['pp.....pp', 'pPp...pPp', '.pPp.pPp.', '..pPpPp..', '...pPp...', '...pPp...', '...pPp...', '...ppp...'],
  hypha: ['h...h...h', '.h..h..h.', '..h.h.h..', '...hhh...', 'hh..h..hh', '..hhhhh..', '....h....', '....h....', '....h....'],
  bdello: ['......UUU', '....UUUUU', '...UUUUU.', '..UUUUU..', '..UUU....', '.Y.......', 'Y........', '.Y.......', '..Y......'],
};
// one glyph per mutation (sprite mut_<key>)
export const MUTS = {
  membrane: ['...HHHHH...', '..H.....H..', '.H..hhh..H.', 'H..h...h..H', 'H.h.....h.H', 'H.h.....h.H', 'H.h.....h.H', 'H..h...h..H', '.H..hhh..H.', '..H.....H..', '...HHHHH...'],
  flagella: ['.......hhh.', '......hsssh', '......hsssh', '.....FhsssH', '....F..hhh.', '....F......', '..FF.......', '.F.........', '.F.........', 'F..........'],
  chemo: ['U..........', '...U.......', '.U...U.....', '...U...hhh.', '.U...U.hsh.', 'U..U...hhh.', '.U...U.....', '...U.......', 'U..........'],
  enzyme: ['ooohooohooo', 'o.o.o.o.o.o', 'ooohooohooo', '...........', '.....h.....', '...hhhhh...', '....hhh....', '.....h.....', 'ooo..ooo..o', 'o.o..o.o..o', 'ooo..ooo..o'],
  vacuole: ['..hhhhhhh..', '.h.......h.', 'h..YYYYY..h', 'h.YUUUUUY.h', 'h.YUUUUUY.h', 'h.YUUUUUY.h', 'h..YYYYY..h', '.h.......h.', '..hhhhhhh..'],
  jet: ['F...hhhh...', '.F.h....h..', '...h.....h.', 'FF.h......h', '...h.....h.', '.F.h....h..', 'F...hhhh...'],
  crispr: ['......c......', '......c......', 'hhhhh.c.hhhhh', '.g.g..c..g.g.', '.g.g..c..g.g.', '.g.g..c..g.g.', 'hhhhh.c.hhhhh', '......c......', '......c......'],
  ferment: ['....F......', '..F...F....', '......h....', '.....hhh...', '....hUUUh..', '...hUUUUUh.', '...hUUUUUh.', '...hUUUUUh.', '....hhhhh..'],
  express: ['h.......h', '.h.....h.', '..hhhhh..', '...h.h...', '....h....', '...h.h...', '..hhhhh..', '.h.....h.', 'h.......h', '.h.....h.', '..hhhhh..'],
  slime: ['F.F.F.F.F.F', '.F.F.F.F.F.', 'DDDDDDDDDDD', 'D.D.D.D.D.D', '.D.D.D.D.D.', 'DDDDDDDDDDD', 'sssssssssss', 'sssssssssss'],
};
const spiro2 = ['FF......FF.', '..F....F..F', '..F....F...', '...F..F....', '...F..F....', '....FF.....'], aerobe2 = ['....pppp...', '..ppPPPPpp.', '.pPpPPpPPp.', '.pPpPPpPPp.', '.pPPpPPpPp.', '.ppPPPPpp..', '...pppp....'], cyano2 = ['...GGG...', '.GG111GG.', '.G1GGG1G.', 'G1GG1GG1G', 'G1G111G1G', 'G1GG1GG1G', '.G1GGG1G.', '.GG111GG.', '...GGG...'];
const ALT = { spiro: spiro2, aerobe: aerobe2, cyano: cyano2 };
// The ten partners as a plate shows them: painted at their own size, with lines of 1 px, for the notebook and the cards, and huge in the water when you gain one (view-fx.js). (x, y) from the middle, R = half the size
const seg = (x, y, a, b, c, d) => { const u = c - a, v = d - b, t = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v))); return hypot(x - a - u * t, y - b - v * t); }, hs = (a, b) => { const v = sin(a * 127.1 + b * 311.7) * 43758.5453; return v - floor(v); }, mod = (a, n) => ((a % n) + n) % n;
const spot = (x, y, n, q) => { const i = floor(x / n), j = floor(y / n); return hs(i + q, j) > .35 && hypot(x - (i + .5) * n - (hs(j, i + q) - .5) * 2, y - (j + .5) * n - (hs(i, j + q + 3) - .5) * 2) < 1.3; }; // grains in a body: small and round
const TREES = new Map(), TREE = R => { if (TREES.has(R)) return TREES.get(R); const o = [], go = (x, y, a, l, n) => { const c = x + cos(a) * l, d = y + sin(a) * l; o.push([x, y, c, d, n]); if (n < 3) for (const v of [-.52, .44]) go(c, d, a + v * (1 + n * .15), l * .68, n + 1); }; go(0, R, -TAU / 4, R * .62, 0); go(0, R * .42, -.55, R * .5, 2); go(0, R * .55, Math.PI + .5, R * .5, 2); TREES.set(R, o); return o; };
export const PLATES = {
  sulfur: (x, y, R) => { let d = 99, c = 0; [[0, -.45], [-.48, .38], [.48, .36]].forEach(([a, b], i) => { const q = hypot(x - a * R, y - b * R); if (q < d) { d = q; c = i; } }); const r = R * .53; if (d > r) return 0; if (d > r - 1.2) return 'o'; for (let i = 0; i < 6; i++) { const a = i * 1.05 + c, l = i ? r * .56 : 0, [p, q] = [[0, -.45], [-.48, .38], [.48, .36]][c], e = hypot(x - p * R - cos(a) * l, y - q * R - sin(a) * l), g = R * (.08 + .06 * hs(i, c)); if (e < g) return e < g - 1.2 ? 'U' : 'o'; } return 'O'; }, // granules of sulfur
  aerobe: (x, y, R) => { const X = x * .97 + y * .24, Y = y * .97 - x * .24, e = hypot(X / R, Y / (R * .66)), px = 1.25 / R; if (e > 1) return 0; if (e > 1 - px * 1.3) return 'p'; if (e > 1 - px * 3) return 'P'; if (e > 1 - px * 4.2) return 'p'; const w = Math.max(4, R * .27), i = round(X / w), u = X - i * w - 1.3 * sin(Y * .35 + i), up = mod(i, 2) ? Y < R * .3 : Y > -R * .3; return up && abs(u) < 1.1 ? 'p' : 'P'; }, // folds of the inner membrane
  cyano: (x, y, R) => { const r = hypot(x, y) + R * .022 * sin(Math.atan2(y, x) * 3 + 1), a = Math.atan2(y, x), q = R - r; if (q < 0) return 0; if (q < 1.3) return 'G'; if (r < R * .34) return Math.max(abs(x), abs(x) * .5 + abs(y) * .87) < R * .15 ? 'G' : '1'; const n = floor(q / 3.2); return mod(q, 3.2) < 1.25 && hs(n, floor((a + 4 + n) * 1.3)) > .18 ? 'G' : '1'; }, // stacked membranes that catch the light
  cnido: (x, y, R) => { const Y = y - R * .22, rx = R * .6 * (1 - .22 * Y / R), e = hypot(x / rx, Y / (R * .76)); if (abs(x - (y + R * .5) * .25 + 1) < .7 && y < -R * .5) return 'h'; if (e > 1) return 0; const px = 1.3 / rx; if (e > 1 - px) return 'h'; if (Y < -R * .55) return 'g'; if (abs(x) < 1.1 && Y < R * .12) return 'H'; if (Y < -R * .12 && Y > -R * .4 && abs(abs(x) - (Y + R * .42) * .7) < .8) return 'h'; return e < 1 - px * 2.4 && mod(Y + x * .3 + 1.2 * sin(x * .5), 4.2) < 1.3 ? 's' : 'd'; }, // a coiled thread, a barbed point, a trigger
  spiro: (x, y, R) => { const k = 6.6 / R, A = R * .3, X = x * .93 + y * .36, Y = y * .93 - x * .36, d = abs(Y - A * sin(X * k)) / hypot(1, A * k * cos(X * k)), t = Math.max(1.3, R * .115) * (1 - .55 * Math.max(0, abs(X) / R - .7) / .3); return abs(X) > R || d > t ? 0 : d > t - 1.2 || R < 15 ? 'F' : abs(Y - A * .8 * sin(X * k + .5)) < .8 ? 'F' : 'D'; },
  vibrio: (x, y, R) => { const cx = R * .38, a = Math.atan2(y, x - cx), r = hypot(x - cx, y), m = R * .72, w = R * .3, s = Math.PI - abs(a), end = 1.75, d = s < end ? abs(r - m) : hypot(x - cx + cos(end) * m, abs(y) - sin(end) * m); if (y > R * .5 && x > R * .3 && abs(y - R * .8 - R * .1 * sin(x * .5)) < .7 && x < R) return 'F'; if (d > w) return 0; return d > w - 1.3 ? 'F' : d < w - 2.6 && spot(x, y, 5, 0) ? 'H' : 'D'; }, // lit from inside
  kappa: (x, y, R) => { const q = abs(x) + abs(y); if (q > R) return 0; return q > R - 1.6 || (mod(R - q + (Math.atan2(y, x) / TAU + .5) * 5, 5) < 1.5 && q > R * .1) ? 'v' : 'V'; }, // a ribbon rolled up tight
  rhizo: (x, y, R) => { const w = R * .23, d = Math.min(seg(x, y, 0, R * .1, 0, R * .74), seg(x, y, 0, R * .1, -R * .62, -R * .68), seg(x, y, 0, R * .1, R * .66, -R * .6)); return d > w ? 0 : d > w - 1.3 ? 'p' : d < w - 2.4 && spot(x, y, 5, 9) ? 'p' : 'P'; },
  hypha: (x, y, R) => { const m = R * .07 + 1; for (const [a, b, c, d, n] of TREE(R)) { if ((x < a - m && x < c - m) || (x > a + m && x > c + m) || (y < b - m && y < d - m) || (y > b + m && y > d + m)) continue; if (n === 3 && hypot(x - c, y - d) < R * .07 + .6) return 'H'; if (seg(x, y, a, b, c, d) < (n ? .8 : R * .05 + .5)) return 'h'; } return 0; },
  bdello: (x, y, R) => { const X = (x - y) * .7071, Y = (x + y) * .7071 + X * X * .012 - 1, d = cap(X, Y, R * .1, R * .72), w = R * .26; if (d < w) return d > w - 1.3 ? 'U' : X > R * .55 && abs(Y) < 1.2 ? 'h' : d < w - 2.4 && spot(X, Y, 5, 5) ? 'U' : 'Y'; return X < 0 && X > -R * 1.15 && abs(Y - R * .13 * sin(X * 5 / R)) < .8 ? 'U' : 0; },
};
export function sprites() { const S = {}, add = (n, frames, ax, ay) => { if (S[n]) throw new Error('sprite twice: ' + n); S[n] = { frames, ax, ay }; }; font(add); fauna(add); add('px', [new Px(1, 1).set(0, 0, C.H)], 0, 0);
  // loose pieces, white so they take any ink. A piece is never a plain square: that reads as one larger pixel. chip: w x h, four shapes each, corners broken off by single steps. bead: round, by diameter. _e has a black edge
  const WH = 0xffffffff, chips = [], beads = [new Px(1, 1).set(0, 0, WH)]; for (let h = 2; h < 8; h++) for (let w = 2; w < 8; w++) for (let v = 0; v < 4; v++) { const m = Math.min(w, h), cut = m < 3 ? (w + h < 5 ? [1, 0, 0, 0] : [1, 0, 1, 0]) : m < 4 ? [1, 1, 1, 0] : m < 5 ? [2, 1, 1, 1] : [3, 1, 2, 1], p = new Px(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = [x, w - 1 - x, w - 1 - x, x], Y = [y, y, h - 1 - y, h - 1 - y]; if (cut.every((_, i) => X[i] + Y[i] >= cut[(i + v) % 4])) p.set(x, y, WH); } chips.push(p); }
  for (let d = 1; d < 15; d++) { const p = new Px(d, d), m = (d - 1) / 2; for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) if (d < 3 || (d < 4 ? x + y > 0 && x + y < 4 /* a cross would sparkle */ : (x - m) ** 2 + (y - m) ** 2 <= d * d / 4 - .4)) p.set(x, y, WH); beads[d] = p; }
  add('chip', chips, 0, 0); add('chip_e', chips.map(p => p.outline(C.k)), 1, 1); for (const e of ['', '_e']) beads.forEach((p, d) => add('bead' + d + e, [e ? p.outline(C.k) : p]));
  // food: a grain with a darker underside. Frames: small and large, two shapes each; food0 ochre, food1 dull (when there is a lot of it)
  for (const [i, u] of [[0, 'U'], [1, 'Y']]) add('food' + i, [['.a', 'aa', 'b.'], ['a.', 'aa', '.b'], ['.aa', 'aaa', 'bb.'], ['aa.', 'aaa', '.bb']].map(r => art(r, { a: u, b: 'Y' })), 0, 0);
  // the largest hunter and harpoon, drawn at their size and not enlarged
  add('hunter2', rot(25, (x, y, ph) => x > -2 ? cap(x, y, 0, 5.2) < 3 ? (x > 2 ? 'h' : 'U') : 0 : x > -12 && abs(y - sin(x * .65 + ph * Math.PI) * 2.4) < 1.3 ? 'Y' : 0, 2)); add('harpoon2', rot(29, (x, y) => abs(y) < 1.2 && x > -12 && x < 12 ? 'h' : x > 5 && x < 12 && abs(y) < (12 - x) * .62 + .6 ? 'H' : 0));
  for (const k in GLYPHS) add('sym_' + k, [GLYPHS[k], ALT[k] || GLYPHS[k]].map(r => art(r).outline(C.k)));
  for (const k in PLATES) for (const [n, R] of [['pic_', 25], ['card_', 13]]) { const N = R * 2 + 3, p = new Px(N, N), m = (N - 1) / 2; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = PLATES[k](x - m, y - m, R); if (c) p.set(x, y, C[c]); } add(n + k, [p.outline(C.k)]); }
  for (const k in MUTS) add('mut_' + k, [art(MUTS[k]).outline(C.k)]);
  // prey: a plain grey capsule
  add('rod', rot(9, (x, y) => { const d = cap(x, y, -1.7, 1.7); return d < 1 ? 's' : d < 2 ? 'g' : 0; }));
  // Clostridium: drumstick, spore at the rear end
  add('clost', rot(15, (x, y) => { const s = hypot(x + 3.2, y); return s < 1.3 ? 'q' : s < 2.8 ? 'c' : cap(x, y, -3, 4) < 1.5 ? 'c' : 0; }));
  // phage: hexagonal head, thin tail, splayed legs forward
  add('phage', rot(15, (x, y) => { const u = x + 2.6, v = abs(y), hx = max(v, v * .5 + abs(u) * .866); if (hx < 1.2) return 'x'; if (hx < 2.7) return 'c'; if (x > 0 && x < 3 && v < .6) return 'c'; return x >= 1.8 && x <= 5.2 && abs(v - (x < 3.4 ? (x - 1.4) * 1.4 : 2.8 - (x - 3.4) * .3)) < .6 ? 'c' : 0; }));
  // Didinium: barrel, two beating belts, snout
  add('ciliate', rot(29, (x, y, ph) => { const v = abs(y), R = x < -7.5 || x > 6 ? 0 : x > 3.5 ? 7 - (x - 3.5) * 1.7 : 7 - max(0, -x - 3) ** 2 * .22; if (v < R) return abs(x + 3.5) < .6 || abs(x - 2.5) < .6 ? 'x' : 'c'; if (x > 5 && x < 11 && v < 1.6 - (x - 5) * .16) return 'c'; for (const b of [-3.5, 2.5]) if (v >= R && v < R + 3.2 && abs(x - b - (v - R) * (ph ? .7 : -.7)) < .7) return 'c'; return 0; }, 2));
  add('hunter', rot(13, (x, y, ph) => x > -1 ? cap(x, y, 0, 2.6) < 1.5 ? (x > 1 ? 'h' : 'U') : 0 : x > -6 && abs(y - sin(x * 1.3 + ph * Math.PI) * 1.2) < .75 ? 'Y' : 0, 2));
  add('harpoon', rot(15, (x, y) => abs(y) < .6 && x > -6 && x < 6 ? 'h' : x > 3 && x < 6 && abs(y) < 1.6 ? 'H' : 0));
  // body rings of the nematode. Phase 0 closed, 1 hit, 2 exposed
  for (const R of [4, 6, 8]) add('annul' + R, rot(R * 2 + 5, (x, y, ph) => abs(x + abs(y) * .12) < .6 && abs(y) < R ? 'xch'[ph] : 0, 3).map(p => { for (let i = 0; i < p.d.length; i++) if (p.d[i] === C.k) p.d[i] = 0; return p; }));
  // nematode head: lips and stylet
  add('stylet', rot(25, (x, y) => abs(y) < .6 && x > -2 && x < 10 ? 'h' : x > 3 && x < 6 && abs(abs(y) - 3) < .8 ? 'c' : 0));
  const ring = (R, col) => { const p = new Px(R * 2 + 3, R * 2 + 3), n = Math.ceil(R * 7); for (let i = 0; i < n; i++) p.set(round(R + 1 + cos(i / n * TAU) * R), round(R + 1 + sin(i / n * TAU) * R), col); return p; };
  for (const R of [3, 5, 6, 8, 12]) add('ring' + R, [ring(R, C.H)]);
  add('nucleus', [['...HHH...', '..HsssH..', '.HsssssH.', 'HsshHhssH', 'HssHHHssH', 'HsshHhssH', '.HsssssH.', '..HsssH..', '...HHH...'], ['...HHH...', '..HsssH..', '.HssssssH', 'HssshHhsH', 'HsssHHHsH', 'HssshHhsH', '.HssssssH', '..HsssH..', '...HHH...'].map(r => r.slice(0, 9))].map(r => art(r)));
  add('nucleus_x', [art(['...sss...', '..s...s..', '.s.....s.', 's.......s', 's.......s', 's.......s', '.s.....s.', '..s...s..', '...sss...'])]);
  // hostile nucleus
  add('nucleus_c', [art(['..ccc..', '.cqqqc.', 'cqqcqqc', 'cqcccqc', 'cqqcqqc', '.cqqqc.', '..ccc..'])]);
  // endospore cyst: spiked coat around closed shells
  add('cyst', [0, 1, 2].map(f => { const N = 33, p = new Px(N, N), m = 16; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x - m, v = y - m, r = hypot(u, v), a = Math.atan2(v, u), sp = abs(sin(a * 5 + .3)) * r * .2; let k = 0; if (r < 2.2 + f) k = 'c'; else if (r < 5.4) k = 'q'; else if (r < 6.4) k = 'x'; else if (r < 9.4) k = 'q'; else if (r < 11) k = 'c'; else if (r < 13.2 + f && sp < .85) k = 'c'; if (k) p.set(x, y, C[k]); } return p.outline(C.k); }));
  // only threats carry the heavy edge, 2 px: it holds the shape on lit water for every kind of colour vision
  for (const k of ['clost', 'phage', 'ciliate', 'cyst']) S[k].frames = S[k].frames.map(p => p.outline(C.k));
  // the swarm: every black edge goes down first (_e), every body after it (_b), so a crowd stays one shape. In a dense crowd only heads are drawn (dot)
  add('dot', [art(['.ccc.', 'ccqcc', 'cqqqc', 'ccqcc', '.ccc.']).outline(C.k).outline(C.k)]); add('dot_h', [art(['.hhh.', 'hhchh', 'hccch', 'hhchh', '.hhh.']).outline(C.k).outline(C.k)]);
  const split = k => { const F = S[k].frames, pick = black => F.map(p => { const q = p.clone(); for (let i = 0; i < q.d.length; i++) if (q.d[i] && (q.d[i] === C.k) !== black) q.d[i] = 0; return q; }); add(k + '_e', pick(true)); add(k + '_b', pick(false)); };
  // boss glyphs for the edge marker
  add('boss_titan', [art(['....ccccc....', '..ccccccccc..', '..cccccccxx..', '..ccccccxxx..', '..cccccxxxx..', '....ccxxx....', '......c......', '.....ccc.....', '......c......', '.....ccc.....', '..cc..c..cc..', '.c..ccccc..c.', 'c.....c.....c', 'c.....c.....c', '......c......']).outline(C.k).outline(C.k)]);
  add('boss_worm', [art(['.......cc...', '......cqqc..', '......cqqcc.', '.......ccqc.', '.........ccc', '...cccccccc.', '..ccccccc...', '.ccc........', '.ccc........', '..ccccccc...', '....cccccc..', '.......ccc..']).outline(C.k).outline(C.k)]);
  // hit versions: body turns bone for a few frames, the black edge stays
  const HOT = new Map([[C.c, C.h], [C.x, C.c], [C.q, C.c]]); for (const k of ['clost', 'phage', 'ciliate', 'cyst', 'nucleus_c', 'stylet']) add(k + '_h', S[k].frames.map(p => p.recolor(HOT)));
  for (const k of ['clost', 'phage', 'ciliate', 'cyst', 'clost_h', 'phage_h', 'ciliate_h', 'cyst_h', 'dot', 'dot_h']) split(k);
  add('capsid', [art(['..c..', '.cxc.', 'cxxxc', 'cxxxc', '.cxc.', '..c..']).outline(C.k)]);
  // giant phage: icosahedral head in three flat tones. Sheath, needle and legs are drawn live by the view.
  const X = 26, hx = [[X, 1], [X + 25, 15], [X + 25, 43], [X, 57], [X - 25, 43], [X - 25, 15]], tri = [[X, 13], [X + 15, 38], [X - 15, 38]], side = (p, a, b) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), inside = (p, P) => P.every((a, i) => side(p, a, P[(i + 1) % P.length]) >= 0);
  const head = (lit, mid, low) => { const H = new Px(53, 60); for (let y = 0; y < 60; y++) for (let x = 0; x < 53; x++) if (inside([x, y], hx)) H.set(x, y, inside([x, y], tri) ? lit : y > 38 || (x > X && y > 20) ? low : mid); const L = (a, b) => H.line(...a, ...b, C.c, 1); for (let i = 0; i < 6; i++) { const a = hx[i], b = hx[(i + 1) % 6]; H.line(...a, ...b, C.c, 2); } L(hx[0], tri[0]); L(hx[1], tri[0]); L(hx[1], tri[1]); L(hx[2], tri[1]); L(hx[3], tri[1]); L(hx[3], tri[2]); L(hx[4], tri[2]); L(hx[5], tri[2]); L(hx[5], tri[0]); for (let i = 0; i < 3; i++) L(tri[i], tri[(i + 1) % 3]); return H.outline(C.k); }; add('titan', [head(C.x, C.q, C.k), head(C.c, C.x, C.q)], 27, 30);
  // the head in six facets, for its death
  const T0 = S.titan.frames[1], fw = T0.w, fh = T0.h; add('titan_s', Array.from({ length: 6 }, (_, k) => { const p = new Px(fw, fh); for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) if (floor(((Math.atan2(y - 30, x - 27) / TAU + 1) % 1) * 6) === k) p.set(x, y, T0.get(x, y)); return p; }), 27, 30);
  return S; }
