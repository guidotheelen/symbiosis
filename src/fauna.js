// ECOLOGY TEAM: the other animals. Species rows, behaviour and casts per stratum. The sim owns the arrays, this file owns what lives in ids 8 to 35; 36 to 63 are in fauna-micro.js.
// Contract: docs/ROUND5.md. va = state, vb = progress 0..1, vc = link or index, hx,hy = second body point, stun = tick until which it stands still.
// No imports from data.js or sim.js (data.js builds its tables from FAUNA), no state in this module, no Math.random: only sim.r.
import { MICRO, micro, row } from './fauna-micro.js'; import { hypot, clamp } from './px.js';
import { TW, TH, T, WW, WH, W, SOFT, DET, FILM, MAT, solid } from './gen.js';
const { max, min, sin, cos, sqrt, abs, PI, atan2, floor } = Math, TAU = PI * 2, FW = TW >> 1, FH = TH >> 1, FN = FW * FH, TOP = 84;
const ROD = 0, CLOST = 1, PHAGE = 2, CILIATE = 3, AMOEBA = 4, CYST = 5, SEG = 6, TITAN = 7;
// hp, r hit radius, sp speed, dmg per bite, bio and e food value, burst = phages when it bursts (0: phages cannot infect it)
// Who eats whom: only pairs that hold up in docs/FACTS6.md and that meet in a stratum. The rows 36 and up carry their own list.
const EATS = { folli: ['rod', 'clost', 'vampi', 'chrom'], vampi: ['chrom'], spiros: ['rod'], vorti: ['rod', 'clost'], lacry: ['param', 'eugle'], foram: ['rod'], kino: ['rod'], nocti: ['rod', 'eugle'], gromia: ['rod', 'beggi'], noose: ['elegans'], dicty: ['rod'], elegans: ['rod'], physar: ['rod'], philod: ['rod'], milnes: ['elegans', 'philod', 'eugle'], hydra: ['elegans', 'copep'] };
export const FAUNA = [
  row('pyroc', 'Pyrococcus furiosus', 'prey', 2, 3.5, .7, 0, 2.2, 3, { burst: 2 }, 'A school that turns as one. Drive it into a corner.', 'It grows best at 100 degrees Celsius. Its name means rushing fireball.'),
  row('folli', 'Folliculinopsis sp.', 'neutral', 40, 7, 0, 0, 6, 6, { still: 1 }, 'Its current draws in everything small, and it spits out food. A touch shuts it.', 'It carpets the rock around deep sea vents in blue mats.'),
  row('beggi', 'Beggiatoa alba', 'neutral', 12, 4.5, .36, 0, 1.6, 4, { still: 1 }, 'Glides towards sulfide and drinks it. Cut in two, both halves live.', 'It stores sulfur as bright grains inside its own cells.'),
  row('pyrod', 'Pyrodictium abyssi', 'neutral', 10, 5, 0, 0, 2, 3, { still: 1 }, 'Its tubes hold whatever swims through. A dash tears them.', 'Its cells are joined by hollow tubes and grow at up to 110 degrees Celsius.'),
  row('vampi', 'Vampirococcus lugosii', 'threat', 9, 3.5, .8, 1.5, .8, 2, {}, 'Sticks to your cells and drinks energy. A dash shakes it off.', 'It lives on the outside of other bacteria and sucks them empty.'),
  row('asgard', 'Promethearchaeum syntrophicum', 'helps', 90, 7, .1, 0, 14, 10, { rare: 1, still: 1 }, 'Rest in its arms and it hands over a partner. That one needs oxygen, higher up.', 'It took twelve years to grow in the lab. Its kin gave rise to all complex cells.'),
  row('volvox', 'Volvox aureus', 'neutral', 60, 18, .22, 0, 9, 10, {}, 'Breathes out oxygen that burns anaerobes. It bursts into its own young.', 'Hundreds of cells swim as one ball, with the next generation growing inside.'),
  row('spiros', 'Spirostomum ambiguum', 'neutral', 40, 6, .3, 0, 6, 8, { burst: 6 }, 'When startled it snaps short and throws toxin at your enemies. Its neighbours follow.', 'It shrinks to under half its length in about five thousandths of a second.'),
  row('vorti', 'Vorticella campanula', 'helps', 14, 6, 0, 0, 3, 4, { still: 1 }, 'Sweeps phages and small bacteria out of the water around it.', 'Its stalk recoils faster, for its size, than any muscle.'),
  row('lacry', 'Lacrymaria olor', 'threat', 75, 8, .16, 10, 8, 8, { burst: 8 }, 'Strikes with its neck. While the neck is slack it is easily hurt.', 'Its neck can reach 30 times its own body length. The name means tear of a swan.'),
  row('dicki', 'Dickinsonia costata', 'neutral', 600, 22, .24, 0, 40, 30, { rare: 1, still: 1 }, 'Grazes a road of food through soft ground.', 'Traces of cholesterol in a fossil suggest that it was an animal.'),
  row('foram', 'Elphidium crispum', 'threat', 200, 12, .24, 9, 14, 12, { still: 1 }, 'Its shell turns hits away. The open face is soft, and it pulls.', 'One cell builds a spiral shell of many rooms.'),
  row('kino', 'Echinoderes dujardinii', 'threat', 95, 6, .46, 10, 8, 8, { still: 1 }, 'Digs through soft ground and breaks out with its hooks first.', 'A mud dragon pulls itself forward by turning its head inside out.'),
  row('dinop', 'Dinophysis acuminata', 'threat', 60, 7, .8, 0, 7, 8, { burst: 5 }, 'Steals a partner out of your cell. Kill the thief to get it back.', 'It runs on chloroplasts stolen from its prey, which stole them first.'),
  row('nocti', 'Noctiluca scintillans', 'helps', 16, 11, .12, 0, 5, 5, { burst: 6 }, 'Bump it and its flash stuns every threat nearby.', 'Its flash may work as an alarm that calls something larger to its attackers.'),
  row('gromia', 'Gromia sphaerica', 'neutral', 900, 22, .55, 0, 40, 30, { rare: 1, still: 1 }, 'A rolling cell that crushes what is in its way. It only pushes you aside.', 'Its tracks on the sea floor look like fossil trails 1.8 billion years old.'),
  row('noose', 'Drechslerella dactyloides', 'threat', 85, 7, 0, 5, 6, 8, { still: 1 }, 'Its ring closes on whatever swims in, friend or enemy. A dash breaks you free.', 'Three cells swell in a tenth of a second and strangle a worm.'),
  row('elegans', 'Caenorhabditis elegans', 'prey', 12, 5, .7, 0, 8, 9, {}, 'Eats bacteria and turns away at a touch. A big meal.', 'The adult hermaphrodite has 959 body cells, and we know the origin of each one.'),
  row('dicty', 'Dictyostelium discoideum', 'threat', 10, 3.5, .4, 6, 1.2, 2, { burst: 2 }, 'Harmless alone. Hungry, they join into a slug that hunts.', 'Up to 100,000 cells crawl as one body. A fifth of them die to lift the rest.'),
  row('folsom', 'Folsomia candida', 'neutral', 70, 9, .3, 0, 10, 10, { still: 1 }, 'Its leap stuns threats where it lands. It carries Streptomyces along.', 'The smell of rain lures it to Streptomyces, whose spores it then spreads.'),
  row('strepto', 'Streptomyces coelicolor', 'helps', 40, 9, 0, 0, 5, 6, { still: 1 }, 'Its antibiotic kills bacteria around it. It does not stop phages here.', 'Most antibiotics from nature come from its family.'),
  row('physar', 'Physarum polycephalum', 'helps', 300, 14, 0, 0, 20, 20, { still: 1, rare: 1 }, 'Feed it, and it grows a vein along the shortest way to something good.', 'It finds the shortest path through a maze without a single nerve cell.'),
  row('philod', 'Philodina roseola', 'threat', 230, 9, .46, 10, 14, 12, { still: 1 }, 'Its wheels draw everything into its jaws. Swim out sideways.', 'Its whole group has lived without males for tens of millions of years.'),
  row('milnes', 'Milnesium tardigradum', 'threat', 400, 11, .45, 14, 24, 18, { still: 1 }, 'Hunts other animals. Badly hurt, it dries into a shell and wakes again.', 'As a dried tun a water bear survives the vacuum of space.'),
  row('hydra', 'Hydra viridissima', 'threat', 240, 9, 0, 7, 14, 12, { still: 1 }, 'Its arms sting and haul you in, unless you host cnidocysts too. It leaves two buds.', 'It is green from algae living in its cells. Some of its kin show no sign of ageing.'),
  row('mite', 'Protacarus crani', 'helps', 40, 6, .5, 0, 4, 4, {}, 'Stay close to it and it guards you for a minute.', 'The oldest known mite, from a hot spring 410 million years ago.'),
  row('elysia', 'Elysia chlorotica', 'helps', 400, 22, .14, 0, 40, 40, { rare: 1, still: 1 }, 'Spreads in the light. Beside it your cells heal.', 'A slug that eats algae and keeps their chloroplasts working for months.'),
  row('eugle', 'Euglena gracilis', 'prey', 5, 4.5, .4, 0, 3.4, 5, { burst: 3 }, 'Gathers in the light and corkscrews away from your shadow.', 'In the light it feeds like a plant. In the dark it soaks up food through its skin.'),
].map(q => EATS[q.key] ? { ...q, eats: EATS[q.key] } : q).concat(MICRO);
export const A = Object.fromEntries(FAUNA.map((q, i) => [q.key, TITAN + 1 + i])); // key -> id
// Who lives where. n0 groups at the start, n group size, max alive, w weight of later arrivals, from = seconds before a later arrival, far = px from the start.
// by = the first group lives in sight of the start. hab = the shelter it likes (sim.w.habs). prey = it only comes where there is food for it.
const c = (key, n0, n, mx, w = 1, from = 0, o = {}) => ({ t: A[key], n0, n, max: mx, w, from, ...o });
export const CAST = [
  [c('pyroc', 5, [8, 12], 55, 1.1, 0, { by: 1 }), c('folli', 5, [1, 3], 12, .4, 0, { at: 'wall' }), c('beggi', 5, [6, 9], 60, .6), c('pyrod', 3, [5, 7], 28, .4, 30, { far: 230 }), c('vampi', 0, [2, 4], 16, 1.6, 55), c('chrom', 4, [7, 11], 48, .9, 0, { hab: 'veil', by: 1 }), c('magneto', 4, [8, 12], 44, 1.6, 0, { by: 1 }), c('tubew', 6, [1, 3], 14, .3, 0, { at: 'wall', hab: 'veil', by: 1 }), c('asgard', 1, [1, 1], 1, 0, 0, { y: [.3, .8] }), c('thiom', 4, [1, 1], 8, .3, 0, { at: 'wall', hab: 'veil', by: 1 })],
  [c('volvox', 5, [1, 1], 9, .5), c('spiros', 4, [2, 4], 20, .6), c('vorti', 5, [3, 4], 22, .4, 0, { at: 'wall' }), c('lacry', 5, [1, 2], 10, 1.3, 30, { far: 200 }), c('eugle', 4, [5, 8], 36, .8), c('beggi', 2, [5, 8], 24, .3), c('vampi', 0, [3, 5], 18, .8, 40), c('param', 6, [2, 4], 22, 1.2, 0, { by: 1 }), c('didin', 3, [1, 1], 6, .5, 0, { prey: 1 }), c('peran', 4, [1, 2], 9, .5, 0, { hab: 'net', by: 1 }), c('bacill', 4, [1, 1], 6, .3, 0, { hab: 'net', far: 130 }), c('synura', 4, [1, 2], 12, .5), c('nostoc', 4, [1, 2], 9, .2, 0, { at: 'wall', hab: 'net' }), c('chrom', 2, [6, 9], 20, .4), c('dicki', 1, [1, 1], 1, 0, 0, { y: [.3, .85] }), c('mesod', 5, [2, 3], 18, .9, 0, { by: 1 }), c('nibbl', 2, [2, 3], 12, .5, 35, { far: 200 }), c('halte', 2, [1, 2], 8, .3), c('thiom', 2, [1, 1], 5, .2, 0, { at: 'wall' })],
  [c('foram', 6, [1, 2], 11, .9, 20, { far: 170 }), c('kino', 4, [2, 2], 11, 1, 25, { far: 200 }), c('dinop', 3, [1, 2], 6, .9, 30, { far: 200 }), c('nocti', 6, [2, 4], 24, .8, 0, { by: 1 }), c('beggi', 2, [6, 9], 24, .2), c('helio', 4, [1, 1], 6, .5, 20, { far: 180, hab: 'shell' }), c('dilep', 3, [1, 1], 5, .6, 25, { far: 220 }), c('coleps', 3, [4, 6], 26, .7, 25, { far: 180, hab: 'floc' }), c('gastro', 13, [2, 3], 46, 2.4, 0, { hab: 'floc', by: 1 }), c('kentro', 5, [1, 2], 9, .4, 0, { by: 1 }), c('copep', 2, [1, 1], 3, .4, 20, { far: 160 }), c('bryo', 4, [1, 2], 8, .2, 0, { at: 'wall' }), c('gromia', 1, [1, 1], 1, 0, 0, { y: [.35, .85] }), c('mavir', 4, [3, 4], 18, .6, 0, { by: 1 }), c('mesod', 3, [2, 3], 14, .6), c('nibbl', 3, [2, 4], 16, .7, 25, { far: 200 }), c('eryth', 3, [1, 1], 6, .4, 0, { by: 1 })],
  [c('noose', 11, [1, 3], 26, .9, 0, { at: 'wall', far: 130 }), c('elegans', 5, [2, 3], 16, .9, 0, { by: 1 }), c('dicty', 5, [10, 14], 110, 1.4, 20, { far: 170 }), c('folsom', 4, [1, 1], 7, .6), c('strepto', 5, [1, 1], 11, .2, 0, { at: 'wall' }), c('mite', 2, [1, 1], 3, .3), c('kino', 2, [2, 3], 10, .9, 60, { far: 200 }), c('foram', 2, [1, 1], 6, .5, 60, { far: 200 }), c('blepha', 5, [4, 6], 34, 1.1, 20, { far: 170, hab: 'floc' }), c('vampy', 3, [1, 1], 5, .5, 20, { far: 150, hab: 'grain' }), c('coleps', 2, [4, 6], 16, .5, 40, { far: 180, hab: 'floc' }), c('aeolo', 5, [2, 5], 26, .9, 0, { by: 1 }), c('plana', 4, [1, 1], 8, .5), c('diffl', 5, [1, 2], 10, .4, 0, { hab: 'grain' }), c('nostoc', 4, [1, 2], 8, .2, 0, { at: 'wall', hab: 'grain', by: 1 }), c('physar', 1, [1, 1], 1, 0, 0, { y: [.45, .85] }), c('myxo', 3, [7, 9], 40, .8, 20, { far: 180 }), c('pseud', 5, [4, 6], 32, .7)],
  [c('philod', 5, [1, 2], 17, 1.7, 20, { far: 200 }), c('milnes', 4, [1, 2], 10, 1.3, 30, { far: 230 }), c('hydra', 7, [1, 2], 18, .9, 0, { at: 'wall', far: 170 }), c('mite', 3, [1, 1], 5, .5, 0, { by: 1 }), c('eugle', 3, [6, 9], 34, .7), c('vorti', 2, [3, 4], 12, .3, 0, { at: 'wall' }), c('folsom', 1, [1, 1], 3, .3), c('elegans', 2, [1, 3], 8, .4), c('nocti', 2, [2, 3], 8, .2), c('lacry', 2, [1, 2], 7, .6, 60, { far: 200 }), c('strepto', 1, [1, 1], 4, .1, 0, { at: 'wall' }), c('param', 5, [2, 4], 20, 1, 0, { by: 1 }), c('stentor', 5, [1, 2], 11, .3, 0, { at: 'wall', hab: 'moss', by: 1 }), c('closte', 4, [1, 2], 8, .4, 0, { hab: 'moss' }), c('collo', 5, [1, 2], 10, .5, 0, { at: 'wall', far: 150, hab: 'moss' }), c('suct', 4, [1, 2], 10, .5, 0, { at: 'wall', far: 150, hab: 'moss' }), c('actino', 4, [1, 2], 8, .8, 20, { far: 180 }), c('bursa', 2, [1, 1], 4, .6, 25, { far: 220 }), c('wmite', 3, [1, 1], 4, .4), c('copep', 2, [1, 1], 3, .4, 20, { far: 160 }), c('synura', 3, [1, 1], 8, .4), c('elysia', 1, [1, 1], 1, 0, 0, { y: [.3, .8] }), c('halte', 4, [2, 2], 14, .6, 0, { by: 1 }), c('pseud', 3, [4, 6], 20, .4), c('mavir', 3, [3, 4], 16, .5)],
];

// ---- shared tools ------------------------------------------------------------
const small = t => t === CLOST || t === PHAGE || t === A.vampi, food = t => t === ROD || small(t) || t === A.pyroc || t === A.eugle || t === A.dicty || t === A.chrom;
// Animals hurt each other in proportion: the sim makes threats tougher per stratum, and helpers must keep up.
const tough = (s, j) => { const t = s.ty[j]; return s.maxHp(t) / s.rows[t].hp; };
const isBoss = t => t === SEG || t === TITAN, still = t => t > 7 ? !!FAUNA[t - 8].still : t === CYST, rare = t => t > 7 && !!FAUNA[t - 8].rare;
const foeType = t => (t > ROD && t < CYST) || (t > 7 && !!FAUNA[t - 8].threat);
const dig = t => t === SOFT || t === DET || t === MAT;
const say = (s, n, i) => { if (abs(s.x[i] - s.s.x) < 300 && abs(s.y[i] - s.s.y) < 200) s.snd(n, s.x[i]); }; // only what is on or near the screen
const wide = (s, x, y, q) => !s.sol(x, y) && !(q && (s.sol(x - q, y) || s.sol(x + q, y) || s.sol(x, y - q) || s.sol(x, y + q)));
const turn = (a, want, v) => a + clamp((((want - a + PI) % TAU) + TAU) % TAU - PI, -v, v), off = (a, b) => abs((((a - b + PI) % TAU) + TAU) % TAU - PI);
// Biofilm holds threats up until they have eaten through.
const gnaw = (s, i, x, y) => { if (FAUNA[s.ty[i] - 8].threat && s.tile(x, y) === FILM) s.chew(x, y, 5, i); };
// Move by its own speed. A body keeps q px from walls when it can; it never ends inside one. Returns true when something stopped it.
function mv(s, i, q = 0) {
  let x = s.x[i], y = s.y[i], vx = s.vx[i], vy = s.vy[i], stop = false; const m = hypot(vx, vy); if (m > 3.8) { vx *= 3.8 / m; vy *= 3.8 / m; }
  if (s.sol(x, y)) { free(s, i); return true; } if (q && !wide(s, x, y, q)) q = 0;
  if (wide(s, x + vx, y, q)) x += vx; else { gnaw(s, i, x + vx + Math.sign(vx) * q, y); vx *= -.3; stop = true; }
  if (wide(s, x, y + vy, q)) y += vy; else { gnaw(s, i, x, y + vy + Math.sign(vy) * q); vy *= -.3; stop = true; }
  s.x[i] = clamp(x, 10, WW - 10); s.y[i] = clamp(y, 14, WH - 10); s.vx[i] = vx; s.vy[i] = vy; return stop;
}
// Buried (the ground around it changed): step to the nearest open water, or be gone.
function free(s, i) { for (let r = 4; r < 72; r += 4) for (let k = 0; k < 12; k++) { const a = k / 12 * TAU + i, x = s.x[i] + cos(a) * r, y = s.y[i] + sin(a) * r; if (x > 12 && y > 16 && x < WW - 12 && y < WH - 12 && !s.sol(x, y)) { s.x[i] = x; s.y[i] = y; s.vx[i] = s.vy[i] = 0; return; } } s.remove(i); }
const steer = (s, i, ax, ay, sp, k = .1) => { const d = hypot(ax, ay) || 1; s.vx[i] += (ax / d * sp - s.vx[i]) * k; s.vy[i] += (ay / d * sp - s.vy[i]) * k; };
// Scratch results, always written before they are read. G: a direction (trail, slope). N: the vector to your nearest cell.
const G = { x: 0, y: 0, f: 0 }, N = { d: 0, x: 0, y: 0 };
// Down (dir 1) or up (-1) the distance field around you.
// You hide in debris: from further away nobody finds you.
const lost = (s, x, y) => s.hid && hypot(s.s.x - x, s.s.y - y) > 40;
function trail(s, i, dir = 1) { const F = s.flow, B = s.block, o = s.fi(s.x[i], s.y[i]), cx = o % FW; G.x = G.y = 0; G.f = lost(s, s.x[i], s.y[i]) ? 9999 : F[o]; if (G.f > 9998) return; let b = F[o] * dir; for (let j = -1; j < 2; j++) for (let q = -1; q < 2; q++) { if (cx + q < 0 || cx + q >= FW) continue; const m = o + j * FW + q; if (m < 0 || m >= FN || B[m] || (j && q && (B[o + q] || B[o + j * FW]))) continue; const v = F[m] * dir; if (v < b && F[m] < 9999) { b = v; G.x = q; G.y = j; } } }
function slope(s, i, f) { const o = s.fi(s.x[i], s.y[i]), g = q => q >= 0 && q < FN && !s.block[q] ? f[q] : f[o]; G.x = g(o + 2) - g(o - 2); G.y = g(o + 2 * FW) - g(o - 2 * FW); }
const reach = s => 14 + sqrt(s.s.cells.length) * 10;
// Nearest cell of yours within r of a point, measured to its membrane, or null.
function cell(s, x, y, r) { const b = s.s; if (s.hid) r = min(r, 40); if (s.over || abs(b.x - x) > r + reach(s) || abs(b.y - y) > r + reach(s)) return null; let q = null, bd = r; for (const o of b.cells) { const d = hypot(o.x - x, o.y - y) - o.r; if (d < bd) { bd = d; q = o; N.x = o.x - x; N.y = o.y - y; } } N.d = bd; return q; }
const dashed = s => s.s.dash > 0;
// Your dash runs into it, once per dash and animal.
function rammed(s, i, k = 1) { if (!dashed(s) || s.pt[i] > s.tick) return false; s.pt[i] = s.tick + 16; const b = s.s, d = hypot(b.dx, b.dy) || 1; s.hit(i, b.dashDmg * k, b.dx / d * 2.2, b.dy / d * 2.2); return true; }
function bite(s, i, o, dmg, cd) { if (s.pt[i] > s.tick) return false; s.pt[i] = s.tick + cd; const l = s.run.level; s.hurt(o, dmg * (1 + l * .36) * [1, .95, .78, 1.2, 1.32][l], FAUNA[s.ty[i] - 8].n, s.x[i], s.y[i]); return true; }
// Water drawn towards x,y inside a cone round an (half angle w; over 3 = from all sides). Moves your cells and everything light.
function draw(s, i, x, y, R, w, body, rest, an) {
  if (body) for (const o of s.s.cells) { const dx = x - o.x, dy = y - o.y, d = hypot(dx, dy) || 1; if (d > R || (w < 3 && off(atan2(-dy, -dx), an) > w)) continue; const f = body * (1.15 - d / R); o.vx += dx / d * f; o.vy += dy / d * f; }
  s.near(x, y, R, (j, dx, dy) => { if (j === i || !food(s.ty[j])) return; const d = hypot(dx, dy) || 1; if (w < 3 && off(atan2(dy, dx), an) > w) return; const f = max(0, rest * (1.1 - d / R)); s.vx[j] -= dx / d * f; s.vy[j] -= dy / d * f; });
}
// Crumbs (rods, clostridia, phages) just vanish in a filter feeder; for a grazer they are the meal. Real prey goes through sim.eat: it fills the gut, heals, and is digested.
const GRAZER = new Set([A.param, A.peran, A.gastro, A.aeolo, A.diffl, A.blepha]), swallow = (s, i, j) => { const t = s.ty[j]; if (s.rows[t].bio >= 2 || GRAZER.has(s.ty[i])) return s.eat(i, j); if (!s.on[j]) return false; s.fx('pop', s.x[j], s.y[j], t); s.remove(j); return true; };
// Swallow small things at a mouth. Returns how many.
function gulp(s, i, x, y, r, ok = food) { let n = 0; s.near(x, y, r, j => { if (j === i || !ok(s.ty[j]) || s.sz[j] > 7) return; if (swallow(s, i, j)) n++; }); return n; }
function stun(s, x, y, r, t) { s.near(x, y, r, j => { if (foeType(s.ty[j])) s.stun[j] = s.tick + t; }); }
export function lamp(s, x, y, r) { const o = s.fi(x, y); for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const q = o + b * FW + a; if (q >= 0 && q < FN && a * a + b * b <= r * r) s.lum[q] = 1; } }
const calm = (s, i, st, t) => { s.va[i] = st; s.vb[i] = 0; s.tm[i] = t; };
// A soft heavy body pushes your cells out of its way.
function shove(s, i, R, k = .25) { for (const o of s.s.cells) { const dx = o.x - s.x[i], dy = o.y - s.y[i], d = hypot(dx, dy) || 1, g = R + o.r - d; if (g > 0) { o.vx += dx / d * min(1.2, g * k); o.vy += dy / d * min(1.2, g * k); } } }
// Eat a disc of soft ground. Margins, hard matter and the seal are never touched.
function chewGround(s, x, y, r, feed = 0) { const cx = x >> 2, cy = y >> 2, q = Math.ceil(r / T); for (let b = -q; b <= q; b++) for (let a = -q; a <= q; a++) { const X = cx + a, Y = cy + b; if (hypot(a, b) * T > r || X < 4 || Y < 21 || X > TW - 5 || Y > TH - 5) continue; const m = Y * TW + X; if (!dig(s.g[m])) continue; s.put(m, W); if (feed && s.r() < feed) s.drop(X * T, Y * T, .7, 1.2); else if (s.r() < .12) s.fx('crumb', X * T, Y * T, SOFT); } }
// Anchored animals: when their wall is gone they sink until they find another.
function rooted(s, i) { if ((s.tick + i) % 12) return; const x = s.hx[i], y = s.hy[i]; for (let k = 0; k < 8; k++) if (s.sol(x + cos(k * PI / 4) * 7, y + sin(k * PI / 4) * 7)) return; if (y > WH - 20) return; s.hy[i] += 5; s.y[i] += 5; s.an[i] = turn(s.an[i], -PI / 2, .25); if (s.sol(s.x[i], s.y[i])) s.y[i] -= 5; }
// A hunter that has just had a real meal does not see you, except at a touch.
const prowl = (s, i, r) => { const o = cell(s, s.x[i], s.y[i], r); return o && N.d > 8 && NEW.sated(s, i, 4) ? null : o; };
// Prey nearer than you: go and swallow it. Returns true while it is busy with that.
function chase(s, i, o, R, sp, bend) {
  const j = s.hunt(i, R); if (j < 0) return false; const dx = s.x[j] - s.x[i], dy = s.y[j] - s.y[i], d = hypot(dx, dy); if (o && N.d < d) return false; if (d < s.sz[i] + s.sz[j] + 3) { swallow(s, i, j); return true; }
  s.an[i] = turn(s.an[i], atan2(dy, dx), bend); s.vx[i] = cos(s.an[i]) * sp; s.vy[i] = sin(s.an[i]) * sp; mv(s, i, 4); return true;
}
const linked = (s, i) => { const j = s.vc[i]; return j >= 0 && !!s.on[j] && s.ty[j] === s.ty[i] && s.gen[j] === s.vb[i]; };
const link = (s, i, j) => { s.vc[i] = j; s.vb[i] = j >= 0 ? s.gen[j] : 0; };
const wander = (s, i, every, sp, k = .06) => { if ((s.tick + i) % every === 0) s.an[i] += s.r.r(-1.1, 1.1); steer(s, i, cos(s.an[i]), sin(s.an[i]), sp, k); };
const face = (s, i) => { if (abs(s.vx[i]) + abs(s.vy[i]) > .05) s.an[i] = atan2(s.vy[i], s.vx[i]); };

// Hungry slime mould amoebae look for each other, and two that touch become one. Outside STEP, because a closure in there costs every animal in every tick.
function flock(s, i, x, y) { let n = 0, cx = 0, cy = 0; s.near(x, y, 120, j => { if (s.ty[j] !== A.dicty || j === i) return; const w = s.sz[j] > 7.5 ? 9 : 1; n += w; cx += (s.x[j] - x) * w; cy += (s.y[j] - y) * w; }); if (n > 3) { s.va[i] = 1; s.hx[i] = cx / n; s.hy[i] = cy / n; } else s.va[i] = 0; }
function merge(s, i, x, y, R) { s.near(x, y, 1, j => { if (j === i || s.ty[j] !== A.dicty || s.sz[j] > R || (s.sz[j] === R && j < i) || s.va[j] === 0) return; s.sz[i] = min(15, sqrt(R * R + s.sz[j] * s.sz[j] * .9)); s.hp[i] += s.hp[j] * 1.2; s.remove(j); if (R <= 7.5 && s.sz[i] > 7.5) { say(s, 'f_merge', i); s.va[i] = 2; } return false; }); }

// ---- behaviour: one function per species --------------------------------------
const STEP = {
  [A.pyroc](s, i, k, D) {
    const x = s.x[i], y = s.y[i], o = cell(s, x, y, 52); if (o && N.d < 5) { s.hit(i, 9); return; }
    if (o && s.va[i] !== 1 && s.tm[i] <= 0) { s.va[i] = 1; s.tm[i] = 46; if (i % 4 === 0) say(s, 'f_scatter', i); } else if (s.va[i] === 1 && s.tm[i] <= 0) { s.va[i] = 0; s.tm[i] = 70; } // a burst, then it is tired: chase it twice
    if ((k + i) % 5 === 0) {
      let n = 0, ax = 0, ay = 0, cx = 0, cy = 0, sx = 0, sy = 0; s.near(x, y, 30, (j, dx, dy) => { if (j === i || s.ty[j] !== A.pyroc) return; n++; ax += s.vx[j]; ay += s.vy[j]; cx += dx; cy += dy; const d = hypot(dx, dy) || 1; if (d < 11) { sx -= dx / d; sy -= dy / d; } if (n > 13) return false; });
      if (s.r() < .1) s.an[i] += s.r.r(-1, 1); let gx = cos(s.an[i]) * .5, gy = sin(s.an[i]) * .5; if (n) { gx += ax / n * 1.6 + cx / n * .03 + sx * .7; gy += ay / n * 1.6 + cy / n * .03 + sy * .7; } if (o && s.va[i] === 1) { gx -= N.x / 14; gy -= N.y / 14; } s.an[i] = atan2(gy, gx);
    }
    steer(s, i, cos(s.an[i]), sin(s.an[i]), s.va[i] === 1 ? 1.75 : D.sp, .14); if (mv(s, i) && s.on[i]) s.an[i] = atan2(s.vy[i], s.vx[i]) + s.r.r(-.4, .4);
  },
  [A.folli](s, i, k) {
    rooted(s, i); s.x[i] = s.hx[i]; s.y[i] = s.hy[i]; const c = cos(s.an[i]), q = sin(s.an[i]), mx = s.x[i] + c * 13, my = s.y[i] + q * 13;
    if (cell(s, mx, my, 5)) { if (s.va[i] === 0) say(s, 'f_shut', i); rammed(s, i); if (!s.on[i]) return; s.va[i] = 1; s.tm[i] = 240; } if (s.va[i] === 1) { if (s.tm[i] <= 0) s.va[i] = 0; return; }
    if ((k + i) % 3 === 0) draw(s, i, mx, my, 90, 1.25, .1, .12, s.an[i]); if ((k + i) % 9 === 0) { s.vb[i] += gulp(s, i, mx, my, 7); if (s.vb[i] >= 3) { s.vb[i] = 0; s.drop(mx + cos(s.an[i] + .8) * 16, my + sin(s.an[i] + .8) * 16, 1.8, 3); } }
  },
  [A.beggi](s, i, k, D) {
    const o = cell(s, s.x[i], s.y[i], 1); if (o) { if (rammed(s, i) && !s.on[i]) return; o.vx += N.x * .02; o.vy += N.y * .02; }
    if (linked(s, i)) { const j = s.vc[i], dx = s.x[j] - s.x[i], dy = s.y[j] - s.y[i], d = hypot(dx, dy) || 1; if (d > 8) { const q = min(4, d - 8), X = s.x[i] + dx / d * q, Y = s.y[i] + dy / d * q; if (!s.sol(X, Y) || d > 15) { s.x[i] = X; s.y[i] = Y; } else if (!s.sol(X, s.y[i])) s.x[i] = X; else if (!s.sol(s.x[i], Y)) s.y[i] = Y; } if (s.sol(s.x[i], s.y[i]) && !s.sol(s.x[j], s.y[j])) { s.x[i] = s.x[j]; s.y[i] = s.y[j]; } s.an[i] = atan2(dy, dx); s.vx[i] = s.vy[i] = 0; return; }
    s.vc[i] = -1; const f = s.fi(s.x[i], s.y[i]); if ((k + i) % 6 === 0) { slope(s, i, s.su); const w = sin(k * .012 + i) * .9; if (hypot(G.x, G.y) > .004) s.an[i] = turn(s.an[i], atan2(G.y, G.x) + w * .6, .22); else s.an[i] += w * .05 + s.r.r(-.06, .06); if (s.su[f] > .03) { s.su[f] *= .86; if (s.hp[i] < D.hp * 2) s.hp[i] += .05; } }
    s.vx[i] = cos(s.an[i]) * D.sp; s.vy[i] = sin(s.an[i]) * D.sp; if (mv(s, i)) s.an[i] += (i & 1 ? 1 : -1) * .3;
  },
  [A.pyrod](s, i, k) {
    const x = s.hx[i] + sin(k * .013 + i) * 3, y = s.hy[i] + cos(k * .011 + i * 2) * 3; if (!s.sol(x, y)) { s.x[i] = x; s.y[i] = y; } else if (s.sol(s.x[i], s.y[i])) { free(s, i); s.hx[i] = s.x[i]; s.hy[i] = s.y[i]; } if (!s.on[i] || (cell(s, s.x[i], s.y[i], 5) && rammed(s, i) && !s.on[i])) return;
    if (!linked(s, i)) { if (s.vc[i] >= 0) link(s, i, -1); if ((k + i) % 420 === 0) { let b = -1, bd = 60; s.near(s.x[i], s.y[i], 52, (j, dx, dy) => { const d = hypot(dx, dy); if (j !== i && s.ty[j] === A.pyrod && s.vc[j] !== i && d < bd && s.los(s.x[i], s.y[i], s.x[j], s.y[j])) { bd = d; b = j; } }); if (b >= 0) link(s, i, b); } return; }
    const j = s.vc[i], x0 = s.x[i], y0 = s.y[i], dx = s.x[j] - x0, dy = s.y[j] - y0, L = hypot(dx, dy) || 1, near = (px, py) => { const q = clamp(((px - x0) * dx + (py - y0) * dy) / (L * L), 0, 1); return hypot(px - x0 - dx * q, py - y0 - dy * q); };
    if (abs(s.s.x - x0) < 90 + reach(s) && abs(s.s.y - y0) < 90 + reach(s)) for (const o of s.s.cells) if (near(o.x, o.y) < o.r) { if (dashed(s)) { link(s, i, -1); s.fx('spark', x0 + dx / 2, y0 + dy / 2); say(s, 'f_snap', i); return; } o.vx *= .74; o.vy *= .74; }
    if ((k + i) % 3 === 0) s.near(x0 + dx / 2, y0 + dy / 2, L / 2, q => { if (food(s.ty[q]) && near(s.x[q], s.y[q]) < 5) { s.vx[q] *= .3; s.vy[q] *= .3; } });
  },
  [A.vampi](s, i, k, D) {
    const L = s.fa.leech ||= {};
    if (s.va[i] === 1) {
      const h = L[i]; if (h && !h.c) { // on a purple bacterium: hold it, drain it, let the empty skin go
        const j = h.j, o = cell(s, s.x[i], s.y[i], 5); if (o && dashed(s)) rammed(s, i, 2); if (!s.on[i]) return; if (!s.on[j] || s.gen[j] !== h.n) { delete L[i]; calm(s, i, 0, 60); return; }
        s.stun[j] = k + 3; const c = cos(s.an[i]), q = sin(s.an[i]), x = s.x[j] - c * 7, y = s.y[j] - q * 7; if (!s.sol(x, y)) { s.x[i] = x; s.y[i] = y; } s.vx[i] = s.vy[i] = 0; s.vb[i] = .5 + .5 * sin(k * .15); if (s.tm[i] % 40 === 0) say(s, 'f_attach', i); if (s.tm[i] <= 0) { delete L[i]; s.eat(i, j, 500); calm(s, i, 0, 150); } return;
      }
      if (!h || !s.s.cells.includes(h.c) || dashed(s) || s.over) { delete L[i]; calm(s, i, 0, 110); s.vx[i] = -cos(s.an[i]) * 3; s.vy[i] = -sin(s.an[i]) * 3; if (dashed(s)) s.hit(i, 3); return; }
      h.a += .004; const x = h.c.x + cos(h.a) * (h.c.r + 2), y = h.c.y + sin(h.a) * (h.c.r + 2); if (!s.sol(x, y)) { s.x[i] = x; s.y[i] = y; } else h.a += .1; s.an[i] = h.a + PI; s.vb[i] = .5 + .5 * sin(k * .15); if ((k + i) % 40 === 0) { s.s.en = max(0, s.s.en - .5); say(s, 'f_attach', i); } if (s.s.en < 1) bite(s, i, h.c, D.dmg, 90); return;
    }
    const o = cell(s, s.x[i], s.y[i], 70), p = s.tm[i] <= 0 ? s.hunt(i, 160) : -1; if (p >= 0) {
      const dx = s.x[p] - s.x[i], dy = s.y[p] - s.y[i], d = hypot(dx, dy); if (!(o && N.d < d) && s.stun[p] <= k) { if (d < 10) { L[i] = { j: p, n: s.gen[p] }; s.an[i] = atan2(dy, dx); calm(s, i, 1, 150); say(s, 'f_attach', i); return; } steer(s, i, dx, dy, D.sp * 1.7, .14); mv(s, i); face(s, i); return; }
    }
    trail(s, i); if (o) cell(s, s.x[i], s.y[i], 70); if (o && s.tm[i] <= 0) { G.x = N.x; G.y = N.y; } else if (G.f > 90 || s.tm[i] > 0) { wander(s, i, 50, .3); mv(s, i); face(s, i); return; }
    if (o && N.d < 5) { if (rammed(s, i, 2)) return; let n = 0; for (const q in L) if (L[q].c) n++; if (n < 6) { L[i] = { c: o, a: atan2(-N.y, -N.x) }; s.va[i] = 1; say(s, 'f_attach', i); return; } }
    const m = hypot(G.x, G.y) || 1, w = sin(k * .12 + i) * .8; steer(s, i, G.x / m - G.y / m * w, G.y / m + G.x / m * w, D.sp * (o ? 1.6 : 1), .12); mv(s, i); face(s, i);
  },
  [A.asgard](s, i, k) {
    s.vx[i] = cos(k * .005 + i) * .08; s.vy[i] = sin(k * .007) * .08; mv(s, i, 5); s.an[i] += .002; if (s.va[i] === 2) return; const o = cell(s, s.x[i], s.y[i], 30);
    if (o && !dashed(s)) {
      s.va[i] = 1; s.vb[i] += 1 / 360; o.vx -= N.x * .002; o.vy -= N.y * .002; if (k % 40 === 0) { s.fx('trade', s.x[i], s.y[i]); s.snd('exchange', s.x[i]); }
      if (s.vb[i] >= 1) { s.va[i] = 2; const g = ['aerobe', 'rhizo', 'sulfur', 'spiro', 'bdello'].find(q => s.allowed(q)) || 'sulfur'; s.addWild(s.x[i] + N.x * .5, s.y[i] + N.y * .5, g, { rare: 1 }); s.drop(s.x[i], s.y[i], 9, 9); say(s, 'f_gift', i); s.ev('ally', s.x[i], s.y[i], 'asgard'); }
    } else { s.vb[i] = o ? 0 : max(0, s.vb[i] - 1 / 200); if (!s.vb[i]) s.va[i] = 0; }
  },
  [A.volvox](s, i, k, D) {
    const f = s.fi(s.x[i], s.y[i]), R = s.sz[i], full = D.hp * R / 18; if (R < 18) s.sz[i] += .0035; if (s.hp[i] < full) s.hp[i] += .012; s.vb[i] = clamp(1 - s.hp[i] / full, 0, 1);
    if ((k + i) % 20 === 0) { slope(s, i, s.lt); s.hx[i] = G.x * 20 + s.r.r(-.4, .4); s.hy[i] = G.y * 20 + s.r.r(-.4, .4) - .15; } if (abs(s.hx[i]) > 40) s.hx[i] = s.hy[i] = 0; steer(s, i, s.hx[i], s.hy[i], D.sp, .03); mv(s, i, R * .6); if (!s.on[i]) return; s.an[i] += .006;
    if ((k + i) % 8 === 0 && s.lt[f] > .05) for (const q of [0, 2, -2, 2 * FW, -2 * FW]) if (f + q > 0 && f + q < FN && !s.block[f + q]) s.o2[f + q] = min(1, s.o2[f + q] + .16 * R / 18);
    if (cell(s, s.x[i], s.y[i], R)) { if (rammed(s, i)) return; shove(s, i, R * .8, .06); s.vx[i] -= N.x * .004; s.vy[i] -= N.y * .004; }
  },
  [A.spiros](s, i, k, D) {
    const o = cell(s, s.x[i], s.y[i], 5), snap = () => { s.va[i] = 1; s.vc[i] = s.tm[i] = 26; }; if (o) { rammed(s, i); if (!s.on[i]) return; if (s.va[i] === 0 && s.tm[i] <= 0) snap(); }
    if (s.va[i] === 1) { s.vb[i] = clamp(1 - s.tm[i] / max(12, s.vc[i]), 0, 1); s.vx[i] *= .8; s.vy[i] *= .8; if (s.tm[i] <= 0) { calm(s, i, 2, 130); s.cloud(s.x[i], s.y[i], 2.6 * s.maxHp(CLOST) / 6, 30, 120); say(s, 'f_snap', i); s.fx('pop', s.x[i], s.y[i], 15); let n = 0; s.near(s.x[i], s.y[i], 100, j => { if (j !== i && s.ty[j] === A.spiros && s.va[j] === 0 && s.tm[j] <= 0) { s.va[j] = 1; s.tm[j] = s.vc[j] = 12 + n++ * 9; } }); } return; }
    if (s.va[i] === 2) { if (s.tm[i] <= 0) calm(s, i, 0, 200); return; }
    if ((k + i) % 24 === 0 && s.tm[i] <= 0) s.near(s.x[i], s.y[i], 8, j => { const t = s.ty[j]; if (t === CILIATE || t === AMOEBA || t === A.lacry) { snap(); return false; } });
    s.vx[i] += (cos(s.an[i]) * D.sp - s.vx[i]) * .08; s.vy[i] += (sin(s.an[i]) * D.sp - s.vy[i]) * .08; if (mv(s, i, 4)) s.an[i] += PI + s.r.r(-.5, .5); else s.an[i] += sin(k * .01 + i) * .004;
  },
  [A.vorti](s, i, k) {
    rooted(s, i); const w = s.va[i] ? .24 : 1; s.vb[i] += (w - s.vb[i]) * (s.va[i] ? .5 : .02); const L = 36 * s.vb[i], a = s.an[i] + sin(k * .021 + i) * .22, x = s.hx[i] + cos(a) * L, y = s.hy[i] + sin(a) * L; if (!s.sol(x, y)) { s.x[i] = x; s.y[i] = y; } else if (s.sol(s.x[i], s.y[i])) { s.x[i] = s.hx[i]; s.y[i] = s.hy[i]; }
    if (s.va[i]) { if (s.tm[i] <= 0) s.va[i] = 0; return; } if (cell(s, s.x[i], s.y[i], 2)) { say(s, 'f_shut', i); rammed(s, i); if (!s.on[i]) return; s.va[i] = 1; s.tm[i] = 80; return; }
    if ((k + i) % 4 === 0) draw(s, i, s.x[i], s.y[i], 74, 4, 0, .22, 0); if ((k + i) % 7 === 0) gulp(s, i, s.x[i], s.y[i], 7, t => t === ROD || small(t));
  },
  [A.lacry](s, i, k, D) {
    const x = s.x[i], y = s.y[i], st = s.va[i]; if (st < 2) { s.hx[i] = x + cos(s.an[i]) * 10; s.hy[i] = y + sin(s.an[i]) * 10; } const o = prowl(s, i, 92); if (o && N.d < 3 && rammed(s, i) && !s.on[i]) return;
    if (st === 0) {
      if (chase(s, i, o, 90, D.sp * 1.5, .07)) return; if (o && s.tm[i] <= 0 && N.d > 8 && s.los(x, y, x + N.x, y + N.y)) { calm(s, i, 1, 40); say(s, 'f_neck', i); return; }
      trail(s, i); if (G.f < 70 && G.f > 9) { steer(s, i, G.x, G.y, D.sp, .05); s.an[i] = turn(s.an[i], atan2(s.vy[i], s.vx[i]), .04); } else wander(s, i, 90, D.sp * .7, .04); mv(s, i, 4);
    } else if (st === 1) { s.vb[i] = 1 - s.tm[i] / 40; s.vx[i] *= .8; s.vy[i] *= .8; if (o && s.tm[i] > 13) s.an[i] = turn(s.an[i], atan2(N.y, N.x), .12); if (s.tm[i] <= 0) { calm(s, i, 2, 14); say(s, 'f_strike', i); } }
    else if (st === 2) {
      const L = 10 + (14 - s.tm[i]) * 6.6, a = s.an[i], hx = x + cos(a) * L, hy = y + sin(a) * L, wall = s.sol(hx, hy); if (!wall) { s.hx[i] = hx; s.hy[i] = hy; } else gnaw(s, i, hx, hy);
      s.near(hx, hy, 4, j => { if (j !== i && food(s.ty[j])) s.hit(j, 9 * tough(s, j), 0, 0, false); }); const q = cell(s, hx, hy, 4); if (q && !dashed(s)) bite(s, i, q, D.dmg, 40); if (q || wall || s.tm[i] <= 0) calm(s, i, 3, 85);
    } else { s.vb[i] = 1 - s.tm[i] / 85; const g = s.vb[i] < .55 ? 0 : .06; s.hx[i] += (x + cos(s.an[i]) * 10 - s.hx[i]) * g; s.hy[i] += (y + sin(s.an[i]) * 10 - s.hy[i]) * g; if (cell(s, s.hx[i], s.hy[i], 3) && rammed(s, i) && !s.on[i]) return; if (s.tm[i] <= 0) calm(s, i, 0, 100); }
  },
  [A.dicki](s, i, k, D) {
    if ((k + i) % 160 === 0) s.an[i] += s.r.r(-.5, .5); const c = cos(s.an[i]), q = sin(s.an[i]), nx = s.x[i] + c * D.sp, ny = s.y[i] + q * D.sp, t = s.tile(s.x[i] + c * 26, s.y[i] + q * 26), hard = t => solid(t) && !dig(t);
    if (hard(t) || nx < 60 || nx > WW - 60 || ny < 130 || ny > WH - 60) s.an[i] += .012 * (i & 1 ? 1 : -1); if (!hard(s.tile(nx, ny))) { s.x[i] = clamp(nx, 40, WW - 40); s.y[i] = clamp(ny, 110, WH - 40); }
    if ((k + i) % 6 === 0) { chewGround(s, s.x[i] + c * 14, s.y[i] + q * 14, 22, .1); chewGround(s, s.x[i], s.y[i], 10); } if ((k + i) % 60 === 0) s.drop(s.x[i] - c * 34, s.y[i] - q * 34, 1.1, 1.8);
    if ((k + i) % 10 === 0) s.near(s.x[i], s.y[i], 16, j => { if (small(s.ty[j])) s.hit(j, 4 * tough(s, j), 0, 0, false); }); if (cell(s, s.x[i], s.y[i], 14)) rammed(s, i);
  },
  [A.foram](s, i, k, D) {
    const x = s.x[i], y = s.y[i], st = s.va[i], o = prowl(s, i, 84), c = cos(s.an[i]), q = sin(s.an[i]); if (o && N.d < 13) { if (rammed(s, i)) { if (!s.on[i]) return; } else if (!dashed(s) && off(atan2(N.y, N.x), s.an[i]) < 1) bite(s, i, o, D.dmg, 55); }
    if (st === 0) {
      trail(s, i); let w = null; if (o) w = atan2(N.y, N.x); else if (G.f < 80 && (G.x || G.y)) w = atan2(G.y, G.x); else if ((k + i) % 90 === 0) s.hx[i] = s.r() * TAU; s.an[i] = turn(s.an[i], w ?? s.hx[i], .016);
      const sp = D.sp * (o ? .5 : 1); s.vx[i] = c * sp; s.vy[i] = q * sp; if (mv(s, i, 6) && w === null) s.hx[i] += 1; if (o && N.d < 62 && s.tm[i] <= 0 && off(atan2(N.y, N.x), s.an[i]) < .5) { calm(s, i, 1, 45); say(s, 'f_neck', i); }
    } else if (st === 1) { s.vb[i] = 1 - s.tm[i] / 45; if (s.tm[i] <= 0) calm(s, i, 2, 120); }
    else { s.vb[i] = 1 - s.tm[i] / 120; if (o) s.an[i] = turn(s.an[i], atan2(N.y, N.x), .006); if (k % 2 === 0) draw(s, i, x + c * 12, y + q * 12, 70, .62, .3, .3, s.an[i]); if (s.tm[i] <= 0) calm(s, i, 0, 150); }
    if ((k + i) % 8 === 0 && gulp(s, i, x + c * 12, y + q * 12, 5)) s.hp[i] = min(max(s.hp[i], s.maxHp(A.foram)), s.hp[i] + 2);
  },
  [A.kino](s, i, k, D) {
    const x = s.x[i], y = s.y[i], st = s.va[i], o = prowl(s, i, 74), t = s.tile(x + cos(s.an[i]) * 9, y + sin(s.an[i]) * 9), hard = t => solid(t) && !dig(t);
    if (o && N.d < 4) { if (rammed(s, i)) { if (!s.on[i]) return; } else if (st === 2 && !dashed(s) && bite(s, i, o, D.dmg, 50)) { say(s, 'f_strike', i); o.vx += cos(s.an[i]) * 2.5; o.vy += sin(s.an[i]) * 2.5; calm(s, i, 0, 130); return; } }
    const go = sp => { const nx = s.x[i] + cos(s.an[i]) * sp, ny = s.y[i] + sin(s.an[i]) * sp, u = s.tile(nx, ny); if (hard(u)) { if (u === FILM) s.chew(nx, ny, 6, i); return false; } s.x[i] = clamp(nx, 18, WW - 18); s.y[i] = clamp(ny, TOP + 4, WH - 20); if (dig(u) || dig(t) || solid(s.tile(s.x[i], s.y[i]))) chewGround(s, s.x[i] + cos(s.an[i]) * 3, s.y[i] + sin(s.an[i]) * 3, 7); return true; };
    if (hard(s.tile(x, y))) { free(s, i); return; }
    if (st === 0) {
      if ((k + i) % 8 === 0) { const j = s.hunt(i, 40); if (j >= 0 && hypot(s.x[j] - x, s.y[j] - y) < 9 + s.sz[j]) { swallow(s, i, j); return; } } if (o && s.tm[i] <= 0 && N.d > 6 && off(atan2(N.y, N.x), s.an[i]) < .9) { calm(s, i, 1, 38); say(s, 'f_mud', i); return; }
      let want = s.hx[i]; if (!lost(s, x, y) && hypot(s.s.x - x, s.s.y - y) < 330) { trail(s, i); want = hard(t) && (G.x || G.y) ? atan2(G.y, G.x) : atan2(s.s.y - y, s.s.x - x); } else if ((k + i) % 70 === 0) s.hx[i] = s.r() * TAU;
      s.an[i] = turn(s.an[i], want + sin(k * .02 + i) * .5, .05); s.vb[i] = max(0, sin(k * .11 + i)); if (!go(s.vb[i] * D.sp * 1.7 + .02)) s.an[i] += (i & 1 ? .16 : -.16);
    } else if (st === 1) { s.vb[i] = 1 - s.tm[i] / 38; if (o && s.tm[i] > 12) s.an[i] = turn(s.an[i], atan2(N.y, N.x), .09); if (k % 5 === 0) s.fx('crumb', x + cos(s.an[i]) * 14 + s.r.r(-5, 5), y + sin(s.an[i]) * 14 + s.r.r(-5, 5), SOFT); if (s.tm[i] <= 0) calm(s, i, 2, 20); }
    else { const f = go(3.4); s.near(x, y, 5, j => { if (j !== i && food(s.ty[j])) s.hit(j, 9 * tough(s, j), 0, 0, false); }); if (!f || s.tm[i] <= 0) calm(s, i, 0, 130); }
  },
  [A.dinop](s, i, k, D) {
    const x = s.x[i], y = s.y[i], st = s.va[i], S = s.fa.straw ||= {}; if (cell(s, x, y, 3) && rammed(s, i) && !s.on[i]) return;
    if (st === 2) { trail(s, i, -1); if ((k + i) % 50 === 0) s.hx[i] = s.r.r(-1, 1); const m = hypot(G.x, G.y) || 1, w = clamp(s.hx[i], -1, 1) * .7; if (G.f < 60) steer(s, i, G.x / m - G.y / m * w, G.y / m + G.x / m * w, .92, .12); else wander(s, i, 60, .3); mv(s, i); face(s, i); return; } // slower than you are: it can be caught
    if (st === 1) {
      const q = S[i], ok = q && s.s.cells.includes(q) && q.sym, d = ok ? hypot(q.x - x, q.y - y) : 999; if (!ok || d > 90 || dashed(s) || s.over) { delete S[i]; calm(s, i, 0, 240); s.vx[i] = -cos(s.an[i]) * 2; s.vy[i] = -sin(s.an[i]) * 2; return; }
      s.hx[i] = q.x; s.hy[i] = q.y; s.an[i] = atan2(q.y - y, q.x - x); if (d > 44) steer(s, i, q.x - x, q.y - y, 1.4, .14); else { s.vx[i] *= .8; s.vy[i] *= .8; } mv(s, i); s.vb[i] += 1 / 120;
      if (s.vb[i] >= 1) { delete S[i]; const key = q.sym; q.sym = null; q.hun = q.dorm = q.shock = q.fed = 0; q.by = null; s.vc[i] = Object.keys(s.run.pow).indexOf(key); calm(s, i, 2, 0); say(s, 'f_stolen', i); s.ev('stolen', x, y, key); } return;
    }
    const o = cell(s, x, y, 58); if (o && s.tm[i] <= 0) { let b = null, bd = 60, n = 0; for (const q of s.s.cells) { if (!q.sym) continue; n++; const d = hypot(q.x - x, q.y - y); if (d < bd && s.los(x, y, q.x, q.y)) { bd = d; b = q; } } if (b && n > 2) { S[i] = b; calm(s, i, 1, 0); say(s, 'f_straw', i); return; } }
    const shy = o && N.d < 30; trail(s, i, shy ? -1 : 1); if (G.f < 100 && (s.tm[i] <= 0 || shy)) steer(s, i, G.x + sin(k * .03 + i) * .5, G.y + cos(k * .027 + i) * .5, D.sp, .08); else wander(s, i, 60, .25); mv(s, i); face(s, i);
  },
  [A.nocti](s, i, k) {
    const st = s.va[i]; s.vy[i] += (sin(k * .006 + i) * .16 - s.vy[i]) * .04; s.vx[i] += (cos(k * .004 + i * 2) * .07 - s.vx[i]) * .04; mv(s, i, 8); if (!s.on[i]) return; s.an[i] = -PI / 2 + sin(k * .01 + i) * .3; const x = s.x[i], y = s.y[i], o = cell(s, x, y, 12);
    if (o) { s.vx[i] -= N.x * .006; s.vy[i] -= N.y * .006; rammed(s, i, .5); if (!s.on[i]) return; }
    if (st === 0) {
      let go = !!o; if (s.vc[i] > 0 && --s.vc[i] <= 0) go = true; if (!go && (k + i) % 15 === 0) s.near(x, y, 2, j => { const t = s.ty[j]; if (t === CILIATE || t === AMOEBA || t === A.kino || t === A.lacry) { go = true; return false; } });
      if (go) { calm(s, i, 1, 40); s.vb[i] = 1; s.vc[i] = 0; say(s, 'f_glow', i); lamp(s, x, y, 9); stun(s, x, y, 120, 120); s.fx('ring', x, y); if (o) s.ev('ally', x, y, 'nocti'); s.near(x, y, 130, (j, dx, dy) => { if (j !== i && s.ty[j] === A.nocti && s.va[j] === 0 && !(s.vc[j] > 0)) s.vc[j] = 8 + floor(hypot(dx, dy) * .12); }); }
    } else if (st === 1) { s.vb[i] = s.tm[i] / 40; if (s.tm[i] <= 0) calm(s, i, 2, 620); } else if (s.tm[i] <= 0) { s.va[i] = 0; s.vc[i] = 0; }
  },
  [A.gromia](s, i, k, D) {
    if (s.vc[i] < 1) s.vc[i] = s.r() < .5 ? 1 : 2; const dir = s.vc[i] === 1 ? 1 : -1, x = s.x[i], y = s.y[i], hard = (a, b) => { const t = s.tile(a, b); return solid(t) && !dig(t); }; let vx = dir * D.sp, vy = .3;
    if (hard(x + dir * 20, y) || hard(x + dir * 16, y - 10) || x + dir * 40 < 20 || x + dir * 40 > WW - 20) { vx = 0; if (++s.vb[i] > 30) { s.vc[i] = dir === 1 ? 2 : 1; s.vb[i] = 0; } } else s.vb[i] = max(0, s.vb[i] - .2); // turns round when the way stays shut
    if (hard(x, y + 20) || hard(x - 10, y + 17) || hard(x + 10, y + 17) || y > WH - 60) vy = hard(x + dir * 12, y + 15) && !hard(x, y - 18) && y > 130 ? -.35 : 0; if (!hard(x + vx, y)) s.x[i] += vx; if (!hard(s.x[i], y + vy)) s.y[i] += vy; s.vx[i] = vx; s.vy[i] = vy; s.an[i] += vx / 24;
    if (k % 5 === 0) chewGround(s, s.x[i] + dir * 6, s.y[i] + 2, 25); if (k % 3 === 0) s.near(s.x[i], s.y[i], 2, j => { const t = s.ty[j]; if (j !== i && !isBoss(t) && !rare(t)) { s.fx('lyse', s.x[j], s.y[j], t); s.hit(j, 60 * tough(s, j), vx * 2, -1, false); } }); shove(s, i, 24, .3); if (k % 40 === 0 && hypot(s.s.x - x, s.s.y - y) < 260) say(s, 'f_roll', i);
  },
  [A.noose](s, i, k, D) {
    rooted(s, i); const st = s.va[i], a = s.an[i] + sin(k * .015 + i) * .06, x = s.hx[i] + cos(a) * 21, y = s.hy[i] + sin(a) * 21; if (!s.sol(x, y)) { s.x[i] = x; s.y[i] = y; } const H = s.fa.held ||= {}, o = cell(s, s.x[i], s.y[i], 40), fits = j => { const t = s.ty[j]; return j !== i && !small(t) && t !== ROD && !isBoss(t) && !(t > 7 ? t !== A.kino && still(t) : t === CYST) && s.sz[j] < 13; };
    if (o && N.d < 4 && rammed(s, i, 2)) { delete H[i]; if (s.on[i]) calm(s, i, 3, 90); return; }
    if (st === 0) { let go = o && hypot(N.x, N.y) < 9; if (!go && (k + i) % 4 === 0) s.near(s.x[i], s.y[i], 0, (j, dx, dy) => { if (fits(j) && hypot(dx, dy) < 9) { go = true; return false; } }); if (go) { calm(s, i, 1, 24); say(s, 'f_noose', i); } }
    else if (st === 1) { s.vb[i] = 1 - s.tm[i] / 24; if (s.tm[i] <= 0) { calm(s, i, 2, 190); if (o && hypot(N.x, N.y) < 15) H[i] = { c: o }; else s.near(s.x[i], s.y[i], 2, j => { if (fits(j)) { H[i] = { j, n: s.gen[j] }; return false; } }); if (!H[i]) s.tm[i] = 40; } }
    else if (st === 2) {
      const h = H[i]; if (h?.c) { if (!s.s.cells.includes(h.c) || s.over) { delete H[i]; s.tm[i] = 0; } else { h.c.vx = (s.x[i] - h.c.x) * .2; h.c.vy = (s.y[i] - h.c.y) * .2; bite(s, i, h.c, D.dmg, 48); } }
      else if (h) { if (!s.on[h.j] || s.gen[h.j] !== h.n) { delete H[i]; s.tm[i] = 20; } else { s.x[h.j] = s.x[i]; s.y[h.j] = s.y[i]; s.vx[h.j] = s.vy[h.j] = 0; s.stun[h.j] = k + 4; if ((k + i) % 12 === 0) s.hit(h.j, 4 * tough(s, h.j), 0, 0, false); } } if (s.tm[i] <= 0) { delete H[i]; calm(s, i, 3, 90); }
    } else { s.vb[i] = 1 - s.tm[i] / 90; if (s.tm[i] <= 0) calm(s, i, 0, 0); }
  },
  [A.elegans](s, i, k, D) { // hx: thrashing until, hy: rested from
    const x = s.x[i], y = s.y[i], o = cell(s, x, y, 46), run = s.hx[i] > k; if (o && N.d < 3 && s.pt[i] <= k) { s.pt[i] = k + 9; s.hit(i, dashed(s) ? s.s.dashDmg : 4); if (!s.on[i]) return; }
    if (s.va[i] === 1) { s.vx[i] *= .8; s.vy[i] *= .8; s.an[i] = turn(s.an[i], s.vc[i], .28); if (s.tm[i] <= 0) { s.va[i] = 0; s.hx[i] = k + 70; s.hy[i] = k + 190; } }
    else if (o && !run && k > s.hy[i]) { s.va[i] = 1; s.tm[i] = 13; s.vc[i] = atan2(-N.y, -N.x) + s.r.r(-.5, .5); say(s, 'f_scatter', i); } // turns, thrashes away for a second, then has to rest
    else { const sp = run ? 1.65 : k < s.hy[i] ? .3 : D.sp; s.vb[i] = (s.vb[i] + sp * .035) % 1; if (!run && (k + i) % 40 === 0) { slope(s, i, s.sg); s.an[i] = turn(s.an[i], hypot(G.x, G.y) > .01 ? atan2(G.y, G.x) : s.an[i] + s.r.r(-1.4, 1.4), .8); } const w = s.an[i] + sin(s.vb[i] * TAU) * .5; steer(s, i, cos(w), sin(w), sp, .2); }
    if (mv(s, i)) s.an[i] += (i & 1 ? 1 : -1) * .5; if (s.on[i] && (k + i) % 8 === 0) { const n = gulp(s, i, x, y, 3, t => t === ROD); if (n && s.hp[i] < 40) s.hp[i] += n; }
  },
  [A.dicty](s, i, k, D) {
    const x = s.x[i], y = s.y[i], R = s.sz[i], o = cell(s, x, y, 40);
    if (R > 7.5) { s.va[i] = 2; trail(s, i); if (o) { G.x = N.x; G.y = N.y; } if (o || G.f < 150) steer(s, i, G.x, G.y, D.sp * 1.25, .06); else wander(s, i, 80, .3); mv(s, i, min(5, R * .5)); if (!s.on[i]) return; s.an[i] = turn(s.an[i], atan2(s.vy[i], s.vx[i]), .08); if (o && N.d < R) { if (rammed(s, i)) return; if (bite(s, i, o, D.dmg + R * .45, 55)) { s.vx[i] -= N.x * .05; s.vy[i] -= N.y * .05; } } }
    else {
      if (o && N.d < 4 && rammed(s, i, 2)) return;
      if ((k + i) % 16 === 0) { if (gulp(s, i, x, y, 4, t => t === ROD)) s.tm[i] = 500; if (s.tm[i] <= 0) flock(s, i, x, y); else s.va[i] = 0; }
      if (s.va[i] === 1) { const w = sin(k * .05) * .5; steer(s, i, s.hx[i] - s.hy[i] * w, s.hy[i] + s.hx[i] * w, .75, .1); } else wander(s, i, 50, D.sp * .6); mv(s, i); if (!s.on[i]) return; face(s, i);
    }
    if (s.va[i] > 0 && (k + i) % 6 === 0 && R < 14) merge(s, i, x, y, R);
  },
  [A.folsom](s, i, k, D) {
    const x = s.x[i], y = s.y[i], st = s.va[i], o = cell(s, x, y, 26), ground = s.sol(x, y + 9); if (o && N.d < 8 && rammed(s, i) && !s.on[i]) return;
    if (st === 0) {
      s.vy[i] = ground ? 0 : min(1.2, s.vy[i] + .05); if ((k + i) % 60 === 0) { let bd = 1e9; s.near(x, y, 260, (j, dx, dy) => { if (s.ty[j] === A.strepto && dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; s.hx[i] = dx; } }); if (bd > 1e8) s.hx[i] = s.r.r(-1, 1); else if (bd < 900) { s.vc[i] = 1; s.hx[i] = s.r.r(-1, 1); } }
      const d = s.hx[i] > 0 ? 1 : -1; s.vx[i] = d * D.sp; s.an[i] = d > 0 ? 0 : PI; const stop = mv(s, i, 6); if (s.on[i] && ground && s.tm[i] <= 0 && ((o && N.d < 20) || stop || s.r() < .004)) { const away = o ? -Math.sign(N.x) || 1 : d; calm(s, i, 1, 30); s.hy[i] = away; }
    } else if (st === 1) { s.vb[i] = 1 - s.tm[i] / 30; if (s.tm[i] <= 0) { calm(s, i, 2, 90); s.vx[i] = s.hy[i] * 2.1; s.vy[i] = -3.1; s.an[i] = s.hy[i] > 0 ? 0 : PI; say(s, 'f_leap', i); } }
    else {
      const v = s.vy[i]; s.vy[i] += .06; const stop = mv(s, i, 4); if (!s.on[i]) return; if (stop && v < 0 && s.tm[i] > 0) return; if (!stop && s.tm[i] > 0) return;
      calm(s, i, 0, 160); s.vx[i] = 0; say(s, 'f_land', i); s.fx('land', s.x[i], s.y[i] + 8, 64); stun(s, x, y, 64, 70); s.near(x, y, 50, (j, dx, dy) => { const t = s.ty[j]; if (j !== i && !isBoss(t) && !still(t)) { const q = hypot(dx, dy) || 1; s.vx[j] += dx / q * 2.4; s.vy[j] += dy / q * 2.4; } });
      if (s.vc[i] === 1 && s.cnt[A.strepto] < 18 && s.sol(s.x[i], s.y[i] + 10)) { s.vc[i] = -1; let q = 0; while (q < 9 && !s.sol(s.x[i], s.y[i] + q + 2)) q++; make(s, A.strepto, s.x[i], s.y[i] + q, -PI / 2); }
    }
  },
  [A.strepto](s, i, k) {
    rooted(s, i); s.x[i] = s.hx[i]; s.y[i] = s.hy[i]; if (s.vb[i] < 1) s.vb[i] = min(1, s.vb[i] + 1 / 1500); if (cell(s, s.x[i], s.y[i], 5)) rammed(s, i); if (!s.on[i] || (k + i) % 20) return;
    s.near(s.x[i], s.y[i], 30 + 32 * s.vb[i], (j, dx, dy) => { const t = s.ty[j]; if (t === CLOST || t === A.vampi) s.hit(j, 2.4 * tough(s, j), 0, 0, false); else if (t === A.dicty || t === AMOEBA) { const d = hypot(dx, dy) || 1; s.vx[j] += dx / d * .9; s.vy[j] += dy / d * .9; } });
  },
  [A.physar](s, i, k) {
    const o = cell(s, s.x[i], s.y[i], 30), st = s.va[i], b = s.s; if (st === 0) { if (o && !dashed(s) && b.en > 8 && k % 20 === 0) { b.en -= .5; s.vb[i] += 1 / 12; s.fx('trade', s.x[i], s.y[i]); s.snd('exchange', s.x[i]); if (s.vb[i] >= .999) { s.fa.way = way(s, i); calm(s, i, 1, 0); say(s, 'f_gift', i); s.ev('ally', s.x[i], s.y[i], 'physar'); } } }
    else if (st === 1) { if (k % 4 === 0) { const p = s.fa.way?.shift(); if (p) { s.veins.push({ x: p.x, y: p.y, t: k }); if (s.veins.length % 9 === 0) s.drop(p.x, p.y, .8, 1.5); } else calm(s, i, 2, 3600); } } else if (s.tm[i] <= 0) { s.veins.length = 0; calm(s, i, 0, 0); }
  },
  [A.philod](s, i, k, D) {
    const x = s.x[i], y = s.y[i], st = s.va[i], o = prowl(s, i, 128); if (o && N.d < 9) { if (rammed(s, i)) { if (!s.on[i]) return; } else if (st === 2 && !dashed(s) && off(atan2(N.y, N.x), s.an[i]) < 1.1 && bite(s, i, o, D.dmg, 34)) say(s, 'f_strike', i); }
    if (st === 0) {
      const L = 14 + 14 * abs(sin(k * .045 + i)); trail(s, i); if (o || G.f < 110) steer(s, i, o ? N.x : G.x, o ? N.y : G.y, D.sp * (.35 + abs(cos(k * .045 + i))), .1); else wander(s, i, 70, D.sp * .6); mv(s, i, 4); if (!s.on[i]) return; if (hypot(s.vx[i], s.vy[i]) > .05) s.an[i] = turn(s.an[i], atan2(s.vy[i], s.vx[i]), .06);
      s.hx[i] = s.x[i] - cos(s.an[i]) * L; s.hy[i] = s.y[i] - sin(s.an[i]) * L; if (o && N.d < 95 && s.tm[i] <= 0 && s.los(x, y, x + N.x, y + N.y)) { calm(s, i, 1, 48); s.vx[i] = s.vy[i] = 0; say(s, 'f_neck', i); }
    } else {
      if (o) s.an[i] = turn(s.an[i], atan2(N.y, N.x), st === 1 ? .04 : .005); const nx = x + (s.hx[i] + cos(s.an[i]) * 28 - x) * .05, ny = y + (s.hy[i] + sin(s.an[i]) * 28 - y) * .05; if (!s.sol(nx, ny)) { s.x[i] = nx; s.y[i] = ny; } else if (s.sol(x, y)) free(s, i); if (!s.on[i]) return;
      if (st === 1) { s.vb[i] = 1 - s.tm[i] / 48; if (s.tm[i] <= 0) calm(s, i, 2, 210); return; }
      s.vb[i] = (s.vb[i] + .06) % 1; if (k % 2 === 0) draw(s, i, s.x[i], s.y[i], 125, .5, .32, .34, s.an[i]); if ((k + i) % 6 === 0) { const n = gulp(s, i, s.x[i] + cos(s.an[i]) * 6, s.y[i] + sin(s.an[i]) * 6, 5); if (n) s.hp[i] = min(max(s.hp[i], s.maxHp(A.philod)), s.hp[i] + n); } if (s.tm[i] <= 0) calm(s, i, 0, 170);
    }
  },
  [A.milnes](s, i, k, D) { // hx: the animal it hunts, vc: 1 once it has been a tun
    const x = s.x[i], y = s.y[i], st = s.va[i], full = s.maxHp(A.milnes); if (st === 3) { s.vx[i] *= .9; s.vy[i] = min(.8, s.vy[i] + .03); mv(s, i, 5); if (!s.on[i]) return; s.vb[i] = 1 - s.tm[i] / 320; if (cell(s, x, y, 8)) shove(s, i, 9, .2); if (s.tm[i] <= 0) { calm(s, i, 0, 60); s.hp[i] = max(s.hp[i], full * .5); say(s, 'f_neck', i); } return; }
    const o = prowl(s, i, 90); if (o && N.d < 10) { if (rammed(s, i)) { if (!s.on[i] || s.va[i] === 3) return; } else if (st === 2 && !dashed(s) && bite(s, i, o, D.dmg, 60)) { say(s, 'f_strike', i); calm(s, i, 0, 80); return; } }
    if (st === 0) {
      if ((k + i) % 20 === 0) { let b = -1, bd = 1e9; s.near(x, y, 100, (j, dx, dy) => { const t = s.ty[j], d = dx * dx + dy * dy; if ((s.eats(i, j) || t === AMOEBA) && d < bd && s.los(x, y, s.x[j], s.y[j])) { bd = d; b = j; } }); s.hx[i] = b; }
      const j = s.hx[i], prey = j >= 0 && s.on[j] && s.ty[j] > CILIATE; trail(s, i); let gx = G.x, gy = G.y, hunt = G.f < 130;
      if (prey && (!o || N.d > 50)) { gx = s.x[j] - x; gy = s.y[j] - y; hunt = true; if (hypot(gx, gy) < 16 + s.sz[j] && (k + i) % 30 === 0) { if (s.hp[j] <= 18 * tough(s, j)) s.eat(i, j); else s.hit(j, 18 * tough(s, j), 0, 0, false); } } else if (o) { gx = N.x; gy = N.y; }
      if (hunt) steer(s, i, gx, gy, D.sp * (.6 + .4 * abs(sin(k * .08 + i))), .08); else wander(s, i, 90, D.sp * .5); mv(s, i, 6); if (!s.on[i]) return; s.an[i] = turn(s.an[i], atan2(s.vy[i], s.vx[i]), .05); if (o && N.d < 44 && s.tm[i] <= 0 && off(atan2(N.y, N.x), s.an[i]) < .8) { calm(s, i, 1, 40); say(s, 'f_neck', i); }
    } else if (st === 1) { s.vb[i] = 1 - s.tm[i] / 40; s.vx[i] *= .8; s.vy[i] *= .8; if (o && s.tm[i] > 10) s.an[i] = turn(s.an[i], atan2(N.y, N.x), .06); if (s.tm[i] <= 0) calm(s, i, 2, 16); }
    else { s.vx[i] = cos(s.an[i]) * 3.2; s.vy[i] = sin(s.an[i]) * 3.2; mv(s, i, 5); if (s.tm[i] <= 0) calm(s, i, 0, 80); }
  },
  [A.hydra](s, i, k, D) {
    rooted(s, i); const st = s.va[i], kin = s.has('cnido'), big = s.sz[i] > 6, L = big ? 18 : 10, R = big ? 60 : 36, a = s.an[i] + sin(k * .01 + i) * .25, x = s.hx[i] + cos(a) * L, y = s.hy[i] + sin(a) * L; if (!s.sol(x, y)) { s.x[i] = x; s.y[i] = y; } const o = prowl(s, i, R); if (o && N.d < 6 && rammed(s, i) && !s.on[i]) return;
    if (st === 0) { if ((k + i) % 12 === 0) gulp(s, i, s.x[i] + cos(a) * 14, s.y[i] + sin(a) * 14, big ? 14 : 8); if ((k + i) % 6 === 0 && !s.full(i)) s.near(s.x[i], s.y[i], R * .6, j => { if (!s.eats(i, j)) return; if (s.sz[j] < 9 || s.hp[j] <= 5) return !s.eat(i, j); s.hit(j, 5, 0, 0, false); }); if (o && !kin && s.tm[i] <= 0 && off(atan2(N.y, N.x), a) < 1.2 && s.los(s.x[i], s.y[i], s.x[i] + N.x, s.y[i] + N.y)) { calm(s, i, 1, 40); say(s, 'f_neck', i); } }
    else if (st === 1) { s.vb[i] = 1 - s.tm[i] / 40; if (s.tm[i] <= 0) { calm(s, i, 2, 115); say(s, 'f_strike', i); } }
    else { s.vb[i] = 1 - s.tm[i] / 115; if (o && !kin && !dashed(s) && off(atan2(N.y, N.x), a) < 1.2) { bite(s, i, o, D.dmg * (big ? 1 : .6), 38); if (k % 2 === 0) draw(s, i, s.x[i], s.y[i], R + 6, 1.2, .22, .3, a); } if (s.tm[i] <= 0) calm(s, i, 0, 150); }
  },
  [A.mite](s, i, k, D) {
    const x = s.x[i], y = s.y[i], b = s.s; if (s.va[i] === 0) {
      const o = cell(s, x, y, 24); if (o && !dashed(s) && s.tm[i] <= 0) { s.vb[i] += 1 / 120; s.vx[i] *= .8; s.vy[i] *= .8; s.an[i] = turn(s.an[i], atan2(N.y, N.x), .1); if (k % 20 === 0) s.fx('trade', x, y); if (s.vb[i] >= 1) { calm(s, i, 1, 3600); s.vb[i] = 1; say(s, 'f_friend', i); s.ev('ally', x, y, 'mite'); } }
      else { s.vb[i] = max(0, s.vb[i] - .004); wander(s, i, 45, (k + i) % 160 < 60 ? 0 : D.sp, .2); } mv(s, i); return;
    }
    if (s.tm[i] <= 0) { calm(s, i, 0, 900); s.ev('friendend', x, y, 'mite'); return; } s.vb[i] = s.tm[i] / 3600; const quarry = t => small(t) || t === A.dicty;
    if ((k + i) % 10 === 0) { let q = -1, bd = 1e9; s.near(x, y, 95, (j, dx, dy) => { const d = dx * dx + dy * dy; if (quarry(s.ty[j]) && d < bd && hypot(s.x[j] - b.x, s.y[j] - b.y) < 130 + reach(s)) { bd = d; q = j; } }); s.vc[i] = q; }
    const j = s.vc[i]; let gx, gy, sp = 2.3; if (j >= 0 && s.on[j] && quarry(s.ty[j])) { gx = s.x[j] - x; gy = s.y[j] - y; s.va[i] = 2; if (hypot(gx, gy) < 9 + s.sz[j] && s.pt[i] <= k) { s.pt[i] = k + 9; s.fx('spark', s.x[j], s.y[j]); s.hit(j, 6 * tough(s, j), 0, 0, false); } } else { s.va[i] = 1; const a = k * .012 + i, R = reach(s) + 14; gx = b.x + cos(a) * R - x; gy = b.y + sin(a) * R - y; sp = min(2.6, hypot(gx, gy) * .08); }
    steer(s, i, gx, gy, sp, .2); if (hypot(b.x - x, b.y - y) > 190 && !s.sol(b.x, b.y)) { s.x[i] = b.x; s.y[i] = b.y; } else mv(s, i); if (s.on[i]) face(s, i); // cut off by terrain: it rides back on your skin
  },
  [A.elysia](s, i, k, D) {
    const f = s.fi(s.x[i], s.y[i]), open = s.lt[f] > .2 && s.tm[i] <= 0 ? 1 : 0; s.vb[i] += (open - s.vb[i]) * .015; if ((k + i) % 140 === 0) { slope(s, i, s.lt); s.hx[i] = atan2(G.y, G.x) + s.r.r(-1, 1); } s.an[i] = turn(s.an[i], s.hx[i], .006); s.vx[i] = cos(s.an[i]) * D.sp; s.vy[i] = sin(s.an[i]) * D.sp; if (mv(s, i, 14)) s.hx[i] = s.an[i] + 1.5;
    if (!s.on[i] || (cell(s, s.x[i], s.y[i], 14) && rammed(s, i)) || s.vb[i] < .5 || (k + i) % 10) return; s.o2[f] = min(1, s.o2[f] + .3); s.sg[f] = min(1, s.sg[f] + .2); if (!cell(s, s.x[i], s.y[i], 74)) return;
    for (const c of s.s.cells) if (c.hp < c.max) c.hp = min(c.max, c.hp + c.max * .012); if ((k + i) % 60 === 0) { s.drop(s.x[i] + s.r.r(-30, 30), s.y[i] + s.r.r(-20, 20), 1.6, 3); s.fx('trade', s.s.x, s.s.y); } if (!s.fa.sun) { s.fa.sun = 1; say(s, 'f_gift', i); s.ev('ally', s.x[i], s.y[i], 'elysia'); }
  },
  [A.eugle](s, i, k, D) {
    const o = cell(s, s.x[i], s.y[i], dashed(s) ? 80 : 44); if (o && N.d < 3) { s.hit(i, 12); return; } if (o && s.va[i] === 0 && s.tm[i] <= 0) { s.va[i] = 1; s.tm[i] = 55; s.an[i] = atan2(-N.y, -N.x) + s.r.r(-.6, .6); if (i % 3 === 0) say(s, 'f_scatter', i); } else if (s.va[i] === 1 && s.tm[i] <= 0) { s.va[i] = 0; s.tm[i] = 90; }
    const run = s.va[i] === 1; if (!run && (k + i) % 30 === 0) { slope(s, i, s.lt); s.an[i] = turn(s.an[i], hypot(G.x, G.y) > .01 ? atan2(G.y, G.x) + s.r.r(-1.3, 1.3) : s.an[i] + s.r.r(-1, 1), .8); } s.vb[i] = (s.vb[i] + (run ? .05 : .012)) % 1; const w = s.an[i] + sin(s.vb[i] * TAU) * (run ? .7 : .35); steer(s, i, cos(w), sin(w), run ? 1.7 : D.sp, .15); if (mv(s, i)) s.an[i] += PI * .6 * (i & 1 ? 1 : -1);
  },
};
const NEW = micro({ A, N, G, say, mv, steer, turn, off, cell, dashed, rammed, bite, draw, gulp, swallow, stun, calm, shove, rooted, linked, link, wander, face, slope, trail, make, food, foeType, tough, isBoss, still, rare, free, reach }); Object.assign(STEP, NEW.STEP);
// Best thing a slime mould can lead you to, and the way there: a partner you do not have, else any partner, else the nearest exit.
function way(s, i) {
  const at = o => s.flow[s.fi(o.x, o.y)], near = L => L.filter(o => at(o) < 9999 && at(o) > 6).sort((a, b) => at(a) - at(b))[0], g = near(s.wild.filter(o => !o.left && !s.has(o.k))) || near(s.wild.filter(o => !o.left)) || s.exits.slice().sort((a, b) => at(a) - at(b))[0], F = new Int16Array(FN), P = []; s.bfs(F, g.x, g.y); let c = s.fi(s.x[i], s.y[i]);
  for (let n = 0; n < 500 && F[c] > 1; n++) { let b = F[c], to = c; for (const q of [1, -1, FW, -FW]) if (c + q >= 0 && c + q < FN && F[c + q] < b) { b = F[c + q]; to = c + q; } if (to === c) break; c = to; P.push({ x: (c % FW) * 8 + 4, y: floor(c / FW) * 8 + 4 }); } return P;
}

export const { guard, spare } = NEW; // called by sim: a phage at your membrane, the death of your nucleus
// Large hunters keep apart, so a group reads as animals and not as one red wall. Distance in px between two of a kind.
const SPACE = { [A.lacry]: 40, [A.foram]: 30, [A.kino]: 32, [A.dinop]: 26, [A.philod]: 40, [A.milnes]: 52, [A.dilep]: 46, [A.helio]: 60, [A.bursa]: 60, [A.copep]: 50, [A.vampy]: 24, [A.eryth]: 60 };
function spread(s, i, R) { const t = s.ty[i], z = s.sz[i] * .8, c = cell(s, s.x[i], s.y[i], z); if (c && !dashed(s)) { const m = hypot(N.x, N.y) || 1, g = min(1.4, (z - N.d) * .2), x = s.x[i] - N.x / m * g, y = s.y[i] - N.y / m * g; if (!s.sol(x, y)) { s.x[i] = x; s.y[i] = y; } c.vx += N.x / m * g * .5; c.vy += N.y / m * g * .5; } s.near(s.x[i], s.y[i], R - s.sz[i], (j, dx, dy) => { if (j === i || (s.ty[j] !== t && !SPACE[s.ty[j]])) return; const d = hypot(dx, dy) || 1, q = min(1.6, (R - d) * .14), x = s.x[i] - (dx / d || (i & 1 ? 1 : -1)) * q, y = s.y[i] - dy / d * q; if (q > 0 && !s.sol(x, y)) { s.x[i] = x; s.y[i] = y; } }); }

// ---- contract with the sim ------------------------------------------------------
export function stepFauna(s, i) {
  const t = s.ty[i]; if (s.tide < WH && s.y[i] > s.tide + 70) { s.remove(i); return; } if (s.stun[i] > s.tick) { s.vx[i] *= .8; s.vy[i] *= .8; return; }
  if (rare(t) && !s.fa.seen && abs(s.x[i] - s.s.x) < 190 && abs(s.y[i] - s.s.y) < 130) { s.fa.seen = 1; say(s, 'f_visitor', i); s.ev('visitor', s.x[i], s.y[i], FAUNA[t - 8].key); }
  if (SPACE[t] && (s.tick + i) % 3 === 0 && !(t === A.philod && s.va[i])) spread(s, i, SPACE[t]);
  STEP[t]?.(s, i, s.tick, FAUNA[t - 8]);
}
// What is left of a hit. kx, ky points away from whoever struck.
export function hitFauna(s, i, d, kx = 0, ky = 0, own = true) {
  const t = s.ty[i], st = s.va[i]; if (t > 35) return NEW.hit(s, i, d, own) ?? d;
  if (t === A.gromia) { if (own) say(s, 'f_shell', i); return 0; } if (t === A.asgard || t === A.physar) return 0; if (t === A.folli) return st ? d * .25 : d; if (t === A.mite) return own ? 0 : d;
  if (t === A.lacry) return st === 3 ? d * 3 : d; if (t === A.kino) return st === 0 ? d * .6 : d; if (t === A.elysia) { s.tm[i] = 600; return d; }
  if (t === A.spiros) { if (st === 0 && s.tm[i] <= 0) { s.va[i] = 1; s.tm[i] = s.vc[i] = 20; } return d; }
  if (t === A.foram) { const m = hypot(kx, ky); if (m < .01) return d * .45; if (off(atan2(-ky, -kx), s.an[i]) < 1.1) return d * 1.4; if (!(s.fa.knock > s.tick)) { s.fa.knock = s.tick + 8; say(s, 'f_shell', i); s.fx('spark', s.x[i] - kx * 4, s.y[i] - ky * 4); } return d * .1; }
  if (t === A.milnes) { const full = s.maxHp(t); if (st === 3) { if (s.tm[i] < 40) return d * 2; if (own && !(s.fa.knock > s.tick)) { s.fa.knock = s.tick + 8; say(s, 'f_shell', i); } return 0; } if (s.vc[i] < 1 && s.hp[i] - d < full * .25) { calm(s, i, 3, 320); s.vc[i] = 1; s.hp[i] = full * .25; say(s, 'f_shut', i); return 0; } return d; }
  if (t === A.dicty && s.sz[i] > 7.5 && d > 1.5 && s.cnt[A.dicty] < 90) { s.sz[i] = max(7, sqrt(max(0, s.sz[i] * s.sz[i] - 13))); if (s.sz[i] <= 7.5) s.va[i] = 0; const a = s.r() * TAU, j = s.spawn(A.dicty, s.x[i], s.y[i]); if (j >= 0) { s.vx[j] = cos(a) * 3.5; s.vy[j] = sin(a) * 3.5; s.tm[j] = 260; } }
  return d;
}
// Called just before it is removed: what comes out of the body.
export function dieFauna(s, i, eaten = false) {
  const t = s.ty[i], x = s.x[i], y = s.y[i], F = s.fa; if (F.leech) delete F.leech[i]; if (F.straw) delete F.straw[i]; if (F.held) delete F.held[i]; if (t > 35) { NEW.die(s, i, eaten); return; }
  if (!eaten && t === A.volvox && s.sz[i] > 12) { const f = s.fi(x, y); for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const q = f + b * FW + a; if (q >= 0 && q < FN && !s.block[q]) s.o2[q] = 1; } say(s, 'f_split', i); if (s.cnt[A.volvox] < 22) for (let q = 0; q < 4; q++) { const a = q * PI / 2 + s.an[i], X = x + cos(a) * 9, Y = y + sin(a) * 9; if (s.sol(X, Y)) continue; const j = make(s, A.volvox, X, Y, a); if (j >= 0) { s.sz[j] = 7; s.hp[j] = 22; s.vx[j] = cos(a) * 1.6; s.vy[j] = sin(a) * 1.6; } } }
  if (!eaten && t === A.hydra && s.sz[i] > 6) { say(s, 'f_split', i); for (const q of [-1, 1]) { const a = s.an[i] + PI / 2, X = s.hx[i] + cos(a) * 13 * q, Y = s.hy[i] + sin(a) * 13 * q; if (s.sol(X, Y)) continue; const j = make(s, A.hydra, X, Y, s.an[i]); if (j >= 0) { s.sz[j] = 5; s.hp[j] = 26; s.tm[j] = 90; } } }
  if (t === A.dinop && s.va[i] === 2) { const key = Object.keys(s.run.pow)[s.vc[i]]; if (key) { s.addWild(x, y, key, { stray: 1 }); s.ev('returned', x, y, key); say(s, 'f_friend', i); } }
}
function make(s, t, x, y, an) { const i = s.spawn(t, x, y); if (i >= 0) { s.hx[i] = x; s.hy[i] = y; if (an !== undefined) s.an[i] = an; } return i; }

// ---- casting --------------------------------------------------------------------
// A place on a wall with room in front of it: {x, y, an} or null.
function wall(s, p) {
  const r = s.r; for (let n = 0; n < 8; n++) { const a = r.pick([PI / 2, PI / 2, 0, PI, -PI / 2]) + r.r(-.3, .3); let x = p.x, y = p.y, k = 0; if (s.sol(x, y)) return null; while (k++ < 30 && !s.sol(x + cos(a) * 3, y + sin(a) * 3)) { x += cos(a) * 3; y += sin(a) * 3; } if (k > 29 || s.tile(x + cos(a) * 3, y + sin(a) * 3) === FILM || x < 24 || x > WW - 24 || y < 110 || y > WH - 24) continue; let ok = true; for (let q = 4; q < 30 && ok; q += 4) ok = !s.sol(x - cos(a) * q, y - sin(a) * q); if (ok) return { x, y, an: a + PI }; } return null;
}
// Room between animals on a wall: no two of a kind on one spot, whichever group they came with.
const taken = (s, t, x, y) => { const R = t === A.hydra || t === A.noose || t === A.collo ? 42 : t > 35 ? 26 : 12; for (let i = 0; i < s.n; i++) if (s.on[i] && s.ty[i] === t && hypot(s.hx[i] - x, s.hy[i] - y) < R) return true; return false; };
function group(s, C, p) {
  const r = s.r, t = C.t, n = r.i(C.n[0], C.n[1]); let last = -1, m = 0, a = r() * TAU, x = p.x, y = p.y;
  if (C.at === 'wall') { const q = wall(s, p); if (!q || taken(s, t, q.x, q.y) || (last = make(s, t, q.x, q.y, q.an)) < 0) return 0; NEW.init(s, last); m = 1; for (let k = 1; k < n; k++) { const b = q.an + PI / 2, e = (k & 1 ? 1 : -1) * Math.ceil(k / 2) * (t === A.vorti ? 15 : t === A.hydra || t === A.noose || t === A.collo ? 46 : 30), w = wall(s, { x: q.x + cos(q.an) * 14 + cos(b) * e, y: q.y + sin(q.an) * 14 + sin(b) * e }); if (w && !taken(s, t, w.x, w.y) && (last = make(s, t, w.x, w.y, w.an)) >= 0) { NEW.init(s, last); m++; } } return m; }
  for (let k = 0; k < n; k++) {
    let X = p.x, Y = p.y; if (t === A.pyrod) { X = x; Y = y; for (let q = 0; q < 8 && k; q++) { a += r.r(-1.3, 1.3); X = x + cos(a) * 38; Y = y + sin(a) * 38; if (!s.sol(X, Y) && s.los(x, y, X, Y)) break; } } else if (t !== A.beggi && t !== A.aeolo && k) { const e = SPACE[t] ? r.r(SPACE[t], SPACE[t] + 16) : r.r(5, t === A.nocti || t === A.spiros ? 46 : 26), g = r() * TAU; X += cos(g) * e; Y += sin(g) * e; }
    if (X < 16 || Y < TOP + 6 || X > WW - 16 || Y > WH - 16 || s.sol(X, Y)) continue; const i = make(s, t, X, Y, p.an); if (i < 0) break; m++; NEW.init(s, i);
    if (t === A.beggi || t === A.pyrod || t === A.aeolo) { if (last >= 0) link(s, i, last); last = i; x = X; y = Y; } if (t === A.dicty) s.tm[i] = 700 + r.i(0, 400); if (t === A.elegans) s.hx[i] = s.hy[i] = 0; if (t === A.milnes) s.hx[i] = -1; if (t === A.foram || t === A.kino || t === A.elysia) s.hx[i] = r() * TAU;
  } return m;
}
const roomy = t => { const r = FAUNA[t - 8].r; return r > 16 ? 14 : r > 8 ? 8 : 4; };
// Everything that is there when you arrive. Called once by startLevel. World may offer a nest for a species: sim.w.nests.
export function placeFauna(s) {
  const r = s.r, sx = s.w.start.x * T, sy = s.w.start.y * T, used = [];
  for (const C of CAST[s.run.level]) {
    if (rare(C.t) && r() > .65) continue; // a rare one is not in every run
    const key = FAUNA[C.t - 8].key, nests = (s.w.nests || []).filter(q => q.kind === key), habs = C.hab ? (s.w.habs || []).filter(q => q.kind === C.hab) : [];
    for (let g = 0; g < C.n0; g++) { const q = nests[g]; if (q && !s.sol(q.x * T, q.y * T) && group(s, C, { x: q.x * T, y: q.y * T, an: C.t === A.lacry ? q.a : undefined })) { used.push({ x: q.x * T, y: q.y * T, t: C.t }); continue; }
      if (habs.length && !(C.by && !g)) { let ok = false; for (let k = 0; k < 12 && !ok; k++) { const h = r.pick(habs); if (!h.spots.length) continue; const o = r.pick(h.spots), p = { x: o.x * T, y: o.y * T }; if (hypot(p.x - sx, p.y - sy) < (C.far || 90) || p.y < 110 || s.sol(p.x, p.y) || used.some(u => u.t === C.t && hypot(u.x - p.x, u.y - p.y) < 60)) continue; if (group(s, C, p)) { used.push({ ...p, t: C.t }); ok = true; } } if (ok) continue; }
      for (let k = 0; k < 90; k++) { const o = r.pick(s.w.open), p = { x: o.x * T, y: o.y * T }, f = p.y / WH; const d = hypot(p.x - sx, p.y - sy); if ((C.by && !g && k < 80 ? d < 44 || d > 170 : d < (C.far || 90)) || (C.y && (f < C.y[0] || f > C.y[1])) || !wide(s, p.x, p.y, roomy(C.t)) || (k < 60 && used.some(q => hypot(q.x - p.x, q.y - p.y) < (q.t === C.t ? 170 : 40)))) continue; if (group(s, C, p)) { used.push({ ...p, t: C.t }); break; } } }
  }
}
// Later arrivals, out of sight of you. Called every tick by the spawner.
export function castFauna(s) {
  NEW.tick(s);
  if (s.tick % (s.castGap || 75) || s.done || s.over) return; const r = s.r, sec = s.lt_ / 60, L = CAST[s.run.level].filter(C => C.w && sec > C.from && s.cnt[C.t] < C.max && (!C.prey || s.larder(C.t) > 3)); if (!L.length || r() > .5) return;
  const w = C => C.w * (C.n0 && s.cnt[C.t] < C.n0 * (C.n[0] + C.n[1]) * .15 ? 4 : 1); // a species that is nearly gone here comes back first
  let t = L.reduce((a, C) => a + w(C), 0) * r(), n = 0; while (n < L.length - 1 && (t -= w(L[n])) > 0) n++; const C = L[n]; if (FAUNA[C.t - 8].threat && s.hostile() >= s.cap()) return;
  for (let k = 0; k < 40; k++) { const c = floor(r() * FN), f = s.flow[c]; if (f < 38 || f > 100 || s.block[c]) continue; const x = (c % FW) * 8 + 4, y = floor(c / FW) * 8 + 4; if (y < TOP + 6 || y > s.tide - 90 || (abs(x - s.s.x) < 260 && abs(y - s.s.y) < 170) || !wide(s, x, y, roomy(C.t))) continue; if (group(s, C, { x, y })) return; }
}
