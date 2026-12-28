// Contact sheets: node tools/sheet.mjs <module> <export> <out.png> [scale] [width]
import { Px } from '../src/px.js'; import { u32 } from '../src/pal.js'; import { writePNG } from './png.mjs';
const [mod = 'art-creatures', exp = 'creatures', out = 'docs/sheet.png', scale = 4, W = 300, only = ''] = process.argv.slice(2);
const list = []; (await import(`../src/${mod}.js`))[exp]((n, f) => { if (!only || n.match(only)) f.forEach(p => list.push(p)); });
let x = 3, y = 3, rh = 0; const pos = []; for (const p of list) { if (x + p.w > +W) { x = 3; y += rh + 4; rh = 0; } pos.push([p, x, y]); x += p.w + 4; rh = Math.max(rh, p.h); }
const s = new Px(+W, y + rh + 4); s.d.fill(u32('#5a7a45')); for (const [p, a, b] of pos) s.blit(p, a, b); writePNG(out, s, +scale); console.log(list.length, 'frames', s.w, s.h);
