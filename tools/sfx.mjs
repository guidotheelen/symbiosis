// Sound bench: plays the game's own audio engine offline and measures what leaves it. Never makes a sound.
//   node tools/sfx.mjs figures [names|all]    a table per effect, alone and against the game's music at the default volumes
//   node tools/sfx.mjs anatomy [names]        the first 60 ms, the notes, the end: brightness of each, stereo width, level over the music
//   node tools/sfx.mjs round6 out.wav        every new sound of round 6, with a list of times
//   node tools/sfx.mjs distinct a,b,c          which sounds resemble each other most (1 = same energy in the same pitch at the same moment)
//   node tools/sfx.mjs beds [--int 0.2] [--old f]  the quiet layer of each stratum: level, spread over the pitch range, width
//   node tools/sfx.mjs compare a.json b.json  two saved tables side by side
//   node tools/sfx.mjs plan p.json out.wav    { sec, cues: [[t, fn, ...args]] }: play | setMusic | setPaused | setVolume
//   node tools/sfx.mjs log '<js>' out.json    record what the real game asks for (g = __game, rec(ticks) runs and records)
//   node tools/sfx.mjs replay log.json        play such a log: peak, brightness, drops, cost
//   node tools/sfx.mjs through log.json a,b   does a sound come through that scene? level over everything else, at six moments
//   node tools/sfx.mjs spec in.wav out.png    spectrogram, 20 Hz to 20 kHz, 80 dB
//   node tools/sfx.mjs cost                   warm-up as in the game: total, longest step, memory
//   node tools/sfx.mjs live '<js>' [seconds]  (--cold 1: from the first moment) the real game in real time with its real audio (muted): errors, cost per call
//   node tools/sfx.mjs audition out.wav       the old and the new version of the effects that matter, with a list of times
// Options: --src attic/v3-2026-12-27-src/audio.js  --mood vent  --int 0.5  --json out.json  --wav out(.wav or dir)
import { spawn, execFileSync } from 'child_process'; import fs from 'fs'; import os from 'os'; import path from 'path'; import http from 'http'; import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SR = 48000, OLD = 'attic/v3-2026-12-27-src/audio.js';
const pos = [], opt = {}; { const a = process.argv.slice(2); for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) opt[a[i].slice(2)] = a[++i]; else pos.push(a[i]); }
const mode = pos.shift(), src = opt.src || 'src/audio.js', dB = v => 20 * Math.log10(Math.max(v, 1e-7)), bare = n => { const b = n.split(':')[0]; return b === 'regrow' ? 'host' : b; };

// ---- a private Chrome with one page ------------------------------------------------------------
let got = null; const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => {
  if (q.method === 'POST') { const b = []; q.on('data', d => b.push(d)); q.on('end', () => { got = Buffer.concat(b); r.end('ok'); }); return; }
  const u = q.url.split('?')[0]; if (u === '/bench') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<!doctype html>'); }
  const f = path.normalize(path.join(root, decodeURIComponent(u).replace(/\/$/, '/index.html'))); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': T[path.extname(f)] || 'text/plain' }); fs.createReadStream(f).pipe(r);
});
let run = null, stop = () => {};
async function chrome(url) {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'symsfx-')), ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-first-run', '--mute-audio', '--window-size=960,540', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  stop = () => new Promise(done => { ch.kill(); srv.close(); srv.closeAllConnections?.(); setTimeout(() => { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); done(); }, 400); });
  const ws = await new Promise((ok, no) => { let b = ''; ch.stderr.on('data', d => { b += d; const m = b.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); setTimeout(() => no(new Error('chrome did not start')), 20000); });
  const tabs = await (await fetch(`http://127.0.0.1:${new URL(ws).port}/json`)).json(), s = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => s.onopen = r);
  let id = 0; const wait = {}; s.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { wait[d.id]?.(d); delete wait[d.id]; } else if (d.method === 'Runtime.exceptionThrown') console.error('EXCEPTION', d.params.exceptionDetails.exception?.description); };
  const cmd = (method, params = {}) => new Promise(r => { wait[++id] = r; s.send(JSON.stringify({ id, method, params })); });
  run = async js => { const r = await cmd('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true, userGesture: true }), x = r.result.exceptionDetails; if (x) throw new Error(x.exception?.description || x.text); return r.result.result?.value; };
  await cmd('Runtime.enable'); await cmd('Page.enable'); await cmd('Page.navigate', { url: `http://127.0.0.1:${srv.address().port}${url}` }); await new Promise(r => setTimeout(r, 1200));
}
// Plays a plan through one engine. Returns interleaved stereo and what it cost.
async function render(plan, file = src) {
  got = null; const info = JSON.parse(await run(`(async()=>{ const P=${JSON.stringify(plan)}, {createEngine}=await import('/${file}'), SR=${SR}, ctx=new OfflineAudioContext(2,Math.ceil(P.sec*SR),SR), e=createEngine(ctx,{seed:P.seed||4}); e.setVolume(...(P.vol||[.7,.8]));
    let i=0, js=0, worst=0; const q=128/SR, pump=t=>{ const a=performance.now(); while(i<P.cues.length&&P.cues[i][0]<=t+.001){ const [at,fn,...x]=P.cues[i++]; if(fn==='play') e.playAt(Math.max(at,t),x[0],x[1]||{}); else e[fn](...x); } if(!P.still) e.run(t,t+.28); const b=performance.now()-a; js+=b; worst=Math.max(worst,b); };
    e.warm(); js=0; worst=0; const ts=new Set(); for(let t=.06;t<P.sec-.05;t+=.06) ts.add(Math.round(t/q)); for(const c of P.cues) if(c[0]>.01&&c[0]<P.sec-.05) ts.add(Math.ceil(c[0]/q)); pump(0);
    for(const k of [...ts].sort((a,b)=>a-b)) ctx.suspend(k*q).then(()=>{ pump(k*q); ctx.resume(); });
    const t0=performance.now(), b=await ctx.startRendering(), ms=performance.now()-t0, L=b.getChannelData(0), R=b.getChannelData(1), o=new Float32Array(L.length*2); for(let k=0;k<L.length;k++){ o[k*2]=L[k]; o[k*2+1]=R[k]; }
    await fetch('/wav',{method:'POST',body:o.buffer}); return JSON.stringify({ms,js,worst,stats:e.stats}); })()`));
  return { ...info, x: new Float32Array(got.buffer.slice(got.byteOffset, got.byteOffset + got.byteLength)) };
}
function wav(file, x) {
  const h = Buffer.alloc(44), d = Buffer.alloc(x.length * 2); for (let i = 0; i < x.length; i++) d.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), i * 2);
  h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40);
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true }); fs.writeFileSync(file, Buffer.concat([h, d]));
}

// ---- measuring ---------------------------------------------------------------------------------
const N = 2048, WIN = Float64Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N));
function power(x, at) { // power spectrum of one stereo frame
  const out = new Float64Array(N / 2);
  for (let c = 0; c < 2; c++) {
    const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = (x[(at + i) * 2 + c] || 0) * WIN[i];
    for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) [re[i], re[j]] = [re[j], re[i]]; }
    for (let L = 2; L <= N; L <<= 1) { const a = -2 * Math.PI / L, h = L >> 1; for (let k = 0; k < h; k++) { const wr = Math.cos(a * k), wi = Math.sin(a * k); for (let i = k; i < N; i += L) { const j = i + h, tr = re[j] * wr - im[j] * wi, ti = re[j] * wi + im[j] * wr; re[j] = re[i] - tr; im[j] = im[i] - ti; re[i] += tr; im[i] += ti; } } }
    for (let i = 0; i < N / 2; i++) out[i] += re[i] ** 2 + im[i] ** 2;
  }
  return out;
}
// The ear's weighting of BS.1770, at 48 kHz.
function weigh(x) {
  const y = new Float32Array(x.length), S = [[1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, .73248077421585], [1, -2, 1, -1.99004745483398, .99007225036621]];
  for (let c = 0; c < 2; c++) { const z = [[0, 0], [0, 0]]; for (let i = c; i < x.length; i += 2) { let v = x[i]; S.forEach(([b0, b1, b2, a1, a2], k) => { const s = z[k], o = b0 * v + s[0]; s[0] = b1 * v - a1 * o + s[1]; s[1] = b2 * v - a2 * o; v = o; }); y[i] = v; } }
  return y;
}
const loud = (y, a, b) => { let s = 0; for (let i = a * 2; i < Math.min(b * 2, y.length); i++) s += y[i] * y[i]; return -.691 + 10 * Math.log10(s / (b - a) + 1e-12); };
const HZ = SR / N, zone = (P, a, b) => { let s = 0; for (let i = Math.floor(a / HZ); i < b / HZ && i < N / 2; i++) s += P[i]; return s; };
function measure(x) { // one effect alone, starting at 0
  const n = x.length / 2; let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v));
  const w = 96, env = []; for (let i = 0; i + w <= n; i += w) { let s = 0; for (let k = i * 2; k < (i + w) * 2; k++) s += x[k] * x[k]; env.push(Math.sqrt(s / w)); }
  const top = Math.max(...env, 1e-9), on = env.findIndex(v => v > top * .03), up = env.findIndex(v => v > top * .7); let end = env.length - 1; while (end > 0 && env[end] < top * .01) end--;
  const y = weigh(x); let k100 = -99; for (let i = 0; i < Math.min(n - 4800, end * w + 1); i += 480) k100 = Math.max(k100, loud(y, i, i + 4800));
  const sum = new Float64Array(N / 2), cs = []; let best = 0; const F = []; for (let i = 0; i < Math.max(1, end * w); i += N / 4) { const P = power(x, i), e = zone(P, 30, 2e4); F.push([P, e]); best = Math.max(best, e); }
  const cen = P => { let a = 0, b = 0; for (let i = 2; i < N / 2; i++) { a += P[i] * i * HZ; b += P[i]; } return a / (b || 1); };
  for (const [P, e] of F) { for (let i = 0; i < N / 2; i++) sum[i] += P[i]; if (e > best * .001) cs.push(Math.log2(cen(P))); } cs.sort((a, b) => a - b);
  const all = zone(sum, 30, 2e4) || 1; return { peak: dB(peak), loud: k100, attack: Math.max(1, up - on) * w / SR * 1000, centroid: cen(sum), hi3: 100 * zone(sum, 3000, 2e4) / all, hi6: 100 * zone(sum, 6000, 2e4) / all, move: cs.length > 2 ? cs[Math.floor(cs.length * .9)] - cs[Math.floor(cs.length * .1)] : 0, len: (end - on) * w / SR };
}
// How far an effect stands above the music in the 200 ms where it is loudest: overall, and in three registers.
function against(e, m) {
  const y = weigh(e), z = weigh(m), n = e.length / 2, w = 9600; let at = 0, k = -99; for (let i = 0; i + w <= n; i += 480) { const v = loud(y, i, i + w); if (v > k) { k = v; at = i; } }
  const zs = [[40, 400], [400, 3000], [3000, 16000]].map(([a, b]) => { let s = 0, t = 0; for (let i = at; i < at + w; i += N / 2) { s += zone(power(e, i), a, b); t += zone(power(m, i), a, b); } return 10 * Math.log10((s + 1e-9) / (t + 1e-9)); });
  return { over: k - loud(z, at, at + w), low: zs[0], mid: zs[1], high: zs[2] };
}
// A made-up yardstick for "dull": dark, slow to start, unmoving, under the music. 0 dull, 100 lively. For ranking only.
const lively = r => { const c = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a))); return Math.round(100 * (.3 * c(Math.log2(r.centroid), 8, 11.3) + .15 * c(r.hi3, 0, 12) + .15 * c(-r.attack, -60, -2) + .2 * c(r.move, .2, 2.2) + .2 * c(r.over, -8, 10))); };
// The same sound in three pieces. `from`: where it really starts (dividing stretches first).
function anatomy(x, m, from = 0) {
  const part = (s, a, b) => { const P = new Float64Array(N / 2), i0 = Math.round((from + a) * SR), i1 = Math.round((from + b) * SR), y = new Float32Array((i1 - i0) * 2); y.set(s.subarray(i0 * 2, i1 * 2)); for (let i = -N / 2; i < i1 - i0; i += N / 4) { const F = power(i < 0 ? (() => { const z = new Float32Array(N * 2); z.set(y.subarray(0, N), N); return z; })() : y, Math.max(0, i)); for (let k = 0; k < N / 2; k++) P[k] += F[k]; if (i < 0) i = -N / 4; } return P; };
  const share = (P, a, b) => 100 * zone(P, a, b) / (zone(P, 30, 2e4) || 1), cen = P => { let a = 0, b = 0; for (let i = 2; i < N / 2; i++) { a += P[i] * i * HZ; b += P[i]; } return a / (b || 1); };
  const S = part(x, 0, .06), T = part(x, .08, .7), E = part(x, 1, 1.6), M = part(m, 0, .06), Q = part(m, .08, .7), over = (A, B, a, b) => 10 * Math.log10((zone(A, a, b) + 1e-9) / (zone(B, a, b) + 1e-9));
  let mid = 0, side = 0; for (let i = Math.round(from * SR) * 2; i < Math.round((from + 1.5) * SR) * 2; i += 2) { mid += (x[i] + x[i + 1]) ** 2; side += (x[i] - x[i + 1]) ** 2; }
  return { start36: share(S, 3000, 6000), start6: share(S, 6000, 2e4), startC: cen(S), startOver: over(S, M, 3000, 6000), notes3: share(T, 3000, 2e4), notesC: cen(T), notesOver: over(T, Q, 400, 6000), endC: cen(E), end3: share(E, 3000, 2e4), width: 10 * Math.log10((side + 1e-9) / (mid + 1e-9)) };
}
// A small picture of a sound: 14 bands of pitch by 12 steps of 50 ms, from its start, in dB, without its loudness.
function face(x) {
  const n = x.length / 2; let s = 0; while (s < n && Math.abs(x[s * 2]) + Math.abs(x[s * 2 + 1]) < .004) s++;
  const v = []; for (let j = 0; j < 12; j++) { const at = s + j * 2400, P = at + N < n ? power(x, at) : new Float64Array(N / 2); for (let b = 0; b < 14; b++) v.push(zone(P, 60 * 1.5 ** b, 60 * 1.5 ** (b + 1))); }
  const top = Math.max(...v) || 1, d = v.map(q => Math.max(0, 40 + 10 * Math.log10(q / top + 1e-9))), m = d.reduce((a, b) => a + b) / d.length, c = d.map(q => q - m), l = Math.hypot(...c) || 1; return c.map(q => q / l);
}
const show = rows => { console.log('name                      peak   loud  attack  centr  >3k%  >6k%  move   len |  over   low   mid  high | lively'); for (const r of rows) console.log(r.name.padEnd(23), ...[[r.peak, 6, 1], [r.loud, 6, 1], [r.attack, 6, 0], [r.centroid, 6, 0], [r.hi3, 5, 1], [r.hi6, 5, 1], [r.move, 5, 2], [r.len, 5, 2]].map(([v, w, d]) => v.toFixed(d).padStart(w)), '|', ...[r.over, r.low, r.mid, r.high].map(v => v.toFixed(1).padStart(5)), '|', String(r.lively).padStart(4)); };
const PAUSED = ['draft', 'card'], sheet = () => run(`import('/${src}').then(m=>m.createEngine(new OfflineAudioContext(2,64,44100)).names)`);

async function figures(names) {
  const mood = opt.mood || 'vent', int = +(opt.int ?? .5), slot = 9, lead = 24, rows = [];
  for (let from = 0; from < names.length; from += 20) {
    const part = names.slice(from, from + 20), cues = [[0, 'setMusic', mood, int]];
    part.forEach((n, i) => { const t = lead + i * slot; if (PAUSED.includes(bare(n))) cues.push([t - .05, 'setPaused', true], [t + 4, 'setPaused', false]); cues.push([t, 'play', n, {}]); });
    cues.sort((a, b) => a[0] - b[0]);
    const sec = lead + part.length * slot, A = await render({ sec, cues, vol: [0, .8] }), B = await render({ sec, cues, vol: [.7, 0] });
    part.forEach((n, i) => { const a = Math.round((lead + i * slot) * SR), cut = r => r.x.subarray(a * 2, (a + slot * SR - 960) * 2), e = cut(A), m = cut(B), r = { name: n, ...measure(e), ...against(e, m) }; if (r.peak < -90) return console.log(n, 'is silent'); r.lively = lively(r); if (opt.parts) Object.assign(r, anatomy(e, m, bare(n) === 'divide' ? 22 / 60 : 0)); rows.push(r); if (opt.wav) { wav(path.join(opt.wav, n.replace(/[:+]/g, '_') + '.wav'), e); const mix = e.map((v, k) => v + m[k]); wav(path.join(opt.wav, n.replace(/[:+]/g, '_') + '-music.wav'), mix); } });
  }
  return rows.sort((a, b) => a.lively - b.lively);
}
function overall(x) { const n = x.length / 2, s = new Float64Array(N / 2); let hot = 0, top = 0, pk = 0, over = 0, bent = 0; const fr = []; for (const v of x) { pk = Math.max(pk, Math.abs(v)); if (Math.abs(v) > .9) over++; if (Math.abs(v) > .6) bent++; } for (let i = 0; i + N < n; i += N) { const P = power(x, i), e = zone(P, 30, 2e4); for (let k = 0; k < N / 2; k++) s[k] += P[k]; fr.push([e, zone(P, 6000, 2e4)]); top = Math.max(top, e); } for (const [e, h] of fr) if (e > top * .01) hot = Math.max(hot, h / e); // loud frames only
  const all = zone(s, 30, 2e4); return { peak: dB(pk), over09: over, bent: bent / x.length * 1e6, loud: loud(weigh(x), 0, n), hi3: 100 * zone(s, 3000, 2e4) / all, hi6: 100 * zone(s, 6000, 2e4) / all, worst6: 100 * hot }; }

// The audition: exactly the calls the game makes, at the default volumes, one gain for everything. The old engine gets the old names.
const every = (n, dt, f, t = 0) => Array.from({ length: n }, (_, i) => [t + i * dt, 'play', f(i), {}]);
const joins = (k, cells) => [...every(14, .1, i => `exchange:${k}:${7 * (i + 1)}`), [1.45, 'play', `host:${k}:${cells}`, {}]];
const AUDITION = [
  ['A wild partner joins, small body: 14 knocks, then the join', 4.8, joins('cyano', 3)],
  ['The same with a body of 20 cells', 5.2, joins('aerobe', 20)],
  ['Dividing, with a new partner (hunter), body of 9', 3.6, [[0, 'play', 'divide:bdello:9', {}]]],
  ['Ready to divide', 2.8, [[0, 'play', 'draft', {}]]],
  ['Eating 14 morsels in a row', 3, every(14, .13, () => 'eat')],
  ['Killing: small, small, large, small, large', 2.6, ['pop::6', 'pop::4', 'pop::14', 'pop::6', 'pop::22'].map((n, i) => [i * .3, 'play', n, {}])],
  ['Weapons, not stacked: harpoon, whip, toxin, hunters, each twice', 4, ['harpoon', 'harpoon', 'whip', 'whip', 'toxin', 'toxin', 'swarm', 'swarm'].map((n, i) => [i * .4, 'play', n, {}])],
  ['Dash, twice', 2, every(2, .8, () => 'dash')],
  ['Hurt, hurt, then a cell is lost', 3.6, [[0, 'play', 'hurt', {}], [.4, 'play', 'hurt', {}], [1, 'play', 'celllost', {}]]],
  ['Light bacterium flashes, twice', 3.2, every(2, 1, () => 'flash')],
  ['Boss roars, then takes three hits', 4.6, [[0, 'play', 'bossroar', {}], ...every(3, .25, () => 'bosshit', 2.6)]],
  ['Large enough to leave: the signal', 4.4, [[0, 'play', 'gate', {}]]],
  ['A partner joins in the vent, inside the real music', 7, joins('sulfur', 6).map(c => [c[0] + 1.5, ...c.slice(1)]), 30],
  ['NEW ONLY: harpoon tier 0, 1, 2, 3 with toxin; then the full-length lance', 5.4, [0, 1, 2, 3].map(i => [i * .8, 'play', i ? `harpoon:tox:${i}` : 'harpoon', {}]).concat([[3.4, 'play', 'lance:tox+lit:3', {}]]), 0, 1],
  ['NEW ONLY: a chain of blasts', 3, every(9, .16, i => `blast:${['tox+lit', 'ox+sul', 'sug+gro'][i % 3]}:${i % 4}`), 0, 1],
  ['NEW ONLY: a partner reaches tier 3, then a third level wakes (the largest sound of a run)', 9.5, [[0, 'play', 'tier:vibrio:3', {}], [3.2, 'play', 'combo:column', {}]], 0, 1],
  ['NEW ONLY: the seal. Pushed twice, a piece gives way three times, cracks, breaks, opens', 11, [[0, 'play', 'sealpress:crust', {}], [.8, 'play', 'sealpress:crust', {}], [1.8, 'play', 'sealstep:crust:30', {}], [3, 'play', 'sealstep:crust:60', {}], [4.2, 'play', 'sealstep:crust:100', {}], ...every(3, .17, () => 'sealcrack:crust', 5.6), [6.1, 'play', 'sealbreak:crust', {}], [6.1 + 70 / 60, 'play', 'sealopen', {}]], 0, 1],
  ['NEW ONLY: warnings. A neck draws back and strikes; a noose closes; something digs through the wall; a straw drinks a partner', 8.6, [[0, 'play', 'f_neck', {}], [.67, 'play', 'f_strike', {}], [1.8, 'play', 'f_noose', {}], [3.2, 'play', 'f_mud', {}], [5, 'play', 'f_straw', {}], [7, 'play', 'f_stolen', {}]], 0, 1],
  ['NEW ONLY: a helper joins, a gift, a rare visitor', 12.5, [[0, 'play', 'f_friend', {}], [3.2, 'play', 'f_gift', {}], [6, 'play', 'f_visitor', {}]], 0, 1],
];
// Round 6: only what is new. [what, seconds, cues, music mood, seconds of music first]
const one = (n, at = 0) => [at, 'play', n, {}];
const ROUND6 = [
  ...[['vent', 'dark field: sparse and deep'], ['mat', 'relief: soft and round'], ['sediment', 'polarised light: glassy, in steps'], ['soil', 'phase contrast: hollow'], ['leaf', 'fluorescence: electric']].map(([m, t]) => [`THE LIGHT under the music, ${m}, ${t}`, 14, [], m, 12]),
  ...[['dark', 'vent'], ['relief', 'mat'], ['polar', 'sediment'], ['phase', 'soil'], ['fluo', 'leaf']].map(([k, m]) => [`SWITCH of optics to ${k}`, 3.4, [one('optics:' + k)], m]),
  ['SWALLOWED WHOLE near you: small, middle, large', 4.6, [one('gulp::8'), one('gulp::20', 1.4), one('gulp::44', 2.8)]], ['A FULL BELLY bursts: small, large', 2.8, [one('spill::12'), one('spill::40', 1.3)]],
  ['Purple sulfur bacteria back off from the dark (chrom), twice', 1.8, [one('f_chrom'), one('f_chrom', .9)]], ['The compass crowd turns (magneto)', 2, [one('f_magneto')], 'vent'], ['Tube worm: 18 ticks of drawing in, then the jet that throws you (tubew, jet)', 2.6, [one('f_tubew'), one('f_jet', .3)]],
  ['The whip points at food (peran), twice', 1.8, [one('f_peran'), one('f_peran', .9)], 'mat'], ['A coat of darts (param), twice', 1.5, [one('f_dart'), one('f_dart', .7)], 'mat'], ['A Didinium swallows a Paramecium', 2.4, [one('f_swallow')], 'mat'], ['Raft slides out to a spear, and back (bacill)', 2.8, [one('f_slide'), one('f_slide', 1.2)], 'mat'], ['A ball of glass bursts (synura)', 2, [one('f_glass')], 'mat'], ['Harvest (kentro, nostoc)', 2.3, [one('f_harvest')], 'mat'],
  ['WARNING, stuck to a ray and hauled in (helio)', 1.6, [one('f_helio')], 'sediment'], ['WARNING, plated pack on your scent (coleps)', 1.3, [one('f_coleps')], 'sediment'], ['WARNING, 40 ticks of drawing the trunk aside, then the lash (dilep, lash)', 2, [one('f_dilep'), one('f_lash', 40 / 60)], 'sediment'], ['Cyclops: 16 ticks of cocking, then the jerk (copep, jerk)', 1.3, [one('f_copep'), one('f_jerk', 16 / 60)], 'sediment'], ['Two toes grip (gastro), twice', 1.5, [one('f_gastro'), one('f_gastro', .7)], 'sediment'], ['A branch of crowns, gone (bryo)', 1.2, [one('f_bryo')], 'sediment'],
  ['A house of sand grows (diffl)', 1.3, [one('f_diffl')], 'soil'], ['WARNING, a hole is cut and something is drunk (vampy)', 1.5, [one('f_vampy')], 'soil'], ['WARNING, a cannibal swells to a giant (blepha)', 1.8, [one('f_blepha')], 'soil'], ['The last link lets go (aeolo)', 1.3, [one('f_aeolo')], 'soil'], ['Planarian on its prey (plana)', 1.5, [one('f_plana')], 'soil'], ['CUT IN TWO, then both halves close (cut, mend)', 3.4, [one('f_cut'), one('f_mend', 1.4)], 'soil'],
  ['Trumpet shuts (stentor)', 1.8, [one('f_stentor')], 'leaf'], ['Crescent tips over for 40 ticks and lands (closte)', 1.8, [one('f_closte')], 'leaf'], ['WARNING, 26 ticks, then the funnel folds (collo)', 1.3, [one('f_collo')], 'leaf'], ['WARNING, every arm drinks (suct)', 1.6, [one('f_suct')], 'leaf'], ['WARNING, 40 ticks of tentacles springing out (actino)', 1.4, [one('f_actino')], 'leaf'], ['WARNING, a vacuum opens (bursa)', 1.6, [one('f_bursa')], 'leaf'], ['Towed by a water mite, 5 seconds (ride)', 6.4, [one('f_ride')], 'leaf'],
  ['An amber clump crumbles (floc), three times, very soft on purpose', 2, [one('floc'), one('floc', .5), one('floc', 1)]],
  ['IN THE REAL MUSIC, sediment: trunk and lash, a gulp, the pack', 6, [one('f_dilep', .5), one('f_lash', .5 + 40 / 60), one('gulp::20', 2.4), one('f_coleps', 4)], 'sediment', 10], ['IN THE REAL MUSIC, leaf: tentacles, funnel, trumpet', 6, [one('f_actino', .5), one('f_collo', 2.4), one('f_stentor', 4)], 'leaf', 10],
];
async function round6(out) {
  const parts = [], list = ['Round 6, all new sounds. Same gain for every clip: what the game sends out at its default volumes (music 7, effects 8).', 'All of it was judged by measurement only. Nobody has listened to it.', '']; let at = 0;
  for (const [text, sec, cues, mood = 'vent', lead = 0] of ROUND6) {
    const r = await render({ sec: lead + sec + .6, still: !lead, cues: [[0, 'setMusic', mood, .25], ...cues.map(([t, f, n, o]) => [t + lead + .3, f, n, o])] }), x = r.x.slice(Math.round((lead + .2) * SR) * 2);
    if (x.reduce((m, v) => Math.max(m, Math.abs(v)), 0) < .003) console.log('SILENT', text); const n = x.length / 2, f = Math.round(.08 * SR); for (let i = 0; i < f; i++) for (const c of [0, 1]) { x[(n - 1 - i) * 2 + c] *= i / f; if (lead) x[i * 2 + c] *= i / f; }
    list.push(`${Math.floor(at / 60)}:${(at % 60).toFixed(1).padStart(4, '0')}  ${text}`); parts.push(x, new Float32Array(Math.round(.5 * SR) * 2)); at += n / SR + .5;
  }
  const x = new Float32Array(parts.reduce((a, p) => a + p.length, 0)); let o = 0; for (const p of parts) { x.set(p, o); o += p.length; }
  wav(out, x); fs.writeFileSync(out.replace(/\.wav$/, '.txt'), list.join('\n') + '\n'); console.log(list.join('\n')); console.log(JSON.stringify(overall(x)));
}
async function audition(out) {
  const parts = [], list = ['Same gain for every clip: what the game sends out at its default volumes (music 7, effects 8).', 'All of it was judged by measurement only. Nobody has listened to it.', '']; let at = 0;
  const add = (x, text) => { list.push(`${String(Math.floor(at / 60))}:${(at % 60).toFixed(1).padStart(4, '0')}  ${text}`); parts.push(x); at += x.length / 2 / SR; }, gap = s => { parts.push(new Float32Array(Math.round(s * SR) * 2)); at += s; };
  for (const [i, [text, sec, cues, music, fresh]] of AUDITION.entries()) {
    for (const [tag, file] of fresh ? [['', src]] : [['BEFORE', OLD], ['AFTER', src]]) {
      const lead = (music || .5), C = cues.map(([t, f, n, o]) => [t + lead, f, file === OLD ? bare(n) : n, o]), r = await render({ sec: lead + sec, still: !music, cues: [[0, 'setMusic', 'vent', .3], ...C] }, file);
      add(r.x.slice(Math.round((lead - .05) * SR) * 2), `${String(i + 1).padStart(2)}  ${tag.padEnd(6)}  ${text}`); gap(tag === 'BEFORE' ? .5 : 1.3);
    }
  }
  const x = new Float32Array(parts.reduce((a, p) => a + p.length, 0)); let o = 0; for (const p of parts) { x.set(p, o); o += p.length; }
  wav(out, x); fs.writeFileSync(out.replace(/\.wav$/, '.txt'), list.join('\n') + '\n'); console.log(list.join('\n')); console.log(JSON.stringify(overall(x)));
}

process.stdout.on('error', () => {});     // a reader that stops early (head) must not leave a browser behind
let code = 0;
try {
  if (mode === 'compare') {
    const [a, b] = pos.map(f => Object.fromEntries(JSON.parse(fs.readFileSync(f)).map(r => [bare(r.name), r]))); console.log('name            lively      loud          attack      centroid      >3k%         move         over music');
    for (const k of Object.keys(b)) { const o = a[k], n = b[k], p = (q, d, w) => `${o ? o[q].toFixed(d) : '-'} > ${n[q].toFixed(d)}`.padEnd(w); console.log(k.padEnd(14), p('lively', 0, 11), p('loud', 1, 16), p('attack', 0, 11), p('centroid', 0, 13), p('hi3', 1, 13), p('move', 1, 11), p('over', 1, 12)); }
  } else if (mode === 'spec') execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', pos[0], '-lavfi', `showspectrumpic=s=1200x500:legend=1:scale=log:fscale=log:drange=80:start=30:stop=20000`, pos[1]]);
  else {
    await chrome(mode === 'log' || mode === 'live' ? '/?dev' : '/bench');
    if (mode === 'audition') await audition(pos[0]); else if (mode === 'round6') await round6(pos[0]);
    else if (mode === 'anatomy') {
      opt.parts = 1; console.log('name                    | first 60 ms: 3-6k%  >6k%  centre  3-6k over music | notes: >3k%  centre  over music | end: centre  >3k% | side/mid dB | whole over music, peak');
      for (const r of await figures(pos.length ? pos : ['host'])) console.log(r.name.padEnd(23), '|', r.start36.toFixed(1).padStart(18), r.start6.toFixed(1).padStart(5), r.startC.toFixed(0).padStart(7), r.startOver.toFixed(0).padStart(15), ' |', r.notes3.toFixed(1).padStart(11), r.notesC.toFixed(0).padStart(7), r.notesOver.toFixed(1).padStart(11), ' |', r.endC.toFixed(0).padStart(11), r.end3.toFixed(1).padStart(5), ' |', r.width.toFixed(1).padStart(11), ' |', r.over.toFixed(1).padStart(6), r.peak.toFixed(1).padStart(6), r.loud.toFixed(1).padStart(6));
    } else if (mode === 'distinct') {
      const names = pos[0].split(','), F = []; for (let k = 0; k < names.length; k += 20) { const part = names.slice(k, k + 20), r = await render({ sec: 1 + part.length * 7, still: true, vol: [0, .8], cues: part.map((n, i) => [1 + i * 7, 'play', n, {}]) }); part.forEach((n, i) => F.push([n, face(r.x.slice(Math.round((.95 + i * 7) * SR) * 2, Math.round((7.8 + i * 7) * SR) * 2))])); }
      const all = []; F.forEach(([a, x], i) => F.slice(i + 1).forEach(([b, y]) => all.push([x.reduce((s, q, k) => s + q * y[k], 0), a, b]))); all.sort((a, b) => b[0] - a[0]); console.log(`${F.length} sounds, ${all.length} pairs, middle pair ${all[all.length >> 1][0].toFixed(2)}`); for (const [q, a, b] of all.slice(0, 14)) console.log(q.toFixed(2), a, b);
    } else if (mode === 'beds') {
      for (const m of ['vent', 'mat', 'sediment', 'soil', 'leaf']) for (const f of [opt.old, src]) { if (!f) continue; const r = await render({ sec: 60, vol: [.7, 0], cues: [[0, 'setMusic', m, +(opt.int ?? .2)]] }, f), x = r.x.slice(SR * 16), P = new Float64Array(N / 2); for (let i = 0; i + N < x.length / 2; i += N) { const q = power(x, i); for (let k = 0; k < N / 2; k++) P[k] += q[k]; }
        const all = zone(P, 30, 2e4), w = weigh(x), lv = []; for (let i = 0; i + 24000 < x.length / 2; i += 24000) lv.push(loud(w, i, i + 24000)); lv.sort((a, b) => a - b); let mid = 0, side = 0; for (let i = 0; i < x.length; i += 2) { mid += (x[i] + x[i + 1]) ** 2; side += (x[i] - x[i + 1]) ** 2; }
        console.log(m.padEnd(9), f === src ? 'now' : 'old', 'loud', loud(w, 0, x.length / 2).toFixed(1), 'quiet and loud tenth', lv[lv.length / 10 | 0].toFixed(0), lv[lv.length * .9 | 0].toFixed(0), '| dB in <120 120-300 300-700 700-1800 1800-5000 >5000 Hz:', ...[[30, 120], [120, 300], [300, 700], [700, 1800], [1800, 5000], [5000, 2e4]].map(([a, b]) => (10 * Math.log10(zone(P, a, b) / (x.length / 2 / N) + 1e-12)).toFixed(0).padStart(4)), '| side', (10 * Math.log10(side / mid)).toFixed(1)); if (opt.wav) { fs.mkdirSync(opt.wav, { recursive: true }); wav(path.join(opt.wav, `bed_${m}_${f === src ? 'now' : 'old'}.wav`), r.x); } }
    } else if (mode === 'figures') { const w = pos.length && pos[0] !== 'all' ? pos : await sheet(), rows = await figures(w); show(rows); if (opt.json) fs.writeFileSync(opt.json, JSON.stringify(rows)); }
    else if (mode === 'plan') { const r = await render(JSON.parse(fs.readFileSync(pos[0]))); wav(pos[1], r.x); console.log(JSON.stringify({ ...r, x: undefined, ...overall(r.x) })); }
    else if (mode === 'log') {
      // The live loop's bookkeeping (menus, strata) without drawing or waiting. Music follows the danger as in main.js.
      const out = await run(`(async()=>{ const g=window.__game, {audio}=await import('/src/audio.js'), {choose}=await import('/tools/bot.mjs'), log=[]; let f=0, busy=0, last='';
        audio.play=(n,o)=>{ if(busy) log.push([f/60,'play',n,o||{}]); }; const music=()=>{ const s=g.G.sim, m=s.boss?'boss':s.st.id, i=Math.min(1,s.hostile()/450); if(f%30===0||m!==last) log.push([f/60,'setMusic',m,i]); last=m; };
        const rec=n=>{ busy=1; for(let i=0;i<n;i++){ music(); g.run(1); f++; } busy=0; }; ${pos[0]}; return JSON.stringify({sec:f/60+3,cues:log,end:{state:g.G.state,alive:g.G.sim.alive,cells:g.G.sim.s.cells.length}}); })()`);
      fs.writeFileSync(pos[1], out); const o = JSON.parse(out), c = {}; for (const q of o.cues) if (q[1] === 'play') c[q[2]] = (c[q[2]] || 0) + 1; console.log(o.sec.toFixed(1) + ' s', JSON.stringify(o.end), JSON.stringify(Object.fromEntries(Object.entries(c).sort((a, b) => b[1] - a[1]))));
    } else if (mode === 'replay') {
      const P = JSON.parse(fs.readFileSync(pos[0])); for (const [tag, vol] of [['mix', [.7, .8]], ['effects', [0, .8]], ['both sliders full', [1, 1]]]) { const cues = src.startsWith('attic') ? P.cues.map(c => c[1] === 'play' ? [c[0], c[1], bare(c[2]), c[3]] : c) : P.cues, r = await render({ ...P, cues, vol }); if (opt.wav && tag === 'mix') wav(opt.wav, r.x); const o = overall(r.x); console.log(tag.padEnd(18), `peak ${o.peak.toFixed(1)} dB, ${o.over09} samples over 0.9, ${o.bent.toFixed(0)} per million in the clipper's bend, loudness ${o.loud.toFixed(1)}, >3k ${o.hi3.toFixed(1)}%, >6k ${o.hi6.toFixed(1)}% (worst frame ${o.worst6.toFixed(0)}%), played ${r.stats.played}, dropped ${r.stats.dropped}, voices ${r.stats.peak}, render ${(r.ms / P.sec / 10).toFixed(1)}% of real time, scripting ${(r.js / P.sec).toFixed(2)} ms/s, worst call ${r.worst.toFixed(1)} ms`, JSON.stringify(r.stats.lost || {})); }
    } else if (mode === 'through') {
      // The scene is rendered with the sound at a whisper, so that it still pushes the crowd and the music aside; then the sound alone.
      const P = JSON.parse(fs.readFileSync(pos[0])), at = Array.from({ length: 6 }, (_, i) => 8 + i * (P.sec - 14) / 6), key = P.cues.find(c => c[1] === 'setMusic');
      for (const n of pos[1].split(',')) {
        const mine = v => at.map(t => [t, 'play', n, { vol: v }]), A = await render({ sec: P.sec, still: true, vol: [0, .8], cues: [[0, ...key.slice(1)], ...mine(1)] });
        const B = await render({ ...P, cues: [...P.cues.filter(c => c[1] !== 'play' || bare(c[2]) !== bare(n)), ...mine(.0041)].sort((a, b) => a[0] - b[0]) }), r = at.map(t => { const a = Math.round(t * SR), b = a + 2.5 * SR; return against(A.x.subarray(a * 2, b * 2), B.x.subarray(a * 2, b * 2)); });
        console.log(n.padEnd(16), ['over', 'low', 'mid', 'high'].map(k => `${k} ${r.map(q => q[k].toFixed(0).padStart(3)).join(' ')}`).join('  |  '));
      }
    } else if (mode === 'live') console.log(await run(`(async()=>{ const g=window.__game, {audio}=await import('/src/audio.js'), play=audio.play; let ms=0, worst=0, calls=0, bad=[]; audio.init(); for(let q=0;q<80&&!${opt.cold ? 1 : 0}&&(!audio.engine||audio.engine.bytes()<5.6e7);q++) await new Promise(r=>setTimeout(r,250)); audio.play=function(n,o){ const a=performance.now(); try { play.call(audio,n,o); } catch(e) { bad.push(n+' '+e.message); } const d=performance.now()-a; ms+=d; calls++; worst=Math.max(worst,d); };
      ${pos[0]}; const t0=performance.now(), T=${+(pos[1] || 20)}; while(performance.now()-t0<T*1000){ if(g.G.state==='draft') g.G.sim.pending&&g.run(1); await new Promise(r=>setTimeout(r,100)); } const e=audio.engine; return JSON.stringify({context:e.ctx.state,clock:e.ctx.currentTime.toFixed(1),state:g.G.state,alive:g.G.sim.alive,calls,msPerSecond:(ms/T).toFixed(2),worst:worst.toFixed(2),stats:e.stats,MB:(e.bytes()/1e6).toFixed(0),simMs:g.stat.sim.toFixed(2),drawMs:g.stat.draw.toFixed(2),fps:g.stat.fps.toFixed(0),bad:bad.slice(0,5)}); })()`));
    else if (mode === 'cost') console.log(await run(`(async()=>{ const {createEngine}=await import('/${src}'), t0=performance.now(), e=createEngine(new OfflineAudioContext(2,48000,48000)), made=performance.now()-t0; let sum=0, worst=0, n=0, end=0; e.warm(f=>setTimeout(()=>{ const a=performance.now(); f(); const d=performance.now()-a; sum+=d; n++; worst=Math.max(worst,d); end=performance.now(); },4)); e.setMusic('title',0); const settle=async()=>{ do { await new Promise(r=>setTimeout(r,400)); } while(performance.now()-end<350); }; await settle(); const a={create:made,steps:n,work:sum,longest:worst,seconds:(end-t0)/1000,MB:e.bytes?e.bytes()/1e6:null}; for(const m of ['vent','mat','sediment','soil','leaf']){ e.setMusic(m,0); await settle(); } return JSON.stringify({start:a,afterAllStrata:{work:sum,longest:worst,MB:e.bytes?e.bytes()/1e6:null}}); })()`));
    else console.log('modes: figures anatomy distinct beds compare plan log replay through spec cost live audition round6');
  }
} catch (e) { console.error(e.message); code = 1; }
await stop(); process.exit(code);
