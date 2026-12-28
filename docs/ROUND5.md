# Round 5: the user played it. Four remarks, verbatim
1. "Some sounds sound a bit dull. When getting a new cell in the field for example. Put some more effort in the sound effects."
2. "It's strange when a player reaches the top, he can't go trough the hole yet. Maybe we should block it somehow. In a logical way."
3. "The effects should be way more extreme. Combination wise, stacking wise and by looks."
4. "I want way more diversity in other animals we can encouter."
These outrank older rules in docs/ART.md where they conflict. Older taste still holds: raw, minimal, flat, scientific, never cute, all pixel art. Extreme = bigger flat shapes and wilder behaviour, not glow, blur or fine detail.

## Owners this round (one writer per file; ask the owner by message, name = team name)
| Name | Owns | Task |
|---|---|---|
| systems | src/sim.js, src/data.js, new src/combo.js, tools/bot.mjs | Hooks first, then remark 3 (behaviour), then balance of everything |
| ecology | new src/fauna.js | Remark 4: species, behaviour, casts, spawn tables |
| world | src/gen.js, src/matter.js, new src/seal.js, tools/worlds.mjs, tools/sweep.mjs | Remark 2: the seal |
| art | docs/ART.md, src/view.js, src/shaders.js, src/pal.js, src/art-font.js, new src/view-fx.js | Style guard. Remark 3 (looks), look of the seal |
| creatures | src/art.js, new src/art-fauna.js | Remark 4: sprites and animation of every new species, reviewed by art |
| audio | src/audio.js, new tools/sfx.mjs | Remark 1 |
| ux (second wave) | src/ui*.js, src/save.js, src/main.js, src/pad.js, index.html, tools/hud.mjs | Texts, notebook, cards, seal messages |
| qa (second wave) | docs/QA.md | Plays it, tries to break it |
| main (director) | docs/STATE.md, docs/STUDIO.md, docs/ROUND5.md, src/gl.js, mac/, build/, trailer/ | Integration. Leave trailer/ alone |

## Contract A: fauna (systems builds the hooks FIRST, within its first minutes, then messages ecology and creatures)
- New species get type ids from 8 up. Audit every ordinal or implicit test on type in sim.js, matter.js, view.js (`t >= M.cyst`, `!== M.rod`, `cnt[0]`, array sizes): replace by flags on the species row (`prey`, `still`, `boss`, `neutral`, `helps`, `threat`). Report uses outside your files to their owners.
- src/fauna.js exports `FAUNA` (rows; data.js builds M and MT from it, avoid circular imports), `stepFauna(sim, i)` (movement and behaviour, called for ids >= 8), `hitFauna(sim, i, dmg, by)` and `dieFauna(sim, i)` (may be no-ops), `CAST[level]` (weights, group sizes, limits; the spawner reads it).
- Extra per-organism state goes in typed arrays made in sim.js (`va`, `vb`, `vc`), reset on spawn, compacted with the others, and safe for save/Continue.
- `hostile()` counts threats only. Neutral animals never count against the enemy limit.
## Contract B: seal
- src/seal.js exports `initSeal(sim)`, `stepSeal(sim)`, `openSeal(sim, forced)`; systems calls them. State in `sim.seal`: `{ st:'shut'|'breaking'|'open', t, k (progress 0..1), touch (ticks since you pressed against it), kind }` for ui, art and audio.
- Tile convention today: types > 7 are NOT solid. A seal tile must be solid for everybody and proof against digging, enzymes, hyphae, brine, blasts and bosses. World agrees the tile number with systems and art.
## Contract C: effects
- src/combo.js: rules. Everything visible is sent as `sim.fx(name, x, y, size, ...)` or lives in a list on sim. systems keeps the table below filled in so art and audio can follow.
- Limits on counts live in the sim, so that chaos never breaks the frame budget: sim step under 4 ms at 6,000 organisms, draw under 3 ms.
- No Math.random in the simulation. `node tools/bot.mjs replay` must stay identical.

## Shared table: new fx, lists and sounds (add your rows)
| Name | Kind (fx / list / snd / event) | From | Meaning, size, how often |
|---|---|---|---|
| `blow` | fx (x, y, R, o) | every carrier | `o = { car, ink, ink2, tier 0..3, T, x1, y1, a, arc, w, pts, thru }`. car: harpoon whip flash cloud hunter thread dash. ink: tox lit ox sul sug gro or null. tier 1 free, tier 2 at most 3 a second, tier 3 at most 1 a second |
| `blow` with `heal: true` | fx (x, y, R, o) | rhizo, all tiers | The healing pulse, every 2 to 3 s while a cell is hurt: car flash, ink gro, tier 1, T 22, centred on each healed cell. The most hurt cell gets the large one (R 34 to 66, reaches past the body), the others R 24. The cell itself gets `cell.mended` = the tick it was healed, for a swell. Harms nothing |
| `die` | fx (x, y, size, o) | kill() | Every threat that dies: `o = { type, by: ink or null, kx, ky, n }`. Replaces lyse/pop for threats (rods keep pop). Up to 60 a tick in a mass kill |
| `sim.rings` | list | flash, pulses | `{ x, y, R, t, T, tier, ink, ink2, thru, fed }`. From tier 1 the damage rolls outward with the ring. No `blow` is sent for these |
| `sim.fields` | list, max 14 | payload deaths, oxygen, sulfide, wakes | `{ x, y, r, ink, ink2, tier, t, T, sd }`. Same ink close by merges into one bigger field. A blast with ANOTHER ink detonates the whole field, 6 ticks later |
| `sim.clouds` | list, max 24 | kappa | as fields, ink tox. Same detonation |
| `sim.harps`, `hunters`, `threads` | lists | cnido, bdello, hypha | plus `tier`, `ink` |
| `sim.tier[k]`, `sim.pays` | state | census, 4x a second | tier 0..3 per partner kind; pays = the inks your body holds now, `[{ ink, tier }]` |
| `sim.combo` | string or null | census | the third level that is active now: `column`, `sea` or `holo` |
| `harpoon:inks:tier`, `whip:…`, `flash:…`, `toxin:…`, `swarm:…` | snd | each volley | inks are joined with + (`tox+lit`), may be empty. tier 0..3 |
| `lance:inks:3` | snd | cnido tier 3 | a full-length bar, once per 1.5 s |
| `whirl:inks:2..3` | snd | spiro tier 2, 3 | the whole body lashes at once; tier 3 sucks in first, throws 16 ticks later. Once per 0.8 to 2 s |
| `web:inks:1..3` | snd | hypha, Cable Bacteria | threads or arcs jump from body to body. Once per 0.5 to 2 s |
| `blast:inks:0..3` | snd | reactions, detonations | two inks meet on one body or in one field. At most 1 a tick; measured up to about 60 a second late in a run, nearly all tier 1. Neighbours merge into one bigger blast |
| `burn:inks:1..3` | snd | aerobe | respiratory burst: spare energy leaves as a pulse. Once per 2 to 4 s |
| `vent:sul:1..3`, `vent:ox:1..3` | snd | sulfur, cyano | a cloud of sulfide or oxygen leaves the body. Once per 3 to 5 s |
| `tier:partner:1..3` | snd, and event `tier` (x, y, { k, tier }) | census | a partner reaches a new tier: this must feel like a big moment. About 10 to 15 times a run |
| `combo:key` | snd, and event `combo` (x, y, key) | census | a third level wakes up. In about 38 of 100 smart bot runs: column needs three syntrophies, sea two, holo four. The largest sound of a run |
| Sound names `name:word+word:number` | snd | src/audio.js | Details are optional and unknown ones are harmless. `host:partner:cells`, `regrow:partner:cells`, `divide:partner:cells`, `exchange:partner:percent`, `pop::size`, attacks `name:inks:tier`, seals `name:kind:percent`. Warnings (`f_neck f_noose f_mud f_straw low hurt tide bossroar`) are never turned away. `node tools/sfx.mjs` measures any of them |
| land | fx | ecology | Springtail lands at x, y: dust to both sides, radius about 60, a few per minute |
| sim.veins | list | ecology | [{x, y, t}] the way Physarum grows, 8 px apart, t = tick it appeared. Gone after 60 s |
| f_scatter f_shut f_attach f_snap f_neck f_strike f_shell f_mud f_straw f_stolen f_glow f_noose f_merge f_leap f_land f_split f_friend f_gift f_visitor f_roll | snd | ecology | Only sent for animals on or near the screen |
| visitor, ally, friendend, stolen, returned | event | ecology | d = species key; for stolen and returned the partner key |

Payload inks: tox = kappa, lit = light bacterium, ox = cyanobacterium, sul = sulfur oxidiser, sug = proto-mitochondrion (burning sugar), gro = nitrogen fixer and mycorrhiza.
Every attack carries ONE of the inks your body holds, in turn. Two different inks on one organism react: a blast in both inks. A poisoned one bursts when it dies.
| `sealgrit`, `sealstep` | fx (x, y, n) | src/seal.js | A few grains when pressed; a piece of n tiles gives way (one per 5 ticks at most) |
| `sealbreak`, `sealburst`, `sealopen` | fx (x, y, width px) and snd `name:kind` | src/seal.js | It breaks (70 ticks), the tide bursts it (24 ticks), it is open. Once per exit |
| `sealpress:kind`, `sealstep:kind:percent`, `sealcrack:kind` | snd | src/seal.js | Pressed too early (every 24 ticks), a step because you grew (within 700 px), creaks before it breaks. kind: crust skin lining roots stoma |
| `sealno`, `sealbreak`, `sealburst` | event | src/seal.js | `sealno` d = { need, have, held }: pressed too early, at most once per 4 s |

## Shared table: species (ecology fills in, creatures and audio read)
| id | key | Latin name | Stratum | Role (threat / neutral / helps / prey) | Size in px | Silhouette and motion | Behaviour |
|---|---|---|---|---|---|---|---|
| 8 | pyroc | Pyrococcus furiosus | vent | prey | 7 | Coccus with a tuft of flagella on one side. School of 8-14 that turns as one | Darts away together when you come close, regroups. Dash through the school, or drive it into a corner |
| 9 | folli | Folliculinopsis (blue mat ciliate) | vent | neutral | 20 long | Vase stuck to a wall, two broad wings out of its neck. va 0 open, 1 shut (wings gone, vase only) | Filter feeder: its current draws everything within 90 px, food, clostridia and you. Drops what it cannot digest as food. Touch it and it shuts for 4 s |
| 10 | beggi | Beggiatoa alba | vent, mat | neutral | 9 per link, 6-9 links | Chain of drum shaped cells with bright sulfur grains. One sprite per link, vc = index of the link ahead (-1 = head) | Glides up the sulfide gradient and drinks it: follow it to a vent. Cut it and both halves live on |
| 11 | pyrod | Pyrodictium abyssi | vent | neutral | 10 per disc | Flat discs joined by thin tubes: draw a 1 px line from each disc to disc vc (-1 = none) | A net. Tubes hold whatever swims through, you and clostridia alike. A dash tears them |
| 12 | vampi | Vampirococcus lugosii | vent, mat | threat | 7 | Small dark oval with a flat sucker side. va 0 swim, 1 attached (sits on the membrane, an points INTO the host), pulses while it drinks | Leech: sticks to one of your cells and drinks energy. One dash shakes all of them off |
| 13 | asgard | Prometheoarchaeum syntrophicum | vent RARE | helps | 14 body, arms to 40 | Small ball with 3 long branching arms. va 0 arms drift, 1 arms close round you (vb 0..1), 2 done | Stay beside it for 6 s without dashing and it hands over a strong proto-mitochondrion. Dash into it and it lets go |
| 14 | volvox | Volvox aureus | mat | neutral | 40 | Hollow ball of dots, 3-5 daughter balls inside, slowly rolling (an). vb = damage 0..1 | Climbs towards light, breathes out oxygen that burns anaerobes: shelter for you. Bursts into 4 daughters (sz 7) that grow up again |
| 15 | spiros | Spirostomum ambiguum | mat | neutral | 46 x 8 | Long flat worm-like cell. va 0 long, 1 trembling (vb 0..1, half a second), 2 contracted to 14 x 12 for 2 s | Snaps short when shoved or hit and throws a toxin cloud. Its neighbours feel it and snap too, one after the other |
| 16 | vorti | Vorticella campanula | mat, leaf | helps | 13 bell, stalk to 44 | Bell at x,y on a stalk to hx,hy (on the wall). va 0 open and beating, 1 snapped (stalk coiled to 10 px, bell shut) | Cleaner: sweeps phages and small bacteria into its bell. Stand among them and you are safe from phages. Snaps back when touched |
| 17 | lacry | Lacrymaria olor | mat, leaf | threat | 18 body, neck to 100 | Tear shaped body at x,y; head at hx,hy; neck is a line between them. va 0 neck in, 1 aiming (vb 0..1, 40 ticks), 2 striking, 3 neck out and slack | Ambush: hides near a wall, whips out its neck. While the neck is slack it takes triple damage |
| 18 | dicki | Dickinsonia costata | mat RARE | neutral | 80 x 56 | Flat ribbed oval with a midline, 12-14 ribs a side, edge ripples. Slides, no legs | Grazes straight through soft ground and leaves a road of food. Phages and clostridia under it die, you do not |
| 19 | foram | Elphidium (foraminifer) | sediment, soil | threat | 26 | Spiral of chambers, open face at an with a brush of threads. va 0 crawling, 1 net out (vb 0..1), 2 pulling | Hits on the shell bounce off, the open face is soft. Its net pulls prey, foes and you into that face |
| 20 | kino | Echinoderes (mud dragon) | sediment, soil | threat | 24 x 9 | 11 ringed segments, spines, a crown of hooks at the front. va 0 head in, 1 head out (vb 0..1), 2 lunging | Digs through soft ground in jerks. Crumbs fall before it breaks out of the wall |
| 21 | dinop | Dinophysis acuminata | sediment | threat | 15 | Flat bean with a sail and a collar. va 0 stalking, 1 sucking (line from it to hx,hy, vb 0..1), 2 fleeing with a guest inside (vc = index in SY) | Steals a partner out of your cell in 2 s, then flees. Dash to break the straw; kill the thief to get your partner back |
| 22 | nocti | Noctiluca scintillans | sediment, leaf | helps | 28 | Clear balloon with one groove and one short tentacle, thin strands inside. va 0 dark, 1 flash (vb 1..0 in 40 ticks), 2 spent | Floats up, sinks. Bump it: it flashes and every threat within 120 px is stunned for 2 s, more balloons answer |
| 23 | gromia | Gromia sphaerica | sediment RARE | neutral | 56 | Plain heavy ball with a dark mouth, rolls (an = roll angle) | A living boulder. Rolls a trench through the mud, crushes whatever is in its way, not you: you are pushed aside |
| 24 | noose | Drechslerella dactyloides | soil | threat | 20 | Stalk on a wall (hx,hy) with a ring of three cells at x,y. va 0 open, 1 closing (vb 0..1, 24 ticks), 2 shut, 3 reopening | Closes on what swims into the ring: worms, amoebae, you. Lure others in |
| 25 | elegans | Caenorhabditis elegans | soil, leaf | prey | 34 x 5 | Thin worm, travelling S wave. vb = phase of the wave. va 0 swim, 1 turned back in an omega shape | Grazes bacteria, reverses at a touch and thrashes away. A big meal if you catch it |
| 26 | dicty | Dictyostelium discoideum | soil | threat | 7 single, slug 14-30 (sz grows) | va 0 single blob, 1 streaming to a centre, 2 slug: long drop, tip at an | Harmless alone. Without food they stream together into a slug that hunts. Every hit knocks amoebae loose |
| 27 | folsom | Folsomia candida (springtail) | soil, leaf | neutral | 34 x 16 | Six legs, antennae, fork folded below. va 0 walk, 1 crouched (vb 0..1), 2 flying | Crouches, then leaps 100 px. Landing stuns and scatters. It follows the smell of Streptomyces and spreads it |
| 28 | strepto | Streptomyces coelicolor | soil, leaf | helps | 24 | Mat of branching threads on a wall with coils of spores. vb = age 0..1 | Its antibiotic kills bacteria within 60 px, amoebae keep away. Phages do not care |
| 29 | physar | Physarum polycephalum | soil RARE | helps | 44 | Fan of veins that throb. Veins are drawn from sim.veins = [{x,y,t}] (points 8 px apart, 3 px thick) | Lie beside it and it takes 6 energy, then grows a vein along the shortest way to the best thing around: a partner or the way out |
| 30 | philod | Philodina roseola (rotifer) | leaf | threat | 38 x 11 | Telescoping body, foot at hx,hy, two wheels at the head. va 0 looping like a leech, 1 wheels opening (vb 0..1), 2 wheels turning | Anchors, then a strong current drags all in front of it into its jaws. Swim sideways out of the cone |
| 31 | milnes | Milnesium tardigradum | leaf | threat | 40 x 18 | Eight stub legs with claws, round mouth. va 0 walk, 1 rearing (vb 0..1), 2 bite, 3 tun (barrel 18 x 14) | Hunts worms, rotifers and you. Badly hurt it dries into a tun that nothing dents, and wakes with half its health. Hit it as it wakes |
| 32 | hydra | Hydra viridissima | leaf | threat | 18 stalk, 6 arms to 56 | Foot at hx,hy, column to x,y, arms from there towards an. va 0 arms loose, 1 arms spread (vb 0..1), 2 hauling in | Arms sting and haul. It does not sting a host of cnidocysts. Killed, it leaves two small ones, once |
| 33 | mite | Protacarus crani | soil, leaf | helps | 14 | Round body, 8 short legs, two pincers. va 0 wander, 1 with you, 2 biting | Give it 2 s beside you and it guards you for 60 s: eats phages, clostridia and leeches |
| 34 | elysia | Elysia chlorotica | leaf RARE | helps | 90 x 60 | A leaf that crawls: branching veins, head with two horns. vb 0 folded .. 1 spread | Spreads in the light and leaks sugar and oxygen. All your cells heal beside it |
| 35 | eugle | Euglena gracilis | mat, leaf | prey | 18 x 6 | Spindle with one whip in front, body swells and stretches in waves (vb phase) | Gathers in the light. Your shadow or a dash sends them corkscrewing away |

Reading it (ecology): sprites face +x and turn with `an`. `sim.va[i]` = state number, `vb` = progress 0..1 inside it (or as named), `vc` = link to another organism or index, `hx, hy` = second point (anchor, head, mouth end). Sizes are full length in world px; the hurtable part is a circle of radius `sz` around x,y (volvox and dicty change `sz`). Every animal is ONE organism, except beggi (one per link) and pyrod (one per disc). On a wall: folli and strepto have x,y on the body and `an` away from the wall; vorti, noose, hydra and philod have x,y at the bell, ring or head and hx,hy at the foot. `fl > 2` = struck. Stunned = `sim.tick < sim.stun[i]`: stop the animation. RARE = at most one per stratum.
Openings a player should notice: folli 0, lacry 3, foram face, milnes waking.


## Addresses for SendMessage (`to`): team names do not work, use these ids
systems a0c2fe1da062ad43e · ecology accb475d8413b5624 · world a9649ce812c0e60dc · art adaeaae9f4d496240 · creatures ad34ea14bdd587288 · audio a9bd106c8569b06b5 · ux a329c842a41066719 · director main
