// UX TEAM: everything that survives between runs. Plain JSON in localStorage; a blocked store just means nothing persists.
const KEY = 'symbiosis.v2';
const fresh = () => ({ v: 1, seen: [], hosted: [], syn: [], org: [], strata: [], tut: {}, runs: 0, wins: 0, best: null, set: { music: 7, sfx: 8, shake: 2, guide: true } });
const arr = v => Array.isArray(v) ? v.filter(k => typeof k === 'string') : [];
const lvl = (v, d, m) => Number.isInteger(v) && v >= 0 && v <= m ? v : d;
function load() {
  const d = fresh();
  try {
    const o = JSON.parse(localStorage.getItem(KEY)); if (!o || typeof o !== 'object') return d;
    for (const k of ['seen', 'hosted', 'syn', 'org', 'strata']) d[k] = [...new Set(arr(o[k]))];
    if (o.tut && typeof o.tut === 'object') d.tut = { ...o.tut };
    d.runs = lvl(o.runs, 0, 1e9); d.wins = lvl(o.wins, 0, 1e9);
    if (o.best && Number.isFinite(o.best.level) && Number.isFinite(o.best.cells) && Number.isFinite(o.best.time)) d.best = { level: o.best.level, cells: o.best.cells, time: o.best.time, won: !!o.best.won };
    const s = o.set || {}; d.set = { music: lvl(s.music, 7, 10), sfx: lvl(s.sfx, 8, 10), shake: lvl(s.shake, 2, 2), guide: s.guide !== false };
  } catch { /* unreadable or blocked: start clean */ }
  return d;
}
export const save = load();
export function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } }
// Returns true when k is new in that list.
export function learn(list, k) { if (!k || save[list].includes(k)) return false; save[list].push(k); store(); return true; }
export function erase() { const set = save.set; Object.assign(save, fresh(), { set }); store(); }
const score = r => (r.won ? 1e6 : 0) + r.level * 1e4 + r.cells * 10;
export function finish(run) { save.runs++; if (run.won) save.wins++; const better = !save.best || score(run) > score(save.best) || (score(run) === score(save.best) && run.time < save.best.time); if (better) save.best = run; store(); return better; }
