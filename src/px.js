import { C } from './pal.js';
// Math.hypot for two numbers, bit for bit what V8 returns (tools/perf/hypot.mjs), but small enough to be inlined: the built-in makes garbage on every call.
export function hypot(a, b) { if (a < 0) a = -a; if (b < 0) b = -b; const m = a > b ? a : b; if (!(m > 0 && m < Infinity)) return Math.hypot(a, b); a /= m; b /= m; return Math.sqrt(a * a + b * b) * m; }
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const h1 = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); }; // a fixed random number in 0..1 for each n
export const ANG = 16, ang = a => ((Math.round(a / (Math.PI * 2) * ANG) % ANG) + ANG) % ANG; // the angles a sprite is baked at, and the one nearest to a
export function rng(seed) { let a = seed >>> 0; const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.r = (a, b) => a + f() * (b - a); f.i = (a, b) => a + Math.floor(f() * (b - a + 1)); f.pick = l => l[Math.floor(f() * l.length)]; return f; }
export const BAYER = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v => (v + .5) / 16);
export const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
export class Px {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
  get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[y * this.w + x]; }
  set(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; return this; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
  blit(s, x, y, flip) { for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const c = s.d[j * s.w + (flip ? s.w - 1 - i : i)]; if (c) this.set(x + i, y + j, c); } return this; }
  clone() { const p = new Px(this.w, this.h); p.d.set(this.d); return p; }
  flip() { return new Px(this.w, this.h).blit(this, 0, 0, true); }
  pad(n) { return new Px(this.w + 2 * n, this.h + 2 * n).blit(this, n, n); }
  recolor(m) { const p = this.clone(); for (let i = 0; i < p.d.length; i++) if (m.has(p.d[i])) p.d[i] = m.get(p.d[i]); return p; }
  line(x0, y0, x1, y1, c, t = 1) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (t <= 1) this.set(Math.round(x), Math.round(y), c); else this.rect(Math.round(x - t / 2), Math.round(y - t / 2), Math.round(t), Math.round(t), c); } return this; }
  // 1px outline that grows the sprite by one pixel on each side
  outline(c = C.k, bottom = true) { const p = this.pad(1), o = p.clone(); for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (!p.get(x, y) && (p.get(x - 1, y) || p.get(x + 1, y) || p.get(x, y + 1) || (bottom && p.get(x, y - 1)))) o.set(x, y, c); return o; }
  // Lit ellipse using a dark->light ramp; hard bands with an optional dither
  ball(cx, cy, rx, ry, rp, { dither = .25, lx = -.5, ly = -.65, bias = 0 } = {}) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const nx = (x - cx) / rx, ny = (y - cy) / ry, r = nx * nx + ny * ny; if (r > .985) continue;
      const nz = Math.sqrt(1 - r), l = (nx * lx + ny * ly + nz * .57) * .5 + .5 + bias;
      this.set(x, y, rp[Math.max(0, Math.min(rp.length - 1, Math.floor(l * rp.length + (bayer(x, y) - .5) * dither * 2)))]);
    } return this; }
}
export function art(rows, map) { const w = Math.max(...rows.map(r => r.length)), p = new Px(w, rows.length);
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.' && ch !== ' ') { const c = map && map[ch] !== undefined ? C[map[ch]] : C[ch]; if (c === undefined) throw new Error('bad colour ' + ch + ' in ' + r); p.set(x, y, c); } })); return p; }
