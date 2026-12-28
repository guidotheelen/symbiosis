# Round 6: the microcosmos
User, verbatim: "Spin up the team again, papa has a new idea. Go check the youtube channel: Journey to the Microcosmos. To add even more biodiversity and tweak the artstyle even more."
Older direction still holds: raw, minimal, flat, scientific, never cute, all pixel art, effects extreme, animals diverse. This is a TWEAK of the style, not a new one.
The Director studied about 100 frames of the channel. Study sheets (private, never copy anything from them into the project or the game): `scratchpad/micro/hour.jpg`, `colors.jpg`, `hidden.jpg`, `yt/thumbs.png`, and per species `micro/sheets/*.jpg` (the Naturalist adds these). Species facts: `docs/SPECIES6.md`.

## What makes that footage so good, and what we take from it
1. **The light is a technique.** The same life looks different in dark field, relief (DIC), polarised light, phase contrast, fluorescence. So each stratum gets its own optics:
   | Stratum | Optics | In flat pixels |
   |---|---|---|
   | vent | dark field | water almost black, matter shows only by thin gold and rust rims, crumbs light up |
   | mat | relief (DIC) | calm blue-teal ground; every body and rock has one light side and one dark side, 1 px, same direction everywhere |
   | sediment | polarised light | dark ground; grains and shells split into flat facets of two or three interference colours that swap in steps as the camera moves |
   | soil | phase contrast | grey-plum ground; a pale hard halo line round matter and non-threats |
   | leaf | fluorescence | black ground, cell walls glow in flat greens, chloroplasts as dots |
   The change of optics is an event: the plate between strata names it, and the picture switches in hard steps.
2. **Bodies of glass.** Clear inside, thin rim, and you see the organs: nucleus, beating vacuole, chloroplasts, eggs, and above all **what it just ate**.
3. **Depth.** Things out of focus in front of and behind the plane. No blur here: an unfocused thing is a flat disc or blob with one hard ring, one tone from the water. Far off, giants pass by.
4. **Amber debris.** Loose clumps of brown and gold flocs between which life hides.
5. **They eat each other.** The microcosm is a food web; you are one guest in it.
6. **The caption.** Name in Latin, magnification, scale bar. Nothing else.

What must survive: you are the only bone white and always the first thing seen; vermilion with a 2 px black edge = danger and nothing else (so no red fluorescence); inks keep their meaning; no blur, gradient, glow or alpha; no strobing; contrast minimums in ART.md section 2. If optics and readability collide, readability wins.

## Contracts
**A. Species.** 28 new ones, ids 36-63, in the order of docs/SPECIES6.md, rows and behaviour in new `src/fauna-micro.js` (ecology), sprites in new `src/art-micro.js` (creatures). Same row format, same state arrays, same hooks as ids 8-35. Systems raises `MAXT` in data.js (64 or more), and everything sized by it, FIRST. Suggested homes (ecology decides): vent chrom magneto tubew · mat peran param didin bacill synura nostoc · sediment kentro helio coleps dilep copep gastro bryo · soil diffl vampy blepha aeolo plana · leaf stentor closte collo suct actino bursa wmite. At most a third are threats. Each has ONE behaviour the player can notice, name and use, and none is a copy of an existing one.
**B. Food web.** Rows may have `eats: [keys]`, for all 56 species where it is true. When animal i swallows something, the sim sets `s.gut[i]` (type id + 1 of the meal) and `s.gutT[i]` (ticks left, 0 = empty). Creatures draws the meal inside the body, in the meal's own colour, shrinking with gutT. Killing a full animal drops more. Systems makes the arrays (reset on spawn, compacted, saved), ecology fills them.
**C. Regrowth.** stentor and plana: cut in two, both halves close and grow back.
**D. Optics.** `STRATA[i].optics` = 'dark' | 'relief' | 'polar' | 'phase' | 'fluo' plus `opticsName` (systems adds, ux shows, art draws).
**E. Performance.** As before: step under 4 ms at 6,000 organisms, draw under 3 ms, replay identical, no Math.random in the sim.
**F. Balance.** Smart bot 40-50, random 15-30, no producers under 15 percent. Use fresh seed offsets from 2000000 up and note them here.

## Owners (as in STUDIO.md) and order
Wave 1: naturalist (docs/SPECIES6.md), systems, ecology (+ src/fauna-micro.js), creatures (+ src/art-micro.js), art, world, audio. Wave 2, when wave 1 reports: ux, then systems for balance, then qa.
**Art goes through a gate**: build the relief look in the mat first plus one other stratum, make a before/after picture, send the path to main, go on with the rest at once unless main objects.

## Addresses for SendMessage (`to`)
systems a0c2fe1da062ad43e · ecology accb475d8413b5624 · world a9649ce812c0e60dc · art adaeaae9f4d496240 · creatures ad34ea14bdd587288 · audio a9bd106c8569b06b5 · ux a329c842a41066719 · qa ae6cdd605746d093f · naturalist a462f41ac1377a5f5 · director main

## Shared table: new fx, lists, sounds, state (add your rows)
| Name | Kind | From | Meaning |
|---|---|---|---|
| sim.gut, gutT, gutM | arrays | sim | type id + 1 of the meal, ticks left, ticks at swallowing. gutT / gutM = 1 to 0 |
| sim.eat(i, j, T?), hunt(i, R), full(i), eats(i, j), larder(type) | functions | sim | The food web. Always eat through sim.eat. A full animal does not hunt. The sim pays the extra food of a full animal |
| row.breed: n | field | fauna rows | after 3 meals one young, up to n alive |
| hunting rule | rule | sim, all hunters | hungry hunters take the nearest: you or their prey. A meal worth 2 or more stops them hunting; bursting a full one gives its meal |
| `spill` | fx (x, y, r, {meal, v}) and snd `spill::size` | sim.kill | a full animal burst, its meal comes out |
| `gulp::size` | snd | sim.eat | something was swallowed near you |
| STRATA[i].optics, opticsName | fields | data.js | dark relief polar phase fluo, and the readable name |
| dart, glass, squirt | fx | ecology | (x, y, radius), (x, y, radius), (x, y, angle in rad); a few per second at most, near the screen only |
| f_dart f_swallow f_lash f_slide f_glass f_jet f_jerk f_cut f_ride f_harvest | snd | ecology | see under the species table |
| ally | event | ecology | also for kentro, nostoc (first harvest), wmite (tow starts), magneto (first time beside a crowd) |
| `f_<key>` (f_chrom ... f_bryo, all 28) | snd | src/audio.js, sent by ecology | The one signature behaviour of that species, sent at the tick it STARTS, only on or near the screen. Extra words are harmless |
| `f_mend` | snd | src/audio.js, sent by ecology | A half of stentor or plana has closed (contract C) |
| `gulp::size`, `spill::size`, `floc` | snd | src/audio.js | Swallowed whole, a full belly bursts (size in px, larger is lower), an amber clump crumbles (very soft) |
| `optics:<kind>` | snd | src/audio.js, sent by main.js | kind: dark relief polar phase fluo. Sent by `light()`. Accents on the picture's two switches, 42 and 62 ticks later. The bed under the music follows setMusic by itself |
| `mealInk(id)` | function | src/art-fauna.js | [r, g, b] 0..1 of a meal of type id. Gut and spill use the same ink |
| `drawMeal(R, layer, s, i, x, y)` | function | src/art-fauna.js, called by view.js | The last meal inside ids 0-7. From id 8 on drawFauna does it by itself |
| glass inside | drawing | src/art-fauna.js | The inside of a hollow body is black at alpha 0.06, once, so the shader knows where it is |
| `MOOD` | drawing | src/art-micro.js | Class that changes with the state. blepha: threat when sz > 8. bursa: harmless when va 1. Ecology: keep this equal to the rule that bites |

## Species 36-63 (ecology)
| id | key | Latin name | Stratum | Role | Size in px | Silhouette, motion, state | Behaviour |
|---|---|---|---|---|---|---|---|
| 36 | chrom | Allochromatium vinosum | vent, mat | prey | 8 | Short fat rod with bright sulfur grains, crowds of 7-11 | Runs straight, hits the invisible edge of the sulfide (in the mat: of the light) and backs off, so a crowd shows you where that edge is. Killed, it gives its sulfide back |
| 37 | magneto | Magnetospirillum gryphiswaldense | vent | helps | 8 | Tiny corkscrew with a dark chain of beads, whip at both ends. an = heading. Forward 80 ticks, back 25, all in step | The whole crowd swims one way: along the real route to the nearest exit. Follow it |
| 38 | kentro | Kentrophoros sp. | sediment | helps | 44 x 9 | Flat folded ribbon, one side dark with its lawn. vb = crop 0..1 (bare .. full), va 1 = being harvested | A farm on its back. Rest beside it and it shares the whole crop. The crop grows back, four times faster in sulfide |
| 39 | peran | Peranema trichophorum | mat | neutral | 26 x 9, whip 20 more | Soft pouch, one stiff whip straight ahead, only the tip flickers. an = where it points | The whip points at the nearest meal: follow it to food. Eats Euglena and bacteria |
| 40 | stentor | Stentor coeruleus | leaf | neutral | 34 stretched, half 16 | Trumpet, bell at x,y, holdfast at hx,hy. va 0 open and beating, 1 shut to a ball (90 ticks), 2 swimming free as a pear, 3 cut half that regrows (vb = healing 0..1, vc = 1 front, 2 rear, sz 4..9). In va 0-2 vb = stretch 0..1 | Cleans small enemies out of the water. Bother it three times and it leaves. Cut it and both halves grow back: plant a garden |
| 41 | param | Paramecium caudatum | mat, leaf | prey | 22 x 9 | Slipper with a slanting groove, two star pumps. va 0 swims in a spiral (vb = phase), 1 backs up (30 ticks) | Bumps, backs up, turns, tries again. Touched, it fires darts all round: they push you off and hurt enemies. A dash kills it. Everybody eats it |
| 42 | didin | Didinium nasutum | mat | neutral | 16, full 26 (sz 6..11) | Barrel with snout and two girdles. va 0 searching, 1 snout stuck in its prey (vb 0..1, 50 ticks), 2 full and round, 3 cyst (ball, still) | Swallows a Paramecium whole, then splits in two. Without prey it closes into a cyst. Ignores you. A full one is a feast |
| 43 | dilep | Dileptus margaritifer | sediment | threat | 34 body, trunk to 46 | Long body x,y with tail, trunk is a curve to hx,hy (tip). va 0 gliding, trunk sweeps gently, 1 trunk drawn far to one side (vb 0..1, 40 ticks), 2 lash (22 ticks, 160 degrees) | The trunk lashes in an arc and numbs what it touches: your cell drags for 1.5 s, an enemy stands still. Stay behind it |
| 44 | blepha | Blepharisma japonicum | soil | threat | 14 small, giant 30 (small sz 5, giant 8.5..13) | Flat pear with a mouth slit. va 0 grazing, 1 giant (dark, kin inside), 2 fleeing from light | Harmless while small. One that swallows its kin grows into a giant, first full and harmless, then hungry. It cannot stand light: a flash drives it off and burns it |
| 45 | bacill | Bacillaria paxillifer | mat | neutral | 24 x 20 raft, 104 x 6 line | 7 needles side by side. vb 0 raft .. 1 line, along an. va 0 raft, 1 sliding out, 2 line, 3 sliding in | A wall that becomes a spear. Nothing small swims through it, neither enemies nor their shots. You slip through with a dash |
| 46 | synura | Synura uvella | mat, leaf | neutral | 24, single 7 (sz 11 or 3.5) | Ball of pear shaped cells with scales, rolling (an). va 1 = single cell | Struck, it bursts into its cells and a cloud of glass scales: shots vanish and enemies are blind for 1.5 s. Every cell founds a new colony |
| 47 | nostoc | Nostoc commune | mat, soil | helps | 22 | Clump of jelly with strings of beads on a wall, an away from it. va 0 green, 1 dry black crust. vb = how wet 0..1 | Pale beads fix nitrogen: rest beside it and your biomass grows. A blow turns it to crust, resting beside it for 3 s wakes it |
| 48 | helio | Actinosphaerium eichhornii | sediment | threat | 22 body, rays to 80 across | Foamy ball with stiff rays all round. va 0 adrift, 1 a ray holds something at hx,hy and shortens (vb 0..1, 150 ticks) | What touches a ray sticks and is hauled in, you or your enemies, one at a time. A dash tears you loose |
| 49 | actino | Actinobolina vorax | leaf | threat | 16 body, tentacles to 68 across | Egg. va 0 tentacles in, swimming, 1 pushing them out (vb 0..1, 40 ticks), 2 bristling and still (200 ticks), 3 pulling in | A mine that breathes. Every tip stings while they are out. Tentacles in, it is harmless |
| 50 | coleps | Coleps hirtus | sediment, soil | threat | 12 x 7 | Small barrel of plates, spikes behind, rolls about its axis (vb phase). va 0 roaming, 1 on a scent | Plated packs that come to the wounded, whoever it is. Wound an enemy and they strip it for you. Bleed and they come for you |
| 51 | bursa | Bursaria truncatella | leaf | threat | 44 x 34 | Huge sack, open funnel at an. va 0 funnel open and drawing, 1 full: mouth shut, belly round (420 ticks). vb = how full 0..1 | A slow vacuum. It takes you, but your enemies as well, and Stentor whole. When it is full it is harmless and worth a lot |
| 52 | aeolo | Aeolosoma hemprichi | soil | prey | 11 per link, 2-6 links | Clear worm with bristles and oil drops, one sprite per link, vc = link ahead (-1 = head) | Buds daughters at its tail. Touch it and it lets the last one go: you eat the tail, the rest swims off and grows again |
| 53 | gastro | Chaetonotus sp. | sediment | prey | 18 x 6 | Bowling pin in spines, two toes. va 0 gliding along the ground, 1 gripping with its toes (45 ticks), 2 egg (oval, 7 px, still) | Frightened, it grips the ground, and nothing can pull it off, then it shoots away. After a minute it dies and leaves an egg |
| 54 | copep | Cyclops sp. | sediment, leaf | neutral | 46 x 18, antennae 30 | Teardrop, two long antennae, forked tail, egg sacs. va 0 sinking, 1 cocked (vb 0..1, 16 ticks), 2 jerk (14 ticks) | Jerk, sink, jerk. It eats what is small and in its way and everything flees from it: swim in its wake. Knock off the egg sacs for food (vc 2..0 sacs left) |
| 55 | tubew | Lamellibrachia satsuma | vent | neutral | tube 20, plume 12 more | Tube from the wall at hx,hy, plume at x,y. va 0 plume out, 1 pulling in (vb 0..1, 18 ticks), 2 shut | Touch the plume and it snaps back: the water it presses out throws you, and everything in front of it, far along the tube |
| 56 | diffl | Difflugia sp. | soil | neutral | 20 x 16 | Urn, blunt clear fingers out of the mouth at an. vb = house 0..1 (bare .. thick), vc = built of 1 earth, 2 sulfur, 3 bone | Builds its house from the ground it crawls over. The house stops every blow until it is broken, then its stones fall out as food |
| 57 | vampy | Vampyrellid amoeba | soil | threat | 16, rays 26 | Ball with fine rays and a clear hem. va 0 rolling, 1 on a green cell (an into it, vb 0..1 drinking) | Drinks only what is green: Nostoc and your cyanobacterium, which goes dormant. Without one it ignores you |
| 58 | closte | Closterium moniliferum | leaf | neutral | 40 x 10 | Crescent, two green blades, a bubble at each tip. an = axis. va 0 stands, 1 tips over (vb 0..1, 40 ticks), 2 half (sz 5) | Walks by tipping end over end; where it lands it pins small enemies. Makes oxygen. A dash breaks it in two soft halves full of sugar |
| 59 | plana | Dugesia sp. | soil | neutral | 44 x 12, half 22 (sz 5..9) | Flat arrow head, gut with three branches shines through. va 0 gliding, 1 on its prey, 2 cut half that regrows (vb = healing 0..1, vc = 1 front, 2 rear) | Hunts worms, not you. Cut it and both halves regrow: two hunters. Turns away from light |
| 60 | suct | Tokophrya sp. | leaf | threat | 12 ball, stalk 16, tentacles 26 | Ball x,y on a stalk from hx,hy, knobbed tentacles. va 0 waiting, 1 sucking (line to its prey, vc = organism or -2 for you, vb = how full), 2 swimming young (sz 3, no stalk) | Every tentacle drinks: your sugar and energy, or a passing ciliate. Full, it sends out a swimming young. Dash loose |
| 61 | collo | Collotheca sp. | leaf | threat | tube 20, funnel 16, bristles to 36 | Foot hx,hy on the wall, funnel at x,y opening along an, long bristles. va 0 open and still, 1 folding shut (vb 0..1, 26 ticks), 2 shut on prey (150), 3 opening | A flower that waits. It does not draw you in, it closes on what swims into it. Lead your enemies through |
| 62 | wmite | Arrenurus sp. | leaf | neutral | 20, legs to 34 | Round ball, eight hairy legs, dark gut. va 0 rowing, 1 towing you (vb 1..0 in 300 ticks) | Never stops rowing. Touch it and it tows you for 5 s, twice your speed, where you steer. A dash lets go |
| 63 | bryo | Plumatella sp. | sediment | helps | 34 x 30 | Branching tube on a wall, an away from it, 2-6 crowns: count = 2 + floor(vb * 4). va 0 crowns open, 1 gone in a blink (90 ticks), 2 seed (flat ring, 8 px) | A reef that grows crown by crown and filters phages out of the water. Destroyed, it leaves armoured seeds that nothing harms, and they grow again |

Reading it: as in round 5. `va` state, `vb` progress, `vc` link or count, `hx, hy` second point, `sz` hurtable radius round x,y (it grows in didin, blepha, synura, stentor, plana, closte), `stun[i] > tick` frozen. One organism per animal, except aeolo (one per link). `gut[i]` = type id + 1 of the last meal, `gutT[i]` ticks left; `gutM[i]` = its start value, so `gutT/gutM` runs from 1 to 0 (start value `180 + 60 x bio of the meal`, between 200 and 900). Threats: dilep, blepha, helio, actino, coleps, bursa, vampy, suct, collo (9 of 28).
New sounds: f_dart (param), f_swallow (a big meal goes down), f_lash (dilep), f_slide (bacill, stone on glass), f_glass (synura bursts), f_jet (tubew), f_jerk (copep), f_cut (stentor or plana divided), f_ride (wmite takes you along), f_harvest (kentro, nostoc). Every other species sends `f_<key>` for its signature. Wind-ups, sent at the start: dilep 40 ticks, actino 40, collo 26, copep 16, tubew 18, closte 40. helio, suct, bursa, vampy, coleps and blepha have none: they are slow and visible all the time.
New fx: `dart` (x, y, r) ring of short needles; `glass` (x, y, r) flat scales flying out; `squirt` (x, y, angle) the tube worm's jet.
| tiles 14 FLOC, 15 THREAD, 16 GLASS | tile | src/gen.js | debris clump (loose), bacterial threads (loose, slow big threats, grow back), diatom shell (solid) |
| `sim.w.habs`, `inFloc()`, `breakFloc()` | list, functions | src/gen.js, src/matter.js | places for small life with spots; is a point hidden in a clump; a burst tears clumps |
| `floc` | fx (x, y, n) and snd (every 12 ticks at most) | src/matter.js | n tiles of a clump tear loose |
| `thread` | fx (x, y) | src/matter.js | a dash cuts one thread tile, several per tick |

## Offsets used
- ecology: 2000000 to 2000399 (encounters, behaviour checks; 10 mortal bot runs)
- ecology: 2000400 to 2000413 (biomass from cutting halves against normal play); 2000420, 2000421 (Coleps scene)
- final check with hiding (`s.hid`), visible meals and the Aeolosoma fix: 2020000 to 2020099: smart 44, random 23, no producers 19 percent (17 on 2010000)
- systems: tuning on 70000 to 75039 (food web counts included); confirming runs on 2010000 to 2010099, smart, random and nomaker
