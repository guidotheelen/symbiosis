// ART TEAM: every sprite, drawn in code. Flat ink, few pixels, no faces, 1px black edge. Rotating organisms are baked at 16 angles.
// Frame 0 of every sprite is the canonical glyph (the UI uses it). Beating organisms hold a second set of 16 frames.
import { C } from './pal.js'; import { Px, art } from './px.js'; import { font } from './art-font.js'; import { fauna } from './art-fauna.js';
export const ANG = 16; const TAU = Math.PI * 2, { abs, hypot, max, min, sin, cos, round, floor, sqrt } = Math;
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
export function sprites() { const S = {}, add = (n, frames, ax, ay) => { if (S[n]) throw new Error('sprite twice: ' + n); S[n] = { frames, ax, ay }; }; font(add); fauna(add); add('px', [new Px(1, 1).set(0, 0, C.H)], 0, 0);
  for (const k in GLYPHS) add('sym_' + k, [GLYPHS[k], ALT[k] || GLYPHS[k]].map(r => art(r).outline(C.k)));
  for (const k in MUTS) add('mut_' + k, [art(MUTS[k]).outline(C.k)]);
  // prey: a plain grey capsule
  add('rod', rot(9, (x, y) => { const d = cap(x, y, -1.7, 1.7); return d < 1 ? 'd' : d < 2 ? 'g' : 0; }));
  // Clostridium: drumstick, spore at the rear end
  add('clost', rot(15, (x, y) => { const s = hypot(x + 3.2, y); return s < 1.3 ? 'q' : s < 2.8 ? 'c' : cap(x, y, -3, 4) < 1.5 ? 'c' : 0; }));
  // phage: hexagonal head, thin tail, splayed legs forward
  add('phage', rot(15, (x, y) => { const u = x + 2.6, v = abs(y), hx = max(v, v * .5 + abs(u) * .866); if (hx < 1.2) return 'x'; if (hx < 2.7) return 'c'; if (x > 0 && x < 3 && v < .6) return 'c'; return x >= 1.8 && x <= 5.2 && abs(v - (x < 3.4 ? (x - 1.4) * 1.4 : 2.8 - (x - 3.4) * .3)) < .6 ? 'c' : 0; }));
  // Didinium: barrel, two beating belts, snout
  add('ciliate', rot(29, (x, y, ph) => { const v = abs(y), R = x < -7.5 || x > 6 ? 0 : x > 3.5 ? 7 - (x - 3.5) * 1.7 : 7 - max(0, -x - 3) ** 2 * .22; if (v < R) return v > R - 1.2 || x < -6.6 ? 'c' : abs(x + 3.5) < .6 || abs(x - 2.5) < .6 ? 'c' : 'q'; if (x > 5 && x < 11 && v < 1.6 - (x - 5) * .16) return 'c'; for (const b of [-3.5, 2.5]) if (v >= R && v < R + 3.2 && abs(x - b - (v - R) * (ph ? .7 : -.7)) < .7) return 'c'; return 0; }, 2));
  add('hunter', rot(13, (x, y, ph) => x > -1 ? cap(x, y, 0, 2.6) < 1.5 ? (x > 1 ? 'h' : 'U') : 0 : x > -6 && abs(y - sin(x * 1.3 + ph * Math.PI) * 1.2) < .75 ? 'Y' : 0, 2));
  add('harpoon', rot(15, (x, y) => abs(y) < .6 && x > -6 && x < 6 ? 'h' : x > 3 && x < 6 && abs(y) < 1.6 ? 'H' : 0));
  // body rings of the nematode. Phase 0 closed, 1 hit, 2 exposed
  for (const R of [4, 6, 8]) add('annul' + R, rot(R * 2 + 5, (x, y, ph) => abs(x + abs(y) * .12) < .6 && abs(y) < R ? 'xch'[ph] : 0, 3).map(p => { for (let i = 0; i < p.d.length; i++) if (p.d[i] === C.k) p.d[i] = 0; return p; }));
  // nematode head: lips and stylet
  add('stylet', rot(25, (x, y) => abs(y) < .6 && x > -2 && x < 10 ? 'h' : x > 3 && x < 6 && abs(abs(y) - 3) < .8 ? 'c' : 0));
  const ring = (R, col, step = 1) => { const p = new Px(R * 2 + 3, R * 2 + 3), n = Math.ceil(R * 7); for (let i = 0; i < n; i++) if (step === 1 || floor(i / n * R * 6.28) % step < step / 2) p.set(round(R + 1 + cos(i / n * TAU) * R), round(R + 1 + sin(i / n * TAU) * R), col); return p; };
  for (const R of [3, 5, 6, 8, 12, 18, 26, 38, 54, 74]) add('ring' + R, [ring(R, C.H)]); for (const R of [6, 12, 18, 26]) add('dash' + R, [ring(R, C.H, 6)]);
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
