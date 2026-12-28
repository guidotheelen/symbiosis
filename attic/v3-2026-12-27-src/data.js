// Strata, symbionts, organisms, syntrophies and mutations. Everything named here is real biology.
export const STRATA = [
  { id: 'vent', name: 'Hydrothermal Vent', age: '3.8 Ga', mag: 2000, bar: '5 um', need: 8, ev: ['plume','bloom'], note: 'No light. No oxygen. Sulfide feeds everything.' },
  { id: 'mat', name: 'Microbial Mat', age: '2.4 Ga', mag: 1000, bar: '10 um', need: 13, ev: ['oxic','bloom','plume'], note: 'Light arrives. Oxygen is a poison, and a fuel.' },
  { id: 'sediment', name: 'Marine Sediment', age: '1.0 Ga', mag: 400, bar: '25 um', need: 16, ev: ['plume','bloom','epidemic'], boss: 'worm', note: 'Packed grains. Something large moves between them.' },
  { id: 'soil', name: 'First Soil', age: '0.45 Ga', mag: 100, bar: '100 um', need: 19, ev: ['bloom','epidemic','plume'], note: 'Roots and fungi trade in the dark.' },
  { id: 'leaf', name: 'Living Leaf', age: '0.40 Ga', mag: 40, bar: '250 um', need: 23, ev: ['oxic','epidemic','bloom'], boss: 'titan', note: 'The surface. The light. The oldest enemy.' },
];
export const SYM = {
  sulfur: { name: 'Sulfur oxidiser', latin: 'Candidatus Endoriftia', col: 'o', from: 0, does: 'Sulfide becomes sugar.', fact: 'Feeds giant tube worms that have no mouth and no gut.', verb: 'H2S > SUGAR' },
  aerobe: { name: 'Proto-mitochondrion', latin: 'Alphaproteobacterium', col: 'p', from: 0, does: 'Burns sugar with oxygen for a flood of energy.', fact: 'Every animal and plant cell descends from this one deal.', verb: 'SUGAR + O2 > ENERGY' },
  cyano: { name: 'Cyanobacterium', latin: 'Gloeomargarita', col: 'G', from: 1, does: 'Light becomes sugar and oxygen. Oxygen burns anaerobes.', fact: 'Its closest relatives became the chloroplast.', verb: 'LIGHT > SUGAR + O2' },
  cnido: { name: 'Cnidocyst', latin: 'Myxozoa', col: 'h', from: 0, does: 'Fires a harpoon at the nearest threat.', fact: 'One of the fastest movements in biology: under a microsecond.', verb: 'ENERGY > HARPOON' },
  spiro: { name: 'Spirochaete', latin: 'Treponema', col: 'F', from: 0, does: 'Lashes nearby cells and makes you swim faster.', fact: 'Mixotricha swims with 250,000 of them stuck to its skin.', verb: 'WHIP + SPEED' },
  vibrio: { name: 'Light bacterium', latin: 'Aliivibrio fischeri', col: 'F', from: 0, does: 'Flashes, damaging everything around you. Makes light.', fact: 'Bobtail squid farm it to erase their own shadow.', verb: 'ENERGY > LIGHT' },
  kappa: { name: 'Kappa particle', latin: 'Caedibacter', col: 'v', from: 1, does: 'Releases clouds of toxin that you are immune to.', fact: 'Turns a harmless Paramecium into a killer strain.', verb: 'ENERGY > TOXIN' },
  rhizo: { name: 'Nitrogen fixer', latin: 'Rhizobium', col: 'P', from: 1, does: 'Heals cells and speeds up growth.', fact: 'Legumes grow it special rooms in their roots.', verb: 'ENERGY > BIOMASS' },
  hypha: { name: 'Mycorrhiza', latin: 'Glomus', col: 'h', from: 2, does: 'Threads dig through terrain and turn it into biomass.', fact: 'Plants could not have reached land without it.', verb: 'ROCK > BIOMASS' },
  bdello: { name: 'Hunter bacterium', latin: 'Bdellovibrio', col: 'U', from: 0, does: 'Launches swimmers that hunt on their own.', fact: 'Rams its prey at 100 body lengths per second.', verb: 'ENERGY > HUNTERS' },
};
export const SY = Object.keys(SYM);
export const SYN = {
  loop: { a: 'cyano', b: 'aerobe', name: 'Closed Loop', desc: 'Both work 60% faster. If one dies, its partner stops for 10 s.', fact: 'The bargain that runs almost all life on Earth.' },
  cable: { a: 'sulfur', b: 'aerobe', name: 'Cable Bacteria', desc: 'Both work a third faster. Sulfide replaces oxygen. If one dies, its partner stops for 10 s.', fact: 'Living wires move electrons across centimetres of mud.' },
  lantern: { a: 'vibrio', b: 'cyano', name: 'Inner Sun', desc: 'Both work a third faster. Your glow counts as light. If one dies, its partner stops for 10 s.', fact: 'Some sponges guide light to algae deep inside.' },
  killer: { a: 'kappa', b: 'cnido', name: 'Venom', desc: 'Both work a third faster. Four in ten harpoons carry toxin. If one dies, its partner stops for 10 s.', fact: 'Venom evolved more than 100 separate times.' },
  mixo: { a: 'spiro', b: 'bdello', name: 'Mixotricha', desc: 'Both work a third faster. Twice the hunters. If one dies, its partner stops for 10 s.', fact: 'One termite microbe is really five species in one.' },
  wood: { a: 'hypha', b: 'rhizo', name: 'Wood Wide Web', desc: 'Both work a third faster. Digging heals, for triple biomass. If one dies, its partner stops for 10 s.', fact: 'Fungal threads trade between trees of different species.' },
  quorum: { a: 'vibrio', b: 'bdello', name: 'Quorum Sensing', desc: 'Both work a third faster. A flash makes all hunters burst. If one dies, its partner stops for 10 s.', fact: 'Bacteria count themselves with chemical votes.' },
};
export const MUT = {
  membrane: { name: 'Thicker Membrane', desc: 'All cells have 30% more integrity.', max: 4, f: s => { s.mem *= 1.3; for (const c of s.cells) { c.max *= 1.3; c.hp *= 1.3; } } },
  flagella: { name: 'Flagella', desc: 'Swim 14% faster and dash further.', max: 3, f: s => { s.spd *= 1.14; s.dashT += 4; } },
  chemo: { name: 'Chemotaxis', desc: 'Food drifts to you from much further away.', max: 3, f: s => { s.pull += 36; } },
  enzyme: { name: 'Digestive Enzymes', desc: 'Dissolve soft terrain much faster, and rock slowly.', max: 3, f: s => { s.dig++; } },
  vacuole: { name: 'Storage Vacuole', desc: 'Hold 80% more energy, and fill up now.', max: 3, f: s => { s.store *= 1.8; s.en = s.store; } },
  jet: { name: 'Contractile Pulse', desc: 'Dash recovers faster and hits harder.', max: 3, f: s => { s.dashCd *= .75; s.dashDmg *= 1.6; } },
  crispr: { name: 'CRISPR Memory', desc: 'Phages do a third of the damage and cannot replicate in you.', max: 1, f: s => { s.crispr = true; } },
  ferment: { name: 'Fermentation', desc: 'Your own cell draws 60% more energy from food.', max: 2, f: s => { s.ferm *= 1.6; } },
  express: { name: 'Gene Expression', desc: 'All symbionts are 15% stronger.', max: 6, f: s => { s.pow *= 1.15; } },
  reserve: { name: 'Reserves', desc: 'Heal every cell and fill up on energy.', max: 999, spare: true, f: s => { s.en = s.store; for (const c of s.cells) c.hp = c.max; } }, // only offered when nothing else is left
  slime: { name: 'Rich Biofilm', desc: 'Biofilm costs half and lasts twice as long.', max: 2, f: s => { s.film *= .5; } },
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
export const POOL = { en: 'ENERGY', sug: 'SUGAR', ox: 'O2', co: 'CO2', su: 'SULFIDE', lt: 'LIGHT', bio: 'BIOMASS', rock: 'ROCK' };
// One sentence per rule, for hints and the pause screen.
export const RULES = {
  ferment: 'Food becomes sugar. Alone you ferment it, slowly. A partner with oxygen burns it for far more.',
  upkeep: 'Every guest uses energy. Without it, defenders fire slowly and weakly.',
  link: 'A producer that touches a defender feeds it. A fed defender attacks harder.',
  dormant: 'A guest without its food goes dormant: no cost, no work.',
  choke: 'Sulfide blocks respiration.',
  burn: 'Oxygen you do not burn, burns you.',
  sun: 'Strong light breaks phages apart.',
  burst: 'An infected cell bursts into phages. The larger the host, the larger the burst.',
  spear: 'A charging Didinium wounds everything in its path.',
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
export const CARD = { copy: 'Replicate', copyDesc: n => `One more ${n.toLowerCase()}, and all of them work 12% harder.`, evolve: 'Evolve', gene: 'Gene transfer', evolveDesc: n => `Every ${n.toLowerCase()} works 30% harder.` };
// Free-living organisms
export const M = { rod: 0, clost: 1, phage: 2, ciliate: 3, amoeba: 4, cyst: 5, seg: 6, titan: 7 };
export const MT = [
  { n: 'Coccobacillus', hp: 2, r: 3, bio: 1, e: 2 }, { n: 'Clostridium', hp: 6, r: 3, sp: .62, dmg: 5, bio: 1.2, e: 1.5 }, { n: 'Bacteriophage', hp: 2, r: 2, sp: .52, dmg: 6, bio: .3, e: .5 },
  { n: 'Didinium', hp: 36, r: 7, sp: .55, dmg: 11, bio: 6, e: 6 }, { n: 'Amoeba proteus', hp: 130, r: 11, sp: .26, dmg: 14, bio: 16, e: 14 }, { n: 'Endospore cyst', hp: 170, r: 9, sp: 0, dmg: 4, bio: 18, e: 20 },
  { n: 'Nematoda', hp: 1, r: 9, sp: 1, dmg: 14, bio: 4, e: 4 }, { n: 'Giant phage', hp: 1, r: 22, sp: .5, dmg: 16, bio: 100, e: 50 },
];
