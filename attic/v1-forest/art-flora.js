import { C, HEX, ramp } from './pal.js';
import { Px, art, rng, bayer, BAYER } from './px.js';

// Biome looks: lush ground ramp (4 tones, dark -> light), leaves, sparse accents
export const BIOMES = {
  meadow: { name: 'Mosswood', ground: ['#4a7440', '#547f45', '#5f8b49', '#78a24f'], leaf: ['01234', '12345', '01233', '12456'], fl: ['h', 'I', 'K', 'c'], light: [1, .98, .9], dark: .0, tint: [1.02, 1, .92] },
  marsh:  { name: 'Lily Fen', ground: ['#34624f', '#3d6d53', '#487a57', '#639463'], leaf: ['01223', '01234', '0123S'.replace('S', '4')], fl: ['K', 'h', 'F', 'L'], dark: .12, tint: [.92, 1, .98] },
  hollow: { name: 'Glowcap Hollow', ground: ['#1f3d4e', '#254858', '#2c5462', '#3b6d73'], leaf: ['ASDFG', 'ZXCFG', 'AXCFG'], fl: ['F', 'G', 'C', 'D'], dark: .62, tint: [.8, .95, 1.1] },
  autumn: { name: 'Emberleaf Grove', ground: ['#7d6a35', '#8a743a', '#977f3f', '#b3954a'], leaf: ['zxcvV', 'eYUUI', 'zxYvU', 'qexcv'], fl: ['c', 'U', 'h', 'v'], dark: .1, tint: [1.08, .98, .86] },
  frost:  { name: 'Hushed Pines', ground: ['#8fa9ab', '#a0b8b6', '#b1c6c0', '#cfdcd1'], leaf: ['A0123', 'A0S2f'], fl: ['C', 'G', 'K', 'c'], dark: .08, tint: [.92, .99, 1.08] },
  rot:    { name: 'The Withered Heart', ground: ['#4f6a3c', '#597540', '#648245', '#80984c'], leaf: ['01234'], fl: ['h', 'V', 'c', 'I'], dark: .42, tint: [1.02, .92, .95] },
};
const lum = c => ((c & 255) * .3 + ((c >> 8) & 255) * .59 + ((c >> 16) & 255) * .11) / 255;
export function wither(p) { const rp = ramp('q789n$'), o = p.clone(); for (let i = 0; i < o.d.length; i++) { const c = o.d[i]; if (c && c !== C.k) o.d[i] = rp[Math.min(5, Math.floor(lum(c) * 5.4))]; } return o; }

// Leaf mass: lit clumps plus hand-like leaf dabs
function canopy(p, r, clumps, rp, dens = 1) {
  for (const [x, y, rx, ry, b = 0] of clumps) {
    p.ball(x, y + 1, rx + .6, ry + .8, [rp[0]]); p.ball(x, y, rx, ry, rp, { dither: .3, bias: b - .02 });
    const n = Math.floor(rx * ry * .42 * dens);
    for (let i = 0; i < n; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * .98, lx = Math.round(x + Math.cos(a) * rx * q), ly = Math.round(y + Math.sin(a) * ry * q), c = p.get(lx, ly), k = rp.indexOf(c); if (k < 0) continue;
      const lit = (Math.cos(a) * -.5 + Math.sin(a) * -.65) * q, up = r() < .45 + lit * .5, nc = rp[Math.max(0, Math.min(rp.length - 1, k + (up ? 1 : -1)))];
      p.set(lx, ly, nc).set(lx + 1, ly, nc); if (r() < .5) p.set(lx + (r() < .5 ? 0 : 1), ly + (up ? 1 : -1), nc); }
    for (let i = 0; i < rx * 1.4; i++) { const a = r() * 6.28, ex = Math.round(x + Math.cos(a) * rx), ey = Math.round(y + Math.sin(a) * ry); p.set(ex, ey, rp[Math.sin(a) < -.2 ? 3 : 1] || rp[1]); }
  } return p;
}
function trunk(p, r, x, y0, y1, w, rp = ramp('qwert'), flare = 3) {
  for (let y = y0; y <= y1; y++) { const t = (y - y0) / (y1 - y0), hw = w / 2 + Math.pow(t, 5) * flare; for (let i = -Math.floor(hw); i <= Math.floor(hw); i++) { const l = .62 - (i / hw) * .36 + (((i * 7 + Math.floor(y * .22 + i)) % 4 === 0) ? -.2 : 0); p.set(x + i, y, rp[Math.max(0, Math.min(rp.length - 1, Math.floor(l * rp.length)))]); } } return p;
}
function broadleaf(seed, leaf, big = 1, birch) {
  const r = rng(seed), W = Math.round(44 * big + 6), H = Math.round(54 * big + 6), p = new Px(W, H), cx = W >> 1, rp = ramp(leaf), base = H - 3;
  trunk(p, r, cx, Math.round(H * .5), base, Math.round(6 * big), birch ? ramp('9fgh@') : undefined, 3);
  if (birch) for (let i = 0; i < 6; i++) p.rect(cx - 2 + r.i(0, 2), Math.round(H * .6) + i * 4, 2, 1, C.s);
  const cy = H * .36, R = 15 * big, cl = []; const n = 9;
  for (let i = 0; i < n; i++) { const a = i / n * 6.28 + r.r(-.2, .2); cl.push([cx + Math.cos(a) * R * .72, cy + Math.sin(a) * R * .55 + 1, r.r(.46, .62) * R, r.r(.4, .52) * R, Math.sin(a) < 0 ? .04 : -.12]); }
  cl.sort((a, b) => b[1] - a[1]); cl.push([cx - 1, cy - 1, R * .66, R * .56, .04], [cx - R * .3, cy - R * .4, R * .45, R * .36, .1]);
  canopy(p, r, cl, rp); return p.outline();
}
function pine(seed, leaf, big = 1, snow) {
  const r = rng(seed), W = Math.round(34 * big + 4), H = Math.round(58 * big + 4), p = new Px(W, H), cx = W >> 1, rp = ramp(leaf); trunk(p, r, cx, H - 14, H - 3, 5);
  const tiers = 5; for (let t = tiers - 1; t >= 0; t--) { const y0 = 2 + t * (H - 22) / tiers * .92, h = 15 * big, hwm = (6 + t * 2.7) * big;
    for (let y = 0; y < h; y++) { const hw = hwm * (y / h) + .6; for (let x = -Math.floor(hw); x <= hw; x++) { if (y > h - 4 && (x + 40 + t) % 4 > (h - y)) continue; let l = .66 - (x / hw) * .32 - (y / h) * .22 + (r() - .5) * .16; if (y / h > .84) l -= .22; let c = rp[Math.max(0, Math.min(rp.length - 1, Math.floor(l * rp.length + (bayer(x + 40, y) - .5) * .5)))]; if (snow && (y / h < .36 || (y / h < .6 && x < hw * .1)) && r() < .93) c = C[x > hw * .35 ? 'g' : y / h < .24 ? '@' : 'h']; p.set(cx + x, y0 + y, c); } } } return p.outline();
}
function willow(seed, leaf) { const r = rng(seed), p = new Px(62, 66), rp = ramp(leaf); trunk(p, r, 31, 26, 62, 8, undefined, 5); canopy(p, r, [[14, 24, 11, 8, -.1], [48, 24, 11, 8, -.12], [31, 24, 13, 9, -.05], [20, 15, 12, 9, 0], [42, 15, 12, 9, -.03], [30, 11, 14, 9, .06]], rp);
  for (let x = 4; x < 59; x += 2) { const y0 = 24 + Math.round(Math.sin(x * .3) * 3), L = r.i(9, 27) * (Math.abs(x - 31) < 7 ? .35 : 1); for (let y = 0; y < L; y++) { const k = x < 26 ? 3 : x < 44 ? 2 : 1; p.set(x + Math.round(Math.sin(y * .25 + x) * .8), y0 + y, rp[Math.max(0, Math.min(4, k - (y % 4 === 3 ? 1 : 0) + (y % 5 === 0 ? 1 : 0)))]); } } return p.outline(); }
function shroomTree(seed, leaf, big = 1) { const r = rng(seed), W = Math.round(46 * big), H = Math.round(54 * big), p = new Px(W, H), cx = W >> 1, rp = ramp(leaf), cy = Math.round(18 * big), rx = 20 * big;
  trunk(p, r, cx, cy, H - 3, Math.round(8 * big), ramp('sdfgh'), 3); for (let y = 0; y < 5; y++) for (let x = -Math.floor(rx * .82 - y * 2); x < rx * .82 - y * 2; x++) p.set(cx + x, cy + y, C[(x + 80) % 3 ? 's' : 'd']);
  for (let y = -Math.floor(15 * big); y <= 1; y++) for (let x = -Math.floor(rx); x <= rx; x++) { const q = (x / rx) ** 2 + (y / (15 * big)) ** 2; if (q > 1) continue; const l = .5 - x / rx * .3 - y / (15 * big) * .42 - (y > -2 ? .25 : 0); p.set(cx + x, cy + y, rp[Math.max(0, Math.min(3, Math.floor(l * 4.6 + (bayer(x + 80, y + 80) - .5) * .6)))]); }
  for (let i = 0; i < 9; i++) { const x = cx + r.r(-.75, .75) * rx, y = cy - r.r(3, 11) * big; if (p.get(Math.round(x), Math.round(y) - 2) && p.get(Math.round(x), Math.round(y) - 1)) { p.ball(x, y, r.r(1, 2.4), r.r(.8, 1.6), [rp[4]]); } }
  for (let i = -2; i < 3; i++) { const x = cx + Math.round(i * rx * .33); for (let j = 0; j < 3 + ((i + 5) % 3) * 2; j++) if (j % 2 === 0) p.set(x, cy + 6 + j, rp[4]); } return p.outline(); }
function deadTree(seed) { const r = rng(seed), p = new Px(50, 62), rp = ['w', '9', 'n', '$']; const go = (x, y, a, l, w) => { const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l; p.line(x, y, x1, y1, C[w > 3 ? '9' : '8'], w); p.line(x - w / 3, y, x1 - w / 3, y1, C[w > 2 ? 'n' : '9'], Math.max(1, w / 3)); if (w > 1) { go(x1, y1, a - r.r(.3, .7), l * r.r(.62, .8), w - 1.3); go(x1, y1, a + r.r(.3, .7), l * r.r(.62, .8), w - 1.3); } }; trunk(p, r, 25, 44, 58, 6, ramp('7899n'), 4); go(25, 45, -1.57 + r.r(-.15, .15), 15, 5.5); for (let i = 0; i < 8; i++) { const x = r.i(8, 42), y = r.i(8, 50); if (p.get(x, y)) p.set(x, y, C.H).set(x + 1, y, C.J).set(x, y + 1, C.J); } return p.outline(); }

function rock(seed, w, h, rp = 'asdfgh', moss) { const r = rng(seed), p = new Px(w + 2, h + 2), pts = []; const n = 9; for (let i = 0; i < n; i++) pts.push(r.r(.82, 1.08)); const cx = w / 2 + .5, cy = h / 2 + .5, R = ramp(rp);
  for (let y = 0; y < h + 2; y++) for (let x = 0; x < w + 2; x++) { const dx = (x - cx) / (w / 2), dy = (y - cy) / (h / 2), a = ((Math.atan2(dy, dx) / 6.283 + 1) % 1) * n, i = Math.floor(a), k = pts[i] + (pts[(i + 1) % n] - pts[i]) * (a - i), q = Math.hypot(dx, dy) / k; if (q > 1) continue; const plane = (dx * -.6 + dy * -.8); let l = plane > .32 ? .84 : plane > -.12 ? .62 : plane > -.55 ? .38 : .16; l += (r() - .5) * .14 - (dy > .7 ? .12 : 0); let c = R[Math.max(0, Math.min(R.length - 1, Math.floor(l * R.length)))]; if (moss && dy < -.25 + Math.sin(x * 1.3) * .16) c = C[l > .7 ? '5' : l > .5 ? '4' : '3']; p.set(x, y, c); } return p.outline(); }

function stumpBase(p, r, cx, top, bot, w) { trunk(p, r, cx, top, bot, w, ramp('qweert'), 5); p.ball(cx, top, w / 2 + .5, w * .19, ramp('er')); p.ball(cx, top - .5, w / 2 - 1.5, w * .19 - 1.2, ramp('rtty'), { dither: 0 }); for (const q of [.68, .36]) for (let a = 0; a < 40; a++) { if (a % 9 === 0) continue; p.set(cx + Math.cos(a * .157) * w / 2 * q, top - .5 + Math.sin(a * .157) * w * .19 * q, C.r); } }
const tuft = (r, n, h, cols, w) => { const p = new Px(w, h + 1); for (let i = 0; i < n; i++) { const x = r.r(w * .3, w * .7), l = r.i(Math.ceil(h * .5), h), dx = (x - w / 2) * r.r(.6, 1.3); for (let j = 0; j < l; j++) { const t = j / l; p.set(Math.round(x + dx * t * t), h - j, C[cols[Math.min(cols.length - 1, Math.floor(t * cols.length))]]); } } return p; };
function blossom(kind, c, hi) { // small flower heads
  return kind === 0 ? art(['.a.a.', 'abbba', '.bcb.', 'abbba', '.a.a.'].map(s => s.replace(/a/g, c).replace(/b/g, hi).replace(/(?<=\..)c(?=.\.)/, 'Y')), {}) : kind === 1 ? art([`.${c}.`, `${c}I${c}`, `.${c}.`]) : art([`${hi}${c}`, `${c}${c}`]); }
function flowerbed() { const r = rng(5), p = new Px(48, 32); for (let i = 0; i < 26; i++) { const x = r.i(2, 40), y = 20 + r.i(0, 8); p.blit(tuft(r, 4, r.i(5, 9), '1234', 7), x, y - 8); }
  const heads = [[7, 9, 'c', 'v'], [15, 4, 'U', 'I'], [23, 8, 'K', '@'], [31, 3, 'c', 'v'], [39, 9, 'U', 'I'], [11, 15, 'L', 'K'], [20, 14, 'h', '@'], [28, 13, 'U', 'I'], [36, 16, 'L', 'K'], [4, 18, 'h', '@'], [43, 18, 'c', 'v']];
  for (const [x, y, a, b] of heads) { p.line(x, y + 3, x + (24 - x) * .12, 25, C[2], 1); p.set(x + 1, y + 7, C[4]); }
  for (const [x, y, a, b] of heads) p.blit(art([`..${a}${a}..`.slice(0, 5) + '', `.${b}${b}${a}.`, `${b}${b}e${a}${a}`, `.${b}${a}${a}.`, `..${a}..`]), x - 2, y - 2); return p.outline(); }
function pond(f) { const r = rng(9), p = new Px(64, 38); p.ball(32, 20, 31, 17, ramp('123')); p.ball(32, 20, 29, 15, ramp('we')); p.ball(32, 21, 28, 14, [C.A]); p.ball(32, 21.5, 26.5, 12.5, [C.S]); p.ball(33, 23, 20, 8, [C.D]);
  for (let i = 0; i < 7; i++) { const x = r.i(12, 48), y = r.i(13, 30), l = r.i(3, 7); for (let j = 0; j < l; j++) if (((j + f * 2) >> 1) % 3) p.set(x + j, y, C.F); }
  for (const [x, y, s] of [[17, 17, 6], [44, 15, 5], [39, 27, 7], [22, 28, 4]]) { p.ball(x, y, s, s * .55, ramp('234'), { dither: 0 }); p.line(x, y, x + s, y - 1, C.S, 1); p.set(x - 1, y - 1, C[5]); }
  p.blit(art(['..K.K..', '.KK@KK.', 'LK@I@KL', '.LKKKL.']), 36, 22); p.blit(art(['.@.@.', '@KIK@', '.KKK.']), 15, 13);
  for (const [x, h] of [[3, 15], [6, 20], [9, 13], [56, 18], [59, 13]]) { p.line(x, 24, x, 24 - h, C[3], 1); p.rect(x - (x < 30 ? 0 : 1), 24 - h, 2, 5, C.e).set(x, 24 - h, C.r); } for (let i = 0; i < 9; i++) p.blit(tuft(r, 3, 6, '1234', 6), r.pick([0, 2, 5, 52, 55, 57]), 17 + r.i(0, 6)); return p.outline(); }
function oldStump() { const r = rng(4), p = new Px(46, 46); stumpBase(p, r, 22, 13, 40, 26); for (const [x, h] of [[11, 7], [14, 11], [33, 6]]) for (let j = 0; j < h; j++) p.rect(x, 12 - j, 3 - (j > h - 3), 1, C[j % 3 ? 'e' : 'r']);
  for (const [x, y, s] of [[34, 18, 6], [36, 26, 7], [33, 33, 5], [10, 24, 5], [9, 33, 4]]) { p.ball(x, y, s, 2.4, ramp('rtyy#'), { dither: 0 }); p.rect(x - s + 2, y + 2, s * 2 - 4, 1, C.e); }
  p.blit(art(['.ccc@.', 'c@cccc', '.#k#k.'.replace(/k/g, '#'), '..##..']), 18, 6); p.blit(art(['.cc.', 'c@cc', '.##.']), 25, 9);
  for (let i = 0; i < 18; i++) { const x = r.i(1, 38); p.blit(tuft(r, 4, r.i(4, 8), r.pick(['1234', '0123', '2345']), 7), x, 35 + r.i(0, 2)); } return p.outline(); }
function glowcaps(f) { const r = rng(6), p = new Px(44, 40); const one = (x, y, w, h, rp) => { p.rect(x - 1, y, 3, h, C.g).rect(x + 1, y, 1, h, C.f).rect(x - 1, y, 1, h, C.h); for (let j = -Math.round(w * .62); j <= 0; j++) for (let i = -w; i <= w; i++) if ((i / w) ** 2 + (j / (w * .66)) ** 2 <= 1) { const l = .55 - i / w * .28 - j / w * .4; p.set(x + i, y + j, rp[Math.max(0, Math.min(4, Math.floor(l * 4.4 + f * .35)))]); } for (let i = -w + 1; i < w; i++) p.set(x + i, y + 1, rp[(i + 20) % 2 ? 4 : 0]); p.rect(x - Math.round(w * .4), y - Math.round(w * .35), 2, 1, C.G).set(x + Math.round(w * .4), y - 2, C.G); };
  const a = ramp('ASDFG'); one(22, 12, 11, 24, a); one(9, 21, 7, 14, a); one(35, 20, 7, 15, ramp('ZXCFG')); one(15, 29, 4, 7, ramp('ZXCFG')); one(29, 30, 5, 6, a); for (let i = 0; i < 12; i++) p.blit(tuft(r, 4, 5, '0123', 7), r.i(1, 35), 31 + r.i(0, 2)); return p.outline(); }
function berrybush() { const r = rng(8), p = new Px(46, 36); trunk(p, r, 22, 22, 32, 5); canopy(p, r, [[9, 21, 8, 8, -.1], [36, 21, 8, 8, -.12], [22, 22, 11, 9, -.08], [14, 13, 10, 8, .02], [30, 13, 10, 8, 0], [22, 9, 10, 7, .08]], ramp('01234')); for (let i = 0; i < 17; i++) { const x = r.i(4, 38), y = r.i(5, 26); if (p.get(x, y) && p.get(x + 2, y + 2)) { p.rect(x, y, 3, 3, C.x).rect(x, y, 2, 2, C.c).set(x, y, C.V); } } return p.outline(); }

// The Heart Tree, stage 0 (dormant) .. 4 (full bloom)
function heartTree(stage, seed = 31) { const r = rng(seed), W = 124, H = 132, p = new Px(W, H), dead = stage === 0, wood = dead ? ramp('q789n$') : ramp('qweert'), cx = 62;
  const br = (x, y, x1, y1, w) => { const n = Math.ceil(Math.hypot(x1 - x, y1 - y)); for (let i = 0; i <= n; i++) { const t = i / n, q = w * (1 - t * .55) / 2, bx = x + (x1 - x) * t + Math.sin(t * 5 + x) * 1.6, by = y + (y1 - y) * t; for (let j = -Math.floor(q); j <= q; j++) for (let k = -Math.floor(q); k <= q; k++) { const l = .55 - (j + k) / (q * 2 + 1) * .5; p.set(Math.round(bx + j), Math.round(by + k), wood[Math.max(0, Math.min(5, Math.floor(l * 6)))]); } } };
  for (const [x, y] of [[26, 124], [38, 128], [54, 129], [72, 129], [88, 127], [100, 123]]) br(cx + (x - cx) * .3, 108, x, y, 9);
  for (let y = 58; y < 122; y++) { const t = (y - 58) / 64, hw = 10 + Math.pow(t, 3) * 9 + Math.sin(y * .16) * 1.2; for (let x = -Math.floor(hw); x <= hw; x++) { const g = Math.floor((x + 40) * .62 + Math.sin(y * .1) * 2.2); p.set(cx + x + Math.round(Math.sin(y * .06) * 2), y, wood[Math.max(0, Math.min(5, Math.floor((.64 - x / hw * .38 + (g % 3 === 0 ? -.2 : 0)) * 6 + (bayer(x + 40, y) - .5) * .5)))]); } }
  br(56, 66, 24, 42, 10); br(68, 66, 100, 40, 10); br(60, 64, 48, 22, 9); br(65, 64, 78, 20, 9); br(34, 49, 14, 52, 5); br(92, 46, 112, 50, 5); br(50, 32, 34, 18, 5); br(76, 30, 92, 18, 5); br(38, 50, 34, 30, 4); br(88, 48, 90, 30, 4);
  // heart-shaped hollow
  const hs = ['.NNN.NNN.', 'NNNNNNNNN', 'NNNNNNNNN', 'NNNNNNNNN', '.NNNNNNN.', '..NNNNN..', '...NNN...', '....N....'], hh = ['.........', '..XX.XX..', '.XXXXXXX.', '.XXXXXXX.', '..XXXXX..', '...XXX...', '....X....', '.........'], hc = ['8', 'e', 'Y', 'U', 'I'][stage]; p.blit(art(hs), cx - 6, 80); hh.forEach((row, y) => [...row].forEach((c, x) => { if (c === 'X') p.set(cx - 6 + x, 80 + y, C[y < 3 && stage > 1 ? (stage > 3 ? '@' : 'I') : hc]); }));
  const L = ramp(stage < 2 ? '01233' : '01234'), all = [[20, 48, 13, 10, -.08], [104, 46, 13, 10, -.12], [34, 40, 15, 12, -.05], [90, 38, 15, 12, -.08], [62, 44, 17, 11, -.1], [46, 28, 16, 13, 0], [78, 26, 16, 13, -.02], [30, 22, 12, 9, .04], [96, 22, 11, 9, 0], [62, 18, 18, 13, .05], [50, 12, 11, 8, .1]];
  const sc = [0, .42, .72, .92, 1.04][stage]; if (stage) { const sub = []; for (const [x, y, a, b, c] of all) { const A = a * sc, B = b * sc; for (let i = 0; i < 7; i++) { const t = i / 7 * 6.28 + x; sub.push([x + Math.cos(t) * A * .68, y + Math.sin(t) * B * .62, A * r.r(.4, .54), B * r.r(.4, .54), c - .06 + (Math.sin(t) < 0 ? .1 : -.08)]); } sub.push([x - 1, y - B * .2, A * .62, B * .55, c + .05]); } canopy(p, r, sub, L, 1.1); }
  if (stage === 4) for (let i = 0; i < 95; i++) { const x = r.i(8, 114), y = r.i(4, 56); if (p.get(x - 1, y) && p.get(x + 2, y + 1) && L.includes(p.get(x, y))) { const k = r(); p.blit(k < .55 ? art(['.K.', 'K@K', '.L.']) : k < .8 ? art(['@K', 'KL']) : art(['I']), x - 1, y - 1); } }
  if (dead) for (let i = 0; i < 6; i++) { const x = cx + r.i(-14, 14), y = r.i(64, 116); p.ball(x, y, 3, 3, ramp('NN')); p.ball(x, y, 2, 2, ramp('JHW'), { dither: 0 }); }
  if (stage) for (let i = 0; i < 26; i++) p.blit(tuft(r, 4, r.i(4, 9), r.pick(['1234', '0123', '2345']), 7), r.i(18, 100), 115 + r.i(0, 6)); return p.outline(); }

function bud() { const p = new Px(20, 24); p.ball(10, 13, 7.5, 9, ramp('12345'), { dither: .2 }); for (const s of [-1, 0, 1]) p.line(10 + s * 1, 5, 10 + s * 5, 14, C[2], 1); p.blit(art(['..5..', '.45..', '.34..', '..3..']), 7, 0); p.line(3, 21, 17, 21, C[2], 2); p.blit(art(['44....44', '.34..43.']), 6, 20); return p.outline(); }

export function flora(add) {
  const trees = { meadow: [...BIOMES.meadow.leaf.map((l, i) => broadleaf(10 + i, l, [1, 1.15, .85, .95][i])), pine(3, '01234'), broadleaf(23, '01234', .62)], marsh: [willow(1, '01234'), willow(2, '01223'), broadleaf(16, '01223', .8), willow(5, '12345')], hollow: [shroomTree(1, 'ASDFG'), shroomTree(2, 'ZXCFG', 1.2), shroomTree(3, 'ASDFG', .7), shroomTree(4, 'AXCFG', .95)], autumn: [...BIOMES.autumn.leaf.map((l, i) => broadleaf(40 + i, l, [1.1, .95, 1, .8][i], i % 2)), pine(8, '01233', .9)], frost: [pine(1, 'A0122', 1, 1), pine(2, 'A0123', 1.2, 1), pine(4, 'A0122', .75, 1), pine(6, 'A01S2', .95, 1)], rot: [deadTree(1), deadTree(2), deadTree(3), deadTree(7)] };
  for (const b in trees) { trees[b].forEach((t, i) => { add(`tree_${b}_${i}`, [t], t.w >> 1, t.h - 3); }); }
  for (const b in BIOMES) { const B = BIOMES[b], r = rng(b.length * 77 + b.charCodeAt(0)), gc = { meadow: '2345', marsh: '1234', hollow: 'ASDF', autumn: 'eYUI', frost: 'dfgh', rot: '2345' }[b];
    for (let i = 0; i < 4; i++) { const t = tuft(r, 4 + i, 5 + i, gc, 9); add(`grass_${b}_${i}`, [t], 4, 5 + i); }
    B.fl.forEach((c, i) => { const p = new Px(9, 11), h = 5 + (i % 3); p.line(4, 10, 4, 10 - h, C[gc[1]], 1).set(5, 8, C[gc[2]]).set(3, 7, C[gc[2]]).set(3, 9, C[gc[2]]); const hi = { h: '@', I: '@', K: '@', c: 'v', F: 'G', G: '@', C: 'F', D: 'F', U: 'I', v: 'V', L: 'K', V: 'I' }[c]; p.blit(i % 2 ? art([`.${c}.`, `${hi}Y${c}`, `.${c}.`]) : art([`.${hi}.${c}.`, `${hi}${hi}Y${c}${c}`, `.${c}${c}${c}.`, `..${c}..`]), i % 2 ? 3 : 2, 9 - h - 2); add(`flower_${b}_${i}`, [p], 4, 11); }); }
  for (let i = 0; i < 5; i++) add(`rock_${i}`, [rock(50 + i, [9, 14, 20, 26, 12][i], [7, 11, 15, 18, 13][i], i === 1 ? 'qwedfg' : 'asdfgh', i === 2 || i === 3)], [6, 9, 12, 15, 8][i], [7, 11, 15, 18, 13][i]);
  { const r = rng(2); const fern = new Px(24, 14); for (const a of [-2.7, -2.25, -1.8, -1.35, -.9, -.45]) for (let i = 0; i < 11; i++) { const x = 12 + Math.cos(a) * i, y = 12 + Math.sin(a) * i * .9 + i * i * .035; fern.set(x, y, C[i > 6 ? 5 : 4]).set(x, y + 1, C[i > 6 ? 4 : 3]).set(x + 1, y + 1, C[2]); } add('fern', [fern.outline()], 13, 14);
    const log = new Px(34, 17); for (let y = 0; y < 11; y++) for (let x = 6; x < 31; x++) log.set(x, y + 3, C[y < 2 ? 't' : y < 5 ? (x * 3 + y) % 7 ? 'r' : 'e' : y < 8 ? (x + y) % 6 ? 'e' : 'w' : 'w']); log.ball(6, 8, 4, 5.4, ramp('rt')); log.ball(6, 8, 2.6, 3.6, ramp('ty'), { dither: 0 }).set(6, 8, C.r).set(6, 7, C.r); for (let x = 12; x < 29; x++) if ((x * 7) % 5) log.set(x, 3, C[4]).set(x, 2 + (x % 3 > 0), C[5]); log.line(23, 3, 26, 0, C.r, 2); add('log', [log.outline()], 18, 14);
    const tw = new Px(20, 12); tw.line(1, 10, 18, 3, C.e, 2).line(8, 7, 11, 1, C.e, 1).line(13, 5, 18, 8, C.e, 1).line(2, 9, 17, 3, C.r, 1); add('twig', [tw.outline()], 10, 9);
    const mu = art(['..cccc......', '.c@ccc@.....', 'cccc@ccc.cc.', 'xccccccxc@cc', '..####..xccx', '..##%%...##.', '..##%%...#%.']); add('shrooms', [mu.outline()], 7, 8);
    const tan = art(['...yyyy.....', '..yttttt....', '.yttttttr.yy', '..rrrrrr.ytt', '...##%..rrrr', '...##%...#%.', '...##%...#%.']); add('shrooms_tan', [tan.outline()], 7, 8);
    const bone = art(['.hhh...', 'hhhhh.g', 'hNhNh.g', 'hhhhggf', '.hgh.f.']); add('bones', [bone.outline()], 4, 5); }
  const H = { flowerbed: [flowerbed()], pond: [0, 1, 2].map(pond), oldstump: [oldStump()], glowcaps: [glowcaps(0), glowcaps(1)], berrybush: [berrybush()] }, anchor = { flowerbed: 30, pond: 22, oldstump: 43, glowcaps: 38, berrybush: 34 };
  for (const k in H) { add('hab_' + k, H[k], H[k][0].w >> 1, anchor[k]); add('hab_' + k + '_off', [wither(H[k][0])], H[k][0].w >> 1, anchor[k]); }
  for (let s = 0; s < 5; s++) add('heart_' + s, [heartTree(s)], 63, 126);
  const b = bud(), bw = wither(b); for (const [x, y] of [[6, 9], [13, 14], [8, 18]]) bw.set(x, y, C.H).set(x + 1, y, C.W).set(x, y + 1, C.J); add('bud', [b], 11, 24); add('bud_off', [bw], 11, 24);
}

// Seamless 128px ground tiles
export function groundTile(biome, dead) { const N = 128, p = new Px(N, N), r = rng(biome.length * 13 + (dead ? 99 : 1)), cols = (dead ? ['#332d38', '#3b343f', '#443c47', '#544a53'] : BIOMES[biome].ground).map(h => { const n = parseInt(h.slice(1), 16); return ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; });
  const G = 8, g = Array.from({ length: G * G }, r), s = (x, y) => { const fx = x / N * G, fy = y / N * G, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, q = (a, b) => g[((b + G) % G) * G + ((a + G) % G)], sm = t => t * t * (3 - 2 * t); return (q(i, j) * (1 - sm(u)) + q(i + 1, j) * sm(u)) * (1 - sm(v)) + (q(i, j + 1) * (1 - sm(u)) + q(i + 1, j + 1) * sm(u)) * sm(v); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const n = s(x, y) + (((x >> 1) + (y >> 1)) % 2 ? .025 : -.025); p.d[y * N + x] = cols[n < .36 ? 0 : n < .66 ? 1 : 2]; }
  const w = (x, y, c) => { p.d[((y + N) % N) * N + ((x + N) % N)] = c; };
  if (!dead) { for (let i = 0; i < 210; i++) { const x = r.i(0, N), y = r.i(0, N), k = r(), c = cols[k < .3 ? 3 : k < .65 ? 2 : 0]; if (biome === 'frost' && r() < .5) { w(x, y, cols[3]); w(x + 1, y, cols[3]); w(x + 2, y + 1, cols[0]); continue; } w(x, y, c); w(x, y + 1, c); if (r() < .7) { w(x + 2, y - 1, c); w(x + 2, y, c); w(x + 1, y + 1, c); } if (r() < .4) w(x - 2, y, c); }
    if (biome === 'autumn') for (let i = 0; i < 70; i++) { const x = r.i(0, N), y = r.i(0, N), c = C[r.pick(['c', 'v', 'Y', 'x', 'U'])]; w(x, y, c); w(x + 1, y, c); if (r() < .5) w(x + 1, y + 1, c); } if (biome === 'hollow') for (let i = 0; i < 22; i++) w(r.i(0, N), r.i(0, N), C[r.pick(['F', 'D', 'D'])]); }
  else { for (let i = 0; i < 26; i++) { let x = r.i(0, N), y = r.i(0, N), a = r() * 6.28; for (let j = 0; j < r.i(5, 16); j++) { w(Math.round(x), Math.round(y), C[7]); if (r() < .3) w(Math.round(x), Math.round(y) + 1, cols[3]); a += r.r(-.7, .7); x += Math.cos(a); y += Math.sin(a) * .7; } } for (let i = 0; i < 60; i++) { const x = r.i(0, N), y = r.i(0, N); w(x, y, cols[3]); w(x + 1, y, cols[r() < .5 ? 3 : 0]); } for (let i = 0; i < 9; i++) { const x = r.i(0, N), y = r.i(0, N); w(x, y, C.B); w(x + 1, y, C.J); } }
  return p; }
export function tiles(add) { for (const b in BIOMES) add(b, [groundTile(b, false)], 0, 0); add('dead', [groundTile('meadow', true)], 0, 0); }
