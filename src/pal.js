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
// seal: the plug and its last layer. Lighter than any rock when unlit, so it reads as another matter from afar.
// lens: water and rock as the optics of that stratum show them. The rows without lens are plain bright field: seen while the optics switch and on the victory screen.
export const STRATA_PAL = {
  vent:     { i: 0, water: ['#0c161d', '#11202a', '#183140', '#29586b', '#2f6478'], rock: ['#070a0c', '#0d1216', '#3a3632', '#8d8069'], soft: ['#120b0a', '#22130f', '#6b3a26', '#b06b42'], seal: [['#3a2a22', '#4d382c', '#7a563c', '#c48a5c'], ['#5a3b2a', '#6e4a34', '#96684a', '#e0a878']], sun: '#9fd0d8', dirt: '#8b8874', lens: { water: ['#04070a', '#070c11', '#0c161c', '#17272f', '#365562'], rock: ['#030405', '#050709', '#0a0c0d', '#b08d4e'], soft: ['#060302', '#0a0504', '#120907', '#9c5a35'] } },
  mat:      { i: 1, water: ['#0c2021', '#112d2d', '#184443', '#29726a', '#2f8076'], rock: ['#050d0d', '#0b1a19', '#29463c', '#86a67f'], soft: ['#0a140c', '#152818', '#4a6a35', '#9db865'], seal: [['#2e3a24', '#3d4c2c', '#66753f', '#b3bd78'], ['#4a5530', '#5f6b3b', '#828f52', '#cdd598']], sun: '#bfe6c4', dirt: '#8c9474', lens: { water: ['#25545a', '#285b61', '#2e686e', '#3a7e84', '#5b9da1'], rock: ['#0c2226', '#10292d', '#173439', '#bcdccd'], soft: ['#10261a', '#142e1f', '#1e4029', '#c0da98'] } },
  sediment: { i: 2, water: ['#2b2721', '#37322a', '#484136', '#69604c', '#716751'], rock: ['#0b0a09', '#151310', '#615947', '#b0a483'], soft: ['#0b0908', '#1a1310', '#654c3a', '#a5835f'], seal: [['#4a4234', '#5c523f', '#857758', '#c4b68c'], ['#6b5f47', '#7d7054', '#a08f6c', '#ddd0a8']], sun: '#e6e0cc', dirt: '#a09678', lens: { water: ['#100e11', '#161418', '#242026', '#423b45', '#675b68'], rock: ['#17181f', '#1f2029', '#2b2c38', '#8f8a86'], soft: ['#1b1512', '#251c18', '#3a2b23', '#93775a'] } },
  soil:     { i: 3, water: ['#16131b', '#201c28', '#2f2a3a', '#514960', '#5b536b'], rock: ['#0a0706', '#15100d', '#54412f', '#9c7d58'], soft: ['#0c0807', '#1b120d', '#63432c', '#ab7e52'], seal: [['#4a3038', '#5f3e48', '#8a5a66', '#c98f9b'], ['#6d4450', '#80525f', '#a87280', '#e0aab4']], sun: '#cfc4dc', dirt: '#948670', lens: { water: ['#332d39', '#3b3443', '#463e4f', '#675d72', '#81768c'], rock: ['#17100f', '#1f1614', '#33241d', '#c4b8cc'], soft: ['#1a0f0b', '#261610', '#3d271a', '#c4b8cc'] } },
  leaf:     { i: 4, water: ['#12291a', '#193921', '#24542c', '#3d7c3c', '#44853f'], rock: ['#061008', '#0c1f10', '#4c6c27', '#a5b058'], soft: ['#07130a', '#0f2614', '#466f2e', '#94ad55'], seal: [['#2c4a22', '#3b5f2c', '#5f8a3f', '#a9c468'], ['#476b30', '#58813b', '#7ba352', '#c8dc8c']], sun: '#eef0b0', dirt: '#a3a878', lens: { water: ['#040805', '#060c07', '#0b160d', '#142a17', '#2f6a33'], rock: ['#0c3515', '#11461c', '#1b6b2b', '#6fd45a'], soft: ['#12380f', '#194814', '#2c6b1f', '#8fce52'] } },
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
  11: { m: 1, seal: 0 }, 12: { m: 1, seal: 1 }, 13: { m: 2, seal: 0 }, // the plug in the way up, its last layer, and the rubble it leaves: colours per stratum (seal)
  14: { m: 6, r: ['#24160a', '#4a3014', '#7a5422', '#8a622c'] }, // floc: amber debris, loose, you swim through. Duller than the energy ochre: it is not food
  15: { m: 7, r: ['#3a4a38', '#3a4a38', '#8a977c', '#8a977c'], thread: ['#d2cba0', '#a3cc6a', '#b5a986', '#cbbbd6', '#86c45c'] }, // threads: a line thinner than its tile, one colour per stratum
  16: { m: 1, r: ['#24303a', '#33434e', '#5f7680', '#c9d2cc'] }, // glass: empty diatom shells, the lamp passes
  10: { m: 5, r: ['#3f6138', '#3f6138', '#7fa650', '#7fa650'] }, // living mat: coloured edge
};
