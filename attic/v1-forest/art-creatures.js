import { C, ramp } from './pal.js';
import { Px, art, rng, bayer } from './px.js';
const comp = (w, h, ...ls) => { const p = new Px(w, h); for (const [s, x, y, f] of ls) p.blit(s, x, y, f); return p.outline(); };

export function creatures(add) {
  // ---------------------------------------------------------------- Sprig
  const leafA = art(['.65.......', '45554..554', '.44554.543', '..344543..', '....33....', '....2.....']);
  const leafB = art(['..........', '.655...554', '4555444543', '34434543..', '3...33....', '....2.....']);
  const leafC = art(['.65....55.', '4554..5543', '.4454.443.', '..34443...', '....33....', '....2.....']);
  const body = art(['..@@##...', '.@@####%.', '@#######%', '@#k##k##%', '##k##k##%', '#K####K#%', '#######%%', '.#####%%.']);
  const blink = art(['..@@##...', '.@@####%.', '@#######%', '@#######%', '##k##k##%', '#K####K#%', '#######%%', '.#####%%.']);
  const hurt = art(['..@@##...', '.@@####%.', '@k###k##%', '@#k#k###%', '#k###k##%', '#K###K##%', '###kk##%%', '.#####%%.']);
  const f1 = art(['.r...r.']), f2 = art(['.r.....', '.....r.']), f3 = art(['.....r.', '.r.....']), fw = art(['r.....r']);
  const L = (lf, b, ft, bob = 0) => comp(13, 17, [ft, 3, 14], [b, 2, 6 + bob], [lf, 1, 0 + bob + 1]);
  add('sprig_idle', [L(leafA, body, f1), L(leafA, body, f1), L(leafB, body, f1, 1), L(leafB, body, f1, 1)], 7, 17);
  add('sprig_blink', [L(leafA, blink, f1)], 7, 17);
  add('sprig_run', [L(leafC, body, f2), L(leafA, body, fw, -1), L(leafC, body, f3), L(leafB, body, fw, -1)], 7, 17);
  add('sprig_hurt', [L(leafB, hurt, fw)], 7, 17);
  // curled into a seed while dashing
  add('sprig_dash', [art(['....555..', '..554443.', '.@@###44.', '@@#####%.', '@######%%', '.####%%%.', '..%%%%...']).outline(), art(['..@###...', '.@####%..', '55#####%.', '4554###%%', '.444##%%.', '..33%%...']).outline()], 5, 7);

  // ---------------------------------------------------------------- Companions
  const beeB = art(['.IkIUk..', 'IIkIUkU@', 'UUkUYkUk', '.YkYYk..']);
  add('bee', [comp(8, 7, [beeB, 0, 3], [art(['.GG.', 'G@GG', '.GG.']), 1, 0]), comp(8, 7, [beeB, 0, 3], [art(['GG.....', '.G@G...']), 0, 2])], 5, 5);

  const eye = art(['@k']);
  const frogSit = art(['.......44.44.', '......4@k4@k.', '..444455555554', '.45555555555c.', '.4544444ccccc.', '444344466666..', '433344566665..', '3443344.334...', '.3333..333....']);
  const frogJump = art(['.........44.44', '........4@k4@k', '....44455555555', '..4455555555cc.', '.34444444666...', '334344466665...', '33..333.3.33...', '3..33....3.....', '.33............']);
  const frogOpen = art(['.......44.44.', '......4@k4@k.', '..444455555554', '.455555xxxxxx.', '.4544444zzzzz.', '444344466666..', '433344566665..', '3443344.334...', '.3333..333....']);
  add('frog', [frogSit.outline(), frogJump.outline(), frogOpen.outline()], 8, 10);

  const beet = (l) => comp(19, 12, [art(['...DDDDDS..', '..DFFDDSDSS.', '.DFFDDDSDDSS', '.DDDDDDSDDSA', '.SDDDDSSSSSA', '.SSSSSSAAAA.']), 0, 2],
    [art(['.qq.....', 'eew..rr.', 'e@k.rr..', 'eewrr...', '.wwr..r.', '...rrr..']), 11, 2], [l, 2, 8]);
  add('beetle', [beet(art(['w..w...w', 'w...w...'])), beet(art(['.w..w.w.', '..w...w.']))], 8, 11);

  const ffBody = art(['..wkw.', '.wew@k', 'IUewe.', '@IU...', 'IU....']);
  add('firefly', [comp(7, 8, [ffBody, 0, 3], [art(['.g..', 'gh..', '.gh.']), 1, 0]), comp(7, 8, [ffBody, 0, 3], [art(['gg...', '.ghg.']), 0, 2])], 4, 5);

  const bf = (m) => { const o = art(['XX......', 'XCCX..X.', 'XCGCX.C.', 'XCCCCXC.', '.XCCCX..', '..XDCX..', '.XDDX...', '.XFD....', '..X.....'], m); const f = new Px(13, 9); for (let y = 0; y < 9; y++) for (let x = 0; x < 6; x++) { const c = o.get(x, y); if (c) { f.set(x, y, c); f.set(12 - x, y, c); } } f.rect(6, 2, 1, 6, C.q); f.set(5, 0, C.q); f.set(7, 0, C.q); f.set(5, 1, 0); f.set(7, 1, 0); return f; };
  const squash = (p, n) => { const o = new Px(13, 9); for (let y = 0; y < 9; y++) { for (let x = 0; x < 6; x++) { const sx = Math.floor(6 - (6 - x) * (n === 1 ? 1.5 : 3)); if (sx >= 0) { const c = p.get(sx, y); if (c) { o.set(x, y, c); o.set(12 - x, y, c); } } } const c = p.get(6, y); if (c) o.set(6, y, c); } return o; };
  const bfull = bf(); add('butterfly', [bfull, squash(bfull, 1), squash(bfull, 2), squash(bfull, 1)].map(p => p.outline()), 7, 8);

  const shell = art(['...vVVv..', '..vVccVv.', '.vVcvvcvc', '.vcvVcvcc', '.vcvccvcx', '.ccvvvcxx', '..cccxxx.']);
  add('snail', [comp(17, 12, [art(['............#.#.', '............#.#.', '............k#k.', '...........####.', '#.........####%.', '.##########%%...', '..%%%%%%%%%.....']), 0, 4], [shell, 2, 2]),
    comp(17, 12, [art(['.............#.#', '............#.#.', '............k#k.', '...........####.', '..........####%.', '.##########%%...', '.%%%%%%%%%%.....']), 0, 4], [shell, 2, 1])], 8, 12);

  const wr = art(['.......eee..', '......ere@k.', 'ee..eeerrrIY', '.weeeevvvv..', '..wweevvv#..', '....w####...']);
  add('wren', [comp(12, 12, [wr, 0, 4], [art(['..tt..', '.tret.', '.rree.', '..ree.']), 2, 1]), comp(12, 12, [wr, 0, 4], [art(['trre..', '.wree.']), 1, 5]), comp(12, 12, [wr, 0, 4], [art(['.reee.', '.rre..', 'tre...', 'tt....']), 1, 7]), comp(12, 12, [wr, 0, 4], [art(['trre..', '.wree.']), 1, 5])], 7, 9);
  add('wren_dive', [art(['ee.........', '.wee.......', '..reeee....', '.trreeee@k.', 'ttrreevvvIY', '....#vvv...']).outline()], 8, 4);

  const cap = art(['...ccc@..', '..@cccccc', '.cccc@ccc', 'cc@ccccc@', 'xccccxxxx']), stem = art(['.######.', '.#k##k#.', '.#k##k#%', '.######%', '..####%.']);
  const mush = (l, b) => comp(11, 13, [l, 2, 10], [stem, 1, 5 + b], [cap, 1, b]);
  add('mushling', [mush(art(['..%..%.', '..%..%.']), 0), mush(art(['.%....%', '.%.....']), 0), mush(art(['..%..%.', '..%..%.']), -0), mush(art(['.%....%', '......%']), 0)], 6, 13);
  add('mushling_spent', [art(['..#%..', '..##%.', '.#%%#.']).outline()], 4, 4);

  // ---------------------------------------------------------------- Blight
  add('mite', [comp(8, 7, [art(['..BBB..', '.BJJBB.', 'BJHWBHB', 'BBBBBBM', '.MMMMM.', 'M..M..M']), 0, 0]), comp(8, 7, [art(['..BBB..', '.BJJBB.', 'BJHWBHB', 'BBBBBBM', '.MMMMM.', '.M.M.M.']), 0, 0])], 4, 7);
  const gn = art(['.BBB...', 'BJBBBH.', 'MBBBHWM', '.MMM...', 'M.M....']);
  add('gnat', [comp(8, 8, [gn, 0, 3], [art(['n..n', '.nn.', '..n.']), 1, 0]), comp(8, 8, [gn, 0, 3], [art(['nnn.', '.99n']), 0, 2])], 4, 7);
  const grub = (o) => comp(17, 12, [art(o ? ['....BB.........', '..BJJJBBJB.....', '.BJnJJMJnJBBB..', 'BJJJJBMJJJMJJJ.', 'BJJJBBMJJBMJWJH', '.BBBBMMBBBMBJJH', '..MMMM.MMM.MMM.'] : ['...............', '..BBB..BB..BB..', '.BJnJBBJnJBJJJ.', 'BJJJJBMJJJMJWJH', 'BJJJBBMJJBMJJJH', 'BBBBBMMBBBMBBB.', '.MMMM.MMMM.MMM.']), 1, 3]);
  add('grub', [grub(0), grub(1)], 9, 11);
  const weev = l => comp(18, 12, [art(['...BBBBBB.....', '..BJnJBBBMM...', '.BJnJBBBMBMM..', '.BJJBBBBMBHW..', '.BBBBBBMMBBMn.', '.MMMMMMMMMMhnn', '..MMMMMMM....n']), 0, 1], [l, 2, 8]);
  add('weevil', [weev(art(['M..M..M.', '.M..M..M'])), weev(art(['.M..M.M.', 'M..M..M.']))], 9, 11);
  const spit = o => comp(14, 16, [art(o ? ['....JJJJ....', '..JJHHHHJJ..', '.JHWNNNNWHJ.', '.BJHHHHHHJB.', '..BBJJJJBB..'] : ['............', '....JJJJ....', '..JJHHHHJJ..', '.JJHNNNNHJJ.', '.BBJJJJJJBB.']), 0, 0],
    [art(['..nnnn..', '..9nn9..', '.9W99W9.', '.899998.', '.889988.', '8.8998.8', '8..88..8', '.8....8.']), 2, 5]);
  add('spitter', [spit(0), spit(1)], 8, 14);
  add('glob', [art(['.JJ.', 'JHWJ', 'JHHJ', '.JJ.']).outline(C.N), art(['.HH.', 'HWHJ', 'HHJJ', '.JJ.']).outline(C.N)], 3, 3);

  // Husk: a walking rotten log that splits into mites
  const husk = f => { const p = new Px(28, 28), r = rng(7), rp = ramp('Mq79n$'); const sw = f ? 1 : 0;
    for (const [x, dy] of [[7, sw], [17, 1 - sw]]) p.rect(x, 22 - dy, 5, 5, C.M).rect(x, 25 - dy, 6, 2, C.N);
    for (let y = 4 - 0; y < 24; y++) { const hw = 9 + Math.round(Math.sin(y * .5) * .8); for (let x = -hw; x <= hw; x++) { const l = .62 - (x / hw) * .42 + ((Math.floor((x + hw) * 1.1 + Math.sin(y * .4) * 1.2) * 37) % 5 === 0 ? -.3 : 0) - (y - 4) * .006; p.set(14 + x, y + sw, rp[Math.max(0, Math.min(5, Math.floor(l * 6 + (bayer(x + 16, y) - .5) * .3)))]); } }
    p.ball(14, 5 + sw, 9, 3, ramp('Bqwe'), { dither: 0 }); p.ball(14, 5 + sw, 5, 1.6, ramp('NN')); 
    p.line(4, 12 + sw, 0, 17 - sw, C[9], 2).line(24, 12 + sw, 27, 16 + sw, C[8], 2);
    for (const x of [9, 17]) p.rect(x, 12 + sw, 4, 3, C.N).rect(x + 1, 13 + sw, 2, 2, C.H).set(x + 1, 13 + sw, C.W); p.rect(10, 18 + sw, 9, 2, C.N); for (let i = 0; i < 4; i++) p.set(11 + i * 2, 18 + sw, C.n);
    for (let i = 0; i < 9; i++) { const x = r.i(6, 21), y = r.i(16, 23); p.set(x, y, C.J).set(x, y - 1, r() < .5 ? C.H : C.J); } return p.outline(C.k); };
  add('husk', [husk(0), husk(1)], 15, 29);

  // Nest: a pulsing blight pod gripping the ground with roots
  const nest = (f, crack) => { const p = new Px(38, 34), r = rng(3); 
    for (let i = 0; i < 9; i++) { const a = Math.PI * (i / 8), x1 = 19 + Math.cos(a) * 18, y1 = 25 + Math.sin(a) * 7 - (i % 2) * 2; p.line(19 + Math.cos(a) * 6, 22, x1, y1, C.M, 3).line(19 + Math.cos(a) * 6, 21, x1, y1 - 1, C.B, 1); }
    p.ball(19, 17, 12 + f * .5, 13 + f * .5, ramp('NMMBBJ'), { dither: .3 }); 
    for (const [x, y, s] of [[15, 13, 3.4], [23, 19, 2.8], [14, 22, 2.3], [23, 10, 1.9]]) { p.ball(x, y, s + 1 + f * .3, s + 1 + f * .3, ramp('NN')); p.ball(x, y, s + f * .4, s + f * .4, ramp('JHHWW'), { dither: 0 }); }
    for (const [x, y] of [[9, 8], [12, 4], [19, 2], [26, 4], [30, 9]]) p.line(x, y + 3, x + (x < 19 ? -2 : x > 19 ? 2 : 0), y - 1, C.J, 1);
    if (crack) for (let i = 0; i < 4; i++) { let x = r.i(12, 26), y = 7; while (y < 27) { p.set(x, y, C.I); x += r.i(-1, 1); y++; } } return p.outline(C.N); };
  add('nest', [nest(0), nest(1), nest(2), nest(1)], 20, 30);

  // ---------------------------------------------------------------- Bosses
  const antler = (p, sx, sy, dir) => { const seg = [[0, 0, 5, -8], [5, -8, 13, -13], [13, -13, 15, -22], [5, -8, 4, -17], [9, -11, 11, -19], [13, -13, 20, -14], [4, -17, 0, -21]]; for (const [a, b, c2, d] of seg) p.line(sx + a * dir, sy + b, sx + c2 * dir, sy + d, C.$, 3); for (const [a, b, c2, d] of seg) p.line(sx + a * dir - 1, sy + b - 1, sx + c2 * dir - 1, sy + d - 1, C['%'], 1); };
  const skull = (p, x, y, open) => { p.ball(x, y, 9, 8, ramp('n$%#h@'), { dither: .15 }); for (let j = 0; j < 13; j++) { const hw = Math.round(6.5 - j * .25); for (let i = -hw; i <= hw; i++) p.set(x + i, y + 4 + j, C[i < -hw + 2 ? '@' : i > hw - 2 ? '$' : i > 1 ? '%' : '#']); }
    for (const s of [-1, 1]) { p.ball(x + s * 5, y + 2, 2.8, 3, ramp('NN')); p.set(x + s * 5, y + 2, C.H).set(x + s * 5, y + 3, C.H).set(x + s * 5 - 1, y + 2, C.W); } p.rect(x - 2, y + 12, 2, 3, C.N).rect(x + 1, y + 12, 2, 3, C.N); for (let i = -4; i <= 4; i += 2) p.set(x + i, y + 17, C['#']).set(x + i, y + 18, C.$); if (open) p.rect(x - 4, y + 19, 9, 3, C.N); p.line(x + 1, y - 7, x + 3, y - 2, C.$, 1).line(x + 3, y - 2, x + 2, y, C.$, 1); };
  const stag = f => { const p = new Px(78, 66), b = [0, 1, 0, -1][f], r = rng(12);
    const legs = [[20, 0], [29, 1], [44, 1], [52, 0]]; legs.forEach(([x, ph], i) => { const s = [2, 0, -2, 0][(f + ph * 2) % 4]; p.line(x, 42, x + s, 53, C.M, 5).line(x + s, 53, x + s * 1.8, 62, C.B, 3).rect(x + Math.round(s * 1.8) - 2, 62, 5, 3, C.N); });
    p.ball(35, 36 + b, 22, 12, ramp('NMMB9n'), { dither: .45 }); p.ball(51, 30 + b, 10, 12, ramp('MMB9n'), { dither: .4 });
    for (let i = 0; i < 46; i++) { const x = r.i(16, 56), y = r.i(25, 32) + b; p.line(x, y, x - 2, y - r.i(1, 4), C[r.pick(['B', 'J', '9', 'n'])], 1); } // mane of rot
    for (const [x, y, s] of [[27, 34, 3], [37, 39, 2.5], [43, 30, 2]]) { p.ball(x, y + b, s + 1, s + 1, ramp('NN')); p.ball(x, y + b, s, s, ramp('JHHW'), { dither: 0 }); }
    p.line(14, 34 + b, 9, 40 + b, C.B, 3); antler(p, 55, 23 + b, -1); antler(p, 62, 23 + b, 1 * .7); skull(p, 59, 27 + b, f === 9); return p.outline(C.k); };
  add('stag', [0, 1, 2, 3].map(stag), 38, 65);

  // Mother Rot: a dead stump the size of a hill, with one enormous eye
  const mother = (f, open) => { const p = new Px(108, 100), r = rng(21), rp = ramp('Nq7w9en');
    for (let i = 0; i < 11; i++) { const a = Math.PI * i / 10, x1 = 54 + Math.cos(a) * 52, y1 = 80 + Math.sin(a) * 15 + Math.sin(f * 1.57 + i) * 1.5; p.line(54 + Math.cos(a) * 24, 72, x1, y1, C.q, 8).line(54 + Math.cos(a) * 24, 70, x1, y1 - 2, C[a > 1.6 ? '9' : '7'], 4).line(54 + Math.cos(a) * 24, 68, x1, y1 - 3, C[a > 1.6 ? 'n' : '8'], 1); }
    for (let y = 22; y < 86; y++) { const t = (y - 22) / 64, hw = 27 + Math.round(Math.pow(t, 3) * 14 + Math.sin(y * .22) * 1.2); for (let x = -hw; x <= hw; x++) { const g = Math.floor((x + 60) * .55 + Math.sin(y * .13 + x * .1) * 1.5); const l = .66 - (x / hw) * .45 + (g % 3 === 0 ? -.22 : g % 5 === 1 ? .12 : 0) - t * .14; p.set(54 + x, y, rp[Math.max(0, Math.min(6, Math.floor(l * 7 + (bayer(x + 64, y) - .5) * .6)))]); } }
    p.ball(54, 22, 28, 9, ramp('w9n$'), { dither: .2 }); p.ball(54, 23, 22, 6.5, ramp('NNMM'), { dither: .3 }); for (let i = 0; i < 9; i++) { const x = 27 + i * 7, h = [10, 16, 6, 3, 0, 4, 9, 18, 8][i]; for (let j = 0; j < h; j++) p.rect(x - 2 + Math.floor(j / 5), 21 - j, Math.max(1, 5 - Math.floor(j / 4)), 1, C[j % 3 ? '9' : 'n']); }
    const ey = 48; p.ball(54, ey, 19, open ? 14 : 5, ramp('NN')); if (open) { p.ball(54, ey, 17, 12, ramp('LK##@'), { dither: .3 }); p.ball(54 + [0, 1, 0, -1][f], ey + 1, 8.5, 9, ramp('BJHW'), { dither: .3 }); p.ball(54 + [0, 1, 0, -1][f], ey + 1, 3, 7, ramp('NN')); p.rect(49, ey - 6, 3, 3, C['@']); for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1; p.line(54 + s * 17, ey + i - 4, 54 + s * (11 - i % 3), ey + i - 5, C.L, 1); } } else p.line(37, ey, 71, ey, C.H, 1);
    p.ball(54, 74, 15, 5, ramp('NN')); for (let i = 0; i < 8; i++) { p.rect(42 + i * 3 + (i > 3), 70 + (i % 2), 2, 4 - (i % 2), C['%']); p.rect(43 + i * 3, 76 - (i % 2), 2, 3, C.$); }
    for (let i = 0; i < 16; i++) { const s = r() < .5 ? -1 : 1, x = 54 + s * r.i(21, 33), y = r.i(30, 78), z = r.r(1.4, 3.4); p.ball(x, y, z + 1, z + 1, ramp('NN')); p.ball(x, y, z, z, ramp('BJHW'), { dither: 0 }); } return p.outline(C.k); };
  add('mother', [0, 1, 2, 3].map(f => mother(f, true)).concat([mother(0, false)]), 55, 93);
  add('tentacle', [0, 1, 2, 3].map(f => { const p = new Px(20, 34); for (let y = 0; y < 32; y++) { const x = 9 + Math.sin(y * .22 + f * 1.57) * (32 - y) * .16, t = 1.5 + y * .16; p.rect(Math.round(x - t), y, Math.round(t * 2), 1, C.M).rect(Math.round(x - t) + 1, y, Math.max(1, Math.round(t * .8)), 1, C.B); if (y % 6 === 3) p.rect(Math.round(x), y, 2, 2, C.H); } return p.outline(C.N); }), 11, 33);
}
