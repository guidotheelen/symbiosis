# Performance work: brief

Branch feat/perf, in its own worktree. The owner asked for ALL items below ("do all on a separate worktree").
Goal: an even frame first, then 120 Hz, then far bigger swarms. The look and the rules stay the same, except for item 4d.

## Ground rules
- Work only in this worktree. The main checkout is in use by another session (the game studio); never edit it.
- The remote is a PUBLIC repo. Commit here in small steps, one item per commit. Do not push, merge or tag until the owner says so in this session. No personal data or home paths in files.
- docs/STUDIO.md: its file ownership is for parallel teams and its "no git" rule predates this repo, so commits on this branch are fine. "No installs, no dependencies" still holds: ask before installing anything.
- The sim must replay exactly from a seed (Math.random is never used in it). Before the first change, record a reference from the baseline commit: a checksum of the full state (positions, velocities, hp, type, tiles, chemistry fields, cells) every 100 ticks, for several seeds, all five layers, with the bot and with 6,000 organisms. Every item except 4d must match it bit for bit. `bot.mjs replay` only compares a build with itself, so it does not prove this.
- Look at real screenshots (`tools/shot.mjs`) for every visual item.
- Measure before and after on the same machine state. Keep what helps; report what did not and drop it. Never run timing tests in parallel. Other checks may run in parallel, using at most half the cores.

## Baseline (M3 Pro, busy machine with load average about 14, Node 23 and headless Chrome, NOT WebKit)
| What | Result |
|---|---|
| Sim step, layer 4 of 5, 24 partners, about 6,000 organisms | median 2.3 to 2.5 ms, p99 6 to 15 ms |
| Draw including GPU wait, 4,000 organisms, 480x300 and 504x315 internal | 2.4 to 4.5 ms median, p95 3.6 to 6.5 ms |
| of which CPU | 0.5 to 1.5 ms |
| of which terrain shader | 0.7 to 1.5 ms |
| stepChem / stepLight / bfs / gradient / hash, per call | 0.35 / 0.08 / 0.12 / 0.03 / 0.06 ms |
| Garbage | roughly 3 MB per tick, including some from the test script itself |
| Profile of `bot.mjs stress` | organisms 40%, near 9%, stepMatter 7%, GC 4% |

- Same spike test later, with the machine quieter: median 1.58 ms, p99 2.94 ms, max 10.32 ms. Most of the p99 above was other programs. Record the load with every number.
- The slowest ticks differ between runs of the same seed, so they are not proven to come from the game. The periodic jobs are not the cause: they add under 1.2 ms.
- Budget in docs/STUDIO.md: sim under 4 ms at 6,000 organisms, draw under 3 ms.
- Tools: `node tools/perf/spike.mjs`; `node tools/shot.mjs out.png "const LV=3; $(cat tools/perf/draw.js)" 1440 900` (pass width and height as two arguments, zsh does not split a variable).

## Order and items
1. **Recorder (5a).** Frame-time histogram (sim, draw, whole frame, missed frames) in `__game.stat`, also printed by the Mac app's `--smoke` run. This gives the first WebKit numbers. Without it no claim about the shipped app is possible.
2. **Less garbage (3a).** Start with the closures given to `near()`, spreads like `...INK.k` in view.js, and `Object.create` per frame in `organisms()` of view.js.
3. **Faster organisms() (3b).** Group by type, neighbours next to each other in memory. The order of organisms decides the order of random draws, so reordering breaks replays: keep the processing order or only reorder read-only data.
4. **Fewer rectangles (3d).** `line()`, `circle()`, `disc()` in view.js: one instance per shape, same pixels.
5. **preserveDrawingBuffer (3e).** src/gl.js. Check trailer/camera.mjs (readPixels right after a frame), tools/shot.mjs, hud.mjs and the Mac snapshot. Frames without a draw must keep the old picture.
6. **Bake the terrain (3c).** Cache the still parts, redraw what changed. Noise, lamp and water move, so split still from moving first.
7. **120 Hz (5b).** `advance()` in main.js draws only when a 60 Hz tick ran. Draw in-between positions from the previous and current tick. Camera, particles and `view.t` advance per drawn frame today and must become time-based. Teleports, spawns and reused organism slots must not smear. Find out whether WKWebView caps requestAnimationFrame at 60 and whether a public API lifts it.
8. **Self-tuning effects (4e).** On long frames trim particles and small lights first, never organisms. Must not touch the sim.
9. **GPU swarm (4c).** Cosmetic microbes only. docs/ART.md applies: they must never read as food or threat.
10. **WebAssembly core (4b, 5c).** Diffusion is the easy start, but it is only about 0.09 ms per tick; the gain is in organisms() and near(). JS computes in f64 and stores f32, so f32 SIMD gives other bits: use f64x2 or scalar f64. Trig must stay bit-identical to JS, so call back or avoid it. No Rust here. Apple clang lists a wasm32 target but `wasm-ld` is missing. Giant swarms also need MAXM (7000, src/sim.js) and the 24000-entry view buffers raised.
11. **Sim on its own thread (4a).** main.js, ui.js, view.js, ui-flow.js and view-fx.js read live sim objects directly, and input writes to `sim.in`. Needs a snapshot format first. Look up whether SharedArrayBuffer works under the `symbiosis://` scheme (cross-origin isolation); do not assume it. Measure the added input delay.
12. **Sleepy far world (4d).** Last, in its own commit, because it changes the rules. Record new references, then run `npm test`, `node tools/bot.mjs 100 all`, `node tools/bot.mjs 100 all nomaker 300000` (must win under 15%) and compare win rates with the baseline.

## Done means
Each item is either in, with before and after numbers and its check, or dropped with the measurement that says why. Put the results in a table at the end of this file. Do not use Rattle: it only targets x86-64 Linux.

## Checks (added before the first change)
| Script | Proves | Its own noise |
|---|---|---|
| `node tools/perf/ref.mjs check` | The state of 34 scenes, every 100 ticks, equals the recorded reference: 5207d1a for items 1 to 11, the rules of item 12 since then. The old one: `git show 5525297:tools/perf/ref.json`. `record [tree]` makes a new reference after a change of the rules. | None. A radius changed by 0.005% in `near()` shows in 33 of 34 scenes. |
| `node tools/perf/pix.mjs A B [folder]` | 21 scenes, 24 frames each, are the same pixel for pixel in two copies of the game. | None |
| `node tools/perf/ab.mjs sim A B` | Speed of the simulation, rounds A B B A. Every tick keeps its fastest time over the rounds. | Under 1% (median), 5% (p99) at load 27 |
| `node tools/perf/ab.mjs draw A B` | Speed of one picture, script alone and with the GPU. The quietest of 16 short blocks counts. | 5% script; with GPU 6%, p95 up to 24%, when other programs use the GPU |
| `node tools/perf/half.mjs` | Pictures between ticks change nothing: whole ticks are the same at 60 and 120 Hz. | None |
| `node tools/perf/live.mjs` | The live game in a visible window, at the refresh rate of the display. | |

In `ab.mjs draw` the copy that is named second comes out 5 to 8% slower with the GPU, in either order: swap the two before believing such a number.

A frozen copy to compare with: `git archive 5207d1a src tools index.html | tar -x -C <folder>`.
A change stays when it gains 3% or more on the simulation or 5% or more on the picture, or removes garbage without costing time.

## Results
| Item | Verdict | Before -> after | Check |
|---|---|---|---|
| 1 Recorder (5a) | In: `__game.stat.report()`, src/stat.js; `--smoke` prints it with the time per picture including the GPU and what the display can do | First WebKit numbers, see below | Pixels same |
| 2 Less garbage (3a) | In. Closures out of `organisms()`, a small `hypot()` in place of `Math.hypot`, colours as arrays (`R.fill`), no `Object.create` of the living simulation | Tick, 6,000 organisms: garbage 1,211 -> 124 KB, median 3.06 -> 2.30 ms, p99 6.45 -> 5.28 (load 23-33). Full stacks: 1,733 -> 472 KB, 2.33 -> 1.93 ms (load 33-39). Picture: garbage 702 -> 427 KB and 1,035 -> 544 KB, script -3 to -10% (load 15-19), GPU time unchanged within its noise | State and pixels same, `hypot.mjs` 48.6 million pairs same |
| 3 Faster `organisms()` (3b) | Regrouping dropped, other work in. Slots sorted by type and place would save at most 0.14 of 1.39 ms, and slot order decides the random draws. In: local names for the arrays, no third look at a tile both moves already found free, no root for slow bodies | Tick against item 2, 6,000 organisms: median 1.29 -> 1.20 ms, p99 1.96 -> 1.93. Full stacks: 1.55 -> 1.50 ms, p99 2.22 -> 2.38 (load 18-24) | State same |
| 4 Fewer rectangles (3d) | Dropped. `line()`, `circle()` and `disc()` make 3 to 28% of the instances; the rest are bodies of animals | Ceiling, with all three drawing nothing: script 0.93 -> 0.86, 0.90 -> 0.80 and 0.87 -> 0.83 ms, with GPU within noise (load 10-11). One instance per shape gets part of that, and floats in a shader round differently from JS | Measured with a copy, nothing changed |
| 5 `preserveDrawingBuffer` (3e) | In: off. Small gain, no cost | Presented frames at 2880x1800 without a frame limit: median 1.99 -> 1.94 ms and, with the copies swapped, 2.02 -> 1.95 (load 20-25). Under the bar of 5%, kept because it repeats in both orders, is one word and saves a copy of the window per frame | Frame loop frozen for 1.5 to 2 s: the picture stays in Chrome (`shot.mjs`, which `hud.mjs` shares) and in the snapshot of the Mac app. Pixels same. `trailer/camera.mjs` reads in the same task as the draw, which stays valid |
| 6 Bake the terrain (3c) | Dropped. Only the contour of matter and its facets stand still; the lamp's shadows follow you, the ghosts and optics follow the camera, water and tide move | The terrain pass alone takes 0.25, 0.33, 0.29, 0.42 and 0.32 ms (vent to leaf, 480x300, load 14). With contour and facets free it takes 0.19, 0.21, 0.20, 0.24 and 0.25: a ceiling of 0.07 to 0.18 ms, before the cost of redrawing changed tiles | Measured with changed shaders in a test page, nothing changed |
| 7 120 Hz (5b) | In. Each instance has an owner that knows where it was one tick ago; an in-between picture is the same list with owners and camera moved back a part of that step (`R.own`, `R.end`). Nothing is worked out twice, a reused slot or a jump over 40 px does not slide. At 60 Hz the path is as before | Chrome window at 120 Hz, 8 s: 480 -> 961 pictures on 961 refreshes, 0 missed, script per refresh p99 4.4 -> 4.6 ms, mean of a refresh with a picture 2.15 -> 1.25 (load 11-18). At 60 Hz script +0.00 to 0.08 ms (load 15) | `half.mjs`: whole ticks same at 60 and 120 Hz in 21 scenes, 49 of 49 in-between pictures new in play. `pix.mjs` and state same |
| 8 Self-tuning effects (4e) | Dropped: there is nothing to trim | Ceiling, a running fight without any particle, shard or small light (450 of them gone): script and GPU 4.83 -> 4.81, 4.79 -> 4.72 and 3.75 -> 3.75 ms; swapped the same (load 18-19). A long frame would stay long | Measured with a copy, nothing changed |
| 9 GPU swarm (4c) | In, for the owner to judge: `shoal()` in the terrain shader. Rods of 2 to 3 px that run, stop and tumble, in patches, on open water only, one tone above the water they lie in. No script, no state; off with FLASHES: REDUCED and with `view.shoal = false` | New: 143 to 480 pixels of 144,000 change, all of them lighter, the brightest at luma 143. A whole picture on the GPU 0.35 -> 0.35, 0.48 -> 0.44, 0.41 -> 0.41, 0.57 -> 0.55, 0.43 -> 0.44 ms (load 23) | With the shoal off all scenes are the baseline, pixel for pixel. With it on, whole ticks are the same at 60 and 120 Hz. Every 4th tick of half a second looked at: rods drift, none jumps (28 to 36 pixels change per tick) |
| 10 WebAssembly core (4b, 5c) | Dropped. It can be built without an install: Apple clang makes the object, a script adds the export section | One diffusion: JS 90 -> 53 us in scalar f64, 58 in f64x2, same bits. That runs 3 times in every 4th tick: 0.03 ms a tick, 2%. The scan of `near()`, 600 looks: radius 2 JS 27 -> wasm 82 us, radius 30 79 -> 112, radius 80 226 -> 185 (load 18): one call into wasm per look costs more than the loop saves. Not built, so judged and not measured: all of `organisms()` in wasm. Calling back is not what stops it: 11,000 trig calls a tick at 3 to 7 ns extra is 0.03 to 0.08 ms. But that trig itself, about 0.2 of the 0.9 ms, stays in JS, and every animal would have to be written again in C with the same bits. MAXM and the 24,000 instances stay: nothing in the game asks for more | Benchmark on the arrays of a world with 6,000 organisms, nothing changed |
| 11 Simulation on its own thread (4a) | Dropped, not built | `symbiosis://` with COOP and COEP headers: `crossOriginIsolated` true, `SharedArrayBuffer` still undefined, so the state must be copied. What the picture reads is 1 MB; making the copy takes 1.9 to 2.4 ms where the tick takes 1.6; there and back 4.6 to 5.0 ms, p99 7.4 to 10 (Node threads, load 18). Input would show at least one refresh later (follows from this, not measured in a build). The live game misses no refresh at 120 Hz without it (seen with 2,257 organisms, not with 6,000) | One-off app build and a copy benchmark, nothing changed |
| 12 Sleepy far world (4d) | In, kept by the owner although one check is not met. It changes the rules: an organism more than 380 px above or below you lives every second tick, so at half speed. Bosses, the infected and the poisoned never sleep. Never sideways: at the edge of the world, or on a very wide screen, you would see it. In a tall, narrow window (higher than wide) the slow ones can come into view | Tick with 6,000 organisms: median 1.08 -> 0.93 ms (-14%) and with a full build 1.37 -> 1.17 (-15%), p99 1.64 -> 1.51 and 2.04 -> 1.78; swapped 1.06 -> 0.91, 1.36 -> 1.17, p99 1.62 -> 1.46 and 2.06 -> 1.78 (load 3 to 4). The slowest single tick is 5 to 7 ms with both, each run at another tick; three times it was higher with the new rules (13, 14 and 76 ms) and that did not come back in 12 more runs | New references recorded (`ref.json`), from here on `ref.mjs check` compares with these rules. 100 runs, old -> new: won 48% -> 48% (+-10). Without producers 16% -> 15% (+-7): the goal is under 15%, so it is just missed, and the old rules miss it too. `npm test` passes |

### First WebKit numbers (item 1, Mac app, M3 Pro, load 25, 4,000 organisms falling to 2,000)
- The clock of WebKit has steps of 1 ms: means are good, percentiles of short times are not.
- One tick 2.9 ms mean, one picture 2.1 ms script and 4.7 ms with the GPU, all script of a frame 5.0 ms mean, worst 12.
- 477 frames in 8 s with 4 refreshes missed: the page gets 60 frames a second on a display that can do 120.
- `crossOriginIsolated` is false and `SharedArrayBuffer` does not exist under `symbiosis://`.

### 120 Hz in the Mac app
WKWebView gives the page 60 frames a second on a 120 Hz display. The public headers of the SDK have no setting for it, and WebKit bug 294338, which asks for one, is open. A private preference is reported to lift the cap; it is not used here, that is a decision for the owner. Until then item 7 shows only in a browser that runs at 120 Hz.

## Third round (M3 Pro)
Kept items are measured in both orders and in two engines: Node (V8) and `jsc`, the shell of the JavaScriptCore in macOS. That is the engine of the Mac app, not the app itself. **Node alone misleads:** a table that gained there made the slow ticks slower in JavaScriptCore (see the direction table below).

All kept items together:

| | Node (load 11 to 25) | JavaScriptCore (load 6 to 10) |
|---|---|---|
| Swarm, median | 0.92 -> 0.88 and 0.93 -> 0.85 ms | 0.87 -> 0.78 and 0.86 -> 0.77 ms |
| Swarm, p99 | 1.54 -> 1.50 and 1.52 -> 1.42 | 2.01 -> 1.88 and 2.00 -> 1.90 |
| Full stacks, median | 1.14 -> 1.00 and 1.15 -> 1.01 | 1.01 -> 0.93 and 1.01 -> 0.92 |
| Full stacks, p99 | 1.72 -> 1.62 and 1.76 -> 1.64 | 2.36 -> 2.28 and 2.39 -> 2.26 |
| Garbage per tick, swarm and stacks | 105 -> 99 and 375 -> 184 KB | not measured |
| `startLevel`, layer 1 to 5 (Node: each in a new process; JavaScriptCore: one after the other) | 63, 82, 100, 78, 88 -> 53, 64, 80, 61, 65 ms | 66, 87, 106, 48, 81 -> 57, 73, 90, 34, 54 ms |

| Item | Verdict | On its own | Check |
|---|---|---|---|
| `scan()`: the loop of `near()` written out, no function called per neighbour | In | JavaScriptCore, swarm: mean tick 0.97 -> 0.89 ms | 34 scenes same |
| `stepMatter`: skips four still tiles at once | In | Node -2.4 to -3.6%; JavaScriptCore mean -3.5% swarm, -1% stacks (measured together with the `diffuse` below, which is 0 to 1% of it) | 34 scenes same |
| Dicty: closures out of its step | In, for the garbage | Stacks, which hold unnaturally many of them: 352 -> 184 KB per tick (Node). Time 0 to -6% in Node, none in JavaScriptCore | 34 scenes same |
| Start of a layer: noise skips cells too far away to matter, no bent coordinates where they are not used, `sweep` and `blk` without inner loops | In | See `startLevel` above | 600 worlds and 34 scenes same |
| Direction to you kept per field, and tables for sines | Dropped | Node gained. In JavaScriptCore the two together: swarm mean 0.92 -> 1.08 ms, p95 1.20 -> 2.12, median the same; stacks p95 1.44 -> 2.11. It comes from the direction table, in the first few hundred ticks; why is not known. The sines alone gain nothing | One edit at a time in `jsc` |
| `diffuse`: each field read once | Dropped | 0 to 1% of a tick, 0 to 3.5% of a layer start | Measured alone |
| Painters (`Pen`), `settle`, `rect`: tighter loops | Dropped, under the bar of 5% | Script of a picture, mean of four runs: stacks -4.4%, phage -4.0%, swarm -4.8%, sediment -5.2%. With the GPU within noise, garbage the same | 21 scenes were the same |
| Leaving out the SHARP pass | Dropped | Ceiling 0.02 to 0.11 ms of 1.0 to 1.6 ms (Chrome) | Measured without the pass |
| Neighbour masks, or skipping empty regions, for `diffuse` | Dropped | Mask 0.274 -> 0.259 ms plus 0.072 to make it. Fields are not zero in 94 to 97% of the rows | Measured with a copy |
| Tile lookup written out in the moves; a store for the corners of the noise | Dropped | Tick: swarm -2.7%, swapped +1.7%; stacks -0.9%, swapped -4%: noise. Layer start 0 to 4 ms | Node only |
| Slowest frames | Nothing to spread | Played run of 4,005 frames, fastest of three, before the change to the layer start: only the five layer starts take over 10 ms, the rest p99 3.0. The jobs every 4 and 14 ticks add 0.25 to 0.48 ms; moving them changes the replay | |
| Start of the game | Not changed | 166 ms script in Chrome: world behind the title 44, sprites 37, logo 35, shaders 28 | |

`node tools/perf/jsc.mjs A B` times two copies in JavaScriptCore. `node tools/perf/grid.mjs A B <folder>` measures enlarged pixels.
