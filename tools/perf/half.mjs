// Pictures between ticks: plays every scene at 60 Hz and again at 120 Hz.
//   node tools/perf/half.mjs [tree=.] [picture folder] [scenes]
// Each picture that shows a whole tick must be the same in both, pixel for pixel: an in-between picture that changed any state, or used up chance, shows here. Exit 1 if not.
// Also counts the in-between pictures that differ from both neighbours. The folder gets three in a row: tick, between, tick.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { open } from './page.mjs'; import { writePNG } from '../png.mjs';
const [tree = '.', dir = '', only = ''] = process.argv.slice(2), W = 480, H = 300, SC = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'scenes.js'), 'utf8'), P = await Promise.all(Array.from({ length: +process.env.PIX_W || 4 }, () => open(tree, { W, H }))); let bad = 0;
if (dir) fs.mkdirSync(dir, { recursive: true });
const save = (f, name) => { const d = new Uint32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = ((H - 1 - y) * W + x) * 4; d[y * W + x] = (f[o] | f[o + 1] << 8 | f[o + 2] << 16 | 255 << 24) >>> 0; } writePNG(path.join(dir, name), { w: W, h: H, d }, 2); };
try {
  await P[0].run(SC); const names = only ? only.split(',') : await P[0].run('return Object.keys(K.scenes)'), todo = [...names];
  await Promise.all(P.map(async p => { for (let n; (n = todo.shift());) {
    const play = async dt => { await p.load(); await p.run(SC); p.got.length = 0; return p.run(`await K.set('${n}'); const gl=g.R.g,b=new Uint8Array(${W * H * 4}),L=[]; for(let i=0;i<4;i++)K.frame(); const v0=g.view.t; /* the first frame after loading has a cut-off time step */ const hash=()=>{let h=5381;const q=new Uint32Array(b.buffer);for(let i=0;i<q.length;i++)h=Math.imul(h^q[i],16777619)^h>>>13;return h>>>0;};
      while(g.view.t<v0+110){ const d0=g.stat.draws; K.frame(${dt}); if(g.stat.draws===d0||g.view.t<v0+60)continue; gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.readPixels(0,0,${W},${H},gl.RGBA,gl.UNSIGNED_BYTE,b); L.push([g.view.t-v0,g.stat.part??1,hash()]); if(g.view.t>=v0+80&&g.view.t<v0+82)await fetch('/f',{method:'POST',body:b}); } return L;`); };
    const A = await play(16.667), B = await play(8.3335), pics = [...p.got], a = new Map(A.map(q => [q[0], q[2]])), whole = B.filter(q => q[1] === 1), off = whole.filter(q => a.get(q[0]) !== q[2]).length, mid = B.map((q, i) => [q, i]).filter(([q, i]) => q[1] < 1 && i && i < B.length - 1), fresh = mid.filter(([q, i]) => q[2] !== B[i - 1][2] && q[2] !== B[i + 1][2]).length;
    if (off || whole.length < 45) bad++; console.log(`${n.padEnd(10)} ${off ? off + ' DIFFER' : 'same'} of ${whole.length} whole ticks, ${fresh} of ${mid.length} in between are new pictures`); if (dir) pics.slice(1, 4).forEach((f, i) => save(f, `${n}-${i}.png`));
  } }));
  const logs = P.flatMap(p => p.logs); if (logs.length) console.log([...new Set(logs)].slice(0, 5).join('\n'));
} finally { await Promise.all(P.map(p => p.close())); } console.log(bad ? bad + ' scenes are wrong' : 'whole ticks are the same at 60 and 120 Hz'); process.exitCode = bad ? 1 : 0;
