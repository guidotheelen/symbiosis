// Runs in the page. K.set(name) stages a scene, K.frame() is one 60 Hz frame of the live game.
const K = window.K = {}; let now = 1000; const bot = await import('/tools/bot.mjs'), ALL = ['cnido', 'spiro', 'vibrio', 'kappa', 'bdello', 'sulfur', 'aerobe', 'cyano', 'hypha', 'rhizo'], x3 = l => l.flatMap(k => [k, k, k]);
K.live = false; K.frame = (dt = 16.667) => { const s = g.G.sim; if (K.live) { s.pending = 0; if (K.rich) { s.s.en = s.s.store; s.s.sug = 20; s.s.ox = 10; } if (K.full) K.fill(s, K.full); } now += dt; g.advance(now); };
K.fill = (s, n) => { let q = 0; while (s.alive < n && q++ < 9000) { const p = s.r.pick(s.w.open); if (s.spawn(s.r.pick([1, 1, 1, 2, 3]), p.x * 4, p.y * 4) < 0) break; } };
const go = (lv, syms, run = 600, seed = 7) => { const st = {}; g.G.bot = s => { if (s.tick % 2 === 0) bot.drive(s, st); }; const s = g.go(lv, syms, seed); s.god = true; s.need = () => 1e9; K.live = true; g.ui.teach = g.ui.log = false; g.run(run); g.G.state = 'play'; return s; };
const stack = lv => { const s = go(lv, [], 1); s.run.without = { sym: [], syn: [] }; for (const k of ALL) { s.run.lv[k] = 5; s.addCell(k); s.addCell(k); } for (const k of ['loop', 'cable', 'lantern', 'quorum', 'mixo', 'killer', 'wood']) if (k) s.run.syn.add(k); for (const k of ['jet', 'membrane', 'slime']) s.run.mut[k] = 3; K.rich = true; K.full = 3000; g.run(200); return s; };
K.scenes = {
  vent: () => go(0, ['sulfur', 'spiro', 'vibrio']), mat: () => go(1, ['cyano', 'aerobe', 'spiro', 'bdello']), sediment: () => go(2, ['cyano', 'aerobe', 'spiro', 'kappa', 'hypha']), soil: () => go(3, ['cyano', 'aerobe', 'rhizo', 'bdello', 'hypha', 'vibrio']), leaf: () => go(4, ['cyano', 'aerobe', 'rhizo', 'bdello', 'spiro', 'kappa']),
  worm: () => { const s = go(2, x3(['cyano', 'aerobe', 'spiro', 'cnido']), 200); s.spawnBoss(); s.boss.x = s.s.x + 120; s.boss.y = s.s.y - 60; for (const m of s.boss.segs) { s.x[m] = s.boss.x; s.y[m] = s.boss.y; } g.run(100); },
  wormdies: () => { K.scenes.worm(); g.G.sim.boss.hp = 1; g.G.sim.hit(g.G.sim.boss.segs[0], 99999); },
  phage: () => { const s = go(4, x3(['cyano', 'aerobe', 'spiro', 'cnido']), 200); s.spawnBoss(); s.boss.x = s.s.x; s.boss.y = s.s.y - 118; g.run(100); },
  phagedies: () => { K.scenes.phage(); g.G.sim.boss.hp = 1; g.G.sim.hit(g.G.sim.boss.segs[0], 99999); },
  stack: () => stack(3), stackleaf: () => stack(4), calm: () => { stack(3); g.save.set.flash = 1; }, swarm: () => { go(3, x3(['cnido', 'spiro', 'vibrio', 'bdello', 'aerobe', 'cyano']), 400); K.full = 4000; g.run(60); },
  death: () => { const s = go(1, ['cyano', 'aerobe', 'spiro'], 400); s.god = false; s.s.inv = 0; s.s.cells.length = 4; s.s.cells[0].hp = .001; s.hurt(s.s.cells[0], 999, 'phage', s.s.x + 9, s.s.y); },
  divide: () => { const s = go(1, ['cyano', 'aerobe', 'spiro'], 300); s.bud('cyano'); }, gate: () => { const s = go(0, ALL.slice(0, 9), 100); s.s.cells.forEach(c => { c.x = s.exits[0].x; c.y = s.exits[0].y + 90; }); s.ready = true; g.run(20); },
  title: () => { g.G.it = 60; }, notebook: () => { g.G.it = 200; g.G.state = 'notebook'; g.G.tab = 1; }, partner: () => { g.G.it = 200; g.G.state = 'partner'; }, pause: () => { go(2, ['cyano', 'aerobe']); g.G.state = 'pause'; K.live = false; }, trans: () => { const s = go(0, ALL.slice(0, 5), 100); K.live = false; s.s.cells.forEach(c => { c.hp = c.max; }); s.exit = null; s.done = true; s.exitT = 105; },
};
K.set = async n => { window.__seed?.(4321); K.live = K.rich = false; K.full = 0; g.save.set.flash = 0; await K.scenes[n](); };
