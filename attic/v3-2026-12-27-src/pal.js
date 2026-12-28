// ART TEAM. Raw plate inks. Signal colours keep one meaning everywhere in the game (see docs/ART.md).
export const HEX = {
  k: '#0a0d0e', // field black
  h: '#e6e0cc', // bone: text, instruments
  H: '#fffbe9', // bone white: you
  g: '#a7a48f', d: '#66675c', s: '#383c37', n: '#1c2120',
  U: '#e3a83b', // energy / sugar (ochre)
  Y: '#8f6420', F: '#a9dcd2', // oxygen (pale cyan)
  D: '#4b8f8c', o: '#a3a53a', // sulfide (olive)
  O: '#5c5f22', c: '#ff5f3c', // danger (vermilion, light enough to hold against its black edge for colour-blind players)
  x: '#8a2a20', q: '#3f1714', p: '#c98f9b', // tissue pink (hosts, muscle)
  P: '#6d4450', G: '#7fa650', 1: '#3f6138', v: '#8c7fc0', V: '#4a4272',
};
export const u32 = (hex, a = 255) => { const n = parseInt(hex.slice(1), 16); return ((a << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; };
export const C = {}; for (const k in HEX) C[k] = u32(HEX[k]);
export const rgbh = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
export const rgb = c => rgbh(HEX[c]);
// Per stratum. water: ghost, shadow, far, lit (four tones, no more), then the speck tone for plankton and thin lines only. Matter rows: [core, crust in shadow, crust in light, rim].
export const STRATA_PAL = {
  vent:     { i: 0, water: ['#0c161d', '#11202a', '#183140', '#29586b', '#2f6478'], rock: ['#070a0c', '#0d1216', '#3a3632', '#8d8069'], soft: ['#120b0a', '#22130f', '#6b3a26', '#b06b42'], sun: '#9fd0d8', dirt: '#8b8874' },
  mat:      { i: 1, water: ['#0c2021', '#112d2d', '#184443', '#29726a', '#2f8076'], rock: ['#050d0d', '#0b1a19', '#29463c', '#86a67f'], soft: ['#0a140c', '#152818', '#4a6a35', '#9db865'], sun: '#bfe6c4', dirt: '#8c9474' },
  sediment: { i: 2, water: ['#2b2721', '#37322a', '#484136', '#69604c', '#716751'], rock: ['#0b0a09', '#151310', '#615947', '#b0a483'], soft: ['#0b0908', '#1a1310', '#654c3a', '#a5835f'], sun: '#e6e0cc', dirt: '#a09678' },
  soil:     { i: 3, water: ['#16131b', '#201c28', '#2f2a3a', '#514960', '#5b536b'], rock: ['#0a0706', '#15100d', '#54412f', '#9c7d58'], soft: ['#0c0807', '#1b120d', '#63432c', '#ab7e52'], sun: '#cfc4dc', dirt: '#948670' },
  leaf:     { i: 4, water: ['#12291a', '#193921', '#24542c', '#3d7c3c', '#44853f'], rock: ['#061008', '#0c1f10', '#4c6c27', '#a5b058'], soft: ['#07130a', '#0f2614', '#466f2e', '#94ad55'], sun: '#eef0b0', dirt: '#a3a878' },
};
// Look of every tile type: { m: 0 water, 1 solid, 2 loose, 3 liquid, 4 gas, 5 film; r: matter row }. Missing types use the stratum rock look.
export const MATS = {
  0: { m: 0 }, 1: { m: 1 }, 2: { m: 1, soft: 1 }, 3: { m: 2 },
  4: { m: 1, r: ['#11120a', '#24250f', '#6b6d24', '#a3a53a'] }, // sulfide ore
  5: { m: 1, r: ['#1f3b3b', '#1f3b3b', '#2f5755', '#a9dcd2'] }, // your biofilm
  6: { m: 1, r: ['#2b1a23', '#47303b', '#7d5260', '#c98f9b'] }, // root
  7: { m: 1, r: ['#5a574b', '#6f6b5c', '#8f8a76', '#bdb69f'] }, // bone / test: the one matter that stays pale unlit
  8: { m: 3, r: ['#3a3b12', '#3a3b12', '#5c5f22', '#ff5f3c'] }, // brine: sulfide body, danger edge
  9: { m: 4, r: ['#2b4a4a', '#2b4a4a', '#3d6664', '#a9dcd2'] }, // oxygen gas: hollow
  10: { m: 5, r: ['#3f6138', '#3f6138', '#7fa650', '#7fa650'] }, // living mat: coloured edge
};
