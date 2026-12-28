# QA: play tests

Newest round first. Older rounds are unchanged, apart from their evidence paths.

# Round 6, final retest

2026-12-28, copy c5 (18:19). Changed since c4: hiding in debris, hunters that follow prey by smell in vent and sediment, the Aeolosoma rule. Pictures are not in the repository.

**Verdict:** no blocker. R6-4 and R6-8 are fixed. Two small new points, both about how hiding reads.

## R6-4, hiding in debris: fixed

- Hits while resting in a clump, 4 hunters, 10 s, 12 staged pairs: 31 with the clump, 66 without. Per stratum: mat 11 and 24, sediment 0 and 15, soil 20 and 27, so the soil gains least.
- The best clump of each map covers a body of 3 to 18 cells in 69 of 75 staged cases for at least 95 percent of the time, without enemies. The weak spot is one vent map with 10 cells or more.
- Under attack by 8 ciliates for 20 s you stay hidden 46 to 73 percent of the time, depending on your partners. Six kinds of partner at once wear the clump down most, 189 of 992 tiles left. There was no separate test of one blast that reveals you.
- A dash reveals you at once, three of three.
- The caption waits for the text of the stratum and comes once per run. In a natural run it appeared at 1100 ticks in the vent.

| # | Severity | What | Owner | State |
|---|---|---|---|---|
| R6-9 | minor | "HIDDEN, hunters lose your trail" stays on the screen for up to 4 s after a dash or after you leave, when it is no longer true | ux | Open |
| R6-10 | minor | After that one caption nothing on the screen says whether you are hidden, only a soft sound on entering. Part of the body has to stick out before you lose it, and you cannot see when | ux, art | Open, taste |

## R6-8, Aeolosoma: fixed

- Correction: my first test linked the worm wrongly, so "four of five links within 6 ticks" was too strong. With a worm linked as the game does it, c4 lost two to four links per crossing (three runs), c5 one on contact and one more only after 30 ticks (the same three runs).
- With a dash, three to four of five links die, on both copies. That is the rule: a dash kills what it touches.

## Vampirococcus

- On a purple bacterium in the vent it reads: it grabs, the bacterium hangs still at its mouth while the red body swells and shrinks, and after 150 ticks the bacterium bursts and its colour shows in the gut. FULL and REDUCED, staged.
- It still attaches to you as before. In both staged tries my own harpoon killed it within 16 ticks, so the slow drain on you and shaking it off with a dash were not seen again.

## Runs

| Start | Input, setting | Seed | Result |
|---|---|---|---|
| Title | controller, REDUCED | 582349 | won in 15 min 11 s, 20 cells at most, 61 kinds on the screen |
| Title | keyboard, FULL | 605636 | killed by the nematode in the sediment after 11 min 30 s |
| Title | controller, FULL | 710548 | killed by Clostridium in the sediment after 9 min 51 s |
| Title | keyboard, FULL | 713503 | killed by Didinium gargantua in the mat after 7 min 44 s |
| Soil, 17 cells given | keyboard, FULL | 21 | reached the leaf, killed there after 5 min 17 s |
| Soil, 17 cells given | controller, FULL | 34 | killed by Clostridium in the soil after 1.1 min |
| Soil, 17 cells given | controller, FULL | 58 | killed by Clostridium in the soil after 36 s |

- On c1 and c2 the bot won three of four natural runs, here one of four. Too few to call it harder, but a reason to look at the win rates of the final build.
- Continue in the middle of a run: twice, in the mat and in the sediment, both FULL. Same seed and tiers, no errors. It starts the layer again, as the title says, so what you gained in that layer is gone.
- In the stills, body, threats and ground were readable in all five strata in REDUCED and in the first four in FULL.
- No console error, no exception and no failed sound in any run.

## Not tested in the retest

- A natural FULL run from vent to ending on c5: all three died on the way. The only win was in REDUCED. FULL in the soil comes from runs that I started there, FULL in the leaf is one still, and the giant phage in FULL was not seen on c5.
- Win rates. My four natural runs are too few to say anything.
- Sound by ear, a real controller, a slow machine, the desktop app, a human player.

# Round 6: 28 new species, optics per stratum

2026-12-28, 15:56 to 16:45. Frozen copies of the live tree: c1 (15:56), c2 (16:13, after the art fixes), c3 (16:31, after the label fix), c4 (16:43, new logo only). Most staged work ran on c1. Natural runs were on c1 and c2, none on c3 or c4. Pictures are not in the repository.

**Verdict:** no blocker found. Eight findings, six of them fixed by the end of the round. R6-6 and R6-7, both minor, stay open.

"Natural" means from the title, with real key presses or a simulated standard controller, steered by the bot. "Staged" means that I placed the body and the animals, mostly with damage off and energy refilled.

## Findings

| # | Severity | What | Owner | State |
|---|---|---|---|---|
| R6-1 | should fix | The effects `dart`, `glass`, `squirt` and `land` were sent by the simulation but never drawn: no needles from Paramecium, no scales from Synura, no jet from the tube worm, no landing mark. Touch a Paramecium, dash into a Synura | art | Fixed on c2, all four seen from their real trigger, FULL and REDUCED, springtail landing included. In REDUCED the jet is only a few dots |
| R6-2 | should fix | Sediment outside the line of sight: water and stone were equally dark, median brightness 21 and 26 of 255 | art | Fixed on c2: 44 and 26 |
| R6-3 | should fix | Bursaria in FLASHES REDUCED had no visible mouth, and the mouth is its only warning | art | Fixed on c2 |
| R6-4 | should fix | A debris clump does not hide you. Resting inside one, 4 hunters at 85 to 110 px, 10 s: 65 hits, and 71 with the clump taken away (12 staged pairs, small sample). In the code the hunters follow the route map, which ignores clumps, and `inFloc()` is never called. The contract only promises that small life hides in clumps | Director decides, then ecology or systems | Fixed on c5, see the final retest |
| R6-5 | minor | The label "Shut until the giant phage dies" can lie across the phage. Seen once, natural, seed 260500 | ux | Fixed on c3: 201 staged frames with the phage passing the plug, label always shown, never on the phage. Not replayed with the seed |
| R6-6 | minor | Some sounds are skipped because they are not drawn yet: 10 of 13,757 requests in 30 s per stratum. The first stroke of the light layer in every stratum (audio: it asks again on the next beat), four in the first 2.4 s of the vent, the first `f_swallow` in the sediment. Audio draws `f_swallow` ahead for the mat only, but by the code Actinosphaerium, Blepharisma, Bursaria and Collotheca use it in the sediment, soil and leaf too | audio | Open, no action needed for release |
| R6-7 | minor | Paramecium swimming forward: the groove rolls, but the path is a shallow wave, 4 px sideways over 81 px in 107 undisturbed ticks (c3). It reads as rolling, hardly as a spiral | ecology | Open, taste |
| R6-8 | minor | Aeolosoma: touch only the tail and it works as described, one link lost and four swim off. Swim across it from the side without a dash and four of the five links die within 6 ticks, because every link you touch drops the last one. Staged, c3 | ecology | Fixed on c5. The numbers here were too strong, see the final retest |

## 1. Whole run

- Natural, controller, c1, seed 260500: won in 17 min 25 s of play, 62 kinds on the screen. Round 5 had 34 in its winning run.
- Natural, keyboard, c1, seed 758820: killed by the nematode in the sediment after 8 min 46 s.
- Natural, controller, c2, seed 73146: won in 12.5 min of play with 25 cells at most.
- Natural, keyboard, c2, seed 489282: won in 17 min 37 s of play, 62 kinds on the screen.
- In the stills I looked at, two or more per stratum, you, the red threats and passable ground could be told apart everywhere except R6-2. The loose brown clumps read as loose in all five strata: ragged, with gaps, and brighter than the dull patches in the depth.
- The prompt "HOLD E, swim away" can lie across the legs of the phage. It is placed next to your body, and the phage hangs right above it. Seen in one still, taste.
- The bot steers from the game state, not from the picture. The judgement on readability is mine, from stills and film strips.

## 2. The 28 species

All 28 were filmed, each in at least one special state. Staged, on c1 unless the table says otherwise. Usually I placed the animals, sometimes with a starting value set, and the state then came from the rules of the game.

| Species | Seen | Does the picture tell it? |
|---|---|---|
| Allochromatium | crowd turning at the edge of the sulfide | yes, as a crowd that stays in the cloud |
| Magnetospirillum | crowd swimming one way | yes when lit, hard to see in the dark |
| Kentrophoros | harvest beside you | yes |
| Peranema | whip pointing at its meal | yes |
| Stentor | shut to a ball, swimming free, cut and regrown | yes, though the ball partly hides behind you |
| Paramecium | forward, backing up, darts | darts yes (c2), spiral hardly, R6-7 |
| Didinium | snout in prey, full, cyst | yes |
| Dileptus | trunk drawn back, lash | yes |
| Blepharisma | giant | yes. Fleeing from light not seen, my test light killed it |
| Bacillaria | raft to line | yes |
| Synura | burst into cells, new colonies | yes, scales on c2 |
| Nostoc | crust, waking, feeding | yes. I set the crust myself for the waking |
| Actinosphaerium | hauling you in | yes |
| Actinobolina | tentacles out | yes |
| Coleps | pack on the scent of a wounded animal and of you | yes |
| Bursaria | sucking, full | yes, REDUCED on c2 |
| Aeolosoma | tail let go, rest swims off (c3) | yes, but see R6-8 |
| Chaetonotus | gripping, egg | weak: small, the grip looks like standing still |
| Cyclops | jerk, egg sacs | yes |
| Lamellibrachia | plume shut, jet | weak: thin jet, in REDUCED a few dots |
| Difflugia | crawling, house broken by three dashes (c3) | yes |
| Vampyrellid | drinking your cyanobacterium | yes |
| Closterium | tipping, cut in two | yes |
| Dugesia | eating, cut, both halves whole again | yes |
| Tokophrya | sucking, young swimming off | yes |
| Collotheca | folding shut, opening | yes |
| Arrenurus | towing you | yes |
| Plumatella | crowns, crowns gone, seeds, growing again | yes |

## 3. Warnings, FULL and REDUCED

- Phage needle lane: clear in FULL and REDUCED, on c1 and again on c3. Worm charge lane: clear in both on c1, on c2 looked at again in REDUCED only.
- Dileptus, Actinobolina, Collotheca, Actinosphaerium, giant Blepharisma, Lacrymaria, Dinophysis and Milnesium: clear in both, looked at again on c2 after the rule for dark lines changed.
- Hydra did not strike in my setup, so its warning was not judged in round 6.

## 4. Switch of optics

- All four transitions: bright field, new ground at 84 ticks, new light at 104 ticks, then you can swim.
- Skipping with Enter, Space, Esc and controller A, B and Start: the first press opens the field, the second goes straight to play in the new light. Two quick presses work too. A third press of Esc or Start pauses, as in play.
- Continue shows the same switch and ends in the right light.

## 5. Notebook and captions

- 64 entries, no text cut off at 480x300, 640x360, 512x320 and 400x250. Arrow keys, mouse, wheel, d-pad, stick and shoulder buttons work.
- All nine helper events put a caption on the screen: magneto, kentro, nostoc, wmite, nocti, asgard, physar, elysia and mite. Elysia first shows its visitor line and then its helper line (c3).
- "Swallowed ... Kill it now and both feed you" appeared for Didinium, Peranema and Bursaria, "Cut in two. Both halves grow back" for Stentor and the planarian.

## 6. Hiding and luring

- **Hiding:** not on these copies, R6-4. Fixed on c5.
- **Luring:** clear for Dileptus only, 14 hits instead of 27 with prey beside it. The others are within the noise of so small a test (15 s, 4 seeds), without and with prey: Lacrymaria 32 and 23, ciliate 146 and 124, Bursaria 57 and 49, Philodina 51 and 59, Hydra 12 and 17, Dinophysis 0 and 0. The "Swallowed" caption hints at it. Whether a new player finds out alone needs a real player.

## 7. Saves from round 5

- One real save, made by playing the round 5 build and leaving through pause: same layer, seed, partners, tiers and time after Continue. The number of known partners and species in the save went on from 18 to 22; I did not open the notebook with it. New Run after that starts clean.
- Five staged saves, one per stratum: all load.
- Damaged, empty and wrong version: no Continue on the title, no error.

## 8. Errors and speed

- No console error and no exception in the natural runs on c1 and c2, nor in the staged work on c1 to c4.
- Slow frames in play, above 25 ms: 27 of about 77,600 (keyboard, c1, longest 83 ms) and 35 of about 68,100 (keyboard, c2, longest 100 ms). Round 5 had none, but this time several browsers ran at once, so this is not a clean measurement. Memory went from 21 to 32 MB in 22 minutes and two runs.

## Not tested

- Sound by ear. Nobody has listened to anything.
- A natural run on the newest build. c3 and c4 differ from c2 only in the plug label and the logo; c4 was opened up to the partner choice, without errors.
- A real controller, a real display, a slow machine, and the desktop app.
- A human player. All play is by the bot or staged.
- Flicker: the numbers are art's own, not checked by me. Art reports FULL in the soil and leaf slightly above its goal of 20 percent, and REDUCED in the soil at 11.9 of 12.
- Win rates and balance.

# Round 5: seal, extreme effects, many animals, new sounds

2026-12-27 23:51 to 2026-12-28 00:47. Frozen copies of the live tree: b1 (23:51), b2 (00:13:02), b3 (00:14:37), b4 (00:24:47), b5 (00:26:58), b6 (00:35:47), b7 (00:39:25), b8 (00:46:13). The rules were still being tuned, so there are no win rates here. Most staged checks ran on b1 to b3 and were not repeated on b8. Pictures named `R5/...` are not in the repository.

**Verdict:** no blocker found, and nothing serious left open. The one serious finding (your own body vanished under large animals) and the misleading boss text at the exit are fixed and looked at again.

"Natural" means from the title, with real key presses or a simulated standard controller, steered by the bot. "Staged" means that I placed the body, the partners or the enemies, often with damage off.

## The four remarks

| Remark | Result |
|---|---|
| Hole at the top | Passed in all five layers. The way up is visibly plugged, the text says how many cells are missing or that the boss holds it, and a large enough body breaks it in under 2 s. |
| Effects more extreme | Passed. Same place, same partners, 6, 11 and 21 cells, old version above, new below: `R5/ON.png`. |
| More animals | Passed. One natural victory (seed 65471) put 34 kinds on the screen over five layers, bosses included. |
| Dull sounds | Not judged: nobody can listen. The sounds are requested at the right moments, without errors. |

## Findings

| # | Severity | What | State |
|---|---|---|---|
| R5-1 | serious | With 3 to 8 cells, large red animals hid your own outline. Staged. `R5/cover.png` | Fixed. Complete in all 6 stills on b3, `R5/RE2.png` |
| R5-2 | small | "Mycorrhiza starves" with a full energy bar | Fixed, one picture in the soil on b3, `R5/my.png` |
| R5-3 | small | The label at the screen edge said "sealed" for an exit you could already break | Fixed, now "Way up: ...", `R5/SET.png` |
| R5-4 | taste | Hunter, mycorrhiza and nitrogen fixer were dull at tiers 0 and 1 | Better. Nitrogen fixer now heals in a visible green pulse on b5, `R5/rz1b.png`; the other two, `R5/RE1.png` |
| R5-5 | taste | Purple toxin covered most of the picture | Better in three stills on b5, `R5/V5.png` |
| R5-6 | small | Prometheoarchaeum gives a partner that needs oxygen, in a layer without any | Fixed in the text on b6: "That one needs oxygen, higher up." Read in the code, not on screen |
| R5-7 | small | Elysia stayed shut in water with light 0.23 to 0.27 | Fixed, opens and heals at 0.26 on b5 |
| R5-8 | small | Leaf, seed 11, left exit: a 35-cell body placed across the wall under the stoma hung there while holding up. Staged. `R5/v_big4.png` | Fixed. On b6 it is out in 2.8 s |
| R5-9 | small | In a window of 320x240 the outer division cards are cut off and the pause texts overlap. Fine from 480x270. `R5/ZS.png` | Left as it is: ux says the Mac app cannot be made smaller than 800x500 |
| R5-10 | taste | Light bacteria alone at tier 3 kept the screen grey, `R5/T_t_vibrio.png` | Better on b6, `R5/V6.png` top row |
| R5-11 | should fix | While the boss lives, a small body at the exit read "9 more cells" and "Go up", but only the death of the boss opens it, at any size. `R5/V6.png` bottom row | Fixed: the plug names the boss, `R5/V7.png` (b7) and `R5/V8.png` (b8) |
| R5-12 | small | 3.3 s after the phage died the tip still said "The way out opens when the phage dies", beside a plug that said "Push up to break it". Staged, `R5/V8.png` bottom right | Fixed according to ux, read from the game state. Not rechecked by QA |

## The way up

- **Too small, half grown, large enough:** staged with a real W key in all five layers, `R5/S1.png`. The plug gets thinner as you grow.
- **Boss alive:** "The nematode holds it shut" and "Shut until the giant phage dies", at any size since b7. When I set the phage's health to zero while the tide was at the top, the plug fell apart within 2 s and opened after a push. For the worm, natural runs only: the way opened after its death each time.
- **Tide forces it:** vent, mat and soil. It bursts well before the red water reaches you, and says so. A body that stays idle below loses its first cell about 14 s later.
- **Pressing against it for 3 minutes** as a small body (vent, sediment, leaf, damage off): no trap, you can swim back down.
- **Oxygen under the stoma:** 30 s without a mitochondrion, no damage. It reached 0.92 for a moment and was at 0.74 and slowly rising at the end. No phage was alive in this test.
- **35 cells** go through in every layer.
- **Dying in the exit** is not possible in my test: once you are through, 0.5 health in every cell and the tide on top did nothing.
- **Animals that pull you in** can, with the usual enemies around, kill 6 cells that keep pressing against a closed seal: two hydras took 8 s, two Philodina 6 s, one noose cost 3 cells in 14 s. Swimming away after 2 s kept all three bodies alive for the next 7 s, but cost 3, 4 and 5 of the 6 cells. Staged, two animals right beside the exit, in the leaf and the soil.

## Effects

- Tiers 0 to 3 were filmed for all ten partners. Tiers 2 and 3 are clearly different and extreme for each. Tier 0 of the producers is quiet by nature.
- Card texts, read against the code only for the numbers I looked up: Cable 1.2 s ("every second"), Column 4.3 s ("4 s"), web 3, 8 and 20, regrowth 20 s, Venom 1.8 times ("twice as wide"). Regrowth gives more than it promises: it grows new cells up to the size the exit needs, not only lost ones. The other texts were not checked.
- **Bosses.** 35 cells at tier 3, staged: worm dead in about 10 s, phage at 34% after 64 s. Three partners, damage on: the body died after 25 to 29 s and the boss kept over 99%. The red warning lane stays readable in both, `R5/BW.png`.
- **FLASHES REDUCED and SCREEN SHAKE OFF**, set with keys in the real menu. Same 25 cells for 15 s: frames in which over a quarter of the screen changed brightness went from 19 of 901 to 0. The shake setting is stored; I did not measure the movement. This is not a photosensitivity test.

## Animals

- **Thief (Dinophysis):** you see the straw, a dash breaks it, killing it gives the partner back and swimming there takes it in again. It is slow enough to catch. If the cell was filled meanwhile, the partner waits outside. If you leave the layer, it is lost.
- **Mite:** 7 partners against 30 Clostridium. With it no cell lost, without it dead within 12 s; two runs each, same result.
- **Streptomyces:** same attack, 6 of 8 cells left after 18 s; without it dead.
- **Noctiluca** stunned 20 of 20. Four **Vorticella** against 40 phages: 2 of 3 cells left, both at full health; without them 1 cell, at 41%.
- Not measured: springtail, Physarum and Volvox. Nothing I saw ruined the fun, but the bot cannot be annoyed.

## Natural runs

| Input | Build | Seed | Result |
|---|---|---|---|
| keys | b1 | 310057 | died in the mat, 5.2 min |
| keys | b1 | 295119 | victory, both bosses, 13.2 min |
| controller | b1 | 928217 | died in the soil at 13.1 min, past the worm |
| controller | b1 | 766374 | died in the leaf at 12.8 min, past the worm |
| keys | b3 | 65471 | victory, both bosses, 13.4 min |
| controller | b4 | 508483 | died in the vent, 1.4 min: starving, then killed by Clostridium |
| controller | b6 | 838807 | died in the sediment, 7.3 min |

The deaths I filmed can be followed: you see what is on you, and the text names the cause.

## Breaking it

- **Continue:** natural in the mat and the sediment (same seed, cells and syntrophies), staged in all five layers after a reload. A syntrophy came back in the three layers where I checked it on b6.
- **Damaged saves:** 51 variants. 48 are dropped, 3 load and play (changed seed, exit key or clock). Four damaged settings files: the title and notebook still open. No console errors.
- **Windows** from 320x240 to 3840x2160 and upright 600x1200, also during the draft and pause: only R5-9.
- **Frame time:** 16.7 ms median. In play no frame over 25 ms; single longer ones, up to 183 ms, when a screen or layer starts.
- **One layer, 35 cells, all effects:** 10 minutes in the soil, damage off: at most 1,252 organisms, slowest frame 16.8 ms, memory 21.7 to 23.4 MB after clean-up. Flat.
- **Memory:** in natural play without clean-up it rose from 18 to 27 MB in 15 minutes and from 19 to 27 MB in 21. After a forced clean-up on the title, 28 to 29 MB in all three browsers, 19 to 41 minutes old; my own recorders are in that number. Small, but not proven flat over 20 minutes.
- **Sounds:** fire in the right game state; pushing a closed seal asks for its sound in all five layers. `hit` is asked for about 280 times a second. Audio reports that this pushes nothing out in an offline render; I did not check that.
- No console errors in any run whose log I read.

## Not tested

How anything sounds. Play by a person, so fun, fairness and difficulty are open. A real controller, a slow machine, GPU time. The desktop app. The final build in a full run, and 20 minutes in one layer. The death of the worm while the tide is at the very top was only seen in natural runs.

# Round 4b: release candidate 2

Frozen copy `rc2`, 2026-12-27. Pictures named `E5/...` are not in the repository.

**Verdict:** no blocker. R4-1 to R4-6 are fixed. One new finding should be fixed: in the worm fight the boss bar jumps about.

## New finding

> Director, after round 4b: R4b-1 was fixed (0 moves in 116 warnings, tools/hud.mjs; one worm and one phage fight viewed). QA has not re-tested it.

**R4b-1, should fix: the boss bar and its advice jump during the worm fight.** They no longer cover the boss, but they move too often to read.

- In the worst stretch I saw, "Swim away and HOLD E" went from the top to the bottom edge and back within half a second, during one lunge warning (`E5/strip_123.png`, `E5/strip_126.png`, `E5/strip_131.png`).
- Elsewhere the bar shrinks to a quarter of its width, follows the worm in 6-pixel steps along the top, then drops to the bottom edge (`E5/strip_088.png` to `E5/strip_102.png`; overview `E5/stripA.png`).

| Same recorder on every drawn frame | rc2 | rc1 |
|---|---|---|
| Worm, staged: moves per minute | 45 (233 s) | 11 (158 s) |
| Worm, staged: warnings in which the bar moved | 19 of 30 | 3 of 19 |
| Phage, staged: moves per minute | 12 (219 s) | 4 (144 s) |
| Worm, longest natural fight (50 s): moves per minute | 71 | not measured |

- The phage fight is mostly calm, though one staged fight reached 26 moves a minute. The energy diagram also changes side or size 10 to 16 times a minute in the staged worm fights, sometimes for only a third of a second.
- Cause, by the code: `slot()` in `ui.js` looks for a new place as soon as the current one is touched. Suggestions: do not move the bar during a warning, keep each place for at least a second or two, and keep one width.
- This is a matter of comfort. The aim lane itself stays visible, and both natural victories came through both fights.

## Earlier findings

| # | Result | Evidence |
|---|---|---|
| R4-1 | Fixed. "Swim away and HOLD BIOFILM", "OK select", "BACK". | `E5/pd_L2worm.png`, `E5/pd_quit_pause.png` |
| R4-2 | Fixed. "Starving. Eat. Weak attacks, no healing.", also in a boss fight. | `E5/b_low_calm.png`, `E5/b_low_boss1.png` |
| R4-3 | Fixed. In both boss fights the partner-death text stayed readable for 3 s; IGNITION for 5 s in the worm fight. It counts as seen only afterwards. | `E5/b_shock2_1.png`, `E5/b_shock4_1.png`, `E5/b_ign_1.png` |
| R4-4 | Fixed. The partner-death text stays for 3 s outside a fight too. | measured, no picture |
| R4-5 | Fixed. NEW RUN asks for a second press. | `E5/sv2_press1.png` |
| R4-6 | Fixed. The energy note is hidden while paused. | `E5/b6_before.png`, `E5/b6_pause.png` |

## Save and continue

All passed.

- LEAVE TO TITLE, reload and CONTINUE give the same seed at the start of the layer, with keys and with the pad. Closing the page in mid-layer keeps the run.
- CONTINUE is gone after a death, after a victory, and after closing the page during the death scene. Six damaged or old saves are dropped.
- NEW RUN: the first press only changes the text, and moving away resets it. Going back from the partner screen, then reloading, leaves the kept run byte for byte the same. It is replaced only when a partner is picked.

## Runs from the title

| Input | Seed | Result |
|---|---|---|
| keys | 701420 | victory, 12 min 21 s, both bosses |
| keys | 506693, continued after a reload | died in the soil, 12 min 36 s, past the worm |
| keys | 885089 | died in the leaf, 10 min 18 s, past the worm |
| controller, set up first | 142015 | victory, 16 min, both bosses |
| controller, set up first | 82153, continued after a reload | died in the mat, 4 min 24 s |

- Three more runs were still going when I stopped them. All three deaths were by Clostridium. The rules did not change since rc1, so I read nothing into that.
- No console error, exception or stuck screen in any session.

## Staged and not tested

- **Staged with hooks:** low energy, partner death, ignition, damaged saves, the death before closing the page, the pause note, and the boss fights in the comparison table (cells healed, boss kept alive, the project's bot steering).
- **Real key events or the simulated pad:** the runs from the title, the menus and the save tests. The project's bot chose where to swim.
- **Not tested:** people, sound, rumble, a real controller, a standard-layout pad, other window sizes than 1280x800, the Mac app, touch.

---

# Round 4: the full new version (rc1)

Frozen copy `rc1`, 2026-12-27. Pictures named `E4/...` are not in the repository.

**Verdict:** no blocker. Six runs from the title ended in four victories and two deaths, with no error, freeze or stuck screen. Three things should be fixed, all of them text.

## Findings

| # | Rating | Finding | Evidence |
|---|---|---|---|
| R4-1 | should fix | A controller that needs setup gets prompts no player can read. With Biofilm on a trigger, both bosses say "Swim away and **HOLD AXIS 5**". Buttons appear as "BUTTON 2". This is the main boss advice, on the pad type the setup screen exists for. The action name ("HOLD BIOFILM") or the name of the trigger would do. | `E4/pd_L2worm.png`, `E4/pd_L4titan.png` |
| R4-2 | should fix | When energy runs out, the screen does not say that defenders are weak. The body turns grey, the bar empties and the plate says "Starving. No sugar left. Eat." That explains the cause and the cure, but not that defenders fire at a quarter of the rate and hit half as hard, or that healing stops. In a boss fight only the word "starving" blinks. The rule itself exists, but only as one of the rotating tips in the pause menu ("Without it, defenders fire slowly and weakly"). | `E4/st_low_calm.png`, `E4/st_low_boss.png` |
| R4-3 | should fix | During a boss fight the "Its partner died. It stops for 10 s." text is not shown; the boss bar takes its place. A fight is where a partner is likely to die. The same goes for IGNITION, and that text is then marked as seen, so by the code it never comes back. | `E4/st_shock1.png`, `E4/st2_ign1_late.png` |
| R4-4 | nice to have | Outside a fight the partner-death text can be gone within 2 s. The freed guest is offered back at once, and rehosting it replaces the text. | `E4/st_shock0.png`, `E4/st_shock0b.png` |
| R4-5 | nice to have | "NEW RUN" replaces the kept run without asking. The title does say "Replaces the run you left", and going back from the partner screen keeps the run. By the code it is replaced as soon as a partner is picked; I did not play that step. | `E4/sv_newrun.png` |
| R4-6 | nice to have | The pause window covers only part of the note above the energy diagram, so a loose end such as "comes from above." sticks out beside it. | `E4/pd_quit_pause.png`, `E4/pd_pause2.png` |

## 1. Dodging

**No regression in phase 2 with real keys: 81% evaded, against 79% before.** The Systems script does show a real drop of about 5 points, traced below. Key events, 300 ms after the lane appears, 12 and 16 cells, natural terrain, energy kept above 25 unless stated. Both builds got the same settings and seeds.

The aim locks on the same ticks in both builds (16 for the lunge, 30 and 12 for the needles), so the timing is indeed unchanged. Evaded:

| Worm, dash | rc1 | round 3 build |
|---|---|---|
| Phase 2, first seeds | 144/180 | 142/180 |
| Phase 2, new seeds | 246/300 | 237/300 |
| **Phase 2, together** | **390/480, 81%** | **379/480, 79%** |
| Phase 2, energy 10 at the warning | 44/60 | 44/60 |
| Phase 2, energy 3 at the warning (rc1 low state; a dash needs more than 3, so it can be refused) | 47/60 | 40/60 |
| Phase 1 | 384/450, 85% | 402/450, 89% |

- Swimming aside in phase 2: 126/180 in rc1, 117/180 before.
- I did not find the exact 66% result. A file of the Systems script shows 61% and 69% (12 and 16 cells) for an earlier build, with 60 lunges per size. That few lunges is good for about 12 points either way.
- With 400 lunges per size the same script gives, for 12/16 cells: phase 2 from 76/70% to **68/68%**, phase 1 from 74/74% to **71/65%**. So 66% is close to what the script really gives for rc1.
- **Cause in the script:** the new `const recoil = .3 * m` in `sim.js` (at rest, the nucleus is no longer pushed by its own cells). In a private copy with the old `.3` the script gave 78/74% and 78/73%.
- **With real keys** that change made no clear difference: phase 1 gave 258/300 with the old recoil and 253/300 with the new, on the same seeds. The phase 1 gap between the builds in the table is borderline.
- I would not change anything for this. If Systems wants the points back, `recoil` is the line to look at.

**Phage, phase 2:** no regression. Hits out of 342 attempts per build and needle, swimming and dashing together, 12 and 16 cells:

| | rc1 | round 3 build |
|---|---|---|
| First needle | 2 | 15 |
| Repeat needle | 22 | 16 |

**"Swim away and HOLD E":** 1 hit in 65 worm lunges and 0 in 65 needles on rc1 (phase 1, 12 cells). **R3-1 is fixed:** starting from 48 energy, the median spent before the strike fell from 24 to 4 for the worm and from 42 to 11 for the phage (25 attempts each, both builds measured the same way).

## 2. Runs from the title

Menus, drafts and steering all went through key events or the simulated pad. The project's bot decided where to swim; my script turned that into keys about 30 times a second. So these runs test the game, not how hard it is for a person.

| Input | Run | Result |
|---|---|---|
| keys | seed 590271 | victory, 17 min 4 s, 24 cells |
| keys | seed 443631, continued after a reload | killed by Didinium in the mat, 7 min 57 s |
| keys | seed 471219 | victory, 16 min 47 s |
| keys | seed 696477 | killed by a bacteriophage in the mat, 6 min 8 s |
| keys | seed 116445 | victory, 19 min 59 s |
| controller | seed 580239, continued after a reload | victory, 18 min 2 s |

- Every victory passed both bosses. I looked at one death scene, two divisions and one victory zoom frame by frame: no lost body, no cut, no leftover text (`E4/n3_death1_*.png`, `E4/n2_div1_*.png`, `E4/n2_vic*.png`).
- The end screen names the cause: "Killed by Didinium. Your nucleus died, and the other 5 cells with it." (`E4/n1_dead0.png`).

## 3. Continue

All checks passed.

- Quit in the middle of the mat through LEAVE TO TITLE, reload the page, CONTINUE: same seed and the start of that layer, with keys and with the controller. The menu says "From the start of this layer" beforehand (`E4/n1_quit_pause.png`, `E4/n1_reopen_title.png`, `E4/n1_resume1.png`).
- Closing the page during play, without the menu, also keeps the run.
- After a death and after a victory CONTINUE is gone and the title says BEGIN. Closing the page during the death scene does not bring the run back (that death was staged).
- Six damaged or older saves (cut off, empty, `null`, older version, layer 99, unknown partner) are dropped silently, and the title works.

## 4. Controller (simulated)

- The pad was made awkward on purpose: unknown layout, the d-pad on one axis, a trigger that reads 0 until first touched, and moved buttons.
- From "Unknown controller layout" on the title, through Settings and all 11 setup questions, to the end screen: every step worked (`E4/pd_s0_title.png` to `E4/pd_s7_lit.png`).
- D-pad, Back and Pause work. Switching the pad off pauses with "CONTROLLER DISCONNECTED", and play resumes when it returns (`E4/pd_lost.png`).

## 5. New rules on screen

- **Fed defender:** clear. "Proto-mitochondrion feeds cnidocyst", then two thick yellow harpoons instead of one thin white one (`E4/st3_harp0_0.png`, `E4/st3_harp1_0.png`). I compared only the harpoon.
- **What you trade away:** clear. The plate shows OUT and IN as chains, and each tap on Q moves to the next guest (`E4/st3_trade0.png` to `E4/st3_trade3.png`). Tapped with real keys; not tried on the controller.
- **Weak body:** see R4-2.
- **Ignition, partner death, "It wells up from below":** readable at 960x600, 1280x800, 1440x900 and 1920x1080, with no overlap outside boss fights (`E4/st4_*.png`). In a fight, see R4-3.

## 6. Errors and frame time

- No console message or exception in any session.
- In the leaf and the soil, the busiest natural scenes, no frame of play took longer than 25 ms (about 100,000 frames at 1280x800). Smoothed work per frame peaked at 2.3 ms for the simulation and 1.1 ms for drawing, out of 16.7 ms. Of all recorded play frames only 3 were late (the part of two runs before their reload was not recorded), the worst at 50 ms. The victory zoom needs about 4 ms. This is headless Chrome on this Mac, with several browsers running at once.

## Staged, played and not tested

- **Real key events on a staged scene:** all dodge attempts (body, distance, boss phase and health set by hooks; cells healed; energy kept above 25 unless stated), tapping and holding Q, and the ignition dash.
- **Staged with hooks:** low energy, partner death, fed harpoons, "wells up", damaged saves, the death before closing the page.
- **Not tested:** people, sound, rumble, a real controller (including the real 8BitDo), a standard-layout pad, the Mac app, touch, a visible window, and slower computers.

---

# Round 3: dodging after the earlier aim lock

Snapshot of `src/` taken 00:31 on 2026-12-27. The pictures are not in the repository; script `strike.js` in the folder above it.

**Verdict:** no blocker. The change works: sideways dodging is now a real option, and the lane tells the truth for all three strikes. Swim away and hold E stopped every strike I tried.

## Hits out of attempts

Real key events in the live game. The key goes down 300 ms (measured 18 to 19 ticks) after the cue. **Visible** is the moment the lane first appears; **solid** is the moment it turns solid. A hit is any cell damaged by the head of the worm or by the needle.
*Staged:* boss and body are put back before each attack cycle, in the widest gap the script found in the real terrain; other creatures removed, cells healed, energy topped up. The worm starts 70 to 250 px away, the range I measured in bot games. The script picks one of eight directions once and holds it.

| Strike | Cells | Stand still | Swim, visible | Swim, solid | Dash, visible | Dash, solid |
|---|---|---|---|---|---|---|
| Worm lunge, phase 1 | 12 | 23/24 | 6/24 | 4/24 | 4/24 | 2/24 |
| Worm lunge, phase 1 | 16 | 22/24 | 7/24 | 8/24 | 6/24 | 4/24 |
| Worm lunge, phase 2 | 12 | | 7/20 | | 6/20 | |
| Worm lunge, phase 2 | 16 | | 11/20 | | 4/20 | |
| Needle | 12 | 27/27 | 5/27 | 0/27 | 1/27 | 0/27 |
| Needle | 16 | 27/27 | 4/27 | 1/27 | 4/27 | 0/27 |
| Repeat needle | 12 | 27/27 | 4/27 | 6/27 | 5/27 | 0/27 |
| Repeat needle | 16 | 27/27 | 2/27 | 6/27 | 1/27 | 0/27 |

- For the repeat needle the body lets go of the keys after the first strike, so it reacts from near rest.
- **Terrain causes nearly all the hits.** With the rock cleared around the body, the same script took 0 hits in 192 lunges (phase 1) and 1 in 432 needles. Standing still there was hit every time.
- **The old timing, same script and terrain** (lock values put back in memory): lunge 25/48 swimming and 23/48 dashing, against 13/48 and 10/48 now; first needle at 12 cells 16/27 and 18/27, against 5/27 and 1/27 now. So the gain comes from the change. Round 2's higher numbers came from a harsher setup and should not be compared directly.
- **Against the Systems simulation:** the same or better in phase 1 (lunge evaded 73% swimming, 79% dashing; first needle 83% and 91%, reacting to the visible lane). The weak spot is a 16 cell body swimming in phase 2: 45% evaded.

## Lane against strike

- **Solid on the lock tick: yes, all three.** The first solid frame was tick 16 (worm), 30 (needle) and 12 (repeat needle), and the last barred frame one tick earlier, in every recorded attack.
- **Strike lands in the lane: yes, all three.** Aim drift between lock and strike was 0. The worm's head left the line by 0 px, and the needle came down on the lane's own column. The furthest worm hit was a cell about 1 px outside the lane's edge, because cells get pushed.
- **Lane length** also matches: the worm's head stops within 2 px of the lane's end, and the needle column ends at the same height as the strike.
- **Repeat needle on screen:** `lk_titan_rep_b_before`, `_c_lock`, `_d_last`, `_e_strike` (staged). It reads the same as the first one, only faster.

## Captions and advice

- Both captions appear when the boss arrives, and "Swim away and HOLD E" replaces the boss's name during each warning. They fit at 1920x1080, 1280x800, 1000x600 and 800x500 (`cap_*`).
- **The advice works by hand, for both bosses.** Real keys, 300 ms after the lane appears, energy *not* topped up: worm 0/20 hits at 12 cells and 0/20 at 16; phage 0/39 at 12 cells and 0/20 at 16. With only 8 energy left: 0/12 and 0/12. Worm phase 2, with energy topped up: 0/40.

### R3-1. MINOR. "HOLD E" costs far more energy than it needs to
- **Observed:** keeping E down until the strike spent 39 of 48 energy against the phage and 22 of 48 against the worm. Starting with 20, the body ended on zero. Yet 8 energy already stopped both strikes.
- **Why it matters (inferred):** the partners run on that same energy, so a player who follows the advice may have silent weapons just when the boss is stuck and open.
- **Fix idea:** stop charging once the wall is thick enough, or say "tap E".

## Ordinary runs

Three games through the menus at normal speed, no god mode, steered by the project's bot: one died in the sediment (8 min 20 s, killed by phages), one won in 14 min 53 s with 23 cells, one was alive in the leaf after 24 min when I stopped.

- No exception, console message or stuck state in any of them. Both worm kills gave 2 or 3 drafts, regrew the rest and opened the exits.
- R2-3 is fixed: the body stays on screen through the whole victory zoom (`n2_vic06` to `n2_vic14`).
- Nothing looked worse in the screenshots I opened. Three games say nothing about balance.

## Not tested in round 3

People: how the timing, the 0.75 s pause after a lost cell or the stronger enemies *feel* I cannot judge from scripts. Also untested: dodging with other creatures around, a body already short of energy when it dashes, mouse, gamepad, touch, sound, the Mac app, a visible window.

---


# Round 2

Snapshot of `src/` taken 21:59:59 on 2026-12-26 (still identical to the live source at the end of the session).
Pictures named `E2/...` are not in the repository.
Same method: own headless Chrome, real key and mouse events. *Staged* means set up with `__game.go`.

**Verdict:** I would ship it. No blocker, crash or console exception. Of the seven major findings five are fixed and two mostly (3, tips covering things, and 5, protanopia). Fix R2-1 and R2-2 first if there is time: both are places where the game gives a player the wrong idea in a fight.

## The seven major findings

| # | Finding | Now | Evidence |
|---|---|---|---|
| 1 | Death without a cause | **Fixed.** "Killed by Clostridium. Your nucleus died, and the other 2 cells with it." The tree has a legend. | `w3_dead1`, `w4_dead1` (natural deaths) |
| 2 | Tips flash | **Fixed.** Tips stay 4 s unless you do the thing. A tip stops for good after one use. Leftover: HOLD E returns about every 30 s for as long as you never use it (at least 19 times in the first 9 min of the winning run). | `tip_01` to `tip_06`, tick log |
| 3 | Tip covers its target | **Mostly.** The tips I saw keep clear of body and partner. New clash: see R2-2. | `tip_04`, `tip_06`, `sdA_20` |
| 4 | Goal never stated | **Fixed.** "Grow to 8 cells. Then climb to an opening, before the tide." at about 2 s; the counter says "3/8 cells". | `tip_02` |
| 5 | Protanopia | **Mostly.** The black edge makes them readable in the four strata where my shots show any (mat to leaf; none was in view in the vent). Weakest case: the needle column on lit leaf, where only its two edges show. By eye only; I did not re-measure the contrast figures. | `cvd1_protanopia` to `cvd4_protanopia`, `tn_p` (staged) |
| 6 | Off-screen boss | **Fixed.** Red marker with an arrow and the boss's shape. | `w2_L2worm`, `w2_L4titan` (natural) |
| 7 | Flat win | **Fixed.** See "The win". | `w2_vic00` to `w2_vic59` (natural) |

## New findings

### R2-1. MAJOR. The boss advice works only if you face the right way
- **Observed:** "Biofilm (HOLD E) stops the needle" and "Stone and biofilm stop its lunge" do not say that the wall appears *behind* you. The early HOLD E tip does, but it is gone after your first use. The needle comes from above, and a climbing player faces up, so the wall lands below. Holding E without steering: 15 of 16 needles hit. Facing the worm: 16 of 16 lunges hit.
- **Also:** a needle that connects from straight above usually hits 7 to 12 of 18 cells, so the wrong side is expensive.
- **Evidence:** `react_titan_E_only` (staged): the wall sits under the body while the phage is above.
- **Fix idea:** say it in the caption, "Turn your back to it and HOLD E", or lay the wall on the boss's side while it aims.

### R2-2. MINOR. "HOLD Q, Exchange..." covers "nucleus failing"
- **Observed:** with a full body, the exchange plate shows for as long as a wild partner is near, also in a fight. In `sdA_20` it covers half of the "nucleus failing" tag in the last second of a run.
- **Also:** while that plate is up, the clocks of the other tips stand still (code). In my scripted game the dash tip stayed pending for 89 s, probably for this reason.
- **Fix idea:** no exchange plate while the nucleus is failing or threats touch the body.

### R2-3. MINOR. Your body vanishes in the victory sequence
- **Observed:** after the light floods the screen, the silhouette is gone for 0.8 s and the screen is plain cream; then it returns inside the pore (`w2_vic06`, `w2_vic08`, `w2_vic11`).
- **Cause (from the code):** the first entry of `SCALES` in `ui-light.js` is 0 and `you()` divides by it. Passing 1 for the body in that step should fix it.

## Boss warnings, measured again

Real keys, 300 ms after the warning appears. Staged in open water, other creatures removed, cells healed after each hit, boss health held, energy topped up to 25 every tick. Biofilm costs energy, so these results hold only for a body that has some; 13 cells against Nematoda, 18 against the phage. A cell of the table is attacks that hit.

| Action | Nematoda, phase 1 | phase 2 | Phage, phase 1 | phase 2 |
|---|---|---|---|---|
| Nothing | 16/16 | | 15/16 | |
| Swim sideways | 14/16 | 11/12 | 8/16 | 10/12 |
| Swim sideways, then dash | 13/16 | | 8/16 | |
| Swim away | 15/16 | | 15/16 | 11/12 |
| Swim away, then dash | 12/16 | | | |
| **Swim away and hold E** | **2/16** | **1/12** | **0/16** | **0/12** |
| Swim sideways and hold E | 3/16 | | | |
| Hold E, no steering | 2/16 (*) | | 15/16 | |
| Hold E, facing the boss | 16/16 | 11/12 | | 11/12 |

(*) The body had just swum away from the worm, so it already faced the right way.

- **Timing:** Nematoda 1000 ms from warning to lunge, first damage at 1017 ms or later. Phage 1500 ms (repeat 917 ms), damage 17 ms after the strike. Unchanged since round 1.
- **(b) Stopping by hand: yes.** 300 ms is enough for both bosses, if you swim away while holding E and have energy. The wall itself did it: in a rerun it stopped 28 of 28 needles, while swimming down without E was hit 26 of 28 times.
- **(a) Dodging by hand: unreliable.** One direction, chosen at 300 ms and held, is a coin flip against the phage in phase one and nearly always hit by the worm, which keeps tracking for another 430 ms. A simulation that keeps correcting got better numbers against the worm: 41 to 68% hit when swimming, 22 to 47% with a dash. A person will land in between. A lunge usually touches 4 cells.
- The redrawn warnings are clear: the lane has its true width, bars while it aims, solid once locked (`react_worm_E_away`, `tn_0`, `tn_1`).

## The win

Natural run through the menus, 1x speed, no god mode; the project's bot steered. **Won in 12 min 59 s** with 24 cells, 1 cell lost. Of the other games played the same way, three ended in death (two in the sediment, one in the soil) and one was also won, in 27 min 19 s with only 10 cells left and 32 lost.

- **Worm reward, natural (3 kills):** 0 or 1 draft, because the bodies were nearly full. No flood of cards.
- **Worm reward, staged with 11 cells missing:** exactly 3 drafts, then 8 cells back in about 1 s, each with the partner it had carried (`rf_00` to `rf_10`).
- **Pacing:** 1.8 s of light, about 7.5 s of zooming out from pore to leaf, then the tree draws itself in about 3 s. It holds up: calm, readable, clearly an ending. Only the blank gap (R2-3) breaks it. "YOU REACHED THE LIGHT" appears twice in a row, which is fine. ENTER skips the zoom, then the tree, and does not fall through to BEGIN AGAIN (`sk1` to `sk3`, staged).

## Sediment: fair or cheap?

**Mostly fair, but hard to read.** 114 simulated arrivals with the project's bot, 35 deaths (31%).

- **Killers:** phages 17, Nematoda 11, Clostridium 5, Didinium 1, tide 1. 22 of the 35 died before the worm came.
- **Arriving short:** 10 of 17 arrivals with fewer than 11 cells died, against 25 of 97 with 11 or more. A forced exit from the mat is often a delayed death.
- **Empty energy:** of the 65 runs where I logged it, those with 8 s or more near zero energy died in 10 of 20 cases, the others in 9 of 45. In both deaths I watched frame by frame, sugar was full but nothing burned it, and the swarm closed in (`sdA_00` to `sdA_20`, `sdB_00` to `sdB_19`). That the weapons fell silent for lack of energy I infer from the code. The screen says "starving"; it does not say that you need a Proto-mitochondrion.
- **The part that feels cheap:** 12 of the 35 had 10 or more cells 30 s before the end, and 9 ended with 3 or more cells left because the nucleus died. The end screen now explains that, but only afterwards.
- **Starter:** Cnidocyst 7 deaths in 41 arrivals, Spirochaete 13 in 35, Hunter 15 in 38.
- **Fix idea:** when sugar is full and energy is empty, let the "starving" tag say "sugar, but nothing burns it". That helps more than softer numbers.
- **Novice bot** (no dash, film or swap, random cards, slower): 6 wins in 24, against 3 in round 1 with the same seeds and settings. That is a small sample. 8 of the 18 losses were in the sediment.

## Checked and fine

- Forced exit reads as a rescue: "A WAY OUT", then "escaped the tide" (`f2_gate`, `f5_1`, staged). Exit markers carry their names.
- ABANDON RUN asks twice, and moving the cursor cancels it. Pause on blur, resume and the draft lock work; Escape cannot skip a draft; a click picks one card, not two.
- Holding the right mouse button lays biofilm without a dash.
- 90 s of random keys and clicks (8,401 actions): no exception, no stuck state.

## Not tested in round 2

People, sound, gamepad, touch, the Mac app, a visible window, other window sizes, old save files, a long soak. All of the steering was scripted.

---

# Round 1

Tester: independent QA player. Build: snapshot of `src/` taken 2026-12-26 at the start of the session; later edits by other teams are not covered.
Method: own headless Chrome over CDP, real key and mouse events through title > BEGIN > partner. Screens were staged with `__game.go` only where marked *staged*.
Pictures named `E/...` are not in the repository.

The first 18 s of the first-time run I steered by hand from the screenshots. After that a bot drove the same run through the live game, with dash, biofilm and swap switched off, to stand in for a novice.
Staged shots use `__game.go(level, partners, seed)` with god mode: boss frames `go(2, [...], 9 or 21)` and `go(4, [...], 9)` plus `sim.spawnBoss()`; forced exit `go(3, [...], 9)` with `sim.tide = 232`; win ending `go(4, [...], 9)` with `bossDone` set; layout and colour shots seed 7.

**Verdict:** no blocker, crash or console exception. The game runs, saves and can be won. The main weakness is information: the player is not told why they died or what the cell counter is for, and the tips flash too briefly to read.

## Findings, by player impact

### 1. MAJOR. The death screen never says what killed you
- **Observed:** the screen shows stratum, peak cells, kills, cells lost, time and the family tree. No cause.
- **Repro:** die in any way, read the EXTINCT screen.
- **Evidence:** `E/soak_dead_1.png` (real death); layout code `src/ui.js` `end()`. The simulation already stores the cause in `run.killer`, and the UI never uses it.
- **Repro for the real death:** `?seed=99872`, 10 min 20 s, sediment, stored killer `phage`.
- **Also:** a run ends when the nucleus dies, even with other cells alive. No screen or rule text I found says so. In 21 lost novice simulations, 4 ended with 3 to 6 cells left. To the player that looks like sudden death at "6/19".
- **Owner:** UX. **Fix:** add a line such as "Killed by: Clostridium. Your nucleus was lost." Add a nucleus rule to `RULES`, and a clear warning when the nucleus is low.

### 2. MAJOR. Tips flash on and off
- **Observed:** the "SPACE / Dash through threats" tip appears when a threat is within 74 px and vanishes when it is not. The shortest showings last about 0.15 s and many are under 0.5 s.
  - A player who never dashes sees it flash for the whole run. It alternated with "Grow" about eight times in the 13 s before the first division.
  - After the first dash, "HOLD E / Lay a wall of biofilm" does the same: 38 and 39 separate showings in the first 3 minutes on two fresh saves, about half of them under 1 s.
- **Repro:** fresh save, `?seed=101`, first partner; press SPACE once near a threat (or never) and keep playing without E.
- **Evidence:** `E/nv_12_play.png`, `E/nv_28_play.png`, `E/film_101.png`; tick logs of `ui.tip`.
- **Owner:** UX. **Fix:** minimum display of about 2.5 s, a cool-down per tip, and no switching while one is on screen.

### 3. MAJOR. A tip can cover the thing it points at
- **Observed:** the plate sits above the player, and play goes upward. "Trade: stay close to it" hid most or all of the wild partner at the very first trade.
- **Repro:** fresh save, stop just below and right of the first sulfur oxidiser. My run used a random seed that I did not record.
- **Evidence:** `E/a4.png` (the near partner is behind the plate, only a piece of its ring shows), `E/b2.png` (half hidden).
- **Owner:** UX. **Fix:** put the plate on the side away from the target, or below the player by default.

### 4. MAJOR. The goal is never stated
- **Observed:** `3/8` at the top left has no label, and no tip says "reach 8 cells to open the way up". The biomass bar has no label either; the "Grow" tip mentions biomass without pointing at the bar. "3/8" also contradicts "You are one cell" seconds earlier. The meaning only becomes clear when the aperture opens.
- **Repro:** fresh save, BEGIN, any partner, read the top left until the first aperture.
- **Evidence:** `E/n1.png`, `E/n3.png`, `E/nv_4_play.png`.
- **Owner:** UX. **Fix:** one early tip with leader ticks on the counter: "Grow to 8 cells. Then the way up opens."

### 5. MAJOR. Protanopia: threats blend into lit water
- **Observed** (CDP emulation, confirmed to change the pixels): vermilion turns dark olive. The 1 px black edge and the shapes still work close up. At a distance, threats merge with the ground in sediment and leaf, and they take the same hue as your ochre hunters, food crumbs and ore. Deuteranopia is clearly better.
- **Calculated** contrast of vermilion against far / lit / core water:

| Stratum | Normal | Protanopia | Deuteranopia |
|---|---|---|---|
| Vent | 3.7 / 2.6 / 1.8 | 2.6 / 1.8 / 1.2 | 4.4 / 3.2 / 2.2 |
| Mat | 2.9 / 1.9 / 1.3 | 2.0 / 1.3 / 1.2 | 3.6 / 2.4 / 1.6 |
| Sediment | 2.7 / 1.9 / 1.5 | 2.0 / 1.4 / 1.1 | 3.2 / 2.3 / 1.8 |
| Soil | 3.8 / 2.8 / 2.0 | 2.7 / 2.0 / 1.4 | 4.4 / 3.3 / 2.3 |
| Leaf | 2.4 / 1.6 / 1.2 | 1.7 / 1.1 / 1.2 | 2.9 / 1.9 / 1.5 |

- **Evidence:** `E/cvd2_protanopia.png`, `E/cvd4_protanopia.png`, compare `E/cvd4_none.png`.
- **Owner:** Art, with UX for a setting. **Fix:** a "high contrast threats" option: lighter threat ink or a 1 px bone rim, and a different tone for own hunters.
- **Repro:** `__game.go(4, [...], 7)`, then CDP `Emulation.setEmulatedVisionDeficiency` with `protanopia`.

### 6. MAJOR. An off-screen boss has no direction marker
- **Observed:** the boss bar appears while the boss is nowhere in view. Staged at the normal spawn point, the giant phage did its whole first aim, strike and anchor off-screen, so its opening was wasted too. Wild partners and exits do get edge markers.
- **Repro:** `__game.go(4, ['cnido','spiro'], 9); __game.G.sim.spawnBoss()`, then stay where you start.
- **Evidence:** `E/titan_0000.png` to `E/titan_2000.png`, `E/A_L2.png`, `E/A_L4.png` (staged).
- **Owner:** UX for the marker, Systems for the first attack. **Fix:** a red edge marker for the boss, and no aim state until it is on screen.

### 7. MAJOR. Winning is an anticlimax
- **Observed:** real win, no god mode. On touching the exit, control stops and the normal HUD and "APERTURE OPEN" caption stay for about 1.8 s. Then a hard cut to a black table, laid out like the EXTINCT screen. "You reached the light" is shown on black. The title afterwards says "BEST SPECIMEN, Living Leaf, 23 cells" with no sign that you won.
- **Evidence:** `E/win_won_1.png`, `E/w1.png` to `E/w5.png` (staged), `E/p2_title.png`.
- **Owner:** UX and Art. **Fix:** hide the HUD on ascent, let the field flood with light and hold it, then show the tree. Mark a win on the title.

### 8. MINOR. Biofilm is only taught to players who dash
- **Observed:** the tip needs a dash first (`film: d.dash && ...` in `src/ui.js` `guide()`). On two fresh saves with dashing it appeared 0 and 4 s after the first dash, about 51 s in. On a fresh save without dashing it never appeared in about 15 minutes, up to the fourth stratum.
- **Why it matters:** both boss captions say biofilm stops the attack, without naming the key. In my winning run the bot never used it, so the tip was still up over the final boss.
- **Evidence:** `E/win_L4titan.png`.
- **Owner:** UX. **Fix:** drop the dash condition and put the key in the boss caption ("Biofilm, HOLD E, stops the needle").

### 9. MINOR. A forced exit reads as failure
- **Observed:** same heading as success, then "The tide reached the top and forced it open. You leave short of cells." The next plate does not mention it. No word says you are safe. With 18 of 58 novice clears forced, this is a common message.
- **Judgement:** it feels like a scolding, not a rescue. Time is adequate: by the tide speed, about 40 s in soil between the opening and the tide reaching the exit.
- **Evidence:** `E/f2_gate.png`, `E/f3.png` (staged).
- **Owner:** UX, Systems for wording. **Fix:** own heading, e.g. "SWEPT UPWARD. The tide broke the way open. Go now, you can grow back above."

### 10. MINOR. Boss warnings: long enough, but drawn too thin
Measured in ticks at 60 Hz. "Lock" is when aiming stops, so a dodge started then cannot be tracked.

| Attack | Warning to strike | Lock to strike | Strike to first damage |
|---|---|---|---|
| Nematoda lunge | 1000 ms | 267 ms | 17 ms or more, by distance |
| Giant phage, first needle | 1500 ms | 467 ms | 17 ms |
| Giant phage, repeat needle (second half of the fight) | 917 ms | 467 ms | 17 ms |

Share of attacks that still hit, simulated, 13 cells, sideways dodge:

| Attack | Stand still | Swim after 250 / 400 / 600 ms | Dash as well |
|---|---|---|---|
| Nematoda, first half | 81% | 55 / 45 / 48% | 31 / 31 / 44% |
| Giant phage, first half | 94% | 63 / 38 / 50% | 19 / 6 / 25% |
| Giant phage, second half | 94% | 59 / 53 / 72% | 25 / 34 / 28% |

- **Reading:** both warnings are seen in time. Swimming alone often fails and dash is the real answer, which is another reason to teach it well. A strike that lands usually lands 3 to 8 separate hits. My dodge script is crude and samples are small (16 to 36 attacks), so read the table as a trend.
- **Observed:** the needle line is 1 px wide, dashed, red on green, and partly hidden by the body. The worm line is sparse 2 px dots, and the worm's own coils can lie on it. The first boss caption also replaces the health bar.
- **Evidence:** `E/t2_0267.png`, `E/t2_1067.png`, `E/t2_1533.png`, `E/w2_0733.png`, `E/worm_0533.png`.
- **Owner:** Art. **Fix:** draw the needle column at its true 5 px hit width with a black edge, and make either line solid at the moment of lock.

### 11. MINOR. ABANDON RUN has no confirmation, and leaving loses the run
- **Observed:** ESC, UP, ENTER ends the run at once. UP from RESUME wraps straight to ABANDON RUN. The notebook erase does ask twice. The abandoned run was not counted. Reloading mid-run returns to the title with no resume; my winning run took 12 min 53 s of game time.
- **Evidence:** `E/p5_abandon.png`.
- **Owner:** UX. **Fix:** "press again to abandon", as for erase. Consider saving at the start of each stratum.

### 12. MINOR. Overlapping plates at the top right
- **Observed:** the caption cuts through "in the tide"; exit markers cover a wild partner's label ("ENERGY > TOX").
- **Evidence:** `E/f2_gate.png`, `E/f3.png` (staged).
- **Owner:** UX. **Fix:** keep the tide tag below the caption; skip name labels where a marker sits.

### 13. MINOR. Hosting shows trivia instead of use
- **Observed:** on hosting, the caption says "Feeds giant tube worms that have no mouth and no gut". What it does ("Sulfide becomes sugar") is not in the caption. Labels in the wild use the Latin name, captions the common name: "Candidatus Endoriftia" becomes "Sulfur oxidiser".
- **Repro:** fresh save, host the first wild partner.
- **Evidence:** `E/a2.png`, `E/b5.png`.
- **Owner:** UX. **Fix:** first line `does`, second line `fact`; use one name everywhere in play.

### 14. MINOR. The "Climb" tip can be learned without being shown
- **Observed:** if you are far above the tide when it starts, "The red water kills. Go up." is marked as learned, permanently, and never appears. The tide caption covers part of this.
- **Repro:** fresh save, climb near the top before the tide starts at 80 s.
- **Evidence:** first run: `climb: 1` in the save, tip absent from the tick log.
- **Owner:** UX. **Fix:** set `climb` only after the tip has been on screen.

### 15. MINOR. With a mouse, biofilm always costs a dash first
- **Observed:** right button is dash on press and biofilm on hold. Holding it dashed (3 energy) and then laid film.
- **Repro:** hold the right button for one second.
- **Owner:** UX. **Fix:** dash on a quick release, or give film its own button.

### 16. MINOR. The metabolism panel is mostly empty in the vent
- **Observed:** hosting one sulfur oxidiser grows it to about 465x155 px at 1280x800, mostly blank, over the bottom right where threats and partners pass.
- **Repro:** host only a sulfur oxidiser in the vent.
- **Evidence:** `E/c1.png`, `E/nv_12_play.png`.
- **Owner:** UX. **Fix:** size it to the rows in use.

### 17. MINOR. Small things
- Two exits have identical markers, though each leads to a different modifier ("Diverse", "Nutrient rich"). The choice is only visible once an exit is on screen. `E/nv_28_play.png`. Owner: UX.
- The family tree has marks without a legend (gold and red squares, grey ticks) and Latin names only, while the cards use common names. `E/soak_dead_1.png`. Owner: UX.
- The victory tree has a tick for soil but no "SOIL" label. `E/win_won_1.png`. Owner: UX.
- Very narrow or tiny windows (320x900, 200x150) clip and stack the plates. `E/rs_320x900.png`. Owner: UX or Director (minimum window size).

## The questions asked
- **What am I, what do I eat, how do I host?** Clear. Swim, eat and trade are taught well in the first 15 s, and the first partner was hosted at 13 s of game time.
- **What kills me, where do I go?** Partly. Red reads as danger and the tide caption is clear. The goal (4) and the cause of death (1) are not.
- **Is Q discovered?** Exchange yes: the prompt appeared within 25 s, next to a second partner with no vacant cell. It offered to trade away my only defender, with no hint of that. Release is only mentioned in the rotating pause text.
- **Is the sediment too dark?** No. You, threats, prey and exits all read at the three sizes. Only with protanopia do threats get hard to pick out there, and the leaf is worse. `E/A_L2.png`, `E/B_L2.png`, `E/C_L2.png`.
- **Layouts:** 1280x800, 1512x982 at scale 2 and 2560x1440 show no clipped text or overlap in title, partner, notebook, settings, division, pause, transition and end screens. `E/A_*`, `E/B_*`, `E/C_*`.
- **How hard is it for a novice?** A bot with no dash, film or swap, 200 ms slower and choosing cards at random won 3 of 24. 15 of the 21 losses came in the first three strata, most often to Clostridium. Two died in the vent, the fastest after 36 s (simulation seed 12065, hunter start). The same seed in the live game, with other card choices, survived past 70 s, so I could not judge that death on screen.

## Checked and fine
- Real win through the UI on the first attempt (seed 985167, 3x speed up to the last stratum, 1x there), then begin again, reload, notebook, erase with confirmation, reload after erase, start with an unlocked partner ("HARD START").
- localStorage missing, garbage, wrong types, unknown ids, or throwing on access: starts normally each time.
- ESC, P, blur and wrong digits in title, partner, transition, play, pause and division: no stuck state. Blur pauses play, and held keys do not stick.
- Holding SPACE as a division opens does not pick a card.
- About 4 minutes of random keys, clicks and resizing: no exceptions.
- Soak: 20 minutes of continuous 1x play in one tab, 3 runs. Heap after forced garbage collection stayed at 13 to 15 MB with no upward trend, 60 fps at every sample, sim 0.3 to 0.9 ms and draw under 0.6 ms with up to about 1,350 organisms. No exceptions.

## Not tested
- Sound (muted), gamepad, touch, the Mac app shell and its focus behaviour, real full screen.
- Frame rate on a visible window or a 120 Hz display. Headless numbers are only indicative.
- Real first-time humans. "Confusing" and "anticlimax" are my judgement from the screens.
- The novice figures and dodge table come from the simulation without the UI. Phase two of Nematoda is not in the table; its results were similar.
