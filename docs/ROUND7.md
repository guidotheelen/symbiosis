# Round 7: more microbiology, one pixel size, seeds

## Organisms (ids 64 to 71, src/fauna-micro.js, painters in src/art-micro.js)
| key | Lives in | What it does in the game | Source of the fact |
|---|---|---|---|
| myxo | soil | A pack that kills by touch. Four or more starving cells build a mound; broken near you, one spore rides along | kaiserlab.stanford.edu/fruitingKL.html, elifesciences.org/articles/72409 |
| mavir | sediment, leaf | Rides with you; each one takes one phage and leaves two new ones. Cures infected harmless animals | mr.mpg.de/14545423/viruses-protect-their-hosts-from-other-viruses |
| mesod | mat, sediment | Steals chloroplasts from Euglena. Killed while green, they circle you for 30 s and make sugar in light | PMC6588620, PMC3616380 |
| pseud | soil, leaf | Harmless until you strike one: all neighbours within 48 px fire back | PMC7589516 |
| nibbl | mat, sediment | Bites pieces off anything larger, darts off, divides after 7 pieces | botany.ubc.ca/keeling/PDF/22nibbler.pdf |
| halte | mat, leaf | Eats phages and nothing else, divides on them | sciencenews.org/article/first-microbes-eat-virus-virovory-algae |
| eryth | sediment | Its eye follows the nearest hunter; its piston knocks away what comes close | en.wikipedia.org/wiki/Erythropsidinium |
| thiom | vent, mat | Leaks sulfide for who rests beside it; a dash knocks off buds with food | nhm.ac.uk/discover/news/2022/june/worlds-largest-bacteria-are-visible-naked-eye.html |

The game takes liberties: real Mavirus works against the giant virus CroV, not against phages, and nobody carries a spore as a spare life.

- **Riders** are organisms of type mavir with va 1 (virus), 2 (spore), 3 (chloroplast). They are drawn, so what circles you is what you have. They stay behind at a layer change.
- **Biofilm call** (`pulse`): 12 or more tiles of film within the screen pull loose rods, Pseudomonas and Allochromatium in, every 150 ticks. After the potassium waves of Bacillus biofilms (nature.com/articles/nature15709, PMC5497501).
- `node tools/species.mjs` stages every one of these behaviours.
- `MAXT` in data.js is 96: 24 places are free.

## Seeds
Title, SEED: six digits, by arrows, stick, mouse or typing. The same number grows the same five layers for the same doors; what lives there still depends on how you play. 000000 means none chosen. The end screen offers SAME SEED.

## One pixel size
Rule and exceptions: docs/ART.md. Measure: `node tools/perf/grid.mjs A B <folder>`.

## Sound
Merged from the sound round: danger and good news push the rest aside, deep blows take turns, rewards are brighter. Judged by measurement only: nobody has listened yet. Compare by ear: `docs/progress/sound-round7.wav` (not in git), times in the .txt beside it.
The music follows the hunters around you (`danger` in main.js). Before, it stood at full strength nearly all the time from the third layer on.

## Speed
docs/PERF.md, third round. In JavaScriptCore, the engine of the Mac app: ticks about 10% faster, layers 2 to 5 start 18 to 33% faster. The finer graphics cost nothing measurable on the same world.

## Balance, 100 runs each
Smart 49% (goal 40-50), random 24% (15-30), no producers 16% (under 15; it was 16% before this round too). The cap on Mavirus was halved while these ran: smart and random were not repeated.

## Known
- `node tools/hud.mjs 3000` exits 1: with the new organisms the boss bar moves 7.2 times a minute in the phage fight of seed 5 (limit 6): it flips between top and bottom as the phage lands and lifts off, never during a warning. No caption is involved. Holding it still for 3 s in place of 2 was tried: no fewer moves, and it covered the boss's head three times as long.
- Not tested: sound by ear, play by people, a long heavy fight in the Mac app.
