// Does any plate cover the fight? (UX team)   node tools/hud.mjs [ticks=3000] [picture folder]
// Both boss fights, three worlds each, at 1280x800 and 1920x1080: a full body, a wild partner always in reach, energy going low and back, texts coming in.
// Every tick is drawn. Counts frames where a plate overlaps the boss as drawn, its aim lane, your cells or another plate. 
// The boss bar must also keep still: moves (place, width, visible or not) per minute, and warnings or strikes in which it moved.
// First the seal (alone: node tools/hud.mjs seal [picture folder]): five strata, three windows, the whole way from refused to open, and the tide breaking it.
// Fails when a floating plate lies over a plug or your cells, when the words do not follow the plug (sim.seal), or when nothing tells you what to do.
// Exit 1 above 12 a minute for the worm, 6 for the phage, or with any move in a warning.
import { execFile } from 'child_process'; import path from 'path'; import os from 'os'; import fs from 'fs'; import { fileURLToPath } from 'url';
const ONLY = process.argv[2] === 'seal', [N = '3000', pics] = ONLY ? ['0', process.argv[3]] : process.argv.slice(2), here = path.dirname(fileURLToPath(import.meta.url)); let bad = 0;
// Runs shot.mjs for every job, four at a time, and gives the results back in the order of the jobs. A job without a file gets a temporary one.
const shoot = async (jobs, timeout) => { const out = [], left = jobs.map((q, i) => [q, i]); await Promise.all(Array.from({ length: 4 }, async () => { for (let z; (z = left.shift());) { const [q, i] = z, f = q.f || path.join(os.tmpdir(), `hud-${process.pid}-${i}.png`); out[i] = await new Promise(ok => execFile(process.execPath, [path.join(here, 'shot.mjs'), f, q.js, q.w, q.h], { encoding: 'utf8', timeout, maxBuffer: 1e8 }, (e, stdout, stderr) => ok({ stdout, stderr }))); if (!q.f) fs.rmSync(f, { force: true }); } })); return out; };
const page = async (lv, N, stopAt, seed) => {
  const g = window.__game, ui = g.ui, R = g.R, B = ['cyano', 'aerobe', 'cnido', 'vibrio', 'kappa']; await g.bot();
  g.go(lv, Array.from({ length: lv === 4 ? 20 : 15 }, (_, i) => B[i % 5]), seed); const s = g.G.sim; s.god = true; s.need = () => 1e9; s.owe = () => {}; ui.teach = true; g.save.tut = { swim: 1, eat: 1 };
  if (!s.boss) s.spawnBoss(); s.addWild(s.s.x + 20, s.s.y, 'spiro'); const w = s.wild[s.wild.length - 1];
  let now = [], who = ''; const wrap = (k, f) => { const o = ui[k].bind(ui); ui[k] = (...a) => f(o, a); };
  for (const k of ['caption', 'depth', 'edges', 'beside', 'names', 'plead']) if (ui[k]) wrap(k, (o, a) => { const p = who; who = k; const n = ui.put.length, r = o(...a); if (k === 'edges') for (const q of ui.put.slice(n)) now.push({ ...q, who: 'edge marker' }); who = p; return r; });
  const small = ui.flow.small.bind(ui.flow); ui.flow.small = (...a) => { who = 'energy panel'; const r = small(...a); who = ''; return r; };
  wrap('plate', (o, a) => { const [x, y, w, h] = a; now.push({ x: Math.round(x), y: Math.round(y), w, h, who: who || (y < 10 || h === 18 ? 'fixed corner' : 'on body') }); return o(...a); });
  wrap('tag', (o, a) => { const r = o(...a); if (who !== 'edges') now.push({ ...r, who: who === 'energy panel' ? 'energy note' : who === 'depth' ? 'tide tag' : who || 'on body' }); return r; });
  const over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, FIX = ['fixed corner', 'energy panel', 'depth ruler'], out = {}, seen = {}; let floating = 0, any = 0, moves = 0, warns = 0, shaken = 0, inW = 0, wm = 0, tall = 0, bar0 = null, side = 0, side0 = null, hop = 0, hop0 = null, crit = {}, trade = 0, swap = 0, low = 0, hint = 0, warned = 0;
  g.G.sync = 1;
  for (let i = 0; i < N; i++) {
    if (!s.boss) s.spawnBoss(); const T = s.boss; if (T.k === 'titan' && s.s.y - T.y > 240) { T.x = s.s.x; T.y = s.s.y - 118; } // it starts at the top of the world: bring it to you
    s.boss.hp = s.boss.max * (i < N / 2 ? .8 : .4); s.pending = 0; s.run.bio = 0; s.tide = i % 1500 < 700 ? Math.max(s.tide, s.s.y + 300) : s.s.y + 185; // now and then the tide drives you up into open water
    s.s.en = i % 600 < 300 ? 0 : 60; const full = i % 900 < 600;
    if (!s.wild.includes(w)) s.wild.push(w); const c = s.s.cells.reduce((a, q) => q.x > a.x ? q : a); w.x = c.x + c.r + 6; w.y = c.y; w.t = Math.min(w.t, 20); w.left = 0; const c1 = s.s.cells[1]; if (full) { s.s.cells.forEach((q, k) => { if (k && !q.sym) q.sym = 'cnido'; }); } else c1.sym = null;
    if (i % 500 === 120) s.ev('shock', s.s.x, s.s.y, 'aerobe'); if (i % 700 === 300) { g.save.acts = []; s.ev('ignite', s.s.x, s.s.y); }
    now = []; g.step(); ui.tick(s, g.G.state); if (g.G.state !== 'play') return JSON.stringify({ err: g.G.state }); g.draw(); const b = s.boss; if (!b) continue;
    now.push({ x: R.w - 18, y: 8, w: 14, h: Math.min(150, R.h - 96) + 20, who: 'depth ruler' }); const at = (x, y, w, h) => ({ x: x - R.cx, y: y - R.cy, w, h }), open = b.vul > 1 ? 56 : 48;
    const boss = b.k === 'titan' ? [at(b.x - 27, b.y - 57, 54, 68), at(b.x - open, b.y + 6, open * 2, 30)] : b.segs.map(m => at(s.x[m] - s.sz[m], s.y[m] - s.sz[m], s.sz[m] * 2, s.sz[m] * 2));
    const lane = b.k === 'titan' ? (['aim', 'stab'].includes(b.st) ? [at(b.x - 7, b.y + 36, 15, 154)] : []) : ['sense', 'lunge'].includes(b.st) ? Array.from({ length: 24 }, (_, k) => at(b.x + Math.cos(b.a) * (14 + k * 10) - 7, b.y + Math.sin(b.a) * (14 + k * 10) - 7, 14, 14)) : [];
    const you = s.s.cells.map(c => at(c.x - c.r, c.y - c.r, c.r * 2, c.r * 2)), hits = new Set();
    for (const [k, p] of now.entries()) { for (const [n, L] of [['boss', boss], ['lane', lane], ['you', you]]) if (L.some(q => over(p, q))) hits.add(p.who + ' > ' + n); for (const q of now.slice(k + 1)) if (over(p, q) && !(p.who === q.who && p.x === q.x && p.y === q.y)) hits.add(p.who + ' > ' + q.who); }
    if (s.trade) { trade++; if (now.some(p => p.who === 'beside' || p.who === 'plead')) hint++; if (s.trade.full) swap++; } if (s.s.low) { low++; if (ui.warn) warned++; }
    const W = ['sense', 'lunge', 'aim', 'stab'].includes(b.st), cap = now.find(p => p.who === 'caption'), bar = !cap ? 'none' : [cap.x, cap.w, cap.y < 10 ? 'top' : 'bottom'].join(), pan = now.find(p => p.who === 'energy panel'), ps = [pan.x < 20, pan.w > 60].join(), tr = now.find(p => p.who === 'plead');
    if (W && !inW) { warns++; wm = 0; } if (bar0 !== null && bar !== bar0 && !(ui.intro > 0)) { moves++; if (W && !wm) { shaken++; wm = 1; } } inW = W; bar0 = ui.intro > 0 ? null : bar; if (side0 !== null && ps !== side0) side++; side0 = ps; if (tr) { const q = tr.x + ',' + tr.y; if (hop0 && hop0 !== q) hop++; hop0 = q; }
    const head = b.k === 'titan' ? [boss[0]] : [at(b.x - 9, b.y - 9, 18, 18)], C = (n, p, L) => { if (p && L.some(q => over(p, q))) crit[n] = (crit[n] || 0) + 1; }; C('bar on head', cap, head); C('bar on you', cap, you); C('exchange on head', tr, head); C('exchange on you', tr, you); C('panel on you', pan, you); C('panel on head', pan, head); C('bar on lane at you', cap, lane.filter(q => you.some(c => Math.hypot(q.x - c.x, q.y - c.y) < 40)));
    let f = 0; for (const h of hits) { out[h] = (out[h] || 0) + 1; seen[h] ??= i; if (!FIX.includes(h.split(' > ')[0]) || !(['boss', 'lane', 'you'].includes(h.split(' > ')[1]) || FIX.includes(h.split(' > ')[1]))) f = 1; } if (hits.size) any++; floating += f;
    if (i === stopAt) break;
  }
  g.G.sync = 0; g.G.hold = true; return JSON.stringify({ frames: N, moves, warns, shaken, side, hop, crit, floating, any, trade, swap, hint, low, warned, out, seen });
};
const seal = async (lv, forced) => {
  const g = window.__game, ui = g.ui, R = g.R, K = ['cnido', 'spiro', 'aerobe', 'cyano', 'vibrio']; g.go(lv, K.slice(0, 3), 7); const s = g.G.sim, p = s.seal.at[0]; s.god = true; s.need = () => 1e9; s.owe = () => {}; ui.teach = ui.log = true; g.save.tut = { swim: 1, eat: 1 };
  const dx = p.x - s.s.x, dy = p.bot + 70 - s.s.y; for (const c of s.s.cells) { c.x += dx; c.y += dy; } s.s.x += dx; s.s.y += dy; g.view.snap(s); let up = 1; g.G.bot = q => { q.in.x = Math.max(-1, Math.min(1, (p.x - q.s.x) / 20)); q.in.y = -up; q.in.dash = false; };
  let now = [], words = [], who = ''; for (const k of ['caption', 'depth', 'edges', 'seals', 'names', 'beside']) { const o = ui[k].bind(ui); ui[k] = (...a) => { const w = who; who ||= k; const r = o(...a); who = w; return r; }; }
  const small = ui.flow.small.bind(ui.flow); ui.flow.small = (...a) => { who = 'panel'; small(...a); who = ''; }; const pl = ui.plate.bind(ui), tg = ui.tag.bind(ui), tx = ui.text.bind(ui);
  ui.plate = (x, y, w, h, c) => { now.push({ x, y, w, h, who: who || (y < 10 || h === 18 ? 'corner' : 'on body') }); return pl(x, y, w, h, c); }; ui.tag = (...a) => { const r = tg(...a); now.push({ ...r, who: who || 'on body' }); return r; }; ui.text = (t, ...a) => { words.push(String(t)); return tx(t, ...a); };
  const over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, bad = {}, path = [], said = new Set(), note = k => { bad[k] = (bad[k] || 0) + 1; }; let last = '', mute = 0, n = 0; g.G.sync = 1;
  for (let i = 0; i < 900; i++) {
    if (i === 200 && forced) { s.boss = null; s.bossDone = true; s.tide = 100; } if (i === 203 && forced) s.tide = 4000; if (i === 200 && !forced) while (s.s.cells.length < s.st.need) s.addCell(K[s.s.cells.length % 5]); if (s.boss && i > 200) { if (i < 420) { s.boss.x = p.x > 600 ? 120 : 1000; s.boss.y = 1200; } else { s.boss = null; s.bossDone = true; } }
    if (i === 100 && s.st.boss) s.spawnBoss(); if (s.boss && i < 200) { s.boss.x = p.x > 600 ? 120 : 1000; s.boss.y = 1200; }
    s.pending = 0; s.run.bio = 0; s.s.en = 60; now = []; words = []; g.step(); ui.tick(s, g.G.state); if (g.G.state !== 'play' || s.done) break; g.draw(); n++;
    const st = s.seal.at.map((q, i) => ui.plugAt(s, i)), a = s.seal.at[0], all = words.join(' / '), plugs = s.seal.at.filter(q => q.st === 'shut').map(q => ({ x: q.x - q.hw - R.cx, y: q.top - R.cy, w: q.hw * 2, h: q.bot - q.top })), you = s.s.cells.map(c => ({ x: c.x - c.r - R.cx, y: c.y - c.r - R.cy, w: c.r * 2, h: c.r * 2 }));
    if (st[0] !== last) { path.push(st[0]); last = st[0]; mute = 0; } for (const w of words) if (/open|shut|small|Push|ENOUGH|sealed|SEAL|more cell|Shut/.test(w)) said.add(st[0] + ': ' + w);
    if (/\bopen|OPEN/.test(all) && !st.includes('open') && !st.includes('breaking')) note('says open while ' + st[0]); if (/shut|SHUT|Too small/.test(all) && !st.includes('shut') && !st.includes('held')) note('says shut while ' + st[0]);
    if (s.boss && /more cell|Too small/.test(all)) note('counts cells while the boss lives');
    if (['shut', 'held', 'ripe'].includes(st[0]) && a.bot - R.cy > 8 && !/more cell|holds it shut|Shut until|Push up/.test(all)) { if (++mute > 30) note('no words at a ' + st[0] + ' plug'); } else mute = 0;
    for (const q of now) if (!['panel', 'depth', 'corner'].includes(q.who)) { if (plugs.some(z => over(z, q))) note(q.who + ' over the plug'); if (you.some(z => over(z, q))) note(q.who + ' over you'); }
  }
  g.G.sync = 0; g.G.hold = true; return JSON.stringify({ n, path, bad, said: [...said] });
};
const seals = [[1280, 800], [800, 500], [1920, 1080]].flatMap(([w, h]) => [0, 1, 2, 3, 4].flatMap(lv => [0, 1].map(forced => ({ w, h, lv, forced, f: ONLY && pics && path.join(pics, `seal-${lv}_${w}_${forced}.png`), js: `return (${seal})(${lv},${forced})` }))));
for (const [i, r] of (await shoot(seals, 120000)).entries()) { const { w, h, lv, forced } = seals[i];
  let o; try { o = JSON.parse(r.stdout.trim().split('\n')[0]); } catch { console.log('seal', lv, w, 'no result:', r.stdout.slice(0, 500), r.stderr.slice(0, 300)); bad = 1; continue; } const B = Object.entries(o.bad), want = forced ? 'open' : 'ripe'; if (B.length || !o.path.includes(want) || !o.path.includes('open')) bad = 1;
  console.log(`seal ${['vent', 'mat', 'sediment', 'soil', 'leaf'][lv]} ${w}x${h}${forced ? ' tide' : ''}: ${o.path.join(' > ')}, ${o.n} frames, ${B.length ? B.map(([k, v]) => `${k} ${v}`).join(', ') : 'clean'}`); if (w === 1280 && ONLY) console.log('   ' + o.said.join('\n   '));
}
if (ONLY) process.exit(bad);
const fights = [[1280, 800], [1920, 1080]].flatMap(([w, h]) => [['worm', 2], ['phage', 4]].flatMap(([n, lv]) => [23, 7, 5].flatMap(seed => (pics ? [-1, 250, 1250, 2100, 2420] : [-1]).map(at => ({ w, h, n, seed, at, f: at < 0 ? '' : path.join(pics, `${n}_${w}_${seed}_${at}.png`), js: `return (${page})(${lv},${+N},${at},${seed})` })))));
for (const [i, r] of (await shoot(fights, 240000)).entries()) { const { w, h, n, seed, at } = fights[i], t = r.stdout.trim(); if (at >= 0) continue;
  let o; try { o = JSON.parse(t.split('\n')[0]); } catch { console.log(n, w, seed, 'no result:', t.slice(0, 600), r.stderr.slice(0, 300)); bad = 1; continue; }
  const pm = v => (v * 3600 / o.frames).toFixed(1); if (o.err || o.shaken || pm(o.moves) > (n === 'worm' ? 12 : 6)) bad = 1; if (!o.err) console.log(`${n} ${w}x${h} seed ${seed}: bar moves ${pm(o.moves)}/min, warnings with a move ${o.shaken}/${o.warns}, panel ${pm(o.side)}/min, exchange line ${pm(o.hop)}/min, frames ${JSON.stringify(o.crit)}`); console.log(`${n} ${w}x${h} seed ${seed}: ${o.err || `floating plate over something ${o.floating}/${o.frames} frames, any plate ${o.any}. Partner in reach ${o.trade} (body full ${o.swap}), hint shown ${o.hint}. Low energy ${o.low}, warned ${o.warned}`}`); for (const k in o.out || {}) console.log(`   ${String(o.out[k]).padStart(5)}  ${k}  (first ${o.seen[k]})`); if (t.includes('\n')) console.log(t.split('\n').slice(1).join('\n'));
}
process.exit(bad);
