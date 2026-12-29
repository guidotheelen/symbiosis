// UX TEAM: boot, the frame loop, input, and which screen you are on. No game rules in here.
import { Renderer } from './gl.js';
import { TERRAIN, COMPOSITE } from './shaders.js';
import { sprites } from './art.js';
import { Sim } from './sim.js';
import { View } from './view.js';
import { UI } from './ui.js';
import { LIGHT_T } from './ui-light.js';
import { logoSprites } from './ui-logo.js';
import { audio } from './audio.js';
import { SYM, STRATA, MAKERS, THREAT } from './data.js';
import { save, store, erase, finish, keep, kept, drop } from './save.js';
import { Pads } from './pad.js';
import { Recorder } from './stat.js';

const cv = document.getElementById('c'), Q = new URLSearchParams(location.search), DEV = Q.has('dev');
const R = new Renderer(cv, TERRAIN, COMPOSITE); R.atlas({ ...sprites(), ...logoSprites() });
const view = new View(R), ui = new UI(R), keys = new Set(), mouse = { x: 0, y: 0, l: false, r: false, m: false, rt: 0 };
const pads = ui.pads = new Pads({ get pads() { return save.pads; }, write: store }); let rep = 0, seen = null, still = false, idle = 0, held = {};
// state: title | partner | notebook | settings | pads | play | draft | trans | pause | dead | won
const G = { state: 'title', sel: 0, cards: null, sim: null, speed: 1, lock: 0, stop: 0, it: 0, tab: 0, back: 'title' };
const native = () => window.webkit?.messageHandlers?.app;
const { abs, min, max, hypot, sin, cos, round } = Math;

// ---- sound -------------------------------------------------------------------
const snd = (n, x) => audio.play(n, x === undefined ? {} : { pan: max(-1, min(1, (x - R.cx - R.w / 2) / R.w * 1.4)) });
function volume() { audio.setVolume(save.set.music / 10, save.set.sfx / 10); }

// ---- starting things ---------------------------------------------------------
// The first three are always there; the rest unlock once hosted. Oxygen and light users starve in the vent.
const FIRST = ['cnido', 'spiro', 'bdello'];
const starters = () => [...FIRST, ...Object.keys(SYM).filter(k => !FIRST.includes(k) && (!MAKERS.includes(k) || STRATA[0].runs.includes(k)))].map(k => ({ k, locked: !FIRST.includes(k) && !save.hosted.includes(k), hard: !FIRST.includes(k) }));
const menuWorld = () => ['title', 'seed', 'partner', 'notebook'].includes(G.state) || (['settings', 'pads'].includes(G.state) && G.back === 'title');
const hooks = () => ({
    snd: (n, x) => { if (menuWorld()) return; snd(n, x); },
    fx: (k, x, y, ...a) => { view.fx(k, x, y, ...a); if (k === 'lyse' && a[0] === 5 && G.state === 'play') punch(3, 4); },
});
const make = seed => new Sim(seed, hooks());
function optics() { R.zoom = 1; R.mosaic = 1; }
// The title specimen drifts in the widest open water near the middle of the stratum.
function centre(s) {
  let best = null, bs = -1; for (let i = 0; i < 90; i++) { const o = s.w.open[(i * 7919) % s.w.open.length], x = o.x * 4, y = o.y * 4; if (y < 260 || y > 1200 || x < 330 || x > 880) continue; let r = 8; while (r < 110 && ![0, 1, 2, 3, 4, 5, 6, 7].some(q => s.sol(x + cos(q * .785) * r, y + sin(q * .785) * r))) r += 8; if (r > bs) { bs = r; best = { x, y }; } }
  if (best) { const c = s.s.cells[0]; c.x = s.s.x = best.x; c.y = s.s.y = best.y; c.vx = c.vy = s.s.vx = s.s.vy = 0; }
  G.home = { x: s.s.x, y: s.s.y };
}
function demo(state = 'title') {
  optics(); G.state = state; G.sel = 0; G.it = 0; G.cards = null; G.stop = 0; G.bot = null; const s = G.sim = make(Date.now() & 0xffff);
  s.startLevel(); s.god = true; s.s.cells.length = 1; s.wild.length = 0; centre(s); view.snap(s); ui.clear(); ui.teach = ui.log = false; G.saved = false; offer();
}
// A kept run is rebuilt here, so CONTINUE only shows when it really works. Anything damaged or from an older version is thrown away.
function offer() { G.next = null; const k = kept(); if (!k) return drop(); try { const s = Sim.restore(k.sim, hooks()); if (s) G.next = { s, peak: k.peak }; } catch { /* damaged */ } if (!G.next) drop(); }
function proceed() {
  const { s, peak } = G.next; G.next = null; optics(); ui.clear(); ui.teach = ui.log = true; G.cards = null; G.stop = 0; G.peak = max(peak, s.s.cells.length); G.end = null; G.saved = true; G.sim = s; view.snap(s); focus();
}
function checkpoint() { G.saved = ui.log && !G.sync && keep(G.sim, max(G.peak || 0, G.sim.s.cells.length)); }
function begin(k, seed = +(Q.get('seed') || 0) || (1 + Math.random() * 999999 | 0), real = false) {
  G.next = null; optics(); ui.clear(); ui.teach = ui.log = real; G.cards = null; G.stop = G.slow = G.tap = 0; G.peak = 0; G.end = null;
  const s = G.sim = make(seed); s.s.cells[1].sym = k; s.addCell(null); s.note('host', k); s.startLevel(); view.snap(s); G.state = 'play'; ui.discover('hosted', k); ui.discover('seen', k); checkpoint();
}
// Hit-stop and shake. Only the live loop pauses; __game.run() never waits. Big moments always get their pause. Small ones share a budget:
// every frozen tick fills G.ice, every running tick drains an eighth of one, so chaos can take 1 tick in 9 at most and the controls never feel stuck.
function punch(stop, shake) { if (!G.sync && (stop > 6 || !(G.ice > 6))) G.stop = max(G.stop, stop); view.shake = max(view.shake, shake); }

// view.stop = n asks for a pause of n ticks after a big effect: 5 at most, and 45 ticks between two, so chaos never stutters.
let rest = 0;
function hitStop() { const n = min(5, view.stop || 0); view.stop = 0; if (rest > 0) rest--; else if (n && G.state === 'play') { punch(n, 0); rest = 45; if (n > 3) rumble('blow'); } }

// ---- the division draft --------------------------------------------------------
const HOLD = ['Space', 'Enter', 'NumpadEnter', 'Digit1', 'Digit2', 'Digit3'], locked = () => G.lock > 0;
function openDraft() { G.cards = G.sim.draft(); G.sel = 0; G.state = 'draft'; G.lock = 45; snd('draft'); }
function pick(i) {
  const c = G.cards?.[i]; if (!c) return; snd('card'); G.sim.take(c); G.sim.pending--;
  if (c.type === 'syntrophy') ui.discover('syn', c.k); if (c.type === 'gene') { ui.discover('hosted', c.k); ui.discover('seen', c.k); }
  if (G.sim.pending > 0) { G.cards = G.sim.draft(); G.sel = 0; G.lock = 10; } else { G.cards = null; G.state = 'play'; }
}
function over(won) {
  const s = G.sim; G.state = won ? 'won' : 'dead'; G.sel = 0; G.lock = won ? 30 : 60; G.win = 0; if (ui.log) drop(); if (won) snd('victory');
  G.end = { better: ui.log ? finish({ level: s.run.level, cells: G.peak, time: s.run.time, won }) : false, peak: G.peak };
}

// ---- between strata -------------------------------------------------------------
const DEATH_T = 130; // play ticks the death is shown bare; the picture is black by then, so the end screen cuts in
const T1 = 170, T2 = 70; // ticks for the objective plate, then for the new field coming into focus
// The new light: two hard steps of the picture (new ground, then new light), 42 and 62 ticks after the field starts to open. The sound is built on the same steps, and they end before you swim.
function light() { view.optT = view.t - 42; snd('optics:' + G.sim.st.optics); }
function enter() { G.sim.nextLevel(); ui.msg = ui.next = ui.meet = ui.saw = null; ui.way0 = ''; view.snap(G.sim); checkpoint(); }
function ascend() { const s = G.sim; if (G.sync) return enter(); G.tr = { t: 0, from: s.st, to: STRATA[s.run.level + 1], cells: s.s.cells.length, forced: s.forced }; G.state = 'trans'; G.lock = 30; }
function focus() { G.tr = { t: T1, to: null }; G.state = 'trans'; light(); }
function trans() {
  const t = ++G.tr.t; if (t === T1 && G.tr.to) { enter(); light(); } if (t < T1) return;
  const q = (t - T1) / T2; R.zoom = [6, 4, 3, 2, 1, 1][Math.floor(q * 5)]; R.mosaic = q < .12 ? 6 : q < .28 ? 3 : q < .5 ? 2 : 1; if (t >= T1 + T2) { optics(); G.state = 'play'; if (G.away) { G.away = false; go('pause'); } }
}
// A press during the plate goes on to the opening field; a second one goes straight to play, in the new light.
function endTrans() { if (G.state !== 'trans') return; if (G.tr.t < T1 && G.tr.to) { G.tr.t = T1; enter(); light(); return; } view.optT = view.t - 200; optics(); G.state = 'play'; }

// ---- screens: what the arrows, OK and Back do --------------------------------------
const titleItems = () => [...(G.next ? ['CONTINUE', G.wipe ? 'PRESS AGAIN TO START' : 'NEW RUN'] : ['BEGIN']), 'SEED', 'NOTEBOOK', 'SETTINGS', ...(native() ? ['QUIT'] : [])], pauseItems = () => ['RESUME', 'SETTINGS', G.saved ? 'LEAVE TO TITLE' : G.wipe ? 'PRESS AGAIN TO ABANDON' : 'ABANDON RUN'], endItems = ['BEGIN AGAIN', 'SAME SEED', 'TITLE'], SHAKE = ['OFF', 'LOW', 'FULL'];
const rows = () => [
  { name: 'MUSIC', k: 'music', max: 10, v: save.set.music }, { name: 'SOUND', k: 'sfx', max: 10, v: save.set.sfx }, { name: 'SCREEN SHAKE', k: 'shake', cyc: 3, label: SHAKE[save.set.shake] }, { name: 'FLASHES', k: 'flash', cyc: 2, label: save.set.flash ? 'REDUCED' : 'FULL' },
  { name: 'RUMBLE', rum: 1, label: save.set.rumble ? 'ON' : 'OFF' }, { name: 'FULL SCREEN', full: 1, label: native() ? 'TOGGLE' : document.fullscreenElement ? 'ON' : 'OFF' }, { name: 'GUIDANCE', guide: 1, label: save.set.guide ? 'ON' : 'OFF' },
  { name: 'CONTROLLER', pads: 1, label: !pads.pad ? 'NOT FOUND' : pads.unknown() ? 'NEEDS SETUP' : 'SET UP' },
  ...(G.back === 'title' ? [{ name: 'NOTEBOOK', wipe: 1, label: G.wipe ? 'PRESS AGAIN TO ERASE' : 'ERASE' }] : []), { name: 'BACK', out: 1, label: '' },
];
const padItems = () => [...(pads.pad ? ['SET UP BUTTONS'] : []), ...(pads.custom() ? ['RESET TO DEFAULT'] : []), 'BACK'];
function fullscreen() { const n = native(); if (n) n.postMessage('fullscreen'); else if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.()?.catch(() => {}); }
const count = () => ({ title: titleItems().length, partner: starters().length, notebook: ui.pages(G.tab).length, settings: rows().length, pads: padItems().length, pause: pauseItems().length, draft: G.cards?.length || 0, seed: 8, dead: 3, won: 3 })[G.state] || 0;
function go(state, sel = 0) { G.state = state; G.sel = sel; G.wipe = 0; }
function move(d) { const n = count(); if (!n) return; G.sel = (G.sel + d + n) % n; G.wipe = 0; snd('move'); }
function adjust(d, set) {
  const r = rows()[G.sel], S = save.set; if (!r) return;
  if (r.max) S[r.k] = set ?? max(0, min(r.max, S[r.k] + d)); else if (r.cyc) S[r.k] = (S[r.k] + d + r.cyc) % r.cyc; else if (r.rum) { S.rumble = !S.rumble; if (S.rumble) pads.rumble(160, .6); } else if (r.guide) { S.guide = !S.guide; if (S.guide) save.tut = {}; } else return;
  store(); volume(); snd('move'); if (r.k === 'shake') view.shake = 12;
}
// A chosen seed: six digits. The same seed grows the same five layers. G.seed is '' while the world is left to chance; 000000 means that too.
function dial(i, v) { const d = [...(G.seed || '000000')]; d[i] = v; G.seed = d.join(''); snd('move'); }
const intro = () => G.state === 'title' && G.it < 200;
const TREE = 170, showing = () => G.state === 'won' && G.win < LIGHT_T + TREE; // the victory sequence; any button moves it on
function skip() { if (!locked()) { G.win = G.win < LIGHT_T ? LIGHT_T : LIGHT_T + TREE; G.lock = 12; } }
function nav(dx, dy) {
  const s = G.state; if (intro()) { G.it = 200; return; } if (showing()) return;
  if (s === 'notebook' && dx) { G.tab = (G.tab + dx + 4) % 4; G.sel = 0; snd('move'); }
  else if (s === 'seed') { if (dx) move(dx); else if (dy && G.sel < 6) dial(G.sel, (+(G.seed || '000000')[G.sel] - dy + 10) % 10); }
  else if (s === 'settings' && dx && !dy) adjust(dx);
  else if (['title', 'pause', 'notebook', 'settings', 'pads'].includes(s)) { if (dy) move(dy); } else move(dx || dy);
}
function ok() {
  const s = G.state; if (locked()) return;
  if (intro()) G.it = 200;
  else if (s === 'title') { snd('select'); const it = titleItems()[G.sel]; if (it === 'CONTINUE') proceed(); else if (it === 'NEW RUN') G.wipe = 1; else if (it === 'BEGIN' || it === 'PRESS AGAIN TO START') { G.seed = ''; go('partner'); } else if (it === 'SEED') { G.seed ||= ''; go('seed'); } else if (it === 'NOTEBOOK') { G.tab = 0; go('notebook'); } else if (it === 'SETTINGS') { G.back = 'title'; go('settings'); } else native()?.postMessage('quit'); }
  else if (s === 'partner') { const c = starters()[G.sel]; if (!c || c.locked) { snd('move'); return; } snd('select'); begin(c.k, +G.seed || undefined, true); focus(); }
  else if (s === 'seed') { snd('select'); if (G.sel === 7) G.seed = String(1 + Math.random() * 999999 | 0).padStart(6, '0'); else if (+G.seed) go('partner'); else G.sel = 0; }
  else if (s === 'settings') { const r = rows()[G.sel]; if (r.out) back(); else if (r.pads) { snd('select'); pads.saved = false; go('pads'); } else if (r.full) fullscreen(); else if (r.wipe) { if (G.wipe) { erase(); G.wipe = 0; snd('celllost'); } else { G.wipe = 1; snd('move'); } } else if (!r.max) adjust(1); }
  else if (s === 'pads') { const it = padItems()[G.sel]; if (it === 'BACK') back(); else { snd('select'); if (it === 'RESET TO DEFAULT') { pads.reset(); pads.saved = false; G.sel = 0; } else pads.begin(); } }
  else if (s === 'draft') pick(G.sel);
  else if (s === 'pause') { snd('select'); if (G.sel === 0) resume(); else if (G.sel === 1) { G.back = 'pause'; go('settings'); } else if (!G.saved && !G.wipe) G.wipe = 1; else { G.wipe = 0; demo(); G.it = 200; } }
  else if (showing()) skip();
  else if (s === 'dead' || s === 'won') { snd('select'); G.seed = G.sel === 1 ? String(G.sim.seed).padStart(6, '0') : ''; demo(G.sel < 2 ? 'partner' : 'title'); G.it = 200; }
  else if (s === 'trans') endTrans();
}
function resume() { G.gone = false; G.state = 'play'; G.sim.in.dash = false; }
function back() {
  const s = G.state;
  if (s === 'play') go('pause'); else if (s === 'pause') resume(); else if (s === 'trans') { if (!locked()) endTrans(); }
  else if (s === 'partner' && +G.seed) { snd('move'); go('seed', 6); }
  else if (['partner', 'notebook', 'seed'].includes(s)) { snd('move'); go('title', titleItems().length - (native() ? 1 : 0) - { notebook: 2, seed: 3, partner: 4 }[s]); } else if (s === 'settings') { snd('move'); go(G.back, G.back === 'title' ? titleItems().indexOf('SETTINGS') : 1); }
  else if (s === 'pads') { snd('move'); if (pads.learn) pads.cancel(); else go('settings', rows().findIndex(r => r.pads)); }
  else if (showing()) skip();
  else if ((s === 'dead' || s === 'won') && !locked()) { demo(); G.it = 200; }
}

// ---- keyboard ----------------------------------------------------------------------
const NAV = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; if (!/^F\d/.test(e.code)) e.preventDefault(); // the Mac app beeps for every key nobody took
  audio.init(); const s = G.state;
  if (pads.learn) { if (!e.repeat) { if (e.code === 'Escape') back(); else if (['Enter', 'NumpadEnter', 'Space'].includes(e.code)) { pads.skip(); snd('move'); } } return; }
  if (e.repeat) { if (!['play', 'draft', 'dead', 'won'].includes(s) && held[e.code] === s && NAV[e.code]) nav(...NAV[e.code]); return; }
  keys.add(e.code); held[e.code] = s; ui.dev = 'key';
  if (e.code === 'Escape' || (e.code === 'KeyP' && (s === 'play' || s === 'pause'))) { back(); return; } if (e.code === 'KeyF') { fullscreen(); return; }
  if (s === 'play') { if (e.code === 'Space') G.sim.in.dash = true; return; }
  if (s === 'seed') { const n = /^(Digit|Numpad)\d$/.test(e.code) ? e.code.slice(-1) : ''; if (n) { const i = min(5, G.sel); dial(i, n); G.sel = i + 1; return; } if (e.code === 'Backspace') { G.sel = max(0, min(6, G.sel) - 1); dial(G.sel, '0'); return; } }
  if (NAV[e.code]) nav(...NAV[e.code]); const d = s === 'draft' && /^(Digit|Numpad)[1-9]$/.test(e.code) ? +e.code.slice(-1) : 0;
  if (d) { if (d <= count() && !locked()) { G.sel = d - 1; ok(); } } else if (['Enter', 'NumpadEnter', 'Space'].includes(e.code)) ok();
});
// macOS drops the keyup of any key released while Cmd is held, so Cmd up lets go of everything.
addEventListener('keyup', e => { if (e.key === 'Meta' || e.code.startsWith('Meta')) keys.clear(); else keys.delete(e.code); });
function away() { keys.clear(); mouse.l = mouse.r = mouse.m = false; if (DEV) return; if (G.state === 'play') go('pause'); else if (G.state === 'trans') G.away = true; }
R.onrestore = away; addEventListener('blur', away); addEventListener('focus', () => { G.away = false; }); document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });

// ---- mouse: left button swims to the pointer, a right click dashes, a held right button lays biofilm -----
const HOLD_R = 9; // ticks that tell a click from a hold
const at = e => { mouse.x = e.clientX * devicePixelRatio / R.S; mouse.y = e.clientY * devicePixelRatio / R.S; return ui.at(mouse); };
addEventListener('wheel', e => { if (['notebook', 'settings'].includes(G.state) && abs(e.deltaY) > 2) { const now = performance.now(); if (now - (G.wheel || 0) > 60) { G.wheel = now; move(e.deltaY > 0 ? 1 : -1); } } }, { passive: true });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => { if (e.movementX || e.movementY) idle = 0; const h = at(e); if (G.state === 'play') { ui.over = !!h?.pause && !mouse.l; cv.style.cursor = ui.over ? 'pointer' : ''; return; } ui.over = false; cv.style.cursor = h ? 'pointer' : ''; if (h && h.i >= 0 && h.i !== G.sel && !locked()) { G.sel = h.i; G.wipe = 0; ui.dev = 'mouse'; snd('move'); } });
addEventListener('mousedown', e => {
  audio.init(); ui.dev = 'mouse'; const h = at(e), s = G.state; if (s === 'play' && !e.button && h?.pause) { ui.over = false; back(); return; } if (e.button === 0) mouse.l = true; if (e.button === 1) { e.preventDefault(); mouse.m = true; } if (e.button === 2) { mouse.r = true; mouse.rt = 0; }
  if (s === 'play') return; if (e.button === 2) { if (s !== 'draft' && s !== 'title') back(); return; } if (e.button || pads.learn) return;
  if (s === 'trans' || intro() || showing()) { ok(); return; } if (!h || locked()) return; if (h.tab !== undefined) { G.tab = h.tab; G.sel = 0; snd('move'); return; }
  if (h.i !== G.sel) G.wipe = 0; G.sel = h.i; if (h.set !== undefined) adjust(0, h.set); else if (h.turn) nav(0, h.turn); else if (s !== 'notebook') ok();
});
addEventListener('mouseup', e => { if (e.button === 0) mouse.l = false; if (e.button === 1) mouse.m = false; if (e.button === 2) { if (mouse.r && mouse.rt <= HOLD_R && G.state === 'play') G.sim.in.dash = true; mouse.r = false; } });

// ---- gamepad: polled every frame; edges drive the menus -------------------------------
function gamepad() {
  const was = pads.learn?.i; if (pads.poll()) { ui.dev = 'pad'; G.gone = false; } const h = pads.hits;
  if (was !== undefined) { if (!pads.learn) snd('select'); else if (pads.learn.i !== was) snd('card'); return; }
  if (pads.lost && ui.dev === 'pad') { G.gone = true; if (G.state === 'play') go('pause'); else if (G.state === 'trans') G.away = true; if (!pads.on) ui.dev = 'key'; } if (!pads.on) return; // it went to sleep or out of reach
  const scr = G.state === 'draft' ? G.cards : G.state; if (scr !== seen) { seen = scr; still = false; } // a stick still held from the last screen chooses nothing here
  if (hypot(pads.x, pads.y) < .3) still = true;
  if (G.state === 'play') { if (h.dash) G.sim.in.dash = true; if (h.pause || (h.back && !pads.map().pause.length)) back(); return; }
  if (h.dash) { audio.init(); ok(); } else if ((h.back || h.pause) && G.state !== 'draft' && G.state !== 'title') back(); else if (G.state === 'notebook' && pads.tab) nav(pads.tab, 0);
  const { x, y } = pads, ax = abs(x) > .55 && abs(x) >= abs(y) ? Math.sign(x) : 0, ay = !ax && abs(y) > .55 ? Math.sign(y) : 0; if (!still || (!ax && !ay)) rep = 0; else if (rep++ === 0 || (rep > 24 && rep % 7 === 0)) nav(ax, ay);
}
function input() {
  const I = G.sim.in, p = G.sim.s, k = (...c) => c.some(x => keys.has(x)); I.x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'); I.y = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp'); I.film = k('KeyE', 'ShiftLeft', 'ShiftRight'); I.swap = k('KeyQ') || mouse.m; I.next = false;
  if (mouse.l) { const dx = mouse.x - (p.x - R.cx), dy = mouse.y - (p.y - R.cy), d = hypot(dx, dy); if (d > 6) { const m = min(1, d / 30) / d; I.x = dx * m; I.y = dy * m; } } if (mouse.r && ++mouse.rt > HOLD_R) I.film = true;
  if (pads.on) { if ((pads.mx || pads.my) && ui.dev === 'pad') { I.x = pads.mx; I.y = pads.my; } I.film ||= pads.film; I.swap ||= pads.swap; }
  if (I.swap) G.tap = (G.tap || 0) + 1; else { I.next = G.tap > 0 && G.tap <= 12; G.tap = 0; if (I.next && G.sim.trade?.full) snd('move'); } // a tap chooses who leaves, a hold exchanges
}

// ---- simulation ------------------------------------------------------------------------
const RUMBLE = { hurt: [70, .25], celllost: [180, .7], host: [60, .2], boss: [350, .6], bossphase: [250, .6], bossdead: [500, 1], dead: [600, 1], tier: [160, .5], combo: [420, .9], sealno: [60, .2], sealbreak: [320, .6], sealburst: [450, .9], stolen: [180, .5], blow: [70, .35] }; // [ms, strength]
function rumble(k) { if (RUMBLE[k] && save.set.rumble && ui.dev === 'pad') pads.rumble(...RUMBLE[k]); }
let sore = 0;
const FEEL = { hurt: [2, 10], celllost: [7, 16], shake: [0, 24], bossdead: [16, 50], boss: [4, 40], host: [5, 0], tide: [0, 14], bossphase: [6, 26], dead: [14, 8], tier: [8, 10], combo: [14, 26], sealbreak: [4, 22], sealburst: [6, 34], stolen: [4, 6] }; // [hit-stop ticks, shake]
function events(s) { for (const e of s.events) { ui.onEvent(e, s); if (e.k === 'chain' && !(G.slow > 0)) { const slow = ui.fed && !G.sync; view.chain(e.d, !!ui.fed); ui.fed = 0; if (slow) G.slow = 90; snd(slow ? 'chainslow' : 'chain', e.x); } else if (['nodash', 'dashready', 'low', 'shock'].includes(e.k)) snd(e.k, e.x); if (e.k === 'hurt') { if (s.tick - sore < 12 && s.tick >= sore) continue; sore = s.tick; } if (FEEL[e.k]) punch(...FEEL[e.k]); rumble(e.k); } s.events.length = 0; }
function step() {
  const s = G.sim;
  if (menuWorld()) { if (G.it++ % 20 === 0) for (let i = 0; i < s.n; i++) if (s.on[i] && s.ty[i] !== 0) s.remove(i); s.in.x = (G.home.x - s.s.x) / 70 + sin(s.tick * .011) * .22; s.in.y = (G.home.y - s.s.y) / 70 + cos(s.tick * .008) * .16; s.lt_ = 0; s.step(); s.pending = 0; s.run.bio = 0; s.events.length = 0; }
  else if (G.state === 'play') {
    if (G.bot) G.bot(s); else input(); s.step(); events(s); G.peak = max(G.peak || 0, s.s.cells.length);
    if (s.over) { if (G.saved) { G.saved = false; drop(); } if (s.overT >= DEATH_T) over(false); }
    else if (s.done) { if (s.exitT > 110) { if (s.run.level >= STRATA.length - 1) over(true); else ascend(); } }
    else if (s.pending > 0 && !(G.slow > 0 && !G.sync)) openDraft(); // the first feeding moment plays out before a draft
  } else if (G.state === 'trans') trans();
}
// One fixed 60 Hz tick of the live game, whatever the display does.
function tick() {
  if (G.lock > 1 || (G.lock === 1 && !(['draft', 'dead', 'won'].includes(G.state) && (HOLD.some(c => keys.has(c)) || mouse.l || mouse.r || pads.ok)))) G.lock--;
  if (G.slow > 0 && G.state === 'play' && G.slow-- % 3) return; // the first chain of a run plays at a third of the speed
  if (G.state === 'won') G.win++; if (G.stop > 0) { G.stop--; G.ice = (G.ice || 0) + 1; return; } if (G.ice > 0) G.ice -= .125; step(); ui.tick(G.sim, G.state); hitStop();
}

// ---- drawing ------------------------------------------------------------------------------
let sent = null; // the uniforms of the last tick's picture
function draw(a = 1) {
  const s = G.sim, st = G.state, k = save.set.shake; if (k < 2) { view.shake = k ? min(view.shake, 10) : 0; const b = view.big, m = k ? 5 : 0; if (b) { b.kx = max(-m, min(m, b.kx || 0)); b.ky = max(-m, min(m, b.ky || 0)); } } // the push of a blast is shake too
  ui.hits = [];
  if (st !== 'trans') { const t = G.it - 20; R.zoom = 1; R.mosaic = st !== 'title' ? 1 : t < 20 ? 8 : t < 45 ? 5 : t < 70 ? 3 : t < 95 ? 2 : 1; }
  view.calm = !!save.set.flash; if (st === 'partner') view.snap(s); view.render(s);
  if (st === 'title') ui.title(titleItems(), G.sel, G.it, G.next?.s);
  else if (st === 'partner') ui.partner(starters(), G.sel, +G.seed ? G.seed : '');
  else if (st === 'seed') ui.seed(G.seed || '000000', G.sel, !!G.next);
  else if (st === 'notebook') ui.notebook(G.tab, G.sel);
  else if (st === 'won' && G.win < LIGHT_T) ui.light.draw(G.win, s);
  else if (st === 'dead' || st === 'won') ui.end(s, st === 'won', s.run.log, G.end?.better, endItems, G.sel, G.end?.peak, st === 'won' ? min(1, (G.win - LIGHT_T) / TREE) : 1);
  else if (st === 'play' && s.done) { if (s.run.level >= STRATA.length - 1) ui.light.flood(s, s.exitT / 90); }
  else if (st === 'trans') { if (G.tr.t < T1) ui.change(G.tr.from, G.tr.to, G.tr.t, G.tr.cells, G.tr.forced); else { const q = (G.tr.t - T1) / T2; ui.hole(round(R.w / 2), round(R.h / 2), R.h * .3 + q * q * R.w * .6); } }
  else if (['settings', 'pads'].includes(st) && G.back === 'title') { ui.black(); if (st === 'pads') ui.controller(padItems(), G.sel); else ui.settings(rows(), G.sel); }
  else { if (st === 'play') ui.hud(s); if (st === 'draft') ui.draft(G.cards, G.sel, s, G.lock); else if (st === 'pause') ui.pause(pauseItems(), G.sel, s, G.saved, G.gone); else if (st === 'pads') ui.controller(padItems(), G.sel); else if (st === 'settings') ui.settings(rows(), G.sel); }
  sent = view.uni(s); show(a);
}
function show(a) { shown = stat.part = a; R.end(a < 1 ? view.between(sent, a) : sent, a); }
// What the music feels: the hunters around you, 0 to 1. Counted a few times a second, and it follows slowly.
let near = 0, heat = 0, beat = 0;
function danger(s) { if (++beat % 20 === 0) { near = 0; for (let i = 0; i < s.n; i++) if (s.on[i] && THREAT[s.ty[i]] && abs(s.x[i] - s.s.x) < 260 && abs(s.y[i] - s.s.y) < 180) near++; } return heat += (min(1, near / (100 + s.run.level * 80)) - heat) * .02; }
const MOOD = { title: 'title', seed: 'title', partner: 'title', notebook: 'title', dead: 'gameover', won: 'victory' };
let last = 0, acc = 0, period = 16.667, shown = 1; const rec = new Recorder(), stat = { sim: 0, draw: 0, fps: 60, steps: 0, draws: 0, rec, report: () => rec.report() }; // rec: histograms (stat.js)
function advance(now) {
  const gap = now - last; if (gap > 0 && gap < 1000) rec.gap.add(gap); let dt = max(0, min(100, gap)); last = now; stat.fps += (1000 / max(1, dt) - stat.fps) * .05; period += (max(4, min(20, dt)) - period) * .1; if (abs(dt - 16.667) < 1.2) dt = 16.667; else if (abs(dt - 8.333) < 2.6 && abs(period - 8.333) < 1) dt = 8.3335; // steady on 60 and 120 Hz; the clock of a 120 Hz display was seen to jitter by 2 ms
  R.fast = period <= 15;
  const re = R.resize(); if (re) view.snap(G.sim); gamepad(); acc += dt; const a = performance.now(); let n = 0;
  while (acc >= 16.6 && n < 4) { n++; acc -= 16.667; stat.steps++; if (!G.hold) for (let i = 0; i < G.speed; i++) tick(); } if (acc > 60) acc = 0;
  // Camera and particles move per tick, in draw(). A display faster than that gets pictures in between: how far the time of this refresh is on its way from the last tick to this one.
  // At 60 Hz that is always the whole way.
  const w = period > 15 ? 1 : (acc + (abs(period - 8.333) < 1 ? 8.3335 : period)) / 16.667, a1 = w > .97 ? 1 : max(.05, w), more = !n && a1 > shown;
  const b = performance.now(); if (n) rec.sim.add((b - a) / n); if (n || re || more) { if (n || re) draw(a1); else show(a1); stat.draws++; const c = performance.now(); rec.draw.add(c - b); rec.work.add(c - a); stat.sim += (b - a - stat.sim) * .1; stat.draw += (c - b - stat.draw) * .1; }
  const s = G.sim, st = G.state, mood = menuWorld() ? 'title' : MOOD[st];
  if (st !== 'title' || G.it > 130) audio.setMusic(mood || (s.boss ? 'boss' : s.st.id), mood ? 0 : danger(s), mood ? 1 : s.s.cells.length); // the title opens in silence
  audio.setPaused(['draft', 'pause', 'trans'].includes(st) || (['settings', 'pads'].includes(st) && G.back === 'pause'));
}
// The Mac app keeps the display awake only while somebody is really playing.
let playing = null;
function awake() { const on = ['play', 'trans'].includes(G.state) && !G.sim.over && !document.hidden && document.hasFocus(); if (on !== playing) { playing = on; try { window.webkit?.messageHandlers?.play?.postMessage(on); } catch { /* older app */ } } }
function frame(now) { requestAnimationFrame(frame); idle = ui.dev === 'pad' ? idle + min(100, now - last) : 0; advance(now); if (idle > 2000 && cv.style.cursor !== 'none') cv.style.cursor = 'none'; else if (idle === 0 && cv.style.cursor === 'none') cv.style.cursor = ''; awake(); }
volume(); demo(); if (DEV) G.it = 200; requestAnimationFrame(frame);

// Test hooks: __game.go(level, cells, seed), .run(n) steps synchronously, .bot(), .draw(), .G, .stat
window.__game = {
  G, view, ui, R, pads, stat, draw, begin, save, advance, step,
  async bot() { const { drive } = await import('../tools/bot.mjs'); const st = {}; G.bot = s => { if (s.tick % 2 === 0) drive(s, st); }; },
  go(level = 0, syms = [], seed = 5) { begin('cnido', seed); const s = G.sim; for (const k of syms) s.addCell(k); if (level) { s.run.level = level; s.startLevel(); } view.snap(s); return s; },
  run(n) { G.sync = 1; for (let i = 0; i < n; i++) { if (G.state === 'draft') pick(0); if (G.state === 'trans') endTrans(); step(); ui.tick(G.sim, G.state); view.t++; } G.sync = 0; view.snap(G.sim); draw(); },
};
