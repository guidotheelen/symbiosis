// SYMBIOSIS audio: everything is synthesised at runtime with WebAudio, no files.
//
//   sound effects  Drawn once into AudioBuffers with plain JS maths, then replayed. A voice in
//                  the thick of a swarm costs two or three nodes. Tonal effects are drawn in C
//                  major pentatonic and transposed into the key of the current music. A name may
//                  carry details, `host:cyano:12`: the partner, and how large the body is.
//   music          Each mood is a table (key, tempo, chords, lines, loops). A Deck turns that
//                  table into notes, a sixteenth at a time, ahead of the AudioContext clock.
//   master         sfx + music -> compressor -> soft clipper. The clipper's curve ends at 0.95,
//                  so the output cannot reach full scale whatever happens on screen.
//
// createEngine(ctx) takes any BaseAudioContext, so tests can render it offline. `audio`, the
// object the game uses, wraps one engine around a live context.

import { rng, clamp } from './px.js';
const SR = 44100;             // rate of the pre-drawn buffers; the context resamples them
const TAU = Math.PI * 2;
const num = (v, d) => (Number.isFinite(v) ? v : d);
const hz = m => 440 * 2 ** ((m - 69) / 12);
const db = d => 10 ** (d / 20);
const ramp = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// Sines from a table, read between its points: error under 4e-7, far below what a buffer can hold of a sound.
const SINES = Float64Array.from({ length: 4098 }, (_, i) => Math.sin(TAU * i / 4096));
const mod = (a, n) => ((a % n) + n) % n;

// ---------------------------------------------------------------- drawing sound into arrays

// Drawing is queued, one entry per note or puff of noise, so warm-up can do a little at a time
// between frames. render() finishes whatever is left at once.
class Canvas {
  constructor(dur, channels, seed) {
    this.n = Math.ceil(dur * SR);
    this.ch = Array.from({ length: channels }, () => new Float32Array(this.n));
    this.rnd = rng(seed);
    this.ops = [];
  }

  // Long tones are drawn two partials at a time, so that no step takes long.
  tone(o) {
    const h = o.h || [[1, 1, 1]], n = (o.dur || 0.3) > 0.5 ? 2 : h.length;
    for (let i = 0; i < h.length; i += n) this.ops.push(() => this._tone({ ...o, h: h.slice(i, i + n) }));
    return this;
  }
  noise(o) { this.ops.push(() => this._noise(o)); return this; }
  bubble(o) { this.ops.push(() => this._bubble(o)); return this; }
  creak(o) { this.ops.push(() => this._creak(o)); return this; }
  drive(k) { this.ops.push(() => this._drive(k)); return this; }
  render() { for (const op of this.ops) op(); this.ops.length = 0; return this; }

  // Shared envelope: linear attack, optional hold, exponential decay, short fade to true zero.
  _env(len, att, hold, dec) {
    const e = new Float32Array(len), na = Math.max(1, att * SR), nh = na + hold * SR;
    const k = Math.exp(-1 / (dec * SR)), fade = 0.012 * SR;
    let v = 1;
    for (let i = 0; i < len; i++) {
      if (i < na) e[i] = i / na;
      else if (i < nh) e[i] = 1;
      else { e[i] = v; v *= k; if (v < 2e-4) break; }
    }
    for (let i = Math.max(0, Math.floor(len - fade)); i < len; i++) e[i] *= (len - i) / fade;
    return e;
  }

  _add(s0, v, amp, pan) {
    const [L, R] = this.ch, a = (pan + 1) * Math.PI / 4;
    const l = R ? Math.cos(a) * 1.414 * amp : amp, r = Math.sin(a) * 1.414 * amp;
    for (let i = 0; i < v.length; i++) L[s0 + i] += v[i] * l;
    if (R) for (let i = 0; i < v.length; i++) R[s0 + i] += v[i] * r;
  }

  // Sum of sine partials. `h` lists partials as [ratio, amp, decayScale].
  _tone({ t = 0, f, f2 = f, slide = 0, dur = 0.3, a = 0.003, hold = 0, d = 0.1, amp = 1, pan = 0,
    h = [[1, 1, 1]], vib = 0, vibHz = 5, am = 0, amHz = 20, fm = 0, fmR = 2, fmD = 0.05 }) {
    const s0 = Math.floor(t * SR), len = Math.min(Math.floor(dur * SR), this.n - s0);
    if (len <= 0) return;
    // Phase of the fundamental, shared by every partial.
    const phase = new Float64Array(len), k = Math.log(f2 / f), sl = slide || dur;
    const bend = Math.exp(k / (sl * SR)), fade = Math.exp(-1 / (fmD * SR));      // running products: an exp() for every sample was a third of the work
    let p = 0, mph = 0, now = f, deepFm = fm;
    for (let i = 0; i < len; i++) {
      const tt = i / SR;
      let fr = now;
      if (k) { if (tt < sl) now *= bend; else now = fr = f2; }
      if (vib) fr *= 1 + vib * Math.sin(TAU * vibHz * tt) * Math.min(1, tt / 0.25);
      if (deepFm > 1e-4) { mph += TAU * fr * fmR / SR; fr *= 1 + deepFm * Math.sin(mph); deepFm *= fade; }
      phase[i] = p += TAU * fr / SR;
    }
    const out = new Float32Array(len);
    for (const [ratio, level, ds] of h) {
      if (Math.max(f, f2) * ratio > SR * 0.42) continue;
      const e = this._env(len, a, hold, d * ds);
      const turn = ratio * 4096 / TAU;
      for (let i = 0; i < len; i++) if (e[i] !== 0) { const x = phase[i] * turn, j = x | 0, a = SINES[j & 4095]; out[i] += (a + (SINES[(j & 4095) + 1] - a) * (x - j)) * level * e[i]; }
    }
    if (am) for (let i = 0; i < len; i++) out[i] *= 1 - am * (0.5 + 0.5 * Math.sin(TAU * amHz * i / SR));
    this._add(s0, out, amp, pan);
  }

  // Zero-delay state variable filter, stable at any cutoff used here. `F` lists stops for the
  // cutoff, evenly spread over the sound; without it the cutoff goes from f to f2.
  _filter(x, { f = 1000, f2 = f, F = [f, f2], q = 0.8, type = 'bp' }) {
    const n = x.length, k = 1 / q, steps = F.length - 1;
    let g = 0, a1 = 0, a2 = 0, a3 = 0, z1 = 0, z2 = 0;
    for (let i = 0; i < n; i++) {
      if ((i & 31) === 0) {
        const u = i / n * steps, j = Math.floor(u), fc = F[j] * (F[j + 1] / F[j]) ** (u - j);
        g = Math.tan(Math.PI * Math.min(fc, SR * 0.4) / SR);
        a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
      }
      const v0 = x[i], v3 = v0 - z2, v1 = a1 * z1 + a2 * v3, v2 = z2 + a2 * z1 + a3 * v3;
      z1 = 2 * v1 - z1; z2 = 2 * v2 - z2;
      x[i] = type === 'lp' ? v2 : type === 'hp' ? v0 - k * v1 - v2 : v1 * k;
    }
    return x;
  }

  _shape(x, { a = 0.002, hold = 0, d = 0.04, am = 0, amHz = 20 }) {
    const e = this._env(x.length, a, hold, d);
    for (let i = 0; i < x.length; i++) x[i] *= am ? e[i] * (1 - am * (0.5 + 0.5 * Math.sin(TAU * amHz * i / SR))) : e[i];
    return x;
  }

  _room(t, dur) { const s0 = Math.floor(t * SR); return [s0, Math.min(Math.floor(dur * SR), this.n - s0)]; }

  _noise(o) {
    const { t = 0, dur = 0.1, amp = 1, pan = 0 } = o, [s0, len] = this._room(t, dur);
    if (len <= 0) return;
    const x = new Float32Array(len);
    for (let i = 0; i < len; i++) x[i] = this.rnd() * 2 - 1;
    this._add(s0, this._shape(this._filter(x, o), o), amp, pan);
  }

  // A bubble in water: a sine that dies away while its pitch climbs by `up` over three decays.
  _bubble({ t = 0, f = 600, up = 1, d = 0.02, amp = 1, pan = 0 }) {
    const [s0, len] = this._room(t, d * 7);
    if (len <= 0) return;
    const x = new Float32Array(len);
    let p = 0;
    for (let i = 0; i < len; i++) {
      const u = i / SR / d;
      p += TAU * f * (1 + up * Math.min(1, u / 3)) / SR;
      x[i] = (Math.sin(p) + 0.18 * Math.sin(2 * p)) * Math.exp(-u) * Math.min(1, i / 22);
    }
    this._add(s0, x, amp, pan);
  }

  // Something that sticks and slips: single knocks at r0 to r1 a second, never quite regular, heard
  // through two hollows (f to f2, and a higher one).
  _creak(o) {
    const { t = 0, dur = 0.3, r0 = 20, r1 = r0, f = 800, f2 = f, q = 5, amp = 1, pan = 0 } = o, [s0, len] = this._room(t, dur);
    if (len <= 0) return;
    const x = new Float32Array(len);
    for (let i = 0; i < len;) {
      const k = 0.6 + 0.4 * this.rnd();
      for (let j = 0; j < 26 && i + j < len; j++) x[i + j] += k * (this.rnd() * 2 - 1) * (1 - j / 26);
      x[i] += k;
      i += Math.max(30, Math.floor(SR / (r0 * (r1 / r0) ** (i / len)) * (0.75 + 0.5 * this.rnd())));
    }
    const y = x.slice();
    this._filter(x, { f, f2, q }); this._filter(y, { f: f * 2.7, f2: f2 * 2.3, q: q * 0.8 });
    for (let i = 0; i < len; i++) x[i] = (x[i] + y[i] * 0.7) * 4;
    this._add(s0, this._shape(x, o), amp, pan);
  }

  // Press everything drawn so far into a softer ceiling: thicker, with new overtones.
  _drive(k) {
    let peak = 0;
    for (const c of this.ch) for (let i = 0; i < this.n; i++) peak = Math.max(peak, Math.abs(c[i]));
    if (peak) for (const c of this.ch) for (let i = 0; i < this.n; i++) c[i] = Math.tanh(k * c[i] / peak);
  }

  // Lift (or lower) everything above 2 kHz: most of what makes a sound feel near lies there.
  air(level) {
    const k = db(level) - 1, a = 1 - Math.exp(-TAU * 2000 / SR);
    if (k) for (const c of this.ch) for (let i = 0, lp = 0; i < this.n; i++) { lp += a * (c[i] - lp); c[i] += k * (c[i] - lp); }
    return this;
  }

  // Scale so the loudest 50 ms window sits at `level` dBFS RMS; peaks stay under 0.9. `soft` rounds
  // off up to 3.5 dB of peak instead of turning everything down.
  level(level, soft) {
    this.render();
    const w = Math.min(Math.floor(0.05 * SR), this.n);
    let best = 0, peak = 0;
    for (const c of this.ch) {
      let s = 0;
      for (let i = 0; i < this.n; i++) {
        s += c[i] * c[i];
        if (i >= w) s -= c[i - w] * c[i - w];
        if (s > best) best = s;
      }
      for (let i = 0; i < this.n; i++) { const v = Math.abs(c[i]); if (v > peak) peak = v; }
    }
    const g = Math.min(db(level) / Math.sqrt(best / w || 1), (soft ? 1.35 : 0.9) / (peak || 1)), round = soft && g * peak > 0.9;
    for (const c of this.ch) for (let i = 0; i < this.n; i++) {
      const v = c[i] *= g, a = v < 0 ? -v : v;
      if (round && a > 0.5) { const q = 0.5 + 0.4 * Math.tanh((a - 0.5) / 0.4); c[i] = v < 0 ? -q : q; }
    }
    return this;
  }

  toBuffer(ctx) {
    const b = ctx.createBuffer(this.ch.length, this.n, SR);
    this.ch.forEach((c, i) => b.copyToChannel(c, i));
    return b;
  }
}

// Partials as [ratio, amplitude, decay scale].
const PURE = [[1, 1, 1]];
const GLASS = [[1, 1, 1], [1.003, 0.4, 0.9], [2.756, 0.16, 0.45], [5.404, 0.06, 0.2]];
const DEEP = [[1, 1, 1], [2, 0.9, 1], [3, 0.6, 0.9], [4, 0.36, 0.8], [5, 0.2, 0.7], [6, 0.1, 0.6]];
const SHELL = [[1, 1, 1], [2.42, 0.5, 0.5], [4.1, 0.28, 0.3], [6.7, 0.12, 0.15]];

// ---------------------------------------------------------------- sound effects
// Everything here is wet: a bubble is a sine that rings for a moment while its pitch rises, a membrane
// is a creak (slipping and sticking), a shell is a click with a hollow behind it. An effect that
// matters has four parts: a click under 3 ms, a body, something that moves, a tail.
//
// gap: least seconds between two starts, or [least, most]: drawn anew each time, so that a flood of requests falls like rain and not like a machine. max: voices of this name at once. lvl: loudness (dB RMS).
// key: follow the music's key. 1 resamples, which also stretches time; 2 draws the sound afresh in
//   that key, for sounds that must land on a picture. Offsets written x / 60 are game ticks.
// tire: [factor, floor, seconds] each repeat plays softer, down to the floor, and recovers.
// hush: sounds this one covers for a moment.
// front: skips the crowd's compressor, and the crowd drops back for this many seconds (to `dip`).
// must: a warning, a loss or a gift. Never turned away because the water is full.
// alarm: danger. Pushes aside everything else, the good news too, and frightens the music by this much (0 to 1).
// small: a crumb of the crowd. It is only heard while fewer than this many busy voices sound, so that weapons find a place.
// sub: it has a blow in the deep, light (1) to heavy (3). Within 0.3 s of one that weighs as much or more it goes without, so that the first one lands.
// round: a sharp start does not cost the body its weight: up to 3.5 dB of it is rounded off.
// air: decibels added above 2 kHz (default 5). wet: feed the reverb. vars: takes to alternate. jit: random pitch.
// duck: seconds the music steps back (to duckTo, default 0.5). busy: may fire hundreds of times a second.
// mood: drawn when that music (one or more, with spaces) is asked for, not at the start. part: a layer, played by `then`.
// then(say, word, n, words): layers over this sound. The game sends `name:word+word:n`; a row called
//   name_word replaces the plain one, and `pick(n)` may name another row.

const WET = [[1, 1, 1], [2, 0.42, 0.5], [3.01, 0.24, 0.32], [5.4, 0.13, 0.16], [8.9, 0.06, 0.08]];
const REED = [[1, 1, 1], [2, 0.7, 0.9], [3, 0.55, 0.8], [4, 0.36, 0.7], [5, 0.3, 0.6], [7, 0.18, 0.5], [9, 0.1, 0.4], [12, 0.05, 0.3]];
const ICE = [[1, 1, 1], [2.76, 0.4, 0.5], [5.4, 0.26, 0.3], [8.93, 0.16, 0.18], [13.3, 0.08, 0.1]];

const side = i => (i % 2 ? 1 : -1);
// A click: a puff of high noise, gone in a few milliseconds. The ear finds the start by this.
const tick = (c, t = 0, amp = 1, f = 3600, pan = 0) => c.noise({ t, f, q: 0.7, dur: 0.02, a: 0.0003, d: 0.0022, amp, pan });
// A note with a wet front: struck, with a bubble of the same pitch inside it.
const drop = (c, t, m, amp = 1, pan = 0, d = 0.13, h = WET) => c.tone({ t, f: hz(m), dur: d * 6, a: 0.0015, d, h, amp, pan })
  .bubble({ t, f: hz(m) * 0.75, up: 1.2, d: 0.022, amp: amp * 0.8, pan }).noise({ t, f: 5200, q: 0.8, dur: 0.012, a: 0.0004, d: 0.002, amp: amp * 0.5, pan });
// A membrane closing or giving way.
const pop = (c, t = 0, amp = 1, f = 300, pan = 0) => tick(c, t, amp * 1.5, 4200, pan)
  .bubble({ t, f, up: 2.6, d: 0.045, amp: amp * 1.3, pan }).bubble({ t: t + 0.014, f: f * 2.3, up: 1.6, d: 0.02, amp: amp * 0.8, pan })
  .tone({ t, f: 190, f2: 54, slide: 0.05, dur: 0.24, a: 0.0008, d: 0.05, h: DEEP, amp: amp * 0.8, pan });
// The best moments get a crisp edge, notes with detail on them, and an end that opens.
const snap = (c, t, amp) => {                            // a wet snap, 3 to 6 kHz, different left and right
  for (const p of [-0.75, 0.75]) c.noise({ t: t + (p > 0 ? 0.003 : 0), F: [5600, 3300], q: 1.3, dur: 0.05, a: 0.0004, d: 0.01, amp: amp * 2, pan: p });
  return c.bubble({ t, f: 1500, up: 1.7, d: 0.01, amp: amp * 1.1, pan: -0.2 }).bubble({ t: t + 0.012, f: 2100, up: 1.4, d: 0.008, amp: amp * 0.8, pan: 0.4 });
};
const shine = (c, t, m, amp, pan, d = 0.16) => {         // a note with a second one an octave up on the far side, and feet of chitin
  drop(c, t, m, amp, pan, d, ICE); drop(c, t + 0.012, m + 12, amp * 0.5, -pan, d * 0.8, ICE);
  return tick(tick(tick(c, t, amp * 0.9, 4200, pan), t + 0.021, amp * 0.6, 5200, -pan), t + 0.04, amp * 0.4, 4600, pan);
};
const open = (c, t, dur, amp, k = 0) => {                // brighter and wider until it is gone
  for (const p of [-0.95, 0.95]) c.noise({ t, F: [1100, 2400, 5200], q: 1.6, dur, a: dur * 0.6, d: dur * 0.12, amp: amp * 0.5, pan: p });
  [79, 84, 88, 91].forEach((m, i) => c.tone({ t: t + i * dur * 0.09, f: hz(m + k + (i % 2 ? 0.05 : -0.05)), dur: dur * (1 - i * 0.09), a: dur * 0.4, d: dur * 0.13, h: ICE, amp: amp * (0.3 + i * 0.05), pan: (i % 2 ? 1 : -1) * (0.6 + i * 0.12) }));
  return c;
};
// A field of cilia: two bands of fine hiss that beat, a little apart, one on each side. Alive, bright, without a pitch.
const cilia = (c, t, dur, amp, lo = 3400, hi = 6400, beat = 21) => {
  for (const p of [-0.85, 0.85]) c.noise({ t, F: p < 0 ? [lo, hi, lo * 1.2] : [hi * 0.8, lo, hi], q: 1.7, dur, a: dur * 0.25, d: dur * 0.2, amp, am: 0.92, amHz: beat * (1 + p * 0.12), pan: p });
  return c;
};
// A blow after drive(): the crack is laid over the flattened body, so that it stands out of it.
const crack = (c, t, amp, f = 3200) => c.noise({ t, type: 'hp', f: f * 0.6, dur: 0.012, a: 0.0002, d: 0.0018, amp: amp * 1.3 }).noise({ t, F: [f * 1.8, f], q: 0.8, dur: 0.04, a: 0.0003, d: 0.007, amp });
const spray = (c, t, dur, n, lo, hi, amp = 0.5, wide = 0.7) => {
  for (let i = 0; i < n; i++) {
    const u = (i + c.rnd() * 0.8) / n;
    c.bubble({ t: t + dur * u ** 1.4, f: lo * (hi / lo) ** c.rnd(), up: 0.5 + c.rnd(), d: 0.006 + c.rnd() * 0.012, amp: amp * (1 - 0.7 * u) * (0.5 + 0.5 * c.rnd()), pan: (c.rnd() * 2 - 1) * wide });
  }
  return c;
};
const grit = (c, t, dur, n, lo, hi, amp = 0.6, wide = 0.7) => {
  for (let i = 0; i < n; i++) {
    const u = (i + c.rnd()) / n;
    c.noise({ t: t + dur * u ** 1.3, f: lo * (hi / lo) ** c.rnd(), q: 3.5, dur: 0.025, a: 0.0004, d: 0.002 + c.rnd() * 0.005, amp: amp * (1 - 0.7 * u) * (0.4 + 0.6 * c.rnd()), pan: (c.rnd() * 2 - 1) * wide });
  }
  return c;
};

// A bigger body answers with more voices: one for every three cells, up and out from the middle.
function answers(say, n, t) {
  const k = Math.min(8, Math.floor(n / 3));
  for (let i = 0; i < k; i++) say('answer', t + i * 0.062, 0.6 + i * 0.05, penta(i), (i % 2 ? 1 : -1) * (0.25 + i * 0.08));
  if (n >= 8) say('choir', t - 0.4, clamp(n / 20, 0.45, 1));
  if (n >= 16) say('crown', t + k * 0.062 + 0.04, clamp(n / 28, 0.65, 1));
}
// Stacked attacks: the plain sound stays, the ink it carries lays one thing over it, each tier another.
const INK = ['tox', 'lit', 'ox', 'sul', 'sug', 'gro'];
const inks = (say, words, v = 1, t = 0.012) => { for (const w of words) if (INK.includes(w)) say('ink_' + w, t, v); };
const REGISTER = { harpoon: 5, whip: 2, toxin: -3, swarm: 7, flash: 3, web: 6, blast: -4, burn: -2, vent: -6 };   // semitones: whose blow it is
function stack(say, w, n, words, who) {
  inks(say, words, 0.85 + n * 0.08);
  for (let i = 1; i <= Math.min(3, n); i++) say('up' + i, i > 1 ? 0.015 : 0, 0.7 + 0.1 * n, REGISTER[who] || 0);
}

const SFX = {
  // --- heard in swarms: short and dry, each with its own click so they stay apart
  eat: { busy: 1, gap: 0.042, max: 6, lvl: -25, dur: 0.16, vars: 4, key: 1, wet: 1, air: 7,              // a bite: snap, gulp, note
    draw: (c, v) => tick(c, 0, 2.6, 3400 + v * 400).tone({ f: hz(84), dur: 0.15, a: 0.001, d: 0.022, amp: 0.8, h: [[1, 1, 1], [2, 0.5, 0.6], [3.01, 0.42, 0.45], [5.4, 0.22, 0.25]] })
      .bubble({ f: 620 + v * 90, up: 2.6, d: 0.014, amp: 0.9 }).bubble({ t: 0.036 + v * 0.006, f: 1900 + v * 260, up: 1.2, d: 0.009, amp: 0.9 }) },
  hit: { busy: 1, small: 15, gap: [0.055, 0.16], max: 3, lvl: -27, dur: 0.09, vars: 6, jit: 0.12, tire: [0.96, 0.6, 2.5],
    draw: (c, v) => {                                    // six kinds of skin: soft, taut, plated, slimy, chalk, thick
      const [f, q, k, w] = [[300, 1500, 1.3, WET], [470, 2300, 1.1, WET], [610, 3300, 1.7, SHELL], [240, 900, 0.7, WET], [820, 4200, 1.5, SHELL], [190, 1200, 1.2, DEEP]][v];
      tick(c, 0, k, 2600 + q * 0.5).tone({ f, f2: f * 0.42, slide: 0.022, dur: 0.085, a: 0.0006, d: 0.011 + 0.003 * (v % 3), h: w }).noise({ f: q, f2: q * 0.4, q: 1.3, dur: 0.05, a: 0.0006, d: 0.007 + 0.004 * (v % 2), amp: 0.9 });
      if (v === 3) c.bubble({ t: 0.008, f: 520, up: 1.8, d: 0.011, amp: 0.8 }); c.drive(1.4); } },
  pop: { busy: 1, small: 17, gap: [0.045, 0.12], max: 4, lvl: -24, dur: 0.24, vars: 5, jit: 0.14, tire: [0.97, 0.6, 2],
    draw: (c, v) => {                                    // the membrane gives, the contents scatter
      tick(c, 0, 1.6, 3800 + v * 200).bubble({ f: 340 + v * 45, up: 2.8, d: 0.026, amp: 1.2 }).noise({ F: [2600, 900, 500], q: 1.4, dur: 0.07, a: 0.0006, d: 0.013, amp: 0.8 });
      spray(c, 0.02, 0.17, 6, 900, 3800, 0.55, 0);
    }, then: (say, w, n) => { if (n > 11) say('burst', 0, clamp(n / 22, 0.5, 1)); } },
  burst: { sub: 2, part: 1, gap: 0.09, max: 2, lvl: -20, dur: 0.7, vars: 3, jit: 0.1, stereo: 1, wet: 1,         // something large comes apart
    draw: c => { pop(c, 0, 1.1, 190); c.noise({ F: [1800, 500, 260], q: 2.2, dur: 0.3, a: 0.004, d: 0.06, amp: 1.2, am: 0.7, amHz: 34 }); spray(c, 0.04, 0.55, 18, 350, 2900, 0.9); c.drive(1.8); } },
  harpoon: { busy: 1, gap: 0.07, max: 3, lvl: -26, dur: 0.17, vars: 4, jit: 0.1, tire: [0.97, 0.65, 3], then: stack,
    draw: (c, v) => tick(c, 0, 1.4, 5200).noise({ F: [5200, 2600 + v * 200, 700], q: 2.4, dur: 0.055, a: 0.001, d: 0.02 })           // spring, thread, thud
      .tone({ f: 1900 + v * 150, f2: 420, slide: 0.03, dur: 0.05, a: 0.0006, d: 0.01, amp: 0.5 })
      .tone({ t: 0.04, f: 270 + v * 20, f2: 140, slide: 0.03, dur: 0.12, a: 0.0008, d: 0.024, h: SHELL }).bubble({ t: 0.05, f: 900 + v * 130, up: 1.5, d: 0.009, amp: 0.35 }) },
  whip: { busy: 1, gap: 0.08, max: 3, lvl: -27, dur: 0.2, vars: 4, jit: 0.12, tire: [0.97, 0.6, 3], then: stack,
    draw: (c, v) => c.noise({ F: [500, 1300, 3600 + v * 300], q: 1.8, dur: 0.1, a: 0.075, d: 0.006, am: 0.6, amHz: 44 + v * 6 })      // wind up, then the crack of the tip
      .noise({ t: 0.085, f: 3400 + v * 250, f2: 1200, q: 0.9, dur: 0.04, a: 0.0004, d: 0.006, amp: 2 }).bubble({ t: 0.088, f: 420 + v * 50, up: 1.8, d: 0.018, amp: 0.8 }) },
  toxin: { busy: 1, gap: 0.08, max: 3, lvl: -27, dur: 0.42, vars: 4, jit: 0.12, tire: [0.95, 0.55, 3], then: stack,
    draw: (c, v) => {
      c.bubble({ f: 260 + v * 30, up: 2, d: 0.03 }).noise({ F: [900, 4200, 2200], q: 0.9, dur: 0.38, a: 0.012, d: 0.08, am: 0.85, amHz: 47 + v * 9, amp: 0.7 });
      c.tone({ f: 311, f2: 294, dur: 0.3, a: 0.01, d: 0.07, amp: 0.3, h: WET }).tone({ f: 330, f2: 300, dur: 0.3, a: 0.01, d: 0.07, amp: 0.3, h: WET });
      spray(c, 0.03, 0.34, 9, 1300, 4600, 0.4, 0);
    } },
  dig: { busy: 1, small: 11, gap: [0.05, 0.12], max: 4, lvl: -28, dur: 0.16, vars: 6, jit: 0.16, tire: [0.985, 0.5, 1.5],
    draw: (c, v) => { grit(c, 0, 0.12, 8, 700, 4200, 0.9, 0); c.bubble({ f: 480 + v * 70, up: 0.8, d: 0.009, amp: 0.25 }); } },
  phage: { busy: 1, small: 11, gap: [0.045, 0.12], max: 3, lvl: -30, dur: 0.09, vars: 4, jit: 0.12, tire: [0.97, 0.6, 2],   // a needle, and what it leaves
    draw: (c, v) => tick(c, 0, 1, 5200).tone({ f: 2900 + v * 260, f2: 1300, slide: 0.03, dur: 0.08, a: 0.0006, d: 0.011, h: [[1, 1, 1], [1.41, 0.5, 0.6]] }).bubble({ t: 0.014, f: 700, up: -0.4, d: 0.012, amp: 0.5 }) },
  swarm: { busy: 1, gap: 0.09, max: 3, lvl: -27, dur: 0.26, vars: 4, jit: 0.14, tire: [0.96, 0.55, 2.5], then: stack,
    draw: (c, v) => tick(c, 0.03, 0.7, 4000).creak({ dur: 0.2, r0: 70 + v * 9, r1: 150, f: 1500 + v * 160, f2: 2800, q: 5, a: 0.02, d: 0.05 }).tone({ f: 128 + v * 8, f2: 190, dur: 0.2, a: 0.02, d: 0.05, amp: 0.5, h: REED, am: 0.7, amHz: 40 + v * 5 }) },
  // The lead-up to a new partner: a wet knock on the membrane that climbs, tightens and brightens.
  exchange: { busy: 1, gap: 0.06, max: 4, lvl: -20, dur: 0.17, vars: 3, key: 1, wet: 1,
    draw: (c, v) => {                                    // a knock on the membrane, the skin squeaks, a drop goes over
      tick(c, 0, 2.2, 4300 + v * 500).bubble({ f: hz(67), up: 1.8, d: 0.022, amp: 0.9 }).tone({ f: hz(67), dur: 0.15, a: 0.0008, d: 0.026, h: ICE, amp: 0.8 });
      c.creak({ t: 0.03, dur: 0.075, r0: 300, r1: 620, f: 2500 + v * 350, f2: 4300, q: 4, a: 0.03, d: 0.016, amp: 0.75 }).bubble({ t: 0.056, f: hz([81, 86, 84][v]), up: 0.9, d: 0.01, amp: 0.9 }).noise({ t: 0.056, f: 5600, q: 1, dur: 0.012, a: 0.0003, d: 0.002, amp: 0.9 }); } },
  inhale: { part: 1, gap: 1.2, max: 1, lvl: -25, dur: 0.95, stereo: 1, wet: 1,                           // the membrane opens and pulls the guest in
    draw: c => c.creak({ dur: 0.93, r0: 14, r1: 95, f: 500, f2: 2100, q: 5, a: 0.8, d: 0.02, pan: -0.3 }).noise({ F: [240, 700, 3400], q: 2.6, dur: 0.93, a: 0.88, d: 0.012, amp: 0.8, pan: 0.3 }) },

  // --- the instrument: menus and annotations
  move: { must: 1, gap: 0.03, max: 2, lvl: -24, dur: 0.06, vars: 3, jit: 0.04,
    draw: (c, v) => tick(c, 0, 0.9, 4400 + v * 300).tone({ f: 980 + v * 30, f2: 820, dur: 0.05, a: 0.0006, d: 0.008, h: WET }) },
  select: { must: 1, gap: 0.05, max: 2, lvl: -23, dur: 0.7, key: 1, wet: 1, stereo: 1,
    draw: c => { tick(c, 0, 2, 3800).tone({ f: 540, f2: 505, dur: 0.1, a: 0.0005, d: 0.015, h: SLATE, amp: 1 }); tick(c, 0.045, 1.2, 5000, 0.3); shine(c, 0.05, 74, 0.6, 0.2, 0.09); } },
  card: { must: 1, gap: 0.05, max: 3, lvl: -23, dur: 0.8, key: 1, wet: 1, stereo: 1,
    draw: c => { c.noise({ F: [700, 1800, 5200], q: 1.4, dur: 0.075, a: 0.06, d: 0.006, amp: 0.8 }); tick(c, 0.07, 2, 3000).bubble({ t: 0.07, f: 330, up: 2, d: 0.03 }); drop(c, 0.072, 67, 0.7, -0.3); drop(c, 0.13, 72, 0.6, 0.3, 0.14, ICE); } },
  label: { must: 1, gap: 0.03, max: 3, lvl: -25, dur: 0.12, vars: 3, jit: 0.06,
    draw: (c, v) => { tick(c, 0, 1.2, 3900 + v * 300); tick(c, 0.03, 0.8, 2600).tone({ t: 0.03, f: 620 + v * 40, f2: 560, dur: 0.08, a: 0.0006, d: 0.012, h: SHELL, amp: 0.6 }); tick(c, 0.075, 0.7, 5000); } },

  // --- the body
  hurt: { round: 1, alarm: 0.3, gap: 0.12, max: 2, lvl: -15.5, dur: 0.55, vars: 3, jit: 0.05, must: 1, front: 0.24, dip: 0.36, duck: 0.25, duckTo: 0.6,
    draw: (c, v) => tick(c, 0, 2.4, 2700).noise({ F: [3400, 900, 300], q: 1, dur: 0.16, a: 0.0006, d: 0.024, amp: 1.5 }).tone({ f: 190 + v * 8, f2: 66, slide: 0.07, dur: 0.3, a: 0.0008, d: 0.055, h: DEEP, amp: 1 })
      .tone({ f: 466, f2: 415, dur: 0.5, a: 0.003, hold: 0.03, d: 0.09, amp: 0.8, fm: 2.4, fmR: 1.41, fmD: 0.09, h: WET }).tone({ f: 494, f2: 415, dur: 0.5, a: 0.003, hold: 0.03, d: 0.09, amp: 0.75, h: ICE }).drive(1.8).creak({ dur: 0.12, r0: 380, r1: 140, f: 3300 + v * 200, f2: 1700, q: 4, a: 0.0006, d: 0.035, amp: 0.8 }) },
  celllost: { round: 1, alarm: 0.7, gap: 0.2, max: 2, lvl: -17, dur: 1.7, wet: 1, stereo: 1, duck: 0.8, must: 1, front: 0.6, dip: 0.4,
    draw: c => {                                         // it tears, empties and falls away
      tick(c, 0, 2.4, 3000).creak({ dur: 0.26, r0: 190, r1: 40, f: 2600, f2: 800, q: 4, a: 0.002, d: 0.09, amp: 1.7 });
      c.tone({ f: 150, f2: 48, slide: 0.12, dur: 0.5, a: 0.001, d: 0.1, h: DEEP, amp: 1.4 }); snap(c, 0, 1.2); grit(c, 0.02, 0.6, 26, 2200, 6000, 0.9, 0.9); spray(c, 0.1, 1, 22, 350, 2600, 0.7);
      c.tone({ t: 0.05, f: 416, f2: 104, slide: 0.95, dur: 1.5, a: 0.01, d: 0.28, h: REED, amp: 0.55, pan: -0.35 }).tone({ t: 0.05, f: 440, f2: 105.4, slide: 1.1, dur: 1.5, a: 0.01, d: 0.28, h: REED, amp: 0.5, pan: 0.35 });
    } },
  dash: { gap: 0.08, max: 2, lvl: -22, dur: 0.46, vars: 3, jit: 0.07,                                    // a jet, and the bubbles it leaves
    draw: (c, v) => { tick(c, 0, 1, 2600).noise({ F: [420, 3300 + v * 250, 1500, 600], q: 1.3, dur: 0.36, a: 0.03, d: 0.07, amp: 1.2 }).tone({ f: 70, f2: 165, slide: 0.09, dur: 0.26, a: 0.006, d: 0.055, h: DEEP, amp: 0.9 }); spray(c, 0.08, 0.34, 12, 600, 3000, 0.6, 0); } },
  nodash: { gap: 0.16, max: 1, lvl: -27, dur: 0.12, vars: 2, jit: 0.04, tire: [0.8, 0.4, 5],
    draw: (c, v) => tick(c, 0, 2.2, 2300).tone({ f: 233 + v * 9, f2: 175, slide: 0.03, dur: 0.1, a: 0.001, d: 0.016, h: SHELL }).tone({ t: 0.05, f: 196, f2: 165, slide: 0.03, dur: 0.06, a: 0.001, d: 0.013, h: SHELL, amp: 0.6 }) },
  dashready: { gap: 0.4, max: 1, lvl: -31, dur: 0.16, vars: 2, jit: 0.03, tire: [0.8, 0.4, 14],
    draw: (c, v) => c.bubble({ f: 620 + v * 40, up: 2, d: 0.018 }).bubble({ t: 0.05, f: 1240, up: 0.8, d: 0.016, amp: 0.8 }).noise({ t: 0.05, f: 5200, q: 1, dur: 0.01, a: 0.0004, d: 0.002, amp: 0.5 }) },
  low: { round: 1, alarm: 0.4, gap: 1, max: 1, lvl: -16, dur: 0.9, must: 1, air: 9, front: 0.6, dip: 0.4, tire: [0.93, 0.75, 30],
    draw: c => {
      for (const [t, a] of [[0, 1], [0.24, 0.7]]) tick(c, t, 2.6 * a, 3600).creak({ t, dur: 0.09, r0: 340, r1: 130, f: 3300, f2: 2300, q: 4, a: 0.0006, d: 0.025, amp: 1.3 * a }).tone({ t, f: 175, f2: 82, slide: 0.1, dur: 0.3, a: 0.002, d: 0.05, h: DEEP, amp: a }).tone({ t, f: 784, f2: 587, slide: 0.2, dur: 0.3, a: 0.002, d: 0.06, h: WET, amp: 0.7 * a });
      c.noise({ t: 0.3, F: [900, 2000, 500], q: 3, dur: 0.55, a: 0.1, d: 0.1, amp: 0.4 });
    } },
  shock: { gap: 0.2, max: 2, lvl: -21, dur: 0.6, key: 1, must: 1,
    draw: c => {                                         // a held pair, one voice cut away, the other left out of tune
      c.tone({ f: hz(55), dur: 0.16, a: 0.004, hold: 1, h: REED, amp: 0.7 }).tone({ f: hz(62), f2: hz(59.8), slide: 0.45, dur: 0.58, a: 0.004, hold: 0.16, d: 0.09, h: REED, amp: 0.7 });
      tick(c, 0.15, 3.2, 2600).noise({ t: 0.15, F: [3600, 1000], q: 1.2, dur: 0.1, a: 0.0004, d: 0.018, amp: 1.8 }).creak({ t: 0.17, dur: 0.3, r0: 130, r1: 30, f: 2400, f2: 1300, q: 4, a: 0.001, d: 0.08, amp: 0.8 });
    } },
  ignite: { gap: 0.3, max: 1, lvl: -13, dur: 2.1, stereo: 1, duck: 0.35, front: 0.3, must: 1, hush: ['hurt'],
    draw: c => {                                         // one dry blow, a hole, then sulfur raining out
      c.noise({ type: 'hp', f: 2200, dur: 0.03, a: 0.0003, d: 0.005, amp: 2 });
      for (const pan of [-0.25, 0.25]) c.noise({ F: [7000, 1700, 240], type: 'lp', q: 0.9, dur: 0.26, a: 0.0006, d: 0.045, amp: 1.7, pan });
      c.tone({ f: 210, f2: 40, slide: 0.09, dur: 0.5, a: 0.0008, d: 0.1, h: DEEP, amp: 1.5 }).drive(2.2); grit(c, 0.3, 1.6, 44, 1100, 5200, 0.7, 0.9);
    } },
  secrete: { gap: 0.12, max: 2, lvl: -24, dur: 0.6, vars: 3, jit: 0.1, tire: [0.96, 0.6, 2],             // slime squeezed out
    draw: (c, v) => { c.noise({ F: [420, 1700 + v * 200, 800], q: 5, dur: 0.5, a: 0.05, hold: 0.08, d: 0.09, am: 0.85, amHz: 13 + v * 4 }).creak({ dur: 0.42, r0: 34, r1: 62, f: 900, f2: 1900, q: 5, a: 0.06, d: 0.1, amp: 0.6 }); spray(c, 0.02, 0.45, 9, 400, 2600, 0.6, 0); } },
  cyst: { gap: 0.2, max: 2, lvl: -18, dur: 1.5, key: 1, wet: 1, stereo: 1,
    draw: c => {                                         // plate by plate, then it gives and the spores spill
      for (let i = 0; i < 6; i++) tick(c, i * 0.05, 1.2 + i * 0.1, 2700 + i * 250, i % 2 ? 0.5 : -0.5).tone({ t: i * 0.05, f: 520 + i * 55, dur: 0.1, a: 0.0006, d: 0.016, h: SHELL, amp: 0.6 + i * 0.08, pan: i % 2 ? 0.5 : -0.5 });
      pop(c, 0.3, 1.4, 170); c.tone({ t: 0.3, f: hz(43), dur: 0.8, a: 0.002, d: 0.15, h: SHELL, amp: 0.7 }); spray(c, 0.32, 0.95, 26, 600, 3800, 0.8);
    } },

  // --- symbiosis. A new cell is the best thing that can happen: the membrane closes round the
  // newcomer (tick 0), the body sings three notes, the newcomer answers in its own voice, and
  // then every few cells you have adds one more.
  host: { round: 1, gap: 0.2, max: 2, lvl: -14.5, dur: 2.1, key: 1, wet: 1, stereo: 1, duck: 1.4, duckTo: 0.3, front: 0.9, dip: 0.35, must: 1,
    draw: c => {
      snap(c, 0, 1.3); pop(c, 0, 0.95, 270); snap(c, 0.055, 0.45); c.tone({ f: 164, f2: 58, slide: 0.09, dur: 0.6, a: 0.0008, d: 0.12, h: DEEP, amp: 1.25 }); cilia(c, 0.3, 1.3, 0.5); c.noise({ F: [1400, 4600, 2000], q: 2.4, dur: 0.22, a: 0.03, d: 0.05, amp: 0.7, am: 0.6, amHz: 32, pan: 0.3 }); spray(c, 0.03, 0.55, 18, 1100, 4200, 0.6, 0.95);
      [[0.09, 67, -0.55], [0.17, 72, 0.55], [0.25, 79, -0.3]].forEach(([t, m, p], i) => shine(c, t, m, 0.75 + i * 0.12, p, 0.13 + i * 0.03));
      c.tone({ t: 0.06, f: hz(48), dur: 1.6, a: 0.05, hold: 0.4, d: 0.28, h: REED, amp: 0.2, pan: -0.6 }).tone({ t: 0.06, f: hz(55.4), f2: hz(55), slide: 0.3, dur: 1.6, a: 0.07, hold: 0.4, d: 0.28, h: REED, amp: 0.18, pan: 0.6 });
      open(c, 0.4, 1.65, 0.75);
    }, then: (say, w, n) => { say('sig_' + w, 0.36, 1.5); answers(say, n, 0.95); } },
  regrow: { round: 1, gap: 0.06, max: 5, lvl: -18, dur: 0.75, key: 1, wet: 1, stereo: 1, vars: 2, front: 0.2, dip: 0.6, then: (say, w) => say('sig_' + w, 0.2, 0.9),   // a lost cell fills again; several in a row climb
    draw: (c, v) => { snap(c, 0, 1.3); pop(c, 0, 1, 300 + v * 60); cilia(c, 0.05, 0.5, 0.45); shine(c, 0.05, 60, 0.8, v ? 0.5 : -0.5, 0.11); shine(c, 0.11, 67, 0.7, v ? -0.5 : 0.5, 0.12); spray(c, 0.02, 0.25, 7, 1100, 4000, 0.5, 0.9); open(c, 0.16, 0.55, 0.35); } },
  answer: { part: 1, gap: 0.03, max: 9, lvl: -25, dur: 0.6, key: 1, wet: 1, draw: c => drop(c, 0, 72, 1, 0, 0.1, ICE) },
  choir: { part: 1, gap: 0.3, max: 1, lvl: -21, dur: 2.2, key: 1, wet: 1, stereo: 1,                     // a body of eight and more hums along
    draw: c => [36, 43, 60, 64, 67].forEach((m, i) => c.tone({ f: hz(m), dur: 2.15, a: 0.12, hold: 0.45, d: 0.36, h: REED, amp: 0.8 - i * 0.12, pan: (i - 2) * 0.35 })) },
  crown: { part: 1, gap: 0.3, max: 1, lvl: -21, dur: 2.2, key: 1, wet: 1, stereo: 1,                     // and one of sixteen ends on a chord
    draw: c => { tick(c, 0, 1.4, 5000).tone({ f: 95, f2: 42, slide: 0.12, dur: 0.6, a: 0.001, d: 0.13, h: DEEP }); [60, 67, 72, 76, 79, 84, 91].forEach((m, i) => c.tone({ t: i * 0.028, f: hz(m), dur: 1.9, a: 0.002, d: 0.36, h: ICE, amp: 0.6 - i * 0.05, pan: (i % 2 ? 1 : -1) * i * 0.13 })); } },
  draft: { gap: 0.3, max: 1, lvl: -20, dur: 1.7, key: 1, wet: 1, stereo: 1, duck: 0.6, must: 1,
    draw: c => {                                         // the cell is ready to divide: it swells, tightens and holds its breath
      c.creak({ dur: 0.34, r0: 26, r1: 120, f: 700, f2: 2300, q: 5, a: 0.3, d: 0.02, amp: 0.9 }).noise({ F: [300, 900, 3800], q: 2, dur: 0.36, a: 0.32, d: 0.015, amp: 0.6 });
      pop(c, 0.34, 0.9, 380); [60, 67, 74, 79].forEach((m, i) => drop(c, 0.34 + i * 0.055, m, 0.75, (i - 1.5) * 0.35, 0.2, i > 1 ? ICE : WET));
      c.tone({ t: 0.3, f: hz(48), dur: 1.35, a: 0.05, hold: 0.25, d: 0.22, h: REED, amp: 0.35, pan: -0.3 }).tone({ t: 0.3, f: hz(55.12), dur: 1.35, a: 0.05, hold: 0.25, d: 0.22, h: REED, amp: 0.35, pan: 0.3 });
    } },
  divide: { gap: 0.2, max: 2, lvl: -17, dur: 1.95, key: 2, wet: 1, stereo: 1, duck: 1.2, duckTo: 0.35, front: 0.9, dip: 0.4, must: 1,
    draw: (c, v, k) => {                                 // stretch, pinch, and the snap on tick 22
      const at = 22 / 60;
      c.creak({ dur: at, r0: 22, r1: 170, f: 420, f2: 2600, q: 5, a: at * 0.93, d: 0.012 }).tone({ f: hz(48 + k), f2: hz(60 + k), slide: at, dur: at, a: at * 0.9, d: 0.012, h: REED, amp: 0.3 });
      snap(c, at, 1.4); snap(c, at + 0.035, 0.9); pop(c, at, 1.1, 280, -0.5); pop(c, at + 0.035, 0.8, 380, 0.5); spray(c, at + 0.04, 0.5, 14, 1000, 4000, 0.55, 0.95);
      [[0.09, 60, -0.6], [0.09, 67, 0.6], [0.18, 72, -0.45], [0.27, 79, 0.45]].forEach(([t, m, p]) => shine(c, at + t, m + k, 0.72, p, 0.16));
      for (const s of [-1, 1]) c.tone({ t: at, f: hz(55 + k), f2: hz(55 + 7 * s + k), slide: 0.14, dur: 1.35, a: 0.003, hold: 0.1, d: 0.26, h: REED, amp: 0.28, pan: 0.8 * s });
      open(c, at + 0.35, 1.15, 0.5, k);
    }, then: (say, w, n) => { say('sig_' + w, 0.74, 1.35); answers(say, n, 1.3); } },
  chain: { round: 1, gap: 0.3, max: 2, lvl: -22, dur: 0.95, key: 2, wet: 1, stereo: 1, tire: [0.8, 0.5, 25],
    draw: (c, v, k) => {                                 // giver, then taker, when the packet lands
      const at = 17 / 60; snap(c, 0, 0.35); shine(c, 0, 62 + k, 0.7, -0.5, 0.06); for (let i = 0; i < 9; i++) tick(c, at * (i / 9) ** 0.8, 0.35 + i * 0.08, 3000 + i * 380, -0.6 + i * 0.13); c.noise({ F: [900, 2600, 5600], q: 3, dur: at, a: at * 0.9, d: 0.008, amp: 0.6 });
      snap(c, at, 0.9); pop(c, at, 0.6, 340, 0.4); shine(c, at, 67 + k, 0.9, 0.4, 0.12); shine(c, at + 0.07, 79 + k, 0.45, 0.1, 0.12); cilia(c, at, 0.5, 0.3);
    } },
  chainslow: { round: 1, gap: 1, max: 1, lvl: -18, dur: 2.5, key: 2, wet: 1, stereo: 1, duck: 1.2, must: 1, front: 0.9, dip: 0.5,
    draw: (c, v, k) => {                                 // the first of a run, at a third of the speed
      const at = 51 / 60; drop(c, 0, 62 + k, 0.9, -0.4, 0.2); c.creak({ dur: at, r0: 12, r1: 110, f: 600, f2: 2700, q: 5, a: at * 0.9, d: 0.02, amp: 0.7 }).tone({ t: 0.1, f: hz(50 + k), f2: hz(55 + k), dur: at - 0.1, a: 0.5, d: 0.03, h: REED, amp: 0.25 });
      snap(c, at, 1.3); cilia(c, at + 0.05, 1.3, 0.4); pop(c, at, 1.5, 240, 0.2); [67, 74, 79, 86].forEach((m, i) => drop(c, at + i * 0.07, m + k, 0.9 - i * 0.12, 0.4 - i * 0.25, 0.28, ICE)); c.tone({ t: at, f: hz(43 + k), dur: 1.3, a: 0.006, d: 0.26, h: REED, amp: 0.5 }); spray(c, at, 0.6, 12, 800, 3600, 0.4);
    } },
  syntrophy: { round: 1, gap: 0.3, max: 1, lvl: -18, dur: 4.2, key: 1, wet: 1, stereo: 1, duck: 2.2, must: 1, front: 1.8, dip: 0.5,
    draw: c => {                                         // three pulses against four, until they share one
      for (let i = 0; i < 4; i++) drop(c, i * 0.36, 60, 0.6 + i * 0.08, -0.6, 0.09);
      for (let i = 0; i < 5; i++) drop(c, i * 0.27 + 0.09 * (1 - i / 5), 67 + 0.6 * (1 - i / 5), 0.5 + i * 0.06, 0.6, 0.08, ICE);
      c.creak({ t: 0.5, dur: 0.94, r0: 16, r1: 150, f: 500, f2: 3000, q: 4, a: 0.85, d: 0.02, amp: 0.7 });
      c.tone({ t: 0.3, f: hz(48) * 0.97, f2: hz(48), slide: 1.1, dur: 3.6, a: 0.9, hold: 0.7, d: 0.5, h: REED, amp: 0.4, pan: -0.4 }).tone({ t: 0.3, f: hz(55) * 1.03, f2: hz(55), slide: 1.1, dur: 3.6, a: 0.9, hold: 0.7, d: 0.5, h: REED, amp: 0.4, pan: 0.4 });
      snap(c, 1.44, 2); snap(c, 1.5, 1); cilia(c, 1.5, 2, 0.7); c.tone({ t: 1.44, f: 150, f2: 49, slide: 0.12, dur: 0.7, a: 0.0008, d: 0.13, h: DEEP, amp: 1.5 }); pop(c, 1.44, 1.6, 230); [48, 60, 67, 72, 74, 79, 84, 91].forEach((m, i) => c.tone({ t: 1.44 + i * 0.03, f: hz(m), dur: 2.5, a: 0.002, d: 0.5, h: ICE, amp: 0.55 - i * 0.04, pan: (i % 2 ? 1 : -1) * i * 0.11 })); spray(c, 1.46, 1.2, 26, 900, 4200, 0.5);
    } },
  // A partner turns into something stronger: the body draws breath, a blow, a run that goes higher for
  // each tier, and the partner's own voice on top.
  tier: { round: 1, gap: 0.4, max: 1, lvl: -14, dur: 2.2, key: 1, wet: 1, stereo: 1, duck: 1.4, must: 1, front: 1, dip: 0.4,
    draw: c => {                                           // breath in, forty milliseconds of nothing, the blow; then it bristles
      c.noise({ F: [300, 1100, 6200], q: 2, dur: 0.16, a: 0.15, d: 0.004, amp: 1.1 }).creak({ dur: 0.16, r0: 60, r1: 320, f: 900, f2: 3600, q: 5, a: 0.14, d: 0.006, amp: 1 });
      c.tone({ t: 0.2, f: 172, f2: 44, slide: 0.1, dur: 0.6, a: 0.0008, d: 0.12, h: DEEP, amp: 1.7 }); crack(c, 0.2, 2.6, 3000); snap(c, 0.2, 1.8); snap(c, 0.25, 0.9); pop(c, 0.2, 1.3, 210); [60, 67, 72, 74, 79].forEach((m, i) => shine(c, 0.25 + i * 0.05, m, 0.75, (i - 2) * 0.4, 0.15));
      for (const [m, p] of [[48, -0.5], [55, 0.5]]) c.tone({ t: 0.22, f: hz(m), dur: 1.7, a: 0.02, hold: 0.25, d: 0.28, h: REED, amp: 0.4, pan: p }); cilia(c, 0.3, 1.6, 0.8, 3200, 6800, 27); open(c, 0.8, 1.35, 0.5);
    }, then: (say, w, n) => { say('sig_' + w, 0.52); if (n > 1) say('crown', 0.5, 0.9); if (n > 2) { say('up3', 0.2, 1); say('choir', 0.25, 1); for (let i = 0; i < 6; i++) say('answer', 0.75 + i * 0.055, 0.9, penta(i + 3), (i % 2 ? 1 : -1) * 0.7); } } },
  // The third level wakes. The largest sound of a run: everything stops, then the whole body is one instrument.
  combo: { round: 1, gap: 2, max: 1, lvl: -13, dur: 5.2, key: 1, wet: 1, stereo: 1, duck: 4, must: 1, front: 3, dip: 0.25,
    draw: c => {
      const at = 0.7;
      for (const p of [-0.6, 0.6]) c.noise({ F: [180, 700, 6000], q: 1.6, dur: at - 0.07, a: at * 0.88, d: 0.004, amp: 0.8, pan: p }).creak({ dur: at - 0.07, r0: 18, r1: 260, f: 500, f2: 3400, q: 5, a: at * 0.87, d: 0.004, amp: 0.9, pan: p });
      c.noise({ t: at, F: [7000, 1500, 200], type: 'lp', dur: 0.7, a: 0.0006, d: 0.09, amp: 1.6 }).tone({ t: at, f: 160, f2: 32, slide: 0.22, dur: 1.4, a: 0.0008, d: 0.2, h: DEEP, amp: 2.4 }); crack(c, at, 2.3, 2600); snap(c, at, 1.7); cilia(c, at + 0.1, 3.6, 0.9, 3000, 7000, 24); pop(c, at, 2.2, 180); pop(c, at + 0.05, 1.4, 320, -0.6); pop(c, at + 0.09, 1.4, 420, 0.6);
      [24, 36, 43, 48, 55].forEach((m, i) => c.tone({ t: at, f: hz(m), dur: 4.4, a: 0.05, hold: 1.4, d: 0.6, h: REED, amp: 0.42 - i * 0.03, pan: (i - 2) * 0.35 }));
      for (let r = 0; r < 3; r++) [60, 67, 72, 74, 79].forEach((m, i) => drop(c, at + 0.06 + r * 0.36 + i * 0.072, m + 12 * (r > 1 ? 1 : 0) + (r === 1 ? 5 : 0), 0.85 - r * 0.1, Math.sin(i + r * 2) * 0.8, 0.24, r ? ICE : WET));
      [67, 72, 79, 84, 91].forEach((m, i) => c.tone({ t: at + 1.2, f: hz(m), dur: 3, a: 0.003, d: 0.65, h: ICE, amp: 0.6 - i * 0.06, pan: (i - 2) * 0.4 })); spray(c, at + 0.1, 3, 60, 700, 4400, 0.5, 0.95);
    } },
  flash: { sub: 2, gap: 0.16, max: 2, lvl: -19, dur: 1.5, key: 1, wet: 1, stereo: 1, duck: 0.4, vars: 2, tire: [0.88, 0.5, 6], then: stack,
    draw: (c, v) => {                                    // light passing through a colony, cell to cell
      tick(c, 0, 2, 5200).noise({ F: [6500, 2600, 900], q: 1.1, dur: 0.22, a: 0.0008, d: 0.04, amp: 1.1 }).tone({ f: 130, f2: 50, slide: 0.08, dur: 0.4, a: 0.001, d: 0.08, h: DEEP, amp: 0.9 });
      (v ? [67, 74, 79, 86, 91] : [62, 67, 74, 79, 86]).forEach((m, i) => c.tone({ t: 0.01 + i * 0.03, f: hz(m), dur: 1.3, a: 0.003, d: 0.2, h: ICE, amp: 0.55 - i * 0.06, pan: (i % 2 ? 1 : -1) * i * 0.18 }));
    } },

  // --- attacks that only a stacked body has
  lance: { round: 1, sub: 3, gap: 0.3, max: 2, lvl: -14, dur: 0.9, vars: 2, jit: 0.05, wet: 1, stereo: 1, front: 0.2, dip: 0.55, then: (say, w, n, words) => inks(say, words),      // a bar through the whole view
    draw: (c, v) => {                                    // a beam: the crack, then the water tearing open along its whole length
      c.noise({ F: [7500, 5600, 3000, 800], q: 2, dur: 0.6, a: 0.0006, hold: 0.07, d: 0.09, amp: 1.7, am: 0.75, amHz: 74 }).tone({ f: 466 + v * 40, f2: 116, slide: 0.32, dur: 0.6, a: 0.001, hold: 0.06, d: 0.1, h: REED, amp: 0.75, am: 0.6, amHz: 74 }).tone({ f: 190, f2: 43, slide: 0.075, dur: 0.65, a: 0.0008, d: 0.12, h: DEEP, amp: 1.7 }).drive(2.1);
      crack(c, 0, 1.7, 4200); snap(c, 0.002, 0.6); grit(c, 0.1, 0.7, 22, 1600, 6000, 0.55, 0.95); } },
  whirl: { sub: 1, gap: 0.25, max: 2, lvl: -19, dur: 0.8, vars: 2, jit: 0.05, wet: 1, stereo: 1, pick: n => (n > 2 ? 'whirl3' : null), then: (say, w, n, words) => inks(say, words),   // every lash at once
    draw: (c, v) => { for (let i = 0; i < 6; i++) c.noise({ t: i * 0.045, F: [700, 4400 - i * 260, 900], q: 2, dur: 0.12, a: 0.03, d: 0.018, amp: 1.2 - i * 0.12, pan: Math.sin(i * 1.05 + v * 3) }); tick(c, 0.03, 2.4, 3400).tone({ f: 105, f2: 210, slide: 0.12, dur: 0.5, a: 0.01, d: 0.09, h: REED, amp: 0.8, am: 0.6, amHz: 24 }).drive(1.6); } },
  whirl3: { round: 1, sub: 3, part: 1, gap: 0.4, max: 1, lvl: -14.5, dur: 1.3, vars: 2, wet: 1, stereo: 1, front: 0.5, dip: 0.5, then: (say, w, n, words) => inks(say, words, 1, 16 / 60),     // sucked in, thrown on tick 16
    draw: c => { const at = 16 / 60; for (const p of [-0.8, 0.8]) c.noise({ F: [5200, 2400, 700], q: 3, dur: at, a: at * 0.9, d: 0.008, amp: 1.1, am: 0.6, amHz: 27, pan: p }); c.tone({ f: 240, f2: 70, dur: at, a: at * 0.8, d: 0.01, h: REED, amp: 0.7 }); pop(c, at, 2, 200); for (let i = 0; i < 9; i++) c.noise({ t: at + 0.02 + i * 0.034, F: [900, 5200 - i * 300, 700], q: 1.6, dur: 0.12, a: 0.012, d: 0.024, amp: 1.7 - i * 0.14, pan: Math.sin(i * 1.3) }); c.tone({ t: at, f: 180, f2: 42, slide: 0.085, dur: 0.6, a: 0.0008, d: 0.11, h: DEEP, amp: 1.9 }).drive(1.7); crack(c, at, 1.3, 3000); grit(c, at + 0.1, 0.8, 18, 2000, 6200, 0.5, 0.95); } },
  web: { air: 2, gap: 0.2, max: 2, lvl: -20, dur: 0.7, vars: 3, jit: 0.07, wet: 1, stereo: 1, then: stack,       // it jumps from body to body
    draw: (c, v) => { for (let i = 0; i < 6; i++) { const t = 0.26 * (i / 6) ** 0.8, p = (i % 2 ? 1 : -1) * (0.2 + i * 0.13); tick(c, t, 1.7, 4600, p).creak({ t, dur: 0.1, r0: 420, r1: 120, f: 3900 - i * 280 + v * 150, f2: 1500, q: 3, a: 0.0005, d: 0.025, amp: 1.5, pan: p }).tone({ t, f: 130 + i * 38, dur: 0.12, a: 0.0008, d: 0.022, h: REED, amp: 0.7, pan: p }); } } },
  blast: { round: 1, sub: 2, busy: 1, gap: [0.08, 0.2], max: 3, lvl: -20, dur: 0.6, vars: 5, jit: 0.14, tire: [0.95, 0.55, 1.6], stereo: 1, then: stack,       // two inks meet
    draw: (c, v) => { c.noise({ F: [5000, 900, 200], type: 'lp', dur: 0.28, a: 0.0006, d: 0.038 + v * 0.005, amp: 1.5 }).tone({ f: 215 - v * 14, f2: 47 + v * 3, slide: 0.06 + v * 0.008, dur: 0.4, a: 0.0008, d: 0.062, h: DEEP, amp: 1.3 }).drive(1.7); crack(c, 0, 1.3 - v * 0.12, 2600 + v * 450); spray(c, 0.03, 0.45, 9, 420 + v * 130, 2600 + v * 500, 0.6); grit(c, 0.05, 0.35, 6 + v * 2, 2400, 5600, 0.35); } },
  burn: { sub: 2, gap: 0.4, max: 1, lvl: -20, dur: 1, vars: 2, jit: 0.05, wet: 1, stereo: 1, then: stack,        // spare energy leaves as one hot breath
    draw: c => { tick(c, 0, 1.4, 2600).noise({ F: [300, 3600, 1300, 400], q: 0.9, dur: 0.85, a: 0.05, d: 0.17, amp: 1.5, am: 0.5, amHz: 31 }).tone({ f: 82, f2: 123, slide: 0.12, dur: 0.6, a: 0.012, d: 0.13, h: REED, amp: 0.9 }).drive(1.8); grit(c, 0.05, 0.8, 22, 1600, 5200, 0.6); } },
  vent: { gap: 0.4, max: 2, lvl: -23, dur: 1.1, vars: 2, jit: 0.06, wet: 1, stereo: 1, then: stack,      // a cloud leaves the body
    draw: (c, v) => { c.noise({ F: [500, 2400, 900], q: 1.4, dur: 0.95, a: 0.06, d: 0.2, amp: 0.8, am: 0.4, amHz: 18 }); spray(c, 0, 0.9, 24, 320, 2200 + v * 400, 1, 0.8); } },

  // --- layers for attacks that stack. up1 to up3: one per tier. ink_*: what the attack carries
  up1: { air: 0, part: 1, busy: 1, gap: [0.09, 0.22], max: 2, lvl: -26, dur: 0.12, vars: 3, jit: 0.1, draw: (c, v) => tick(c, 0, 2, 4200 + v * 300).noise({ F: [5200, 1500], q: 1.3, dur: 0.08, a: 0.0004, d: 0.014 }) },
  up2: { round: 1, sub: 1, part: 1, busy: 1, gap: [0.16, 0.4], max: 2, lvl: -20, dur: 0.6, vars: 3, key: 1, wet: 1, draw: (c, v) => { c.tone({ f: 185 + v * 16, f2: 66, slide: 0.045, dur: 0.2, a: 0.0008, d: 0.034, h: DEEP, amp: 1.1 }).drive(1.8); crack(c, 0, 0.9, 3800 + v * 500); drop(c, 0, [67, 72, 74][v], 0.5, 0, 0.09, ICE); drop(c, 0.035, [74, 79, 81][v], 0.45, 0, 0.1, ICE); } },
  up3: { round: 1, sub: 3, part: 1, gap: [0.32, 0.65], tire: [0.85, 0.55, 2.5], max: 2, lvl: -16, dur: 1.1, vars: 2, jit: 0.06, wet: 1, stereo: 1, draw: (c, v) => { c.noise({ F: [900, 5600, 1600], q: 0.9, dur: 0.2, a: 0.002, d: 0.03, amp: 1.3 }).creak({ dur: 0.3, r0: 260, r1: 60, f: 2300 - v * 500, f2: 900, q: 3, a: 0.001, d: 0.07 }).tone({ f: 175, f2: 46, slide: 0.08, dur: 0.45, a: 0.0008, d: 0.075, h: DEEP, amp: 1.5 }).drive(1.9); crack(c, 0, 1.4, 3600); grit(c, 0.06, 0.8, 24, 1300, 6200, 0.7, 0.95); spray(c, 0.09, 0.75, 14, 520, 2600, 0.6, 0.9); } },
  ink_tox: { air: 0, part: 1, busy: 1, gap: [0.12, 0.3], max: 2, lvl: -27, dur: 0.4, vars: 3, jit: 0.1, draw: c => { c.noise({ F: [2600, 4800, 3000], q: 1.2, dur: 0.35, a: 0.01, d: 0.07, am: 0.9, amHz: 71, amp: 0.8 }); spray(c, 0, 0.35, 9, 1500, 5000, 0.7, 0); } },   // fizz
  ink_lit: { part: 1, busy: 1, gap: [0.12, 0.3], max: 2, lvl: -26, dur: 0.6, vars: 2, key: 1, wet: 1, draw: (c, v) => { drop(c, 0, v ? 84 : 79, 0.8, 0, 0.07, ICE); drop(c, 0.03, v ? 91 : 86, 0.7, 0, 0.08, ICE); } },   // glass
  ink_ox: { part: 1, busy: 1, gap: [0.12, 0.3], max: 2, lvl: -27, dur: 0.34, vars: 3, jit: 0.1, draw: (c, v) => { for (let i = 0; i < 7; i++) c.bubble({ t: i * 0.028, f: 900 + i * 230 + v * 90, up: 1.2, d: 0.011, amp: 1 - i * 0.08 }); c.noise({ F: [2400, 5200], q: 1.4, dur: 0.2, a: 0.03, d: 0.04, amp: 0.4 }); } },   // a string of gas
  ink_sul: { sub: 1, part: 1, busy: 1, gap: [0.12, 0.3], max: 2, lvl: -25, dur: 0.36, vars: 3, jit: 0.1, draw: (c, v) => { grit(c, 0, 0.3, 12, 1300, 4200, 0.8, 0); c.tone({ f: 104 + v * 6, f2: 78, dur: 0.3, a: 0.002, d: 0.06, h: REED, amp: 0.8 }).drive(1.8); } },   // grit and brass
  ink_sug: { part: 1, busy: 1, gap: [0.12, 0.3], max: 2, lvl: -25, dur: 0.36, vars: 3, jit: 0.1, draw: (c, v) => { c.noise({ F: [700, 3400, 900], q: 0.9, dur: 0.32, a: 0.02, d: 0.06, amp: 1.2, am: 0.6, amHz: 36 + v * 5 }).bubble({ f: 180, up: 1.6, d: 0.04, amp: 1 }).drive(1.6); } },   // it catches fire
  ink_gro: { part: 1, busy: 1, gap: [0.12, 0.3], max: 2, lvl: -26, dur: 0.4, vars: 3, key: 1, draw: (c, v) => { [[0, 55], [0.03, 62], [0.06, 67]].forEach(([t, m]) => tick(c, t, 0.6, 2700).tone({ t, f: hz(m + [0, 5, 7][v]), dur: 0.25, a: 0.0008, d: 0.035, h: [[1, 1, 1], [3.98, 0.5, 0.35], [9.2, 0.25, 0.15]] })); } },   // wood

  // --- the world
  event: { gap: 0.5, max: 1, lvl: -21, dur: 1.7, key: 1, wet: 1, stereo: 1, must: 1,
    draw: c => {                                         // something has shifted, further down the water
      for (const p of [-0.45, 0.45]) c.noise({ F: [270 + p * 60, 1700 - p * 400, 460], q: 1.6, dur: 1.5, a: 0.54 + p * 0.08, hold: 0.05, d: 0.2, pan: p });
      [48, 55].forEach((m, i) => c.tone({ f: hz(m) * 0.98, f2: hz(m), slide: 0.5, dur: 1.5, a: 0.4, hold: 0.05, d: 0.2, amp: 0.3, h: REED, pan: i ? 0.4 : -0.4 })); drop(c, 0.46, 74, 0.8, 0.15, 0.2, ICE); drop(c, 0.62, 69, 0.7, -0.15, 0.22, ICE);
    } },
  gate: { gap: 0.5, max: 1, lvl: -18, dur: 3.4, key: 1, wet: 1, stereo: 1, duck: 1.8, must: 1, front: 0.6, dip: 0.6,
    draw: c => {                                         // far off, over the water, the way out answers: a call and its echoes. Nothing opens here
      [[0, 1], [0.95, 0.5], [1.75, 0.26]].forEach(([t, a], i) => [[0, 67, 0.2], [0.17, 74, 0.26], [0.34, 79, 0.3]].forEach(([dt, m, d]) => drop(c, t + dt, m, a, i % 2 ? 0.7 : -0.5, d, ICE)));
      [43, 50, 55, 62].forEach((m, i) => c.tone({ t: 0.05 + i * 0.12, f: hz(m), dur: 3 - i * 0.12, a: 0.3, hold: 0.7, d: 0.42, h: REED, amp: 0.42 - i * 0.05, pan: (i - 1.5) * 0.4 })); c.tone({ f: 90, f2: 46, slide: 0.2, dur: 0.8, a: 0.004, d: 0.16, h: DEEP, amp: 0.8 });
    } },
  ascend: { round: 1, gap: 1, max: 1, lvl: -17, dur: 5.6, key: 1, wet: 1, stereo: 1, duck: 4, must: 1, front: 3, dip: 0.3,
    draw: c => {
      // The objective turns: one low unison fans out into the whole range, then snaps into focus.
      [36, 43, 48, 55, 62, 67, 74, 79].forEach((m, i) => c.tone({ f: hz(36 + i * 0.06), f2: hz(m), slide: 2.7, dur: 5.5, a: 2.4, hold: 1, d: 0.6, h: i < 5 ? REED : ICE, amp: 0.42 - i * 0.03, pan: (i % 2 ? 1 : -1) * i * 0.11 }));
      for (const p of [-0.4, 0.4]) c.noise({ F: [190, 1100 + p * 250, 4900], q: 1, dur: 2.75, a: 2.6, d: 0.03, amp: 0.8, pan: p });
      c.creak({ dur: 2.7, r0: 9, r1: 140, f: 500, f2: 2600, q: 5, a: 2.5, d: 0.02, amp: 0.6 });
      snap(c, 2.7, 1.8); snap(c, 2.76, 0.9); cilia(c, 2.75, 2.4, 0.6); pop(c, 2.7, 1.8, 200); c.tone({ t: 2.7, f: 155, f2: 44, slide: 0.13, dur: 0.7, a: 0.0008, d: 0.14, h: DEEP, amp: 1.4 }).tone({ t: 2.7, f: hz(36), dur: 2.6, a: 0.004, d: 0.6, h: REED, amp: 0.7 }); [60, 67, 72, 74, 79, 86, 91].forEach((m, i) => drop(c, 2.7 + i * 0.045, m, 0.7 - i * 0.05, (i - 3) * 0.25, 0.5, ICE)); spray(c, 2.72, 1.6, 30, 900, 4400, 0.45);
    } },
  tide: { alarm: 0.4, gap: 1, max: 1, air: 9, lvl: -19, dur: 4.2, key: 1, wet: 1, stereo: 1, duck: 2.4, must: 1, front: 2.4, dip: 0.35,
    draw: c => {                                         // voiced with harmonics so laptop speakers carry it
      [[0, 45, 1.7], [1.5, 44, 2.6]].forEach(([t, m, dur]) => tick(c, t, 1.4, 1900).tone({ t, f: hz(m) * 0.965, f2: hz(m), slide: 0.4, dur, a: 0.09, hold: dur * 0.35, d: dur * 0.17, h: REED, pan: -0.3 }).tone({ t, f: hz(m) * 0.985, f2: hz(m) * 1.012, slide: 0.6, dur, a: 0.12, hold: dur * 0.35, d: dur * 0.17, h: REED, amp: 0.8, pan: 0.3 }));
      c.noise({ F: [200, 900, 2600], q: 1.5, dur: 4, a: 2.4, hold: 0.6, d: 0.35, amp: 0.8, am: 0.5, amHz: 7 }).noise({ F: [2600, 4200], q: 3, dur: 4, a: 2.4, hold: 0.3, d: 0.4, amp: 0.35, am: 0.95, amHz: 33 }).drive(1.6);
    } },
  bossroar: { alarm: 0.35, gap: 0.6, max: 1, air: 9, lvl: -17, dur: 2.4, wet: 1, stereo: 1, duck: 1.4, must: 1, front: 1, dip: 0.45, vars: 2,
    draw: (c, v) => {
      tick(c, 0, 1.6, 1800).tone({ f: 62 + v * 5, f2: 96, slide: 0.35, dur: 2.3, a: 0.05, hold: 0.6, d: 0.36, h: REED, am: 0.6, amHz: 19, pan: -0.25 }).tone({ f: 66 + v * 5, f2: 90, slide: 0.5, dur: 2.3, a: 0.06, hold: 0.55, d: 0.34, h: REED, am: 0.55, amHz: 23, pan: 0.25 });
      c.creak({ dur: 2.1, r0: 48, r1: 21, f: 650, f2: 1700, q: 4, a: 0.06, hold: 0.7, d: 0.35, amp: 2.2 }).noise({ F: [400, 2600, 700], q: 1.8, dur: 2, a: 0.08, hold: 0.5, d: 0.28, am: 0.75, amHz: 21 }).drive(2.6);
    } },
  bosshit: { sub: 1, gap: [0.07, 0.17], max: 3, lvl: -21, dur: 0.28, vars: 4, jit: 0.1, tire: [0.96, 0.6, 2],
    draw: (c, v) => tick(c, 0, 2.2, 3000 + v * 250).tone({ f: 215 + v * 18, f2: 84, slide: 0.07, dur: 0.26, a: 0.0008, d: 0.05, h: SHELL }).tone({ f: 820 + v * 90, f2: 700, dur: 0.09, a: 0.0005, d: 0.013, h: SHELL, amp: 0.7 }).noise({ F: [3200, 700], q: 1, dur: 0.1, a: 0.0006, d: 0.02, amp: 0.9 }).drive(1.8) },
  wormdead: { gap: 1, max: 1, lvl: -15, dur: 3.3, stereo: 1, duck: 2.2, front: 1.7, must: 1,
    draw: c => {
      const at = k => (16 + k) / 60, head = at(72);
      tick(c, 0, 2.4, 2800); tick(c, head, 3, 3200); pop(c, head, 1.4, 150); spray(c, head + 0.05, 1.5, 34, 400, 3400, 0.9);
      c.tone({ f: 170, f2: 52, slide: 0.12, dur: 0.4, a: 0.001, d: 0.08, h: DEEP, amp: 1.2 });
      c.noise({ type: 'lp', f: 2200, f2: 300, dur: 0.2, a: 0.001, d: 0.04, amp: 1 });
      for (let i = 0; i < 33; i++) {                     // 34 segments, tail first, two ticks apart
        const u = i / 33, t = at(6 + i * 2), hard = i % 3 === 0 ? 1 : 0.55, pan = 0.7 * Math.sin(i * 0.35);
        c.noise({ t, f: 3400 - 1900 * u, f2: 620 - 260 * u, q: 1.1, dur: 0.05, a: 0.0008, d: 0.009 + 0.006 * u, amp: hard * (0.45 + 0.6 * u), pan }).bubble({ t: t + 0.012, f: 900 - 520 * u, up: 1.8, d: 0.012, amp: hard * 0.7, pan: -pan });
        if (i % 3 === 0) c.tone({ t, f: 330 - 170 * u, f2: 120 - 45 * u, slide: 0.05, dur: 0.12, a: 0.001, d: 0.025, h: SHELL, amp: 0.4 + 0.5 * u, pan });
      }
      c.tone({ t: head, f: 150, f2: 41, slide: 0.16, dur: 0.8, a: 0.001, d: 0.15, h: DEEP, amp: 1.7 });
      c.noise({ t: head, type: 'lp', f: 3000, f2: 180, dur: 0.5, a: 0.001, d: 0.09, amp: 1.7 });
      for (let i = 0; i < 26; i++) c.noise({ t: head + 0.12 + 1.5 * (i / 26) ** 1.4, f: 500 + c.rnd() * 1100, q: 4, dur: 0.03, a: 0.0008, d: 0.006, amp: 0.5 * (1 - i / 30), pan: c.rnd() * 1.6 - 0.8 });
    } },
  titandead: { gap: 1, max: 1, lvl: -14, dur: 3.6, stereo: 1, duck: 2.6, front: 1.7, must: 1,
    draw: c => {
      const at = k => (16 + k) / 60, head = at(44);
      tick(c, 0, 2.6, 2600); tick(c, head, 3.2, 3000); grit(c, head + 0.03, 1.3, 40, 1200, 5000, 0.8);
      c.tone({ f: 120, f2: 40, slide: 0.2, dur: 0.6, a: 0.001, d: 0.11, h: SHELL, amp: 1.2 });
      c.noise({ type: 'lp', f: 1800, f2: 200, dur: 0.25, a: 0.001, d: 0.05, amp: 1 });
      for (let i = 0; i < 9; i++) c.noise({ t: at(i * 2.6), f: 300 + i * 22, q: 9, dur: 0.06, a: 0.001, d: 0.012, amp: 1.1, pan: i % 2 ? 0.5 : -0.5 });       // legs folding
      [34, 42, 50].forEach((k, i) => c.tone({ t: at(k), f: 230 - i * 30, f2: 90, slide: 0.05, dur: 0.16, a: 0.001, d: 0.03, h: SHELL, amp: 0.6, pan: [-0.6, 0.6, 0][i] }));
      for (let q = 0; q < 9; q++) {                      // nine sheath rings, bottom to top
        c.tone({ t: at(12 + q * 3), f: 410 + q * 62, dur: 0.14, a: 0.0008, d: 0.022, h: SHELL, amp: 0.55, pan: q % 2 ? 0.25 : -0.25 });
        c.noise({ t: at(12 + q * 3), f: 2700 + q * 260, q: 2, dur: 0.015, a: 0.0006, d: 0.003, amp: 0.8 });
      }
      c.noise({ t: head, f: 1900, f2: 600, q: 1, dur: 0.06, a: 0.0006, d: 0.01, amp: 2.4 });                // the head opens
      c.tone({ t: head, f: 96, f2: 36, slide: 0.5, dur: 1.6, a: 0.002, d: 0.32, h: DEEP, amp: 1.8 });
      c.noise({ t: head, type: 'lp', f: 2400, f2: 120, dur: 1.5, a: 0.004, d: 0.26, amp: 1.5 });
      for (let q = 0; q < 6; q++) c.tone({ t: at(106 - q * 4), f: 520 - q * 40, dur: 0.1, a: 0.001, d: 0.016, h: SHELL, amp: 0.3, pan: q % 2 ? 0.7 : -0.7 });      // six plates go out
    } },
  gameover: { alarm: 1, gap: 1, max: 1, lvl: -17, dur: 2.9, key: 2, wet: 1, stereo: 1, fall: 1, front: 2.6, must: 1,
    draw: (c, v, k) => {
      // Five held tones, taken away one by one as the lamp goes out: no fades, it just stops.
      const at = n => (14 + n) / 60;                     // the picture waits 14 ticks first
      tick(c, 0, 2.2, 2400);
      c.tone({ f: 160, f2: 58, slide: 0.08, dur: 0.4, a: 0.001, d: 0.07, h: DEEP, amp: 1.5 });
      c.noise({ type: 'lp', f: 1500, f2: 260, dur: 0.14, a: 0.001, d: 0.03, amp: 1 });
      [[45, 90], [52, 56], [57, 50], [60, 30], [64, 14]].forEach(([m, off], i) =>
        c.tone({ t: 0.02, f: hz(m + k), dur: at(off) - 0.02, a: 0.05, hold: 9, h: REED, amp: 0.5 - i * 0.05, pan: (i - 2) * 0.3 }));
      c.noise({ t: at(8), f: 1400, q: 3, dur: 0.02, a: 0.0008, d: 0.004, amp: 0.9 });                       // the nucleus flickers
      c.tone({ t: at(14), f: 98, f2: 60, slide: 0.1, dur: 0.3, a: 0.004, d: 0.06, h: DEEP, amp: 0.8 });     // and is out
      for (let i = 0; i < 7; i++) c.noise({ t: at(26) + i * 0.021, f: 3800 - i * 340, f2: 700, q: 1.3, dur: 0.05, a: 0.0008, d: 0.01, amp: 1.5 - i * 0.12, pan: Math.sin(i * 2.4) * 0.7 }); // the membrane, in seven pieces
      [30, 50, 56, 90].forEach((n, i) => c.noise({ t: at(n), f: 900 - i * 120, q: 3, dur: 0.02, a: 0.0008, d: 0.004, amp: 0.6 }));  // the lamp, step by step
    } },
  victory: { gap: 1, max: 1, lvl: -17, dur: 7.0, key: 1, wet: 1, stereo: 1, duck: 5.4, must: 1,
    draw: c => {                                         // open fifths stacked until the ceiling is gone
      pop(c, 0, 1, 240); [36, 43, 50, 55, 62, 67, 74, 79].forEach((m, i) => c.tone({ t: i * 0.38, f: hz(m), dur: 6.9 - i * 0.38, a: 0.5, hold: 2.6 - i * 0.2, d: 0.75, h: i < 5 ? REED : ICE, amp: 0.45 - i * 0.03, pan: (i % 2 ? 1 : -1) * i * 0.1 }));
      [60, 67, 74, 71, 79, 86].forEach((m, i) => { drop(c, 0.76 + i * 0.57, m, 0.8, Math.sin(i * 2.2) * 0.6, 0.5, ICE); drop(c, 0.86 + i * 0.57, m + 12, 0.35, -Math.sin(i * 2.2) * 0.6, 0.3, ICE); });
      c.noise({ F: [500, 4200], q: 0.8, dur: 6, a: 3.4, hold: 0.3, d: 0.6, amp: 0.3 }); spray(c, 0.7, 5, 50, 900, 4400, 0.3, 0.9);
    } },

  // --- other life. Five of these are warnings; what they announce comes exactly when they stop
  f_neck: { alarm: 0.2, must: 1, front: 0.6, dip: 0.55, gap: 0.12, max: 3, lvl: -20, dur: 42 / 60, stereo: 1, vars: 2,      // forty ticks, tighter and tighter, then nothing: that silence is the strike
    draw: (c, v) => tick(c, 0, 1.2, 2600).creak({ dur: 40 / 60, r0: 16, r1: 150, f: 620 + v * 60, f2: 2900, q: 6, a: 0.45, hold: 1, amp: 1.6 }).tone({ f: 220, f2: 622, dur: 40 / 60, a: 0.4, hold: 1, h: REED, amp: 0.3, am: 0.5, amHz: 15 }) },
  f_noose: { alarm: 0.3, must: 1, front: 0.45, dip: 0.4, gap: 0.15, max: 2, lvl: -17, dur: 0.75, stereo: 1,          // rope tightening for 24 ticks, then it shuts
    draw: c => { const at = 24 / 60; c.creak({ dur: at, r0: 30, r1: 230, f: 900, f2: 2700, q: 6, a: at * 0.8, hold: 1, amp: 1.2 }).tone({ f: 147, f2: 330, dur: at, a: at * 0.8, hold: 1, h: REED, amp: 0.35 }); tick(c, at, 3, 2400).tone({ t: at, f: 260, f2: 90, slide: 0.05, dur: 0.3, a: 0.0008, d: 0.05, h: SHELL, amp: 1.6 }); } },
  f_mud: { alarm: 0.3, air: 0, must: 1, front: 0.8, dip: 0.4, gap: 0.2, max: 2, lvl: -18, dur: 0.95, stereo: 1, vars: 2,     // something grinds its way through the wall
    draw: c => {
      c.creak({ dur: 0.9, r0: 24, r1: 60, f: 380, f2: 1500, q: 4, a: 0.5, hold: 0.2, d: 0.06, amp: 1.6 }).noise({ F: [260, 1100], q: 2, dur: 0.9, a: 0.6, hold: 0.1, d: 0.06, am: 0.9, amHz: 17 });
      for (let i = 0; i < 26; i++) c.noise({ t: 0.85 * (i / 26) ** 0.65, f: 1200 + c.rnd() * 3600, q: 4, dur: 0.02, a: 0.0004, d: 0.004, amp: 0.3 + 0.9 * i / 26, pan: c.rnd() * 1.2 - 0.6 });
    } },
  f_straw: { alarm: 0.4, must: 1, front: 1.9, dip: 0.45, gap: 0.8, max: 2, lvl: -20, dur: 2.05, stereo: 1,            // two seconds of suction, rising: a partner is being drunk out of you
    draw: c => {
      c.noise({ F: [500, 900, 1800, 4400], q: 5, dur: 2, a: 1.3, hold: 1, amp: 1.2, am: 0.7, amHz: 13 }).tone({ f: 196, f2: 784, dur: 2, a: 1.2, hold: 1, h: REED, amp: 0.4, vib: 0.02, vibHz: 9 });
      for (let i = 0; i < 24; i++) c.bubble({ t: 1.95 * (i / 24) ** 0.62, f: 300 + i * 48, up: 1.8, d: 0.014, amp: 0.5 + i * 0.03, pan: i % 2 ? 0.35 : -0.35 });
    } },
  f_attach: { alarm: 0.25, gap: 0.16, max: 2, lvl: -17, dur: 0.26, vars: 4, jit: 0.06, must: 1, front: 0.22, dip: 0.42, tire: [0.95, 0.6, 4],   // a leech bites on, and drinks: a pinch, then a squeal of suction
    draw: (c, v) => tick(c, 0, 2.6, 3600).noise({ t: 0.01, F: [1500, 3600, 2300], q: 6, dur: 0.17, a: 0.05, d: 0.03, amp: 2 }).tone({ t: 0.01, f: 880 + v * 40, f2: 1480, slide: 0.12, dur: 0.18, a: 0.03, d: 0.035, h: REED, amp: 0.7, am: 0.6, amHz: 44 }).bubble({ t: 0.14, f: 460 + v * 50, up: 2, d: 0.02, amp: 1.3 }) },
  f_strike: { alarm: 0.25, must: 1, front: 0.2, dip: 0.55, gap: 0.1, max: 3, lvl: -17, dur: 0.4, vars: 3, jit: 0.07,
    draw: (c, v) => tick(c, 0, 2.4, 4200).noise({ F: [5200, 1500, 500], q: 1.6, dur: 0.1, a: 0.001, d: 0.024, amp: 1.6 }).tone({ t: 0.03, f: 185 + v * 12, f2: 58, slide: 0.05, dur: 0.34, a: 0.0008, d: 0.06, h: DEEP, amp: 1.3 }).creak({ t: 0.03, dur: 0.14, r0: 240, r1: 60, f: 1800, q: 4, a: 0.001, d: 0.04, amp: 0.8 }).drive(1.8) },
  f_stolen: { alarm: 0.5, must: 1, front: 0.5, dip: 0.5, gap: 0.3, max: 1, lvl: -18, dur: 1.2, key: 1, wet: 1, stereo: 1,   // the join played backwards
    draw: c => { pop(c, 0, 1.5, 420); [79, 72, 67, 61].forEach((m, i) => drop(c, 0.05 + i * 0.085, m, 0.9 - i * 0.1, 0.4 - i * 0.25, 0.1)); c.tone({ t: 0.3, f: hz(61), f2: hz(49), slide: 0.6, dur: 0.85, a: 0.01, d: 0.18, h: REED, amp: 0.4 }); } },
  f_scatter: { air: -2, gap: 0.12, max: 2, lvl: -26, dur: 0.42, vars: 3, jit: 0.1, stereo: 1, tire: [0.9, 0.5, 5],        // a school turns and is gone
    draw: (c, v) => { for (let i = 0; i < 14; i++) tick(c, 0.36 * (i / 14) ** 0.7, 1 - i * 0.05, 2300 + i * 170 + v * 200, (i % 2 ? 1 : -1) * (0.2 + i * 0.05)); c.noise({ F: [900, 2600, 4200], q: 1.6, dur: 0.38, a: 0.03, d: 0.09, amp: 0.8, am: 0.8, amHz: 41 }); } },
  f_shut: { gap: 0.1, max: 2, lvl: -24, dur: 0.2, vars: 3, jit: 0.08,
    draw: (c, v) => c.noise({ F: [1400, 4600], q: 3, dur: 0.05, a: 0.045, d: 0.004, amp: 0.8 }).noise({ t: 0.05, f: 2600, q: 0.8, dur: 0.02, a: 0.0003, d: 0.003, amp: 2 }).tone({ t: 0.05, f: 640 + v * 50, f2: 520, dur: 0.13, a: 0.0006, d: 0.016, h: SHELL }) },
  f_snap: { gap: 0.05, max: 5, lvl: -21, dur: 0.4, vars: 4, jit: 0.12, stereo: 1, wet: 1,
    draw: (c, v) => tick(c, 0, 2.4, 3400).creak({ dur: 0.08, r0: 420, r1: 110, f: 3000, f2: 900, q: 4, a: 0.0005, d: 0.02, amp: 1.6 }).tone({ f: 760 + v * 70, f2: 210, slide: 0.05, dur: 0.3, a: 0.0008, d: 0.05, h: WET, vib: 0.05, vibHz: 24 }) },
  f_shell: { gap: 0.09, max: 2, lvl: -24, dur: 0.24, vars: 4, jit: 0.08, tire: [0.95, 0.55, 3],
    draw: (c, v) => tick(c, 0, 1, 2300).tone({ f: 430 + v * 45, f2: 410, dur: 0.23, a: 0.0006, d: 0.036, h: [[1, 1, 1], [2.42, 0.8, 0.6], [4.1, 0.55, 0.4], [6.7, 0.3, 0.25]] }) },
  f_glow: { gap: 0.08, max: 4, lvl: -23, dur: 1.4, key: 1, wet: 1, stereo: 1, vars: 4,                   // neighbours answer each other
    draw: (c, v) => { c.bubble({ f: 700, up: 2, d: 0.03, amp: 0.8 }); [0, 1, 2, 3].forEach(i => c.tone({ t: i * 0.05, f: hz([67, 72, 74, 79][v] + [0, 7, 12, 19][i]), dur: 1.2, a: 0.006, d: 0.18, h: ICE, amp: 0.7 - i * 0.12, pan: (i - 1.5) * 0.4 })); } },
  f_merge: { gap: 0.4, max: 1, lvl: -21, dur: 1.4, stereo: 1, wet: 1,
    draw: c => { for (let i = 0; i < 26; i++) { const u = i / 26; c.bubble({ t: 1.05 * u ** 0.6, f: 2600 * 0.16 ** u, up: 1, d: 0.01 + 0.02 * u, amp: 0.5 + u * 0.6, pan: (i % 2 ? 1 : -1) * (1 - u) * 0.9 }); } pop(c, 1.05, 1.1, 170); } },
  f_leap: { gap: 0.1, max: 2, lvl: -21, dur: 0.4, vars: 3, jit: 0.1,
    draw: (c, v) => tick(c, 0, 2.2, 3600).tone({ f: 190 + v * 15, f2: 900, slide: 0.2, dur: 0.36, a: 0.001, d: 0.06, h: WET, vib: 0.12, vibHz: 31 }).noise({ F: [900, 4000, 1600], q: 1.4, dur: 0.26, a: 0.02, d: 0.05, amp: 0.7 }) },
  f_land: { round: 1, sub: 1, gap: 0.1, max: 2, lvl: -18, dur: 0.5, vars: 3, jit: 0.08,
    draw: (c, v) => { c.tone({ f: 170, f2: 50, slide: 0.06, dur: 0.35, a: 0.0008, d: 0.06, h: DEEP, amp: 1.3 }).drive(1.7); crack(c, 0, 1.4, 2100 + v * 300); grit(c, 0.01, 0.36, 18, 1400, 5000, 1, 0); } },
  f_split: { round: 1, gap: 0.2, max: 2, lvl: -18, dur: 1.2, stereo: 1, wet: 1, key: 1,
    draw: c => { snap(c, 0, 1.1); pop(c, 0, 1.6, 170); spray(c, 0.03, 0.7, 24, 500, 3600, 0.8); [60, 67, 72, 76].forEach((m, i) => drop(c, 0.14 + i * 0.09, m, 0.6, (i - 1.5) * 0.5, 0.08)); } },
  f_friend: { round: 1, must: 1, front: 0.9, dip: 0.5, duck: 1.2, gap: 0.5, max: 1, lvl: -17, dur: 2.4, key: 1, wet: 1, stereo: 1,      // it calls, you answer, and the two become one chord
    draw: c => {
      pop(c, 0, 1, 330); [[0.02, 64, -0.5], [0.12, 69, -0.5], [0.32, 67, 0.5], [0.42, 72, 0.5]].forEach(([t, m, p]) => drop(c, t, m, 0.95, p, 0.17));
      snap(c, 0, 0.8); snap(c, 0.62, 1.1); cilia(c, 0.66, 1.4, 0.45); [48, 55, 64, 67, 76, 79, 84].forEach((m, i) => c.tone({ t: 0.62 + i * 0.03, f: hz(m), dur: 1.7, a: 0.004, hold: 0.05, d: 0.32, h: i < 3 ? REED : ICE, amp: 0.55 - i * 0.045, pan: (i % 2 ? 1 : -1) * i * 0.12 })); spray(c, 0.6, 0.9, 18, 900, 3800, 0.4);
    } },
  f_gift: { round: 1, must: 1, front: 0.6, dip: 0.5, duck: 0.8, gap: 0.4, max: 1, lvl: -18, dur: 1.8, key: 1, wet: 1, stereo: 1,
    draw: c => { c.noise({ F: [600, 4200], q: 2.5, dur: 0.2, a: 0.19, d: 0.008, amp: 0.8 }); pop(c, 0.2, 1.4, 260); [91, 84, 79, 76, 72, 67].forEach((m, i) => drop(c, 0.22 + i * 0.075, m, 0.6 + i * 0.06, (i - 2.5) * 0.3, 0.2, ICE)); c.tone({ t: 0.2, f: hz(48), dur: 1.4, a: 0.02, hold: 0.2, d: 0.25, h: REED, amp: 0.4 }); } },
  f_visitor: { must: 1, duck: 3, gap: 4, max: 1, lvl: -17, dur: 5.2, key: 1, wet: 1, stereo: 1,          // something vast, passing. A call with no hurry in it
    draw: c => {
      [[0, 36, 43], [1.7, 34, 41]].forEach(([t, a, b]) => {
        c.tone({ t, f: hz(a) * 0.94, f2: hz(a), slide: 0.8, dur: 3.3, a: 0.4, hold: 0.6, d: 0.55, h: REED, amp: 0.8, pan: -0.4 }).tone({ t: t + 0.1, f: hz(b) * 1.04, f2: hz(b), slide: 1, dur: 3.2, a: 0.5, hold: 0.5, d: 0.55, h: REED, amp: 0.55, pan: 0.4 });
        drop(c, t + 0.7, b + 24, 0.45, 0.3, 0.5, ICE); drop(c, t + 1.0, b + 31, 0.3, -0.3, 0.5, ICE);
      });
      c.creak({ t: 0.2, dur: 4.4, r0: 5, r1: 9, f: 420, f2: 1100, q: 7, a: 1.5, hold: 1, d: 0.5, amp: 1.2 });
    } },
  f_roll: { sub: 2, gap: 0.3, max: 2, lvl: -21, dur: 0.8, vars: 3, jit: 0.06, stereo: 1, tire: [0.93, 0.5, 8],
    draw: c => { c.tone({ f: 74, f2: 52, dur: 0.75, a: 0.05, d: 0.15, h: DEEP, amp: 1.2, am: 0.5, amHz: 13 }).noise({ F: [300, 900, 260], q: 1.6, dur: 0.7, a: 0.12, d: 0.12, amp: 1.2 }).drive(2); grit(c, 0.04, 0.6, 16, 900, 3600, 0.8); } },
};

// The ten partners. Each has its own voice, in the key of the music: what it is made of, then what it does.
const SIG = {
  sulfur: c => { grit(c, 0, 0.6, 26, 2200, 6000, 1.5, 0.9); cilia(c, 0.05, 0.6, 0.5, 2600, 5200, 33); spray(c, 0, 0.5, 10, 380, 1300, 0.9); [55, 60, 67].forEach((m, i) => c.tone({ t: i * 0.11, f: hz(m), dur: 0.45, a: 0.004, d: 0.1, h: REED, amp: 0.8, pan: i * 0.3 - 0.3 })); },   // a vent: gurgle, grit, brass
  aerobe: c => {                                         // an engine catches
    c.tone({ f: hz(48), f2: hz(60), slide: 0.45, dur: 0.85, a: 0.02, hold: 0.3, d: 0.12, h: REED, am: 0.85, amHz: 26 }); for (let i = 0; i < 9; i++) tick(c, 0.45 * (i / 9) ** 0.6, 1.3 + i * 0.2, 3000 + i * 300, i % 2 ? 0.4 : -0.4);
    snap(c, 0.45, 0.8); shine(c, 0.45, 72, 0.9, -0.2, 0.1); drop(c, 0.45, 76, 0.7, 0.3, 0.12, ICE);
  },
  cyano: c => { c.noise({ F: [1500, 5200], q: 1, dur: 0.5, a: 0.4, d: 0.03, amp: 0.4 }); [67, 72, 76, 79, 84].forEach((m, i) => drop(c, i * 0.075, m, 0.8 - i * 0.06, (i - 2) * 0.35, 0.16, ICE)); },   // sunlight, broken up
  cnido: c => {                                          // a spring wound, and let go
    c.creak({ dur: 0.24, r0: 40, r1: 260, f: 1200, f2: 3200, q: 6, a: 0.2, d: 0.006 }); tick(c, 0.25, 3, 4400).tone({ t: 0.25, f: 2400, f2: 500, slide: 0.04, dur: 0.07, a: 0.0005, d: 0.012, amp: 0.9 });
    [[0.25, 62, -0.2], [0.33, 69, 0.2], [0.41, 74, 0]].forEach(([t, m, p]) => drop(c, t, m, 0.95, p, 0.07));
  },
  spiro: c => {                                          // a corkscrew
    for (let i = 0; i < 9; i++) { const f = hz([67, 69][i % 2] + (i > 4 ? 5 : 0)), pan = Math.sin(i) * 0.7, t = i * 0.05; c.bubble({ t, f, up: 0.6, d: 0.022, amp: 0.8, pan }).tone({ t, f, dur: 0.12, a: 0.002, d: 0.024, h: WET, amp: 0.7, pan }); tick(c, t, 1.4, 4200 + i * 150, pan); }
    shine(c, 0.46, 79, 0.9, 0, 0.11);
  },
  vibrio: c => {                                         // it lights up
    [[74, -0.5], [74.2, 0.5], [81, -0.3], [86, 0.3]].forEach(([m, p], i) => c.tone({ t: i > 1 ? 0.22 : 0, f: hz(m), dur: 0.8, a: i > 1 ? 0.002 : 0.16, d: 0.16, h: ICE, amp: 0.8, pan: p })); tick(c, 0.22, 1.6, 5200).noise({ t: 0.22, F: [5000, 1800], q: 1.2, dur: 0.12, a: 0.0006, d: 0.025, amp: 0.7 });
  },
  kappa: c => {                                          // it fizzes, and is not quite right
    c.noise({ F: [1200, 4600, 2400], q: 1, dur: 0.6, a: 0.03, d: 0.14, amp: 0.5, am: 0.9, amHz: 53 }); [62, 69, 67].forEach((m, i) => c.tone({ t: i * 0.13, f: hz(m), dur: 0.4, a: 0.003, d: 0.08, fm: 2.6, fmR: 1.41, fmD: 0.12, h: WET, amp: 0.9, pan: i * 0.3 - 0.3 })); spray(c, 0.1, 0.5, 12, 1200, 4200, 0.6);
  },
  rhizo: c => [55, 60, 62, 67, 72].forEach((m, i) => { tick(c, i * 0.085, 2.2, 3400 + i * 300, (i - 2) * 0.4).tone({ t: i * 0.085, f: hz(m), dur: 0.4, a: 0.0008, d: 0.055, h: [[1, 1, 1], [3.98, 0.5, 0.35], [9.2, 0.25, 0.15]], pan: (i - 2) * 0.25 }); }),   // wood, warm
  hypha: c => {                                          // threads plucked, further and further out
    c.creak({ dur: 0.5, r0: 20, r1: 45, f: 700, f2: 1700, q: 6, a: 0.05, hold: 0.2, d: 0.1, amp: 0.7 }); [43, 48, 55, 60, 64, 67].forEach((m, i) => tick(c, i * 0.06, 2, 3000 + i * 500, side(i) * 0.6).tone({ t: i * 0.06, f: hz(m) * 1.02, f2: hz(m), slide: 0.03, dur: 0.6, a: 0.0008, d: 0.09, h: REED, amp: 0.85 - i * 0.06, pan: (i % 2 ? 1 : -1) * (0.2 + i * 0.13) }));
  },
  bdello: c => {                                         // a hunter, twice round
    [0, 0.07, 0.14, 0.32, 0.39, 0.46].forEach((t, i) => { const f = hz(i < 3 ? 72 : 79), pan = i % 2 ? 0.5 : -0.5; tick(c, t, 1.2, 3600 + i * 200, pan).tone({ t, f: f * 0.8, f2: f, slide: 0.03, dur: 0.1, a: 0.001, d: 0.02, h: REED, amp: 0.9, pan }); }); c.noise({ F: [1200, 4200, 1500], q: 3, dur: 0.6, a: 0.3, d: 0.08, amp: 0.4, am: 0.8, amHz: 60 });
  },
};
for (const k in SIG) SFX['sig_' + k] = { round: 1, part: 1, gap: 0.05, max: 3, lvl: -20, dur: 1.1, key: 1, wet: 1, stereo: 1, front: 0.05, dip: 0.6, draw: SIG[k] };

// The seal over a way out, by what it is made of. One piece of each: chunk(canvas, time, loudness, place, variation 0..1).
const STUFF = {
  crust: ['vent', (c, t, a, p, u) => tick(c, t, a * 1.6, 2400 + u * 900, p).tone({ t, f: 520 + u * 380, f2: 480 + u * 300, dur: 0.12, a: 0.0005, d: 0.016 + u * 0.01, h: SHELL, amp: a, pan: p })],
  skin: ['mat', (c, t, a, p, u) => c.creak({ t, dur: 0.12, r0: 220, r1: 70, f: 1500 + u * 900, f2: 700, q: 4, a: 0.002, d: 0.035, amp: a * 1.4, pan: p }).bubble({ t, f: 300 + u * 260, up: 1.2, d: 0.02, amp: a, pan: p })],
  lining: ['sediment', (c, t, a, p, u) => { for (let i = 0; i < 5; i++) c.noise({ t: t + i * 0.011, f: 1300 + c.rnd() * 3200, q: 4, dur: 0.02, a: 0.0004, d: 0.004, amp: a * 1.3, pan: p }); c.bubble({ t: t + 0.01, f: 420 + u * 300, up: 1.6, d: 0.018, amp: a, pan: p }); }],
  roots: ['soil', (c, t, a, p, u) => tick(c, t, a * 1.3, 3200, p).tone({ t, f: 165 + u * 160, f2: 150 + u * 150, dur: 0.3, a: 0.0006, d: 0.045, h: REED, vib: 0.03, vibHz: 28, amp: a * 0.9, pan: p })],
  stoma: ['leaf', (c, t, a, p, u) => c.bubble({ t, f: 640 + u * 520, up: 1.6, d: 0.03, amp: a * 1.2, pan: p }).noise({ t, F: [2400, 4800], q: 1.6, dur: 0.08, a: 0.004, d: 0.018, amp: a * 0.9, pan: p })],
};
for (const [kind, [mood, chunk]] of Object.entries(STUFF)) {
  const rubble = (c, t, dur, n, amp) => { for (let i = 0; i < n; i++) { const u = i / n; chunk(c, t + dur * u ** 1.5 + c.rnd() * 0.02, amp * (1 - 0.65 * u) * (0.5 + 0.5 * c.rnd()), c.rnd() * 1.6 - 0.8, c.rnd()); } };
  const row = (name, o) => { SFX[name + '_' + kind] = { mood, stereo: 1, ...o }; };
  row('sealpress', { gap: 0.3, max: 2, lvl: -14, dur: 0.38, vars: 3, jit: 0.04, tire: [0.96, 0.8, 4], must: 1, front: 0.28, dip: 0.4,   // asked every 0.4 s while you push: the material strains and pushes back, a dull stop under it, no note
    draw: (c, v) => {
      c.tone({ f: 128, f2: 78, slide: 0.07, dur: 0.24, a: 0.002, d: 0.045, h: DEEP, amp: 0.8 }).creak({ t: 0.02, dur: 0.3, r0: 46, r1: 20, f: 1300, f2: 700, q: 5, a: 0.03, d: 0.07, amp: 0.9 });
      [[0, 1.9, -0.15], [0.045, 1.2, 0.5], [0.1, 1, -0.55], [0.17, 0.75, 0.3], [0.23, 0.5, -0.3]].forEach(([t, a, p], i) => chunk(c, t, a, p, (i * 0.37 + v * 0.21) % 1));
    } });
  row('sealstep', { gap: 0.2, max: 2, lvl: -14.5, dur: 1, key: 1, wet: 1, must: 1, front: 0.45, dip: 0.4,                          // a piece gives way; the engine lifts the note as it goes on
    draw: c => { chunk(c, 0, 1.4, -0.2, 0.3); chunk(c, 0.07, 1, 0.3, 0.8); rubble(c, 0.12, 0.6, 7, 0.6); drop(c, 0.03, 60, 0.8, 0, 0.16); drop(c, 0.13, 67, 0.7, 0.2, 0.18, ICE); } });
  row('sealcrack', { front: 0.25, dip: 0.42, gap: 0.08, max: 3, lvl: -14.5, dur: 0.45, vars: 3, jit: 0.08, must: 1,
    draw: (c, v) => { chunk(c, 0, 1.8, 0, v / 3); chunk(c, 0.03, 1.2, 0.3, 0.7); c.creak({ dur: 0.38, r0: 26, r1: 90, f: 500 + v * 120, f2: 1900, q: 5, a: 0.25, d: 0.03, amp: 1.1 }).tone({ f: 88, f2: 62, dur: 0.3, a: 0.002, d: 0.06, h: DEEP, amp: 0.9 }); } });
  row('sealbreak', { gap: 1, max: 1, lvl: -14, dur: 1.7, duck: 2.4, must: 1, front: 1.2, dip: 0.35,       // it goes at tick 0, falls until tick 70, and behind it the water leans in
    draw: c => {
      const at = 70 / 60; tick(c, 0, 3, 2600).tone({ f: 130, f2: 40, slide: 0.15, dur: 0.8, a: 0.001, d: 0.15, h: DEEP, amp: 1.8 }).noise({ F: [5200, 1100, 300], q: 0.9, dur: 0.4, a: 0.0008, d: 0.06, amp: 1.7 });
      for (let i = 0; i < 4; i++) chunk(c, i * 0.03, 2, i % 2 ? 0.4 : -0.4, i / 4); rubble(c, 0.1, at - 0.2, 26, 1.1); for (const p of [-0.5, 0.5]) c.noise({ F: [240, 900, 3000], q: 1.6, dur: at, a: at * 0.95, d: 0.02, amp: 0.7, pan: p });
    } });
  row('sealburst', { alarm: 0.5, gap: 1, max: 1, lvl: -12, dur: 1.8, duck: 1.6, must: 1, front: 1.2, dip: 0.3,        // forced by the tide: sour, saturated, no order in it
    draw: c => {
      c.noise({ type: 'hp', f: 2400, dur: 0.03, a: 0.0003, d: 0.005, amp: 2.2 }).tone({ f: 175, f2: 33, slide: 0.13, dur: 1, a: 0.0008, d: 0.19, h: DEEP, amp: 2 });
      for (const [f, p] of [[233, -0.4], [247, 0.4]]) c.tone({ f, f2: 95 + p * 8, slide: 0.75, dur: 1.4, a: 0.002, d: 0.24, h: REED, amp: 0.7, pan: p });
      c.noise({ F: [7000, 2200, 500, 200], type: 'lp', dur: 1.3, a: 0.001, d: 0.17, amp: 1.8 }).creak({ dur: 0.6, r0: 260, r1: 40, f: 2600, f2: 700, q: 3, a: 0.001, d: 0.14, amp: 2 }).drive(3); rubble(c, 0.02, 1.3, 30, 1.3);
    } });
}
// Open: the water goes through, and the chord it leaves is the same whatever the seal was.
SFX.sealopen = { gap: 1, max: 1, lvl: -16, dur: 2.9, key: 1, wet: 1, stereo: 1, must: 1, front: 0.9, dip: 0.4,
  draw: c => {
    pop(c, 0, 1.4, 170); for (const p of [-0.6, 0.6]) c.noise({ F: [2600 + p * 500, 3400, 1300, 420], q: 1, dur: 2.3, a: 0.05, hold: 0.25, d: 0.36, amp: 0.9, pan: p }); spray(c, 0.05, 1.9, 44, 380, 3000, 0.8, 0.9);
    [43, 55, 60, 67, 72, 79, 84].forEach((m, i) => drop(c, 0.05 + i * 0.07, m, 0.8 - i * 0.05, (i - 3) * 0.25, 0.4, i < 2 ? REED : ICE)); c.tone({ f: hz(36), dur: 2, a: 0.02, hold: 0.4, d: 0.35, h: REED, amp: 0.6 });
  } };

const MAX_VOICES = 36, MAX_BUSY = 22;   // the difference is kept for sounds that matter; `must` rows pass anyway
const PENTA = [0, 2, 4, 7, 9];
const penta = i => PENTA[mod(i, 5)] + 12 * Math.floor(i / 5);

// --- round 6: the microcosmos. One sound for the one thing each species does (docs/ROUND6.md). The first field is
// where it lives, so that it is drawn with that stratum; an animal that strays is drawn when first asked for.
// A wind-up lasts exactly the ticks the animal takes, and stops when it strikes.
const WARN = { must: 1, alarm: 0.2, front: 0.35, dip: 0.45, lvl: -17, gap: 0.15, max: 2 };
const SLATE = [[1, 1, 1], [1.59, 0.7, 0.7], [2.83, 0.5, 0.5], [4.51, 0.3, 0.3]];      // a flat plate, struck
const PIPE = [[1, 1, 1], [3, 0.6, 0.8], [5, 0.34, 0.6], [7, 0.2, 0.5], [9, 0.1, 0.4]]; // a stopped pipe: hollow
const MICRO = {
  chrom: ['vent mat', { dur: 0.62, vars: 3 }, (c, v) => {                   // a crowd runs into the dark, stops dead, backs off
    c.tone({ f: 88 + v * 9, f2: 132, dur: 0.24, a: 0.02, hold: 1, h: REED, amp: 0.7, am: 0.9, amHz: 47, pan: -0.5 }); tick(c, 0.24, 2.2, 2600);
    c.tone({ t: 0.33, f: 150, f2: 82, dur: 0.27, a: 0.004, d: 0.09, h: REED, amp: 0.7, am: 0.9, amHz: 31, pan: 0.5 });
    for (let i = 0; i < 9; i++) c.bubble({ t: 0.25 + i * 0.012, f: 2700 - i * 170, up: 0.4, d: 0.012, amp: 0.55, pan: side(i) * i * 0.1 }); }],
  magneto: ['vent', { dur: 1, vars: 2, wet: 1, gap: 0.4 }, (c, v) => {      // a compass needle swings round and settles
    for (const p of [-0.8, 0.8]) c.tone({ t: p > 0 ? 0.05 : 0, f: 880 + v * 110, f2: 1175 + v * 110, slide: 0.12, dur: 0.95, a: 0.003, d: 0.19, h: SHELL, amp: 0.8, pan: p, vib: 0.07, vibHz: 7 + p });
    c.tone({ f: 62, f2: 93, slide: 0.3, dur: 0.6, a: 0.08, d: 0.13, h: REED, amp: 0.7, am: 0.6, amHz: 24 }); tick(c, 0, 1.4, 5200); tick(c, 0.12, 1, 4400); }],
  tubew: ['vent', { must: 1, front: 0.3, dip: 0.5, dur: 19 / 60, vars: 2 }, (c, v) => {   // 18 ticks: the plume is slurped in and the tube fills up
    const at = 0.3; c.noise({ F: [3800, 1500, 500], q: 5, dur: at, a: 0.2, hold: 0.08, d: 0.01, amp: 2.4 }).noise({ F: [6000, 3200], q: 2.5, dur: at, a: 0.004, hold: 0.24, d: 0.01, amp: 1, am: 0.8, amHz: 36 }).tone({ f: 700 + v * 60, f2: 175, dur: at, a: 0.05, hold: 0.24, d: 0.008, h: WET, amp: 0.6 }); snap(c, 0, 0.7); grit(c, 0.02, 0.26, 18, 2200, 5200, 1.2, 0.5); c.tone({ f: 82, f2: 124, dur: at, a: 0.25, hold: 0.05, d: 0.008, h: PIPE, amp: 1 }); }],
  jet: ['vent', { must: 1, front: 0.55, dip: 0.35, lvl: -14, gap: 0.3, dur: 1.2, vars: 2, wet: 1 }, (c, v) => {     // and out it comes, with you on it
    tick(c, 0, 3, 2200).tone({ f: 236 + v * 18, f2: 52, slide: 0.09, dur: 0.5, a: 0.001, d: 0.1, h: DEEP, amp: 2.2 }); for (const p of [-0.8, 0.8]) c.noise({ t: p > 0 ? 0.004 : 0, F: [1500, 5200, 2400, 700], q: 1.2, dur: 0.95, a: 0.012, hold: 0.16, d: 0.17, amp: 2, pan: p });
    c.tone({ f: 118, f2: 330, slide: 0.35, dur: 0.6, a: 0.02, d: 0.13, h: PIPE, amp: 1.1 }).drive(2.2); spray(c, 0.06, 0.95, 34, 600, 4600, 0.7, 1); }],
  peran: ['mat', { dur: 0.6, vars: 3, jit: 0.05 }, (c, v) => {              // the tip of the whip flickers, stiffens, and points
    for (let i = 0; i < 13; i++) c.tone({ t: i * 0.021, f: 1250 + side(i) * (330 - i * 24) + v * 90, dur: 0.03, a: 0.0008, d: 0.006, h: WET, amp: 0.7, pan: side(i) * (0.8 - i * 0.06) });
    tick(c, 0.29, 2, 3800).tone({ t: 0.29, f: 700 + v * 60, f2: 1250 + v * 90, slide: 0.05, dur: 0.3, a: 0.001, d: 0.055, h: REED, amp: 1.1, vib: 0.03, vibHz: 36 }).noise({ F: [1000, 3400], q: 5, dur: 0.29, a: 0.24, d: 0.01, amp: 0.9 }); }],
  dart: ['mat leaf', { dur: 0.42, vars: 3, jit: 0.07, lvl: -19 }, (c, v) => {      // param: a coat of darts goes off, all round
    for (let i = 0; i < 34; i++) tick(c, 0.004 + 0.15 * (i / 34) ** 1.5, 1.6 - i * 0.03, 2600 + 3400 * c.rnd(), Math.sin(i * 2.4) * 0.95);
    c.noise({ F: [6400, 2600], q: 0.9, dur: 0.24, a: 0.001, d: 0.05, amp: 0.8 }).bubble({ f: 520 + v * 70, up: 3, d: 0.03, amp: 1.5 }).tone({ f: 240, f2: 120, dur: 0.14, a: 0.001, d: 0.025, h: WET, amp: 0.8 }); }],
  swallow: ['mat', { dur: 1.75, vars: 2, lvl: -16, front: 0.7, dip: 0.55, gap: 0.3 }, (c, v) => {    // didin: the snout drills in, the jaws go wide, and a body larger than its own goes down whole
    c.creak({ dur: 0.36, r0: 70, r1: 330, f: 800 + v * 80, f2: 2900, q: 5, a: 0.16, hold: 0.18, d: 0.01, amp: 1.5 }).tone({ f: 165, f2: 520, dur: 0.36, a: 0.12, hold: 0.22, d: 0.01, h: REED, amp: 0.45, am: 0.9, amHz: 38 }); gullet(c, 0.4, 1.3, v); }],
  slide: ['mat', { dur: 0.86, vars: 2, key: 1, wet: 1, gap: 0.2 }, (c, v) => {     // bacill: needles slide out one past the other, stone on glass
    [60, 62, 64, 67, 69, 72, 74].forEach((m, i) => { const t = 0.6 * (i / 7) ** 0.75, p = (v ? -1 : 1) * (i / 3 - 1) * 0.9; tick(c, t, 1.5, 2300 + i * 300, p).tone({ t, f: hz(m), dur: 0.26, a: 0.0006, d: 0.04, h: SLATE, amp: 1, pan: p }); });
    c.creak({ dur: 0.66, r0: 70, r1: 150, f: 1700, f2: 3100, q: 5, a: 0.3, d: 0.08, amp: 0.45 }).noise({ F: [4200, 6200], q: 8, dur: 0.66, a: 0.3, d: 0.08, amp: 0.7 }); }],
  glass: ['mat', { dur: 1.2, vars: 2, key: 1, wet: 1, lvl: -18 }, (c, v) => {      // synura: a ball of glass bursts, each piece rolls away
    pop(c, 0, 1.1, 420); [84, 79, 88, 76, 91, 83, 86, 81].forEach((m, i) => { const p = side(i) * (0.15 + i * 0.11); for (let k = 0; k < 3; k++) c.tone({ t: 0.01 + i * 0.022 + k * (0.09 + i * 0.012), f: hz(m - v * 3 - k * 0.3), dur: 0.35, a: 0.0006, d: 0.045, h: ICE, amp: 0.7 / (k + 1), pan: clamp(p * (1 + k * 0.3), -1, 1) }); });
    grit(c, 0, 0.5, 26, 3200, 7000, 0.8, 1); }],
  harvest: ['mat soil sediment', { dur: 1.3, vars: 2, key: 1, wet: 1, lvl: -18, gap: 0.3 }, (c, v) => {       // kentro, nostoc: the crop is scraped loose and pours in, bead after bead
    for (let i = 0; i < 3; i++) c.creak({ t: i * 0.09, dur: 0.08, r0: 210, r1: 320, f: 1300 + i * 260, f2: 2500, q: 4, a: 0.03, d: 0.02, amp: 1, pan: side(i) * 0.5 });
    [55, 60, 64, 67, 72, 76, 79].forEach((m, i) => { const t = 0.2 + i * 0.085, p = side(i + v) * (0.8 - i * 0.11); c.bubble({ t, f: hz(m) * 0.9, up: 1.5, d: 0.03, amp: 1.1, pan: p }).tone({ t: t + 0.02, f: hz(m + 12), dur: 0.4, a: 0.004, d: 0.075, h: WET, amp: 0.8, pan: p }); }); spray(c, 0.25, 0.8, 18, 900, 3400, 0.4, 0.9); }],
  helio: ['sediment', { ...WARN, lvl: -18, dur: 0.95, vars: 2 }, (c, v) => {       // stuck to a ray, and hauled in, notch by notch
    tick(c, 0, 2.6, 4600).tone({ f: 1320, f2: 1180, dur: 0.12, a: 0.0006, d: 0.02, h: SHELL, amp: 0.9 });
    for (let i = 0; i < 8; i++) { const t = 0.1 + i * 0.085; tick(c, t, 1.5, 2500 - i * 130, 0.7 - i * 0.1).creak({ t, dur: 0.07, r0: 190 - i * 14, r1: 90, f: 1500 - i * 110, q: 6, a: 0.002, d: 0.018, amp: 1.2, pan: 0.7 - i * 0.1 }); }
    c.tone({ t: 0.08, f: 330 + v * 30, f2: 124, dur: 0.72, a: 0.02, hold: 0.55, d: 0.04, h: REED, amp: 0.4 }).bubble({ t: 0.8, f: 190, up: 1.8, d: 0.03, amp: 1.8 }); }],
  coleps: ['sediment soil', { ...WARN, dur: 0.62, vars: 3, jit: 0.06, gap: 0.3 }, (c, v) => {       // barrels of chalk pick up the scent and close in, rattling
    for (let g = 0; g < 4; g++) for (let i = 0; i < 3; i++) { const t = g * 0.14 + i * 0.034; tick(c, t, 1.2 + g * 0.3, 3000 + i * 700, side(g) * (0.9 - g * 0.22)).tone({ t, f: [1050, 860, 1240][(i + v) % 3], dur: 0.09, a: 0.0005, d: 0.012, h: SLATE, amp: 0.7 + g * 0.25, pan: side(g) * (0.9 - g * 0.22) }); }
    c.tone({ f: 98, f2: 147, dur: 0.6, a: 0.45, hold: 0.06, d: 0.03, h: DEEP, amp: 0.7 }); }],
  dilep: ['sediment', { ...WARN, front: 0.65, dur: 40 / 60, vars: 2 }, (c, v) => {       // 40 ticks: the trunk is drawn far to one side in four pulls, each higher and further
    const p = side(v), T = [0, 0.21, 0.38, 0.53, 40 / 60]; for (let i = 0; i < 4; i++) { const t = T[i], d = T[i + 1] - t, q = p * (0.15 + i * 0.26); tick(c, t, 1.4, 3400 + i * 400, q).tone({ t, f: 196 * 1.32 ** i, f2: 240 * 1.32 ** i, dur: d, a: 0.012, hold: d * 0.55, d: 0.02, h: PIPE, amp: 1, pan: q }).noise({ t, F: [900 + i * 500, 2200 + i * 900], q: 5, dur: d, a: d * 0.8, d: 0.01, amp: 1.5, pan: q }); } }],
  lash: ['sediment', { ...WARN, front: 0.3, lvl: -15, gap: 0.1, dur: 0.6, vars: 2 }, (c, v) => {     // and it comes round: 22 ticks from one side to the other, crackling where it passes
    for (let i = 0; i < 9; i++) { const t = i * 0.035, p = side(v) * (0.95 - i * 0.24); c.noise({ t, F: [900 + i * 260, 3200 + i * 300], q: 2.2, dur: 0.075, a: 0.018, d: 0.02, amp: 1.2 + i * 0.1, pan: p }); tick(c, t + 0.02, 1 + i * 0.1, 4800, p); }
    tick(c, 0.33, 3, 3600, -side(v) * 0.7).tone({ t: 0.33, f: 208, f2: 70, slide: 0.06, dur: 0.24, a: 0.001, d: 0.05, h: DEEP, amp: 1.8, pan: -side(v) * 0.5 }).noise({ t: 0.33, F: [5000, 1700], q: 2, dur: 0.24, a: 0.001, d: 0.05, amp: 1.6, am: 0.95, amHz: 70, pan: -side(v) * 0.7 }); }],
  copep: ['sediment leaf', { dur: 16 / 60, vars: 3, jit: 0.02 }, (c, v) => {       // 16 ticks: the legs cock, a spring wound tight
    const at = 16 / 60; for (let i = 0; i < 6; i++) { const t = at * (i / 6) ** 0.75; tick(c, t, 1.2, 2800 + i * 330).tone({ t, f: 390 * 1.16 ** i + v * 30, dur: 0.045, a: 0.0006, d: 0.009, h: SHELL, amp: 1 }); } c.tone({ f: 196, f2: 330, dur: at, a: at * 0.8, hold: 1, h: REED, amp: 0.35 }); }],
  jerk: ['sediment leaf', { dur: 0.42, vars: 4, jit: 0.1, lvl: -18 }, (c, v) => {  // the jerk, a wake, gone
    tick(c, 0, 2.6, 2600).tone({ f: 210 + v * 20, f2: 52, slide: 0.05, dur: 0.2, a: 0.0008, d: 0.04, h: DEEP, amp: 1.5 }).noise({ t: 0.008, F: [700, 5600, 3000], q: 1.3, dur: 0.2, a: 0.03, d: 0.045, amp: 1.5, pan: side(v) * 0.3 }).drive(2);
    for (let i = 0; i < 9; i++) c.bubble({ t: 0.07 + i * 0.028, f: 1400 + i * 260, up: 1, d: 0.007, amp: 0.5 - i * 0.03, pan: side(v) * i * 0.1 }); }],
  gastro: ['sediment', { dur: 0.42, vars: 3, jit: 0.08 }, (c, v) => {       // two sticky toes: grip, grip, and it strains against the ground
    [0, 0.1].forEach((t, i) => c.noise({ t, F: [900, 3600], q: 4, dur: 0.035, a: 0.03, d: 0.003, amp: 1.2, pan: side(i) * 0.4 }).bubble({ t: t + 0.034, f: 760 + i * 180 + v * 60, up: -0.5, d: 0.016, amp: 1.5, pan: side(i) * 0.4 }).noise({ t: t + 0.034, f: 3200, q: 1, dur: 0.02, a: 0.0004, d: 0.003, amp: 1.5, pan: side(i) * 0.4 }));
    c.creak({ t: 0.18, dur: 0.2, r0: 90, r1: 420, f: 1900, f2: 4200, q: 4, a: 0.12, d: 0.015, amp: 1.1 }); }],
  bryo: ['sediment', { dur: 0.55, vars: 3, key: 1 }, (c, v) => {            // a whole branch of crowns, gone in a blink
    for (let i = 0; i < 13; i++) { const t = 0.2 * (i / 13) ** 0.8, p = side(i) * (1 - i * 0.06); c.tone({ t, f: hz(72 + penta(i % 7)) * 0.7, f2: hz(72 + penta(i % 7)), slide: 0.04, dur: 0.07, a: 0.003, d: 0.013, h: PIPE, amp: 0.9, pan: p }); tick(c, t + 0.02, 0.6, 5000, p); }
    c.tone({ t: 0.23, f: 165 + v * 12, f2: 140, dur: 0.28, a: 0.001, d: 0.045, h: PIPE, amp: 1.3 }); }],
  diffl: ['soil', { dur: 0.8, vars: 3, jit: 0.05 }, (c, v) => {             // sand poured into a jar, and two stones set
    c.noise({ F: [2200, 3600, 5200], q: 1.4, dur: 0.5, a: 0.05, hold: 0.25, d: 0.06, amp: 0.7, am: 0.7, amHz: 33 }).noise({ F: [260, 420, 760], q: 9, dur: 0.52, a: 0.06, hold: 0.3, d: 0.05, amp: 1.8 }); grit(c, 0, 0.5, 26, 1800, 5200, 0.9, 0.5);
    [0.52, 0.6].forEach((t, i) => tick(c, t, 1.6, 2100).tone({ t, f: 690 - i * 170 + v * 40, dur: 0.14, a: 0.0005, d: 0.02, h: SLATE, amp: 1.5, pan: side(i) * 0.25 })); }],
  vampy: ['soil', { ...WARN, front: 0.6, gap: 0.4, dur: 1, vars: 2, jit: 0.04 }, (c, v) => {        // it saws a round hole, the lid pops out, it drinks
    for (let i = 0; i < 4; i++) c.creak({ t: i * 0.095, dur: 0.085, r0: 240 + i * 30, r1: 130, f: 2100 + side(i) * 350, q: 5, a: 0.03, d: 0.02, amp: 1.1, pan: side(i) * 0.45 });
    tick(c, 0.4, 2.2, 2400).bubble({ t: 0.4, f: 480 + v * 60, up: 2.4, d: 0.028, amp: 2 }); for (let i = 0; i < 11; i++) c.bubble({ t: 0.48 + i * 0.043, f: 260 + (i % 3) * 60 + i * 22, up: 1.3, d: 0.02, amp: 1 - i * 0.05, pan: side(i) * 0.2 }); c.noise({ t: 0.46, F: [700, 1300, 2600], q: 6, dur: 0.5, a: 0.1, d: 0.12, amp: 0.8, am: 0.8, amHz: 23 }); }],
  blepha: ['soil', { ...WARN, front: 0.8, gap: 0.5, dur: 1.25, vars: 1, max: 1 }, c => {   // it has eaten its own kind and swells: a growl that gets larger
    for (const [f, p] of [[110, -0.6], [116.5, 0.6]]) c.tone({ f: f * 1.5, f2: f * 0.62, dur: 1.2, a: 0.7, hold: 0.25, d: 0.06, h: REED, amp: 0.8, pan: p, am: 0.55, amHz: 19 + p * 4 });
    c.noise({ F: [2600, 900, 340], q: 2, dur: 1.2, a: 0.7, hold: 0.25, d: 0.06, amp: 1, am: 0.8, amHz: 19 }).drive(2.4); c.creak({ dur: 1.2, r0: 26, r1: 15, f: 2600, f2: 1500, q: 3, a: 0.5, hold: 0.45, d: 0.06, amp: 0.75, pan: 0.3 }).noise({ F: [3600, 5200, 3000], q: 1.5, dur: 1.2, a: 0.8, hold: 0.2, d: 0.05, amp: 0.4, am: 0.95, amHz: 19, pan: -0.3 }); tick(c, 0, 2, 2600); for (let i = 0; i < 10; i++) c.bubble({ t: 0.1 + i * 0.1, f: 900 - i * 62, up: 1.4, d: 0.02 + i * 0.002, amp: 0.25, pan: side(i) * 0.7 }); }],
  aeolo: ['soil', { dur: 0.75, vars: 3, jit: 0.05 }, (c, v) => {            // the last link lets go, and the rest wriggles off
    c.noise({ F: [1100, 3000], q: 4, dur: 0.07, a: 0.065, d: 0.004, amp: 1.2, pan: -0.3 }); tick(c, 0.07, 2.2, 3200, -0.3).bubble({ t: 0.07, f: 420 + v * 50, up: 2.4, d: 0.03, amp: 2, pan: -0.3 });
    for (let i = 0; i < 7; i++) c.tone({ t: 0.16 + i * 0.075, f: 300 + side(i) * 70 + i * 34, f2: 360 + side(i + 1) * 70 + i * 34, dur: 0.085, a: 0.015, d: 0.03, h: REED, amp: 0.95 - i * 0.1, pan: -0.2 + i * 0.17 }); }],
  plana: ['soil', { dur: 0.95, vars: 3, jit: 0.05 }, (c, v) => {            // a long slick stretch over its prey, like a vowel
    c.noise({ F: [330, 760, 1250, 480], q: 9, dur: 0.9, a: 0.3, d: 0.16, amp: 2.4 }).noise({ F: [2300, 1100, 2700, 1900], q: 9, dur: 0.9, a: 0.3, d: 0.16, amp: 1.5, pan: 0.3 }).tone({ f: 98 + v * 8, f2: 147, slide: 0.6, dur: 0.9, a: 0.25, d: 0.16, h: REED, amp: 0.45, vib: 0.03, vibHz: 5 });
    for (let i = 0; i < 6; i++) c.bubble({ t: 0.5 + i * 0.05, f: 500 + i * 130, up: 1, d: 0.012, amp: 0.45, pan: side(i) * 0.5 }); }],
  cut: ['leaf soil', { dur: 0.9, vars: 2, lvl: -17, gap: 0.2, wet: 1 }, (c, v) => {      // one animal becomes two: a slice through the middle, left and right part
    c.noise({ F: [2600, 7000], q: 1.6, dur: 0.07, a: 0.05, d: 0.008, amp: 2 }); snap(c, 0.07, 1.6); for (const p of [-1, 1]) { c.tone({ t: 0.08, f: 262, f2: 262 * (p > 0 ? 1.6 : 0.6), slide: 0.3, dur: 0.6, a: 0.002, d: 0.12, h: REED, amp: 0.7, pan: p * 0.85 }).creak({ t: 0.08, dur: 0.4, r0: 190, r1: 40, f: 1500, f2: 600, q: 4, a: 0.002, d: 0.09, amp: 0.8, pan: p * 0.85 }); drop(c, 0.32 + (p > 0 ? 0.09 : 0), 60 + v * 3 + (p > 0 ? 7 : 0), 0.7, p * 0.85, 0.07); } }],
  mend: ['leaf soil', { dur: 1, vars: 2, key: 1, wet: 1 }, (c, v) => {      // two edges find each other and close: a zip inward, and one round note
    for (let i = 0; i < 16; i++) c.bubble({ t: 0.4 * (i / 16) ** 0.8, f: 700 + i * 120, up: 0.7, d: 0.01, amp: 0.8, pan: side(i) * (1 - i / 16) }); c.creak({ dur: 0.4, r0: 40, r1: 190, f: 900, f2: 2400, q: 5, a: 0.3, d: 0.02, amp: 0.7 }); snap(c, 0.41, 0.6); shine(c, 0.42, 67 + v * 5, 0.8, 0.3, 0.13); }],
  stentor: ['leaf', { dur: 0.7, vars: 3, key: 1, wet: 1 }, (c, v) => {      // a trumpet lets out its air and shuts to a ball
    [[67, -0.3], [72, 0.3], [79, 0]].forEach(([m, p], i) => c.tone({ f: hz(m - 12), f2: hz(m - 31), slide: 0.26, dur: 0.28, a: 0.012, hold: 0.16, d: 0.03, h: REED, amp: 0.7 - i * 0.12, pan: p, am: 0.35, amHz: 52 }));
    tick(c, 0, 1.6, 3000).noise({ F: [3800, 700], q: 2, dur: 0.27, a: 0.01, hold: 0.12, d: 0.04, amp: 1.7 }); for (let i = 0; i < 9; i++) tick(c, 0.02 + i * 0.027, 1.1 - i * 0.05, 4600 - i * 200, side(i) * 0.7); snap(c, 0.27, 0.9); pop(c, 0.27, 1.1, 300 + v * 25); }],
  closte: ['leaf', { dur: 1, vars: 2, key: 1, wet: 1 }, (c, v) => {         // crystals jitter in both tips while it tips over: 40 ticks, and it lands
    const at = 40 / 60; for (let i = 0; i < 24; i++) c.tone({ t: at * (i + c.rnd()) / 24, f: hz(96 + penta(Math.floor(c.rnd() * 6))), dur: 0.06, a: 0.0005, d: 0.009, h: PURE, amp: 0.35 + 0.35 * c.rnd(), pan: side(i) * 0.9 });
    c.creak({ dur: at, r0: 11, r1: 60, f: 520, f2: 1500, q: 7, a: 0.4, hold: 0.24, d: 0.02, amp: 0.9 }); tick(c, at, 2, 1800).tone({ t: at, f: hz(43 + v * 5), dur: 0.3, a: 0.001, d: 0.055, h: SLATE, amp: 1.8 }); }],
  collo: ['leaf', { ...WARN, lvl: -20, front: 0.45, dur: 0.68, vars: 2 }, (c, v) => {        // 26 ticks: long bristles lean in, closer and closer. The funnel folds
    const at = 26 / 60; for (let i = 0; i < 26; i++) c.tone({ t: at * (i / 26) ** 0.75, f: 1300 + i * 80 + v * 80, dur: 0.05, a: 0.004, d: 0.012, h: SHELL, amp: 0.35 + i * 0.04, pan: side(i) * (1 - i * 0.038) });
    c.noise({ F: [900, 5200], q: 2, dur: at, a: at * 0.95, d: 0.004, amp: 1.2 }); tick(c, at, 2, 1500).noise({ t: at, F: [1600, 320], q: 1.2, dur: 0.2, a: 0.002, d: 0.045, amp: 2.4 }).tone({ t: at, f: 140, f2: 70, dur: 0.22, a: 0.001, d: 0.045, h: DEEP, amp: 1.4 }); }],
  suct: ['leaf', { ...WARN, front: 0.8, gap: 0.5, dur: 1.1, vars: 2, jit: 0.05 }, (c, v) => {       // every arm is a mouth, each drinking in its own time
    [[0.11, 300, -0.9], [0.137, 410, -0.45], [0.171, 540, 0], [0.203, 700, 0.45], [0.089, 880, 0.9]].forEach(([gap, f, p], k) => { for (let t = k * 0.03, i = 0; t < 1; t += gap, i++) c.bubble({ t, f: f * (1 + i * 0.03) + v * 40, up: 1.9, d: 0.015, amp: (0.9 - k * 0.08) * Math.min(1, 1.3 - t), pan: p }); });
    c.noise({ F: [600, 1400, 2300], q: 6, dur: 1, a: 0.4, d: 0.14, amp: 0.7, am: 0.7, amHz: 17 }); }],
  actino: ['leaf', { ...WARN, front: 0.65, dur: 0.85, vars: 2 }, (c, v) => {       // 40 ticks: tentacles spring out, one by one, all round. Then it bristles
    const at = 40 / 60; for (let i = 0; i < 20; i++) c.tone({ t: at * (i / 20) ** 0.75, f: 260 * 1.085 ** i, f2: 330 * 1.085 ** i, slide: 0.02, dur: 0.09, a: 0.0008, d: 0.016, h: WET, amp: 0.55 + i * 0.03, vib: 0.1, vibHz: 40, pan: Math.sin(i * 2.1) * 0.9 });
    tick(c, at, 3, 4600).noise({ t: at, F: [6000, 2400], q: 2, dur: 0.17, a: 0.0006, d: 0.035, amp: 1.8, am: 0.9, amHz: 120 }).tone({ t: at, f: 330 + v * 30, f2: 311, dur: 0.17, a: 0.0006, d: 0.04, h: REED, amp: 0.9 }); }],
  bursa: ['leaf', { ...WARN, front: 0.75, dip: 0.42, gap: 0.4, dur: 1, vars: 1, max: 1 }, c => {    // a hall opens and breathes in. Then its lid
    const at = 40 / 60; for (const p of [-0.7, 0.7]) c.noise({ F: [2400, 1100, 420], q: 2.4, dur: at, a: at * 0.9, hold: 0.05, d: 0.01, amp: 1.7, pan: p }); c.tone({ f: 196, f2: 82, dur: at, a: at * 0.8, hold: 0.12, d: 0.01, h: PIPE, amp: 1.1, am: 0.4, amHz: 11 });
    snap(c, 0, 0.8); for (let i = 0; i < 22; i++) tick(c, 0.02 + (at - 0.04) * i / 22, 0.8 + i * 0.04, 5200 - i * 120, side(i) * (1 - i / 26)); spray(c, 0.05, 0.55, 20, 900, 3000, 0.6, 0.9); snap(c, at, 0.8); tick(c, at, 2, 1400).tone({ t: at, f: 104, f2: 44, slide: 0.1, dur: 0.32, a: 0.0015, d: 0.07, h: DEEP, amp: 2.4 }).bubble({ t: at + 0.01, f: 210, up: 1.4, d: 0.035, amp: 1.6 }); }],
  ride: ['leaf', { dur: 5.2, vars: 1, lvl: -20, gap: 1, max: 1, key: 1 }, c => {   // wmite: 300 ticks behind eight rowing legs. Strokes, wake, and a chord that opens as you go
    for (let w = 0; w < 23; w++) { const t = 0.02 + 4.9 * (w / 23) ** 0.94, e = w < 19 ? 1 : (23 - w) / 5; for (let i = 0; i < 4; i++) tick(c, t + i * 0.019, (0.9 - i * 0.14) * e, 1900 + i * 520, side(w) * 0.8); c.tone({ t, f: 128 + (w % 4) * 9, f2: 70, dur: 0.14, a: 0.001, d: 0.032, h: DEEP, amp: 1.2 * e, pan: side(w) * 0.35 }); }
    for (const p of [-0.8, 0.8]) c.noise({ F: [600, 2600, 1500, 3200, 1900, 3600, 700], q: 1.6, dur: 5.1, a: 0.35, hold: 3.4, d: 0.35, amp: 0.55, am: 0.7, amHz: 4.6 + p * 0.3, pan: p });
    [[48, 0, -0.5], [55, 0.8, 0.5], [60, 1.6, -0.3], [67, 2.4, 0.3], [72, 3.2, 0]].forEach(([m, t, p]) => c.tone({ t, f: hz(m), dur: 5.1 - t, a: 0.3, hold: 3.9 - t, d: 0.25, h: REED, amp: 0.3, pan: p })); }],
  // round 7
  myxo: ['soil', { dur: 0.4, vars: 3, jit: 0.08, gap: 0.25 }, (c, v) => {      // many small bodies on one: wet clicks close together
    for (let i = 0; i < 7; i++) tick(c, i * 0.032, 1.9 - i * 0.12, 2900 + i * 260, side(i) * 0.7).bubble({ t: i * 0.032, f: 520 + (i * 2 + v) % 5 * 130, up: 1.3, d: 0.014, amp: 0.9, pan: side(i) * 0.5 }); }],
  mound: ['soil', { dur: 1.3, vars: 2, key: 1, wet: 1, max: 1 }, (c, v) => {    // the pack climbs onto itself, faster and closer, presses out the water, and is still
    for (let i = 0; i < 20; i++) { const t = 0.8 * (i / 20) ** 0.7, p = side(i) * (1 - i / 21); tick(c, t, 0.7 + i * 0.05, 2500 + i * 130, p).bubble({ t, f: hz(55 + penta((i + v) % 5 + (i >> 2))), up: 0.7, d: 0.02, amp: 0.9, pan: p }); }
    c.creak({ dur: 0.84, r0: 30, r1: 210, f: 800, f2: 2900, q: 5, a: 0.7, d: 0.02, amp: 1.1 }).tone({ t: 0.86, f: 150, f2: 62, slide: 0.06, dur: 0.35, a: 0.001, d: 0.07, h: DEEP, amp: 1.6 }); tick(c, 0.86, 2.4, 2200); c.noise({ t: 0.87, F: [4800, 1500], q: 1.6, dur: 0.4, a: 0.01, d: 0.09, amp: 0.8 }); }],
  spores: ['soil', { dur: 0.9, vars: 3, wet: 1 }, (c, v) => {               // a dry pod bursts, a hundred seeds roll
    pop(c, 0, 1.4, 260 + v * 30); grit(c, 0.02, 0.7, 34, 1500, 5200, 1.2, 0.9); for (let i = 0; i < 9; i++) tick(c, 0.05 + i * 0.06, 1.3 - i * 0.1, 3000 - i * 160, side(i) * i * 0.1); }],
  mavir: ['sediment leaf', { dur: 0.6, vars: 3, key: 1, wet: 1, gap: 0.1 }, (c, v) => { // a small glass latch shuts
    [84, 91].forEach((m, i) => tick(c, i * 0.08, 1.5, 4200 + i * 900, side(i) * 0.4).tone({ t: i * 0.08, f: hz(m - v * 2), dur: 0.36, a: 0.0006, d: 0.07, h: ICE, amp: 1, pan: side(i) * 0.4 })); }],
  mesod: ['mat sediment', { dur: 0.3, vars: 4, jit: 0.1, gap: 0.15 }, (c, v) => {  // it is gone before you see it move
c.noise({ F: [700, 2600, 5600], q: 3, dur: 0.075, a: 0.07, d: 0.003, amp: 2.2, pan: -side(v) * 0.5 }).tone({ f: 330 + v * 30, f2: 1100, dur: 0.075, a: 0.06, d: 0.004, h: PIPE, amp: 0.6, pan: -side(v) * 0.5 }); for (let i = 0; i < 4; i++) c.bubble({ t: 0.1 + i * 0.04, f: 1500 - i * 190 + v * 60, up: 0.9, d: 0.009, amp: 0.7 - i * 0.12, pan: side(v) * (0.2 + i * 0.2) }); }],
  steal: ['mat sediment', { dur: 0.9, vars: 2, key: 1, wet: 1 }, (c, v) => {     // green light changes hands: three warm notes upward
    snap(c, 0, 0.9); [60, 67, 76].forEach((m, i) => c.bubble({ t: 0.06 + i * 0.1, f: hz(m), up: 1.2, d: 0.03, amp: 1.1, pan: side(i) * 0.3 }).tone({ t: 0.08 + i * 0.1, f: hz(m + 12 - v * 5), dur: 0.5, a: 0.01, d: 0.11, h: REED, amp: 0.6, pan: side(i) * 0.3 })); }],
  pseud: ['soil leaf', { dur: 0.22, vars: 4, jit: 0.08, gap: 0.06, max: 3 }, (c, v) => { // a spring, a needle
    snap(c, 0, 1.3); tick(c, 0.004, 2, 5200 + v * 300).tone({ f: 940 + v * 70, f2: 260, slide: 0.03, dur: 0.12, a: 0.0005, d: 0.025, h: SHELL, amp: 1.1 }); }],
  nibbl: ['sediment mat', { ...WARN, dur: 0.36, vars: 3, jit: 0.07, gap: 0.12 }, (c, v) => { // a bite: crisp shell, wet inside
    snap(c, 0, 1.5); c.creak({ dur: 0.07, r0: 260, r1: 120, f: 2300, f2: 1100, q: 4, a: 0.001, d: 0.02, amp: 1.8 }).bubble({ t: 0.05, f: 330 + v * 40, up: -0.4, d: 0.03, amp: 1.7 }); tick(c, 0.1, 1.2, 2600); }],
  halte: ['leaf mat', { dur: 0.45, vars: 3, key: 1, gap: 0.2 }, (c, v) => {      // crumbs picked out of the water, one, two, three
    [72, 76, 79].forEach((m, i) => c.bubble({ t: i * 0.07, f: hz(m - v * 3), up: 0.9, d: 0.016, amp: 1.2, pan: side(i) * 0.4 })); tick(c, 0.02, 1, 5000); }],
  eryth: ['sediment', { dur: 0.32, vars: 2, gap: 0.2 }, (c, v) => {            // 14 ticks: the piston is drawn back against a stop
    c.creak({ dur: 0.22, r0: 60, r1: 300, f: 800, f2: 2600, q: 5, a: 0.15, d: 0.01, amp: 1.5 }).tone({ f: 130 + v * 14, f2: 330, dur: 0.23, a: 0.12, d: 0.01, h: PIPE, amp: 0.9 }); tick(c, 14 / 60, 2.4, 3000); }],
  thiom: ['vent mat', { dur: 1, vars: 3, key: 1, wet: 1 }, (c, v) => {           // a bead is knocked off a very long string: the sheath tears, and the shock runs down the thread from bead to bead
    snap(c, 0, 1.3); c.creak({ dur: 0.1, r0: 420, r1: 120, f: 3000, f2: 1300, q: 4, a: 0.0006, d: 0.03, amp: 1.3, pan: -0.6 }); pop(c, 0, 1, 230 + v * 30, -0.6);
    for (let i = 0; i < 11; i++) { const t = 0.07 + 0.62 * (i / 11) ** 0.75, p = -0.6 + i * 0.15, a = 1 - i * 0.07; tick(c, t, 1.5 * a, 3000 + i * 260, p).tone({ t, f: hz(55 + penta((i + v) % 4 + (i >> 2) * 2)), dur: 0.22, a: 0.0006, d: 0.03, h: PIPE, amp: a, pan: p }); } }],
  pulse: ['mat soil', { dur: 1.2, vars: 2, key: 1, wet: 1, gap: 2, max: 1 }, (c, v) => {  // a slow charge runs through the film and out: three fronts of current, each nearer and higher
    for (let i = 0; i < 3; i++) { const t = i * 0.24, p = -0.8 + i * 0.8; c.tone({ t, f: hz(43 + i * 7 - v * 5), f2: hz(48 + i * 7 - v * 5), slide: 0.2, dur: 0.5, a: 0.07, d: 0.1, h: REED, amp: 0.9 - i * 0.1, am: 0.9, amHz: 50, pan: p }).noise({ t, F: [1400 + i * 900, 5200, 3000], q: 1.8, dur: 0.34, a: 0.12, d: 0.05, amp: 1.1, am: 0.95, amHz: 50 + i * 25, pan: p }); }
    snap(c, 0.72, 1.2); grit(c, 0.72, 0.4, 16, 2600, 7000, 1, 0.9); }],
};
// Down it goes: a wide mouth, a stretch, a gulp, and something still kicking inside. `s` is how long it takes.
const gullet = (c, t0, s, v) => {
  snap(c, t0, 0.8); c.noise({ t: t0, F: [900, 2600, 4600], q: 2.2, dur: 0.24 * s, a: 0.18 * s, d: 0.02, amp: 2 }).creak({ t: t0 + 0.04, dur: 0.3 * s, r0: 130, r1: 34, f: 1700, f2: 520, q: 5, a: 0.08, d: 0.09, amp: 1.4 });
  const at = t0 + 0.27 * s; snap(c, at, 1); tick(c, at, 2, 2000).bubble({ t: at, f: 330 + v * 30, up: -0.62, d: 0.05, amp: 2.4 }).bubble({ t: at + 0.09, f: 118, up: 2.6, d: 0.045, amp: 2.4 }).tone({ t: at, f: 165, f2: 48, slide: 0.12, dur: 0.4, a: 0.002, d: 0.09, h: DEEP, amp: 1.5 }).drive(1.5);
  [0.3, 0.42, 0.6].forEach((q, i) => c.noise({ t: at + q, type: 'lp', f: 420, dur: 0.06, a: 0.002, d: 0.016, amp: 1.3 - i * 0.3, pan: side(i + v) * 0.35 }).tone({ t: at + q, f: 150 - i * 16, f2: 84, dur: 0.1, a: 0.002, d: 0.022, h: WET, amp: 0.8 - i * 0.18, pan: side(i + v) * 0.35 }));
  for (let i = 0; i < 7; i++) c.bubble({ t: at + 0.18 + i * 0.075, f: 1100 + i * 260, up: 1.2, d: 0.01, amp: 0.75 - i * 0.06, pan: side(i) * 0.7 });
};
for (const [k, [mood, o, draw]] of Object.entries(MICRO)) SFX['f_' + k] = { gap: 0.12, max: 2, lvl: -20, stereo: 1, ...(o.must ? {} : { tire: [0.93, 0.55, 6] }), ...o, mood, draw };
// The number after both is the size of the animal in pixels: larger is lower and slower.
SFX.gulp = { sub: 2, gap: 0.2, max: 3, lvl: -19, dur: 1.05, vars: 3, jit: 0.05, stereo: 1, tire: [0.93, 0.5, 5], draw: (c, v) => gullet(c, 0, 0.9, v) };
SFX.spill = { sub: 2, gap: 0.12, max: 2, lvl: -18, dur: 0.95, vars: 3, jit: 0.05, stereo: 1, tire: [0.94, 0.6, 4],     // a full belly tears, and the meal comes out
  draw: (c, v) => { snap(c, 0, 0.9); pop(c, 0, 1.4, 190 + v * 25); c.creak({ dur: 0.12, r0: 300, r1: 90, f: 1700, f2: 700, q: 4, a: 0.001, d: 0.03, amp: 1.2 }); for (let i = 0; i < 12; i++) c.bubble({ t: 0.06 + 0.5 * (i / 12) ** 1.2, f: 230 + 420 * c.rnd(), up: 0.9, d: 0.03, amp: 1.3 - i * 0.08, pan: side(i) * i * 0.08 }); spray(c, 0.05, 0.7, 14, 900, 3200, 0.45, 0.9); } };
// A clump of amber debris tears: dry crumbs, soft, far under everything that matters.
SFX.floc = { busy: 1, small: 11, gap: 0.15, max: 2, lvl: -34, dur: 0.38, vars: 5, jit: 0.12, stereo: 1, air: 0, tire: [0.92, 0.55, 5],
  draw: (c, v) => { c.noise({ F: [900 + v * 90, 420], q: 1.4, dur: 0.16, a: 0.008, d: 0.035, amp: 0.7 }); grit(c, 0, 0.32, 20, 600, 2600, 1, 0.7); for (let i = 0; i < 4; i++) c.tone({ t: 0.01 + i * 0.05 + c.rnd() * 0.03, f: 300 + c.rnd() * 260, dur: 0.05, a: 0.0008, d: 0.008, h: SLATE, amp: 0.5 - i * 0.08, pan: side(i) * 0.4 }); } };
// Species whose behaviour already has a name of its own.
const ALIAS = { f_param: 'f_dart', f_bacill: 'f_slide', f_synura: 'f_glass', f_didin: 'f_swallow', f_wmite: 'f_ride', f_kentro: 'f_harvest', f_nostoc: 'f_harvest', swallow: 'gulp' };

// The turret turns: another way of lighting the same life. Small clicks on the steps of the
// focus (ticks 9 to 35), a heavy one when the new ground appears (42), and at 62 the new light itself, which rings on. See light() in main.js.
const STEPS = [9, 14, 20, 28, 35, 42].map(n => n / 60), LIT = 62 / 60;
const LAMP = {
  dark: c => { STEPS.forEach((t, i) => tick(c, t, 1.2 - i * 0.1, 1500, side(i) * 0.4)); c.tone({ t: LIT, f: hz(36), f2: hz(35.8), dur: 1.5, a: 0.02, d: 0.35, h: DEEP, amp: 1.2 }); [[LIT, 91, 0.8], [1.3, 86, -0.8], [1.75, 96, 0.4]].forEach(([t, m, p]) => c.tone({ t, f: hz(m), dur: 0.4, a: 0.0006, d: 0.05, h: ICE, amp: 0.5, pan: p })); },
  relief: c => { STEPS.forEach((t, i) => c.bubble({ t, f: 330 + i * 60, up: 0.6, d: 0.03, amp: 0.9, pan: -0.7 })); for (const p of [-0.8, 0.8]) c.tone({ t: LIT + (p > 0 ? 0.06 : 0), f: hz(p > 0 ? 67 : 60), dur: 1.5, a: 0.09, d: 0.3, h: [[1, 1, 1], [2, 0.25, 0.7]], amp: 1.1, pan: p }); },
  polar: c => { for (const p of [-0.8, 0.8]) for (const m of [72, 79, 86]) c.tone({ t: LIT, f: hz(m + p * 0.2), dur: 1.5, a: 0.001, d: 0.3, h: ICE, amp: 0.8, pan: p }); [79, 84, 81, 88, 83, 91].forEach((m, i) => { c.tone({ t: STEPS[i], f: hz(m), dur: 1.3, a: 0.0008, d: 0.16, h: ICE, amp: 0.8, pan: side(i) * 0.8 }).tone({ t: STEPS[i], f: hz(m + 0.35), dur: 1.3, a: 0.0008, d: 0.16, h: ICE, amp: 0.6, pan: -side(i) * 0.8 }); }); },
  phase: c => { STEPS.forEach((t, i) => c.tone({ t, f: 260 + side(i) * 45, dur: 0.12, a: 0.001, d: 0.02, h: PIPE, amp: 0.9, pan: side(i) * 0.4 })); [[48, -0.5], [55, 0.5], [62, 0]].forEach(([m, p]) => c.tone({ t: LIT, f: hz(m), dur: 1.5, a: 0.05, hold: 0.3, d: 0.25, h: PIPE, amp: 0.7, pan: p })); c.noise({ t: LIT, f: hz(67), q: 14, dur: 1.3, a: 0.1, d: 0.3, amp: 1.4 }); },
  fluo: c => { STEPS.forEach((t, i) => c.noise({ t, F: [5200, 2600], q: 2, dur: 0.035 + i * 0.008, a: 0.0006, d: 0.012, amp: 1.2, am: 0.95, amHz: 100, pan: side(i) * 0.5 })); for (const [m, p] of [[48, -0.7], [48.12, 0.7], [67, 0]]) c.tone({ t: LIT, f: hz(m), dur: 1.5, a: 0.004, hold: 0.25, d: 0.3, h: REED, amp: 0.55, pan: p, am: 0.6, amHz: 50 }); c.tone({ t: LIT, f: hz(91), dur: 1.4, a: 0.3, d: 0.3, h: PURE, amp: 0.3 }); },
};
for (const [k, spec] of Object.entries(LAMP)) SFX['optics_' + k] = { must: 1, gap: 0.5, max: 1, lvl: -18, dur: 2.65, key: 1, wet: 1, stereo: 1, duck: 1.6,
  draw: c => { tick(c, 0, 2.4, 2100).tone({ f: 172, f2: 150, dur: 0.16, a: 0.0006, d: 0.028, h: SLATE, amp: 1.5 }).creak({ t: 0.02, dur: 0.12, r0: 95, r1: 60, f: 1300, q: 5, a: 0.02, d: 0.03, amp: 0.8 }); spec(c); tick(c, STEPS[5], 2.6, 1900).tone({ t: STEPS[5], f: 150, f2: 128, dur: 0.18, a: 0.0006, d: 0.034, h: SLATE, amp: 1.7 }); tick(c, LIT, 2, 3400); } };

// The light of each stratum, under its music: long quiet strokes on C, bent to the root of the chord. Played by the Deck.
const LIGHTS = {
  dark: ['vent', c => {                                    // almost nothing: one deep swell, and a few crumbs that catch the light
    c.tone({ f: hz(36), f2: hz(35.7), dur: 4.9, a: 1.1, d: 1, h: [[1, 1, 1], [2, 0.5, 0.8], [3, 0.12, 0.6]], amp: 1 });
    for (let i = 0; i < 6; i++) c.tone({ t: 0.6 + 3.4 * c.rnd(), f: hz([84, 91, 96, 86, 79, 103][i]), dur: 0.7, a: 0.001, d: 0.09, h: ICE, amp: 0.34, pan: side(i) * 0.9 }); }],
  relief: ['mat', c => {                                   // round and soft, lit from one side
    [[48, -0.6, 1], [55, -0.2, 0.7], [64, 0.3, 0.45], [67, 0.6, 0.35]].forEach(([m, p, amp], i) => c.tone({ t: i * 0.12, f: hz(m), dur: 4.9 - i * 0.12, a: 1.5, hold: 0.8, d: 0.75, h: [[1, 1, 1], [2, 0.18, 0.8]], amp, pan: p, am: 0.3, amHz: 0.8 + i * 0.13 })); }],
  polar: ['sediment', c => {                               // two sheets of glass that beat, and change colour in steps
    [72, 79, 74, 83, 76, 81].forEach((m, i) => { for (const p of [-0.8, 0.8]) c.tone({ t: i * 0.7, f: hz(m) * (1 + p * 0.0022), dur: 1.4, a: 0.008, hold: 0.45, d: 0.2, h: ICE, amp: 0.7, pan: p }); }); }],
  phase: ['soil', c => {                                   // breath over a hollow pipe
    [[48, -0.5, 1], [55, 0.5, 0.6]].forEach(([m, p, amp]) => c.tone({ f: hz(m), dur: 4.9, a: 1.3, hold: 1.2, d: 0.7, h: PIPE, amp: amp * 0.6, pan: p }));
    for (const [m, p] of [[48, -0.7], [67, 0.7], [76, 0]]) c.noise({ f: hz(m), q: 18, dur: 4.9, a: 1.4, hold: 1, d: 0.7, amp: 3, pan: p }); }],
  fluo: ['leaf', c => {                                    // current in the walls
    for (const [m, p, amp] of [[48, -0.8, 0.8], [48.1, 0.8, 0.8], [55, 0, 0.5]]) c.tone({ f: hz(m), dur: 4.9, a: 0.9, hold: 1.8, d: 0.6, h: REED, amp, pan: p, am: 0.5, amHz: 12 + p * 2 });
    for (let i = 0; i < 9; i++) c.noise({ t: 0.4 + 3.8 * c.rnd(), F: [6500, 3800], q: 3, dur: 0.05 + 0.1 * c.rnd(), a: 0.001, d: 0.03, amp: 1.5, am: 0.95, amHz: 100, pan: c.rnd() * 1.8 - 0.9 }); }],
};
for (const [k, [mood, draw]] of Object.entries(LIGHTS)) SFX['light_' + k] = { gap: 0, max: 9, lvl: -24, dur: 5, vars: 2, stereo: 1, air: 0, mood, draw };

// ---------------------------------------------------------------- music tables

const LYDIAN = [0, 2, 4, 6, 7, 9, 11], DORIAN = [0, 2, 3, 5, 7, 9, 10];
const MINOR = [0, 2, 3, 5, 7, 8, 10], PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];

// tonic: midi note of degree 0. pent: semitones from C to the major pentatonic that fits the mood;
//   sound effects are transposed by it.
// chords: root degrees, `hold` bars each, four to a section. lines: slow melodies over four bars,
//   "step:degree:length".
// cycles: lengths in sixteenths of the click loops, arps: of the FM loops. None divide the bar, so
//   they drift against the pulse and line up again only after minutes.
// bed: the noise floor [filter, Hz, gain]. grain: hydrophone events, `rain` = chance per sixteenth.
// light: the optics of the stratum [name, seconds between strokes, gain]: a quiet layer from LIGHTS.
// thin: how much of the bowed drone is left beside it.
// floor: the arrangement never thins out below this intensity.
// far: one of the stratum's own voices (never a warning), heard now and then from a long way off, slowed down.
const MOODS = {
  title: { tonic: 62, scale: DORIAN, pent: 0, bpm: 72, hold: 2, floor: 0, cap: 0.55, lead: 0.8, glass: 1.1, bright: 0.45, sub: 0.5,
    bed: ['lowpass', 240, 0.5], grain: 'bubble', rain: 0.05, cycles: [7, 5, 3], arps: [7, 5],
    chords: [[0, 3, 0, 4], [0, 6, 3, 0], [2, 6, 3, 4]], lines: ['0:4:26 32:3:12 48:0:16', '8:7:20 32:6:10 44:4:20', '0:1:14 16:2:14 32:4:30'] },
  vent: { tonic: 60, scale: MINOR, pent: 3, bpm: 100, hold: 4, floor: 0, lead: 0.4, glass: 0.6, bright: 0.2, sub: 1,
    thin: 0.42, light: ['dark', 6.4, 1.9], far: 'f_magneto', bed: ['lowpass', 110, 1.2], grain: 'bubble', rain: 0.08, cycles: [5, 7, 11], arps: [5, 7],
    chords: [[0, 0, 5, 0], [0, 3, 0, 6], [5, 3, 0, 0]], lines: ['0:0:28 36:2:24', '8:4:36 48:2:16', '0:-1:20 24:0:40'] },
  mat: { tonic: 57, scale: LYDIAN, pent: 4, bpm: 104, hold: 2, floor: 0, lead: 0.55, glass: 1.5, bright: 0.6, sub: 0.35,
    thin: 0.6, light: ['relief', 3.3, 1.7], far: 'f_glass', bed: ['lowpass', 520, 0.34], grain: 'bubble', rain: 0.07, cycles: [3, 7, 5], arps: [7, 6, 5],
    chords: [[0, 1, 0, 5], [5, 2, 0, 1], [2, 5, 1, 0]], lines: ['0:4:24 32:6:12 48:7:16', '0:9:20 24:8:12 40:4:24', '8:2:16 28:4:12 44:6:20'] },
  sediment: { tonic: 59, scale: MINOR, pent: 2, bpm: 112, hold: 4, floor: 0, lead: 0.3, glass: 0.45, bright: 0.3, sub: 0.6,
    thin: 0.6, light: ['polar', 3.8, 1.2], far: 'f_bryo', bed: ['bandpass', 700, 0.2], grain: 'crackle', rain: 0.4, cycles: [3, 5, 7], arps: [5, 3], dry: 1,
    chords: [[0, 5, 0, 6], [0, 0, 3, 0], [2, 5, 3, 0]], lines: ['0:4:12 16:3:12 32:0:28', '16:2:20 44:1:18', '0:0:40 48:4:14'] },
  soil: { tonic: 55, scale: DORIAN, pent: 5, bpm: 92, hold: 2, floor: 0, lead: 0.65, glass: 0.5, bright: 0.24, sub: 0.8,
    thin: 0.5, light: ['phase', 3.4, 1.8], far: 'f_plana', bed: ['bandpass', 262, 0.7], grain: 'creak', rain: 0.09, cycles: [7, 3, 9], arps: [7, 9],
    chords: [[0, 3, 0, 6], [2, 6, 3, 0], [0, 4, 3, 3]], lines: ['0:4:18 24:2:14 40:0:24', '0:7:22 28:6:10 40:4:22', '8:2:16 28:3:10 40:1:24'] },
  leaf: { tonic: 62, scale: LYDIAN, pent: 9 - 12, bpm: 108, hold: 2, floor: 0, lead: 0.8, glass: 1.3, bright: 0.85, sub: 0.4, wide: 1,
    thin: 0.5, light: ['fluo', 3.4, 1.6], far: 'f_closte', bed: ['bandpass', 3200, 0.12], grain: 'spark', rain: 0.07, cycles: [5, 3, 7], arps: [5, 7, 6],
    chords: [[0, 1, 5, 4], [2, 5, 0, 1], [5, 4, 0, 0]], lines: ['0:4:20 24:7:20 48:8:16', '0:9:26 32:8:12 48:4:16', '0:6:14 16:7:14 32:11:30'] },
  boss: { tonic: 60, scale: PHRYGIAN, pent: 8 - 12, bpm: 126, hold: 2, floor: 0.62, lead: 0.45, glass: 0.4, bright: 0.35, sub: 1, fast: 1,
    bed: ['lowpass', 200, 1.1], grain: 'crackle', rain: 0.2, cycles: [3, 7, 5], arps: [5, 7, 3],
    chords: [[0, 1, 0, 6], [0, 0, 5, 1], [3, 1, 0, 0]], lines: ['0:0:14 16:1:14 32:0:30', '0:4:24 32:3:12 48:1:16', '16:7:16 36:5:24'] },
  gameover: { tonic: 60, scale: MINOR, pent: 3, bpm: 60, hold: 2, floor: 0, cap: 0.25, lead: 0.8, glass: 0.8, bright: 0.18, sub: 0.7, fast: 1,
    bed: ['lowpass', 170, 0.8], grain: 'bubble', rain: 0.03, cycles: [7, 5, 3], arps: [7],
    chords: [[0, 5, 3, 0], [5, 3, 0, 0]], lines: ['0:4:26 32:3:12 48:2:16', '0:2:28 36:0:28'] },
  victory: { tonic: 63, scale: LYDIAN, pent: 10 - 12, bpm: 84, hold: 2, floor: 0.12, cap: 0.6, lead: 1, glass: 1.5, bright: 0.8, sub: 0.6, wide: 1, fast: 1,
    bed: ['bandpass', 2000, 0.14], grain: 'ping', rain: 0.08, cycles: [7, 5, 3], arps: [7, 5],
    chords: [[0, 4, 5, 1], [2, 5, 4, 0], [5, 1, 0, 0]], lines: ['0:4:18 20:7:16 40:8:24', '0:11:24 28:9:12 44:8:20', '0:8:14 16:7:14 32:4:30'] },
};
for (const m of Object.values(MOODS)) m.lines = m.lines.map(s => s.split(' ').map(n => n.split(':').map(Number)));

// Pitched one-shots, drawn at a few pitches and resampled between them.
const TONES = {
  glass: { dur: 3.6, lvl: -20, d: 0.8, o: { a: 0.004, h: GLASS, fm: 0.9, fmR: 3, fmD: 0.12 } },
  fm: { dur: 0.6, lvl: -20, d: 0.09, o: { a: 0.002, h: PURE, fm: 3, fmR: 2, fmD: 0.05 } },
};
const HITS = {
  pulse: { dur: 0.42, lvl: -13, draw: c => c.tone({ f: 128, f2: 46, slide: 0.06, dur: 0.41, a: 0.002, d: 0.1, h: [[1, 1, 1], [2, 0.35, 0.5], [3, 0.12, 0.3]] }).noise({ type: 'lp', f: 1400, dur: 0.012, d: 0.003, amp: 0.4 }) },
  click: { dur: 0.05, lvl: -27, draw: c => c.tone({ f: 1250, f2: 1000, dur: 0.045, a: 0.0006, d: 0.0055, h: [[1, 1, 1], [2.3, 0.4, 0.5]] }).noise({ f: 2400, q: 2, dur: 0.01, a: 0.0006, d: 0.002, amp: 0.6 }) },
  dust: { dur: 0.07, lvl: -33, draw: c => c.noise({ f: 4600, q: 0.9, dur: 0.065, a: 0.002, d: 0.011 }) },
  knock: { dur: 0.2, lvl: -22, draw: c => c.tone({ f: 235, f2: 205, slide: 0.03, dur: 0.19, a: 0.001, d: 0.032, h: SHELL }) },
  // hydrophone grains
  bubble: { dur: 0.16, lvl: -30, draw: c => c.tone({ f: 240, f2: 390, slide: 0.09, dur: 0.15, a: 0.02, d: 0.03 }) },
  crackle: { dur: 0.05, lvl: -33, draw: c => c.noise({ f: 1900, q: 4, dur: 0.02, a: 0.0006, d: 0.004 }).noise({ t: 0.017, f: 1200, q: 4, dur: 0.02, a: 0.0006, d: 0.003, amp: 0.6 }) },
  spark: { dur: 0.12, lvl: -34, draw: c => c.noise({ F: [6200, 3400], q: 3, dur: 0.1, a: 0.0006, d: 0.024, am: 0.95, amHz: 100 }).tone({ f: 2600, dur: 0.05, a: 0.0006, d: 0.006, amp: 0.4 }) },
  creak: { dur: 0.5, lvl: -31, draw: c => { for (let i = 0; i < 9; i++) c.noise({ t: 0.045 * i + 0.002 * i * i, f: 330 + i * 14, q: 9, dur: 0.05, a: 0.001, d: 0.01, amp: Math.sin(Math.PI * (i + 1) / 10) }); } },
};

// ---------------------------------------------------------------- one mood, playing

class Deck {
  constructor(eng, mood, start, fadeIn) {
    const { ctx } = eng, m = MOODS[mood];
    Object.assign(this, { eng, ctx, mood, m, start, fadeIn, next: start, step: 0, dead: 0, rnd: eng.rnd, section: -1, quiet: 0 });
    this.dt = 60 / m.bpm / 4;
    this.len = 16 * m.hold * 4;                             // sixteenths in a section

    this.out = ctx.createGain();                            // dry, faded as one
    this.send = ctx.createGain();                           // to the hall, faded the same way
    for (const g of [this.out.gain, this.send.gain]) {
      g.setValueAtTime(0, 0);
      g.setValueAtTime(0, start);
      g.linearRampToValueAtTime(1, start + fadeIn);
    }
    this.out.connect(eng.music);
    this.send.connect(eng.musicHall);

    const air = m.dry ? 0.5 : 1;
    const bus = (gain, send) => {
      const g = ctx.createGain(), s = ctx.createGain();
      g.gain.value = gain; s.gain.value = send * air;
      g.connect(this.out); g.connect(s); s.connect(this.send);
      return g;
    };
    const filter = (type, f, q, to) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };
    const pans = (w, to) => [-w, 0, w].map(p => { const n = ctx.createStereoPanner(); n.pan.value = p; n.connect(to); return n; });
    const width = m.wide ? 0.8 : 0.5;
    this.drone = bus(0.62 * (m.thin ?? 1), 0.4); this.droneLP = filter('lowpass', 500, 0.6, this.drone);
    this.bass = bus(1, 0.02);
    this.lead = bus(1, 0.7);
    this.perc = bus(1, 0.1); this.percs = pans(width, this.perc);
    this.glass = bus(1.7, 0.6); this.glasses = pans(width, this.glass);
    this.arp = bus(1.6, 0.25); this.arpLP = filter('lowpass', 900, 2.5, this.arp); this.arps = pans(width, this.arpLP);
    this.lamp = bus(1, 0.35); this.lit = 0;                   // the light. A boss is seen by the light of its stratum
    if (m.light) eng.light = m.light;
    this.light = m.light || (mood === 'boss' ? eng.light : null);
    this.grain = bus(4.5, 0.4); this.grains = pans(0.8, this.grain);

    // The noise floor: water, or whatever the lens is resting on. It breathes with a slow oscillator.
    const [type, f, g] = m.bed;
    this.bedG = ctx.createGain(); this.bedG.gain.value = 0.2 * g;
    this.drift = ctx.createStereoPanner(); this.bedG.connect(this.drift); this.drift.connect(this.out); this.bedG.connect(this.send);
    this.tideG = ctx.createGain(); this.tideG.gain.value = 0.09 * g; eng.slower.connect(this.tideG); this.tideG.connect(this.bedG.gain);      // it swells and wanders from side to side, once in 53 seconds
    this.roam = ctx.createGain(); this.roam.gain.value = 0.55; eng.slower.connect(this.roam); this.roam.connect(this.drift.pan);
    this.bedF = filter(type, f, 0.9, this.bedG);
    this.bed = ctx.createBufferSource(); this.bed.buffer = eng.air; this.bed.loop = true;
    this.bed.connect(this.bedF); this.bed.start(start);
    this.sway = ctx.createGain(); this.sway.gain.value = f * 0.45;
    eng.slow.connect(this.sway); this.sway.connect(this.bedF.frequency);
    this.away = ctx.createGain(); this.away.gain.value = 0.5; this.awayLP = filter('lowpass', 950, 0.5, this.away); this.away.connect(this.send);      // far off: only its echo reaches you
    this.call = start + 9 + 14 * eng.rnd(); this.gnaw = 0;

    // Echo of five sixteenths on glass and arpeggio: one more loop that never sits on the bar.
    this.echo = ctx.createDelay(2);
    this.echo.delayTime.value = this.dt * (m.bpm < 80 ? 3 : 5);
    this.echoFB = ctx.createGain(); this.echoFB.gain.value = 0.46;
    this.echoLP = filter('lowpass', 1700, 0.5, this.echoFB);
    this.echoIn = ctx.createGain(); this.echoIn.gain.value = 0.34 * air;
    this.glass.connect(this.echoIn); this.arp.connect(this.echoIn);
    this.echoIn.connect(this.echo); this.echo.connect(this.echoLP); this.echoFB.connect(this.echo);
    this.echoLP.connect(this.out);
  }

  fadeOut(at, len) {
    for (const g of [this.out.gain, this.send.gain]) {
      g.cancelScheduledValues(at);
      g.setValueAtTime(clamp((at - this.start) / this.fadeIn, 0, 1), at);   // may still be fading in
      g.setTargetAtTime(0, at, len / 4);
    }
    this.dead = at + len * 1.6 + 1;
    this.bed.stop(this.dead);
  }

  dispose() {
    this.eng.slow.disconnect(this.sway); this.eng.slower.disconnect(this.tideG); this.eng.slower.disconnect(this.roam);
    for (const k of ['out', 'send', 'bed', 'bedF', 'bedG', 'sway', 'echo', 'echoLP', 'echoFB', 'echoIn', 'drone', 'droneLP', 'bass', 'lead', 'perc', 'glass', 'arp', 'arpLP', 'grain', 'lamp', 'drift', 'tideG', 'roam', 'away', 'awayLP']) this[k].disconnect();
  }

  // Scale degree -> midi, for any integer degree.
  note(deg) { const s = this.m.scale; return this.m.tonic + s[mod(deg, 7)] + 12 * Math.floor(deg / 7); }
  fit(midi, lo, hi) { while (midi < lo) midi += 12; while (midi > hi) midi -= 12; return midi; }

  // --- composing: each section picks a progression, a melody and new loops
  compose() {
    const { m, rnd } = this, pick = a => a[Math.floor(rnd() * a.length)];
    this.section++;
    const n = m.chords.length;
    this.prog = m.chords[this.section < 2 ? 0 : this.section % 2 ? Math.floor(rnd() * n) : (this.section >> 1) % n];
    this.singing = (this.section > 0 || m.lead >= 0.8) && (this.quiet > 0 || rnd() < m.lead);
    this.quiet = this.singing ? 0 : 1;
    this.lineA = pick(m.lines); this.lineB = pick(m.lines);
    this.cyc = m.cycles.map(c => ({ n: c, at: Math.floor(rnd() * c), rate: 0.7 + rnd() * 0.9, pan: Math.floor(rnd() * 3) }));
    this.rest = this.section ? Math.floor(rnd() * 4) : 3;     // one click loop sits out (3 = none)
    this.arpN = pick(m.arps);
    this.arpSeq = Array.from({ length: this.arpN }, (_, k) => [0, 2, 1, 4, 3, 5, 2, 6, 1][(k + this.section) % 9]);
    this.knocks = [[3, 6, 11, 14], [2, 7, 10, 13], [3, 7, 10, 15], [6, 9, 14]][Math.floor(rnd() * 4)];
    // Glass: two bars of ranked slots. Intensity only decides how many ranks sound.
    const slots = Array.from({ length: 32 }, (_, s) => ({ s, w: (s % 8 === 0 ? 0.1 : s % 2 === 0 ? 0.3 : 0.7) + rnd() * 0.8 })).sort((a, b) => a.w - b.w);
    this.figure = new Array(32);
    slots.forEach(({ s }, r) => { this.figure[s] = { rank: r / 32, idx: Math.floor(rnd() * 5), bus: Math.floor(rnd() * 3) }; });
  }

  setChord(deg) {
    const s = this.m.scale, pc = d => s[mod(d, 7)];
    // Open voicing: root, fifth, ninth, and a quiet third on top. A ninth that would rub a
    // semitone against the root becomes a seventh.
    const rub = mod(pc(deg + 1) - pc(deg), 12) === 1, colour = rub ? deg + 6 : deg + 1;
    this.root = deg;
    this.tones = [deg, deg + 2, deg + 4];
    this.open = [deg, deg + 4, colour];                       // arpeggios and glass prefer this
    const ninth = this.fit(this.note(colour), 55, 66);
    let third = this.fit(this.note(deg + 2), 58, 69);
    if (Math.abs(third - ninth) < 3) third += 12;
    this.voices = [this.fit(this.note(deg), 36, 47), this.fit(this.note(deg + 4), 48, 59), ninth, third];
  }

  tone(n) { return this.open[mod(n, 3)] + 7 * Math.floor(n / 3); }

  // Pull a held melody note onto the chord, moving at most a step.
  settle(deg) {
    const inChord = d => this.tones.some(t => mod(t - d, 7) === 0);
    return inChord(deg) ? deg : inChord(deg - 1) ? deg - 1 : inChord(deg + 1) ? deg + 1 : deg;
  }

  // Jump `n` sixteenths without sounding them.
  skip(n) {
    if (!this.prog || Math.floor((this.step + n) / this.len) !== Math.floor(this.step / this.len)) this.compose();
    this.step += n; this.next += n * this.dt;
    this.setChord(this.prog[Math.floor((this.step % this.len) / (16 * this.m.hold))]);
  }

  // --- sounding one sixteenth
  tick() {
    const { m, eng, rnd } = this, t = this.next, at = this.step % this.len, pos = at % 16;
    // Crowded water alone does not make the band play at full strength: the last quarter is for danger to you.
    const fear = eng.dread(t), i = clamp(Math.max(eng.level * (0.76 + 0.24 * fear), m.floor), 0, m.cap ?? 1);
    if (at === 0) this.compose();
    if (at % (16 * m.hold) === 0) {
      this.setChord(this.prog[at / (16 * m.hold)]);
      this.playDrone(t, this.dt * 16 * m.hold);
    }
    if (pos % 8 === 0) {
      this.droneLP.frequency.setTargetAtTime((230 + 1100 * m.bright) * (0.8 + 0.7 * i) * (0.75 + 0.5 * rnd()) * (1 - 0.45 * fear), t, fear > 0.3 ? 0.4 : 1.6);
      this.lamp.gain.setTargetAtTime(1 - 0.7 * fear, t, 0.5); this.glass.gain.setTargetAtTime(1.7 * (1 - 0.6 * fear), t, 0.4); this.arp.gain.setTargetAtTime(1.6 * (1 - 0.85 * fear), t, 0.25);      // the light shrinks back when you are hurt
      this.drone.gain.setTargetAtTime(0.62 * (m.thin ?? 1) * (1 - 0.2 * i), t, 1);
      // The filter on the arpeggio opens and closes over sixteen bars.
      const wave = 0.5 - 0.5 * Math.cos(TAU * (this.step % 256) / 256);
      this.arpLP.frequency.setTargetAtTime(500 + 900 * m.bright + 2600 * i * (0.35 + 0.65 * wave), t, 0.5);
    }
    if (pos % 4 === 0 && this.light && t >= this.lit) this.playLight(t, i);
    this.playGlass(t, at, i);
    if (pos % 4 === 0 && fear > 0.3 && t >= this.gnaw) this.playDread(t, fear);
    if (m.light && i < 0.36 && at % 32 === 0) this.playHeart(t);
    if (m.far && t >= this.call && i < 0.7) { this.call = t + 16 + 26 * rnd(); eng.part(m.far, t, 0.9 * (1 - i), (rnd() < 0.5 ? 0.5 : 0.375) * 2 ** (m.pent / 12), this.awayLP); }
    if (rnd() < m.rain * (0.6 + 0.6 * i)) this.playGrain(t + rnd() * this.dt);
    if (i > 0.25) this.playPulse(t, at, i);
    if (i > 0.38) this.playArp(t, i);
    if (this.singing && at % 128 < 64 + 64 * (this.section % 2)) this.playLine(t, at, i);
    this.next += this.dt;
    this.step++;
  }

  // Bowed drones, two detuned strings to a voice. Chords overlap for seconds.
  playDrone(t, dur) {
    const { eng, m } = this, att = Math.min(2.4, dur * 0.4), rel = Math.min(3, dur * 0.6), stop = t + dur + rel;
    const string = (f, cents, wave, peak, pan, to) => this.string(t, f, cents, wave, peak, pan, to, att, dur, stop), body = clamp(eng.body / 24, 0, 1);
    const w = m.wide ? 0.8 : 0.5;
    this.voices.forEach((midi, v) => {
      const peak = [0.075, 0.05, 0.038, 0.018][v], pan = [0, -w, w, -w * 0.4][v];
      string(hz(midi), -3 - v, eng.bowWave, peak, pan, this.droneLP);
      string(hz(midi), 3 + v, eng.bowWave, peak, pan * 0.5, this.droneLP);
      eng.note(t, 'drone', midi);
    });
    string(hz(this.voices[0] - 12), 0, null, (0.06 + 0.03 * body) * m.sub, 0, this.bass);
    // Your body is in it. From five cells on it hums along, from twelve on in two voices, wider the more there are.
    if (m.light && eng.body >= 5) string(hz(this.voices[1]), 9, eng.bowWave, 0.012 + 0.06 * body, -0.3 - 0.5 * body, this.lead);
    if (m.light && eng.body >= 12) string(hz(this.voices[2] + 12), -9, eng.leadWave, 0.006 + 0.034 * body, 0.3 + 0.5 * body, this.lead);
  }

  // One bowed string from t to stop, at its loudest from t + att to t + dur.
  string(t, f, cents, wave, peak, pan, to, att, dur, stop) {
    const { ctx } = this, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
    if (wave) o.setPeriodicWave(wave);
    o.frequency.value = f; o.detune.value = cents; p.pan.value = pan;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + att);
    g.gain.setValueAtTime(peak, t + dur);
    g.gain.linearRampToValueAtTime(0, stop);
    o.connect(g); g.connect(p); p.connect(to);
    o.start(t); o.stop(stop + 0.02);
    o.onended = () => { o.disconnect(); g.disconnect(); p.disconnect(); };
  }

  // After a wound or a warning two strings a semitone apart gnaw at the fifth, for as long as the fright lasts.
  playDread(t, fear) {
    const f = hz(this.voices[1] + 12), len = 2.2; this.gnaw = t + 1.7;
    for (const [k, p] of [[0, -0.7], [1, 0.7]]) this.string(t, f * 2 ** (k / 12), this.rnd() * 14 - 7, this.eng.bowWave, 0.062 * fear, p, this.lead, 0.12, len * 0.4, t + len);
  }

  // In calm water: your own pulse, every two bars. A large body beats deeper.
  playHeart(t) {
    const b = clamp(this.eng.body / 24, 0, 1), v = 0.16 + 0.16 * b, r = 0.92 - 0.3 * b;
    this.eng.hit('pulse', t, v, r, this.perc); this.eng.hit('pulse', t + 0.24 + 0.1 * b, v * 0.6, r * 0.94, this.perc);
  }

  // The microscope's light, as a layer under everything: strokes that overlap, loudest when it is calm.
  playLight(t, i) {
    const [name, every, gain] = this.light, root = this.fit(this.note(this.root), 54, 65) - 60;
    if (this.eng.part('light_' + name, t, gain * (1 - 0.5 * i), 2 ** (root / 12), this.lamp)) this.lit = t + every;
  }

  playGlass(t, at, i) {
    const { m, rnd, eng } = this, f = this.figure[at % 32];
    if (f.rank < m.glass * (0.05 + 0.07 * i) && rnd() > 0.15) {
      eng.tone('glass', this.fit(this.note(this.tone(f.idx)), 62, 84), t + rnd() * 0.02, (0.5 + 0.3 * rnd()) * (1 - 0.35 * i), this.glasses[f.bus]);
    }
  }

  playGrain(t) {
    const { m, rnd, eng } = this, to = this.grains[Math.floor(rnd() * 3)], v = 0.25 + 0.75 * rnd() * rnd();
    if (m.grain === 'ping') eng.tone('glass', this.fit(this.note(this.tone(Math.floor(rnd() * 6))), 84, 98), t, v * 0.13, to);
    else eng.hit(m.grain, t, v, 0.6 + rnd() * 0.9, to);
  }

  playLine(t, at, i) {
    const n = (at % 128 < 64 ? this.lineA : this.lineB).find(x => x[0] === at % 64);
    if (!n) return;
    const midi = this.fit(this.note(this.settle(n[1])), 55, 77);
    this.bow(t, midi, n[2] * this.dt, 0.8 + 0.3 * i);
  }

  // The lead: a bowed tone with rosin noise, sliding in from the note before.
  bow(t, midi, dur, vel) {
    const { ctx, eng } = this, f = hz(midi);
    const o = ctx.createOscillator(), g = ctx.createGain(), br = ctx.createBufferSource();
    const bp = ctx.createBiquadFilter(), bg = ctx.createGain(), vib = ctx.createGain();
    o.setPeriodicWave(eng.leadWave);
    o.frequency.setValueAtTime(this.lastLead || f * 0.97, t);
    o.frequency.setTargetAtTime(f, t, 0.06);
    this.lastLead = f;
    vib.gain.setValueAtTime(0, t);
    vib.gain.linearRampToValueAtTime(9, t + Math.max(0.8, dur * 0.8));
    eng.vibrato.connect(vib); vib.connect(o.detune);
    const p = 0.085 * vel, att = Math.min(0.5, dur * 0.35), end = t + Math.max(att + 0.05, dur * 0.85);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(p, t + att);
    g.gain.setTargetAtTime(0, end, 0.28);
    br.buffer = eng.air; br.loop = true;
    bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 5;
    bg.gain.value = 0.35;
    o.connect(g); br.connect(bp); bp.connect(bg); bg.connect(g); g.connect(this.lead);
    const stop = end + 1.8;
    o.start(t); br.start(t, this.rnd() * 0.9); o.stop(stop); br.stop(stop);
    o.onended = () => { eng.vibrato.disconnect(vib); for (const n of [o, g, br, bp, bg, vib]) n.disconnect(); };
    eng.note(t, 'lead', midi);
  }

  // Clicks in loops of 3, 5, 7 against a pulse in four.
  playPulse(t, at, i) {
    const { rnd, eng, dt } = this, pos = at % 16, bar = Math.floor(at / 16), last = at >= this.len - 8;
    const root = this.voices[0], amp = 0.85 + 0.25 * rnd();
    // First a heartbeat on the bar, later four on the floor. The last half bar of a section drops out.
    const beat = i < 0.48 ? (pos === 0 || (pos === 10 && i > 0.38)) : pos % 4 === 0;
    if (beat && !last) eng.hit('pulse', t, ramp(i, 0.2, 0.5) * (pos === 0 ? 0.95 : 0.8), 1, this.perc);
    if (i > 0.45 && pos % 4 === 2) this.sub(t, root, dt * 1.5, ramp(i, 0.4, 0.75));
    if (i > 0.8 && pos % 4 === 3) this.sub(t, root + (bar % 4 === 3 ? 12 : 0), dt * 0.9, 0.55);
    this.cyc.forEach((c, k) => {
      const g = ramp(i, 0.28 + k * 0.17, 0.5 + k * 0.17);
      if (g < 0.02 || (k === this.rest && i < 0.95)) return;
      if ((this.step + c.at) % c.n === 0) eng.hit('click', t, g * amp * (pos % 4 === 0 ? 1 : 0.75), c.rate, this.percs[c.pan]);
    });
    if (i > 0.36 && this.knocks.includes(pos)) eng.hit('knock', t, ramp(i, 0.36, 0.64) * amp * 0.8, this.m.dry ? 1.5 : 1, this.percs[pos % 3]);
    const dust = pos % 4 === 2 ? ramp(i, 0.5, 0.75) : 0.55 * ramp(i, 0.75, 1);
    if (dust > 0.02) eng.hit('dust', t, dust * amp, 0.9 + 0.2 * rnd(), this.percs[pos & 2 ? 0 : 2]);
  }

  sub(t, midi, dur, vel) {
    const { ctx, eng } = this, o = ctx.createOscillator(), g = ctx.createGain(), p = 0.2 * vel;
    o.setPeriodicWave(eng.bassWave); o.frequency.value = hz(midi);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(p, t + 0.01);
    g.gain.setTargetAtTime(0, t + dur, 0.04);
    o.connect(g); g.connect(this.bass);
    o.start(t); o.stop(t + dur + 0.3);
    o.onended = () => { o.disconnect(); g.disconnect(); };
    eng.note(t, 'sub', midi);
  }

  // FM arpeggio: its loop length and its accents (every third note) both ignore the bar.
  playArp(t, i) {
    const s = this.step, g = ramp(i, 0.36, 0.68);
    if (g < 0.02 || (i < 0.7 && s % 2)) return;
    const k = i < 0.7 ? s >> 1 : s, idx = this.arpSeq[k % this.arpN];
    const up = i > 0.85 && Math.floor(k / this.arpN) % 4 === 3 ? 12 : 0;
    this.eng.tone('fm', this.fit(this.note(this.tone(idx)), 50, 72) + up, t, g * (k % 3 === 0 ? 0.62 : 0.36), this.arps[k % 3]);
  }
}

// ---------------------------------------------------------------- engine

export function createEngine(ctx, { seed = 1 } = {}) {
  const eng = {
    ctx, rnd: rng(seed), level: 0, deck: null, old: [], log: null, tap: null,     // for tools/sfx.mjs: log takes the notes of the music, tap every effect that starts
    mood: null, light: null, target: 0, paused: false, volMusic: 1, volSfx: 1,
    live: 0, fallen: 0, body: 1, fear: 0, fearAt: 0, stats: { played: 0, dropped: 0, peak: 0, lost: {}, late: {} },
  };
  eng.dread = t => eng.fear * Math.exp((eng.fearAt - t) / 7);
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };

  // --- master: compressor for glue, then a curve that physically ends at 0.95
  const clip = ctx.createWaveShaper();
  const curve = new Float32Array(4097);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / 2048 - 1) * 2, a = Math.abs(x), knee = 0.6;      // input is halved before this
    curve[i] = Math.sign(x) * (a < knee ? a : knee + 0.35 * Math.tanh((a - knee) / 0.35));
  }
  clip.curve = curve;
  clip.connect(ctx.destination);
  const trim = gain(0.5, clip);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12; comp.knee.value = 10; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18;
  comp.connect(trim);

  // --- the hall: decaying noise that darkens as it fades. Convolution is most of the engine's CPU
  // cost, so music and effects share one hall, cut where the tail is some 36 dB down.
  const sec = ctx.sampleRate, hallLen = Math.floor(sec * 2.9), ir = ctx.createBuffer(2, hallLen, sec);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c), r = rng(90 + c);
    let lp = 0;
    for (let i = 0; i < hallLen; i++) {
      const x = i / (sec * 3.8);
      lp += ((r() * 2 - 1) - lp) * (0.55 * (1 - x) ** 2 + 0.04);
      d[i] = lp * Math.exp(-5.5 * x) * Math.min(1, i / (0.012 * sec), (hallLen - i) / (0.5 * sec));
    }
  }
  const hall = ctx.createConvolver();
  hall.buffer = ir;
  hall.connect(gain(1.14, comp));

  // --- music path: volume -> pause filter -> pause level -> stinger duck. Built twice, for the
  // dry signal and for what the hall hears; `ride` moves the same control on both.
  const musicPath = to => {
    const duck = gain(1, to), pause = gain(1, duck), lp = ctx.createBiquadFilter(), vol = gain(1, lp);
    lp.type = 'lowpass'; lp.frequency.value = 18000; lp.Q.value = 0.3;
    lp.connect(pause);
    return { vol: vol.gain, lp: lp.frequency, pause: pause.gain, duck: duck.gain, in: vol };
  };
  const paths = [musicPath(comp), musicPath(hall)];
  const ride = (key, v, t, tau) => { for (const p of paths) p[key].setTargetAtTime(v, t, tau); };
  eng.music = gain(0.42, paths[0].in);
  eng.musicHall = gain(0.38, paths[1].in);

  // --- effects path: its own compressor, so a swarm squeezes itself and not the music
  const sfxComp = ctx.createDynamicsCompressor();
  sfxComp.threshold.value = -20; sfxComp.knee.value = 12; sfxComp.ratio.value = 6; sfxComp.attack.value = 0.007; sfxComp.release.value = 0.12;
  const sfxVol = gain(1, comp), sfxSend = gain(1, hall);
  sfxComp.connect(gain(0.5, sfxVol));
  // The fuller the water, the thinner each voice: less boom, less hiss, so that many stay a texture.
  const shelf = (type, f, to) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.gain.value = 0; n.connect(to); return n; };
  const hiss = shelf('highshelf', 5200, sfxComp), boom = shelf('lowshelf', 210, hiss);
  let density = 0;
  const crowd = gain(1, boom), dry = gain(1, crowd), wet = gain(1, crowd);
  const front = gain(1, sfxVol), frontWet = gain(1, front), alarm = gain(1, sfxVol), alarmWet = gain(1, alarm);
  const pass = (type, f, to) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = 0.6; n.connect(to); return n; };
  const lean = pass('highpass', 230, dry), leanWet = pass('highpass', 230, wet);      // for a blow that comes too soon after another
  const far = pass('lowpass', 1500, crowd); far.connect(gain(0.6, sfxSend));          // beyond the edge of the view: dull, and mostly hall
  for (const g of [wet, frontWet, alarmWet]) g.connect(gain(0.3, sfxSend));
  // Stepping aside. A short sound never ends the silence that a longer one asked for.
  const aside = params => { let low = 1, until = -1; return (t, to, end, fast, back) => { if (t < until) { to = Math.min(to, low); end = Math.max(end, until); } low = to; until = end; for (const p of params) { p.cancelScheduledValues(t); p.setTargetAtTime(to, t, fast); p.setTargetAtTime(1, end, back); } }; };
  const hushCrowd = aside([crowd.gain]), hushFront = aside([front.gain]), hushMusic = aside(paths.map(p => p.duck));

  // --- shared music sources
  const wave = h => ctx.createPeriodicWave(new Float32Array(h.length + 1), new Float32Array([0, ...h]), { disableNormalization: true });
  eng.bowWave = wave([1, 0.55, 0.42, 0.2, 0.2, 0.1, 0.09, 0.05, 0.05]);
  eng.leadWave = wave([1, 0.3, 0.2, 0.06, 0.05]);
  eng.bassWave = wave([1, 0.5, 0.2, 0.1, 0.04]);
  const air = new Canvas(3, 1, 7);
  for (let i = 0; i < air.n; i++) air.ch[0][i] = air.rnd() * 2 - 1;
  eng.air = air.toBuffer(ctx);
  eng.vibrato = ctx.createOscillator(); eng.vibrato.frequency.value = 4.3; eng.vibrato.start();
  eng.slow = ctx.createOscillator(); eng.slow.frequency.value = 0.07; eng.slow.start();
  eng.slower = ctx.createOscillator(); eng.slower.frequency.value = 0.019; eng.slower.start();

  // --- buffers, drawn on first use or by warm()
  const buffers = new Map();
  const cached = (key, draw) => { let b = buffers.get(key); if (!b) buffers.set(key, b = draw()); return b; };
  let seedN = 1;
  const draft = (name, k) => {
    const s = SFX[name];
    return Array.from({ length: s.vars || 1 }, (_, v) => {
      const c = new Canvas(s.dur, s.stereo ? 2 : 1, 1000 + seedN++);
      s.draw(c, v, k);
      return c;
    });
  };
  const sfxTakes = (name, k = 0) => cached(name + k, () => {
    return draft(name, k).map(c => c.render().air(SFX[name].air ?? 5).level(SFX[name].lvl, SFX[name].round).toBuffer(ctx));
  });
  const toneCanvas = (kind, base) => {
    const p = TONES[kind], d = p.d * 2 ** ((66 - base) / 24);          // low notes ring longer
    return new Canvas(p.dur, 1, 50 + base).tone({ f: hz(base), dur: p.dur, d, ...p.o });
  };
  const toneBuffer = (kind, base) => cached(kind + base, () => toneCanvas(kind, base).level(TONES[kind].lvl).toBuffer(ctx));
  const hitBuffer = name => cached('hit:' + name, () => {
    const d = HITS[name], c = new Canvas(d.dur, 1, 77);
    d.draw(c);
    return c.level(d.lvl).toBuffer(ctx);
  });

  const fire = (buffer, t, vol, rate, dest, pan = 0) => {
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buffer; src.playbackRate.value = rate; g.gain.value = vol;
    let p = null;
    src.connect(g);
    if (Math.abs(pan) > 0.02) { p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(dest); }
    else g.connect(dest);
    src.onended = () => { src.disconnect(); g.disconnect(); if (p) p.disconnect(); };
    src.start(t);
  };
  eng.tone = (kind, midi, t, vel, dest) => {
    const base = clamp(Math.round((midi - 60) / 8) * 8 + 60, 52, 92);
    fire(toneBuffer(kind, base), t, vel, 2 ** ((midi - base) / 12), dest);
    eng.note(t, kind, midi);
  };
  eng.hit = (name, t, vel, rate, dest) => { fire(hitBuffer(name), t, vel, rate, dest); eng.note(t, name, 0); };
  eng.note = (t, layer, midi) => { if (eng.log) eng.log.push([t, layer, midi, eng.deck && eng.deck.mood]); };

  // --- effects. Voices are counted by when they should end, not by onended: a suspended context
  // never fires onended, and a stuck counter would silence the game for good.
  const track = {};
  for (const n of Object.keys(SFX)) track[n] = { last: -1, ends: [], take: 0, gap: 0, missed: 0 };
  let ends = [], busyEnds = [], deep = -1, weight = 0, away = 0;     // away: how far beyond the view the sound that is being played lies
  const alive = (list, t) => { let k = 0; for (let i = 0; i < list.length; i++) if (list[i] > t) list[k++] = list[i]; list.length = k; return k; };

  // `name`, or `name:word+word:number`. Parsed once per spelling.
  const heard = new Map();
  const has = n => Object.prototype.hasOwnProperty.call(SFX, n);
  const parse = full => {
    let p = heard.get(full);
    if (p) return p;
    const [said, w = '', n = ''] = full.split(':'), base = Object.hasOwn(ALIAS, said) ? ALIAS[said] : said, words = w ? w.split('+') : [], own = base + '_' + words[0];
    p = { base, word: words[0] || '', words, n: num(parseFloat(n), 0), row: has(own) ? own : has(base) ? base : has(base + '_skin') ? base + '_skin' : null };
    if (p.row && SFX[p.row].pick) p.row = SFX[p.row].pick(p.n) || p.row;
    if (heard.size > 800) heard.clear();
    heard.set(full, p);
    return p;
  };
  // How many of one sound came close together: for runs that should climb.
  const runs = {};
  const inARow = (name, t, within) => { const r = runs[name] || (runs[name] = { n: 0, at: -9 }); r.n = t - r.at < within ? r.n + 1 : 0; r.at = t; return r.n; };
  const dance = (i, top) => (i <= top ? i : top - [0, 2, 1, 3, 2, 4, 1, 3][i % 8]);   // near the top, move about instead of droning
  const semis = n => 2 ** (n / 12);

  eng.playAt = (t, full, opts) => {
    if (typeof full !== 'string') return false;
    const { base, word, words, n, row } = parse(full);
    if (!row) return false;
    let vol = clamp(num(opts && opts.vol, 1), 0, 2), rate = clamp(num(opts && opts.pitch, 1), 0.25, 4);
    const pan = clamp(num(opts && opts.pan, 0), -1, 1), loud = Math.min(1, vol);
    away = clamp(num(opts && opts.far, (Math.abs(pan) - 0.72) / 0.28), 0, 1);     // 0.7 is the edge of the view
    if (base === 'eat') {                                // climbs the scale while pickups keep coming
      const i = dance(inARow('eat', t, 0.6), 12);
      rate *= semis(72 + penta(i) - 84);
      vol *= 1 - 0.02 * i;
    } else if (base === 'exchange') {                    // the number is how far the newcomer has come, 0 to 100
      const k = inARow('exchange', t, 0.35), u = n ? clamp(n / 100, 0, 1) : 1 - Math.abs(1 - (k % 28) / 14);
      rate *= semis(penta(Math.round(u * 10)));
      vol *= 0.6 + 0.5 * u;
    } else if (base === 'regrow') rate *= semis(penta(dance(inARow('regrow', t, 1.2), 7)));
    else if (base === 'sealstep') rate *= semis(penta(Math.round(clamp(n / 100, 0, 1) * 5)));
    else if ((base === 'gulp' || base === 'spill') && n) { rate *= clamp((14 / n) ** 0.35, 0.6, 1.35); vol *= clamp((n / 14) ** 0.25, 0.75, 1.3); }
    else if (base === 'pop' && n) { rate *= clamp((6 / n) ** 0.3, 0.6, 1.25); vol *= clamp((n / 6) ** 0.25, 0.85, 1.35); }
    if (n && (base === 'host' || base === 'divide' || base === 'regrow')) eng.body = n;
    if (!voice(t, row, vol, rate, pan)) return false;
    if (base === 'celllost') eng.body = Math.max(1, eng.body - 1);
    if (base === 'exchange' && n >= 38 && n < 60) voice(t, 'inhale', 1, 1, pan);
    if (SFX[row].then) SFX[row].then((part, dt = 0, v = 1, up = 0, side = 0) => voice(t + dt, part, v * loud, semis(up), clamp(pan + side, -1, 1)), word, n, words, base);
    return true;
  };

  const voice = (t, name, vol, rate, pan) => {
    if (!has(name) || vol < 0.004) return false;
    const s = SFX[name], tr = track[name];
    if (tr.last >= 0 && t - tr.last < tr.gap) { eng.stats.dropped++; tr.missed++; return false; }
    const total = alive(ends, t), full = total >= MAX_VOICES || (s.busy && alive(busyEnds, t) >= (s.small || MAX_BUSY));
    if (alive(tr.ends, t) >= s.max || (full && !s.must)) {
      eng.stats.dropped++;
      if (full && !s.must) eng.stats.lost[name] = (eng.stats.lost[name] || 0) + 1;
      return false;
    }
    if (s.tire) {
      const [factor, floor, back] = s.tire;
      tr.tired = tr.last < 0 ? 0 : (tr.tired + 1) * Math.exp((tr.last - t) / back);
      vol *= Math.max(floor, factor ** tr.tired);
    }
    const pent = eng.mood ? MOODS[eng.mood].pent : 0;
    if (s.key === 1) rate *= semis(pent);
    if (s.small && tr.missed) { const m = Math.min(1, Math.log2(1 + tr.missed) / 4); vol *= 1 + 0.35 * m; rate *= 1 - 0.16 * m; }   // it stands for all it left out: a heap is heavier than one
    if (s.jit) rate *= 1 + (eng.rnd() * 2 - 1) * s.jit;
    if (s.busy) vol /= Math.sqrt(1 + total / 10);       // a crowd is a texture, not a sum
    const fill = clamp(total / 16, 0, 1);
    if (Math.abs(fill - density) > 0.12) {
      density = fill;
      hiss.gain.setTargetAtTime(-11 * fill, t, 0.12); boom.gain.setTargetAtTime(-7 * fill, t, 0.12);
    }
    const own = s.key === 2 ? pent : 0, k = ready(name, own);
    if (k === null) { eng.stats.late[name] = (eng.stats.late[name] || 0) + 1; return false; }
    if (k !== own) rate *= semis(own - k);
    const takes = sfxTakes(name, k), buf = takes[tr.take++ % takes.length];
    const end = t + buf.duration / rate;
    tr.last = t; tr.missed = 0; tr.gap = s.gap.length ? s.gap[0] + (s.gap[1] - s.gap[0]) * eng.rnd() : s.gap; tr.ends.push(end); ends.push(end);
    if (s.busy) busyEnds.push(end);
    eng.stats.played++; eng.live = total + 1;
    if (eng.live > eng.stats.peak) eng.stats.peak = eng.live;
    if (s.front) {
      hushCrowd(t, s.dip ?? 0.3, t + s.front, 0.008, 0.25);
      if (s.alarm) hushFront(t, 0.4, t + s.front, 0.008, 0.2);
    }
    if (s.alarm) { eng.fear = Math.min(1, eng.dread(t) + s.alarm); eng.fearAt = t; }
    let to = s.alarm ? (s.wet ? alarmWet : alarm) : s.front ? (s.wet ? frontWet : front) : s.wet ? wet : dry;
    if (s.sub) { if (t - deep > 0.3 || s.sub > weight) { deep = t; weight = s.sub; } else if (!s.front) to = s.wet ? leanWet : lean; }
    if (away > 0.2 && !s.must && !s.front) { to = far; vol *= 1 - 0.4 * away; }
    if (eng.tap) eng.tap.push([t, name, vol, rate, buf, to === lean || to === leanWet]);
    fire(buf, t, vol, rate, to, pan);
    if (s.hush) for (const n of s.hush) track[n].last = t + 0.1;
    if (s.fall) {
      // Your death: the score drops in the same hard steps as the light, and stays down until the
      // next mood takes over (see run), or for six seconds at most.
      for (const p of paths) p.duck.cancelScheduledValues(t);
      for (const [n, v] of [[-14, 0.55], [14, 0.32], [30, 0.2], [50, 0.1], [90, 0.03]]) ride('duck', v, t + (14 + n) / 60, 0.012);
      ride('duck', 1, t + 6, 0.8);
      eng.fallen = t + 6;
    } else if (s.duck && t > eng.fallen) {
      hushMusic(t, s.duckTo || 0.5, t + s.duck, 0.05, 0.5);
    }
    return true;
  };

  // A drawn sound for the music itself: no limits, no effects bus. False when it is not ready yet.
  eng.part = (name, t, vol, rate, dest) => {
    if (ready(name, 0) === null) return false;
    const takes = sfxTakes(name);
    fire(takes[track[name].take++ % takes.length], t, vol, rate, dest);
    eng.note(t, name, 0);
    return true;
  };

  // --- music. `now` is the clock, `until` how far ahead to write.
  eng.run = (now, until) => {
    for (let i = eng.old.length - 1; i >= 0; i--) if (now > eng.old[i].dead) eng.old.splice(i, 1)[0].dispose();
    if (!eng.mood) return;
    let d = eng.deck;
    if (d && d.next < now - 0.05) {                      // fell behind (throttled timer, sleep):
      d.skip(Math.ceil((now + 0.02 - d.next) / d.dt));   // jump along the grid, never burst
    }
    if (!d || (d.mood !== eng.mood && now - d.start > 0.6)) {
      const m = MOODS[eng.mood], len = m.fast ? 1.1 : 2.6;
      // Hand over on the old mood's next beat.
      let at = now + 0.06;
      if (d) {
        at = d.next;
        while (d.step % 4 !== 0) { d.tick(); at = d.next; }
        d.fadeOut(Math.max(at, now), len);
        if (eng.fallen > now) {
          for (const p of paths) p.duck.cancelScheduledValues(at);
          ride('duck', 1, at + 0.5, 0.4);
          eng.fallen = 0;
        }
        eng.old.push(d);
      } else eng.level = Math.max(eng.target, m.floor);
      d = eng.deck = new Deck(eng, eng.mood, Math.max(at, now + 0.01), d ? len * 0.6 : 1.5);
    }
    while (d.next < until) {
      const tau = eng.target > eng.level ? 1.4 : 3.2;     // the band joins quickly, leaves slowly
      eng.level += (eng.target - eng.level) * (1 - Math.exp(-d.dt / tau));
      d.tick();
    }
  };

  eng.setMusic = (mood, intensity, body) => {              // body: how many cells you have. Without it the engine counts along with what it plays
    if (Number.isFinite(body)) eng.body = body; else if (mood === 'title' && eng.mood !== mood) eng.body = 1;
    if (mood !== eng.mood && Object.prototype.hasOwnProperty.call(MOODS, mood)) {
      eng.mood = mood;
      if (warmed) { prepareKey(); work(); }
    }
    if (intensity !== eng.target && Number.isFinite(intensity)) eng.target = clamp(intensity, 0, 1);
  };
  eng.setVolume = (m, s) => {
    const t = ctx.currentTime;
    ride('vol', clamp(num(m, 1), 0, 1) ** 1.5, t, 0.03);
    for (const g of [sfxVol, sfxSend]) g.gain.setTargetAtTime(clamp(num(s, 1), 0, 1) ** 1.5, t, 0.03);
  };
  eng.setPaused = p => {
    if (p === eng.paused) return;
    eng.paused = p;
    const t = ctx.currentTime;
    ride('lp', p ? 620 : 18000, t, p ? 0.12 : 0.3);
    ride('pause', p ? 0.55 : 1, t, 0.15);
  };

  // Draw every effect ahead of time, between frames, a little at a time: what a run needs first goes
  // first, seals wait for their stratum. In the live game nothing is ever drawn while a sound is asked
  // for: an effect that is not ready is skipped, and moves to the front of the line.
  eng.names = Object.keys(SFX);
  const FIRST = ['optics_dark', 'eat', 'exchange', 'host', 'harpoon', 'whip', 'swarm', 'hit', 'pop', 'dash', 'hurt', 'move', 'select', 'card', 'draft', 'divide', 'tier', 'inhale', 'answer', 'sig_sulfur', 'sig_cnido', 'sig_spiro', 'sig_bdello', 'sig_aerobe', 'celllost', 'gameover', 'dig', 'label', 'up1'];
  const queue = [];                                      // jobs: { id, steps }
  let later = null, busy = false, warmed = false;
  const step = () => { const j = queue[0]; j.steps.shift()(); if (!j.steps.length) queue.splice(queue.indexOf(j), 1); };
  const work = () => {
    if (!later) { while (queue.length) step(); return; }
    if (busy || !queue.length) return;
    busy = true;
    later(() => { busy = false; const t = performance.now(); do step(); while (queue.length && performance.now() - t < 3); work(); });
  };
  const prepare = (n, k) => {
    const id = n + k, s = SFX[n];
    if (buffers.has(id) || queue.some(j => j.id === id)) return;
    let takes;
    const steps = [() => {
      takes = draft(n, k);
      steps.push(...takes.flatMap(c => [...c.ops.splice(0), () => c.air(s.air ?? 5), () => c.level(s.lvl, s.round)]), () => { if (!buffers.has(id)) buffers.set(id, takes.map(c => c.toBuffer(ctx))); });
    }];
    const job = { id, steps, first: FIRST.includes(n) };
    if (!job.first) return queue.push(job);
    const at = queue.findIndex((j, i) => i > 0 && !j.first);        // behind the others that matter, never in front of the one being drawn
    if (at < 0) queue.push(job); else queue.splice(at, 0, job);
  };
  // Is it drawn? If not, and the game is live, have it drawn next and answer with what there is: the
  // same sound in another key, to be bent, or nothing.
  const ready = (n, k) => {
    if (!later || buffers.has(n + k)) return k;
    prepare(n, k);
    const i = queue.findIndex(j => j.id === n + k);
    if (i > 1) queue.splice(1, 0, queue.splice(i, 1)[0]);
    work();
    if (SFX[n].key === 2) for (let q = -5; q < 7; q++) if (buffers.has(n + q)) return q;
    return null;
  };
  eng.bytes = () => { let n = 0; for (const v of buffers.values()) for (const b of [v].flat()) n += b.length * b.numberOfChannels * 4; return n; };
  // Sounds drawn in key are prepared as soon as a mood is asked for, long before they are needed.
  // What only lives in strata you have left is let go.
  const prepareKey = () => { if (eng.mood && MOODS[eng.mood].light) for (const n of eng.names) if (SFX[n].mood && !SFX[n].mood.split(' ').includes(eng.mood)) buffers.delete(n + 0); if (eng.mood) for (const n of eng.names) if (SFX[n].key === 2) prepare(n, MOODS[eng.mood].pent); else if ((SFX[n].mood || '').split(' ').includes(eng.mood)) prepare(n, 0); };
  eng.warm = wait => {
    later = wait; warmed = true;
    prepareKey();
    for (const n of FIRST) if (SFX[n].key !== 2) prepare(n, 0);
    for (const n of eng.names) if (SFX[n].key !== 2 && !SFX[n].mood) prepare(n, 0);
    for (const n of Object.keys(HITS)) queue.push({ id: 'hit:' + n, steps: [() => hitBuffer(n)] });
    for (const k of Object.keys(TONES)) for (const b of [52, 60, 68, 76, 84, 92]) { const c = toneCanvas(k, b); queue.push({ id: k + b, steps: [...c.ops.splice(0), () => c.level(TONES[k].lvl), () => { if (!buffers.has(k + b)) buffers.set(k + b, c.toBuffer(ctx)); }] }); }
    work();
  };
  return eng;
}

// ---------------------------------------------------------------- what the game calls

let engine = null, broken = false;
const want = { mood: null, intensity: 0, music: 1, sfx: 1, paused: false };

function pump() {
  const { ctx } = engine;
  if (ctx.state !== 'running') return;
  // Hidden pages get one timer a second, so write further ahead there.
  const ahead = typeof document !== 'undefined' && document.hidden ? 1.6 : 0.28;
  engine.run(ctx.currentTime, ctx.currentTime + ahead);
}

export const audio = {
  get engine() { return engine; },       // for tools/sfx.mjs
  init() {
    if (broken) return;
    if (!engine) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return;
      try {
        engine = createEngine(new AC({ latencyHint: 'interactive' }), { seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0 });
        engine.setVolume(want.music, want.sfx);
        engine.setPaused(want.paused);
        if (want.mood) engine.setMusic(want.mood, want.intensity, want.body);
        engine.warm(fn => setTimeout(fn, 4));
        setInterval(pump, 60);
        if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => engine && pump());
      } catch (e) {
        broken = true; engine = null;      // no sound is better than no game
        console.warn('audio unavailable:', e);
        return;
      }
    }
    if (engine.ctx.state !== 'running') { const p = engine.ctx.resume(); if (p && p.catch) p.catch(() => {}); }
  },
  play(name, opts) {
    if (engine) engine.playAt(engine.ctx.currentTime, name, opts);
  },
  setMusic(mood, intensity, body) {
    if (mood === want.mood && intensity === want.intensity && body === want.body) return;
    want.mood = mood; want.intensity = intensity; want.body = body;
    if (engine) engine.setMusic(mood, intensity, body);
  },
  setVolume(music, sfx) {
    if (music === want.music && sfx === want.sfx) return;
    want.music = music; want.sfx = sfx;
    if (engine) engine.setVolume(music, sfx);
  },
  setPaused(p) {
    p = !!p;
    if (p === want.paused) return;
    want.paused = p;
    if (engine) engine.setPaused(p);
  },
};
