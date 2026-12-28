// Species, habitats, blight, bonds and mutation cards. Pure data plus small apply functions.
export const SPECIES = {
  bee:       { name: 'Bee', group: 4, home: 'flowerbed', color: 'I', role: 'Darting swarm', desc: 'Fast little stingers that pick foes apart.', stronger: 'Barbed Stings' },
  frog:      { name: 'Frog', group: 1, home: 'pond', color: '5', role: 'Swallows whole', desc: 'Snaps up small blight in a single gulp.', stronger: 'Longer Tongue' },
  beetle:    { name: 'Stag Beetle', group: 1, home: 'oldstump', color: 'D', role: 'Charger', desc: 'Ploughs through the thickest crowd.', stronger: 'Polished Horns' },
  firefly:   { name: 'Firefly', group: 2, home: 'glowcaps', color: 'V', role: 'Chain lightning', desc: 'Sparks that leap from foe to foe.', stronger: 'Brighter Belly' },
  butterfly: { name: 'Butterfly', group: 2, home: 'flowerbed', color: 'C', role: 'Healer', desc: 'Dust slows and weakens. Sometimes drops a heart.', stronger: 'Richer Dust' },
  snail:     { name: 'Snail', group: 1, home: 'pond', color: 'v', role: 'Living wall', desc: 'Blight chases it. Its slime slows them down.', stronger: 'Thicker Shell' },
  wren:      { name: 'Wren', group: 1, home: 'berrybush', color: 't', role: 'Dive bomber', desc: 'Drops from the sky into the biggest cluster.', stronger: 'Sharper Beak' },
  mushling:  { name: 'Mushling', group: 2, home: 'oldstump', color: 'c', role: 'Spore bomb', desc: 'Runs in, goes poof, grows back.', stronger: 'Stronger Spores' },
};
export const SP = Object.keys(SPECIES);
export const HABITATS = {
  flowerbed: { name: 'Flower Bed', cost: 18, gives: 'Makes sap', r: 84 },
  pond:      { name: 'Lily Pond', cost: 22, gives: 'Heals you', r: 92 },
  oldstump:  { name: 'Old Stump', cost: 24, gives: 'Puffs spores', r: 84 },
  glowcaps:  { name: 'Glowcaps', cost: 22, gives: 'Zaps blight', r: 88 },
  berrybush: { name: 'Berry Bush', cost: 20, gives: 'Lobs berries', r: 84 },
};
export const HAB = Object.keys(HABITATS);
// Blight types: hp, speed, radius, sap
export const E = { mite: 0, gnat: 1, grub: 2, weevil: 3, spitter: 4, husk: 5, nest: 6, stag: 7, mother: 8, tentacle: 9 };
export const ET = [
  { n: 'mite', hp: 5, sp: .56, r: 4, val: 1, small: 1, sh: 0 }, { n: 'gnat', hp: 4, sp: .95, r: 4, val: 1, small: 1, sh: 0, z: 9 }, { n: 'grub', hp: 26, sp: .3, r: 7, val: 3, sh: 2 },
  { n: 'weevil', hp: 34, sp: .42, r: 7, val: 4, sh: 2 }, { n: 'spitter', hp: 22, sp: .3, r: 6, val: 3, sh: 1 }, { n: 'husk', hp: 170, sp: .27, r: 12, val: 12, sh: 3, heavy: 1 },
  { n: 'nest', hp: 230, sp: 0, r: 15, val: 24, sh: 4, heavy: 1 }, { n: 'stag', hp: 2600, sp: .5, r: 24, val: 90, sh: 5, heavy: 1 }, { n: 'mother', hp: 9000, sp: 0, r: 36, val: 200, sh: 5, heavy: 1 }, { n: 'tentacle', hp: 90, sp: 0, r: 8, val: 5, sh: 2, heavy: 1 },
];
export const BONDS = {
  pollination: { a: 'bee', b: 'butterfly', name: 'Pollination', desc: 'Dusted foes burst into flowers and drop extra sap.', fact: 'Bees and butterflies help most wild flowers set seed.' },
  glowbelly:   { a: 'frog', b: 'firefly', name: 'Glowbelly', desc: 'Every gulp sets off a burst of lightning.', fact: 'A frog that eats fireflies can glow from the inside.' },
  ambrosia:    { a: 'beetle', b: 'mushling', name: 'Fungus Farmers', desc: 'Charging beetles plant spore clouds.', fact: 'Ambrosia beetles carry and farm their own fungus.' },
  shellnest:   { a: 'bee', b: 'snail', name: 'Shell Nest', desc: 'Touching a snail wakes the bees inside.', fact: 'Some mason bees nest in empty snail shells.' },
  stowaway:    { a: 'wren', b: 'snail', name: 'Stowaways', desc: 'Dives hit wider and splash slime.', fact: 'Tiny snails can survive a trip through a bird.' },
  thundercrop: { a: 'firefly', b: 'mushling', name: 'Thunder Crop', desc: 'Lightning regrows spent mushlings at once.', fact: 'Lightning strikes can make mushrooms fruit.' },
  flush:       { a: 'beetle', b: 'wren', name: 'Flushed Out', desc: 'Charged foes take double damage for a while.', fact: 'Birds follow big animals to catch what they flush out.' },
  slick:       { a: 'frog', b: 'snail', name: 'Slippery Supper', desc: 'Frogs swallow bigger foes that stand in slime.', fact: 'Frogs and snails share the same damp corners.' },
  stormdust:   { a: 'butterfly', b: 'firefly', name: 'Storm Dust', desc: 'Lightning leaps further and hits dusted foes twice as hard.', fact: 'Butterfly wing scales build up static in flight.' },
};
export const SPRIG_CARDS = {
  roots:   { name: 'Deep Roots', desc: '+1 max leaf and heal 1.', max: 4, icon: 'leaf_full', f: s => { s.maxhp++; s.hp = Math.min(s.maxhp, s.hp + 1); } },
  reach:   { name: 'Wide Canopy', desc: 'Collect sap from much further away.', max: 3, icon: 'mote_big', f: s => { s.magnet += 16; } },
  quick:   { name: 'Spring Step', desc: 'Move 10% faster.', max: 3, icon: 'sprig_run', f: s => { s.speed *= 1.1; } },
  dash:    { name: 'Tumbleseed', desc: 'Dash recovers 30% faster and shoves harder.', max: 3, icon: 'sprig_dash', f: s => { s.dashCd *= .7; s.dashPush += 2; } },
  gift:    { name: 'Generous Heart', desc: 'Giving is faster and 15% cheaper.', max: 3, icon: 'drop', f: s => { s.give *= .85; } },
  bloom:   { name: 'Flower Steps', desc: 'Your trail greens the ground. Green ground hurts blight.', max: 3, icon: 'flower_meadow_2', f: s => { s.trail++; } },
  kin:     { name: 'Kinship', desc: 'Every companion deals 12% more.', max: 5, icon: 'mote_big', f: s => { s.kin *= 1.12; } },
  regrow:  { name: 'Regrowth', desc: 'Regrow a leaf every 40 seconds.', max: 2, icon: 'leaf_full', f: s => { s.regrow++; } },
};
export const MODS = {
  quiet:   { name: 'Quiet', desc: 'Less blight' }, swarm: { name: 'Swarming', desc: 'More blight, more sap' }, fertile: { name: 'Fertile', desc: '2 more habitats' },
  lost:    { name: 'Lost Friends', desc: '2 more sleepers' }, spring: { name: 'Fresh Spring', desc: 'Heals 3 leaves' },
};
