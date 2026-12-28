// The live game in a visible Chrome window at the refresh rate of the display, with the recorder's report. Pictures at random moments must never be empty.
//   node tools/perf/live.mjs [tree=.] [seconds=8] [picture folder] [level=3] [organisms=1500]
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { open } from './page.mjs';
const [tree = '.', sec = 8, dir, lv = 3, many = 1500] = process.argv.slice(2), p = await open(tree, { W: 1440, H: 900, pin: false, head: true });
try {
  await p.run(`await g.bot(); const s=g.go(${lv},['cyano','aerobe','cnido','spiro','vibrio']); s.god=true; let q=0; while(s.alive<${many}&&q++<9000){const o=s.r.pick(s.w.open);s.spawn(1+Math.floor(Math.random()*2),o.x*4,o.y*4);} window.__k=setInterval(()=>{s.pending=0;if(g.G.state!=='play')g.G.state='play';},5); await new Promise(r=>setTimeout(r,800)); g.stat.rec.reset(); g.stat.draws=0;`);
  await new Promise(r => setTimeout(r, sec * 1000)); const r = await p.run(`return {...g.stat.report(),pictures:g.stat.draws,alive:g.G.sim.alive,seen:document.visibilityState}`); console.log(`load ${os.loadavg()[0].toFixed(1)}`); for (const k in r) console.log(k.padEnd(9), JSON.stringify(r[k]));
  if (dir) { fs.mkdirSync(dir, { recursive: true }); const z = []; for (let i = 0; i < 10; i++) { await new Promise(r => setTimeout(r, 37 + 61 * i % 200)); const f = path.join(dir, `live${i}.png`); await p.shot(f); z.push(fs.statSync(f).size); } console.log('picture sizes', z.join(' '), Math.min(...z) > 3e4 ? 'none empty' : 'EMPTY PICTURE'); }
  if (p.logs.length) console.log(p.logs.slice(0, 5).join('\n'));
} finally { await p.close(); }
