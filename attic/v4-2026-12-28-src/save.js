// UX TEAM: everything that survives between runs. Plain JSON in localStorage; a blocked store just means nothing persists.
import { cleanMap } from './pad.js';
const KEY = 'symbiosis.v2', RUN = 'symbiosis.run';
const calm = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches; // FLASHES: 0 full, 1 reduced
const fresh = () => ({ v: 1, seen: [], hosted: [], syn: [], org: [], strata: [], acts: [], tut: {}, runs: 0, wins: 0, best: null, pads: {}, set: { music: 7, sfx: 8, shake: 2, guide: true, rumble: true, flash: calm() ? 1 : 0 } });
const arr = v => Array.isArray(v) ? v.filter(k => typeof k === 'string') : [];
const lvl = (v, d, m) => Number.isInteger(v) && v >= 0 && v <= m ? v : d;
function load() {
  const d = fresh();
  try {
    const o = JSON.parse(localStorage.getItem(KEY)); if (!o || typeof o !== 'object') return d;
    for (const k of ['seen', 'hosted', 'syn', 'org', 'strata', 'acts']) d[k] = [...new Set(arr(o[k]))];
    if (o.tut && typeof o.tut === 'object') d.tut = { ...o.tut };
    d.runs = lvl(o.runs, 0, 1e9); d.wins = lvl(o.wins, 0, 1e9);
    if (o.best && Number.isFinite(o.best.level) && Number.isFinite(o.best.cells) && Number.isFinite(o.best.time)) d.best = { level: o.best.level, cells: o.best.cells, time: o.best.time, won: !!o.best.won };
    if (o.pads && typeof o.pads === 'object') for (const [id, m] of Object.entries(o.pads).slice(0, 12)) { const c = cleanMap(m); if (c) d.pads[id] = c; }
    const s = o.set || {}; d.set = { music: lvl(s.music, 7, 10), sfx: lvl(s.sfx, 8, 10), shake: lvl(s.shake, 2, 2), guide: s.guide !== false, rumble: s.rumble !== false, flash: lvl(s.flash, calm() ? 1 : 0, 1) };
  } catch { /* unreadable or blocked: start clean */ }
  return d;
}
export const save = load();
export function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } }
// Returns true when k is new in that list.
export function learn(list, k) { if (!k || save[list].includes(k)) return false; save[list].push(k); store(); return true; }
export function erase() { const { set, pads } = save; Object.assign(save, fresh(), { set, pads }); store(); }
const score = r => (r.won ? 1e6 : 0) + r.level * 1e4 + r.cells * 10;
export function finish(run) { save.runs++; if (run.won) save.wins++; const better = !save.best || score(run) > score(save.best) || (score(run) === score(save.best) && run.time < save.best.time); if (better) save.best = run; store(); return better; }

// ---- the run in progress: written on entering a layer, gone once the run ends. What is inside `sim` is checked by Sim.restore.
export function keep(sim, peak) { drop(); try { const data = sim.export(); if (!data) return false; localStorage.setItem(RUN, JSON.stringify({ v: 1, peak, sim: data })); return true; } catch { return false; } }
export function kept() { try { const o = JSON.parse(localStorage.getItem(RUN)); return o && o.v === 1 && o.sim && typeof o.sim === 'object' ? { sim: o.sim, peak: lvl(o.peak, 0, 99) } : null; } catch { return null; } }
export function drop() { try { localStorage.removeItem(RUN); } catch { /* blocked */ } }
