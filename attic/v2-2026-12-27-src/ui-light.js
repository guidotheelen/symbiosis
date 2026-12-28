// UX TEAM: the last thing you see. Out through a pore of the leaf, and back until the whole leaf hangs in the light.
// You were the light in the dark; now you are the dark shape in the light. Hard cuts at whole-number scales, three greens.
import { INK } from './view.js';
import { STRATA_PAL, rgbh } from './pal.js';
const { sin, cos, abs, max, min, floor, round, hypot, sqrt, PI } = Math;
const LEAF = STRATA_PAL.leaf, TONE = [INK.H, rgbh(LEAF.water[1]), rgbh(LEAF.water[3]), rgbh(LEAF.rock[3])]; // light, line and vein, tissue, guard cell
const HELD = 46, SCALES = [0, 1, 2, 4, 8, 16, 32, 64], FULL = 32, REST = 130, CO = cos(1.12), SI = sin(1.12);
const hash = (x, y) => { const v = sin(x * 127.1 + y * 311.7) * 43758.5453; return v - floor(v); };
export const LIGHT_T = HELD * (SCALES.length - 1) + REST; // ticks before the tree starts

export class Light {
  constructor(ui) { this.ui = ui; this.key = ''; this.runs = []; }
  disc(x, y, r, c) { const { R } = this.ui; for (let j = max(0, round(y - r)); j <= min(R.h - 1, y + r); j++) { const w = floor(sqrt(max(0, r * r - (j - y) ** 2))), a = max(0, round(x) - w), b = min(R.w, round(x) + w + 1); if (b > a) this.ui.rect(a, j, b - a, 1, c); } }
  you(cells, x, y, n) { for (const c of cells) { const r = c.r / n, X = x + (c.x - cells[0].x) / n, Y = y + (c.y - cells[0].y) / n; if (r >= 1.5) this.disc(X, Y, r + 2, INK.k); else this.ui.rect(round(X) - 1, round(Y) - 1, 2, 2, INK.k); } if (n < 4) this.disc(x, y, 3 / n, INK.H); }
  // The aperture floods the field in six hard steps, behind you.
  flood(s, q) { const { R } = this.ui, x = s.exit.x - R.cx, y = s.exit.y - R.cy, far = hypot(max(x, R.w - x), max(y, R.h - y)) + 8, k = min(6, 1 + floor(q * 6)); if (k > 5) this.ui.rect(0, 0, R.w, R.h, INK.H); else this.disc(x, y, far * (k / 6) ** 1.6, INK.H); if (k > 1) this.you(s.s.cells, s.s.x - R.cx, s.s.y - R.cy, 1); }
  tone(X, Y, n, size) {
    if (!n) return 0; const U = X * CO - Y * SI, V = X * SI + Y * CO; // along and across the leaf
    // The pore: a narrow slit in plain tissue, and only near by. From afar it would look like an eye.
    if (n < 8) { if ((U / 224) ** 2 + (V / 56) ** 2 < 1) return 0; const g = (U / 300) ** 2 + (V / 128) ** 2; if (g < 1) return abs(V) < max(4, n * .5) || g > .94 ? 1 : 3; }
    const u = U + size * .1, k = u / size, v = V - size * .17 + size * .13 * k * k - size * .02; // k runs from the stalk (-1) to the tip (1); the axis bends
    if (k <= -1) return abs(v) < size * .022 ? 1 : 0; if (k >= 1) return 0;
    const half = size * (v > 0 ? .5 : .39) * sin(PI * ((k + 1) / 2) ** .72) ** (.8 + .5 * max(0, k)); if (abs(v) > half) return 0; if (abs(v) < size * .024 * (1.3 - k)) return 1;
    const gap = size * .34, t = (u - abs(v) * .8) / gap + (v > 0 ? .1 : .6); if (abs(t - round(t)) * gap < size * .012) return 1;
    if (n > 8) return 2; const S = 330, gx = round(X / S), gy = round(Y / S); let a = 1e9, b = 1e9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const p = gx + i, q = gy + j, me = p || q ? .7 : 0, cx = (p + (hash(p, q) - .5) * me) * S, cy = (q + (hash(q, p + 9) - .5) * me) * S, // a leaf cell is centred on you
       d = hypot(cx - X, cy - Y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a < max(12, n * 1.2) ? 1 : 2;
  }
  build(n) {
    const { w, h } = this.ui.R, key = [n, w, h].join(); if (key === this.key) return; this.key = key; const o = this.runs = [], cx = round(w / 2), cy = round(h / 2), size = h * .39 * FULL;
    for (let y = 0; y < h; y++) { let s = 0, c = this.tone(-cx * n, (y - cy) * n, n, size); for (let x = 1; x <= w; x++) { const t = x < w ? this.tone((x - cx) * n, (y - cy) * n, n, size) : -1; if (t !== c) { if (c) o.push(s, y, x - s, c); s = x; c = t; } } }
  }
  draw(t, s) {
    const ui = this.ui, { R } = ui, i = min(SCALES.length - 1, floor(t / HELD)), n = SCALES[i]; this.build(n); ui.rect(0, 0, R.w, R.h, INK.H); const o = this.runs; for (let q = 0; q < o.length; q += 4) ui.rect(o[q], o[q + 1], o[q + 2], 1, TONE[o[q + 3]]);
    this.you(s.s.cells, i ? round(R.w / 2) : s.s.x - R.cx, i ? round(R.h / 2) : s.s.y - R.cy, n || 1); if (i === SCALES.length - 1) ui.text('YOU REACHED THE LIGHT', R.w / 2, R.h - 30, INK.k, 1, .5);
  }
}
