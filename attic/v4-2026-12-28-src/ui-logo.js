// UX TEAM: the logotype. Engraved like the marks on an instrument: one stroke width, square ends, cut corners. The O is a cell with one guest inside.
import { Px } from './px.js';
import { C } from './pal.js';
const { max, abs, ceil, round } = Math;

// Polylines on a 3 px square pen, in a box 25 high; the first number is the letter's width.
const L = {
  S: [15, [12, 0, 2, 0, 0, 2, 0, 9, 2, 11, 10, 11, 12, 13, 12, 20, 10, 22, 0, 22]],
  Y: [15, [0, 0, 0, 5, 6, 12, 6, 22], [12, 0, 12, 5, 6, 12]],
  M: [17, [0, 22, 0, 0, 7, 9, 14, 0, 14, 22]],
  B: [15, [0, 22, 0, 0, 9, 0, 11, 2, 11, 9, 9, 11, 0, 11], [9, 11, 10, 11, 12, 13, 12, 20, 10, 22, 0, 22]],
  I: [3, [0, 0, 0, 22]],
  O: [21, [4, 0, 14, 0, 18, 4, 18, 18, 14, 22, 4, 22, 0, 18, 0, 4, 4, 0]],
};
const GAP = 7, PAD = 1, COL = 8;
export const LOGO = { w: 0, h: 25 + PAD * 2, col: COL, cols: 0, frames: 1, guests: [] };
export function logoSprites() {
  const on = new Set(), key = (x, y) => y * 1000 + x; let x = PAD; LOGO.guests = [];
  for (const ch of 'SYMBIOSIS') {
    const [w, ...st] = L[ch]; if (ch === 'O') LOGO.guests.push({ x: x + 9, y: PAD + 15, k: 'aerobe' }); // low and off centre: a guest, not a pupil
    for (const p of st) for (let i = 0; i + 3 < p.length; i += 2) { const [a, b, c, d] = p.slice(i, i + 4), n = max(abs(c - a), abs(d - b)); for (let t = 0; t <= n; t++) for (let q = 0; q < 9; q++) on.add(key(x + round(a + (c - a) * t / n) + q % 3, PAD + round(b + (d - b) * t / n) + (q / 3 | 0))); }
    x += w + GAP;
  }
  LOGO.w = x - GAP + PAD; LOGO.cols = ceil(LOGO.w / COL); const out = [];
  // cut into columns, so the title can appear from the left; a black rim keeps it off the specimen
  for (let c = 0; c < LOGO.cols; c++) { const s = new Px(COL, LOGO.h); for (let y = 0; y < LOGO.h; y++) for (let k = 0; k < COL; k++) { const q = c * COL + k; let e = 0; for (let j = 0; j < 9 && !e; j++) e = on.has(key(q + j % 3 - 1, y + (j / 3 | 0) - 1)); if (on.has(key(q, y))) s.set(k, y, C.H); else if (e) s.set(k, y, C.k); } out.push(s); }
  return { logo: { frames: out, ax: 0, ay: 0 } };
}
