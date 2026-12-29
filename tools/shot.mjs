// Screenshot the real game in its own headless Chrome. Each caller gets its own process and port.
// node tools/shot.mjs out.png '<js using g=__game>' [width] [height]     e.g. "await g.bot(); g.go(1,['cyano','aerobe']); g.run(1200)"
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { open } from './perf/page.mjs';
const [out, js = '', W = '1440', H = '900'] = process.argv.slice(2), root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); let p = null;
try {
  p = await open(root, { W: +W, H: +H, pin: false }); await new Promise(r => setTimeout(r, 1200)); // the title fades in
  try { console.log(await p.run(`${js}; g.G.hold=true; g.draw(); return JSON.stringify({state:g.G.state, organisms:g.G.sim.alive, sim:g.stat.sim.toFixed(2)+'ms', draw:g.stat.draw.toFixed(2)+'ms', fps:g.stat.fps.toFixed(0)})`)); } catch (e) { console.log(e.message.slice(0, 900)); process.exitCode = 1; }
  await p.shot(out); if (p.logs.length) console.log([...new Set(p.logs)].slice(0, 8).join('\n')); if (p.logs.some(l => l.startsWith('EXC'))) process.exitCode = 1;
} catch (e) { console.error(e.message); process.exitCode = 1; }
await p?.close();
