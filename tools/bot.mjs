// Headless playtester (Systems team).
//   node tools/bot.mjs [runs=6] [starter] [pick=smart|random|nomaker] [from=0]   node tools/bot.mjs stress   node tools/bot.mjs replay
// nomaker is the smart bot in a world without producers. It should win under 15%: if it does not, feeding has stopped mattering.
// The bot sees what a player sees, decides 3 times a second, and reacts to a telegraph after about a quarter second.
import { Sim, FW, FH, FN, TW, BAL } from '../src/sim.js'; import { M, MT, OWN, PREY, HELPS, THREAT, STILL, BOSSY, SY, SYN, SYM } from '../src/data.js'; import * as GEN from '../src/gen.js'; import { rng } from '../src/px.js';
const { hypot, sin, cos, sqrt, abs, min, max } = Math, LAG = 15, SEAL = GEN.SEAL ?? 11, BIND = GEN.BIND ?? 12, away = new Int32Array(FN), way = new Int32Array(FN), cost = new Uint8Array(FN), buckets = Array.from({ length: 8 }, () => []), FAR = 1e6;
if (globalThis.process?.env?.BOT_BAL) { const o = JSON.parse(process.env.BOT_BAL); if (o.need) { const { STRATA } = await import('../src/data.js'); o.need.forEach((v, i) => STRATA[i].need = v); delete o.need; } Object.assign(BAL, o); }
// Paths for a body 4 tiles wide: soft ground costs digging time, roots cost a lot, rock and shell are closed.
function survey(s) { const g = s.g; for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { let c = 1; if (x && y) for (let j = -2; j < 2; j++) for (let i = -2; i < 2; i++) { const t = g[(y * 2 + j) * TW + x * 2 + i]; if (t === 1 || t === 7 || t === SEAL || t === BIND) { c = 0; j = 2; break; } if (t === 6) c = 7; else if ((t === 2 || t === 4) && c < 3) c = 3; } else c = 0; cost[y * FW + x] = c; } }
const node = (s, o) => { const X = min(FW - 2, max(1, Math.round(o.x / 8))), Y = min(FH - 2, max(1, Math.round(o.y / 8))), c = Y * FW + X; if (cost[c]) return c; for (const R of [1, 2, 3]) for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const m = c + j * FW + i; if (m > 0 && m < FN && cost[m]) return m; } return c; };
function field(s, out, o) { out.fill(FAR); const c0 = node(s, o); out[c0] = 0; for (const b of buckets) b.length = 0; buckets[0].push(c0); let left = 1; for (let d = 0; left > 0; d++) { const B = buckets[d & 7]; for (let k = 0; k < B.length; k++) { const c = B[k]; left--; if (out[c] !== d) continue; for (const q of [1, -1, FW, -FW]) { const m = c + q; if (m < 0 || m >= FN || !cost[m]) continue; const v = d + cost[m]; if (v < out[m]) { out[m] = v; buckets[v & 7].push(m); left++; } } } B.length = 0; } }
// How far some animals reach beyond their body, and the helpers worth a detour (id: value).
const REACH = { [M.lacry]: 80, [M.philod]: 70, [M.hydra]: 50, [M.foram]: 40, [M.milnes]: 30, [M.noose]: 16, [M.kino]: 24 }, WARM = { [M.asgard]: 5, [M.elysia]: 3 };
const MAKER = ['sulfur', 'aerobe', 'cyano'], ARMS = ['cnido', 'spiro', 'vibrio', 'kappa', 'bdello', 'hypha'];
export function drive(s, st) {
  const p = s.s, I = s.in; if (st.sim !== s || st.lv !== s.run.level) { for (const k in st) delete st[k]; st.sim = s; st.lv = s.run.level; st.t = 0; st.r = rng(s.seed * 7 + s.run.level); st.bad = new Set(); } st.t++;
  const r = st.r, n = p.cells.length, body = 10 + sqrt(n) * 6; I.film = false; I.swap = false;
  // ---- where to go: gate, wild partner, food, always clear of the tide
  if (st.t % 10 === 1) {
    let g = null, best = 0; survey(s); field(s, away, p); const at = o => away[node(s, o)] * 8, ok = o => o.y < s.tide - 70 && at(o) < 1600;
    if (s.gate && (s.ready || s.forced)) g = s.exits.map(e => [e, at(e)]).sort((a, b) => a[1] - b[1])[0][0];
    else {
      const vac = !!s.vacant(), guests = p.cells.filter(c => c.sym).length, arms = p.cells.filter(c => ARMS.includes(c.sym)).length;
      for (const o of s.wild) if (vac && !o.left && !st.bad.has(o) && ok(o)) { const feed = WATER[s.run.level].includes(o.k) && !p.cells.some(c => c.sym === o.k), v = (feed ? 12 : ARMS.includes(o.k) || arms > guests * .4 ? 9 : 5) / (60 + at(o)); if (at(o) < 520 && v > best) { best = v; g = o; } }
      const bossy = s.boss, seek = bossy && s.boss.vul > 1 ? s.boss : null; if (seek) { g = seek; best = 9; }
      const see = 380; for (const m of s.morsels) if (abs(m.x - p.x) < see && abs(m.y - p.y) < see && ok(m)) { const v = (.5 + m.b) / (50 + at(m)); if (v > best) { best = v; g = m; } }
      for (let i = 0; i < s.n; i++) if (s.on[i] && (PREY[s.ty[i]] || s.ty[i] === M.cyst || (WARM[s.ty[i]] && !s.va[i]))) { const x = s.x[i], y = s.y[i]; if (abs(x - p.x) > see || abs(y - p.y) > see || y > s.tide - 70) continue; const d = at({ x, y }), v = (s.ty[i] === M.cyst ? n > 5 ? 5 : 0 : WARM[s.ty[i]] || (s.ty[i] >= OWN ? min(4, MT[s.ty[i]].bio * .5) : 1.1)) * (y < p.y ? 1.15 : 1) / (50 + d); if (d < 1600 && v > best) { best = v; g = { x, y }; } }
      if (s.event?.k === 'bloom' && ok(s.event)) g = s.event;
      if (s.tide - p.y < 200 || (!g && st.t > 60)) { const e = s.exits.reduce((a, b) => at(a) < at(b) ? a : b); if (p.y > 170 || s.gate) g = e; }
    }
    st.g = g; if (g) field(s, way, g);
  }
  let gx = 0, gy = 0; if (st.g) { const c = node(s, p), d0 = way[c]; if (d0 < 3 || d0 >= FAR) { gx = st.g.x - p.x; gy = st.g.y - p.y; } else { let m = c; for (let q = 0; q < 3; q++) { let b = way[m], to = m; for (const e of [1, -1, FW, -FW, FW + 1, FW - 1, -FW + 1, -FW - 1]) if (m + e > 0 && m + e < FN && way[m + e] < b) { b = way[m + e]; to = m + e; } m = to; } gx = (m % FW) * 8 - p.x; gy = Math.floor(m / FW) * 8 - p.y; } const m = hypot(gx, gy) || 1; gx /= m; gy /= m; }
  // the seal: swim up under the way out and press until it breaks, then through
  const door = s.gate ? s.exits.reduce((a, b) => abs(a.x - p.x) < abs(b.x - p.x) ? a : b) : null, up = door && abs(door.x - p.x) < 60 && p.y < 190; if (up) { gx = max(-1, min(1, (door.x - p.x) / 12)); gy = -1; }
  if (s.trade && !s.trade.left && s.vacant()) { gx *= .15; gy *= .15; } // hold still while a partner decides
  // ---- danger: keep big things at arm's length, brush off small ones when healthy
  let ax = 0, ay = 0, small = 0, big = 0; const R = 46 + body, hpf = p.cells.reduce((a, c) => a + c.hp / c.max, 0) / n, fear = hpf < .55 ? 2 : 1;
  s.near(p.x, p.y, R, (i, dx, dy) => { const t = s.ty[i]; if (!THREAT[t] || t === M.cyst || BOSSY[t] || s.stun[i] > s.tick) return; const d = hypot(dx, dy) || 1, heavy = MT[t].r > 4 || s.inf[i] > 0 && s.inf[i] < 60, w = heavy ? 1.5 : .16 * fear; if (heavy) big++; else small++; ax -= dx / d * w * (1 - d / (R + 20)); ay -= dy / d * w * (1 - d / (R + 20)); });
  for (const i of s.reach_ || []) if (s.on[i]) { const far = REACH[s.ty[i]] + body + 20, d = hypot(s.x[i] - p.x, s.y[i] - p.y) || 1; if (REACH[s.ty[i]] && d < far) { big++; ax -= (s.x[i] - p.x) / d * 1.1 * (1 - d / (far + 20)); ay -= (s.y[i] - p.y) / d * 1.1 * (1 - d / (far + 20)); } }
  if (st.t % 10 === 1) { s.reach_ = []; for (let i = 0; i < s.n; i++) if (s.on[i] && REACH[s.ty[i]] && abs(s.x[i] - p.x) < 260 && abs(s.y[i] - p.y) < 260) s.reach_.push(i); }
  for (const q of s.shots) { const dx = q.x - p.x, dy = q.y - p.y, d = hypot(dx, dy); if (d < 60 + body && dx * q.vx + dy * q.vy < 0) { const side = dx * q.vy - dy * q.vx > 0 ? 1 : -1; ax += -q.vy * side * .5; ay += q.vx * side * .5; } }
  const am = hypot(ax, ay), cap = small + big > 5 ? 1.5 : 1; if (am > cap) { ax *= cap / am; ay *= cap / am; }
  const b = s.boss; if (b) {
    const dx = p.x - b.x, dy = p.y - b.y, d = hypot(dx, dy) || 1;
    if (b.k === 'worm') { if ((b.st === 'sense' && b.stT > LAG) || b.st === 'lunge') { const side = dx * -sin(b.a) + dy * cos(b.a) > 0 ? 1 : -1; ax = -sin(b.a) * side * 2.4; ay = cos(b.a) * side * 2.4; if (b.st === 'sense' && b.stT > 48 && d < 200) I.dash = true; if (b.st === 'sense' && p.en > p.store * .4) I.film = false; } else if (b.st === 'hunt') { if (d < 130 + body) { ax += dx / d * 2.2; ay += dy / d * 2.2; } } else if (d < 45 + body) { ax += dx / d * 1.5; ay += dy / d * 1.5; }
      for (let i = 3; i < b.segs.length; i += 3) { const ex = p.x - s.x[b.segs[i]], ey = p.y - s.y[b.segs[i]], e = hypot(ex, ey) || 1; if (e < 26 + body) { ax += ex / e; ay += ey / e; } } }
    else { if (((b.st === 'aim' && b.stT > LAG) || b.st === 'stab') && abs(dx) < 50 + body) { const wall = p.x < 120 ? 1 : p.x > 1090 ? -1 : 0; ax = (wall || (dx > 0 ? 1 : -1)) * 3; ay = 0; if (b.st === 'aim' && b.tel > .75) I.dash = true; } else if (d < 60 + body) { ax += dx / d * 1.6; ay += dy / d * 1.6; } }
  }
  if (up && !(s.boss)) { ax *= .25; ay *= .25; } I.x = gx + ax; I.y = gy + ay; if ((small > 14 || big > 1) && p.en > p.store * .35 && r() < .06) I.dash = true;
  if (small > 9 && hpf < .7 && p.en > p.store * .6 && !s.trade) I.film = true;
  // ---- guests: swap a dormant one for a better offer
  if (s.trade && !s.vacant() && s.trade.swap && !st.bad.has(s.trade)) { const out = s.trade.swap, F = s.flux[out]; if (F.idle > 0 && s.trade.k !== out && !(WATER[s.run.level].includes(out) && s.count(out) < 2)) { I.swap = true; I.x *= .2; I.y *= .2; } else st.bad.add(s.trade); }
  // ---- not getting anywhere: wriggle loose
  if (st.t % 60 === 0) { if (st.lx !== undefined && hypot(p.x - st.lx, p.y - st.ly) < 14 && !s.trade) { st.jig = 34; st.ja = r() * 6.28; if (st.g && s.wild.includes(st.g)) st.bad.add(st.g); } st.lx = p.x; st.ly = p.y; } if (st.jig > 0) { st.jig--; I.x = cos(st.ja + st.jig * .05); I.y = sin(st.ja + st.jig * .05); if (st.jig === 20) I.dash = true; }
}
// A sensible player: a producer that runs in this water first, about one producer to two defenders, then pairs and syntrophies.
const WATER = [['sulfur'], ['cyano', 'aerobe'], ['cyano', 'aerobe'], ['cyano', 'aerobe'], ['cyano', 'aerobe']];
export function choose(cs, s, r) {
  const g = s.s.cells.filter(c => c.sym), mk = g.filter(c => MAKER.includes(c.sym)).length / (g.length || 1), hungry = s.s.low || s.s.en < s.s.store * .35, runs = g.some(c => MAKER.includes(c.sym) && !c.dorm && s.flux[c.sym].rate > .2), here = WATER[s.run.level];
  const val = c => {
    let v = r() * 1.6; if (c.type === 'syntrophy') return v + 2.6; if (c.type === 'mutation') return v + ({ mut_ferment: s.has('aerobe') ? 1.5 : 2.4, mut_membrane: 2.2, mut_express: 2 }[c.id] || 1.6) + (s.vacant() ? 0 : .2);
    const maker = MAKER.includes(c.k), F = s.flux[c.k]; v += c.type === 'evolve' ? 1.4 + min(3, s.count(c.k)) * .3 : 1.7;
    if (maker) { v += hungry || mk < .28 ? 1.2 : mk > .42 ? -1 : 0; if (here.includes(c.k)) v += runs ? .2 : 1; if (s.count(c.k) >= (s.run.level ? 2 : 1) && !hungry) v -= 1; } else if (hungry) v -= .8;
    if (F.idle) v -= 1.5; for (const k in SYN) { const S = SYN[k]; if (!s.run.without?.syn.includes(k) && ((S.a === c.k && s.has(S.b)) || (S.b === c.k && s.has(S.a)))) v += s.has(c.k) ? .1 : .5; } return v; };
  return cs.map(c => [c, val(c)]).sort((a, b) => b[1] - a[1])[0][0];
}
export function play(seed, start, pick = 'smart') {
  const s = new Sim(seed), r = rng(seed * 31 + 7), t0 = performance.now(), out = { seed, start, pick, rows: [], took: [], offered: [] }; s.s.cells[1].sym = start; s.addCell(null); if (pick === 'nomaker') s.run.without = { sym: [...MAKER], syn: ['loop', 'cable', 'lantern'] }; s.startLevel();
  let st = {}, best = 0, foes = 0, peak = 0, starve = 0, h = 0, at = 0, late = 0; const close = () => { out.rows.push({ id: s.st.id, t: s.lt_ / 60, at: at / 60, peak, avg: late / max(1, s.lt_), cells: s.s.cells.length, starve: starve / s.lt_, forced: s.forced }); peak = starve = at = late = 0; };
  for (;;) {
    if (s.tick % 2 === 0) drive(s, st); const e = s.event?.k; s.step(); if (s.event?.k === 'epidemic' && e !== 'epidemic') h++; s.events.length = 0; peak = max(peak, s.alive); if (s.tick % 60 === 0) { for (const k of SY) best = max(best, s.tier[k]); foes = s.foes; } late += s.alive; if (s.s.en < s.s.store * .15) starve++; if (!at && s.ready) at = s.lt_;
    while (s.pending) { s.pending--; const d = s.draft(), c = pick === 'random' ? d[Math.floor(r() * d.length)] : choose(d, s, r); out.offered.push(...d.map(q => q.id)); out.took.push(c.id); s.take(c); }
    const stuck = s.lt_ > 60 * 60 * 12; if (!s.over && !s.done && !stuck) continue; close(); if (s.over || stuck || s.run.level === 4) { Object.assign(out, { won: !!s.done && !s.over, stuck, level: s.run.level, by: s.run.killer, boss: s.boss ? s.boss.hp / s.boss.max : null, y: s.s.y | 0, tide: s.tide | 0, time: s.run.time / 60, lost: s.run.lost, kills: s.run.kills, end: Object.fromEntries(SY.map(k => [k, s.count(k)])), hosted: [...new Set(s.run.log.filter(l => l.kind === 'host' || l.kind === 'copy').map(l => l.k).concat(start))], syn: [...s.run.syn], mut: { ...s.run.mut }, lv: { ...s.run.lv }, tier: best, combo: [...s.comboSeen], foes, tick: s.tick, sum: s.s.x + s.s.y + s.alive + s.run.total, ms: (performance.now() - t0) / s.tick }); return out; } s.nextLevel();
  }
}
const med = a => { a = [...a].sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; }, pct = (a, b) => b ? (a / b * 100).toFixed(0) + '%' : '-';
export function report(L, full) {
  const n = L.length, w = L.filter(q => q.won), se = 1.96 * sqrt(w.length / n * (1 - w.length / n) / n) * 100, ids = ['vent', 'mat', 'sediment', 'soil', 'leaf'], o = [];
  o.push(`won ${w.length}/${n} = ${pct(w.length, n)} (+-${se.toFixed(0)})   full run ${(med(w.map(q => q.time)) / 60).toFixed(1)}m   stuck ${L.filter(q => q.stuck).length}   deaths before 45s ${L.filter(q => !q.won && q.time < 45).length}`);
  ids.forEach((id, i) => { const R = L.flatMap(q => q.rows.filter(x => x.id === id && (q.rows.indexOf(x) < q.rows.length - 1 || q.won))), D = L.filter(q => !q.won && q.level === i), A = L.flatMap(q => q.rows.filter(x => x.id === id)), by = {}; for (const q of D) by[q.by || 'stuck'] = (by[q.by || 'stuck'] || 0) + 1;
    if (A.length) o.push(`${id.padEnd(9)} clear ${(med(R.map(x => x.t)) / 60).toFixed(1)}m need met ${(med(R.map(x => x.at)) / 60).toFixed(1)}m forced ${R.filter(x => x.forced).length} peak ${med(A.map(x => x.peak))} mean ${med(A.map(x => x.avg)).toFixed(0)} starved ${(med(A.map(x => x.starve)) * 100).toFixed(0)}% died ${D.length} (${pct(D.length, A.length)} of arrivals) at ${(med(D.map(q => q.rows.at(-1).t)) / 60).toFixed(1)}m ${JSON.stringify(by)}`); });
  const st = {}; for (const q of L) { const a = st[q.start] ??= [0, 0, 0]; a[0]++; a[1] += q.won; a[2] += q.level; } o.push('starters  ' + Object.entries(st).map(([k, a]) => `${k} ${pct(a[1], a[0])} (n ${a[0]}, depth ${(a[2] / a[0] + 1).toFixed(2)})`).join('  '));
  if (full) { const tab = (name, keys, has) => { o.push(name + ': share of runs | win rate with | without | depth with | without'); for (const k of keys) { const A = L.filter(q => has(q, k)), B = L.filter(q => !has(q, k)), d = X => X.length ? (X.reduce((a, q) => a + q.level + 1 + q.won, 0) / X.length).toFixed(2) : '-', v = X => pct(X.filter(q => q.won).length, X.length); o.push(`  ${k.padEnd(10)} ${pct(A.length, n).padStart(4)} | ${v(A).padStart(4)} | ${v(B).padStart(4)} | ${d(A)} | ${d(B)}`); } };
    const early = (q, id) => { const i = q.took.slice(0, 8); return i.includes(id); }; tab('first 8 picks: symbiont', SY, (q, k) => early(q, 'rep_' + k) || early(q, 'evo_' + k) || early(q, 'hgt_' + k)); tab('hosted at all', SY, (q, k) => q.hosted.includes(k)); tab('syntrophy', Object.keys(SYN), (q, k) => q.syn.includes(k)); tab('mutation in first 8', [...new Set(L.flatMap(q => q.took.filter(x => x.startsWith('mut_'))))], (q, k) => early(q, k)); }
  return o.join('\n');
}
if (globalThis.process?.argv[1]?.endsWith('bot.mjs')) {
  const [a = '6', b = '', pick = 'smart', from = '0'] = process.argv.slice(2), { Worker, isMainThread, parentPort, workerData } = await import('node:worker_threads');
  if (!isMainThread) { for (const [seed, k] of workerData.jobs) parentPort.postMessage(play(seed, k, workerData.pick)); }
  else if (a === 'stress') {
    const s = new Sim(3); s.run.level = 3; for (const k of ['cnido', 'spiro', 'vibrio', 'kappa', 'bdello', 'aerobe', 'cyano', 'hypha']) for (let i = 0; i < 3; i++) s.addCell(k); s.startLevel(); s.god = true;
    for (const n of [1000, 2500, 4500, 6000, 6900]) { const t = []; for (let k = 0; k < 300; k++) { while (s.alive < n) { const p = s.r.pick(s.w.open), i = s.spawn(s.r.pick([1, 1, 1, 2, 3]), p.x * 4, p.y * 4); if (i < 0) break; } for (let i = 0; i < s.n; i++) s.hp[i] = 1e6; s.s.en = 50; const t0 = performance.now(); s.step(); t.push(performance.now() - t0); } t.sort((x, y) => x - y); console.log(`${s.alive} organisms: median ${t[150].toFixed(2)}ms p99 ${t[296].toFixed(2)}ms`); }
    // the same with every partner at tier 3, all syntrophies, and organisms that die and come back
    const m = new Sim(5); m.run.level = 3; m.run.without = { sym: [], syn: [] }; for (const k of SY) { m.run.lv[k] = 5; for (let i = 0; i < 2; i++) m.addCell(k); } for (const k in SYN) m.run.syn.add(k); for (const k of ['jet', 'membrane', 'slime']) m.run.mut[k] = 3; m.startLevel(); m.god = true; let blows = 0; m.fx = k => { if (k === 'blow') blows++; };
    for (const n of [1500, 3000, 4500, 6000]) { const t = []; blows = 0; let dead = m.run.kills; for (let k = 0; k < 600; k++) { while (m.alive < n) { const p = m.r.pick(m.w.open), near = m.r() < .4, i = m.spawn(m.r.pick([1, 1, 1, 2, 3, 26]), near ? m.s.x + m.r.r(-160, 160) : p.x * 4, near ? m.s.y + m.r.r(-120, 120) : p.y * 4); if (i < 0) break; } m.s.en = m.s.store; m.s.sug = 20; m.s.ox = 10; m.in.x = cos(k * .05); m.in.y = sin(k * .05); m.in.dash = k % 80 === 0; const t0 = performance.now(); m.step(); t.push(performance.now() - t0); m.events.length = 0; m.pending = 0; m.done = false; } t.sort((x, y) => x - y); console.log(`full stacks, ${m.alive} organisms: median ${t[300].toFixed(2)}ms p99 ${t[594].toFixed(2)}ms max ${t[599].toFixed(1)}ms, ${(blows / 10).toFixed(0)} blows and ${((m.run.kills - dead) / 10).toFixed(0)} kills a second`); }
  } else if (a === 'replay') { const A = play(91, 'cnido'), B = play(91, 'cnido'), same = A.tick === B.tick && A.sum === B.sum; console.log(same ? `replay identical over ${A.tick} steps` : 'REPLAY DIFFERS'); process.exitCode = same ? 0 : 1; }
  else {
    const { cpus } = await import('node:os'), jobs = [], ks = b && b !== 'all' ? b.split(',') : ['cnido', 'spiro', 'bdello'], N = +a, W = min(N, +process.env.BOT_W || 8, max(1, cpus().length - 3)), L = []; for (let i = 0; i < N; i++) jobs.push([50 + (+from + i) * 7, ks[i % ks.length]]);
    await Promise.all(Array.from({ length: W }, (_, w) => new Promise((ok, no) => { const W_ = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2), workerData: { pick, jobs: jobs.filter((_, i) => i % W === w) } }); W_.on('message', m => L.push(m)).on('error', no).on('exit', ok); })));
    if (N <= 12) for (const q of L.sort((x, y) => x.seed - y.seed)) console.log(`${q.seed} ${q.start} ${q.won ? 'WON' : q.stuck ? 'STUCK' : 'died'} ${q.rows.map(x => `${x.id} ${(x.t / 60).toFixed(1)}m/${x.cells}c`).join(', ')} ${q.won ? '' : 'by ' + q.by}${q.boss !== null ? ` boss ${(q.boss * 100).toFixed(0)}%` : ''} ${q.ms.toFixed(2)}ms`);
    console.log(report(L, N >= 40)); if (N >= 40) { const S = s => s.sort((a, b) => a - b)[s.length >> 1]; console.log('best tier per run 0..3: ' + [0, 1, 2, 3].map(t => L.filter(q => q.tier === t).length).join(' ') + '   third level in ' + L.filter(q => q.combo.length).length + ' runs   threats at the end of soil and leaf ' + S(L.map(q => q.foes))); } if (L.some(q => q.stuck)) process.exitCode = 1; if (process.env.BOT_JSON) (await import('node:fs')).writeFileSync(process.env.BOT_JSON, JSON.stringify(L));
  }
}
