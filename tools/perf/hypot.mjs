// Is hypot() of src/px.js the same as Math.hypot, bit for bit? The simulation depends on it. node tools/perf/hypot.mjs (about 5 s)
import { hypot } from '../../src/px.js';
const f = new Float32Array(1), R = Math.random, G = [() => R() * 4 - 2, () => (R() - .5) * 2000, () => (f[0] = (R() - .5) * 1300, f[0]), () => (R() - .5) * 10 ** (R() * 40 - 20), () => Math.round(R() * 20 - 10), () => 0, () => -0, () => 5e-324 * Math.floor(R() * 50), () => 1e308 * R() * 1.7], S = [NaN, Infinity, -Infinity, 0, -0, 1, undefined];
let n = 0, bad = 0; const test = (a, b) => { n++; if (!Object.is(hypot(a, b), Math.hypot(a, b)) && bad++ < 5) console.log('differs', a, b, hypot(a, b), Math.hypot(a, b)); };
for (const a of S) for (const b of S) test(a, b); for (const g of G) for (const k of G) for (let i = 0; i < 6e5; i++) test(g(), k());
console.log(`${n} pairs, ${bad} differ`); process.exitCode = bad ? 1 : 0;
