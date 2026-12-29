# ART BIBLE (Art Direction guards this; veto applies to anything visual)

**One sentence:** a specimen under a dark-field lamp. You are the only white thing; matter is black; the water glows; whatever is stained red wants to kill you.

## 1. Principles
1. **Silhouette first.** If it is not recognisable as a black shape at 1x, redraw it. Never add detail to fix a weak shape.
2. **Flat tones.** Every surface picks from a short ramp. No gradients, no blur, no smooth alpha, no dither used as shading.
3. **One lamp.** The light is you. It falls in hard steps and matter casts hard shadows. Other lights are small and mean something.
4. **Alive means moving.** Life is shown by deformation, beating and drift. Never by eyes, faces, sparkle or extra pixels.
5. **Raw.** Leave empty space empty. When in doubt, remove it.
6. **One pixel.** Every picture lies on the one internal grid: the world, effects, words, menus. Every stair in a contour is 1 px. Large flat areas and lines of 2 px are fine; a square of 2 px and more, or a stair of 2 px, reads as a bigger pixel and is not. (The owner's rule, round 7. It replaces the blocks of 2 px.)

## 2. Value ladder (luma 0-255, measured on the screenshot)
| Class | Luma | Rule |
|---|---|---|
| Matter, core | 5-40 | Darker than the lit water beside it. Exceptions: the facets of polarised light and the glowing walls of the leaf (section 11). |
| Water, 4 flat steps | 5-107, depends on the optics | Ghost, shadow, far, lit. One hue per stratum. A fifth tone exists for single-pixel specks and thin lines only. |
| Matter, lit crust | 55-103 | Only where the lamp reaches it. |
| Fossil bone | 87-107 unlit, 137 lit, rim 182 | The one matter that stays pale in the dark, so finds read from afar. Bone tiles only. Landmarks get no lamp of their own: there is one lamp. |
| Rim line of matter | max 165 | 1 px. Dim out of the light, never white. |
| Neutral life (prey) | 100-165 | Grey bone. No signal colour. |
| Threats | 139 | Vermilion, full strength everywhere, never dimmed. Always inside a **2 px black edge**, which nothing else in the world carries. See "Colour vision" below. A struck organism turns bone for a few frames and keeps its edge. |
| Signals (energy, oxygen, text) | 150-215 | Small areas only. |
| Your big effects | body 40-185, front up to 225 | Only as a moving front or a texture, never as an area that stays. Fields that stay: stain 25-60, rim body tone. |
| **You: the membrane** | **250** | `#fffbe9`. The brightest thing. Nothing else in the world may hold this colour for more than 0.3 s. |

**Colour vision.** No red stands out from both dark and lit water for everyone, so a threat brings its own contrast: light ink against its own black edge.
- **Minimum: threat ink against its edge 4.5:1 or more** in normal, protanopia and deuteranopia. Measured in Chrome's emulation: 6.5, 4.8 and 7.6 (before: 5.3, 3.8 and 6.3).
- Against water, rock and facets, the better of ink and edge is 2.6, 2.5 and 2.8 at worst, over all five optics (round 6, measured on `lens` in src/pal.js). Ink alone drops to 1.1 on lit leaf under protanopia: never draw a threat, or a warning, without its edge.
- Changing vermilion, black or any water tone means measuring again (CDP `Emulation.setEmulatedVisionDeficiency`).

## 3. Fixed colours: one meaning each
| Ink | Hex | Means |
|---|---|---|
| Bone white `H` | `#fffbe9` | You. Your membrane, your nucleus. In menus: the title and the selected thing. |
| Bone `h` | `#e6e0cc` | Text, instruments, your threads and harpoons. |
| Ochre `U` | `#e3a83b` | Energy, sugar, food, your hunters (these have a bone head and a thin edge, so they never pass for a threat). |
| Pale cyan `F` | `#a9dcd2` | Oxygen, your light, your speed. |
| Olive `o` | `#a3a53a` | Sulfide. |
| Violet `v` | `#8c7fc0` | Your toxin. |
| Tissue pink `p` | `#c98f9b` | Host tissue: roots, mitochondria. |
| Vermilion `c` | `#ff5f3c` | Danger. Only danger. Never decoration, never "low stock". |
| Black `k` | `#0a0d0e` | Edges, plates behind text. |

## 4. Line, stipple, hatch
- Lines are 1 px. Only bosses may use 2 px.
- In water, stipple means **dissolved chemistry**: world-anchored grid, single pixels. The only other specks in water are drifting plankton, one tone up. The shoal (`shoal()` in src/shaders.js) is of that kind: rods of 2 to 3 px in patches, one tone up, never an ink, never an edge.
- In water, diagonal hatch means **toxin** and is violet.
- Inside matter, lines and specks may show material (laminae, cleavage, crumbs), one tone away from their ground, never in a signal colour.
- Debris and death are darker than the living thing they came from.
- Rings of 1 px: only for a trade, a wild partner, or once at the head of a dying boss. A thin white ring looks like a cell, so it is forbidden. Shockwaves are thick and torn (section 10), so they cannot be mistaken for one.

## 5. Strata
| Stratum | Water | Matter | Ghosts in the far layer |
|---|---|---|---|
| Vent | cold blue | black smokers, rust crust, olive plumes | chimneys |
| Mat | teal | laminated domes, moss crust | dome arcs |
| Sediment | grey umber | faceted grains, like a thin section under crossed polars | round grains |
| Soil | plum ash | black crumbs, pale pink roots | strands |
| Leaf | chlorophyll green | cell walls with a middle line | cell walls, sun shafts |

## 6. UI
- The UI is laboratory furniture: rulers, scale bar, leader lines, plate captions. During play it owns the edges only; the middle 60% of the screen belongs to the world.
- Text sits on a flat black plate (`k`, alpha 1) or on nothing but black. Never straight on the world, never half-transparent, no text shadow.
- One exception: the victory screen. There the world is bone, you are the black shape, and text is black ink straight on bone. No other screen may do this.
- Three text tones: `H` title or selected, `h` body, `g` secondary. `d` is for rules and ticks, not for words you must read.
- Fades in at most 3 hard steps. Motion snaps to whole pixels.
- Plates have 1 px corner ticks, no full boxes, no rounded corners, no icons from outside src/art.js.
- Organism pictures in the UI are never enlarged. Beside words: the sprite itself. In the notebook and on cards: the partner painted at that size with lines of 1 px (`PLATES` in src/art.js). A small species is shown as many at once, at the size they have in the water (`herd` in src/ui.js). A mutation glyph stands in a 1 px ring with ticks.

## 7. Do / don't
- DO enlarge a shape before adding a colour. DO keep at least a third of the frame in one tone.
- DO snap everything to whole pixels, parallax included.
- DON'T use faces, smiles, highlights on balls, drop shadows, glows.
- DON'T introduce a new hue. Ask Art.

## 8. Review checklist
1. Squint: do you find yourself in half a second, then the threats, then the way out?
2. Convert to grey: does the ladder in section 2 hold?
3. Count tones in any 40x40 px area without organisms: at most 6.
4. Is each colour used with its one meaning?
5. Does it still read with 300 hostiles, the tide and a flash on screen?
6. Two frames, camera moved 1 px: does anything crawl, flicker or change size?
7. Is there anything you could remove?

## 9. How the picture is built (for whoever adds things)
- **Lamp**: src/shaders.js traces from every pixel to your nucleus through the tile map. Water picks one of 4 tones (one step at 55% of the radius, one at its end); matter in between gives a hard shadow; the first 9 px of matter facing you gets the lit crust. Biofilm lets light through.
- **Contours** are smoothed from the 4 px grid. So are pools, oxygen, floc and the seam between two kinds of matter. The script paints the big effects (section 10) into a coarse mask of 512 x 256 blocks of 2 px; `SHARP` in src/shaders.js draws that mask again on the pixel grid before anything reads it, so no block ever reaches the screen. New tile types need one row in `MATS` (src/pal.js); an unknown type gets the stratum rock look.
- **Small lights** (vents, flash, your own light bacterium) speak the same 4 tones in the terrain shader. The brightest wins, nothing adds up. A wild partner has no light: its dashed ring is enough. Call `light(x, y, r)`; at most 14 per frame.
- **Exit**: a pale shaft of water with rising streaks up to the opening. It is the only water that may go beyond the 4 tones, and nothing else may use it.
- **Swarm**: all black edges first, all bodies second, so a crowd is one shape. From 5 small threats in a 16 px square on, only heads are drawn, and at most 4 per square: the rest is hidden behind them anyway. Food lies under whatever hunts there.
- **State is shown on the body**: cell ring = health, dim organelle = dormant, flowing ochre dots between organelles = a working partnership, coloured packet to the nucleus = product.
- **Fed is ochre and heavy.** A guest that is fed has an ochre cell ring, and a 2 px ochre bar with travelling gaps comes from its feeder (single dots = partners that touch without feeding). Everything it fires carries ochre and is drawn thicker: trail and block on the harpoon, inner band of the flash, blocks in the toxin, block on the hunter, tips and strike of the filament. Nothing else is added. From tier 1 on the payload ink (section 10) takes the place of ochre on what it fires; the ochre ring and bar inside the body stay.
- **Out of energy** (`s.s.low`): your line stays full bone white and gets thicker, always. The body goes limp: the outline no longer breathes and stands loose from the cells, over your own organs; the inside is plain black, guests dim and stop moving, all ochre goes. The line is never dimmed in any state.
- **Partner died** (`c.shock`): the guest is dim, with an ochre stump of the bar that gets shorter as it recovers.
- **Openings are pale, attacks are red**: a boss part that turns bone grey can be hurt. A boss strike is drawn at its true width: marching bars while it aims, one solid slab from the moment the aim is locked. The needle column ends at your biofilm. The terrain shader draws it (`lane()` in src/view.js) below every membrane, so you always see yourself.
- **What can ignite says so**: an oxygen pocket has a plain cyan outline; when a dash would set it off, the outline runs with bone dashes and bone pixels snap inside. A body wet with brine wears an olive skin outside the white membrane that runs off from top to bottom in the time it lasts. Neither shows in the half second after a blast, when nothing can ignite.
- **Red edge means it hurts**, also on matter (brine surface, tide surface).

## 10. The effect language (round 5: "way more extreme")
The user lifted the old ban on particles and screen-wide moments. Taste did not change: extreme comes from **scale, shape, contrast, timing and matter**. Never from glow, blur, gradients, alpha or sparkle dust.

**One rule reads every combination: carrier = shape, payload = ink + texture + outline, tier = size.** Two payloads in one effect become diagonal stripes of both inks.

| Carrier (`car`) | Shape | Tier 1 | Tier 2 | Tier 3 |
|---|---|---|---|---|
| harpoon | lance: straight bar with a barb | 4 px wide, 8 ticks | 12, 14 | 28 with side ribs, 22 |
| whip | crescent that sweeps | radius 24, 8 | 56, 12 | 120, 18 |
| flash | shockwave: block, then a torn front that hollows out | 60, 14 | 110, 20 | 210, 30 |
| cloud, field | stays: thick rim, stained inside, a wave each time it bites | 30 | 65 | 130 |
| hunter | burst where it hits | 12 | 34 | 80 |
| thread | jagged bolts with lumps where they end | 2 px | 4 px | 7 px |
| dash | the strip you travelled | 26 ticks | 44 | 80 |

| Payload (`ink`) | Ink | Texture | Outline of a burst |
|---|---|---|---|
| none | bone | flat | rough |
| tox | violet | moving diagonal hatch | saw teeth |
| lit | pale line on near black | survey crosses, 26 px apart | twelve hard rays |
| ox | cyan | hollow bubbles, rising | lobes |
| sul | olive | smoke bands | billows |
| sug | ochre | crystal facets | hexagon |
| gro | leaf green | veins | six leaves |

**Order of a blow:** 2 ticks solid bone block, then a bright front (4, 8 or 14 px) with a black edge in front of it, the textured body behind it, a hole that eats it from the middle, a stain, gone. Edges are torn by single pixels, textures are worked out per pixel, and both lie on the world, so nothing crawls. Rock stops it, casts a hard shadow in it, and its crust takes the ink: a blast draws the cave. A pulse that rolls out has its front exactly where the damage is.

**Danger always wins.**
1. Everything large is painted by the terrain shader, below every membrane and every threat. Only harpoon tips may lie on top.
2. Your effects never use vermilion. Flying pieces of the dead are dark red-brown and are never drawn over your body.
3. Bone white `H` in an effect lasts 2 ticks. The light payload uses a paler grey-green for the rest.

**No strobing.** One guard in src/view-fx.js: at least 24 ticks between two large bone blocks (2.5 a second at most). When it refuses, the block takes the ink's middle tone. The two-tone picture (tier 3 only) lasts 2 ticks, at most once in 60 ticks, and keeps threats in vermilion with their black edge. FLASHES: REDUCED (`view.calm`) turns off both.

**The body shows the build** (`stack()`): every kind of guest grows its own organ through the membrane. Harpoon cells: barbed spears that pull back when they fire. Spirochaetes: whips. Kappa: violet warts. Hunters: ochre launch tubes. Sulfur oxidisers: olive tubes. Cyanobacteria: green chains. Fungus: branching threads. Light: rays. Nitrogen fixers: pink nodules. More of a kind = longer, thicker, more of them. Five harpoon cells are a sea urchin. Thicker Membrane is a thicker white line.

**A gain is told by the thing you gained**: the partner itself as one huge flat stamp in the water (its plate, with lines five times as thick), twice as wide as you, for 54 ticks, with a front that pushes the water away. A new tier: larger. A syntrophy: both glyphs slide in from the sides and ochre bolts join them. A third-level combination: three stamps and a full-screen blow.

**Kills**: 2 ticks bone block, then a splat in the ink that killed it, and dark pieces thrown the way it was struck. A piece is a small chip with broken corners (`R.chip`), a round part is a bead (`R.bead`), never a square. Small life gets a small splat; above 36 effects at once only the pieces.
- New empty cell: a bone ring and twelve black-edged bars pushed outward from the whole body. Lost cell: a ragged bone splat with shards, 34 ticks.
- Flashes, FULL: bigger, slower, heavier. The effects layer has a memory (`settle` in view-fx.js): overlapping blasts are one shape, a covered point stays covered at least 24 ticks, and a new blast only pushes the outline. The first ink stays; a heavy blast may repaint once in 45 ticks. Two exceptions: toxin is the ground, any other ink may lie on it and it never takes the place back; and where a shape has worn down to a stain, the next blast brings its own ink. Only the outline is bright, the inside is dark texture. Bone blocks stay guarded.
- A body turns white from a hit at most once in 35 ticks. The camera lurches, it never rattles. Light from a large pulse at most once in 90 ticks.
- Target with a maximum build in FULL: at most 20% of the screen changes brightness more than 3 times a second. Measure real pixels, not the mask.
- Flashes, REDUCED: no bone blocks, no two-tone picture, no pulse light, no moving texture. Ink colours the water flat at about the brightness it already had.
- Your line and its black edge are drawn last, over everything, threats too. When a large threat (radius 7 or more) or a boss lies over your nucleus, the nucleus is drawn once more on top. In the two-tone picture you are a white line on black with 8 px of black around it.
- No partner is invisible at tier 0: Hunter bacterium has loaded rods outside and each hunter drags an ink line, Mycorrhiza has a green stem with pale branches, Nitrogen fixer has nodules on stalks whose cores light up while they feed. Its heal (`heal: true`) is growth, not a blast: green tissue spills out of the healed cell in 28 ticks with no white and no pieces, and the cell swells once in 18 ticks (`cell.mended`) with a green ring.
- Every inked area is yours: clouds and fields only hurt threats. Danger is never an inked area, it is vermilion with a black edge, or matter.
- Shape rule for animals: solid bright body and black edge = threat. Light line around a dark or hollow inside = not a threat. Hue alone never decides.
- No crumbs, food, shards or hunters are drawn on your body, and at most 90 crumbs close beside it.

## 11. The seal on the exits
A plug of another matter than the rock around it, one tone lighter even unlit: vent mineral blocks, mat leathery sheets, sediment glued grains, soil woven roots, leaf two guard cells. **Its thickness is the progress**: with every cell you gain pieces fall from below.
- Held by a boss: the last layer is wrapped in dark red and tissue pink bands.
- Ripe: pale light runs in the cracks. It bends under your push (`bulge`).
- Breaking: thick pieces in its own colour, one bone blow. Forced by the tide: the same at tier 3.
- **No shaft of light before it is open.** That is what misled the player.

## 12. Edges tell friend from foe, without colour
Threat: vermilion in a 2 px black edge. Prey: 1 px black. Neutral and helpful: a 1 px pale edge and no black, with at most one area in the ink of what it gives. No round dark spot near a front end, no curved line inside a round body: they become an eye and a smile.

## 13. Motion of the big moments (ticks at 60 Hz, all in src/view.js)
These are told with the shapes that are already there: outline, waist, segments, lamp. Animations follow simulation ticks, not drawn frames.
| Moment | What happens |
|---|---|
| **Your death**, 130 | 0-14 hold, the lamp falters once at 8. 14 nucleus out. 26 the outline breaks into 7 arcs that drift, turn and wear away from their ends. The water loses one tone at 14, 30 and 50 and goes black at 74 and 112. Partners float off in ever darker steps. Vermilion is the only colour that never dims. |
| **Division**, 36 (follows `c.born`) | The pair stretches away from the middle of the body, so the outer membrane shows it. One bone outline, waist to zero at 60% of the time, snap, the halves overshoot by 7 px and settle. |
| **Worm death**, 74 and on | From tail to head, one segment every 2 ticks: bone for 2 ticks, grey for 2, then ochre crumbs. One ring, at the head. |
| **T4 death**, 106 | The legs give way, the sheath goes ring by ring from the bottom, the head opens in its six facets, which sink and darken. |
| **Hit on you**, 6 | The struck cell is pushed in 5 px and the outline is blank there for about 8 px either side. |
| **Dash**, 10 | The body is up to 24% longer along the way it goes, and 12% narrower. |
| **A partner feeds a partner**, 31 | A square packet in the ink of what is handed over runs from giver to taker in 17 ticks with a line behind it, then the taker's ring holds that ink for 14. The first time the packet and the ring are heavier. `view.chain({ a, b, pool }, strong)`. |
| **Ignition** (dash from brine into oxygen), 12 | Full size at once: a torn bone shape with a pale cyan edge, behind every body so you and the threats stand black against it. Hollow at 4, cyan rags at 7, gone at 12, then olive sulfur grains fall. The terrain shader draws it on open water only; rock is not painted, but water behind a wall is, because the damage passes through rock too. Shape is never an even star. |
| **Scorched cell**, 90 | Soot with an olive crust; the organelle returns in three steps. |
| **T4 fight** | The camera sits 54 px above you, so the whole phage fits, and stays there until it has come apart. |

## 11. Optics (round 6)
Every stratum is seen through its own microscope. The colours are in `lens` (src/pal.js), the drawing in src/shaders.js behind `OP` and `ID`. The rows without `lens` are plain bright field: seen while the optics switch, and used by the victory screen.
| Stratum | Optics | Ground | Matter | Neutral life | In grey you still know it by |
|---|---|---|---|---|---|
| Vent | dark field | almost black | only its rim: dull gold, rust | pale gold | thin lines on black |
| Mat | relief | calm teal, no ghosts | dark, 2 px light at the upper left, 1 px dark plus 2 px shadow at the lower right, embossed laminae | same light and shadow, 1 px | embossed slabs |
| Sediment | polarised light | dark plum grey | flat facets: steel blue, straw, plum; dim outside the lamp | each 30 px patch in one of three interference tints | black seams between facets |
| Soil | phase contrast | grey plum | flat, almost black | pale halo outside the body | pale hard line round every dark lump |
| Leaf | fluorescence | black | walls glow in flat greens, chloroplasts as dots | green | thick bright walls on black |

- **Light comes from the upper left** in relief, for everything, always.
- Optics touch only matter, water and neutral grey bodies. You, threats, food and inks look the same in every stratum. No red fluorescence.
- **Glass bodies**: a hollow body is filled once with black at alpha 0.06. You do not see it; the composite pass reads it from the alpha channel to tell inside from outside. Alpha in the scene: 0.5 matter and membranes, 0.75 water, about 0.7 inside a glass body, 1 a sprite.
- **Facets** turn only while the camera travels: at most one in eight, never more often than every 24 ticks. Never on a clock.
- **Out of focus** is a flat disc or bean with one hard ring. No blur. Behind the plane: two layers of discs, brown clumps of floc, and now and then a giant. In front: only a broad, faint band, drawn under all life. A thin ring near you would look like a range circle, so it is not allowed.
- **The far layer is always duller than anything you can touch.** The net of cell walls behind the leaf stays darker than the real walls.
- **Floc** (tile 14) is lumps in three browns with dark gaps, duller than the energy ochre: it is not food. **Threads** (15) are 1 px and sway, one colour per stratum. **Glass** (16) is facets with a pale rim; the lamp passes.
- **The switch is an event**: after you arrive you see bright field, then the new ground (84 ticks), then the new light (104 ticks). Two hard steps, no more.

### Flicker: what counts (measured, round 6)

- One bright stripe passing a dark spot is one flash. A threat is therefore a solid bright body with at most thin dark lines, never bright stripes on a dark inside.
- An animal or hunter is drawn turning at a limited rate (`turn()` in view.js). The heading in the simulation can jump 180 degrees in a tick.
- Trails of hunters and harpoons use the body tone; only the head is bright. On the black ground of the leaf the texture of a blast stays dark and only its rim is bright.
- REDUCED: goal 12 percent in every stratum. Your projectiles are 1 px strokes just lighter than the water, without a black edge, only the tip is light; no hit flash; threats lose their thin dark lines, a wide dark part (a mouth) and the black edge stay; lit water in mat and soil is a step darker; animals animate and turn at half rate; few particles, without edges.
- Goal: at most 20 percent of the screen above 3 flashes a second. This is our own measure, not a photosensitivity test.

### The giant in the depth

- One giant passes under everything. It enters on the right as you arrive, is on screen within seconds, and returns at another height.
- It is never lighter than the lightest water, has no dark edge and always moves. So it is not a threat and not ground.

### What animals do to the water

`dart` needles, `glass` scales, `squirt` jet, `land` ring of dashes (`acts()` in view-fx.js). Each reaches as far as its rule does. Bone and water colours, never vermilion, never drawn over your body. REDUCED: fewer pieces, no black edge.

### The pixel grid: how it is kept (round 7)

- `node tools/perf/grid.mjs <before> <after> [folder]` counts corners where both edges are 2 px or longer. In a contour on the grid at least one of the two is 1 px. Words and right angles count too, so compare, do not aim at 0. The folder gets a map: yellow = coarse corner, orange = stair, red = square.
- Do not call `R.draw` with a scale. Paint a larger sprite, as `hunter2` and `harpoon2` are.
- Do not test a tile type in the terrain shader straight from the 4 px tile: use `occ`, `soft`, `pool`, `gas` or `blend`.
- The first partner screen shows the world at 1:1, like play. The title comes into focus through soft-cornered flat patches. The short focus mosaic at a new layer keeps its plain blocks on purpose, and so does the studio logo.
- Marks in the interface may be plain squares: tier boxes, colour keys, meter fills and the packets in the wiring diagram. They are signs in a diagram, not pictures of life or matter.
- The canvas is always a whole number of CSS pixels (`resize()` in src/gl.js), or the browser stretches one line.
