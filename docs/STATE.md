# SYMBIOSIS: state of the project (direction v2)

User direction, 2026-12-26: more minimal, raw, less detail; Terraria-like procedural nature; more interlocking
systems; almost scientific/biology look; "too cute now"; start with single-celled organisms.
v1 (top-down forest with cute animals) is parked in attic/v1-forest and not used.

**Pitch:** You are one cell, 3.8 billion years ago. You cannot fight. You host other microbes inside you as
organelles; their metabolisms feed each other and defend you. Grow cell by cell, climb five strata, reach the light.

## Systems that interlock
- Terrain: destructible 4px tiles, one generator per stratum (chimneys, stromatolites, packed grains, soil + roots, leaf tissue). Detritus falls like sand.
- Chemistry: diffusing O2, H2S, sugar, plus light. Vents emit H2S, phototrophs emit O2, O2 burns anaerobes, sugar breeds prey.
- Metabolism: symbionts convert pools (sugar, O2, CO2) into ENERGY, which powers every ability.
- Body: soft body of cells. Cells are the health bar. One symbiont per cell. Dividing = level-up.
- Ecology: predators eat prey, phages infect everything, a phage tide rises from below as the clock.
- Biofilm: living walls you secrete. They stop both bosses' strikes.
- Matter: brine (acid, eats soft ground), oxygen gas, living mat; brine + oxygen flashes.
- Seal: every exit is plugged until the body is large enough and the boss is dead.
- Inks: attacks carry what the body holds; two inks react.
- Exits: six modifiers, each with an effect in every stratum.

## Art rules
- Flat ink colours, 1px membranes, stipple/hatching instead of shading, large dark negative space. No faces, no cuteness.
- Few colours per stratum + 4 fixed signal colours: energy ochre, oxygen pale cyan, sulfide olive, phage vermilion.
- Scientific furniture: magnification, scale bar, ruler ticks, leader-line labels, Latin names.
- Whole-number scaling, no blur, no smooth gradients.

## Stack
Plain ES modules + WebGL2, no dependencies. src/sim.js has no browser code (bot-playable). Mac app = Swift WKWebView (mac/).

## Status, 2026-12-28 (third build, after the user's first playtest; plan and contracts in docs/ROUND5.md)
- **Sealed exits** (src/seal.js): both ways out are plugged from the start, thin out with every cell, and break when a large enough body pushes. A living boss holds them shut; the tide bursts them. 1,400 worlds without failures, 28-cell bodies 100 of 100 swims.
- **Effects** (src/combo.js, src/view-fx.js): tiers 0-3 per partner change behaviour, attacks carry inks that react, three third-level combinations. Starving costs one tier and all colony-wide attacks.
- **28 new species** (src/fauna.js, src/art-fauna.js), a cast per stratum, one rare visitor each. Biology texts fact-checked, 15 corrected.
- **Sound**: every effect redrawn; tools/sfx.mjs measures them; docs/progress/sound-before-after.wav for the ears. Nobody has listened yet.
- **Settings**: FLASHES FULL / REDUCED. Not a photosensitivity test: never claim it is safe.
- **Balance**, Director's check, 100 runs each, offset 500000: smart 44%, random 20%, no producers 14%: all goals met. Systems' check, offset 1500000: smart 54% (goal 40-50), random 25% (15-30), no producers 14% (under 15). Smart deaths per layer: 3/5/14/10/24% of arrivals.
- **Speed**: step 1.4 ms median at 6,900 organisms, full stacks 1.5 ms at 6,000. Draw 0.8-1.0 ms median, single peaks over 4 ms.
- QA round 5: no blockers, nothing serious open (docs/QA.md).
- Known: flicker in an extreme leaf crowd was 32% of the screen at its worst moment (goal 20%); a tip can touch the body for a few frames when a seal breaks (tools/hud.mjs seal exits 1); the third level wakes in 38 of 100 smart runs, so it is not rare.
- Not tested by people: fun, difficulty, sound by ear, a real gamepad. Frame rate of the Mac app on a visible screen is unmeasured.
- The trailer (trailer/) shows the round 5 build.

## Rules
- No commits/pushes unless the user asks. Emails are Gmail DRAFTS only (sending is blocked by settings).

## Trailer 3 (2026-12-28)
Filmed with the round 5 build, 80 s. Old films and scripts: `attic/trailer-v2`. Bodies in the shots are staged (`trailer/bodies.js`), play is by the bot; `trailer/scout.js` finds moments.

## Round 7
See docs/ROUND7.md: eight organisms, five mechanics, seeds, one pixel size, a sound and a speed round.

## Round 6

Five optics, 28 new species (56 in all), food web, habitats, hiding in debris (`s.hid`), notebook, REDUCED under 12 percent flicker. Final win rates (100 runs each): smart 44, random 23, no producers 19 percent; the last one is over its goal of 15. Hiding: 56 percent fewer hits for 4 cells, 57 for 12, 34 for 22 (108 staged pairs each).
Flicker in REDUCED: about 7 to 10 percent on average, but the worst moment reaches 13 to 15 percent in some worlds of soil and leaf (6 seeds; the goal is 12).

## Merge of feat/perf (2026-12-28)
In: less garbage, faster organisms, smooth pictures at 120 Hz, a shoal in the background, and life more than 380 px above or below the player at half speed. Checked on the merged build: replay, whole ticks same at 60 and 120 Hz, species counts, hiding (56 and 57 percent fewer hits), flicker same as before on average. `tools/perf/ref.json` was recorded again after this merge.
