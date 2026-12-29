// ECOLOGY TEAM, round 6: species 36 to 63, and 64 to 71 from round 7. Rows, and one behaviour each. Contract: docs/ROUND6.md. The tools come from fauna.js through micro(K), so the two files do not import each other.
// Like fauna.js: no state in this module (per level state lives in sim.fa), no Math.random, only sim.r. Meals go through sim.eat, which sets the gut.
import { TW, TH, W, SOFT, DET, MAT, SULF, BONE, FILM } from './gen.js'; import { hypot, clamp } from './px.js';
const { max, min, sin, cos, sqrt, abs, PI, atan2 } = Math, TAU = PI * 2, FW = TW >> 1, FN = FW * (TH >> 1);
export const row = (key, n, role, hp, r, sp, dmg, bio, e, o, does, fact) => ({ key, n, [role]: 1, role, hp, r, sp, dmg, bio, e, burst: 0, does, fact, ...o });
export const MICRO = [
  row('chrom', 'Allochromatium vinosum', 'prey', 2, 3.5, .8, 0, 1.4, 2, { burst: 2 }, 'It turns back at the edge of the sulfide, or of the light.', 'It stores sulfur as bright grains inside its own cell.'),
  row('magneto', 'Magnetospirillum gryphiswaldense', 'helps', 3, 3, .8, 0, .6, 1, {}, 'The whole crowd swims the way to the nearest exit. Follow it.', 'A chain of magnetite crystals turns its whole body like a compass needle.'),
  row('kentro', 'Kentrophoros sp.', 'helps', 60, 8, .22, 0, 9, 8, { still: 1 }, 'Rest beside it and it shares the crop on its back.', 'It has no mouth. It lives off the bacteria it farms on its own back.'),
  row('peran', 'Peranema trichophorum', 'neutral', 26, 7, .45, 0, 5, 6, { eats: ['eugle', 'rod', 'chrom'] }, 'Its stiff whip points at the nearest meal. Follow it to food.', 'Its flagellum points straight ahead, and it rows with the very tip.'),
  row('stentor', 'Stentor coeruleus', 'neutral', 30, 9, 0, 0, 4, 4, { still: 1, eats: ['rod', 'clost', 'eugle', 'param', 'synura'] }, 'Clears small enemies from the water. Cut it and both halves grow back.', 'Cut it up: any piece with some nucleus and skin grows into a whole one.'),
  row('param', 'Paramecium caudatum', 'prey', 14, 6, .85, 0, 5, 6, { breed: 12, eats: ['rod'] }, 'Touched, it fires darts all round. A dash kills it.', 'It breaks free from Dileptus by firing a volley of tiny darts.'),
  row('didin', 'Didinium nasutum', 'neutral', 24, 6, 1.25, 0, 5, 5, { eats: ['param'] }, 'Swallows a Paramecium whole, then splits in two. It ignores you.', 'It swallows a Paramecium bigger than itself, whole.'),
  row('dilep', 'Dileptus margaritifer', 'threat', 60, 9, .42, 9, 13, 11, { still: 1, eats: ['gastro', 'coleps'] }, 'Its trunk lashes in an arc and numbs what it touches. Stay behind it.', 'Its trunk is lined with toxic darts. The mouth sits at the trunk\'s base.'),
  row('blepha', 'Blepharisma japonicum', 'threat', 5, 5, .4, 11, 2.4, 3, { burst: 3, eats: ['blepha', 'rod'] }, 'Harmless while small. One that swallows its kin becomes a giant. Light drives it off.', 'Its red pigment is a poison that works against Dileptus.'),
  row('bacill', 'Bacillaria paxillifer', 'neutral', 90, 10, .12, 0, 8, 8, { still: 1 }, 'A wall that slides out into a spear. Only a dash gets through.', 'Its cells slide along each other and never let go.'),
  row('synura', 'Synura uvella', 'neutral', 8, 11, .35, 0, 2, 2, {}, 'Dash into it and its scales blind your enemies. They stop shots too.', 'Synura makes drinking water smell of cucumber, or of fish.'),
  row('nostoc', 'Nostoc commune', 'helps', 60, 9, 0, 0, 4, 4, { still: 1 }, 'Rest beside it and it feeds you. A blow dries it to a crust. Rest there to wake it.', 'One dried sample came back to life after 87 years.'),
  row('helio', 'Actinosphaerium eichhornii', 'threat', 60, 10, .16, 11, 14, 12, { still: 1, eats: ['gastro', 'coleps'] }, 'What touches a ray sticks and is hauled in. A dash tears you loose.', 'Its rays are sticky. They snap short and haul the catch in.'),
  row('actino', 'Actinobolina vorax', 'threat', 16, 8, .5, 8, 8, 8, { eats: ['eugle', 'philod'] }, 'Bristles, and every tip stings. With its tentacles in, it is harmless.', 'A rotifer that touches one of its tentacles stops dead.'),
  row('coleps', 'Coleps hirtus', 'threat', 5, 4, .5, 4, 1.2, 2, { burst: 2, eats: ['aeolo', 'dilep'] }, 'A pack that comes to the wounded: your enemies, or you.', 'It wears a barrel of chalk plates under its skin.'),
  row('bursa', 'Bursaria truncatella', 'threat', 55, 17, .28, 15, 22, 18, { still: 1, eats: ['param', 'eugle', 'rod', 'synura', 'clost', 'stentor'] }, 'A slow vacuum for you and your enemies. Full, it is harmless and rich.', 'One cell, up to a millimetre long, and it can feel which way is down.'),
  row('aeolo', 'Aeolosoma hemprichi', 'prey', 8, 5, .6, 0, 2.6, 3, { eats: ['rod'] }, 'Touch it and it lets its tail go. The rest swims off and grows again.', 'It copies itself: a chain of worms, head to tail, until it breaks.'),
  row('gastro', 'Chaetonotus sp.', 'prey', 6, 5, .5, 0, 2.2, 2.6, { eats: ['rod'] }, 'Frightened, it grips the ground, then shoots away. Catch it when it lets go.', 'The whole life of a gastrotrich lasts 3 to 21 days.'),
  row('copep', 'Cyclops sp.', 'neutral', 140, 13, 0, 0, 18, 14, { still: 1, eats: ['param', 'eugle', 'synura', 'coleps'] }, 'Jerks through the water and eats what is small. Knock off its egg sacs.', 'Startled, a copepod leaps hundreds of body lengths a second.'),
  row('tubew', 'Lamellibrachia satsuma', 'neutral', 90, 8, 0, 0, 7, 7, { still: 1 }, 'Touch its plume: it snaps back and the jet throws you far.', 'The adult has no mouth and no gut. Bacteria inside it make its food.'),
  row('diffl', 'Difflugia sp.', 'neutral', 20, 9, .16, 0, 6, 6, { still: 1, eats: ['rod'] }, 'Builds a house of what lies around. Break it for the stones.', 'Before it divides, it builds a second house of sand for its daughter.'),
  row('vampy', 'Vampyrellid amoeba', 'threat', 14, 8, .5, 0, 9, 9, { eats: ['nostoc'] }, 'Drinks only what is green, your cyanobacterium too. A dash shakes it off.', 'Some of its kin cut a hole in an algal cell and drink it empty.'),
  row('closte', 'Closterium moniliferum', 'neutral', 24, 9, 0, 0, 3, 7, { still: 1 }, 'Tips end over end and pins small enemies where it lands. A dash breaks it in two.', 'Crystals jitter without end in a small bubble at each of its tips.'),
  row('plana', 'Dugesia sp.', 'neutral', 60, 9, .6, 0, 5, 5, { eats: ['elegans', 'aeolo'] }, 'Hunts worms, not you. Cut it, and two hunters grow.', 'A tiny piece can regrow a whole worm.'),
  row('suct', 'Tokophrya sp.', 'threat', 12, 6, 0, 5, 6, 6, { still: 1, eats: ['param'] }, 'Every tentacle drinks your sugar. Full, it sends out young. Dash loose.', 'It has no mouth: it drinks its prey through its tentacles.'),
  row('collo', 'Collotheca sp.', 'threat', 26, 9, 0, 11, 10, 9, { still: 1, eats: ['param', 'eugle', 'synura', 'rod', 'clost'] }, 'A flower that folds shut over what swims in. Lead your enemies through.', 'Its funnel folds shut over the catch.'),
  row('wmite', 'Arrenurus sp.', 'neutral', 60, 9, 1.1, 0, 9, 8, {}, 'Touch it and it tows you at double speed, where you steer.', 'Its young ride on insects and drink their blood.'),
  row('bryo', 'Plumatella sp.', 'helps', 60, 12, 0, 0, 7, 7, { still: 1, eats: ['rod'] }, 'It clears the water around it, phages too. Destroyed, it leaves seeds that grow again.', 'It leaves hard seeds behind that can lie dormant for years.'),
  // round 7
  row('myxo', 'Myxococcus xanthus', 'threat', 4, 4, .5, 4, 1.4, 2, { burst: 2, eats: ['rod', 'clost', 'chrom', 'pseud'] }, 'Hunts as a pack and kills by touch. Starving, the pack builds a mound of spores. Break it and take one.', 'About 100,000 starving cells crawl together to build one mound of spores.'),
  row('mavir', 'Mavirus', 'helps', 3, 2.5, .35, 0, .3, .4, {}, 'Let it ride along. Each one stops one phage, and makes two more of itself.', 'A virus that attacks a giant virus, and so protects the host they share.'),
  row('mesod', 'Mesodinium rubrum', 'prey', 8, 5, .4, 0, 3, 3, { eats: ['eugle'] }, 'Kill it while it is green: its stolen chloroplasts feed you sugar in light.', 'It steals the chloroplasts of the algae it eats and keeps them working.'),
  row('pseud', 'Pseudomonas aeruginosa', 'neutral', 7, 3.5, .4, 3, 1.6, 2, { burst: 2 }, 'Leave it alone and it leaves you alone. Strike one and all its neighbours strike back.', 'It fires a poisoned spike, mostly back at the cell that stabbed it first.'),
  row('nibbl', 'Nibblerid', 'threat', 7, 4, .85, 5, 1.8, 2.4, { burst: 2, eats: ['param', 'eugle', 'mesod'] }, 'Bites a piece out of anything larger than itself, darts off, and comes back.', 'It eats prey larger than itself by biting pieces off.'),
  row('halte', 'Halteria sp.', 'helps', 12, 5, .5, 0, 2, 2, {}, 'It eats phages and nothing else, and it divides on them. Keep it near.', 'In the lab it grew on nothing but viruses, up to a million a day.'),
  row('eryth', 'Erythropsidinium sp.', 'neutral', 40, 9, .22, 0, 6, 6, {}, 'Its eye follows the nearest hunter. What comes too close, its piston knocks away.', 'One cell with an eye: it has a lens, and something like a retina.'),
  row('thiom', 'Thiomargarita magnifica', 'helps', 140, 9, 0, 0, 8, 8, { still: 1 }, 'It leaks sulfide for whoever rests beside it. A dash knocks off a bud full of food.', 'One bacterium about a centimetre long. You can see it with the naked eye.'),
];
export function micro(K) {
  const { A, N, G, say, mv, steer, turn, off, cell, dashed, rammed, bite, draw, gulp, swallow, stun, calm, shove, rooted, linked, link, wander, face, slope, trail, make, food, foeType, tough, isBoss, still, rare, free, reach } = K;
  // Fed on something of substance: it leaves you alone until that is digested.
  const sated = (s, i, b = 2) => s.gutT[i] > 0 && s.gut[i] > 0 && s.rows[s.gut[i] - 1].bio >= b, light = (s, f) => max(s.lt[f], s.lum[f]), has = (s, j, n) => !!s.on[j] && s.gen[j] === n;
  const ally = (s, i, once) => { if (s.fa[once]) return; s.fa[once] = 1; s.ev('ally', s.x[i], s.y[i], once); };
  // Like sim.hunt, but by smell: the way to prey round corners, up to 26 fields (208 px) long. Of two meals it takes the one nearer to you, so that you see it.
  const PATH = new Int32Array(FN), QUE = new Int32Array(FN), MARK = new Int32Array(FN), BAIT = new Map(); let mark = 0;
  const scent = (s, i, R) => {
    if (s.gutT[i] > 0 && s.meal(i) >= 2) return -1; const W = s.fa.way ||= {}; let j = s.tg[i]; if (j >= 0 && (!s.on[j] || s.gen[j] !== s.tgG[i] || !W[i])) j = s.tg[i] = -1; if ((s.tick + i) % 16) return j;
    const x = s.x[i], y = s.y[i], o = s.fi(x, y); BAIT.clear(); j = -1; s.near(x, y, R, q => { if (q !== i && s.eats(i, q) && !BAIT.has(s.fi(s.x[q], s.y[q]))) BAIT.set(s.fi(s.x[q], s.y[q]), q); }); s.tg[i] = -1; if (!BAIT.size) return -1;
    let best = 1e9, end = -1, a = 0, b = 1, d = 0, stop = 1; mark++; QUE[0] = o; MARK[o] = mark; PATH[o] = -1;
    for (; a < b && d < 27; a++) { if (a === stop) { d++; stop = b; if (d * 8 > best) break; } const c = QUE[a], q = BAIT.get(c); if (q !== undefined) { const v = d * 8 + (s.hid ? 0 : min(300, hypot(s.x[q] - s.s.x, s.y[q] - s.s.y)) * .5); if (v < best) { best = v; end = c; j = q; } } for (const p of [1, -1, FW, -FW]) { const n = c + p; if (n < 0 || n >= FN || MARK[n] === mark || (s.block[n] && !BAIT.has(n)) || (p * p === 1 && (n / FW | 0) !== (c / FW | 0))) continue; MARK[n] = mark; PATH[n] = c; QUE[b++] = n; } }
    if (j < 0) return -1; let n = 0; for (let c = end; c >= 0; c = PATH[c]) QUE[n++] = c; const far = QUE[max(0, n - 3)]; W[i] = n < 4 ? null : [far % FW * 8 + 4, (far / FW | 0) * 8 + 4]; if (!W[i]) W[i] = [s.x[j], s.y[j]]; s.tg[i] = j; s.tgG[i] = s.gen[j]; return j;
  };
  const plain = t => !isBoss(t) && !rare(t) && t !== 5 && t !== A.mite, hold = (c, x, y) => { c.vx = clamp((x - c.x) * .2, -3, 3); c.vy = clamp((y - c.y) * .2, -3, 3); };
  const calm2 = (s, i, st, t) => { const v = s.vb[i]; calm(s, i, st, t); s.vb[i] = v; }; // a new state, same progress
  // On a stalk: the foot at hx,hy, the body L px away from the wall.
  const stem = (s, i, L, sway = .12) => { rooted(s, i); const a = s.an[i] + sin(s.tick * .015 + i) * sway, x = s.hx[i] + cos(a) * L, y = s.hy[i] + sin(a) * L; if (!s.sol(x, y)) { s.x[i] = x; s.y[i] = y; } else if (s.sol(s.x[i], s.y[i])) { s.x[i] = s.hx[i]; s.y[i] = s.hy[i]; } };
  // Swimming until it finds a wall to stand on. Returns true once it has settled.
  function settle(s, i, sp) {
    wander(s, i, 60, sp); mv(s, i); if (!s.on[i]) return false; face(s, i); if (s.tm[i] > 0) return false;
    for (let k = 0; k < 8; k++) { const a = k * PI / 4, c = cos(a), q = sin(a), x = s.x[i], y = s.y[i]; if (y < 100 || !s.sol(x + c * 12, y + q * 12)) continue; let d = 0; while (d < 12 && !s.sol(x + c * (d + 2), y + q * (d + 2))) d += 2; s.hx[i] = x + c * d; s.hy[i] = y + q * d; s.an[i] = a + PI; s.vx[i] = s.vy[i] = 0; return true; }
    return false;
  }
  // Two halves where one was. They close, grow, and are whole again after T ticks.
  function halves(s, i, t, z, st, hp) {
    if (s.cnt[t] > 13) return; say(s, 'f_cut', i); const a = s.an[i];
    for (const q of [1, -1]) { let x = s.x[i] + cos(a) * z * q, y = s.y[i] + sin(a) * z * q; if (s.sol(x, y)) { x = s.x[i]; y = s.y[i]; } const j = make(s, t, x, y, a); if (j < 0) continue; s.sz[j] = z; s.hp[j] = hp; calm(s, j, st, 0); s.vc[j] = q > 0 ? 1 : 2; s.vx[j] = cos(a) * 1.5 * q; s.vy[j] = sin(a) * 1.5 * q; s.pt[j] = s.tick + 30; }
  }
  const heal = (s, i, T, z0, z1) => { s.vb[i] = min(1, s.vb[i] + 1 / T); s.sz[i] = z0 + (z1 - z0) * s.vb[i]; if (s.vb[i] < 1) return false; say(s, 'f_mend', i); s.vc[i] = -1; s.hp[i] = s.maxHp(s.ty[i]); return true; };
  // The way out: distance to the nearest exit for every field cell. Made again once in 10 s, the ground changes.
  function map(s) { const m = s.fa.map; if (m && s.tick - m.t < 600) return m.F; const F = new Int16Array(FN).fill(9999), Q = new Int16Array(FN); for (const e of s.exits) { s.bfs(Q, e.x, e.y); for (let c = 0; c < FN; c++) if (Q[c] < F[c]) F[c] = Q[c]; } s.fa.map = { t: s.tick, F }; return F; }
  // Synura breaks: scales fly, shots vanish, enemies see nothing, six cells swim off.
  function burst(s, i) {
    const x = s.x[i], y = s.y[i], a0 = s.an[i]; say(s, 'f_glass', i); s.fx('glass', x, y, 80); stun(s, x, y, 80, 90); for (let q = s.shots.length - 1; q >= 0; q--) if (hypot(s.shots[q].x - x, s.shots[q].y - y) < 95) s.shots.splice(q, 1);
    s.drop(x, y, 2, 3); s.remove(i); if (s.cnt[A.synura] > 40) return;
    for (let q = 0; q < 6; q++) { const a = a0 + q / 6 * TAU, X = x + cos(a) * 8, Y = y + sin(a) * 8; if (s.sol(X, Y)) continue; const j = make(s, A.synura, X, Y, a); if (j < 0) return; s.va[j] = 1; s.sz[j] = 3.5; s.hp[j] = 2; s.vb[j] = s.r() * .3; s.vx[j] = cos(a) * 2.6; s.vy[j] = sin(a) * 2.6; s.pt[j] = s.tick + 40; }
  }
  // sim.hunt rests while the gut is full; this one looks anyway.
  function hungry(s, i, R) { if (!s.full(i)) return s.hunt(i, R); if ((s.tick + i) % 16) { const j = s.tg[i]; return j >= 0 && has(s, j, s.tgG[i]) ? j : -1; } let b = -1, bd = 1e9; s.near(s.x[i], s.y[i], R, (j, dx, dy) => { if (j === i || !s.eats(i, j)) return; const d = dx * dx + dy * dy; if (d < bd && s.los(s.x[i], s.y[i], s.x[j], s.y[j])) { bd = d; b = j; } }); s.tg[i] = b; if (b >= 0) s.tgG[i] = s.gen[b]; return b; }
  // Worm links: the one behind link e (or -1), and the head of its chain.
  function behind(s, e) { let q = -1; s.near(s.x[e], s.y[e], 18, j => { if (j !== e && s.ty[j] === A.aeolo && s.vc[j] === e && linked(s, j)) { q = j; return false; } }); return q; }
  function lead(s, i) { let e = i; for (let n = 0; n < 8 && linked(s, e); n++) e = s.vc[e]; return e; }

  const STEP = {
    [A.chrom](s, i, k, D) {
      const x = s.x[i], y = s.y[i]; if (cell(s, x, y, 5)) { s.hit(i, 9); return; } const F = s.run.level ? s.lt : s.su, v = F[s.fi(x, y)];
      if ((k + i) % 4 === 0) { const a = F[s.fi(x + cos(s.an[i]) * 14, y + sin(s.an[i]) * 14)]; if (v > .06 && a < v * .6) { s.an[i] += PI + s.r.r(-.7, .7); s.vx[i] *= -.6; s.vy[i] *= -.6; if (s.r() < .12) say(s, 'f_chrom', i); } else if (v <= .06) { slope(s, i, F); s.an[i] = hypot(G.x, G.y) > .002 ? turn(s.an[i], atan2(G.y, G.x), .5) : s.an[i] + s.r.r(-.4, .4); } }
      steer(s, i, cos(s.an[i]), sin(s.an[i]), D.sp, .16); if (mv(s, i)) s.an[i] = atan2(s.vy[i], s.vx[i]) + s.r.r(-.5, .5);
    },
    [A.magneto](s, i, k, D) {
      const F = map(s), o = s.fi(s.x[i], s.y[i]), here = F[o]; if (here < 12) { if (!cell(s, s.x[i], s.y[i], 220)) { s.remove(i); return; } wander(s, i, 30, .4); mv(s, i); return; } // arrived
      if ((k + i) % 6 === 0 && here < 9999) { let b = here, gx = 0, gy = 0; for (let q = -3; q < 4; q++) for (let p = -3; p < 4; p++) { const m = o + q * FW + p; if (m < 0 || m >= FN || s.block[m] || F[m] >= b || !s.los(s.x[i], s.y[i], s.x[i] + p * 8, s.y[i] + q * 8)) continue; b = F[m]; gx = p; gy = q; } if (gx || gy) s.an[i] = turn(s.an[i], atan2(gy, gx), .5); }
      const go = k % 105 < 80 ? D.sp * 1.3 : -.4, w = s.an[i] + sin(k * .2 + i) * .25; s.vx[i] += (cos(w) * go - s.vx[i]) * .2; s.vy[i] += (sin(w) * go - s.vy[i]) * .2; mv(s, i); if (!s.on[i]) return; if (k % 105 === 0 && i % 6 === 0) say(s, 'f_magneto', i); if ((k + i) % 30 === 0 && cell(s, s.x[i], s.y[i], 30)) ally(s, i, 'magneto');
    },
    [A.kentro](s, i, k, D) {
      const x = s.x[i], y = s.y[i], o = cell(s, x, y, 22), lush = s.su[s.fi(x, y)] > .08 ? 4 : 1; if (o && N.d < 8 && rammed(s, i) && !s.on[i]) return;
      if (s.va[i] === 1) { if (!o || dashed(s) || s.vb[i] <= .03) { s.va[i] = 0; return; } s.vx[i] *= .8; s.vy[i] *= .8; mv(s, i, 4); if ((k + i) % 6 === 0) { s.vb[i] = max(0, s.vb[i] - .05); s.drop(x + N.x * .4, y + N.y * .4, .45, .9); } return; }
      s.vb[i] = min(1, s.vb[i] + lush / 2800); if (o && N.d < 16 && !dashed(s) && s.vb[i] > .35) { s.va[i] = 1; say(s, 'f_harvest', i); s.fx('trade', x, y); ally(s, i, 'kentro'); return; }
      if ((k + i) % 120 === 0) { slope(s, i, s.su); s.hx[i] = hypot(G.x, G.y) > .01 ? atan2(G.y, G.x) : s.an[i] + s.r.r(-1, 1); } s.an[i] = turn(s.an[i], s.hx[i], .012); steer(s, i, cos(s.an[i]), sin(s.an[i]), D.sp, .06); if (mv(s, i, 6)) s.hx[i] = s.an[i] + 2;
    },
    [A.peran](s, i, k, D) { // hx, hy: the point it aims at
      const x = s.x[i], y = s.y[i]; if (cell(s, x, y, 5) && rammed(s, i) && !s.on[i]) return; const j = s.hunt(i, 110);
      if (j >= 0) { s.hx[i] = s.x[j]; s.hy[i] = s.y[j]; if (hypot(s.x[j] - x, s.y[j] - y) < 11 + s.sz[j]) { if (s.rows[s.ty[j]].bio >= 2) say(s, 'f_peran', i); swallow(s, i, j); s.vx[i] *= .2; s.vy[i] *= .2; } }
      else if ((k + i) % 24 === 0) { let bd = 170 * 170, X = x + cos(s.an[i]) * 60 + s.r.r(-40, 40), Y = y + sin(s.an[i]) * 60 + s.r.r(-40, 40); for (const q of s.morsels) { const d = (q.x - x) ** 2 + (q.y - y) ** 2; if (d < bd) { bd = d; X = q.x; Y = q.y; } } s.near(x, y, 120, (q, dx, dy) => { const t = s.ty[q]; if ((t && !s.rows[t].prey) || t === A.param) return; const d = dx * dx + dy * dy; if (d < bd && s.los(x, y, s.x[q], s.y[q])) { bd = d; X = s.x[q]; Y = s.y[q]; } }); s.hx[i] = X; s.hy[i] = Y; }
      s.an[i] = turn(s.an[i], atan2(s.hy[i] - y, s.hx[i] - x), .045); steer(s, i, cos(s.an[i]), sin(s.an[i]), j >= 0 ? D.sp * 1.6 : D.sp, .08); if (mv(s, i, 3) && s.on[i] && j < 0) { s.hx[i] = x - cos(s.an[i]) * 60; s.hy[i] = y - sin(s.an[i]) * 60; }
    },
    [A.stentor](s, i, k) { // vc: how often it was disturbed
      const st = s.va[i], o = cell(s, s.x[i], s.y[i], 3); if (o && s.pt[i] <= k && dashed(s)) { rammed(s, i, 99); return; }
      if (st === 3) { wander(s, i, 70, .15); s.vy[i] += .004; mv(s, i, 3); if (s.on[i] && heal(s, i, 700, 4.5, 9)) calm(s, i, 2, 0); return; }
      if (st === 2) { s.vb[i] += (.35 - s.vb[i]) * .1; if (settle(s, i, .75)) { calm(s, i, 0, 0); s.vc[i] = 0; } return; }
      s.vb[i] += ((st ? .15 : 1) - s.vb[i]) * (st ? .4 : .025); stem(s, i, 6 + 22 * s.vb[i]); if (st === 1) { if (s.tm[i] <= 0) { if (s.vc[i] >= 3) calm2(s, i, 2, 420); else calm2(s, i, 0, 0); } return; }
      if (o) { s.vc[i] = max(0, s.vc[i]) + 1; calm2(s, i, 1, 90); say(s, 'f_stentor', i); return; } if ((k + i) % 2400 === 0) s.vc[i] = 0;
      if ((k + i) % 3 === 0) draw(s, i, s.x[i], s.y[i], 95, 1.7, 0, .26, s.an[i]); if ((k + i) % 8 === 0) { const x = s.x[i] + cos(s.an[i]) * 5, y = s.y[i] + sin(s.an[i]) * 5; gulp(s, i, x, y, 9); s.near(x, y, 9, j => { if (s.ty[j] === A.param && s.eat(i, j)) return false; }); }
    },
    [A.param](s, i, k, D) {
      const x = s.x[i], y = s.y[i], o = cell(s, x, y, 5);
      if (o) { if (dashed(s)) { rammed(s, i, 3); if (!s.on[i]) return; } else if (s.pt[i] <= k) {
        s.pt[i] = k + 110; s.fx('dart', x, y, 34); say(s, 'f_dart', i); s.an[i] = atan2(N.y, N.x); calm2(s, i, 1, 24); for (const c of s.s.cells) { const dx = c.x - x, dy = c.y - y, d = hypot(dx, dy) || 1; if (d < 40) { c.vx += dx / d * 3; c.vy += dy / d * 3; } }
        s.near(x, y, 38, j => { if (foeType(s.ty[j])) { s.stun[j] = max(s.stun[j], k + 25); s.hit(j, 4 * tough(s, j), 0, 0, false); } }); if (!s.on[i]) return; } }
      s.vb[i] = (s.vb[i] + .02) % 1; if (s.va[i] === 1) { steer(s, i, -cos(s.an[i]), -sin(s.an[i]), .6, .2); mv(s, i); if (s.tm[i] <= 0 && s.on[i]) { s.va[i] = 0; s.an[i] += s.r.r(.5, 1.5) * (s.r() < .5 ? 1 : -1); } return; }
      const w = s.an[i] + sin(s.vb[i] * TAU) * .4; steer(s, i, cos(w), sin(w), D.sp, .12); if (mv(s, i, 2) && s.on[i]) { calm2(s, i, 1, 30); if (s.r() < .3) say(s, 'f_param', i); return; } if (s.on[i] && (k + i) % 10 === 0) gulp(s, i, x, y, 5, t => t === 0);
    },
    [A.didin](s, i, k, D) { // hx: last saw food at tick, vc + hy: its prey
      const x = s.x[i], y = s.y[i], st = s.va[i]; if (cell(s, x, y, 3) && rammed(s, i, 2) && !s.on[i]) return; if (s.hx[i] > k || s.hx[i] < 1) s.hx[i] = k;
      if (st === 3) { s.vx[i] *= .9; s.vy[i] = min(.15, s.vy[i] + .01); mv(s, i); if (s.on[i] && s.hunt(i, 130) >= 0) { s.hx[i] = k; calm(s, i, 0, 0); } return; }
      if (st === 2) { s.sz[i] = 6 + 5 * s.gutT[i] / max(1, s.gutM[i]); wander(s, i, 60, .3); mv(s, i); if (!s.on[i] || s.gutT[i] > 0) return; s.sz[i] = 6; s.hx[i] = k; calm(s, i, 0, 0); if (s.cnt[A.didin] < 7) { const j = make(s, A.didin, x, y, s.an[i] + PI); if (j >= 0) { s.hx[j] = k; s.vx[j] = -cos(s.an[i]) * 2; s.vy[j] = -sin(s.an[i]) * 2; say(s, 'f_didin', i); } } return; }
      if (st === 1) { const j = s.vc[i]; if (!has(s, j, s.hy[i])) { calm(s, i, 0, 0); return; } s.stun[j] = k + 4; s.vb[i] = 1 - s.tm[i] / 50; const d = 6 + s.sz[j] * (1 - s.vb[i]), X = x + cos(s.an[i]) * d, Y = y + sin(s.an[i]) * d; if (!s.sol(X, Y)) { s.x[j] = X; s.y[j] = Y; } if (s.tm[i] <= 0) { if (s.eat(i, j, 700)) { calm(s, i, 2, 0); s.sz[i] = 11; say(s, 'f_swallow::3', i); } else calm(s, i, 0, 0); } return; }
      const j = s.hunt(i, 120); if (j >= 0) { s.hx[i] = k; const dx = s.x[j] - x, dy = s.y[j] - y; s.an[i] = turn(s.an[i], atan2(dy, dx), .14); if (hypot(dx, dy) < 8 + s.sz[j]) { calm(s, i, 1, 50); s.vc[i] = j; s.hy[i] = s.gen[j]; s.vx[i] = s.vy[i] = 0; return; } } else { if (k - s.hx[i] > 1800) { calm(s, i, 3, 0); return; } if ((k + i) % 80 === 0) s.an[i] += s.r.r(-1, 1); }
      steer(s, i, cos(s.an[i]), sin(s.an[i]), D.sp, .15); if (mv(s, i)) s.an[i] += s.r.r(1.6, 4);
    },
    [A.dilep](s, i, k, D) { // vc: the side of the next lash
      const x = s.x[i], y = s.y[i], st = s.va[i], o = cell(s, x, y, 100), od = o ? N.d : 1e9, ox = N.x, oy = N.y; if (od < 5 && rammed(s, i) && !s.on[i]) return; if (s.vc[i] !== 1) s.vc[i] = -1; let a = s.an[i], L = 42;
      if (st === 0) {
        a += sin(k * .035 + i) * .55; const j = scent(s, i, 190), dj = j >= 0 ? hypot(s.x[j] - x, s.y[j] - y) : 1e9, you = o && !sated(s, i) && od < dj; if (j >= 0 && dj < 13 + s.sz[j]) { s.eat(i, j); return; }
        if ((you ? od : dj) < 46 && s.tm[i] <= 0) { calm(s, i, 1, 40); s.vc[i] = -s.vc[i]; say(s, 'f_dilep', i); }
        trail(s, i); if (you) steer(s, i, ox, oy, D.sp * (s.tm[i] > 0 ? .4 : 1), .06); else if (j >= 0) { const w = s.fa.way[i]; steer(s, i, w[0] - x, w[1] - y, D.sp * 1.9, .2); } else if (G.f < 90 && !sated(s, i)) steer(s, i, G.x, G.y, D.sp, .06); else wander(s, i, 90, D.sp * .7); mv(s, i, j >= 0 ? 0 : 5); if (!s.on[i]) return; if (hypot(s.vx[i], s.vy[i]) > .04) s.an[i] = turn(s.an[i], atan2(s.vy[i], s.vx[i]), .04);
      } else {
        s.vx[i] *= .85; s.vy[i] *= .85; mv(s, i, 5); if (!s.on[i]) return;
        if (st === 1) { s.vb[i] = 1 - s.tm[i] / 40; if (o && s.tm[i] > 14) s.an[i] = turn(s.an[i], atan2(oy, ox), .06); a = s.an[i] + s.vc[i] * 1.4 * min(1, s.vb[i] * 1.6); L = 42 - 8 * s.vb[i]; if (s.tm[i] <= 0) { calm(s, i, 2, 22); say(s, 'f_lash', i); } }
        else { const p = s.vb[i] = 1 - s.tm[i] / 22; a = s.an[i] + s.vc[i] * 1.4 * (1 - 2 * p); L = 46; for (const q of [16, 30, 44]) { const X = x + cos(a) * q, Y = y + sin(a) * q, h = cell(s, X, Y, 5); if (h && !dashed(s) && bite(s, i, h, D.dmg, 30)) (s.fa.numb ||= new Map()).set(h, k + 90); s.near(X, Y, 5, j => { const t = s.ty[j]; if (j === i || !plain(t) || t === A.dilep || s.stun[j] > k + 60) return; s.stun[j] = k + (s.eats(i, j) ? 160 : 90); if (foeType(t)) s.hit(j, 6 * tough(s, j), 0, 0, false); }); } if (s.tm[i] <= 0) calm(s, i, 0, 110); }
      }
      s.hx[i] = s.x[i] + cos(a) * L; s.hy[i] = s.y[i] + sin(a) * L;
    },
    [A.blepha](s, i, k, D) {
      const x = s.x[i], y = s.y[i], f = s.fi(x, y), big = s.sz[i] > 8, o = cell(s, x, y, big ? 100 : 5), od = o ? N.d : 1e9, ox = N.x, oy = N.y; if (od < 4) { if (rammed(s, i, big ? 1 : 3)) { if (!s.on[i]) return; } else if (big && s.va[i] === 1 && !dashed(s) && !sated(s, i)) bite(s, i, o, D.dmg, 55); }
      if (light(s, f) > .45) {
        const lit = s.lum[f] > s.lt[f]; if (s.va[i] !== 2) say(s, 'f_blepha', i); s.va[i] = 2; s.tm[i] = 70; slope(s, i, lit ? s.lum : s.lt); const e = hypot(G.x, G.y) > .001; s.hx[i] = e ? -G.x : cos(s.an[i]); s.hy[i] = e ? -G.y : sin(s.an[i]);
        if (lit && (k + i) % 10 === 0) { s.hit(i, 2.2 * tough(s, i), 0, 0, false); if (!s.on[i]) return; }
      }
      if (s.va[i] === 2) { steer(s, i, s.hx[i], s.hy[i], 1.4, .1); mv(s, i); if (s.on[i]) { face(s, i); if (s.tm[i] <= 0) s.va[i] = big ? 1 : 0; } return; }
      if (!big) {
        wander(s, i, 60, D.sp, .06); mv(s, i); if (!s.on[i]) return; face(s, i); if ((k + i) % 12 === 0) gulp(s, i, x, y, 4, t => t === 0);
        if ((k + i) % 90 === 0 && s.cnt[A.blepha] > 3 && s.r() < .16) { let n = 0, q = -1, bd = 26 * 26; s.near(x, y, 170, (j, dx, dy) => { if (j === i || s.ty[j] !== A.blepha) return; n += s.sz[j] > 8 ? -99 : 1; if (dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; q = j; } }); if (n > 1 && q >= 0 && s.eat(i, q)) { s.va[i] = 1; s.sz[i] = 8.5; s.hp[i] = s.maxHp(A.blepha) * 2; say(s, 'f_neck', i); } } return;
      }
      const j = s.hunt(i, 100), dj = j >= 0 ? hypot(s.x[j] - x, s.y[j] - y) : 1e9;
      if (j >= 0 && dj < s.sz[i] + s.sz[j] + 1) { const kin = s.ty[j] === A.blepha, z = s.sz[j]; if (s.eat(i, j) && kin) { s.sz[i] = min(13, sqrt(s.sz[i] ** 2 + z * z * .9)); s.hp[i] += s.maxHp(A.blepha) * 1.3; say(s, 'f_swallow::2', i); } return; }
      trail(s, i); if (j >= 0 && dj < od) steer(s, i, s.x[j] - x, s.y[j] - y, .75, .07); else if (o && !sated(s, i)) steer(s, i, ox, oy, .66, .06); else if (G.f < 80 && !sated(s, i)) steer(s, i, G.x, G.y, .5, .05); else wander(s, i, 80, .25); mv(s, i, 5); if (s.on[i] && hypot(s.vx[i], s.vy[i]) > .05) s.an[i] = turn(s.an[i], atan2(s.vy[i], s.vx[i]), .06);
    },
    [A.bacill](s, i, k, D) {
      const st = s.va[i], c = cos(s.an[i]), q = sin(s.an[i]), v = s.vb[i], Lh = 12 + 40 * v, w = 10 - 7 * v;
      if (st === 0 || st === 2) { if (s.tm[i] <= 0) { s.va[i] = st + 1; say(s, 'f_slide', i); } }
      else { const to = st === 1 ? 1 : 0; s.vb[i] = clamp(v + (to ? 1 : -1) / 70, 0, 1); if (to && (s.sol(s.x[i] + c * (Lh + 3), s.y[i] + q * (Lh + 3)) || s.sol(s.x[i] - c * (Lh + 3), s.y[i] - q * (Lh + 3)))) s.va[i] = 3; else if (s.vb[i] === to) calm2(s, i, to ? 2 : 0, to ? 200 : 150); }
      if (st === 0) s.an[i] += .003 * (i & 1 ? 1 : -1); if (st !== 2) { steer(s, i, cos(k * .004 + i), sin(k * .005 + i), D.sp, .03); mv(s, i, 6); if (!s.on[i]) return; }
      const x = s.x[i], y = s.y[i], push = (dx, dy, r) => { const p = -dx * q + dy * c, g = w + r - abs(p); return abs(dx * c + dy * q) > Lh + r * .5 || g <= 0 ? 0 : (p < 0 ? -1 : 1) * min(g, 3); };
      if (!dashed(s) && abs(s.s.x - x) < Lh + reach(s) && abs(s.s.y - y) < Lh + reach(s)) for (const e of s.s.cells) { const g = push(e.x - x, e.y - y, e.r); if (g) { e.vx += -q * g * .35; e.vy += c * g * .35; } }
      if ((k + i) % 2 === 0) s.near(x, y, Lh, (j, dx, dy) => { const t = s.ty[j]; if (j === i || isBoss(t) || still(t) || s.sz[j] > 9) return; const g = push(dx, dy, s.sz[j]); if (!g) return; const X = s.x[j] - q * g, Y = s.y[j] + c * g; if (!s.sol(X, Y)) { s.x[j] = X; s.y[j] = Y; } const n = -s.vx[j] * q + s.vy[j] * c; if (n * g < 0) { s.vx[j] += q * n; s.vy[j] -= c * n; } });
    },
    [A.synura](s, i, k, D) {
      const x = s.x[i], y = s.y[i], one = s.va[i] === 1, o = cell(s, x, y, one ? 4 : 10); if ((k + i) % 60 === 0) { slope(s, i, s.lt); s.hx[i] = hypot(G.x, G.y) > .01 ? atan2(G.y, G.x) + s.r.r(-1, 1) : s.r() * TAU; } steer(s, i, cos(s.hx[i]), sin(s.hx[i]), one ? .5 : D.sp, .05); mv(s, i, one ? 0 : 6); if (!s.on[i]) return; s.an[i] += one ? .05 : .012;
      if (one) {
        if (o && s.pt[i] <= k) { s.hit(i, 9); return; } if (s.vb[i] < 1) { s.vb[i] = min(1, s.vb[i] + 1 / 1300); return; } if ((k + i) % 60) return;
        let n = 0; for (let j = 0; j < s.n; j++) if (s.on[j] && s.ty[j] === A.synura && !s.va[j]) n++; if (n < 8) { s.va[i] = 0; s.vb[i] = 0; s.sz[i] = 11; s.hp[i] = D.hp; say(s, 'f_synura', i); } return;
      }
      if (o) { if (dashed(s)) burst(s, i); else shove(s, i, 9, .06); }
    },
    [A.nostoc](s, i, k) {
      rooted(s, i); s.x[i] = s.hx[i]; s.y[i] = s.hy[i]; const o = cell(s, s.x[i], s.y[i], 18); if (o && N.d < 8 && dashed(s)) { rammed(s, i); return; }
      if (s.va[i] === 1) { if (o) { s.vb[i] += 1 / 180; if (s.vb[i] >= 1) { s.vb[i] = 1; s.va[i] = 0; say(s, 'f_nostoc', i); } } else s.vb[i] = max(0, s.vb[i] - 1 / 900); return; }
      if (s.vc[i] < 0) s.vb[i] = s.vc[i] = 1; s.vb[i] = min(1, s.vb[i] + 1 / 2400); if (o && s.vb[i] > .15 && (k + i) % 30 === 0) { s.vb[i] -= .05; s.drop(s.x[i] + N.x * .5, s.y[i] + N.y * .5, .6, .4); s.fx('trade', s.x[i], s.y[i]); if (s.pt[i] < k) say(s, 'f_harvest', i); s.pt[i] = k + 90; ally(s, i, 'nostoc'); }
    },
    [A.helio](s, i, k, D) {
      const x = s.x[i], y = s.y[i], H = s.fa.ray ||= {}, h = H[i], o = cell(s, x, y, 32); if (o && dashed(s)) { delete H[i]; if (s.va[i] === 1) calm(s, i, 0, 120); if (N.d < 8) rammed(s, i); return; }
      s.an[i] += .002; const g = s.va[i] ? -1 : scent(s, i, 170), w = g >= 0 ? s.fa.way[i] : 0; if (w) steer(s, i, w[0] - x, w[1] - y, D.sp * 2.6, .2); else steer(s, i, cos(k * .003 + i), sin(k * .004 + i * 2), s.va[i] ? 0 : D.sp, .04); mv(s, i, w ? 0 : 8); if (!s.on[i]) return;
      if (s.va[i] === 0) {
        if (s.tm[i] > 0 || sated(s, i)) return; if (o) H[i] = { c: o, d: hypot(o.x - x, o.y - y) }; else if ((k + i) % 5 === 0) s.near(x, y, 34, (j, dx, dy) => { const t = s.ty[j]; if (j === i || !plain(t) || still(t) || t === 0 || t === 2 || s.sz[j] > 11 || !(foeType(t) || s.rows[t].prey)) return; H[i] = { j, n: s.gen[j], d: hypot(dx, dy) }; return false; });
        if (H[i]) { calm(s, i, 1, 150); say(s, 'f_helio', i); } return;
      }
      s.vb[i] = 1 - s.tm[i] / 150; const ok = h && (h.c ? s.s.cells.includes(h.c) && !s.over : has(s, h.j, h.n));
      if (!ok || s.tm[i] <= 0) { delete H[i]; if (ok && !h.c) { if (s.sz[h.j] < 9) { swallow(s, i, h.j); say(s, 'f_swallow::2', i); } else s.hit(h.j, 40 * tough(s, h.j), 0, 0, false); } calm(s, i, 0, 130); return; }
      const ox = h.c ? h.c.x : s.x[h.j], oy = h.c ? h.c.y : s.y[h.j], a = atan2(oy - y, ox - x), d = max(12, h.d * (1 - min(1, s.vb[i] * 1.25))), X = x + cos(a) * d, Y = y + sin(a) * d; s.hx[i] = ox; s.hy[i] = oy;
      if (h.c) { hold(h.c, X, Y); if (hypot(ox - x, oy - y) < 20 + h.c.r) bite(s, i, h.c, D.dmg, 48); } else { s.stun[h.j] = k + 4; if (!s.sol(X, Y)) { s.x[h.j] = X; s.y[h.j] = Y; } }
    },
    [A.actino](s, i, k, D) {
      const x = s.x[i], y = s.y[i], st = s.va[i], o = cell(s, x, y, 100), od = o ? N.d : 1e9, ox = N.x, oy = N.y; if (od < 4 && rammed(s, i, st ? 1 : 2) && !s.on[i]) return;
      if (st === 0) { trail(s, i); const full = sated(s, i); if (o && od > 26 && !full) steer(s, i, ox, oy, D.sp, .06); else if (!o && G.f < 90 && !full) steer(s, i, G.x, G.y, D.sp, .06); else wander(s, i, 60, D.sp * .7); mv(s, i, 3); if (!s.on[i]) return; face(s, i); if (s.tm[i] <= 0 && ((od < 60 && !full) || s.r() < .003)) { calm(s, i, 1, 40); say(s, 'f_actino', i); } return; }
      s.vx[i] *= .85; s.vy[i] *= .85; mv(s, i, 3); if (!s.on[i]) return; if (st === 1) { s.vb[i] = 1 - s.tm[i] / 40; if (s.tm[i] <= 0) calm(s, i, 2, 200); return; } if (st === 3) { s.vb[i] = 1 - s.tm[i] / 30; if (s.tm[i] <= 0) calm(s, i, 0, 240); return; }
      s.vb[i] = 1 - s.tm[i] / 200; if (od < 26 && !dashed(s) && bite(s, i, o, D.dmg, 45)) { const m = hypot(ox, oy) || 1; o.vx += ox / m * 3; o.vy += oy / m * 3; }
      if ((k + i) % 15 === 0) s.near(x, y, 34, j => { const t = s.ty[j]; if (j === i || !plain(t) || t === A.actino) return; const rot = t === A.philod, d = (rot ? 9 : 3) * tough(s, j); if (s.eats(i, j) && !s.full(i) && (rot ? s.hp[j] <= d : s.sz[j] < 8)) { s.eat(i, j); return false; } if (rot) s.stun[j] = max(s.stun[j], k + 40); if (foeType(t)) s.hit(j, d, 0, 0, false); }); if (s.tm[i] <= 0) calm(s, i, 3, 30);
    },
    [A.coleps](s, i, k, D) { // vc: the wounded one, -2 = you
      const x = s.x[i], y = s.y[i], o = cell(s, x, y, 4), b = s.s; s.vb[i] = (s.vb[i] + .03) % 1; if (o) { if (rammed(s, i, 2)) { if (!s.on[i]) return; } else if (s.va[i] === 1 && s.vc[i] === -2 && !dashed(s)) bite(s, i, o, D.dmg, 48); }
      if ((k + i) % 18 === 0) {
        let q = -1, bd = 150 * 150; s.near(x, y, 150, (j, dx, dy) => { const t = s.ty[j], d = dx * dx + dy * dy; if (j === i || t === A.coleps || d >= bd || !plain(t) || !(foeType(t) || s.eats(i, j)) || s.hp[j] > s.maxHp(t) * .75) return; bd = d; q = j; });
        let you = false; if (!s.over && (b.x - x) ** 2 + (b.y - y) ** 2 < (s.hid ? min(bd, 1600) : bd)) for (const c of b.cells) if (c.hp < c.max * .6) { you = true; break; }
        const was = s.va[i]; s.vc[i] = you ? -2 : q; s.va[i] = you || q >= 0 ? 1 : 0; if (!was && s.va[i] && i % 4 === 0) say(s, 'f_coleps', i);
      }
      if (s.va[i] === 1) {
        const j = s.vc[i]; if (j >= 0) { if (!s.on[j] || s.ty[j] === A.coleps) { s.va[i] = 0; return; } s.hx[i] = s.x[j]; s.hy[i] = s.y[j]; if (hypot(s.x[j] - x, s.y[j] - y) < s.sz[j] + 6 && s.pt[i] <= k) { s.pt[i] = k + 16; if (s.eats(i, j) && s.hp[j] <= 2.2 * tough(s, j)) s.eat(i, j); else s.hit(j, 2.2 * tough(s, j), 0, 0, false); } } else { s.hx[i] = b.x; s.hy[i] = b.y; }
        const dx = s.hx[i] - x, dy = s.hy[i] - y, m = hypot(dx, dy) || 1, w = sin(k * .07 + i * 2) * .5; steer(s, i, dx / m - dy / m * w, dy / m + dx / m * w, 1.05, .1);
      } else { if ((k + i) % 24 === 0) { let n = 0, cx = 0, cy = 0; s.near(x, y, 60, (j, dx, dy) => { if (j !== i && s.ty[j] === A.coleps) { n++; cx += dx; cy += dy; } }); s.an[i] = n && hypot(cx, cy) / n > 16 ? atan2(cy, cx) : s.an[i] + s.r.r(-.8, .8); } steer(s, i, cos(s.an[i]), sin(s.an[i]), D.sp, .06); }
      mv(s, i); if (s.on[i] && s.va[i] === 1) face(s, i);
    },
    [A.bursa](s, i, k, D) { // hx: where it wants to go
      const x = s.x[i], y = s.y[i], o = cell(s, x, y, 120), ox = N.x, oy = N.y; if (o && N.d < 13 && rammed(s, i) && !s.on[i]) return;
      if (s.va[i] === 1) { s.vb[i] = s.tm[i] / 420; s.vx[i] *= .96; s.vy[i] = s.vy[i] * .96 + .003; mv(s, i, 10); if (s.on[i] && s.tm[i] <= 0) calm(s, i, 0, 0); return; }
      trail(s, i); let w = s.hx[i]; if (o) w = atan2(oy, ox); else if (G.f < 80 && (G.x || G.y)) w = atan2(G.y, G.x); else if ((k + i) % 100 === 0) s.hx[i] = s.r() * TAU; s.an[i] = turn(s.an[i], w, .014); const c = cos(s.an[i]), q = sin(s.an[i]); s.vx[i] = c * D.sp; s.vy[i] = q * D.sp; if (mv(s, i, 10) && !o) s.hx[i] = s.an[i] + 1.6; if (!s.on[i]) return;
      const X = s.x[i] + c * 16, Y = s.y[i] + q * 16; if (k % 2 === 0) { draw(s, i, X, Y, 95, .65, .25, .34, s.an[i]); s.near(X, Y, 80, (j, dx, dy) => { const t = s.ty[j]; if (j === i || food(t) || !plain(t) || still(t) || s.sz[j] > 11 || off(atan2(dy, dx), s.an[i]) > .65) return; const d = hypot(dx, dy) || 1; s.vx[j] -= dx / d * .2; s.vy[j] -= dy / d * .2; }); }
      if ((k + i) % 5 === 0) { s.near(X, Y, 8, j => { const t = s.ty[j]; if (j === i || !plain(t) || (still(t) && t !== A.stentor) || s.sz[j] > 11 || t === A.magneto) return; const v = s.sz[j] > 4.5 ? .24 : .07; if (swallow(s, i, j)) { s.vb[i] += v; if (v > .1) say(s, 'f_swallow::3', i); } if (s.vb[i] >= 1) return false; }); if (s.vb[i] >= 1) { calm(s, i, 1, 420); s.vb[i] = 1; say(s, 'f_bursa', i); return; } }
      const h = cell(s, X, Y, 7); if (h && !dashed(s)) bite(s, i, h, D.dmg, 48);
    },
    [A.aeolo](s, i, k, D) {
      const o = cell(s, s.x[i], s.y[i], 4); if (o && s.pt[i] <= k) {
        s.pt[i] = k + 30; if (dashed(s)) { s.hit(i, 99); return; } let e = i; for (let n = 0; n < 8; n++) { const q = behind(s, e); if (q < 0) break; e = q; }
        const head = lead(s, i); if (head !== i && s.pt[head] > k) e = -1; else {
        s.tm[head] = 90; s.va[head] = 1; s.an[head] = atan2(-N.y, -N.x); s.pt[head] = max(s.pt[head], k + 30); say(s, 'f_aeolo', i); s.hit(e, 99); if (!s.on[i]) return; }
      }
      if (linked(s, i)) { const j = s.vc[i], dx = s.x[j] - s.x[i], dy = s.y[j] - s.y[i], d = hypot(dx, dy) || 1; if (d > 9) { const q = min(4, d - 9), X = s.x[i] + dx / d * q, Y = s.y[i] + dy / d * q; if (!s.sol(X, Y) || d > 16) { s.x[i] = X; s.y[i] = Y; } else if (!s.sol(X, s.y[i])) s.x[i] = X; else if (!s.sol(s.x[i], Y)) s.y[i] = Y; } if (s.sol(s.x[i], s.y[i]) && !s.sol(s.x[j], s.y[j])) { s.x[i] = s.x[j]; s.y[i] = s.y[j]; } s.an[i] = atan2(dy, dx); s.vx[i] = s.vy[i] = 0; return; }
      if (s.vc[i] >= 0) link(s, i, -1); if (s.va[i] === 1 && s.tm[i] <= 0) s.va[i] = 0; const run = s.va[i] === 1; if ((k + i) % 60 === 0 && !run) s.an[i] += s.r.r(-1, 1); const w = s.an[i] + sin(k * .05 + i) * .6; steer(s, i, cos(w), sin(w), run ? 1.9 : D.sp, .12); if (mv(s, i)) s.an[i] += 1.2 * (i & 1 ? 1 : -1); if (!s.on[i]) return; if ((k + i) % 12 === 0) gulp(s, i, s.x[i], s.y[i], 5, t => t === 0);
      if ((k + i) % 500 === 0 && s.cnt[A.aeolo] < 34) { let e = i, n = 1; for (; n < 6; n++) { const q = behind(s, e); if (q < 0) break; e = q; } if (n < 6) { const j = make(s, A.aeolo, s.x[e], s.y[e], s.an[e]); if (j >= 0) link(s, j, e); } }
    },
    [A.gastro](s, i, k, D) { // hy: born at tick
      const x = s.x[i], y = s.y[i], st = s.va[i], o = cell(s, x, y, 34); if (s.hy[i] > k || s.hy[i] === 0) s.hy[i] = k - s.r.i(1, 2400); if (o && N.d < 4 && st !== 1) { s.hit(i, 9); return; }
      if (st === 2) { s.vx[i] *= .8; s.vy[i] = s.sol(x, y + 5) ? 0 : .3; mv(s, i); if (k - s.hy[i] > 1200 && s.on[i]) { s.va[i] = 0; s.sz[i] = 5; s.hy[i] = k; } return; }
      if (st === 1) { s.vx[i] = s.vy[i] = 0; s.vb[i] = 1 - s.tm[i] / 45; if (s.tm[i] <= 0) { calm(s, i, 0, 170); const a = o ? atan2(-N.y, -N.x) + s.r.r(-.4, .4) : -PI / 2; s.vx[i] = cos(a) * 3.6; s.vy[i] = sin(a) * 3.6; s.an[i] = a; } return; }
      if (k - s.hy[i] > 3600) { s.va[i] = 2; s.sz[i] = 3.5; s.hy[i] = k; return; } if (o && s.tm[i] <= 0 && !dashed(s)) { calm(s, i, 1, 45); say(s, 'f_gastro', i); return; }
      if (s.tm[i] > 140) { mv(s, i); return; } const g = s.sol(x, y + 6); if ((k + i) % 150 === 0) s.hx[i] = s.r.r(-1, 1); const d = s.hx[i] > 0 ? 1 : -1; s.vx[i] += (d * D.sp - s.vx[i]) * .1; s.vy[i] = g ? -.05 : min(.5, s.vy[i] + .03);
      if (mv(s, i) && g && s.on[i]) { if (s.sol(x + d * 6, y) && !s.sol(x, y - 6)) s.y[i] -= 1; if (s.r() < .03) s.hx[i] = -s.hx[i]; } if (s.on[i]) { s.an[i] = turn(s.an[i], d > 0 ? 0 : PI, .3); if ((k + i) % 15 === 0) gulp(s, i, x, y, 5, t => t === 0); }
    },
    [A.copep](s, i, k) { // vc: egg sacs left
      const x = s.x[i], y = s.y[i], st = s.va[i], o = cell(s, x, y, 60), od = o ? N.d : 1e9, ox = N.x, oy = N.y;
      if (od < 12 && dashed(s) && s.pt[i] <= k) { if (s.vc[i] > 0) { s.pt[i] = k + 20; s.vc[i]--; s.drop(x - cos(s.an[i]) * 18, y - sin(s.an[i]) * 18, 5, 5); say(s, 'f_split', i); s.fx('pop', x, y, A.copep); if (st === 0) s.tm[i] = 0; } else rammed(s, i); if (!s.on[i]) return; }
      if (st === 0) {
        s.vx[i] *= .93; s.vy[i] += (.22 - s.vy[i]) * .05; mv(s, i, 9); if (!s.on[i] || s.tm[i] > 0) return; const j = hungry(s, i, 150); let a = od < 45 ? atan2(-oy, -ox) + s.r.r(-.5, .5) : j >= 0 ? atan2(s.y[j] - y, s.x[j] - x) : s.r() * TAU;
        for (let q = 0; q < 6 && (s.sol(x + cos(a) * 24, y + sin(a) * 24) || s.sol(x + cos(a) * 42, y + sin(a) * 42)); q++) a += 1.1; s.an[i] = a; calm(s, i, 1, 16); say(s, 'f_copep', i); return;
      }
      if (st === 1) { s.vb[i] = 1 - s.tm[i] / 16; if (s.tm[i] > 0) return; calm(s, i, 2, 14); say(s, 'f_jerk', i); s.near(x, y, 120, (j, dx, dy) => { const t = s.ty[j]; if (j === i || !plain(t) || still(t)) return; const d = hypot(dx, dy) || 1, f = 2.4 * max(0, 1.2 - d / 120); s.vx[j] += dx / d * f; s.vy[j] += dy / d * f; }); }
      const c = cos(s.an[i]), q = sin(s.an[i]); s.vx[i] = c * 3.7; s.vy[i] = q * 3.7; const wall = mv(s, i, 7); if (!s.on[i]) return; s.near(x + c * 12, y + q * 12, 9, j => { const t = s.ty[j]; if (j === i || !plain(t) || still(t) || s.sz[j] > 7 || t === A.magneto) return; swallow(s, i, j); });
      for (const e of s.s.cells) { const dx = e.x - x, dy = e.y - y, d = hypot(dx, dy); if (d > 70 || dx * c + dy * q > 10) continue; e.vx += c * .5 * (1.1 - d / 70); e.vy += q * .5 * (1.1 - d / 70); } if (wall || s.tm[i] <= 0) calm(s, i, 0, s.r.i(34, 90));
    },
    [A.tubew](s, i, k) {
      const st = s.va[i]; stem(s, i, st === 2 ? 18 : 20, .03); const o = cell(s, s.x[i], s.y[i], 6); if (o && dashed(s) && st === 2) { rammed(s, i); return; } if (st === 0) { if (o) { calm(s, i, 1, 18); say(s, 'f_tubew', i); } return; } if (st === 2) { if (s.tm[i] <= 0) calm(s, i, 0, 0); return; }
      s.vb[i] = 1 - s.tm[i] / 18; if (s.tm[i] > 0) return; calm(s, i, 2, 170); const x = s.x[i], y = s.y[i], a = s.an[i], c = cos(a), q = sin(a); say(s, 'f_jet', i); s.fx('squirt', x, y, a); if (cell(s, x, y, 26)) s.fa.jet = { t: k + 40, x: c * 5, y: q * 5 };
      s.near(x, y, 110, (j, dx, dy) => { const t = s.ty[j]; if (j === i || !plain(t) || still(t) || off(atan2(dy, dx), a) > .6) return; s.vx[j] += c * 7; s.vy[j] += q * 7; if (foeType(t)) s.stun[j] = max(s.stun[j], k + 30); });
    },
    [A.diffl](s, i, k, D) { // hx: where it creeps
      const x = s.x[i], y = s.y[i], o = cell(s, x, y, 6); if (s.vc[i] < 0) { s.vc[i] = 1; s.vb[i] = .3 + s.r() * .7; } if (o) { rammed(s, i); if (!s.on[i]) return; if (s.vb[i] > .1) shove(s, i, 9, .15); }
      if ((k + i) % 45 === 0) { if (s.vb[i] < 1) for (const [a, b] of [[0, 12], [12, 0], [-12, 0], [0, -12]]) { const t = s.tile(x + a, y + b), kind = t === SOFT || t === DET || t === MAT ? 1 : t === SULF ? 2 : t === BONE ? 3 : 0; if (!kind) continue; const m = ((y + b) >> 2) * TW + ((x + a) >> 2); if (kind === 1 && y > 110) s.put(m, W); s.vb[i] = min(1, s.vb[i] + .07); s.vc[i] = kind; s.fx('crumb', x + a, y + b, t); break; } if (s.r() < .3) s.hx[i] = s.r() * TAU; }
      s.an[i] = turn(s.an[i], s.hx[i], .02); const p = max(0, sin(k * .05 + i)); s.vx[i] = cos(s.an[i]) * D.sp * 2 * p; s.vy[i] = sin(s.an[i]) * D.sp * 2 * p + (s.sol(x, y + 11) ? 0 : .12); if (mv(s, i, 5)) s.hx[i] = s.an[i] + 1.4 * (i & 1 ? 1 : -1); if (s.on[i] && (k + i) % 14 === 0) gulp(s, i, x + cos(s.an[i]) * 10, y + sin(s.an[i]) * 10, 5, t => t === 0);
    },
    [A.vampy](s, i, k, D) { // what it drinks: sim.fa.sip
      const x = s.x[i], y = s.y[i], V = s.fa.sip ||= {}, h = V[i]; if (cell(s, x, y, 5) && dashed(s)) { rammed(s, i, 2); if (!s.on[i]) return; delete V[i]; calm(s, i, 0, 220); return; }
      const green = c => c.sym === 'cyano' && !c.dorm && !c.shock, juicy = j => !s.va[j], ok = h && (h.c ? s.s.cells.includes(h.c) && green(h.c) && !s.over : has(s, h.j, h.n) && juicy(h.j));
      if (!ok) {
        if (h) { delete V[i]; calm(s, i, 0, 60); }
        if (s.tm[i] <= 0 && (k + i) % 20 === 0) { let bd = 140, b = null; s.near(x, y, 140, (j, dx, dy) => { const d = hypot(dx, dy); if (d < bd && s.eats(i, j) && juicy(j) && s.los(x, y, s.x[j] + cos(s.an[j]) * 6, s.y[j] + sin(s.an[j]) * 6)) { bd = d; b = { j, n: s.gen[j] }; } }); if (!s.over && hypot(s.s.x - x, s.s.y - y) < 140 + reach(s)) for (const c of s.s.cells) { const d = hypot(c.x - x, c.y - y); if (green(c) && d < bd && s.los(x, y, c.x, c.y)) { bd = d; b = { c }; } } if (b) V[i] = b; }
        wander(s, i, 60, D.sp * .6); mv(s, i, 2); return;
      }
      const X = h.c ? h.c.x : s.x[h.j], Y = h.c ? h.c.y : s.y[h.j], R = 6 + (h.c ? h.c.r : s.sz[h.j]), d = hypot(X - x, Y - y); s.an[i] = atan2(Y - y, X - x);
      if (s.va[i] === 0) { if (d > 190) { delete V[i]; return; } steer(s, i, X - x, Y - y, D.sp * 1.7, .1); mv(s, i); if (d < R + 3 && s.on[i]) { calm(s, i, 1, 0); say(s, 'f_vampy', i); } return; }
      if (d > R + 34) { s.va[i] = 0; s.vb[i] = 0; return; } const qx = x + (X - cos(s.an[i]) * R - x) * .4, qy = y + (Y - sin(s.an[i]) * R - y) * .4; if (!s.sol(qx, qy)) { s.x[i] = qx; s.y[i] = qy; } s.vx[i] = s.vy[i] = 0; s.vb[i] += 1 / (h.c ? 200 : 110); if (s.vb[i] < 1) return;
      delete V[i]; calm(s, i, 0, 700); if (h.c) { h.c.shock = 600; h.c.dorm = 1; s.ev('shock', X, Y, 'cyano'); } else { s.va[h.j] = 1; s.vb[h.j] = 0; }
    },
    [A.closte](s, i, k, D) {
      const st = s.va[i], x = s.x[i], y = s.y[i], o = cell(s, x, y, 4), c = cos(s.an[i]), q = sin(s.an[i]); if (o && s.pt[i] <= k) { if (st === 2) { s.hit(i, 99); return; } if (dashed(s)) { rammed(s, i, 99); return; } shove(s, i, 8, .1); }
      if (st === 2) { s.vx[i] *= .96; s.vy[i] += (.08 - s.vy[i]) * .05; mv(s, i); if (s.on[i]) { s.vb[i] += 1 / 1500; if (s.vb[i] >= 1) { s.sz[i] = 9; s.hp[i] = D.hp; calm(s, i, 0, 120); s.vc[i] = -1; } } return; }
      if ((k + i) % 24 === 0) { const f = s.fi(x, y); if (s.lt[f] > .05) for (const p of [0, 1, -1, FW, -FW]) if (f + p > 0 && f + p < FN && !s.block[f + p]) s.o2[f + p] = min(1, s.o2[f + p] + .2); }
      if (st === 0) {
        s.vx[i] *= .9; s.vy[i] = s.sol(x + c * 18, y + q * 18) || s.sol(x - c * 18, y - q * 18) ? 0 : .1; mv(s, i, 3); if (!s.on[i] || s.tm[i] > 0) return;
        const e = s.r() < .5 ? 1 : -1, px = s.x[i] + c * 18 * e, py = s.y[i] + q * 18 * e, a = s.an[i] + (e < 0 ? PI : 0), by = s.r.r(1.7, 3.1) * (s.r() < .5 ? 1 : -1); if (s.sol(px, py) || s.sol(px - cos(a + by) * 18, py - sin(a + by) * 18)) { s.tm[i] = 40; s.an[i] += .4; return; }
        s.hx[i] = px; s.hy[i] = py; s.an[i] = a; s.vc[i] = by; calm(s, i, 1, 40); say(s, 'f_closte', i); return;
      }
      s.vb[i] = 1 - s.tm[i] / 40; s.an[i] += s.vc[i] / 40; const X = s.hx[i] - cos(s.an[i]) * 18, Y = s.hy[i] - sin(s.an[i]) * 18; if (!s.sol(X, Y)) { s.x[i] = X; s.y[i] = Y; } else if (s.sol(x, y)) free(s, i); s.vx[i] = s.vy[i] = 0; if (s.on[i] && s.tm[i] <= 0) { calm(s, i, 0, s.r.i(140, 260)); s.an[i] %= TAU; s.fx('land', s.x[i], s.y[i], 30); stun(s, s.x[i], s.y[i], 30, 130); }
    },
    [A.plana](s, i, k, D) {
      const x = s.x[i], y = s.y[i], st = s.va[i], f = s.fi(x, y); if (s.pt[i] <= k && dashed(s) && cell(s, x, y, 4)) { rammed(s, i, 99); return; }
      if (st === 2) { wander(s, i, 60, .2); mv(s, i, 2); if (!s.on[i]) return; face(s, i); if (heal(s, i, 800, 5, 9)) calm(s, i, 0, 0); return; } if (st === 1) { s.vx[i] *= .8; s.vy[i] *= .8; if (s.tm[i] <= 0) calm(s, i, 0, 0); return; }
      const j = s.gutT[i] > 200 ? -1 : hungry(s, i, 120); if (j >= 0) { steer(s, i, s.x[j] - x, s.y[j] - y, D.sp * 1.9, .08); if (hypot(s.x[j] - x, s.y[j] - y) < s.sz[j] + 9) { if (s.rows[s.ty[j]].bio >= 2) say(s, 'f_plana', i); swallow(s, i, j); calm(s, i, 1, 36); return; } }
      else if (light(s, f) > .4) { slope(s, i, s.lum[f] > s.lt[f] ? s.lum : s.lt); steer(s, i, -G.x + cos(s.an[i]) * .02, -G.y + sin(s.an[i]) * .02, D.sp * 1.5, .06); } else wander(s, i, 90, D.sp * .8, .04); mv(s, i, 4); if (s.on[i] && hypot(s.vx[i], s.vy[i]) > .05) s.an[i] = turn(s.an[i], atan2(s.vy[i], s.vx[i]), .07);
    },
    [A.suct](s, i, k, D) { // what it holds: sim.fa.suck
      const st = s.va[i], S = s.fa.suck ||= {}; if (st === 2) { if (cell(s, s.x[i], s.y[i], 3) && dashed(s)) { s.hit(i, 99); return; } if (settle(s, i, .8)) { calm(s, i, 0, 60); s.sz[i] = 6; } return; }
      stem(s, i, 16); const x = s.x[i], y = s.y[i], o = cell(s, x, y, 24), od = N.d; if (o && dashed(s)) { delete S[i]; s.va[i] = 0; s.tm[i] = 150; s.vc[i] = -1; if (od < 7) rammed(s, i, 2); return; }
      if (st === 0) { if (s.tm[i] > 0 || sated(s, i)) return; const j = s.hunt(i, 42); if (o && (j < 0 || hypot(s.x[j] - x, s.y[j] - y) > od)) { S[i] = { c: o }; s.vc[i] = -2; } else if (j >= 0) { S[i] = { j, n: s.gen[j] }; s.vc[i] = j; } else return; s.va[i] = 1; say(s, 'f_suct', i); return; }
      const h = S[i]; if (!h || (h.c ? !s.s.cells.includes(h.c) || s.over || hypot(h.c.x - x, h.c.y - y) > 60 : !has(s, h.j, h.n))) { delete S[i]; s.va[i] = 0; s.tm[i] = 60; s.vc[i] = -1; return; }
      if (h.c) { const dx = x - h.c.x, dy = y - h.c.y, d = hypot(dx, dy) || 1; if (d > 16) { h.c.vx += dx / d * .5; h.c.vy += dy / d * .5; } if ((k + i) % 12 === 0) { s.s.en = max(0, s.s.en - .45); s.s.sug = max(0, s.s.sug - .3); s.vb[i] += .035; } if (s.s.en < 1) bite(s, i, h.c, D.dmg, 80); }
      else { const j = h.j; s.stun[j] = k + 4; if ((k + i) % 12 === 0) { s.vb[i] += .04; if (s.hp[j] < 3 * tough(s, j)) { s.eat(i, j); s.vb[i] += .25; } else s.hit(j, 1.6 * tough(s, j), 0, 0, false); } }
      if (s.vb[i] >= 1) { delete S[i]; calm(s, i, 0, 500); s.vc[i] = -1; if (s.cnt[A.suct] < 14 && s.hostile() < s.cap()) { const q = make(s, A.suct, x, y, s.an[i]); if (q >= 0) { s.va[q] = 2; s.sz[q] = 3; s.tm[q] = 200; s.hp[q] *= .3; s.vx[q] = cos(s.an[i]) * 2; s.vy[q] = sin(s.an[i]) * 2; } } }
    },
    [A.collo](s, i, k, D) { // what it holds: sim.fa.trap
      const st = s.va[i], H = s.fa.trap ||= {}; stem(s, i, st === 2 ? 14 : 20, .06); const x = s.x[i], y = s.y[i], o = cell(s, x, y, 14), near = o && hypot(N.x, N.y); if (o && dashed(s) && N.d < 8 && rammed(s, i, 2)) { delete H[i]; if (s.on[i]) calm(s, i, 3, 70); return; }
      const fits = j => { const t = s.ty[j]; return j !== i && plain(t) && !still(t) && s.sz[j] < 12 && t !== A.magneto; };
      if (st === 0) { if (sated(s, i)) return; let go = o && near < 13; if (!go && (k + i) % 4 === 0) s.near(x, y, 9, j => { if (fits(j) && s.sz[j] > 3.4) { go = true; return false; } }); if ((k + i) % 20 === 0) gulp(s, i, x, y, 4, t => t === 0 || t === 2); if (go) { calm(s, i, 1, 26); say(s, 'f_collo', i); } return; }
      if (st === 1) { s.vb[i] = 1 - s.tm[i] / 26; if (s.tm[i] > 0) return; let n = 0; if (o && near < 17) H[i] = { c: o }; else s.near(x, y, 11, j => { if (!fits(j)) return; if (s.sz[j] <= 7.5) { if (swallow(s, i, j)) n++; } else { H[i] = { j, n: s.gen[j] }; return false; } }); if (n) say(s, 'f_swallow::2', i); calm(s, i, 2, H[i] ? 150 : 50); return; }
      if (st === 2) { const h = H[i]; if (h?.c) { if (!s.s.cells.includes(h.c) || s.over) { delete H[i]; s.tm[i] = 0; } else { hold(h.c, x, y); bite(s, i, h.c, D.dmg, 48); } } else if (h) { if (!has(s, h.j, h.n)) { delete H[i]; s.tm[i] = 20; } else { s.x[h.j] = x; s.y[h.j] = y; s.stun[h.j] = k + 4; if ((k + i) % 12 === 0) s.hit(h.j, 4 * tough(s, h.j), 0, 0, false); } } if (s.tm[i] <= 0) { delete H[i]; calm(s, i, 3, 60); } return; }
      s.vb[i] = 1 - s.tm[i] / 60; if (s.tm[i] <= 0) calm(s, i, 0, 0);
    },
    [A.wmite](s, i, k, D) { // hx: how sharply it curves
      const x = s.x[i], y = s.y[i], b = s.s; if (s.va[i] === 1) {
        if (s.tm[i] <= 0 || dashed(s) || s.over || s.done || hypot(b.x - x, b.y - y) > 60 + reach(s)) { calm(s, i, 0, 420); s.pt[i] = k + 20; return; } s.vb[i] = s.tm[i] / 300; const I = s.in; if (hypot(I.x, I.y) > .3) s.an[i] = turn(s.an[i], atan2(I.y, I.x), .16); const c = cos(s.an[i]) * 2.7, q = sin(s.an[i]) * 2.7; for (const e of b.cells) { e.vx += (c - e.vx) * .5; e.vy += (q - e.vy) * .5; }
        const R = reach(s) * .8 + 6; s.vx[i] = clamp((b.x + cos(s.an[i]) * R - x) * .3, -3.6, 3.6); s.vy[i] = clamp((b.y + sin(s.an[i]) * R - y) * .3, -3.6, 3.6); mv(s, i); return;
      }
      if (cell(s, x, y, 6)) { if (dashed(s)) { rammed(s, i); if (!s.on[i]) return; } else if (s.tm[i] <= 0) { calm(s, i, 1, 300); s.vb[i] = 1; say(s, 'f_ride', i); ally(s, i, 'wmite'); return; } }
      if ((k + i) % 50 === 0) s.hx[i] = s.r.r(-.05, .05); s.an[i] += s.hx[i]; steer(s, i, cos(s.an[i]), sin(s.an[i]), D.sp * (.75 + .35 * sin(k * .3 + i)), .12); if (mv(s, i, 5)) s.an[i] += 1.3 * (i & 1 ? 1 : -1);
    },
    [A.bryo](s, i, k) {
      if (s.va[i] === 2) { s.vx[i] *= .95; s.vy[i] = s.sol(s.x[i], s.y[i] + 5) ? 0 : .25; mv(s, i); if (s.on[i] && s.tm[i] <= 0 && s.sol(s.x[i], s.y[i] + 7)) { calm(s, i, 0, 0); s.sz[i] = 12; s.an[i] = -PI / 2; s.hx[i] = s.x[i]; s.hy[i] = s.y[i]; s.hp[i] = s.maxHp(A.bryo); } return; }
      rooted(s, i); s.x[i] = s.hx[i]; s.y[i] = s.hy[i]; s.vb[i] = min(1, s.vb[i] + 1 / 4200); const X = s.x[i] + cos(s.an[i]) * 14, Y = s.y[i] + sin(s.an[i]) * 14;
      if (cell(s, X, Y, 10)) { if (dashed(s)) { rammed(s, i, 4); if (!s.on[i]) return; } if (s.va[i] === 0) { s.va[i] = 1; say(s, 'f_bryo', i); } s.tm[i] = 90; } if (s.va[i] === 1) { if (s.tm[i] <= 0) s.va[i] = 0; return; }
      if ((k + i) % 3 === 0) { s.near(X, Y, 60 + 40 * s.vb[i], (j, dx, dy) => { if (s.ty[j] !== 2) return; const d = hypot(dx, dy) || 1; s.vx[j] -= dx / d * .16; s.vy[j] -= dy / d * .16; }); if ((k + i) % 9 === 0) gulp(s, i, X, Y, 14, t => t === 2 || t === 0); }
    },
    // ---- round 7 ----
    [A.myxo](s, i, k, D) { // va: 0 hunts, 2 mound (vc: cells in it), 3 loose spore. hx: last meal at tick
      const x = s.x[i], y = s.y[i], st = s.va[i]; if (s.hx[i] > k || s.hx[i] < 1) s.hx[i] = k;
      if (st === 3) { s.vx[i] *= .96; s.vy[i] += (.06 - s.vy[i]) * .05; mv(s, i); if (s.on[i] && (s.vb[i] += 1 / 1100) >= 1) { calm(s, i, 0, 0); s.sz[i] = 4; s.hp[i] = s.maxHp(A.myxo); s.hx[i] = k; } return; }
      if (st === 2) { s.vx[i] *= .8; s.vy[i] = s.sol(x, y + s.sz[i]) ? 0 : .2; mv(s, i); if (!s.on[i]) return; s.vb[i] = min(1, s.vb[i] + 1 / 90); if (cell(s, x, y, s.sz[i]) && rammed(s, i, 9) && !s.on[i]) return; if (s.tm[i] <= 0) s.hit(i, 1e4, 0, 0, false); return; }
      const o = cell(s, x, y, 90), od = o ? N.d : 1e9, ox = N.x, oy = N.y; if (od < 4) { if (rammed(s, i, 2)) { if (!s.on[i]) return; } else if (!dashed(s)) bite(s, i, o, D.dmg, 60); }
      const j = s.hunt(i, 80); if (j >= 0 && hypot(s.x[j] - x, s.y[j] - y) < 5 + s.sz[j]) { if (s.eat(i, j)) { s.hx[i] = k; say(s, 'f_myxo', i); } return; }
      if ((k + i) % 24 === 0) { // the pack holds together
        let n = 0, cx = 0, cy = 0, low = i; const thin = k - s.hx[i] > 1500, P = thin ? [] : null; s.near(x, y, 64, (q, dx, dy) => { if (q === i || s.ty[q] !== A.myxo || s.va[q]) return; n++; cx += dx; cy += dy; if (q < low) low = q; if (P) P.push(q); });
        if (P && n >= 4 && low === i && s.cnt[A.myxo] > 5) { for (const q of P.slice(0, 11)) s.remove(q); s.vc[i] = 1 + min(11, P.length); s.sz[i] = min(12, 6 + s.vc[i] * .5); s.hp[i] = s.maxHp(A.myxo) * 5; calm(s, i, 2, 2400); s.vx[i] = s.vy[i] = 0; say(s, 'f_mound', i); return; }
        s.an[i] = n && hypot(cx, cy) / n > 20 ? atan2(cy, cx) : s.an[i] + s.r.r(-.6, .6); s.vc[i] = n;
      }
      const go = D.sp * (1 + .7 * sin(k * .07 - x * .08)); if (j >= 0) steer(s, i, s.x[j] - x, s.y[j] - y, go * 1.5, .1); else if (o && s.vc[i] >= 2) steer(s, i, ox, oy, go * 1.2, .08); else steer(s, i, cos(s.an[i]), sin(s.an[i]), go, .08);
      if (mv(s, i) && s.on[i]) s.an[i] += 1.5; if (s.on[i] && (j >= 0 || o)) face(s, i);
    },
    [A.mavir](s, i, k, D) { // va: 0 free, 1 a virus with you, 2 a spore with you, 3 a stolen chloroplast with you
      const x = s.x[i], y = s.y[i], st = s.va[i], b = s.s;
      if (st) {
        if (s.over || (st === 3 && s.tm[i] <= 0)) { s.remove(i); return; }
        const R = reach(s) * .62 + 9 + st * 3, a = k * .022 * (st === 2 ? -1 : 1) + i * 2.4; s.x[i] = clamp(x + clamp((b.x + cos(a) * R - x) * .2, -5, 5), 10, TW * 4 - 10); s.y[i] = clamp(y + clamp((b.y + sin(a) * R - y) * .2, -5, 5), 14, TH * 4 - 10); s.vx[i] = s.vy[i] = 0; s.an[i] = a;
        if (st === 3 && (k + i) % 30 === 0 && light(s, s.fi(b.x, b.y)) > .15) { s.vb[i] = 1; b.sug = min(30, b.sug + .45); b.ox = min(30, b.ox + .2); } else if (st === 3) s.vb[i] = max(0, s.vb[i] - .08); return;
      }
      const o = cell(s, x, y, 50); if (o && N.d < 4 && !s.over && riders(s, 1) < 6) { s.va[i] = 1; say(s, 'f_mavir', i); ally(s, i, 'mavir'); return; }
      if ((k + i) % 6 === 0) s.near(x, y, 8, j => { const t = s.ty[j]; if (t === 2) { s.remove(j); if (s.cnt[A.mavir] < 20) make(s, A.mavir, x + 3, y, 0); s.fx('pop', x, y, 2); return false; } if (s.inf[j] && !foeType(t)) { s.inf[j] = 0; if (s.cnt[A.mavir] < 20) make(s, A.mavir, x + 3, y, 0); return false; } });
      if (o) steer(s, i, N.x, N.y, D.sp, .04); else wander(s, i, 50, D.sp * .6); mv(s, i);
    },
    [A.mesod](s, i, k, D) { // va 1: it carries working chloroplasts
      const x = s.x[i], y = s.y[i], o = cell(s, x, y, 28), od = N.d, ox = N.x, oy = N.y; if (o && od < 5 && rammed(s, i, 3) && !s.on[i]) return;
      if (s.va[i] && (k + i) % 24 === 0) { const f = s.fi(x, y); if (s.lt[f] > .1) s.o2[f] = min(1, s.o2[f] + .2); }
      if (s.tm[i] <= 0 && o && !dashed(s)) { s.tm[i] = 90; const a = atan2(-oy, -ox) + s.r.r(-.6, .6); s.vx[i] = cos(a) * 3.6; s.vy[i] = sin(a) * 3.6; s.an[i] = a; say(s, 'f_mesod', i); }
      if (s.tm[i] > 70) { s.vx[i] *= .94; s.vy[i] *= .94; mv(s, i, 3); return; }
      const j = s.va[i] ? -1 : s.hunt(i, 100); if (j >= 0) { steer(s, i, s.x[j] - x, s.y[j] - y, D.sp * 1.8, .1); if (hypot(s.x[j] - x, s.y[j] - y) < 6 + s.sz[j] && s.eat(i, j)) { s.va[i] = 1; say(s, 'f_steal', i); return; } } else wander(s, i, 60, D.sp); mv(s, i, 3); if (s.on[i]) face(s, i);
    },
    [A.pseud](s, i, k, D) { // va 1: three shots. vc 1: at you, 0: at your enemies
      const x = s.x[i], y = s.y[i]; if (cell(s, x, y, 5) && rammed(s, i, 2) && !s.on[i]) return;
      if (s.va[i] !== 1) { wander(s, i, 50, D.sp); mv(s, i); if (s.on[i]) face(s, i); return; }
      s.vx[i] *= .8; s.vy[i] *= .8; s.vb[i] = 1 - s.tm[i] / 54; if (s.tm[i] % 12 === 6 && s.tm[i] < 36) {
        s.fx('dart', x, y, 16); say(s, 'f_pseud', i); if (s.vc[i] === 1) { const o = cell(s, x, y, 26); if (o && !dashed(s)) { s.an[i] = atan2(N.y, N.x); bite(s, i, o, D.dmg, 10); } }
        else s.near(x, y, 30, (j, dx, dy) => { if (!foeType(s.ty[j]) || !plain(s.ty[j])) return; s.an[i] = atan2(dy, dx); s.stun[j] = max(s.stun[j], k + 30); s.hit(j, 6 * tough(s, j), 0, 0, false); return false; }); if (!s.on[i]) return;
      } if (s.tm[i] <= 0) { calm(s, i, 0, 0); s.pt[i] = k + 90; }
    },
    [A.nibbl](s, i, k, D) { // va 1: off with its piece. vc: what it is after, -2 = you. hx: pieces eaten
      const x = s.x[i], y = s.y[i], b = s.s; if (cell(s, x, y, 4) && rammed(s, i, 2) && !s.on[i]) return;
      if (s.va[i] === 1) { steer(s, i, cos(s.an[i]), sin(s.an[i]), 1.5, .15); if (mv(s, i)) s.an[i] += 1.3; if (s.on[i] && s.tm[i] <= 0) { s.va[i] = 0; s.vc[i] = -1; } return; }
      if ((k + i) % 16 === 0) { let q = -1, bd = 130 * 130; s.near(x, y, 130, (j, dx, dy) => { const t = s.ty[j], d = dx * dx + dy * dy; if (d >= bd || j === i || t === A.nibbl || t === 3 || s.sz[j] < 5 || !plain(t) || still(t) || t === A.mavir || !s.los(x, y, s.x[j], s.y[j])) return; bd = d; q = j; }); const d = (b.x - x) ** 2 + (b.y - y) ** 2; s.vc[i] = !s.over && d < (s.hid ? min(bd, 1600) : bd) ? -2 : q; if (q >= 0) s.hy[i] = s.gen[q]; }
      const j = s.vc[i]; let away = 0;
      if (j === -2 && !s.over) { const o = cell(s, x, y, 5); steer(s, i, b.x - x, b.y - y, D.sp, .1); if (o && !dashed(s) && bite(s, i, o, D.dmg, 40)) away = atan2(-N.y, -N.x); }
      else if (j >= 0 && has(s, j, s.hy[i])) { const dx = s.x[j] - x, dy = s.y[j] - y; steer(s, i, dx, dy, D.sp * 1.2, .1); if (hypot(dx, dy) < s.sz[j] + 5) { s.drop(s.x[j], s.y[j], .3, .3); away = atan2(-dy, -dx) || .01; if (s.eats(i, j) && s.hp[j] < 5) s.eat(i, j); else s.hit(j, 3 * tough(s, j), 0, 0, false); } } else wander(s, i, 40, D.sp * .7);
      if (!s.on[i]) return; if (away) { calm(s, i, 1, 46); s.an[i] = away + s.r.r(-.5, .5); say(s, 'f_nibbl', i); if (++s.hx[i] > 6 && s.cnt[A.nibbl] < 20 && s.hostile() < s.cap()) { s.hx[i] = 0; make(s, A.nibbl, x, y, s.an[i] + 2); } return; }
      mv(s, i); if (s.on[i]) face(s, i);
    },
    [A.halte](s, i, k, D) { // vb: how full of phages
      const x = s.x[i], y = s.y[i]; if (cell(s, x, y, 4) && rammed(s, i) && !s.on[i]) return;
      if ((k + i) % 12 === 0) { let bd = 170 * 170, q = -1; s.near(x, y, 170, (j, dx, dy) => { const d = dx * dx + dy * dy; if (s.ty[j] === 2 && d < bd) { bd = d; q = j; } }); if (q >= 0) s.an[i] = atan2(s.y[q] - y, s.x[q] - x); else s.an[i] += s.r.r(-.7, .7); s.vc[i] = q; }
      steer(s, i, cos(s.an[i]), sin(s.an[i]), s.vc[i] >= 0 ? D.sp * 2.6 : D.sp, .1); if (mv(s, i, 2)) s.an[i] += 1.4; if (!s.on[i] || (k + i) % 3) return;
      const n = gulp(s, i, x, y, 8, t => t === 2); if (!n) return; s.vb[i] += n * .1; if (cell(s, x, y, 80)) { say(s, 'f_halte', i); ally(s, i, 'halte'); } if (s.vb[i] < 1) return; s.vb[i] = 0; if (s.cnt[A.halte] < 14) { const j = make(s, A.halte, x, y, s.an[i] + PI); if (j >= 0) { s.vx[j] = -s.vx[i]; s.vy[j] = -s.vy[i]; } }
    },
    [A.eryth](s, i, k, D) { // va: 0 watches, 1 cocks, 2 strikes, 3 draws it in again. vc: the hunter it looks at
      const x = s.x[i], y = s.y[i], st = s.va[i], o = cell(s, x, y, 60), od = o ? N.d : 1e9, ox = N.x, oy = N.y; if (od < 5 && rammed(s, i) && !s.on[i]) return;
      if ((k + i) % 10 === 0) { let bd = 150 * 150, q = -1; s.near(x, y, 150, (j, dx, dy) => { const t = s.ty[j], d = dx * dx + dy * dy; if (d < bd && foeType(t) && plain(t) && s.sz[j] > 2.5 && s.los(x, y, s.x[j], s.y[j])) { bd = d; q = j; } }); s.vc[i] = q; s.hx[i] = q < 0 ? 0 : s.gen[q]; }
      const j = s.vc[i], see = j >= 0 && has(s, j, s.hx[i]), dx = see ? s.x[j] - x : ox, dy = see ? s.y[j] - y : oy, d = see ? hypot(dx, dy) - s.sz[j] : 1e9;
      if (st === 0) { if (see) s.an[i] = turn(s.an[i], atan2(dy, dx), .09); else if (o && dashed(s)) s.an[i] = turn(s.an[i], atan2(oy, ox), .12); else s.an[i] += .004; steer(s, i, see ? -dx : cos(s.an[i]), see ? -dy : sin(s.an[i]), D.sp, .05); mv(s, i, 4); if (s.on[i] && s.tm[i] <= 0 && (d < 34 || (od < 8 && dashed(s)))) { calm(s, i, 1, 14); say(s, 'f_eryth', i); } return; }
      s.vx[i] *= .9; s.vy[i] *= .9; mv(s, i, 4); if (!s.on[i]) return; if (st === 1) { s.vb[i] = 0; if (s.tm[i] <= 0) { calm(s, i, 2, 10); s.vx[i] -= cos(s.an[i]) * 2; s.vy[i] -= sin(s.an[i]) * 2; say(s, 'f_jet', i); } return; }
      if (st === 3) { s.vb[i] = s.tm[i] / 60; if (s.tm[i] <= 0) calm(s, i, 0, 80); return; }
      s.vb[i] = 1 - s.tm[i] / 10; const c = cos(s.an[i]), q = sin(s.an[i]), L = 58 * s.vb[i]; for (let z = 10; z <= L + 6; z += 10) { const X = x + c * z, Y = y + q * z; s.near(X, Y, 6, j => { const t = s.ty[j]; if (j === i || !plain(t) || still(t) || t === A.mavir) return; s.vx[j] = c * 5; s.vy[j] = q * 5; if (foeType(t)) { if (s.stun[j] < k + 20) s.hit(j, 5 * tough(s, j), 0, 0, false); s.stun[j] = k + 80; } }); const h = cell(s, X, Y, 4); if (h) for (const e of s.s.cells) { e.vx += c * 1.1; e.vy += q * 1.1; } }
      if (s.tm[i] <= 0) { calm2(s, i, 3, 60); s.vb[i] = 1; }
    },
    [A.thiom](s, i, k) { // vc: buds at the tip
      stem(s, i, 30, .05); if (s.vc[i] < 0) s.vc[i] = 3; const x = s.x[i], y = s.y[i], o = cell(s, x, y, 34), od = N.d; if (o && od < 9 && dashed(s) && s.pt[i] <= k) { s.pt[i] = k + 30; if (s.vc[i] > 0) { s.vc[i]--; s.tm[i] = 0; s.vb[i] = 0; s.drop(x, y, 5, 5); say(s, 'f_thiom', i); s.fx('pop', x, y, A.thiom); } return; }
      if (s.vc[i] < 3 && (s.vb[i] += 1 / 1500) >= 1) { s.vb[i] = 0; s.vc[i]++; } if (o && (k + i) % 20 === 0) { const f = s.fi(x, y); for (const p of [0, 1, -1, FW, -FW]) if (f + p >= 0 && f + p < FN && !s.block[f + p]) s.su[f + p] = min(1, s.su[f + p] + .22); if (od < 14) ally(s, i, 'thiom'); }
    },
  };
  // What rides along with you: 1 viruses, 2 a spore, 3 chloroplasts. They are all drawn, so what you see circling is what you have.
  function riders(s, st) { let n = 0; for (let j = 0; j < s.n; j++) if (s.on[j] && s.ty[j] === A.mavir && s.va[j] === st) n++; return n; }
  function give(s, x, y, st, T, most) { if (s.over || riders(s, st) >= most) return false; const j = make(s, A.mavir, x, y, 0); if (j < 0) return false; s.va[j] = st; s.tm[j] = T; return true; }
  const rider = (s, st) => { if (s.cnt[A.mavir]) for (let j = 0; j < s.n; j++) if (s.on[j] && s.ty[j] === A.mavir && s.va[j] === st) return j; return -1; };
  // A phage reaches you: a virus that rides along takes it, and two new ones come out.
  function guard(s, i) { const j = rider(s, 1); if (j < 0) return false; const x = s.x[i], y = s.y[i]; s.remove(i); s.remove(j); s.fx('pop', x, y, 2); say(s, 'f_mavir', j); if (s.cnt[A.mavir] < 20) for (const q of [-1, 1]) { const n = make(s, A.mavir, x, y, 0); if (n >= 0) { s.vx[n] = q; s.vy[n] = -1; } } return true; }
  // Your nucleus dies with a spore on board: the spore opens and you go on.
  function spare(s, c) { const j = rider(s, 2); if (j < 0) return false; s.remove(j); c.hp = c.max * .6; s.s.inv = 150; s.fx('glass', c.x, c.y, 60); s.snd('f_mend', c.x); s.ev('spore', c.x, c.y); return true; }
  // One is struck: every neighbour turns on whoever did it.
  function alarm(s, i, own) { s.near(s.x[i], s.y[i], 48, j => { if (s.ty[j] !== A.pseud || s.va[j] === 1 || s.pt[j] > s.tick) return; calm(s, j, 1, 54); s.vc[j] = own ? 1 : 0; }); }
  // Electric pulses in a biofilm carry far: loose bacteria swim towards it. 12 tiles of your own film are enough.
  function pulse(s) {
    const cx = s.s.x >> 2, cy = s.s.y >> 2; let n = 0, X = 0, Y = 0; for (let y = max(0, cy - 26); y < min(TH, cy + 26); y++) for (let x = max(0, cx - 36); x < min(TW, cx + 36); x++) if (s.g[y * TW + x] === FILM) { n++; X += x; Y += y; }
    if (n < 12) return; X = X / n * 4 + 2; Y = Y / n * 4 + 2; let m = 0; s.near(X, Y, 200, (j, dx, dy) => { const t = s.ty[j]; if (t !== 0 && t !== A.pseud && t !== A.chrom) return; const d = hypot(dx, dy); if (d < 16) return; m++; s.an[j] = atan2(-dy, -dx); s.vx[j] -= dx / d * 1.3; s.vy[j] -= dy / d * 1.3; }); if (!m) return; s.fx('trade', X, Y); if (abs(X - s.s.x) < 300) s.snd('f_pulse', X); if (!s.fa.pulse) { s.fa.pulse = 1; s.ev('pulse', X, Y); }
  }
  // What is left of a hit, or undefined when the species has no rule of its own.
  function hit(s, i, d, own) {
    const t = s.ty[i], st = s.va[i]; if (t === A.gastro) return st === 1 ? 0 : d; if (t === A.didin) return st === 3 ? d * .15 : d; if (t === A.bursa) return st === 1 ? d * 1.6 : d; if (t === A.bryo) return st === 2 ? 0 : d; if (t === A.mavir) return st ? 0 : d; if (t === A.thiom) return 0; if (t === A.pseud) { alarm(s, i, own && s.va[i] !== 1); return d; }
    if (t === A.nostoc) { if (st === 0) { s.va[i] = 1; s.vb[i] = 0; s.vc[i] = 1; say(s, 'f_shut', i); } return 0; } if (t === A.synura && !st && own) { burst(s, i); return 0; }
    if (t === A.diffl && s.vb[i] > 0) { if (!own) return 0; s.vb[i] -= .34 + d * .01; say(s, 'f_shell', i); if (s.vb[i] <= .05) { s.vb[i] = 0; s.drop(s.x[i], s.y[i], 6, 6); say(s, 'f_diffl', i); s.fx('crumb', s.x[i], s.y[i], [SOFT, SOFT, SULF, BONE][max(0, s.vc[i])]); } return 0; }
  }
  function die(s, i, eaten) {
    const t = s.ty[i], x = s.x[i], y = s.y[i], F = s.fa; for (const k of ['ray', 'sip', 'suck', 'trap']) if (F[k]) delete F[k][i]; if (t === A.pseud && eaten) alarm(s, i, false); if (eaten) return;
    if (t === A.chrom) { const f = s.fi(x, y); s.su[f] = min(1, s.su[f] + .3); } else if (t === A.stentor && s.va[i] !== 3) halves(s, i, t, 4.5, 3, 8); else if ((t === A.plana || t === A.closte) && s.va[i] !== 2) halves(s, i, t, 5, 2, t === A.plana ? 12 : 4);
    else if (t === A.mesod && s.va[i] === 1 && cell(s, x, y, 60)) { if (give(s, x, y, 3, 1800, 4)) { say(s, 'f_steal', i); ally(s, i, 'mesod'); } }
    else if (t === A.myxo && s.va[i] === 2) { const near = cell(s, x, y, 70), mine = near && give(s, x, y, 2, 0, 1); if (mine) ally(s, i, 'myxo'); say(s, 'f_spores', i); for (let q = mine ? 1 : 0; q < s.vc[i] && s.cnt[t] < 60; q++) { const a = q * 2.4, X = x + cos(a) * 9, Y = y + sin(a) * 9; if (s.sol(X, Y)) continue; const j = make(s, t, X, Y, a); if (j < 0) break; s.va[j] = 3; s.sz[j] = 2.5; s.hp[j] = 1; s.vb[j] = s.r() * .3; s.vx[j] = cos(a) * 2; s.vy[j] = sin(a) * 2; } }
    else if (t === A.bryo && s.va[i] !== 2) for (const q of [-1, 1]) { const X = x + cos(s.an[i]) * 9 + q * 7, Y = y + sin(s.an[i]) * 9; if (s.sol(X, Y) || s.cnt[t] > 11) continue; const j = make(s, t, X, Y, 0); if (j >= 0) { calm(s, j, 2, 1300); s.sz[j] = 4; s.vx[j] = q; } }
  }
  // Once per tick: what still works on your body after the animal has let go.
  function tick(s) {
    const F = s.fa, k = s.tick; if (k % 150 === 75 && !s.over && !s.done) pulse(s); if (F.numb) for (const [c, t] of F.numb) { if (t < k || !s.s.cells.includes(c)) F.numb.delete(c); else if (!dashed(s)) { c.vx *= .8; c.vy *= .8; } }
    if (F.jet) { if (F.jet.t < k || s.over || s.done) F.jet = null; else for (const c of s.s.cells) { c.vx += (F.jet.x - c.vx) * .8; c.vy += (F.jet.y - c.vy) * .8; } }
  }
  // Starting state of a fresh one. hx and hy hold the spawn point until then.
  function init(s, i) {
    const t = s.ty[i], r = s.r; if (t === A.kentro) { s.vb[i] = r.r(.4, 1); s.hx[i] = r() * TAU; } else if (t === A.didin) s.hx[i] = s.hy[i] = 0; else if (t === A.gastro) { s.hx[i] = r.r(-1, 1); s.hy[i] = 0; } else if (t === A.bacill) s.tm[i] = r.i(20, 200); else if (t === A.bursa || t === A.synura || t === A.diffl) s.hx[i] = r() * TAU;
    else if (t === A.wmite || t === A.nibbl) s.hx[i] = 0; else if (t === A.myxo) s.hx[i] = s.tick - r.i(0, 900); else if (t === A.mesod) s.va[i] = +(r() < .7); else if (t === A.stentor) { s.vb[i] = 1; s.vc[i] = 0; } else if (t === A.copep) s.vc[i] = 2; else if (t === A.bryo) s.vb[i] = r.r(0, .8);
  }
  return { STEP, hit, die, tick, init, sated, guard, spare };
}
