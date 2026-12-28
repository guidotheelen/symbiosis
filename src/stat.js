// How long frames take, as histograms in steps of a quarter millisecond. Costs nothing per frame: four counters, no garbage.
// sim: one tick. draw: one picture, script only. work: all script of a frame that did something. gap: from one frame to the next, as the display gives them.
const STEP = .25, N = 400; // up to 100 ms, the last bin holds everything above
class Hist {
  constructor() { this.b = new Uint32Array(N); this.reset(); }
  reset() { this.b.fill(0); this.n = 0; this.sum = 0; this.max = 0; }
  add(v) { this.b[v < N * STEP ? v / STEP | 0 : N - 1]++; this.n++; this.sum += v; if (v > this.max) this.max = v; }
  at(p) { let k = 0; const want = this.n * p; for (let i = 0; i < N; i++) if ((k += this.b[i]) > want) return (i + .5) * STEP; return this.max; }
  out() { const r = v => Math.round(v * 100) / 100; return { n: this.n, mean: r(this.n ? this.sum / this.n : 0), p50: r(this.at(.5)), p95: r(this.at(.95)), p99: r(this.at(.99)), max: r(this.max) }; }
}
export class Recorder {
  constructor() { this.sim = new Hist(); this.draw = new Hist(); this.work = new Hist(); this.gap = new Hist(); }
  reset() { for (const k of ['sim', 'draw', 'work', 'gap']) this[k].reset(); }
  // Refreshes the display had and the game did not answer: a gap of two periods is one missed frame. The period is the usual gap.
  missed() { const g = this.gap, p = g.at(.5); let m = 0; for (let i = 0; i < N; i++) if (g.b[i]) m += g.b[i] * Math.max(0, Math.round((i + .5) * STEP / p) - 1); return m; }
  // The clock is part of the answer: browsers round it. With a step of 1 ms only n, mean, gap and missed say something about short times.
  clock() { let a = performance.now(), s = 1e9; for (let i = 0; i < 20; ) { const b = performance.now(); if (b > a) { s = Math.min(s, b - a); a = b; i++; } } return Math.round(s * 1e4) / 1e4; }
  report() { return { clock: this.clock(), hz: this.gap.n ? Math.round(1000 * this.gap.n / this.gap.sum) : 0, missed: this.missed(), sim: this.sim.out(), draw: this.draw.out(), work: this.work.out(), gap: this.gap.out() }; }
}
