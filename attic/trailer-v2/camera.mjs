// Films the real game: headless Chrome, one hand-driven 60 Hz tick per video frame, so slow capture never shows.
//   node trailer/camera.mjs scout '<js>'            run js in the page (helpers below) and print what it returns
//   node trailer/camera.mjs shoot <outdir> [names]  film the shots in trailer/shots.mjs
// The window is 480x270: the exact pixels the game draws at 1080p, enlarged four times later. SYM_ROOT films another copy of the game.
import { spawn } from 'child_process'; import fs from 'fs'; import os from 'os'; import path from 'path'; import http from 'http'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(process.env.SYM_ROOT || path.join(here, '..')), W = 480, H = 270;
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript' };
const [mode, a1, ...rest] = process.argv.slice(2); let sink = null, wav = null;
const srv = http.createServer((q, r) => {
  if (q.method === 'POST') { const b = []; q.on('data', d => b.push(d)); q.on('end', async () => { const d = Buffer.concat(b); if (q.url === '/wav') { wav = d; return r.end('ok'); } if (sink && !sink.stdin.write(d)) await new Promise(k => sink.stdin.once('drain', k)); r.end('ok'); }); return; }
  const f = path.normalize(path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'))); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': T[path.extname(f)] || 'text/plain' }); fs.createReadStream(f).pipe(r);
});
// Runs before the game: time, chance and the frame loop are ours.
const BEFORE = `(()=>{let x=12345;Math.random=()=>{x=(x*1664525+1013904223)>>>0;return x/4294967296};Date.now=()=>1790000000000;window.__raf=null;window.requestAnimationFrame=f=>{window.__raf=f;return 1};})()`;
const PAGE = `(async()=>{
  const g=window.g=window.__game, bot=await import('/tools/bot.mjs'), au=(await import('/src/audio.js')).audio, K=window.K={}; let now=0,log=[],f=0,sig='';
  K.bot=bot; K.auto=true; K.hud=true; K.cap=null; K.st={}; const hud=g.ui.hud.bind(g.ui);
  au.init=()=>{}; au.play=(n,o)=>log.push([f,'play',n,o]); au.setMusic=(m,i)=>{}; au.setPaused=p=>{}; au.setVolume=()=>{};
  g.ui.hud=(s,q)=>{ if(K.hud) hud(s,q); };
  const end=g.R.end.bind(g.R); g.R.end=(...a)=>{ if(K.over) K.over(g.ui,g.R,f); end(...a); };
  g.G.bot=null; K.drive=s=>{ if(s.tick%2===0){ bot.drive(s,K.st); K.steer?.(s); } };
  let pr; K.pick=()=>{const s=g.G.sim; while(s.__real?.()>0){ pr=pr||(()=>.5); const cs=s.draft(); s.take(bot.choose(cs,s,pr)); s.__less(); }};
  // a run at any layer with a body of the given partners, driven by the bot
  // Growth cards are taken at once instead of opening the menu, unless K.auto is off.
  const hush=s=>{ let real=s.pending; Object.defineProperty(s,'pending',{configurable:true,get:()=>K.auto&&!K.open?0:real,set:v=>{ real=K.auto&&!K.open?real+v:v; }}); s.__real=()=>real; s.__less=()=>{real--;}; };
  K.go=(lv,syms,seed)=>{ K.st={}; const s=g.go(lv,syms,seed); hush(s); g.G.bot=K.drive; g.ui.teach=g.ui.log=false; g.ui.fed=0; return s; };
  // fast forward without drawing; tells what happened when
  K.ff=(n,see)=>{ const s0=[]; g.G.sync=1; for(let i=0;i<n;i++){ const s=g.G.sim; if(g.G.state!=='play') break; if(K.auto) K.pick(); K.drive(s); s.step(); for(const e of s.events) if(see) s0.push([s.tick,e.k,e.d??'']); g.G.peak=Math.max(g.G.peak||0,s.s.cells.length); if(see) see(s,s0); s.events.length=0; if(s.over||s.done) break; } g.G.sync=0; g.view.snap(g.G.sim); return s0; };
  K.frame=()=>{ if(K.auto&&g.G.state==='play'&&!g.G.sim.over) K.pick(); K.each?.(g.G.sim,f); now+=16.667; g.advance(now); f++; };
  K.warm=n=>{ for(let i=0;i<n;i++){ K.frame(); } f=0; log=[]; };
  K.shoot=async(n)=>{ const gl=g.R.g,b=new Uint8Array(${W}*${H}*4); for(let i=0;i<n;i++){ K.frame(); gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.readPixels(0,0,${W},${H},gl.RGBA,gl.UNSIGNED_BYTE,b); await fetch('/frame',{method:'POST',body:b}); } return JSON.stringify(log); };
  K.t0=()=>{f=0;log=[];};
})()`;
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'symcam-')), ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, `--window-size=${W},${H}`, '--no-first-run', '--mute-audio', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
let code = 0;
try {
  const ws = await new Promise((ok, no) => { let b = ''; ch.stderr.on('data', d => { b += d; const m = b.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); setTimeout(() => no(new Error('chrome did not start')), 20000); });
  const tabs = await (await fetch(`http://127.0.0.1:${new URL(ws).port}/json`)).json(), s = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => s.onopen = r);
  let id = 0; const wait = {}; s.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { wait[d.id]?.(d); delete wait[d.id]; } else if (d.method === 'Runtime.exceptionThrown') { console.error('EXCEPTION', d.params.exceptionDetails.exception?.description); code = 1; } };
  const cmd = (method, params = {}) => new Promise(r => { wait[++id] = r; s.send(JSON.stringify({ id, method, params })); });
  const run = async js => { const r = await cmd('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text); return r.result.result?.value; };
  await cmd('Runtime.enable'); await cmd('Page.enable'); await cmd('Page.addScriptToEvaluateOnNewDocument', { source: BEFORE }); await cmd('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  const open = async () => { await cmd('Page.navigate', { url: `http://127.0.0.1:${srv.address().port}/?dev&v=${Math.random()}` }); for (let i = 0; i < 100; i++) { await new Promise(r => setTimeout(r, 100)); if (await run('!!window.__game')) break; } await run(PAGE); };
  await open();
  if (mode === 'scout') console.log(await run(`(async()=>{${a1}})()`));
  else if (mode === 'shoot') {
    const { SHOTS } = await import(path.join(here, 'shots.mjs')); fs.mkdirSync(a1, { recursive: true });
    for (const shot of SHOTS) {
      if (rest.length && !rest.includes(shot.name)) continue; await open(); await run(`(async()=>{${shot.setup}})()`);
      const out = path.join(a1, shot.name + '.mkv'); sink = spawn('/opt/homebrew/bin/ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', '60', '-i', '-', '-vf', 'vflip', '-c:v', 'libx264rgb', '-qp', '0', '-preset', 'veryfast', out], { stdio: ['pipe', 'inherit', 'inherit'] });
      const done = new Promise(r => sink.on('close', r)), log = await run(`K.shoot(${shot.frames})`); sink.stdin.end(); if (await done) throw new Error('ffmpeg failed on ' + shot.name); sink = null;
      fs.writeFileSync(path.join(a1, shot.name + '.json'), log); console.log(shot.name, shot.frames, 'frames', JSON.parse(log).length, 'sounds', await run(`JSON.stringify({st:g.G.state,n:g.G.sim.alive,cells:g.G.sim.s.cells.length,tick:g.G.sim.tick})`));
    }
  }
  // sound <plan.json> <out.f32>: the game's own engine plays the cues offline. plan: { sec, cues: [[t, fn, ...args]] }, sorted by time.
  else if (mode === 'sound') {
    const plan = fs.readFileSync(a1, 'utf8');
    console.log(await run(`(async()=>{ const P=${plan}, {createEngine}=await import('/src/audio.js'), SR=48000, ctx=new OfflineAudioContext(2,Math.ceil(P.sec*SR),SR), e=createEngine(ctx,{seed:P.seed||4}); e.setVolume(1,1);
      const decks=[]; let i=0, D=null; const q=128/SR, pump=t=>{ while(i<P.cues.length&&P.cues[i][0]<t+.02){ const [at,fn,...a]=P.cues[i++]; if(fn==='play') e.playAt(Math.max(at,t),a[0],a[1]||{}); else if(fn==='ride') e.music.gain.setTargetAtTime(a[0],Math.max(at,t),a[1]); else e[fn](...a); } e.run(t,t+.12); if(e.deck!==D){ D=e.deck; decks.push([D.mood,D.start,D.dt*4]); } };
      pump(0); for(let k=1;k*.02<P.sec-.05;k++){ const t=Math.round(k*.02/q)*q; ctx.suspend(t).then(()=>{ pump(t); ctx.resume(); }); }
      const b=await ctx.startRendering(), L=b.getChannelData(0), R=b.getChannelData(1), o=new Float32Array(L.length*2); let pk=0; for(let k=0;k<L.length;k++){ o[k*2]=L[k]; o[k*2+1]=R[k]; pk=Math.max(pk,Math.abs(L[k]),Math.abs(R[k])); } await fetch('/wav',{method:'POST',body:o.buffer}); return JSON.stringify({decks,peak:pk,stats:e.stats}); })()`)); fs.writeFileSync(rest[0], wav);
  }
  s.close();
} catch (e) { console.error(e.message); code = 1; }
ch.kill(); srv.close(); srv.closeAllConnections?.(); setTimeout(() => { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); process.exit(code); }, 400);
