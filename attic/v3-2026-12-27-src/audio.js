// SYMBIOSIS audio: everything is synthesised at runtime with WebAudio, no files.
//
//   sound effects  Drawn once into AudioBuffers with plain JS maths, then replayed. A voice in
//                  the thick of a swarm costs two or three nodes. Tonal effects are drawn in C
//                  major pentatonic and transposed into the key of the current music.
//   music          Each mood is a table (key, tempo, chords, lines, loops). A Deck turns that
//                  table into notes, a sixteenth at a time, ahead of the AudioContext clock.
//   master         sfx + music -> compressor -> soft clipper. The clipper's curve ends at 0.95,
//                  so the output cannot reach full scale whatever happens on screen.
//
// createEngine(ctx) takes any BaseAudioContext, so tests can render it offline. `audio`, the
// object the game uses, wraps one engine around a live context.

const SR = 44100;             // rate of the pre-drawn buffers; the context resamples them
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const num = (v, d) => (Number.isFinite(v) ? v : d);
const hz = m => 440 * 2 ** ((m - 69) / 12);
const db = d => 10 ** (d / 20);
const ramp = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mod = (a, n) => ((a % n) + n) % n;

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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

  tone(o) { this.ops.push(() => this._tone(o)); return this; }
  noise(o) { this.ops.push(() => this._noise(o)); return this; }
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
    let p = 0, mph = 0;
    for (let i = 0; i < len; i++) {
      const tt = i / SR;
      let fr = k ? f * Math.exp(k * Math.min(1, tt / sl)) : f;
      if (vib) fr *= 1 + vib * Math.sin(TAU * vibHz * tt) * Math.min(1, tt / 0.25);
      if (fm) { mph += TAU * fr * fmR / SR; fr *= 1 + fm * Math.sin(mph) * Math.exp(-tt / fmD); }
      phase[i] = p += TAU * fr / SR;
    }
    const out = new Float32Array(len);
    for (const [ratio, level, ds] of h) {
      if (Math.max(f, f2) * ratio > SR * 0.42) continue;
      const e = this._env(len, a, hold, d * ds);
      for (let i = 0; i < len; i++) if (e[i] !== 0) out[i] += Math.sin(phase[i] * ratio) * level * e[i];
    }
    if (am) for (let i = 0; i < len; i++) out[i] *= 1 - am * (0.5 + 0.5 * Math.sin(TAU * amHz * i / SR));
    this._add(s0, out, amp, pan);
  }

  // Filtered noise (zero-delay state variable filter, stable at any cutoff used here).
  _noise({ t = 0, f = 1000, f2 = f, q = 0.8, type = 'bp', dur = 0.1, a = 0.002, hold = 0, d = 0.04,
    amp = 1, pan = 0, am = 0, amHz = 20 }) {
    const s0 = Math.floor(t * SR), len = Math.min(Math.floor(dur * SR), this.n - s0);
    if (len <= 0) return;
    const out = new Float32Array(len), e = this._env(len, a, hold, d);
    const k = 1 / q, lr = Math.log(f2 / f);
    let g = 0, a1 = 0, a2 = 0, a3 = 0, z1 = 0, z2 = 0;
    for (let i = 0; i < len; i++) {
      if ((i & 31) === 0) {
        g = Math.tan(Math.PI * Math.min(f * Math.exp(lr * i / len), SR * 0.4) / SR);
        a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
      }
      const x = this.rnd() * 2 - 1, v3 = x - z2;
      const v1 = a1 * z1 + a2 * v3, v2 = z2 + a2 * z1 + a3 * v3;
      z1 = 2 * v1 - z1; z2 = 2 * v2 - z2;
      out[i] = (type === 'lp' ? v2 : type === 'hp' ? x - k * v1 - v2 : v1 * k) * e[i];
    }
    if (am) for (let i = 0; i < len; i++) out[i] *= 1 - am * (0.5 + 0.5 * Math.sin(TAU * amHz * i / SR));
    this._add(s0, out, amp, pan);
  }

  // Scale so the loudest 50 ms window sits at `level` dBFS RMS; peaks stay under 0.9.
  level(level) {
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
    const g = Math.min(db(level) / Math.sqrt(best / w || 1), 0.9 / (peak || 1));
    for (const c of this.ch) for (let i = 0; i < this.n; i++) c[i] *= g;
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
const BOWED = [[1, 1, 1], [2, 0.42, 1], [3, 0.3, 1], [4, 0.12, 1], [5, 0.09, 1], [7, 0.04, 1]];
const DEEP = [[1, 1, 1], [2, 0.9, 1], [3, 0.6, 0.9], [4, 0.36, 0.8], [5, 0.2, 0.7], [6, 0.1, 0.6]];
const SHELL = [[1, 1, 1], [2.42, 0.5, 0.5], [4.1, 0.28, 0.3], [6.7, 0.12, 0.15]];

// ---------------------------------------------------------------- sound effects
// gap: least seconds between two starts. max: voices of this name at once. lvl: loudness (dB RMS).
// key: follow the music's key. 1 resamples, which also stretches time; 2 draws the sound afresh in
//   that key, for sounds that must land on a picture. Offsets written x / 60 are game ticks.
// tire: [factor, floor, seconds] each repeat plays softer, down to the floor, and recovers.
// hush: sounds this one covers for a moment.
// front: skips the crowd's compressor, and the crowd drops back for this many seconds.
// wet: feed the reverb. vars: takes to alternate. jit: random pitch.
// duck: seconds the music steps back. busy: may fire hundreds of times a second.

const SFX = {
  // --- heard in swarms: short, dry, mostly under 3 kHz
  eat: { busy: 1, gap: 0.042, max: 6, lvl: -31, dur: 0.13, vars: 2, key: 1, wet: 1,
    draw: (c, v) => c.tone({ f: hz(84), dur: 0.125, a: 0.002, d: 0.024, h: [[1, 1, 1], [2, 0.12, 0.4]] })
      .noise({ type: 'lp', f: 1500 + v * 500, f2: 500, q: 2, dur: 0.03, d: 0.007, amp: 0.7 }) },
  hit: { busy: 1, gap: 0.05, max: 3, lvl: -29, dur: 0.08, vars: 3, jit: 0.14,
    draw: (c, v) => c.tone({ f: 290 + v * 25, f2: 140, slide: 0.025, dur: 0.075, a: 0.001, d: 0.016 })
      .noise({ type: 'lp', f: 1200, dur: 0.03, d: 0.007, amp: 0.6 }) },
  pop: { busy: 1, gap: 0.045, max: 4, lvl: -26, dur: 0.16, vars: 4, jit: 0.12,
    draw: (c, v) => {                                    // the membrane gives, the contents scatter
      c.noise({ f: 1500 + v * 120, f2: 420, q: 1.4, dur: 0.07, a: 0.001, d: 0.013 });
      c.tone({ f: 430 + v * 35, f2: 150, slide: 0.05, dur: 0.1, a: 0.001, d: 0.022, amp: 0.7 });
      for (let i = 0; i < 3; i++) c.noise({ t: 0.03 + i * 0.022 + c.rnd() * 0.012, f: 900 + c.rnd() * 1300, q: 5, dur: 0.02, d: 0.004, amp: 0.7 });
    } },
  harpoon: { busy: 1, gap: 0.07, max: 3, lvl: -28, dur: 0.13, vars: 2, jit: 0.08,
    draw: (c, v) => c.noise({ f: 800, f2: 2700, q: 2, dur: 0.035, a: 0.012, d: 0.012 })
      .tone({ t: 0.032, f: 250 + v * 20, f2: 150, slide: 0.03, dur: 0.09, a: 0.001, d: 0.02, h: SHELL }) },
  whip: { busy: 1, gap: 0.08, max: 3, lvl: -29, dur: 0.18, vars: 3, jit: 0.1,
    draw: (c, v) => c.noise({ f: 480, f2: 1500 + v * 150, q: 1.5, dur: 0.17, a: 0.05, d: 0.032, am: 0.7, amHz: 38 + v * 6 })
      .tone({ f: 150, f2: 230, dur: 0.13, a: 0.03, d: 0.03, amp: 0.35 }) },
  toxin: { busy: 1, gap: 0.08, max: 3, lvl: -30, dur: 0.24, vars: 3, jit: 0.1,
    draw: (c, v) => c.noise({ f: 1900 + v * 200, f2: 900, q: 1, dur: 0.23, a: 0.02, d: 0.05, am: 0.9, amHz: 55 + v * 9 })
      .tone({ f: 311, f2: 294, dur: 0.2, a: 0.015, d: 0.05, amp: 0.3 }).tone({ f: 330, f2: 300, dur: 0.2, a: 0.015, d: 0.05, amp: 0.3 }) },
  dig: { busy: 1, gap: 0.055, max: 4, lvl: -32, dur: 0.15, vars: 4, jit: 0.12,
    draw: c => { for (let i = 0; i < 8; i++) c.noise({ t: i * 0.013 + c.rnd() * 0.01, f: 420 + c.rnd() * 1300, q: 3, dur: 0.028, a: 0.001, d: 0.005 + c.rnd() * 0.004, amp: 0.5 + c.rnd() * 0.5 }); } },
  phage: { busy: 1, gap: 0.045, max: 3, lvl: -34, dur: 0.05, vars: 3, jit: 0.1,
    draw: (c, v) => c.tone({ f: 2500 + v * 180, f2: 2200, dur: 0.045, a: 0.0008, d: 0.006 })
      .noise({ type: 'hp', f: 3000, dur: 0.012, a: 0.0008, d: 0.002, amp: 0.25 }) },
  exchange: { busy: 1, gap: 0.06, max: 3, lvl: -32, dur: 0.11, vars: 2, key: 1,
    draw: (c, v) => c.tone({ f: hz(v ? 67 : 72), dur: 0.05, a: 0.002, d: 0.011 }).tone({ t: 0.042, f: hz(v ? 74 : 67), dur: 0.06, a: 0.002, d: 0.014, amp: 0.8 }) },
  swarm: { busy: 1, gap: 0.09, max: 3, lvl: -30, dur: 0.26, vars: 3, jit: 0.12,
    draw: (c, v) => c.noise({ f: 640 + v * 90, f2: 900, q: 2.4, dur: 0.25, a: 0.06, d: 0.05, am: 0.9, amHz: 31 + v * 7 })
      .tone({ f: 116 + v * 6, dur: 0.24, a: 0.05, d: 0.05, amp: 0.35, h: DEEP, am: 0.7, amHz: 27 + v * 5 }) },

  // --- the instrument: menus and annotations
  move: { gap: 0.03, max: 2, lvl: -30, dur: 0.05, jit: 0.03,
    draw: c => c.tone({ f: 880, f2: 760, dur: 0.045, a: 0.0008, d: 0.007 }).noise({ f: 2200, dur: 0.01, d: 0.002, amp: 0.4 }) },
  select: { gap: 0.05, max: 2, lvl: -26, dur: 0.6, key: 1, wet: 1,
    draw: c => c.tone({ f: hz(60), dur: 0.5, a: 0.002, d: 0.1, fm: 2, fmR: 2, fmD: 0.03 }).tone({ t: 0.05, f: hz(67), dur: 0.55, a: 0.003, d: 0.13, amp: 0.7, h: GLASS }) },
  card: { gap: 0.05, max: 3, lvl: -27, dur: 0.5, key: 1, wet: 1,
    draw: c => c.noise({ f: 1500, f2: 2600, q: 0.9, dur: 0.07, a: 0.025, d: 0.012, amp: 0.6 })
      .noise({ t: 0.055, f: 1900, q: 3, dur: 0.012, d: 0.003, amp: 1 })
      .tone({ t: 0.055, f: hz(67), dur: 0.42, a: 0.002, d: 0.09, h: GLASS, amp: 0.7 }) },
  label: { gap: 0.03, max: 3, lvl: -28, dur: 0.07, vars: 3, jit: 0.06,
    draw: (c, v) => c.noise({ f: 1700 + v * 160, q: 3, dur: 0.014, a: 0.0008, d: 0.003 })
      .tone({ f: 340, f2: 280, dur: 0.03, a: 0.001, d: 0.006, amp: 0.5 })
      .noise({ t: 0.026, f: 1100, q: 3, dur: 0.02, a: 0.0008, d: 0.004, amp: 0.45 }) },

  // --- the body
  hurt: { gap: 0.12, max: 2, lvl: -22, dur: 0.5, jit: 0.03,
    draw: c => c.tone({ f: 170, f2: 74, slide: 0.08, dur: 0.3, a: 0.001, d: 0.06, h: DEEP })
      .tone({ f: 233, f2: 220, dur: 0.45, a: 0.006, d: 0.1, amp: 0.5, fm: 1.6, fmR: 1.41, fmD: 0.08 })
      .tone({ f: 247, f2: 220, dur: 0.45, a: 0.006, d: 0.1, amp: 0.4 })
      .noise({ type: 'lp', f: 1100, f2: 300, dur: 0.14, d: 0.03, amp: 0.8 }) },
  celllost: { gap: 0.2, max: 2, lvl: -21, dur: 1.5, wet: 1, stereo: 1, duck: 0.7,
    draw: c => {
      for (let i = 0; i < 9; i++) c.noise({ t: i * 0.024, f: 1500 - i * 120, q: 2.5, dur: 0.05, d: 0.01, amp: 1 - i * 0.07, pan: Math.sin(i * 2) * 0.5 });
      c.tone({ f: 208, f2: 69, slide: 0.8, dur: 1.4, a: 0.01, d: 0.3, h: BOWED, pan: -0.3 });
      c.tone({ f: 220, f2: 69.6, slide: 0.95, dur: 1.4, a: 0.01, d: 0.3, h: BOWED, amp: 0.8, pan: 0.3 });
    } },
  dash: { gap: 0.08, max: 2, lvl: -27, dur: 0.34, jit: 0.06,
    draw: c => c.noise({ f: 320, f2: 1250, q: 1.1, dur: 0.32, a: 0.05, d: 0.06 })
      .tone({ f: 82, f2: 130, slide: 0.12, dur: 0.28, a: 0.02, d: 0.06, amp: 0.7, h: DEEP }) },
  nodash: { gap: 0.16, max: 1, lvl: -34, dur: 0.09, vars: 2, jit: 0.04, tire: [0.8, 0.4, 5],
    draw: (c, v) => c.tone({ f: 196 + v * 9, f2: 168, slide: 0.03, dur: 0.085, a: 0.002, d: 0.015, h: [[1, 1, 1], [2.42, 0.2, 0.4]] })
      .noise({ type: 'lp', f: 520, dur: 0.03, d: 0.006, amp: 0.5 }) },
  dashready: { gap: 0.4, max: 1, lvl: -38, dur: 0.14, vars: 2, jit: 0.03, tire: [0.8, 0.4, 14],
    draw: (c, v) => c.noise({ f: 620 + v * 40, f2: 880, q: 2.2, dur: 0.13, a: 0.03, d: 0.022 })
      .tone({ t: 0.02, f: 440, dur: 0.1, a: 0.012, d: 0.02, amp: 0.4 }) },
  low: { gap: 1, max: 1, lvl: -28, dur: 0.75, tire: [0.7, 0.4, 30],
    draw: c => c.tone({ f: 156, f2: 104, slide: 0.45, dur: 0.7, a: 0.02, hold: 0.12, d: 0.12, h: DEEP, am: 0.5, amHz: 11 })
      .noise({ type: 'lp', f: 480, f2: 160, dur: 0.6, a: 0.03, d: 0.13, amp: 0.4 }) },
  shock: { gap: 0.2, max: 2, lvl: -26, dur: 0.5, key: 1,
    draw: c => {                                         // a held pair, one voice cut away, the other left out of tune
      c.tone({ f: hz(55), dur: 0.16, a: 0.004, hold: 1, h: BOWED, amp: 0.8 });
      c.tone({ f: hz(62), f2: hz(60.6), slide: 0.4, dur: 0.48, a: 0.004, hold: 0.16, d: 0.07, h: BOWED, amp: 0.7 });
      c.noise({ t: 0.15, f: 900, q: 2, dur: 0.03, a: 0.0008, d: 0.006, amp: 1.2 });
    } },
  ignite: { gap: 0.3, max: 1, lvl: -14, dur: 1.9, stereo: 1, duck: 0.35, front: 0.3, hush: ['hurt'],
    draw: c => {                                         // one dry blow, a hole, then sulfur raining out
      c.noise({ type: 'hp', f: 1400, dur: 0.02, a: 0.0004, d: 0.003, amp: 1.1 });
      c.noise({ type: 'lp', f: 4200, f2: 260, q: 0.9, dur: 0.16, a: 0.0006, d: 0.034, amp: 1.7, pan: -0.2 });
      c.noise({ type: 'lp', f: 3800, f2: 220, q: 0.9, dur: 0.16, a: 0.0006, d: 0.034, amp: 1.7, pan: 0.2 });
      c.tone({ f: 190, f2: 44, slide: 0.07, dur: 0.34, a: 0.0008, d: 0.07, h: DEEP, amp: 1.5 });
      for (let i = 0; i < 34; i++) {
        const u = i / 34, t = 0.3 + 1.45 * u ** 1.5 + c.rnd() * 0.03;
        c.noise({ t, f: 700 + c.rnd() * 1900 * (1 - 0.5 * u), q: 5, dur: 0.022, a: 0.0006, d: 0.003 + c.rnd() * 0.004, amp: (0.75 - 0.6 * u) * (0.4 + 0.6 * c.rnd()), pan: c.rnd() * 1.6 - 0.8 });
      }
    } },
  secrete: { gap: 0.12, max: 2, lvl: -27, dur: 0.6, vars: 2, jit: 0.08,
    draw: (c, v) => c.noise({ type: 'lp', f: 300, f2: 1100, q: 3.5, dur: 0.55, a: 0.1, hold: 0.1, d: 0.09, am: 0.85, amHz: 12 + v * 3 })
      .tone({ f: 98, f2: 131, dur: 0.5, a: 0.08, hold: 0.1, d: 0.08, amp: 0.4, h: DEEP }) },
  cyst: { gap: 0.2, max: 2, lvl: -23, dur: 1.3, key: 1, wet: 1, stereo: 1,
    draw: c => {                                         // a wall closing, plate by plate
      for (let i = 0; i < 6; i++) c.tone({ t: i * 0.05, f: 520 - i * 48, dur: 0.12, a: 0.001, d: 0.018, h: SHELL, amp: 0.5 + i * 0.08, pan: i % 2 ? 0.5 : -0.5 });
      c.tone({ t: 0.3, f: hz(43), dur: 0.95, a: 0.002, d: 0.2, h: SHELL });
      c.noise({ t: 0.3, type: 'lp', f: 700, f2: 200, dur: 0.2, d: 0.045, amp: 0.8 });
    } },

  // --- symbiosis: beating pairs that come to rest
  host: { gap: 0.2, max: 2, lvl: -23, dur: 2.8, key: 1, wet: 1, stereo: 1, duck: 1,
    draw: c => {                                         // the newcomer is a semitone sharp, then finds the fifth
      c.tone({ f: hz(48), dur: 2.7, a: 0.05, hold: 1.1, d: 0.4, h: BOWED, amp: 0.8, pan: -0.4 });
      c.tone({ f: hz(55), dur: 2.7, a: 0.1, hold: 1.1, d: 0.4, amp: 0.35, pan: -0.4 });
      c.tone({ t: 0.12, f: hz(56.3), f2: hz(55), slide: 0.75, dur: 2.5, a: 0.06, hold: 1, d: 0.4, h: BOWED, pan: 0.4 });
      c.tone({ t: 0.88, f: hz(67), dur: 1.9, a: 0.004, d: 0.45, h: GLASS, amp: 0.5 });
      c.tone({ t: 0.88, f: hz(36), dur: 1.6, a: 0.01, d: 0.4, h: DEEP, amp: 0.4 });
    } },
  draft: { gap: 0.3, max: 1, lvl: -25, dur: 1.5, key: 1, wet: 1, stereo: 1, duck: 0.6,
    draw: c => {                                         // held breath: the cell is ready to divide
      c.tone({ f: hz(48), dur: 1.4, a: 0.14, hold: 0.3, d: 0.24, h: BOWED, pan: -0.15 });
      c.tone({ f: hz(48.12), dur: 1.4, a: 0.14, hold: 0.3, d: 0.24, h: BOWED, pan: 0.15 });
      c.tone({ t: 0.1, f: hz(67), dur: 1.2, a: 0.004, d: 0.26, h: GLASS, amp: 0.45 });
    } },
  divide: { gap: 0.2, max: 2, lvl: -22, dur: 1.8, key: 2, wet: 1, stereo: 1, duck: 0.5,
    draw: (c, v, k) => {                                 // stretch, pinch, and the snap on tick 22
      const at = 22 / 60, o = { t: at, dur: 1.35, a: 0.003, hold: 0.1, d: 0.26, h: BOWED, amp: 0.55 };
      c.noise({ f: 260, f2: 1500, q: 4, dur: at, a: at * 0.9, d: 0.02, amp: 0.7, am: 0.8, amHz: 24 });
      c.tone({ f: hz(48 + k), f2: hz(53 + k), slide: at, dur: at, a: at * 0.8, d: 0.02, h: BOWED, amp: 0.35 });
      c.noise({ t: at, f: 1700, f2: 500, q: 1.2, dur: 0.05, a: 0.0006, d: 0.009, amp: 2.6 });
      c.tone({ t: at, f: 210, f2: 70, slide: 0.05, dur: 0.22, a: 0.001, d: 0.05, h: DEEP, amp: 0.9 });
      c.tone({ ...o, f: hz(55 + k), f2: hz(48 + k), slide: 0.14, pan: -0.75 });
      c.tone({ ...o, f: hz(55 + k), f2: hz(62 + k), slide: 0.14, pan: 0.75 });
    } },
  chain: { gap: 0.3, max: 2, lvl: -28, dur: 0.8, key: 2, wet: 1, stereo: 1, tire: [0.8, 0.5, 25],
    draw: (c, v, k) => {                                 // giver, then taker, when the packet lands
      c.tone({ f: hz(62 + k), dur: 0.3, a: 0.003, d: 0.06, fm: 1.4, fmR: 2, fmD: 0.04, amp: 0.7, pan: -0.35 });
      c.tone({ t: 17 / 60, f: hz(67 + k), dur: 0.5, a: 0.003, d: 0.1, h: GLASS, pan: 0.35 });
    } },
  chainslow: { gap: 1, max: 1, lvl: -23, dur: 2.4, key: 2, wet: 1, stereo: 1, duck: 1.2,
    draw: (c, v, k) => {                                 // the first of a run, at a third of the speed
      const at = 51 / 60;
      c.tone({ f: hz(62 + k), dur: at + 0.3, a: 0.004, d: 0.24, fm: 1.4, fmR: 2, fmD: 0.08, amp: 0.8, pan: -0.4 });
      c.noise({ f: 700, f2: 1300, q: 5, dur: at, a: at * 0.85, d: 0.02, amp: 0.3, am: 0.9, amHz: 20 });
      c.tone({ t: at, f: hz(67 + k), dur: 1.5, a: 0.003, d: 0.32, h: GLASS, pan: 0.4 });
      c.tone({ t: at, f: hz(43 + k), dur: 1.2, a: 0.006, d: 0.24, h: DEEP, amp: 0.45 });
    } },
  syntrophy: { gap: 0.3, max: 1, lvl: -22, dur: 4.0, key: 1, wet: 1, stereo: 1, duck: 2.2,
    draw: c => {                                         // three pulses against four, until they share one
      for (let i = 0; i < 4; i++) c.tone({ t: i * 0.36, f: hz(60), dur: 0.5, a: 0.004, d: 0.09, fm: 1.6, fmR: 2, fmD: 0.05, amp: 0.7, pan: -0.6 });
      for (let i = 0; i < 5; i++) c.tone({ t: i * 0.27 + 0.09 * (1 - i / 5), f: hz(67 + 0.6 * (1 - i / 5)), dur: 0.4, a: 0.004, d: 0.08, fm: 1.6, fmR: 2, fmD: 0.05, amp: 0.6, pan: 0.6 });
      c.tone({ t: 0.3, f: hz(48) * 0.97, f2: hz(48), slide: 1.1, dur: 3.5, a: 0.9, hold: 0.7, d: 0.5, h: BOWED, amp: 0.6, pan: -0.4 });
      c.tone({ t: 0.3, f: hz(55) * 1.03, f2: hz(55), slide: 1.1, dur: 3.5, a: 0.9, hold: 0.7, d: 0.5, h: BOWED, amp: 0.6, pan: 0.4 });
      [48, 60, 67, 74, 79].forEach((m, i) => c.tone({ t: 1.44, f: hz(m), dur: 2.4, a: 0.003, d: 0.55, h: GLASS, amp: 0.42 - i * 0.05, pan: (i - 2) * 0.3 }));
    } },
  flash: { gap: 0.25, max: 2, lvl: -22, dur: 2.4, key: 1, wet: 1, stereo: 1, duck: 0.6,
    draw: c => {                                         // light passing through a colony, cell to cell
      [55, 62, 67, 69, 74, 79].forEach((m, i) => c.tone({ t: i * 0.035, f: hz(m), dur: 2.1, a: 0.12, hold: 0.05, d: 0.34, h: GLASS, amp: 0.6 - i * 0.06, pan: (i % 2 ? 1 : -1) * i * 0.14 }));
      c.noise({ f: 700, f2: 2600, q: 1.2, dur: 0.7, a: 0.16, d: 0.1, amp: 0.22 });
      c.tone({ f: hz(36), dur: 1.2, a: 0.08, d: 0.22, h: DEEP, amp: 0.5 });
    } },

  // --- the world
  event: { gap: 0.5, max: 1, lvl: -28, dur: 1.4, key: 1, wet: 1, stereo: 1,
    draw: c => {                                         // something has shifted, further down the water
      c.noise({ type: 'lp', f: 260, f2: 900, q: 1.2, dur: 1.2, a: 0.5, hold: 0.05, d: 0.16, amp: 0.9, pan: -0.45 });
      c.noise({ type: 'lp', f: 320, f2: 760, q: 1.2, dur: 1.2, a: 0.58, hold: 0.05, d: 0.16, amp: 0.9, pan: 0.45 });
      [48, 55].forEach((m, i) => c.tone({ f: hz(m) * 0.99, f2: hz(m), slide: 0.5, dur: 1.25, a: 0.5, hold: 0.05, d: 0.18, amp: 0.3, h: BOWED, pan: i ? 0.4 : -0.4 }));
      c.tone({ t: 0.46, f: hz(74), dur: 0.9, a: 0.012, d: 0.24, h: GLASS, amp: 0.42, pan: 0.15 });
    } },
  gate: { gap: 0.5, max: 1, lvl: -20, dur: 3.6, key: 1, wet: 1, stereo: 1, duck: 2,
    draw: c => {
      c.noise({ type: 'lp', f: 130, f2: 480, q: 1.4, dur: 2.6, a: 0.5, hold: 0.9, d: 0.3, am: 0.4, amHz: 9 });
      for (let i = 0; i < 9; i++) c.noise({ t: 0.15 + i * 0.15, f: 460 + i * 90, q: 6, dur: 0.05, d: 0.01, amp: 0.7, pan: Math.sin(i * 1.9) * 0.6 });
      [36, 43, 55, 62, 67].forEach((m, i) => c.tone({ t: 0.25 + i * 0.3, f: hz(m), dur: 3.3 - i * 0.3, a: 0.35, hold: 0.6, d: 0.42, h: BOWED, amp: 0.7 - i * 0.09, pan: (i - 2) * 0.3 }));
    } },
  ascend: { gap: 1, max: 1, lvl: -17, dur: 5.6, key: 1, wet: 1, stereo: 1, duck: 4,
    draw: c => {
      // The objective turns: one low unison fans out into the whole range, then snaps into focus.
      const goal = [36, 43, 48, 55, 62, 67, 74, 79];
      goal.forEach((m, i) => c.tone({ f: hz(36 + i * 0.06), f2: hz(m), slide: 2.7, dur: 5.5, a: 2.4, hold: 1, d: 0.6, h: i < 4 ? BOWED : GLASS, amp: 0.55 - i * 0.045, pan: (i % 2 ? 1 : -1) * i * 0.11 }));
      c.noise({ f: 180, f2: 2800, q: 1, dur: 2.8, a: 2.5, d: 0.05, amp: 0.6, pan: -0.4 });
      c.noise({ f: 200, f2: 2500, q: 1, dur: 2.8, a: 2.5, d: 0.05, amp: 0.6, pan: 0.4 });
      for (let i = 0; i < 16; i++) c.noise({ t: 2.7 * (1 - (1 - i / 16) ** 1.7), f: 1600, q: 4, dur: 0.012, a: 0.0008, d: 0.003, amp: 0.5, pan: i % 2 ? 0.6 : -0.6 });
      c.tone({ t: 2.7, f: hz(36), dur: 2.6, a: 0.004, d: 0.6, h: DEEP, amp: 0.9 });
      [60, 67, 74, 79, 86].forEach((m, i) => c.tone({ t: 2.7 + i * 0.015, f: hz(m), dur: 2.8, a: 0.003, d: 0.7, h: GLASS, amp: 0.36 - i * 0.03, pan: (i - 2) * 0.35 }));
    } },
  tide: { gap: 1, max: 1, lvl: -20, dur: 4.2, key: 1, wet: 1, stereo: 1, duck: 2.4,
    draw: c => {                                         // voiced with harmonics so laptop speakers carry it
      [[0, 45, 1.7], [1.5, 44, 2.6]].forEach(([t, m, dur]) => {
        c.tone({ t, f: hz(m) * 0.965, f2: hz(m), slide: 0.4, dur, a: 0.35, hold: dur * 0.3, d: dur * 0.17, h: DEEP, pan: -0.3 });
        c.tone({ t, f: hz(m) * 0.985, f2: hz(m) * 1.012, slide: 0.6, dur, a: 0.4, hold: dur * 0.3, d: dur * 0.17, h: DEEP, amp: 0.7, pan: 0.3 });
      });
      c.noise({ type: 'lp', f: 160, f2: 520, q: 1.5, dur: 4, a: 2, hold: 0.6, d: 0.4, amp: 0.8, am: 0.5, amHz: 7 });
      c.noise({ f: 1700, f2: 2400, q: 3, dur: 4, a: 2.4, hold: 0.3, d: 0.4, amp: 0.14, am: 0.95, amHz: 33 });
    } },
  bossroar: { gap: 0.6, max: 1, lvl: -18, dur: 2.4, wet: 1, stereo: 1, duck: 1.4,
    draw: c => {
      c.tone({ f: 62, f2: 88, slide: 0.5, dur: 2.3, a: 0.12, hold: 0.6, d: 0.36, h: DEEP, am: 0.6, amHz: 19, pan: -0.25 });
      c.tone({ f: 66, f2: 83, slide: 0.7, dur: 2.3, a: 0.16, hold: 0.55, d: 0.34, h: DEEP, am: 0.55, amHz: 23, pan: 0.25 });
      c.noise({ f: 260, f2: 540, q: 2, dur: 2, a: 0.14, hold: 0.5, d: 0.28, amp: 1, am: 0.75, amHz: 21 });
      c.tone({ f: 311, f2: 233, dur: 1.8, a: 0.2, hold: 0.3, d: 0.25, amp: 0.25, fm: 2.4, fmR: 1.41, fmD: 0.9 });
    } },
  bosshit: { gap: 0.07, max: 3, lvl: -23, dur: 0.26, vars: 2, jit: 0.08,
    draw: (c, v) => c.tone({ f: 200 + v * 18, f2: 82, slide: 0.07, dur: 0.25, a: 0.001, d: 0.05, h: SHELL })
      .noise({ type: 'lp', f: 1500, f2: 400, dur: 0.09, d: 0.02, amp: 0.8 }) },
  // Both deaths start under a 16-tick hit-stop; the body only comes apart after it. No pitch centre,
  // because the music changes key underneath them.
  wormdead: { gap: 1, max: 1, lvl: -17, dur: 3.3, stereo: 1, duck: 2.2, front: 1.7,
    draw: c => {
      const at = k => (16 + k) / 60, head = at(72);
      c.tone({ f: 170, f2: 52, slide: 0.12, dur: 0.4, a: 0.001, d: 0.08, h: DEEP, amp: 1.2 });
      c.noise({ type: 'lp', f: 2200, f2: 300, dur: 0.2, a: 0.001, d: 0.04, amp: 1 });
      for (let i = 0; i < 33; i++) {                     // 34 segments, tail first, two ticks apart
        const u = i / 33, t = at(6 + i * 2), hard = i % 3 === 0 ? 1 : 0.55, pan = 0.7 * Math.sin(i * 0.35);
        c.noise({ t, f: 1500 - 900 * u, f2: 420 - 160 * u, q: 1.5, dur: 0.05, a: 0.0008, d: 0.009 + 0.006 * u, amp: hard * (0.45 + 0.6 * u), pan });
        if (i % 3 === 0) c.tone({ t, f: 330 - 170 * u, f2: 120 - 45 * u, slide: 0.05, dur: 0.12, a: 0.001, d: 0.025, h: SHELL, amp: 0.4 + 0.5 * u, pan });
      }
      c.tone({ t: head, f: 150, f2: 41, slide: 0.16, dur: 0.8, a: 0.001, d: 0.15, h: DEEP, amp: 1.7 });
      c.noise({ t: head, type: 'lp', f: 3000, f2: 180, dur: 0.5, a: 0.001, d: 0.09, amp: 1.7 });
      for (let i = 0; i < 26; i++) c.noise({ t: head + 0.12 + 1.5 * (i / 26) ** 1.4, f: 500 + c.rnd() * 1100, q: 4, dur: 0.03, a: 0.0008, d: 0.006, amp: 0.5 * (1 - i / 30), pan: c.rnd() * 1.6 - 0.8 });
    } },
  titandead: { gap: 1, max: 1, lvl: -16, dur: 3.6, stereo: 1, duck: 2.6, front: 1.7,
    draw: c => {
      const at = k => (16 + k) / 60, head = at(44);
      c.tone({ f: 120, f2: 40, slide: 0.2, dur: 0.6, a: 0.001, d: 0.11, h: SHELL, amp: 1.2 });
      c.noise({ type: 'lp', f: 1800, f2: 200, dur: 0.25, a: 0.001, d: 0.05, amp: 1 });
      for (let i = 0; i < 9; i++) c.noise({ t: at(i * 2.6), f: 300 + i * 22, q: 9, dur: 0.06, a: 0.001, d: 0.012, amp: 1.1, pan: i % 2 ? 0.5 : -0.5 });       // legs folding
      [34, 42, 50].forEach((k, i) => c.tone({ t: at(k), f: 230 - i * 30, f2: 90, slide: 0.05, dur: 0.16, a: 0.001, d: 0.03, h: SHELL, amp: 0.6, pan: [-0.6, 0.6, 0][i] }));
      for (let q = 0; q < 9; q++) {                      // nine sheath rings, bottom to top
        c.tone({ t: at(12 + q * 3), f: 410 + q * 62, dur: 0.14, a: 0.0008, d: 0.022, h: SHELL, amp: 0.55, pan: q % 2 ? 0.25 : -0.25 });
        c.noise({ t: at(12 + q * 3), f: 1300 + q * 120, q: 3, dur: 0.015, a: 0.0006, d: 0.003, amp: 0.8 });
      }
      c.noise({ t: head, f: 1900, f2: 600, q: 1, dur: 0.06, a: 0.0006, d: 0.01, amp: 2.4 });                // the head opens
      c.tone({ t: head, f: 96, f2: 36, slide: 0.5, dur: 1.6, a: 0.002, d: 0.32, h: DEEP, amp: 1.8 });
      c.noise({ t: head, type: 'lp', f: 2400, f2: 120, dur: 1.5, a: 0.004, d: 0.26, amp: 1.5 });
      for (let q = 0; q < 6; q++) c.tone({ t: at(106 - q * 4), f: 520 - q * 40, dur: 0.1, a: 0.001, d: 0.016, h: SHELL, amp: 0.3, pan: q % 2 ? 0.7 : -0.7 });      // six plates go out
    } },
  gameover: { gap: 1, max: 1, lvl: -20, dur: 2.9, key: 2, wet: 1, stereo: 1, fall: 1, front: 2.6,
    draw: (c, v, k) => {
      // Five held tones, taken away one by one as the lamp goes out: no fades, it just stops.
      const at = n => (14 + n) / 60;                     // the picture waits 14 ticks first
      c.tone({ f: 160, f2: 58, slide: 0.08, dur: 0.4, a: 0.001, d: 0.07, h: DEEP, amp: 1.5 });
      c.noise({ type: 'lp', f: 1500, f2: 260, dur: 0.14, a: 0.001, d: 0.03, amp: 1 });
      [[45, 90], [52, 56], [57, 50], [60, 30], [64, 14]].forEach(([m, off], i) =>
        c.tone({ t: 0.02, f: hz(m + k), dur: at(off) - 0.02, a: 0.05, hold: 9, h: BOWED, amp: 0.5 - i * 0.05, pan: (i - 2) * 0.3 }));
      c.noise({ t: at(8), f: 1400, q: 3, dur: 0.02, a: 0.0008, d: 0.004, amp: 0.9 });                       // the nucleus flickers
      c.tone({ t: at(14), f: 98, f2: 60, slide: 0.1, dur: 0.3, a: 0.004, d: 0.06, h: DEEP, amp: 0.8 });     // and is out
      for (let i = 0; i < 7; i++) c.noise({ t: at(26) + i * 0.021, f: 1700 - i * 170, f2: 500, q: 1.8, dur: 0.05, a: 0.0008, d: 0.01, amp: 1.5 - i * 0.12, pan: Math.sin(i * 2.4) * 0.7 }); // the membrane, in seven pieces
      [30, 50, 56, 90].forEach((n, i) => c.noise({ t: at(n), f: 900 - i * 120, q: 3, dur: 0.02, a: 0.0008, d: 0.004, amp: 0.6 }));  // the lamp, step by step
    } },
  victory: { gap: 1, max: 1, lvl: -19, dur: 7.0, key: 1, wet: 1, stereo: 1, duck: 5.4,
    draw: c => {                                         // open fifths stacked until the ceiling is gone
      [36, 43, 50, 55, 62, 67, 74, 79].forEach((m, i) => c.tone({ t: i * 0.38, f: hz(m), dur: 6.9 - i * 0.38, a: 0.8, hold: 2.6 - i * 0.2, d: 0.75, h: i < 5 ? BOWED : GLASS, amp: 0.6 - i * 0.045, pan: (i % 2 ? 1 : -1) * i * 0.1 }));
      [60, 67, 74, 71, 79, 86].forEach((m, i) => c.tone({ t: 0.76 + i * 0.57, f: hz(m), dur: 2.8, a: 0.004, d: 0.6, h: GLASS, amp: 0.42, pan: Math.sin(i * 2.2) * 0.6 }));
      c.noise({ f: 500, f2: 2600, q: 0.8, dur: 6, a: 3.4, hold: 0.3, d: 0.6, amp: 0.2 });
    } },
};

const MAX_VOICES = 32, MAX_BUSY = 24;   // the last 8 voices are kept for sounds that matter
const PENTA = [0, 2, 4, 7, 9];
const penta = i => PENTA[mod(i, 5)] + 12 * Math.floor(i / 5);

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
// floor: the arrangement never thins out below this intensity.
const MOODS = {
  title: { tonic: 62, scale: DORIAN, pent: 0, bpm: 72, hold: 2, floor: 0, cap: 0.55, lead: 0.8, glass: 1.1, bright: 0.45, sub: 0.5,
    bed: ['lowpass', 240, 0.5], grain: 'bubble', rain: 0.05, cycles: [7, 5, 3], arps: [7, 5],
    chords: [[0, 3, 0, 4], [0, 6, 3, 0], [2, 6, 3, 4]], lines: ['0:4:26 32:3:12 48:0:16', '8:7:20 32:6:10 44:4:20', '0:1:14 16:2:14 32:4:30'] },
  vent: { tonic: 60, scale: MINOR, pent: 3, bpm: 100, hold: 4, floor: 0, lead: 0.4, glass: 0.6, bright: 0.2, sub: 1,
    bed: ['lowpass', 150, 1.5], grain: 'bubble', rain: 0.16, cycles: [5, 7, 11], arps: [5, 7],
    chords: [[0, 0, 5, 0], [0, 3, 0, 6], [5, 3, 0, 0]], lines: ['0:0:28 36:2:24', '8:4:36 48:2:16', '0:-1:20 24:0:40'] },
  mat: { tonic: 57, scale: LYDIAN, pent: 4, bpm: 104, hold: 2, floor: 0, lead: 0.55, glass: 1.5, bright: 0.6, sub: 0.35,
    bed: ['bandpass', 1500, 0.16], grain: 'ping', rain: 0.05, cycles: [3, 7, 5], arps: [7, 6, 5],
    chords: [[0, 1, 0, 5], [5, 2, 0, 1], [2, 5, 1, 0]], lines: ['0:4:24 32:6:12 48:7:16', '0:9:20 24:8:12 40:4:24', '8:2:16 28:4:12 44:6:20'] },
  sediment: { tonic: 59, scale: MINOR, pent: 2, bpm: 112, hold: 4, floor: 0, lead: 0.3, glass: 0.45, bright: 0.3, sub: 0.6,
    bed: ['bandpass', 700, 0.2], grain: 'crackle', rain: 0.4, cycles: [3, 5, 7], arps: [5, 3], dry: 1,
    chords: [[0, 5, 0, 6], [0, 0, 3, 0], [2, 5, 3, 0]], lines: ['0:4:12 16:3:12 32:0:28', '16:2:20 44:1:18', '0:0:40 48:4:14'] },
  soil: { tonic: 55, scale: DORIAN, pent: 5, bpm: 92, hold: 2, floor: 0, lead: 0.65, glass: 0.5, bright: 0.24, sub: 0.8,
    bed: ['lowpass', 320, 0.6], grain: 'creak', rain: 0.09, cycles: [7, 3, 9], arps: [7, 9],
    chords: [[0, 3, 0, 6], [2, 6, 3, 0], [0, 4, 3, 3]], lines: ['0:4:18 24:2:14 40:0:24', '0:7:22 28:6:10 40:4:22', '8:2:16 28:3:10 40:1:24'] },
  leaf: { tonic: 62, scale: LYDIAN, pent: 9 - 12, bpm: 108, hold: 2, floor: 0, lead: 0.8, glass: 1.3, bright: 0.85, sub: 0.4, wide: 1,
    bed: ['bandpass', 2400, 0.14], grain: 'ping', rain: 0.08, cycles: [5, 3, 7], arps: [5, 7, 6],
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
    this.drone = bus(0.62, 0.4); this.droneLP = filter('lowpass', 500, 0.6, this.drone);
    this.bass = bus(1, 0.02);
    this.lead = bus(1, 0.7);
    this.perc = bus(1, 0.1); this.percs = pans(width, this.perc);
    this.glass = bus(1.7, 0.6); this.glasses = pans(width, this.glass);
    this.arp = bus(1.6, 0.25); this.arpLP = filter('lowpass', 900, 2.5, this.arp); this.arps = pans(width, this.arpLP);
    this.grain = bus(4.5, 0.4); this.grains = pans(0.8, this.grain);

    // The noise floor: water, or whatever the lens is resting on. It breathes with a slow oscillator.
    const [type, f, g] = m.bed;
    this.bedG = ctx.createGain(); this.bedG.gain.value = 0.2 * g;
    this.bedG.connect(this.out); this.bedG.connect(this.send);
    this.bedF = filter(type, f, 0.9, this.bedG);
    this.bed = ctx.createBufferSource(); this.bed.buffer = eng.air; this.bed.loop = true;
    this.bed.connect(this.bedF); this.bed.start(start);
    this.sway = ctx.createGain(); this.sway.gain.value = f * 0.45;
    eng.slow.connect(this.sway); this.sway.connect(this.bedF.frequency);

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
    this.eng.slow.disconnect(this.sway);
    for (const k of ['out', 'send', 'bed', 'bedF', 'bedG', 'sway', 'echo', 'echoLP', 'echoFB', 'echoIn', 'drone', 'droneLP', 'bass', 'lead', 'perc', 'glass', 'arp', 'arpLP', 'grain']) this[k].disconnect();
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
    const i = clamp(Math.max(eng.level, m.floor), 0, m.cap ?? 1);
    if (at === 0) this.compose();
    if (at % (16 * m.hold) === 0) {
      this.setChord(this.prog[at / (16 * m.hold)]);
      this.playDrone(t, this.dt * 16 * m.hold);
    }
    if (pos % 8 === 0) {
      this.droneLP.frequency.setTargetAtTime((230 + 1100 * m.bright) * (0.8 + 0.7 * i) * (0.75 + 0.5 * rnd()), t, 1.6);
      this.drone.gain.setTargetAtTime(0.62 * (1 - 0.2 * i), t, 1);
      // The filter on the arpeggio opens and closes over sixteen bars.
      const wave = 0.5 - 0.5 * Math.cos(TAU * (this.step % 256) / 256);
      this.arpLP.frequency.setTargetAtTime(500 + 900 * m.bright + 2600 * i * (0.35 + 0.65 * wave), t, 0.5);
    }
    this.playGlass(t, at, i);
    if (rnd() < m.rain * (0.6 + 0.6 * i)) this.playGrain(t + rnd() * this.dt);
    if (i > 0.25) this.playPulse(t, at, i);
    if (i > 0.38) this.playArp(t, i);
    if (this.singing && at % 128 < 64 + 64 * (this.section % 2)) this.playLine(t, at, i);
    this.next += this.dt;
    this.step++;
  }

  // Bowed drones, two detuned strings to a voice. Chords overlap for seconds.
  playDrone(t, dur) {
    const { eng, ctx, m } = this, att = Math.min(2.4, dur * 0.4), rel = Math.min(3, dur * 0.6), stop = t + dur + rel;
    const string = (f, cents, wave, peak, pan, to) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
      if (wave) o.setPeriodicWave(wave);
      o.frequency.value = f; o.detune.value = cents; p.pan.value = pan;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(peak, t + att);
      g.gain.setValueAtTime(peak, t + dur);
      g.gain.linearRampToValueAtTime(0, stop);
      o.connect(g); g.connect(p); p.connect(to);
      o.start(t); o.stop(stop + 0.02);
      o.onended = () => { o.disconnect(); g.disconnect(); p.disconnect(); };
    };
    const w = m.wide ? 0.8 : 0.5;
    this.voices.forEach((midi, v) => {
      const peak = [0.075, 0.05, 0.038, 0.018][v], pan = [0, -w, w, -w * 0.4][v];
      string(hz(midi), -3 - v, eng.bowWave, peak, pan, this.droneLP);
      string(hz(midi), 3 + v, eng.bowWave, peak, pan * 0.5, this.droneLP);
      eng.note(t, 'drone', midi);
    });
    string(hz(this.voices[0] - 12), 0, null, 0.075 * m.sub, 0, this.bass);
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
    ctx, rnd: rng(seed), level: 0, deck: null, old: [], log: null,
    mood: null, target: 0, paused: false, volMusic: 1, volSfx: 1,
    live: 0, fallen: 0, stats: { played: 0, dropped: 0, peak: 0 },
  };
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
  sfxComp.threshold.value = -20; sfxComp.knee.value = 12; sfxComp.ratio.value = 6; sfxComp.attack.value = 0.003; sfxComp.release.value = 0.12;
  const sfxVol = gain(1, comp), sfxSend = gain(1, hall);
  sfxComp.connect(gain(0.5, sfxVol));
  const crowd = gain(1, sfxComp), dry = gain(1, crowd), wet = gain(1, crowd);
  const front = gain(1, sfxVol), frontWet = gain(1, front);
  wet.connect(gain(0.3, sfxSend)); frontWet.connect(gain(0.3, sfxSend));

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

  // --- buffers, drawn on first use or by warm()
  const buffers = new Map();
  const cached = (key, draw) => { let b = buffers.get(key); if (!b) buffers.set(key, b = draw()); return b; };
  const drafts = new Map();                              // effects queued but not finished yet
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
    const takes = drafts.get(name + k) || draft(name, k);
    drafts.delete(name + k);
    return takes.map(c => c.level(SFX[name].lvl).toBuffer(ctx));
  });
  const toneBuffer = (kind, base) => cached(kind + base, () => {
    const p = TONES[kind], d = p.d * 2 ** ((66 - base) / 24);          // low notes ring longer
    return new Canvas(p.dur, 1, 50 + base).tone({ f: hz(base), dur: p.dur, d, ...p.o }).level(p.lvl).toBuffer(ctx);
  });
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
  for (const n of Object.keys(SFX)) track[n] = { last: -1, ends: [], take: 0 };
  let ends = [], busyEnds = [];
  const alive = (list, t) => { let k = 0; for (let i = 0; i < list.length; i++) if (list[i] > t) list[k++] = list[i]; list.length = k; return k; };
  let climb = 0, climbAt = -1;

  eng.playAt = (t, name, opts) => {
    const s = Object.prototype.hasOwnProperty.call(SFX, name) ? SFX[name] : null;
    if (!s) return false;
    const tr = track[name];
    if (tr.last >= 0 && t - tr.last < s.gap) { eng.stats.dropped++; return false; }
    const total = alive(ends, t);
    if (alive(tr.ends, t) >= s.max || total >= MAX_VOICES || (s.busy && alive(busyEnds, t) >= MAX_BUSY)) { eng.stats.dropped++; return false; }

    let vol = clamp(num(opts && opts.vol, 1), 0, 2), rate = clamp(num(opts && opts.pitch, 1), 0.25, 4);
    const pan = clamp(num(opts && opts.pan, 0), -1, 1);
    if (vol < 0.004) return false;
    if (s.tire) {
      const [factor, floor, back] = s.tire;
      tr.tired = tr.last < 0 ? 0 : (tr.tired + 1) * Math.exp((tr.last - t) / back);
      const soft = Math.max(floor, factor ** tr.tired);
      if (soft < 0.1) { tr.last = t; return false; }
      vol *= soft;
    }
    const pent = eng.mood ? MOODS[eng.mood].pent : 0;
    if (name === 'eat') {
      // Climb the scale while pickups keep coming; near the top, dance around instead of droning.
      climb = t - climbAt < 0.6 ? climb + 1 : 0;
      climbAt = t;
      const i = climb <= 10 ? climb : 10 - [0, 2, 1, 3, 2, 4, 1, 3][climb % 8];
      rate *= 2 ** ((72 + pent + penta(i) - 84) / 12);
      vol *= 1 - 0.02 * i;
    } else {
      if (s.key === 1) rate *= 2 ** (pent / 12);
      if (s.jit) rate *= 1 + (eng.rnd() * 2 - 1) * s.jit;
    }
    if (s.busy) vol /= Math.sqrt(1 + total / 10);       // a crowd is a texture, not a sum
    const takes = sfxTakes(name, s.key === 2 ? pent : 0), buf = takes[tr.take++ % takes.length];
    const end = t + buf.duration / rate;
    tr.last = t; tr.ends.push(end); ends.push(end);
    if (s.busy) busyEnds.push(end);
    eng.stats.played++; eng.live = total + 1;
    if (eng.live > eng.stats.peak) eng.stats.peak = eng.live;
    if (s.front) {
      crowd.gain.cancelScheduledValues(t);
      crowd.gain.setTargetAtTime(0.3, t, 0.008);
      crowd.gain.setTargetAtTime(1, t + s.front, 0.25);
    }
    fire(buf, t, vol, rate, s.front ? (s.wet ? frontWet : front) : s.wet ? wet : dry, pan);
    if (s.hush) for (const n of s.hush) track[n].last = t + 0.1;
    if (s.fall) {
      // Your death: the score drops in the same hard steps as the light, and stays down until the
      // next mood takes over (see run), or for six seconds at most.
      for (const p of paths) p.duck.cancelScheduledValues(t);
      for (const [n, v] of [[-14, 0.55], [14, 0.32], [30, 0.2], [50, 0.1], [90, 0.03]]) ride('duck', v, t + (14 + n) / 60, 0.012);
      ride('duck', 1, t + 6, 0.8);
      eng.fallen = t + 6;
    } else if (s.duck && t > eng.fallen) {
      for (const p of paths) p.duck.cancelScheduledValues(t);
      ride('duck', 0.5, t, 0.08);
      ride('duck', 1, t + s.duck, 0.5);
    }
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

  eng.setMusic = (mood, intensity) => {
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

  // Draw every effect ahead of time: the busy ones now, the rest between frames.
  eng.names = Object.keys(SFX);
  const queue = [];
  let later = null, busy = false, warmed = false;
  const work = () => {
    if (!later) { while (queue.length) queue.shift()(); return; }
    if (busy || !queue.length) return;
    busy = true;
    later(() => { busy = false; queue.shift()(); work(); });
  };
  const prepare = (n, k) => {
    if (buffers.has(n + k) || drafts.has(n + k)) return;
    const takes = draft(n, k);
    drafts.set(n + k, takes);
    for (const c of takes) for (let i = c.ops.length; i > 0; i--) queue.push(() => { const op = c.ops.shift(); if (op) op(); });
    queue.push(() => sfxTakes(n, k));
  };
  // Sounds drawn in key are prepared as soon as a mood is asked for, long before they are needed.
  const prepareKey = () => { if (eng.mood) for (const n of eng.names) if (SFX[n].key === 2) prepare(n, MOODS[eng.mood].pent); };
  eng.warm = wait => {
    later = wait; warmed = true;
    for (const n of eng.names) if (SFX[n].busy) sfxTakes(n); else if (SFX[n].key !== 2) prepare(n, 0);
    prepareKey();
    for (const n of Object.keys(HITS)) queue.push(() => hitBuffer(n));
    for (const k of Object.keys(TONES)) for (const b of [52, 60, 68, 76, 84, 92]) queue.push(() => toneBuffer(k, b));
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
  init() {
    if (broken) return;
    if (!engine) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return;
      try {
        engine = createEngine(new AC({ latencyHint: 'interactive' }), { seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0 });
        engine.setVolume(want.music, want.sfx);
        engine.setPaused(want.paused);
        if (want.mood) engine.setMusic(want.mood, want.intensity);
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
  setMusic(mood, intensity) {
    if (mood === want.mood && intensity === want.intensity) return;
    want.mood = mood; want.intensity = intensity;
    if (engine) engine.setMusic(mood, intensity);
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
