// Proves that a change left the simulation alone: checksums of the full state every 100 ticks, bit for bit.
//   node tools/perf/ref.mjs record [tree]   play every scene with the sources in tree (default: this one) and write tools/perf/ref.json
//   node tools/perf/ref.mjs check  [tree]   play them again and compare. Exit 1 at the first difference, with scene and tick
// Made for a new baseline too: after a change of the rules, record again. REF_W = workers (4), REF_ONLY = part of a scene name.
// Scenes: the bot without god mode in all five strata (bites, lost cells, death), 6,000 organisms, every partner at tier 3, and whole runs (bosses, tide, next stratum).
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { createHash } from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { execSync } from 'node:child_process'; import os from 'node:os';
const here = path.dirname(fileURLToPath(import.meta.url)), FILE = path.join(here, 'ref.json'), EVERY = 100;
const SCENES = []; for (let lv = 0; lv < 5; lv++) { for (const seed of [11, 42, 77]) SCENES.push({ k: 'bot', lv, seed, n: 4000 }); for (const seed of [3, 8]) SCENES.push({ k: 'swarm', lv, seed, n: 800 }); SCENES.push({ k: 'stack', lv, seed: 5 + lv, n: 900 }); }
for (const [seed, start] of [[50, 'cnido'], [57, 'spiro'], [64, 'bdello'], [91, 'cnido']]) SCENES.push({ k: 'play', lv: 0, seed, start });
const name = c => `${c.k} layer ${c.lv + 1} seed ${c.seed}`;
// Scratch memory, the random stream and the species table (texts included) are not state. The stream is checked by drawing from it at every checkpoint.
const SKIP = new Set(['rows', 'r', 'snd', 'fx', 'tmp', 'q', 'hq', 'nx', 'ny', 'st']);
function digest(s, keys) {
  const h = createHash('md5'), seen = new Map(), f = new Float64Array(1), fb = new Uint8Array(f.buffer), N = s.x.length;
  const num = v => { f[0] = v; h.update(fb); }, raw = (a, n = a.length) => h.update(new Uint8Array(a.buffer, a.byteOffset, n * a.BYTES_PER_ELEMENT));
  const walk = v => { if (typeof v === 'number') num(v); else if (v === null || typeof v !== 'object') { if (typeof v !== 'function') h.update(String(v) + ';'); } else if (seen.has(v)) h.update('#' + seen.get(v)); else { seen.set(v, seen.size); if (ArrayBuffer.isView(v)) raw(v); else if (Array.isArray(v)) { h.update('[' + v.length); for (const e of v) walk(e); } else if (v instanceof Set || v instanceof Map) { h.update('{' + v.size); for (const e of v) walk(e); } else for (const k of Object.keys(v).sort()) { if (typeof v[k] === 'function') continue; h.update(k + ':'); walk(v[k]); } } };
  for (const k of keys) { const v = s[k]; h.update('.' + k); if (k === 'hi') raw(v, s.hs[s.hs.length - 1]); else if (k === 'cnt') v.forEach((n, t) => { if (n) { num(t); num(n); } }); else if (ArrayBuffer.isView(v) && v.length === N) raw(v, s.n); else walk(v); } // organisms: only the slots in use, so the size of the arrays may change, and so may the number of species
  num(s.r()); return h.digest('hex').slice(0, 10);
}
if (!isMainThread) {
  const { tree, jobs, keys: K } = workerData, at = f => import(pathToFileURL(path.join(tree, f)).href), { Sim } = await at('src/sim.js'), { SY, SYN } = await at('src/data.js'), bot = await at('tools/bot.mjs');
  const miss = new Set(); let out = null; const step = Sim.prototype.step, look = s => { for (const k in s) if (!SKIP.has(k) && typeof s[k] !== 'function' && !K.includes(k)) miss.add(k); out.push(digest(s, K)); }; Sim.prototype.step = function () { step.call(this); if (this.tick % EVERY === 0) look(this); };
  const fill = (s, n, T) => { let g = 0; while (s.alive < n && g++ < 9000) { const p = s.r.pick(s.w.open); if (s.spawn(s.r.pick(T), p.x * 4, p.y * 4) < 0) break; } };
  for (const c of jobs) {
    out = []; let info = '';
    if (c.k === 'play') { const q = bot.play(c.seed, c.start); info = `${q.won ? 'won' : 'died'} in layer ${q.level + 1}, tick ${q.tick}`; }
    else {
      const s = new Sim(c.seed); s.run.level = c.lv; let st = {}, deaths = 0;
      if (c.k === 'bot') { for (const k of ['cnido', 'spiro', 'vibrio', 'kappa', 'bdello', 'sulfur', 'aerobe', 'cyano', 'hypha', 'rhizo'].slice(0, 4 + c.lv + c.seed % 3)) s.addCell(k); s.startLevel(); for (let i = 0; i < c.n; i++) { if (s.tick % 2 === 0) bot.drive(s, st); s.step(); s.events.length = 0; while (s.pending && !s.over) { s.pending--; s.take(bot.choose(s.draft(), s, s.r)); } if (s.done && s.exitT > 5 && s.run.level < 4) s.nextLevel(); } info = s.over ? 'died' : 'alive'; }
      else if (c.k === 'swarm') { for (const k of ['cnido', 'spiro', 'vibrio', 'kappa', 'bdello', 'aerobe', 'cyano', 'hypha']) for (let i = 0; i < 3; i++) s.addCell(k); s.startLevel(); s.god = true; for (let i = 0; i < c.n; i++) { fill(s, 6000, [1, 1, 1, 2, 3]); s.in.x = Math.sign(Math.sin(i * .03)); s.in.y = Math.sign(Math.sin(i * .019)); s.step(); s.events.length = 0; s.pending = 0; s.done = false; } info = s.alive + ' alive'; }
      else { s.run.without = { sym: [], syn: [] }; for (const k of SY) { s.run.lv[k] = 5; for (let i = 0; i < 2; i++) s.addCell(k); } for (const k in SYN) s.run.syn.add(k); for (const k of ['jet', 'membrane', 'slime']) s.run.mut[k] = 3; s.startLevel(); s.god = true; for (let i = 0; i < c.n; i++) { fill(s, i < 300 ? 1500 : 5000, [1, 1, 1, 2, 3, 26]); s.s.en = s.s.store; s.s.sug = 20; s.s.ox = 10; s.in.x = Math.sign(Math.sin(i * .05)); s.in.y = Math.sign(Math.cos(i * .05)); s.in.dash = i % 80 === 0; s.step(); s.events.length = 0; s.pending = 0; s.done = false; } info = s.run.kills + ' kills'; }
    }
    parentPort.postMessage({ name: name(c), out, info, miss: [...miss] });
  }
} else {
  const [mode, dir] = process.argv.slice(2), tree = path.resolve(dir || path.join(here, '../..')); if (!['record', 'check'].includes(mode)) { console.log('record or check?'); process.exit(2); }
  const old = mode === 'check' ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : null, only = process.env.REF_ONLY || '', jobs = SCENES.filter(c => name(c).includes(only)), W = Math.min(jobs.length, +process.env.REF_W || 4), R = {}; let bad = 0; const t0 = Date.now();
  // the names of the state: what a new sim has, and what appears later. An unknown name stops a recording; in a check it is only something new (a cache, a buffer)
  let keys = old?.keys; if (!keys) { const { Sim } = await import(pathToFileURL(path.join(tree, 'src/sim.js')).href), s = new Sim(1); s.startLevel(); s.step(); keys = [...new Set([...Object.keys(s).filter(k => !SKIP.has(k) && typeof s[k] !== 'function'), 'god', 'reach_', 'unseal', 'hurtBy', 'regrowGap'])].sort(); }
  await Promise.all(Array.from({ length: W }, (_, w) => new Promise((ok, no) => new Worker(fileURLToPath(import.meta.url), { workerData: { tree, keys, jobs: jobs.filter((_, i) => i % W === w) } }).on('message', m => {
    if (m.miss.length) { console.log(m.name + ' has state that is not in the checksum: ' + m.miss); if (!old) bad++; }
    R[m.name] = m.out; let note = ''; if (old) { const a = old.scenes[m.name] || [], i = m.out.findIndex((v, i) => v !== a[i]); if (i >= 0 || a.length !== m.out.length) { bad++; note = `   DIFFERS from tick ${((i < 0 ? a.length : i) + 1) * EVERY}`; } else note = '   same'; } console.log(`${m.name}: ${m.out.length} checksums, ${m.info}${note}`); }).on('error', no).on('exit', ok))));
  if (mode === 'record') { if (bad || only) { console.log('not written'); process.exit(1); } let from = 'unknown'; try { from = process.env.REF_FROM || execSync('git rev-parse --short HEAD', { cwd: tree, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* an exported tree has no history */ } fs.writeFileSync(FILE, JSON.stringify({ from, node: process.version, every: EVERY, keys, scenes: Object.fromEntries(SCENES.map(c => [name(c), R[name(c)]])) }, null, 0).replace(/\],"/g, '],\n"')); }
  console.log(`${mode === 'record' ? 'recorded' : bad ? bad + ' scenes DIFFER' : 'all scenes identical to ' + old.from} (${jobs.length} scenes, ${((Date.now() - t0) / 1000).toFixed(0)} s, node ${process.version}, load ${os.loadavg()[0].toFixed(1)})`); process.exitCode = bad ? 1 : 0;
}
