import { C, ramp } from './pal.js';
import { Px, art, rng, bayer } from './px.js';
// ---- bitmap font: 7px caps, 5px x-height, 2px descenders. Rows top->bottom, 'x' = ink.
const F = `
A .xx.|x..x|x..x|xxxx|x..x|x..x|x..x
B xxx.|x..x|x..x|xxx.|x..x|x..x|xxx.
C .xx.|x..x|x...|x...|x...|x..x|.xx.
D xxx.|x..x|x..x|x..x|x..x|x..x|xxx.
E xxxx|x...|x...|xxx.|x...|x...|xxxx
F xxxx|x...|x...|xxx.|x...|x...|x...
G .xxx|x...|x...|x.xx|x..x|x..x|.xxx
H x..x|x..x|x..x|xxxx|x..x|x..x|x..x
I xxx|.x.|.x.|.x.|.x.|.x.|xxx
J ..xx|...x|...x|...x|...x|x..x|.xx.
K x..x|x..x|x.x.|xx..|x.x.|x..x|x..x
L x...|x...|x...|x...|x...|x...|xxxx
M x...x|xx.xx|x.x.x|x.x.x|x...x|x...x|x...x
N x..x|xx.x|xx.x|x.xx|x.xx|x..x|x..x
O .xx.|x..x|x..x|x..x|x..x|x..x|.xx.
P xxx.|x..x|x..x|xxx.|x...|x...|x...
Q .xx.|x..x|x..x|x..x|x..x|x.x.|.x.x
R xxx.|x..x|x..x|xxx.|x.x.|x..x|x..x
S .xxx|x...|x...|.xx.|...x|...x|xxx.
T xxxxx|..x..|..x..|..x..|..x..|..x..|..x..
U x..x|x..x|x..x|x..x|x..x|x..x|.xx.
V x...x|x...x|x...x|x...x|.x.x.|.x.x.|..x..
W x...x|x...x|x...x|x.x.x|x.x.x|xx.xx|x...x
X x...x|x...x|.x.x.|..x..|.x.x.|x...x|x...x
Y x...x|x...x|.x.x.|..x..|..x..|..x..|..x..
Z xxxx|...x|..x.|.x..|x...|x...|xxxx
a ....|....|.xx.|...x|.xxx|x..x|.xxx
b x...|x...|xxx.|x..x|x..x|x..x|xxx.
c ...|...|.xx|x..|x..|x..|.xx
d ...x|...x|.xxx|x..x|x..x|x..x|.xxx
e ....|....|.xx.|x..x|xxxx|x...|.xxx
f .xx|x..|xxx|x..|x..|x..|x..
g ....|....|.xxx|x..x|x..x|x..x|.xxx|...x|.xx.
h x...|x...|xxx.|x..x|x..x|x..x|x..x
i x|.|x|x|x|x|x
j .x|..|.x|.x|.x|.x|.x|.x|x.
k x...|x...|x..x|x.x.|xx..|x.x.|x..x
l x.|x.|x.|x.|x.|x.|.x
m .....|.....|xxxx.|x.x.x|x.x.x|x.x.x|x.x.x
n ....|....|xxx.|x..x|x..x|x..x|x..x
o ....|....|.xx.|x..x|x..x|x..x|.xx.
p ....|....|xxx.|x..x|x..x|x..x|xxx.|x...|x...
q ....|....|.xxx|x..x|x..x|x..x|.xxx|...x|...x
r ...|...|x.x|xx.|x..|x..|x..
s ....|....|.xxx|x...|.xx.|...x|xxx.
t x..|x..|xxx|x..|x..|x..|.xx
u ....|....|x..x|x..x|x..x|x..x|.xxx
v ...|...|x.x|x.x|x.x|x.x|.x.
w .....|.....|x...x|x.x.x|x.x.x|x.x.x|.x.x.
x ...|...|x.x|x.x|.x.|x.x|x.x
y ....|....|x..x|x..x|x..x|x..x|.xxx|...x|.xx.
z ....|....|xxxx|..x.|.x..|x...|xxxx
0 .xx.|x..x|x.xx|xx.x|x..x|x..x|.xx.
1 .x.|xx.|.x.|.x.|.x.|.x.|xxx
2 .xx.|x..x|...x|..x.|.x..|x...|xxxx
3 xxx.|...x|...x|.xx.|...x|...x|xxx.
4 x..x|x..x|x..x|xxxx|...x|...x|...x
5 xxxx|x...|xxx.|...x|...x|x..x|.xx.
6 .xx.|x...|xxx.|x..x|x..x|x..x|.xx.
7 xxxx|...x|...x|..x.|..x.|.x..|.x..
8 .xx.|x..x|x..x|.xx.|x..x|x..x|.xx.
9 .xx.|x..x|x..x|.xxx|...x|...x|.xx.
. .|.|.|.|.|.|x
, ..|..|..|..|..|..|.x|x.
! x|x|x|x|x|.|x
? .xx.|x..x|...x|..x.|.x..|....|.x..
' x|x|.|.|.|.|.
" x.x|x.x|...|...|...|...|...
: .|.|x|.|.|.|x
; ..|..|.x|..|..|..|.x|x.
- ...|...|...|xxx|...|...|...
+ ...|...|.x.|xxx|.x.|...|...
/ ..x|..x|.x.|.x.|.x.|x..|x..
( .x|x.|x.|x.|x.|x.|.x
) x.|.x|.x|.x|.x|.x|x.
% x..x|x..x|..x.|..x.|.x..|x..x|x..x
& .x..|x.x.|x.x.|.x..|x.xx|x.x.|.x.x
* ...|x.x|.x.|x.x|...|...|...
> x..|xx.|xxx|xxx|xxx|xx.|x..
< ..x|.xx|xxx|xxx|xxx|.xx|..x`;
export const GLYPH = {};
export function font(add) { for (const line of F.trim().split('\n')) { const ch = line[0], p = art(line.slice(2).split('|').map(r => r.replace(/x/g, '@'))); GLYPH[ch] = p.w; add('f_' + ch, [p], 0, 0); } GLYPH[' '] = 2; }

// ---- wooden logo, grown from strokes
function logo() {
  const L = { S: [[[17, 4], [9, 1], [2, 5], [3, 12], [14, 17], [17, 24], [10, 30], [2, 27]]], Y: [[[1, 1], [4, 11], [9, 16]], [[18, 1], [15, 11], [9, 16], [9, 31]]], M: [[[2, 31], [3, 14], [2, 3], [12, 17], [22, 3], [21, 14], [23, 31]]], B: [[[3, 31], [3, 2], [12, 3], [14, 9], [4, 15], [14, 18], [17, 25], [12, 30], [3, 30]]], I: [[[4, 2], [3, 15], [4, 31]]], O: [[[11, 2], [3, 8], [2, 20], [8, 30], [16, 29], [21, 19], [19, 7], [10, 2]]] };
  const wd = { S: 20, Y: 20, M: 26, B: 20, I: 8, O: 24 }; const p = new Px(214, 56), rp = ramp('qweert'), r = rng(11); let x = 8; const ends = [];
  for (const ch of 'SYMBIOSIS') { const oy = 13 + r.i(-1, 1); for (const s of L[ch]) for (let i = 0; i < s.length - 1; i++) { const [a, b] = s[i], [c, d] = s[i + 1], n = Math.ceil(Math.hypot(c - a, d - b)) * 2; for (let k = 0; k <= n; k++) { const t = k / n, px = x + a + (c - a) * t, py = oy + b + (d - b) * t, w = 2.35 + Math.sin((px + py) * .35) * .35; for (let j = -3; j <= 3; j++) for (let l = -3; l <= 3; l++) if (j * j + l * l <= w * w) { const v = .55 - (j + l) * .115 + ((Math.round(px + j) * 3 + Math.round(py + l)) % 7 === 0 ? -.16 : 0); p.set(Math.round(px + j), Math.round(py + l), rp[Math.max(0, Math.min(5, Math.floor(v * 6)))]); } } } for (const s of L[ch]) { ends.push([x + s[0][0], oy + s[0][1]]); const e = s[s.length - 1]; ends.push([x + e[0], oy + e[1]]); } x += wd[ch] + 3; }
  const leaf = art(['..55.', '.4554', '34443', '.33..']), leaf2 = art(['.55..', '4554.', '34443', '..33.']);
  ends.forEach(([a, b], i) => { if (i % 5 === 3) return; p.blit(i % 2 ? leaf : leaf2, Math.round(a) - (i % 2 ? 0 : 4), Math.round(b) - 4, i % 3 === 0); });
  p.blit(art(['.ccc@..', 'cc@cccc', 'c@ccc@c', '..##%..', '..##%..']), 62, 9); p.blit(art(['.yyy..', 'yttttr', '..#%..']), 117, 10); p.blit(art(['.K.K.', 'KKIKK', '.K.K.']), 145, 12); p.blit(art(['.h.h.', 'hhIhh', '.h.h.']), 20, 40); p.blit(art(['.U.U.', 'UUxUU', '.U.U.']), 186, 12);
  for (let i = 0; i < 40; i++) { const a = r.i(6, 200), b = r.i(38, 44); if (p.get(a, b) && !p.get(a, b + 2)) { p.set(a, b, C[4]).set(a + 1, b, C[5]).set(a, b + 1, C[3]).set(a, b + 2, C[2]); } } return p.outline();
}
const box = (w, h, o) => { const p = new Px(w, h); o(p); return p; };
export function ui(add) {
  add('logo', [logo()], 108, 0);
  add('px', [box(1, 1, p => p.set(0, 0, C['@']))], 0, 0);
  add('leaf_full', [art(['.....66.', '..45556.', '.444566.', '3444455.', '334454..', '33344...', '.2.3....', '2.......']).outline()], 0, 0);
  add('leaf_empty', [art(['.....99.', '..9...9.', '.9....9.', '9.....9.', '9....9..', '9.999...', '.9......', '9.......']).outline()], 0, 0);
  add('drop', [art(['...I...', '..II...', '..IUU..', '.I@UUU.', '.I@UUY.', '.IUUUY.', '..UYY..']).outline()], 0, 0);
  add('cursor', [art(['444...444', '4.......4', '4.......4', '.........', '....6....', '.........', '4.......4', '4.......4', '444...444'].map(s => s.replace(/4/g, '6'))).outline()], 5, 5);
  add('arrow', [art(['..66..', '.6556.', '655554', '..44..', '..44..']).outline(), art(['..4..', '..54.', '44556', '..54.', '..4..'].map(s => s)).outline(), art(['..44..', '..44..', '655554', '.6556.', '..66..']).outline(), art(['..4..', '.45..', '65544', '.45..', '..4..']).outline()], 4, 4);
  // motes of sap
  add('mote', [art(['.I.', 'I@I', '.U.']), art(['.I.', 'I@U', '.I.']), art(['...', '.@.', '...']), art(['.U.', 'I@I', '.I.'])], 1, 1);
  add('mote_big', [art(['..I..', '.I@I.', 'I@@@U', '.I@U.', '..U..']), art(['.....', '..I..', '.I@U.', '..U..', '.....'])], 2, 2);
  add('petal', [art(['K@', 'LK']), art(['.K', 'K.']), art(['KK'])], 1, 1); add('leafp', [art(['45', '34']), art(['45']), art(['4.', '.5'])], 1, 1); add('spark', [art(['.G.', 'G@G', '.G.']), art(['G']), art(['G'])], 1, 1);
  add('sporep', [art(['.##.', '#@@#', '#@##', '.##.']), art(['.#.', '#@#', '.#.']), art(['#'])], 1, 1); add('goo', [art(['JB', 'BM']), art(['HJ']), art(['J'])], 1, 1); add('ember', [art(['I']), art(['V']), art(['c'])], 0, 0); add('snowp', [art(['@']), art(['g'])], 0, 0);
  add('heal', [art(['.L.L.', 'LK@KL', 'LKKKL', '.LKL.', '..L..']).outline()], 3, 3);
  // poof ring, spore cloud, rings for giving radius: all hard pixels
  add('poof', [0, 1, 2, 3, 4].map(f => box(23, 23, p => { const R = 4 + f * 1.7, th = [9, 4, 2.4, 1.4, .8][f]; for (let y = 0; y < 23; y++) for (let x = 0; x < 23; x++) { const d = Math.hypot(x - 11, y - 11) + Math.sin(Math.atan2(y - 11, x - 11) * 6 + f) * .9; if (d < R && d > R - th && bayer(x, y) > f * .14) p.set(x, y, C[d > R - 1.4 ? 'I' : '@']); } })), 11, 11);
  add('cloud', [0, 1, 2, 3].map(f => box(57, 45, p => { const r = rng(77); for (let i = 0; i < 20; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 19, rad = r.r(5, 9) - f * 1.1 + Math.sin(f * 1.6 + i) * .8; const cx = 28 + Math.cos(a) * d * 1.1, cy = 22 + Math.sin(a) * d * .75; for (let y = Math.floor(cy - rad); y <= cy + rad; y++) for (let x = Math.floor(cx - rad); x <= cx + rad; x++) { const q = Math.hypot(x - cx, y - cy) / rad; if (q < 1 && bayer(x, y) > .3 + f * .16 + q * .18) p.set(x, y, C[y < cy - rad * .3 ? '#' : y < cy + rad * .3 ? 'y' : 't']); } } })), 28, 22);
  for (const [n, R] of [['ring_s', 18], ['ring_m', 30], ['ring_l', 46]]) add(n, [0, 1, 2, 3].map(f => box(R * 2 + 1, R * 1.3 + 1 | 0, p => { const N = Math.round(R * 6); for (let i = 0; i < N; i++) { const a = i / N * 6.283; if ((i + f * 2) % 8 < 4) p.set(Math.round(R + Math.cos(a) * R), Math.round(R * .65 + Math.sin(a) * R * .64), C['@']); } })), R, Math.round(R * .65));
  for (const [i, w] of [8, 12, 18, 30, 48, 84].entries()) add('shadow_' + i, [box(w, Math.max(3, Math.round(w * .36)), p => p.ball((w - 1) / 2, (p.h - 1) / 2, w / 2, p.h / 2, [C.k]))], w >> 1, Math.round(w * .18));
  add('slash', [art(['..I....', '...II..', '....@I.', '....@I.', '...II..', '..I....']), art(['.....I.', '......I', '......I', '.....I.'])], 3, 3);
  add('hitstar', [art(['..I..', '..@..', 'I@@@I', '..@..', '..I..']), art(['I...I', '.....', '.....', 'I...I'])], 2, 2);
  add('target', [box(29, 15, p => p.ball(14, 7, 14, 7, [C.H]).ball(14, 7, 12, 5.4, [0])), box(29, 15, p => p.ball(14, 7, 14, 7, [C.W]).ball(14, 7, 12, 5.4, [0]))], 14, 7);
  add('stinger', [art(['@I'])], 1, 0);
  // 9-slice frames, 24px with 8px corners
  const frame = (o, a, b, c, inn, inn2) => box(24, 24, p => { p.rect(1, 0, 22, 24, C[o]).rect(0, 1, 24, 22, C[o]); p.rect(1, 1, 22, 22, C[b]).rect(1, 1, 22, 1, C[a]).rect(1, 1, 1, 22, C[a]).rect(2, 22, 21, 1, C[c]).rect(22, 2, 1, 21, C[c]); p.rect(3, 3, 18, 18, C[o]).rect(4, 4, 16, 16, C[inn]).rect(4, 4, 16, 1, C[inn2]); for (const [x, y] of [[1, 1], [21, 1], [1, 21], [21, 21]]) p.rect(x, y, 2, 2, C[a]); });
  add('panel', [frame('k', 't', 'r', 'e', '0', 'k')], 0, 0); add('panel_hot', [frame('k', '6', '5', '4', '1', '0')], 0, 0); add('panel_dark', [box(24, 24, p => { p.rect(1, 0, 22, 24, C.k).rect(0, 1, 24, 22, C.k); })], 0, 0); add('panel_gold', [frame('k', 'I', 'U', 'Y', '0', 'k')], 0, 0);
  const vine = box(60, 9, p => { for (let x = 0; x < 60; x++) p.set(x, Math.round(4 + Math.sin(x * .32) * 1.6), C[3]); for (let x = 3; x < 56; x += 7) p.blit(art(x % 2 ? ['.55', '445', '34.'] : ['34.', '445', '.55']), x, x % 2 ? 0 : 5); }).outline(); add('vine', [vine], 31, 5);
  add('signpost', [box(30, 32, p => { p.rect(13, 6, 4, 25, C.e).rect(13, 6, 1, 25, C.t).rect(16, 6, 1, 25, C.w); p.rect(2, 7, 23, 10, C.r).rect(2, 7, 23, 1, C.y).rect(2, 16, 23, 1, C.e).rect(25, 9, 1, 6, C.r).rect(26, 10, 1, 4, C.r).rect(27, 11, 1, 2, C.r); for (const [x, w] of [[5, 7], [14, 8]]) p.rect(x, 11, w, 1, C.e); p.blit(art(['4..5.4', '34.4.3', '.343..']), 11, 28); }).outline()], 16, 32);
}
