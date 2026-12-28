// UX TEAM: the logotype. One continuous membrane spells SYMBIOSIS; the letters are fused cells that share a cytoplasm.
import { Px } from './px.js';
import { C } from './pal.js';
const { hypot, min, max, sin, PI, ceil, floor } = Math;

// Strokes per letter in a 40 unit tall box: polylines, with '~' marking a smooth curve.
const L = {
  S: [22, ['~', 21, 8, 16, 1.5, 7, 1, 1, 8, 4, 16, 12, 20, 20, 25, 21, 33, 15, 39, 6, 39, 0, 32]],
  Y: [25, [0, 0, 12.5, 19, 25, 0], [12.5, 19, 12.5, 40]],
  M: [28, [0, 40, 1.5, 0, 14, 25, 26.5, 0, 28, 40]],
  B: [21, [0, 0, 0, 40], ['~', 0, 0, 11, 0, 18, 9, 11, 18.5, 0, 18.5], ['~', 0, 18.5, 13, 18.5, 21, 29, 13, 40, 0, 40]],
  I: [0, [0, 0, 0, 40]],
  O: [29, ['~', 14.5, 0, 26, 7, 29, 20, 26, 33, 14.5, 40, 3, 33, 0, 20, 3, 7, 14.5, 0]],
};
// Where neighbouring letters fuse: a short bridge at this height.
const BRIDGE = [9, 1, 38, 20, 30, 20, 38, 8];
const curve = p => {
  const o = [], n = p.length / 2, g = i => { i = max(0, min(n - 1, i)); return [p[i * 2], p[i * 2 + 1]]; };
  for (let i = 0; i < n - 1; i++) {
    const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
    for (let t = 0; t < 1; t += .2) o.push(...[0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)));
  }
  o.push(...g(n - 1)); return o;
};

const COL = 8;
// frame index = wobble frame * LOGO.cols + column
export const LOGO = { w: 0, h: 0, o: [0, 0], col: COL, cols: 0, frames: 0, guests: [] };
// Guests live in swellings of the membrane: letter index, position in that letter, symbiont.
const GUESTS = [[0, 12, 20, 'cyano'], [8, 12, 20, 'sulfur'], [4, 0, 9, 'aerobe'], [7, 0, 26, 'bdello']];
export function logoSprites(frames = 3) {
  const R = 5.2, GAP = 17, PAD = 8, segs = [], ends = [];
  let x = PAD, n = 0; LOGO.guests = [];
  for (const ch of 'SYMBIOSIS') {
    const [w, ...st] = L[ch], own = [];
    for (const q of st) { const p = q[0] === '~' ? curve(q.slice(1)) : q; for (let k = 0; k + 3 < p.length; k += 2) own.push([x + p[k], PAD + p[k + 1], x + p[k + 2], PAD + p[k + 3], R]); }
    if (ch === 'O') LOGO.o = [x + 14.5, PAD + 20];
    segs.push(...own); ends.push(own); for (const [i, gx, gy, k] of GUESTS) if (i === n) { segs.push([x + gx, PAD + gy, x + gx, PAD + gy, 8]); LOGO.guests.push({ x: x + gx, y: PAD + gy, k }); }
    x += w + GAP; n++;
  }
  // bridges join the nearest strokes of two letters at the chosen height
  const edge = (own, y, side) => {
    let b = side > 0 ? -1e9 : 1e9;
    for (const [ax, ay, bx, by] of own) { if (y < min(ay, by) - 1.5 || y > max(ay, by) + 1.5) continue; const t = by === ay ? .5 : max(0, min(1, (y - ay) / (by - ay))), q = ax + (bx - ax) * t; b = side > 0 ? max(b, q) : min(b, q); }
    return b;
  };
  BRIDGE.forEach((h, i) => { const y = PAD + h; segs.push([edge(ends[i], y, 1), y, edge(ends[i + 1], y, -1), y, 1.9]); });
  const W = ceil(x - GAP + PAD), H = 40 + PAD * 2, out = [];
  LOGO.w = W; LOGO.h = H; LOGO.cols = ceil(W / COL); LOGO.frames = frames;
  for (let f = 0; f < frames; f++) {
    const ph = f / frames * PI * 2, d = new Uint8Array(W * H), p = new Px(W, H);
    for (const [ax, ay, bx, by, r] of segs) {
      const vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy;
      for (let y = max(0, floor(min(ay, by) - 9)); y <= min(H - 1, max(ay, by) + 9); y++) for (let q = max(0, floor(min(ax, bx) - 9)); q <= min(W - 1, max(ax, bx) + 9); q++) {
        const wx = q + sin(y * .31 + ph) * .55, wy = y + sin(q * .23 + ph + 2) * .7, t = l ? max(0, min(1, ((wx - ax) * vx + (wy - ay) * vy) / l)) : 0;
        if (hypot(wx - ax - vx * t, wy - ay - vy * t) < r) d[y * W + q] = 1;
      }
    }
    for (let y = 1; y < H - 1; y++) for (let q = 1; q < W - 1; q++) {
      const i = y * W + q; if (d[i] < 1) continue;
      const e = d[i - 1] < 1 || d[i + 1] < 1 || d[i - W] < 1 || d[i + W] < 1, g = Math.imul(q * 73 ^ y * 151, 2654435761) >>> 25;
      p.set(q, y, e ? C.H : g < 1 ? C.d : C.n);
    }
    // cut into columns, so the title can let the cytoplasm flow in from the left
    for (let c = 0; c * COL < W; c++) { const q = new Px(min(COL, W - c * COL), H); for (let y = 0; y < H; y++) for (let k = 0; k < q.w; k++) q.set(k, y, p.get(c * COL + k, y)); out.push(q); }
  }
  return { logo: { frames: out, ax: 0, ay: 0 } };
}
