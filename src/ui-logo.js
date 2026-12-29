// UX TEAM: the logotype. Grown, not drawn: every letter is a filament with an uneven wall, webbed where strokes meet, and no two are the same. The O is a cell with one guest inside.
import { Px, rng, hypot } from './px.js';
import { C } from './pal.js';
const { PI, max, min, ceil, floor, round, sin, exp, log } = Math;

// Centre lines in a box 26 high; the first number is the letter's width. The corners are rounded off below. A line that ends where it began is a loop.
const L = {
  S: [16, [15, 4, 12, 0, 3, -1, -1, 5, 2, 11, 13, 13, 17, 20, 12, 27, 3, 26, 0, 22]],
  Y: [17, [0, 0, 2, 8, 8, 14], [17, 0, 15, 8, 8, 14, 9, 20, 7, 26]],
  M: [21, [0, 26, 2, 14, 1, 0, 6, 6, 10, 15, 15, 6, 19, 0, 19, 13, 21, 26]],
  B: [16, [1, 0, 0, 13, 1, 26], [1, 1, 10, -2, 16, 5, 11, 12, 1, 12], [1, 12, 12, 11, 19, 19, 13, 27, 1, 25]],
  I: [3, [1, 0, 2, 9, 0, 17, 2, 26]],
  O: [25, [6, 1, 16, -2, 25, 5, 26, 16, 20, 26, 8, 27, 0, 20, -1, 8, 6, 1]],
};
const GAP = 8, PAD = 5, COL = 8, FRAMES = 8, WEB = 1.1; // WEB: how far the wall fills the corner between two strokes
export const LOGO = { w: 0, h: 27 + PAD * 2, col: COL, cols: 0, frames: FRAMES, guests: [] };

// cut the corners twice; ends stay where they are, loops stay closed
const soften = p => { for (let k = 0; k < 2; k++) { const o = [], n = p.length - 1, ring = p[0][0] === p[n][0] && p[0][1] === p[n][1]; if (!ring) o.push(p[0]); for (let i = 0; i < n; i++) for (const t of [.25, .75]) o.push([p[i][0] + (p[i + 1][0] - p[i][0]) * t, p[i][1] + (p[i + 1][1] - p[i][1]) * t]); o.push(ring ? o[0] : p[n]); p = o; } return p; };

export function logoSprites() {
  const r = rng(38), letters = []; let x = PAD; LOGO.guests = [];
  for (const ch of 'SYMBIOSIS') {
    const [w, ...st] = L[ch], beads = [], sag = r.r(-1, 1), lean = r.r(-1, 1); if (ch === 'O') LOGO.guests.push({ x: x + 11, y: PAD + 17, k: 'aerobe' }); // low and off centre: a guest, not a pupil
    for (const s of st) {
      const p = []; for (let i = 0; i < s.length; i += 2) p.push([s[i] + lean * (1 - s[i + 1] / 13), s[i + 1] + sag * (s[i] / w - .5)]);
      const q = soften(p), a = r.r(0, 7), b = r.r(0, 7), ends = [r.r(.1, .9), r.r(.1, .9)]; let len = 0, d = 0; for (let i = 1; i < q.length; i++) len += hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]);
      const ring = q[0] === q[q.length - 1];
      for (let i = 1; i < q.length; i++) { const [ax, ay] = q[i - 1], [bx, by] = q[i], l = hypot(bx - ax, by - ay); for (let t = 0; t < l; t += .5) { const at = d + t, k = ring ? round(len / 13) * 2 * PI / len : .42; // a stroke swells and thins along its length, and thins out at a loose end
        beads.push([x + ax + (bx - ax) * t / l, PAD + ay + (by - ay) * t / l, 1.45 + .6 * sin(at * k + a) + .2 * sin(at * k * 2 + b) - (ring ? 0 : ends[0] * exp(-at / 3) + ends[1] * exp((at - len) / 3))]); } d += l; }
    }
    letters.push({ x0: x - PAD, x1: x + w + PAD, beads }); x += w + GAP;
  }
  LOGO.w = x - GAP + PAD; LOGO.cols = ceil(LOGO.w / COL); const W = LOGO.cols * COL, H = LOGO.h, out = [];
  // distance to the wall; it creeps by less than a pixel, so only a few pixels change at a time
  const wall = new Float32Array(W * H).fill(9); for (const { x0, x1, beads } of letters) for (let y = 0; y < H; y++) for (let i = max(0, x0); i < min(W, x1 + 1); i++) { let near = 99, e = 0; for (const b of beads) near = min(near, hypot(i - b[0], y - b[1]) - b[2]); if (near > 4) continue; for (const b of beads) e += exp((near - hypot(i - b[0], y - b[1]) + b[2]) / WEB); wall[y * W + i] = min(wall[y * W + i], near - WEB * max(0, log(e) - 2)); }
  for (let f = 0; f < FRAMES; f++) {
    const a = f / FRAMES * 2 * PI, on = (i, y) => i >= 0 && y >= 0 && i < W && y < H && wall[y * W + i] < .3 * sin(a + i * .23 + 1.7 * sin(y * .19));
    // cut into columns, so the title can appear from the left; a black rim keeps it off the specimen
    for (let c = 0; c < LOGO.cols; c++) { const s = new Px(COL, H); for (let y = 0; y < H; y++) for (let k = 0; k < COL; k++) { const q = c * COL + k; let e = 0; for (let j = 0; j < 9 && !e; j++) e = on(q + j % 3 - 1, y + floor(j / 3) - 1); if (on(q, y)) s.set(k, y, C.H); else if (e) s.set(k, y, C.k); } out.push(s); }
  }
  return { logo: { frames: out, ax: 0, ay: 0 } };
}
