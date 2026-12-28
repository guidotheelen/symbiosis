// Before and after, on the same machine at the same time. Never run it next to other tests.
//   node tools/perf/ab.mjs sim  <tree A> <tree B> [rounds=5]            simulation steps, 6,000 organisms and full stacks
//   node tools/perf/ab.mjs draw <tree A> <tree B> [rounds=16] [scenes]  one picture in headless Chrome: script, and script plus GPU
// The rounds alternate (A B B A). The same seed is the same work in every round, so for the simulation each tick keeps its fastest time: other programs only ever make it slower. For the picture the quietest of many short blocks counts.
import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const [mode, a, b, rounds, only] = process.argv.slice(2), here = path.dirname(fileURLToPath(import.meta.url)), sort = l => [...l].sort((x, y) => x - y), q = (l, p) => sort(l)[Math.floor(l.length * p)], f = v => v.toFixed(3), load = () => os.loadavg()[0].toFixed(1);
const mean = l => { const s = sort(l).slice(0, Math.ceil(l.length * .8)); return s.reduce((x, y) => x + y, 0) / s.length; }; // without the slowest fifth. Chrome's clock has steps of 0.1 ms, so a median would jump
const order = n => Array.from({ length: n }, (_, i) => i % 2 ? [1, 0] : [0, 1]).flat();
if (mode === 'one') { // one simulation run in a process of its own: a = tree, b = scene
  const at = p => import(pathToFileURL(path.join(a, p)).href), { Sim } = await at('src/sim.js'), { SY, SYN } = await at('src/data.js'), s = new Sim(3), stack = b === 'stack'; s.run.level = 3;
  if (stack) { s.run.without = { sym: [], syn: [] }; for (const k of SY) { s.run.lv[k] = 5; for (let i = 0; i < 2; i++) s.addCell(k); } for (const k in SYN) s.run.syn.add(k); for (const k of ['jet', 'membrane', 'slime']) s.run.mut[k] = 3; } else for (const k of ['cnido', 'spiro', 'vibrio', 'kappa', 'bdello', 'aerobe', 'cyano', 'hypha']) for (let i = 0; i < 3; i++) s.addCell(k);
  s.startLevel(); s.god = true; const t = [], T = stack ? [1, 1, 1, 2, 3, 26] : [1, 1, 1, 2, 3], N = 1500; let junk = 0;
  for (let k = 0; k < N; k++) { let g = 0; while (s.alive < 6000 && g++ < 500) { const p = s.r.pick(s.w.open); if (s.spawn(s.r.pick(T), p.x * 4, p.y * 4) < 0) break; } if (stack) { s.s.en = s.s.store; s.s.sug = 20; s.s.ox = 10; s.in.x = Math.sign(Math.sin(k * .05)); s.in.dash = k % 80 === 0; }
    const m = k >= 1200 ? process.memoryUsage().heapUsed : 0, t0 = performance.now(); s.step(); const d = performance.now() - t0; if (k >= 1200) { const e = process.memoryUsage().heapUsed - m; if (e > 0) junk += e; } else if (k >= 200) t.push(d); s.pending = 0; s.events.length = 0; s.done = false; }
  console.log(JSON.stringify({ t, junk: junk / 300, sum: s.s.x + s.alive + s.r() }));
}
const show = (name, A, B, unit = 'ms') => console.log(`  ${name.padEnd(26)} ${f(A).padStart(8)} -> ${f(B).padStart(8)} ${unit}  ${A ? ((B / A - 1) * 100).toFixed(1) + '%' : ''}`);
if (mode === 'sim') for (const sc of ['swarm', 'stack']) {
  const R = [[], []], L = load(); for (const w of order(+rounds || 5)) { const o = spawnSync(process.execPath, [fileURLToPath(import.meta.url), 'one', path.resolve([a, b][w]), sc], { encoding: 'utf8', maxBuffer: 1e8 }); if (o.status) throw new Error(o.stderr); R[w].push(JSON.parse(o.stdout)); }
  const best = r => r[0].t.map((_, i) => Math.min(...r.map(x => x.t[i]))), X = best(R[0]), Y = best(R[1]); console.log(`${sc}, 6,000 organisms, ${rounds || 5} rounds each, load ${L} to ${load()}, ${R[0][0].sum === R[1][0].sum ? 'same end state' : 'END STATES DIFFER'}`);
  show('fastest of rounds, median', q(X, .5), q(Y, .5)); show('fastest of rounds, p99', q(X, .99), q(Y, .99)); show('raw median', q(R[0].flatMap(r => r.t), .5), q(R[1].flatMap(r => r.t), .5)); show('raw p99', q(R[0].flatMap(r => r.t), .99), q(R[1].flatMap(r => r.t), .99)); show('raw max', Math.max(...R[0].flatMap(r => r.t)), Math.max(...R[1].flatMap(r => r.t))); show('garbage per tick', q(R[0].map(r => r.junk), .5) / 1024, q(R[1].map(r => r.junk), .5) / 1024, 'KB');
}
if (mode === 'draw') {
  const { open } = await import('./page.mjs'), SC = fs.readFileSync(path.join(here, 'scenes.js'), 'utf8'), names = (only || 'swarm,stack,leaf,sediment').split(','), P = [await open(a, { W: 1440, H: 900 }), await open(b, { W: 1440, H: 900 })], R = {}, L = load();
  try { for (const n of names) { const M = R[n] = [[], []]; for (const p of P) { await p.load(); await p.run(SC + `await K.set('${n}'); for (let i=0;i<20;i++) K.frame();`); }
    // K.frame: simulation and picture; its tick time is taken off through stat, so script = the draw alone. One pixel read waits for the GPU.
    for (const w of order(+rounds || 16)) M[w].push(await P[w].run(`const gl=g.R.g,px=new Uint8Array(4),fin=()=>{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)},c=[],t=[];let junk=0,n=0; for(let i=0;i<40;i++){fin();const m=performance.memory.usedJSHeapSize,a=performance.now();g.draw();const b=performance.now(),e=performance.memory.usedJSHeapSize-m;fin();const d=performance.now();c.push(b-a);t.push(d-a);if(e>=0){junk+=e;n++;}} const N=Object.fromEntries(Object.entries(g.R.L).map(([k,l])=>[k,l.n]));return {c,t,junk:junk/n,N,gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER),size:g.R.w+'x'+g.R.h}`)); }
    console.log(`GPU ${R[names[0]][0][0].gpu}, ${R[names[0]][0][0].size}, load ${L} to ${load()}`);
    for (const n of names) { const [X, Y] = R[n], md = (r, k, p) => Math.min(...r.map(x => p ? q(x[k], p) : mean(x[k]))); console.log(`${n}: instances ${JSON.stringify(X[0].N)} -> ${JSON.stringify(Y[0].N)}`); show('script', md(X, 'c'), md(Y, 'c')); show('script and GPU', md(X, 't'), md(Y, 't')); show('script and GPU, p95', md(X, 't', .95), md(Y, 't', .95)); show('garbage per picture', q(X.map(r => r.junk), .5) / 1024, q(Y.map(r => r.junk), .5) / 1024, 'KB'); }
  } finally { for (const p of P) await p.close(); }
}
