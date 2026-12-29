import * as FA from './fauna.js'; // rows of the species from id 8 up (36 and up come from fauna-micro.js, through FAUNA); these files import nothing from data.js or sim.js
// Strata, symbionts, organisms, syntrophies and mutations. Everything named here is real biology.
// runs: the producers that find what they need in that water.
export const STRATA = [
  { id: 'vent', optics: 'dark', opticsName: 'Dark field', name: 'Hydrothermal Vent', age: '3.8 Ga', mag: 2000, bar: '5 um', need: 8, runs: ['sulfur'], ev: ['plume','bloom'], note: 'No light. No oxygen. Sulfide feeds everything.' },
  { id: 'mat', optics: 'relief', opticsName: 'Relief contrast', name: 'Microbial Mat', age: '2.4 Ga', mag: 1000, bar: '10 um', need: 13, runs: ['cyano', 'aerobe'], ev: ['oxic','bloom','plume'], note: 'Light arrives. Oxygen is a poison, and a fuel.' },
  { id: 'sediment', optics: 'polar', opticsName: 'Polarised light', name: 'Marine Sediment', age: '1.0 Ga', mag: 400, bar: '25 um', need: 16, runs: ['cyano', 'aerobe'], ev: ['plume','bloom','epidemic'], boss: 'worm', note: 'Packed grains. Something large moves between them.' },
  { id: 'soil', optics: 'phase', opticsName: 'Phase contrast', name: 'First Soil', age: '0.45 Ga', mag: 100, bar: '100 um', need: 19, runs: ['cyano', 'aerobe'], ev: ['bloom','epidemic','plume'], note: 'Roots and fungi trade in the dark.' },
  { id: 'leaf', optics: 'fluo', opticsName: 'Fluorescence', name: 'Living Leaf', age: '0.40 Ga', mag: 40, bar: '250 um', need: 23, runs: ['cyano', 'aerobe'], ev: ['oxic','epidemic','bloom'], boss: 'titan', note: 'The surface. The light. The oldest enemy.' },
];
export const SYM = {
  sulfur: { name: 'Sulfur oxidiser', latin: 'Candidatus Endoriftia', col: 'o', from: 0, does: 'Sulfide becomes sugar.', fact: 'Feeds giant tube worms that have no mouth and no gut.', verb: 'H2S > SUGAR' },
  aerobe: { name: 'Proto-mitochondrion', latin: 'Alphaproteobacterium', col: 'p', from: 0, does: 'Burns sugar with oxygen for a flood of energy.', fact: 'Every animal and plant cell descends from this one deal.', verb: 'SUGAR + O2 > ENERGY' },
  cyano: { name: 'Cyanobacterium', latin: 'Gloeomargarita', col: 'G', from: 1, does: 'Light becomes sugar and oxygen. Oxygen burns anaerobes.', fact: 'Its closest relatives became the chloroplast.', verb: 'LIGHT > SUGAR + O2' },
  cnido: { name: 'Cnidocyst', latin: 'Cnidaria', col: 'h', from: 0, does: 'Fires a harpoon at the nearest threat.', fact: 'One of the fastest movements in biology: under a microsecond.', verb: 'ENERGY > HARPOON' },
  spiro: { name: 'Spirochaete', latin: 'Treponema', col: 'F', from: 0, does: 'Lashes nearby cells and makes you swim faster.', fact: 'Mixotricha swims with 250,000 of them stuck to its skin.', verb: 'WHIP + SPEED' },
  vibrio: { name: 'Light bacterium', latin: 'Aliivibrio fischeri', col: 'F', from: 0, does: 'Flashes, damaging everything around you. Makes light.', fact: 'Bobtail squid farm it to erase their own shadow.', verb: 'ENERGY > LIGHT' },
  kappa: { name: 'Kappa particle', latin: 'Caedibacter', col: 'v', from: 1, does: 'Releases clouds of toxin that you are immune to.', fact: 'Turns a harmless Paramecium into a killer strain.', verb: 'ENERGY > TOXIN' },
  rhizo: { name: 'Nitrogen fixer', latin: 'Rhizobium', col: 'P', from: 1, does: 'Heals cells and speeds up growth.', fact: 'Legumes grow it special rooms in their roots.', verb: 'ENERGY > BIOMASS' },
  hypha: { name: 'Mycorrhiza', latin: 'Glomus', col: 'h', from: 2, does: 'Threads dig through terrain and turn it into biomass.', fact: 'It has lived with land plants for over 400 million years.', verb: 'ROCK > BIOMASS' },
  bdello: { name: 'Hunter bacterium', latin: 'Bdellovibrio', col: 'U', from: 0, does: 'Launches swimmers that hunt on their own.', fact: 'Rams its prey at 100 body lengths per second.', verb: 'ENERGY > HUNTERS' },
};
export const SY = Object.keys(SYM);
export const SYN = {
  loop: { a: 'cyano', b: 'aerobe', name: 'Closed Loop', desc: 'Oxygen and sugar go off in a ring of 6 blasts around you. Both work 60% faster.', fact: 'The bargain that runs almost all life on Earth.' },
  cable: { a: 'sulfur', b: 'aerobe', name: 'Cable Bacteria', desc: 'Arcs leap from enemy to enemy, every second. Sulfide also stands in for oxygen.', fact: 'Living wires move electrons across centimetres of mud.' },
  lantern: { a: 'vibrio', b: 'cyano', name: 'Inner Sun', desc: 'Rays of light burst out of you, through rock. Your glow also feeds you.', fact: 'Some sponges guide light to algae deep inside.' },
  killer: { a: 'kappa', b: 'cnido', name: 'Venom', desc: 'Harpoons leave toxin where they strike. The poisoned burst twice as wide.', fact: 'Venom evolved more than 100 separate times.' },
  mixo: { a: 'spiro', b: 'bdello', name: 'Mixotricha', desc: 'Twice the hunters. Every whirl hurls out a ring of them.', fact: 'One termite microbe is really five species in one.' },
  wood: { a: 'hypha', b: 'rhizo', name: 'Wood Wide Web', desc: 'Webs catch twice as many. Digging heals, for triple biomass.', fact: 'One fungus can link the roots of trees of different species.' },
  quorum: { a: 'vibrio', b: 'bdello', name: 'Quorum Sensing', desc: 'Every flash makes all your hunters explode, and they live on.', fact: 'Bacteria count themselves with chemical votes.' },
};
export const MUT = {
  membrane: { name: 'Thicker Membrane', desc: 'Cells are 30% tougher. A cell that is hit throws its attackers off.', max: 4, f: s => { s.mem *= 1.3; for (const c of s.cells) { c.max *= 1.3; c.hp *= 1.3; } } },
  flagella: { name: 'Flagella', desc: 'Swim 14% faster and dash further.', max: 3, f: s => { s.spd *= 1.14; s.dashT += 4; } },
  chemo: { name: 'Chemotaxis', desc: 'Food drifts to you from much further away.', max: 3, f: s => { s.pull += 36; } },
  enzyme: { name: 'Digestive Enzymes', desc: 'Dissolve soft terrain much faster, and rock slowly.', max: 3, f: s => { s.dig++; } },
  vacuole: { name: 'Storage Vacuole', desc: 'Hold 80% more energy, and fill up now.', max: 3, f: s => { s.store *= 1.8; s.en = s.store; } },
  jet: { name: 'Contractile Pulse', desc: 'Your dash tears a wake. Level 2 leaves it burning, level 3 ends in a blast.', max: 3, f: s => { s.dashCd *= .75; s.dashDmg *= 1.6; } },
  crispr: { name: 'CRISPR Memory', desc: 'Phages barely hurt you. One that bites you infects your enemies instead.', max: 1, f: s => { s.crispr = true; } },
  ferment: { name: 'Fermentation', desc: 'Your own cell draws 60% more energy from food.', max: 2, f: s => { s.ferm *= 1.6; } },
  express: { name: 'Gene Expression', desc: 'Every partner counts as one more copy, and hits 15% harder.', max: 4, f: s => { s.pow *= 1.15; } },
  reserve: { name: 'Reserves', desc: 'Heal every cell and fill up on energy.', max: 999, spare: true, f: s => { s.en = s.store; for (const c of s.cells) c.hp = c.max; } }, // only offered when nothing else is left
  slime: { name: 'Rich Biofilm', desc: 'Biofilm costs half, lasts twice as long, and glues enemies to it.', max: 2, f: s => { s.film *= .5; } },
};
export const MODS = {
  rich: { name: 'Nutrient rich', desc: 'More prey' }, bloom: { name: 'Phage bloom', desc: 'More phages, faster growth' }, porous: { name: 'Porous', desc: 'Wider caves' },
  sulfidic: { name: 'Sulfidic', desc: 'More sulfide' }, diverse: { name: 'Diverse', desc: 'More wild symbionts' }, still: { name: 'Still water', desc: 'The tide rises slowly' },
};
// Metabolism as data. Pools inside the body: en energy, sug sugar, ox oxygen, co carbon dioxide (sim.s[pool]).
// From the water: su sulfide, lt light. bio is biomass, rock is terrain. sim.flux[k] holds the live rate and the limiting pool.
export const RX = {
  sulfur: { in: ['su'], out: ['sug', 'en'] }, cyano: { in: ['lt', 'co'], out: ['sug', 'ox'] }, aerobe: { in: ['sug', 'ox'], out: ['en', 'co'] },
  cnido: { in: ['en'], out: [] }, spiro: { in: ['en'], out: [] }, vibrio: { in: ['en'], out: ['lt'] }, kappa: { in: ['en'], out: [] }, bdello: { in: ['en'], out: [] },
  rhizo: { in: ['en'], out: ['bio'] }, hypha: { in: ['rock'], out: ['bio'] },
};
export const MAKERS = ['sulfur', 'cyano', 'aerobe'], ARMS = ['cnido', 'spiro', 'vibrio', 'kappa', 'bdello']; // who feeds the body, who defends it. The order of ARMS decides who you meet
export const POOL = { en: 'ENERGY', sug: 'SUGAR', ox: 'O2', co: 'CO2', su: 'SULFIDE', lt: 'LIGHT', bio: 'BIOMASS', rock: 'ROCK' };
// One sentence per rule, for hints and the pause screen.
export const RULES = {
  ferment: 'Food becomes sugar. Alone you ferment it, slowly. A partner with oxygen burns it for far more.',
  upkeep: 'Every guest uses energy. Without it, defenders fire slowly, weakly and one tier lower.',
  react: 'Two different inks on one enemy react. It blows up.',
  field: 'A blast sets off every cloud of another ink.',
  pact: 'If half of a syntrophy dies, its partner stops for 10 s.',
  link: 'A producer that touches a defender feeds it. A fed defender attacks harder.',
  dormant: 'A guest without its food goes dormant: no cost, no work.',
  choke: 'Sulfide blocks respiration.',
  burn: 'Oxygen you do not burn, burns you.',
  sun: 'Strong light breaks phages apart.',
  burst: 'An infected cell bursts into phages. The larger the host, the larger the burst.',
  spear: 'A charging ciliate wounds everything in its path.',
  exchange: 'Hold to trade places with your idlest guest.',
  release: 'Hold to release your idlest guest.',
  regrow: 'Replacing a lost cell takes less biomass than growing a new one.',
};
// Timed changes in the water. sim.event = { k, t, warn, T, x, y }: warned for `warn` ticks, then active until T.
export const EVENTS = {
  plume: { name: 'Sulfide plume', desc: 'The vents surge. Sulfide feeds oxidisers and chokes respiration.' },
  oxic: { name: 'Oxygen pulse', desc: 'Oxygen floods the water. Your cells burn, unless a partner uses it up.' },
  bloom: { name: 'Prey bloom', desc: 'Bacteria multiply nearby. Predators follow.' },
  epidemic: { name: 'Epidemic', desc: 'Phages infect your enemies. Stay clear when they burst.' },
};
export const BOSS = {
  worm: { name: 'NEMATODA', sub: 'Swim away and HOLD E. The wall behind you stops its lunge.', moult: 'It moults. The new cuticle is soft.', dead: 'Its body feeds you back to full size.' },
  titan: { name: 'BACTERIOPHAGE T4', sub: 'Swim away and HOLD E. The wall behind you stops the needle.', moult: 'The tail sheath contracts twice.' },
};
// The inks an attack can carry, and who brings them. Order matters: combo.js counts from 1.
export const INKS = ['tox', 'lit', 'ox', 'sul', 'sug', 'gro'], FROM_INK = { kappa: 1, vibrio: 2, cyano: 3, sulfur: 4, aerobe: 5, rhizo: 6, hypha: 6 };
export const INK = {
  tox: { name: 'Toxin', desc: 'Poisons. A poisoned enemy bursts when it dies.' }, lit: { name: 'Light', desc: 'Jumps on to the next enemy.' }, ox: { name: 'Oxygen', desc: 'Burns, and breaks soft ground.' },
  sul: { name: 'Sulfide', desc: 'Numbs. Enemies stop moving.' }, sug: { name: 'Sugar', desc: 'The dead leave much more food.' }, gro: { name: 'Growth', desc: 'Every hit heals you.' },
};
// What each partner becomes. Index = tier 0..3. short is for lists, desc for cards.
export const TIER_AT = [2, 4, 7]; // score needed for tier 1, 2, 3: copies + evolution levels + levels of Gene Expression
export const TIERS = {
  cnido: [{ name: 'Harpoon', short: 'One harpoon.', desc: 'One harpoon at the nearest threat.' }, { name: 'Fan', short: 'Three harpoons in a fan.', desc: 'Each shot throws 3 harpoons in a fan.' }, { name: 'Chain', short: 'Harpoons jump to 3 more and drag them.', desc: 'Harpoons jump on to 3 more enemies and drag them together.' }, { name: 'Battery', short: 'One huge lance across the screen.', desc: 'All cells also fire one huge lance across the screen, into the thick of them.' }],
  spiro: [{ name: 'Lash', short: 'Lashes what comes close.', desc: 'Lashes what comes close.' }, { name: 'Long lash', short: 'Lashes twice as far.', desc: 'Lashes reach twice as far.' }, { name: 'Whirl', short: 'A whirl throws enemies off.', desc: 'The whole body whips round and throws a ring of enemies away.' }, { name: 'Maelstrom', short: 'Sucks all in, then tears it apart.', desc: 'Sucks in everything near, then tears it apart.' }],
  vibrio: [{ name: 'Flash', short: 'A flash around you.', desc: 'A flash hurts everything near.' }, { name: 'Pulse', short: 'The flash rolls outward.', desc: 'The flash becomes a pulse that rolls outward.' }, { name: 'Unison', short: 'All flash as one, twice as far.', desc: 'All of them flash together: one pulse, twice as far.' }, { name: 'Daybreak', short: 'A pulse across the screen, through rock.', desc: 'The pulse rolls across the whole screen, straight through rock.' }],
  kappa: [{ name: 'Cloud', short: 'A cloud of toxin.', desc: 'A cloud of toxin.' }, { name: 'Plague', short: 'Larger clouds that grow together.', desc: 'Larger clouds. Clouds that touch grow together.' }, { name: 'Stalking cloud', short: 'Wide clouds creep after enemies.', desc: 'Clouds twice as wide creep after your enemies.' }, { name: 'Toxic bloom', short: 'One cloud fills half the screen.', desc: 'One cloud fills half the screen and hunts.' }],
  bdello: [{ name: 'Hunters', short: 'Four hunters.', desc: 'Four swimmers hunt for you.' }, { name: 'Brood', short: 'A kill makes one more hunter.', desc: 'A hunter that kills makes one more hunter.' }, { name: 'Swarm', short: 'Double hunters. Spent ones explode.', desc: 'Twice the hunters. Each kill makes two more, and spent hunters explode.' }, { name: 'Pack', short: 'Triple hunters, large explosions.', desc: 'Three times the hunters, three more with each kill, in large explosions.' }],
  hypha: [{ name: 'Thread', short: 'Threads dig and sting.', desc: 'Threads dig and sting.' }, { name: 'Forked thread', short: 'A thread holds 3 enemies.', desc: 'A thread runs through 3 enemies and holds them.' }, { name: 'Web', short: 'A web ties up 8 enemies.', desc: 'The thread jumps through 8 enemies and ties them up. Digs twice as fast.' }, { name: 'Mycelium', short: 'A web ties up 20, through rock.', desc: 'A web binds 20 enemies across the screen, through rock.' }],
  sulfur: [{ name: 'Oxidiser', short: 'Sulfide becomes sugar.', desc: 'Sulfide becomes sugar.' }, { name: 'Vent', short: 'Lets off numbing clouds.', desc: 'Lets off clouds of sulfide that numb enemies.' }, { name: 'White smoker', short: 'Numbing clouds, twice as wide.', desc: 'The sulfide clouds are twice as wide.' }, { name: 'Black smoker', short: 'A numbing cloud fills half the screen.', desc: 'A cloud that fills half the screen. All in it stand still.' }],
  cyano: [{ name: 'Light harvest', short: 'Light becomes sugar and oxygen.', desc: 'Light becomes sugar and oxygen.' }, { name: 'Bubbles', short: 'Lets off oxygen that can burn.', desc: 'Lets off clouds of oxygen. Another attack sets them on fire.' }, { name: 'Oxygen bloom', short: 'Oxygen clouds, twice as wide.', desc: 'The oxygen clouds are twice as wide.' }, { name: 'Great Oxidation', short: 'Explosive oxygen fills half the screen.', desc: 'Oxygen fills half the screen, ready to blow.' }],
  aerobe: [{ name: 'Respiration', short: 'Burns sugar for energy.', desc: 'Burns sugar for energy.' }, { name: 'Overflow', short: 'Spare energy bursts out.', desc: 'Nearly full of energy? It bursts out around you.' }, { name: 'Surge', short: 'The burst reaches twice as far.', desc: 'The burst of spare energy reaches twice as far.' }, { name: 'Respiratory burst', short: 'The burst crosses the whole screen.', desc: 'Spare energy leaves as a wave across the whole screen.' }],
  rhizo: [{ name: 'Repair', short: 'Heals one cell at a time.', desc: 'Heals one cell at a time.' }, { name: 'Nodule', short: 'Heals two cells at a time.', desc: 'Heals one more cell at a time.' }, { name: 'Spores', short: 'Waves of growth hurt them, heal you.', desc: 'Sends out waves of growth. Each enemy they hit heals you.' }, { name: 'Regrowth', short: 'Lost cells grow back every 20 s.', desc: 'Large waves, and a lost cell grows back every 20 s.' }],
};
// The third level: it wakes by itself when these syntrophies are alive at the same time.
export const COMBO = {
  column: { name: 'Winogradsky Column', needs: ['loop', 'cable', 'lantern'], desc: 'Sulfide below you, oxygen above. Every 4 s the layers meet and blow up.', fact: 'A jar of mud in the sun sorts itself into layers of life. It can run for more than a year.' },
  sea: { name: 'Milky Sea', needs: ['lantern', 'quorum'], desc: 'Every flash crosses the whole screen, twice as often.', fact: 'Light bacteria once lit 15,000 square kilometres of ocean, bright enough to see from space.' },
  holo: { name: 'Holobiont', needs: 4, desc: 'Every attack carries two inks at once. Everything reacts.', fact: 'You are not one organism. Your body is home to trillions of microbes.' },
};
const more = (n, t) => n > 1 ? `${n} more for ${t.name}: ${t.desc[0].toLowerCase()}${t.desc.slice(1)}` : `One more for ${t.name}: ${t.desc[0].toLowerCase()}${t.desc.slice(1)}`;
// i = sim.tierInfo(k, 1): the tier after taking the card, and what comes next.
export const CARD = { copy: 'Replicate', evolve: 'Evolve', gene: 'Gene transfer',
  stack: (i, up) => up ? `${i.now.name.toUpperCase()}. ${i.now.desc}` : i.next ? `All hit harder. ${more(i.next.left, i.next)}` : 'All hit harder.',
  ink: k => { const q = INKS[FROM_INK[k] - 1]; return q ? ` Gives ${INK[q].name.toLowerCase()} to all attacks.` : ''; } };
// Free-living organisms. Flags: prey (food by touch), threat (counts as an enemy, weapons aim at it), neutral, helps, still (never moves or is shoved), boss. burst: phages from an infected one, 0 = immune.
const ROWS = [
  { n: 'Coccobacillus', prey: 1, burst: 2, hp: 2, r: 3, bio: 1, e: 2 }, { n: 'Clostridium', threat: 1, burst: 3, hp: 6, r: 3, sp: .62, dmg: 5, bio: 1.2, e: 1.5 }, { n: 'Bacteriophage', threat: 1, hp: 2, r: 2, sp: .52, dmg: 6, bio: .3, e: .5 },
  { n: 'Didinium gargantua', eats: ['param'], threat: 1, burst: 10, hp: 36, r: 7, sp: .55, dmg: 11, bio: 6, e: 6 }, { n: 'Amoeba proteus', eats: ['rod', 'clost', 'param', 'eugle'], threat: 1, burst: 26, hp: 130, r: 11, sp: .26, dmg: 14, bio: 16, e: 14 }, { n: 'Endospore cyst', threat: 1, still: 1, hp: 170, r: 9, sp: 0, dmg: 4, bio: 18, e: 20 },
  { n: 'Nematoda', threat: 1, still: 1, boss: 1, hp: 1, r: 9, sp: 1, dmg: 14, bio: 4, e: 4 }, { n: 'Giant phage', threat: 1, still: 1, boss: 1, hp: 1, r: 22, sp: .5, dmg: 16, bio: 100, e: 50 },
];
export const MAXT = 96, OWN = ROWS.length; // ids below OWN are stepped by sim.js, the rest by fauna.js
export const MT = [...ROWS, ...FA.FAUNA];
export const M = Object.fromEntries(['rod', 'clost', 'phage', 'ciliate', 'amoeba', 'cyst', 'seg', 'titan', ...FA.FAUNA.map(q => q.key)].map((k, i) => [k, i]));
const flag = k => Uint8Array.from({ length: MAXT }, (_, i) => +MT[i]?.[k] || 0);
export const PREY = flag('prey'), THREAT = flag('threat'), STILL = flag('still'), BOSSY = flag('boss'), BURST = flag('burst');
// The food web: EATS[hunter * MAXT + meal] = 1. From the field eats: [keys] in the rows.
export const EATS = new Uint8Array(MAXT * MAXT); MT.forEach((q, i) => (q.eats || []).forEach(k => { if (k in M) EATS[i * MAXT + M[k]] = 1; }));
