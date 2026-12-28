// Same picture? Plays the same scenes in two copies of the game and compares every pixel.
//   node tools/perf/pix.mjs <tree A> <tree B> [folder for pictures] [scenes, comma separated]
// Exit 1 on any difference. For a scene that differs the folder gets A, B and a map of the difference. With A = B it proves itself.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { open } from './page.mjs'; import { writePNG } from '../png.mjs';
const [a, b, dir = '', only = ''] = process.argv.slice(2), here = path.dirname(fileURLToPath(import.meta.url)), W = 480, H = 300, N = +process.env.PIX_N || 24, STEP = 3, SC = fs.readFileSync(path.join(here, 'scenes.js'), 'utf8');
if (dir) fs.mkdirSync(dir, { recursive: true });
const film = async tree => { const p = await open(tree, { W, H }); try { await p.run(SC); const names = only ? only.split(',') : await p.run('return Object.keys(K.scenes)'), out = {};
  for (const n of names) { await p.load(); await p.run(SC); p.got.length = 0; const info = await p.run(`await K.set('${n}'); const gl=g.R.g,b=new Uint8Array(${W * H * 4}); for(let i=0;i<${N};i++){ for(let q=0;q<${STEP};q++)K.frame(); gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.readPixels(0,0,${W},${H},gl.RGBA,gl.UNSIGNED_BYTE,b); await fetch('/frame',{method:'POST',body:b}); } const s=g.G.sim; return g.G.state+', '+s.alive+' alive, tick '+s.tick+', '+g.R.w+'x'+g.R.h`); out[n] = { info, f: [...p.got] }; }
  if (p.logs.length) console.log([...new Set(p.logs)].slice(0, 5).join('\n')); return out; } finally { await p.close(); } };
const flip = (f, fn) => { const d = new Uint32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) d[y * W + x] = fn(((H - 1 - y) * W + x) * 4); return { w: W, h: H, d }; }, px = f => o => (f[o] | f[o + 1] << 8 | f[o + 2] << 16 | 255 << 24) >>> 0;
const A = await film(a), B = await film(b); let bad = 0;
for (const n in A) { let worst = 0, at = -1, frames = 0, sum = 0; A[n].f.forEach((f, i) => { const q = B[n].f[i]; let c = 0; for (let o = 0; o < f.length; o += 4) if (f[o] !== q[o] || f[o + 1] !== q[o + 1] || f[o + 2] !== q[o + 2]) c++; if (c) frames++; sum += c; if (c > worst) { worst = c; at = i; } }); if (worst) bad++;
  console.log(`${n.padEnd(10)} ${worst ? `DIFFERS in ${frames} of ${N} frames, worst ${worst} pixels (frame ${at}), mean ${(sum / N).toFixed(0)}` : 'same'}   ${A[n].info}${A[n].info === B[n].info ? '' : ' / ' + B[n].info}`);
  if (dir) { const i = worst ? at : N - 1, f = A[n].f[i], q = B[n].f[i]; writePNG(path.join(dir, n + '-B.png'), flip(q, px(q)), 2); if (worst) { writePNG(path.join(dir, n + '-A.png'), flip(f, px(f)), 2); writePNG(path.join(dir, n + '-diff.png'), flip(f, o => f[o] !== q[o] || f[o + 1] !== q[o + 1] || f[o + 2] !== q[o + 2] ? 0xffffffff : 0xff000000), 2); } } }
console.log(bad ? bad + ' scenes differ' : 'all scenes the same, pixel for pixel'); process.exitCode = bad ? 1 : 0;
