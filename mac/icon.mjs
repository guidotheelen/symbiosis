// App icon: one cell with its first guest, 32px pixel art scaled in whole steps.
import { Px } from '../src/px.js'; import { C, u32 } from '../src/pal.js'; import { writePNG } from '../tools/png.mjs';
const p = new Px(32, 32); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const q = Math.min(x, y, 31 - x, 31 - y); if (q >= 2 && !((x < 5 || x > 26) && (y < 5 || y > 26) && Math.hypot(x < 16 ? 7 - x : x - 24, y < 16 ? 7 - y : y - 24) > 5.4)) p.set(x, y, C.k); }
for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const f = (cx, cy, r) => 1 / (((x - cx) ** 2 + (y - cy) ** 2) / (r * r) + .001), v = f(12.5, 13, 6.4) + f(20, 19, 5.4); if (v > 1) p.set(x, y, v < 1.32 ? C.H : u32('#23282a')); }
p.ball(12.5, 13, 2.6, 2.6, [C.g]).set(12, 12, C.H); for (const [x, y] of [[18, 18], [19, 17], [20, 17], [21, 18], [22, 19], [21, 20], [20, 21], [19, 20], [18, 19]]) p.set(x, y, C.p); p.set(20, 19, C.U).set(19, 19, C.U);
writePNG(process.argv[2], p, 32);
