# Symbiosis

A pixel-art roguelike about cooperation. You are one cell, 3.8 billion years ago, and you cannot fight.
Take in other microbes: they feed each other, power your body and defend you.
Grow, then climb five generated worlds to the light, ahead of a rising tide of viruses.

## Play

Open `build/Symbiosis.app` (Apple silicon, built for macOS 13 or newer; tested only on macOS 27.2).
Or run `npm start` to play in the browser. This needs Node.

| | Keyboard | Mouse | Gamepad |
|---|---|---|---|
| Swim | WASD or arrows | hold left | stick or d-pad |
| Dash | Space | right click | A |
| Biofilm wall | hold E or Shift | hold right | X or right trigger |
| Swap or release a partner | hold Q | hold middle | hold Y |
| Choose which partner leaves | tap Q | | tap Y |
| Choose a card | A/D and Enter, or 1-3 | click | stick or d-pad, then A |
| Pause | Esc or P | click the magnification label | Start |
| Full screen | F | | |

A controller the game doesn't recognise can be set up under Settings, Controller.

Discoveries, settings and your best run are saved. A run in progress is kept from the start of the current layer: choose Continue on the title screen.

## Work on it

Plain ES modules and WebGL2. No dependencies, and no build step for the browser version.

| Command | What it does |
|---|---|
| `npm run app` | builds the Mac app (needs the Xcode command line tools) |
| `npm test` | six bot playthroughs |
| `node tools/bot.mjs 100 all nomaker 300000` | the smart bot without producers; must win less than 15% |
| `node tools/bot.mjs stress` | simulation speed with thousands of organisms |
| `node tools/bot.mjs replay` | checks that the same seed gives the same run |
| `node tools/sweep.mjs 40 swim` | checks that every generated world can be finished |
| `node tools/shot.mjs out.png "<js>"` | screenshot of the real game in headless Chrome |
| `node trailer/camera.mjs shoot <dir>` | films the trailer shots from the real game |
| `node trailer/edit.mjs <dir> out.mp4` | cuts the trailer (needs ffmpeg) |

- `docs/STATE.md`: direction, systems and current status
- `docs/ART.md`: the style bible
- `docs/STUDIO.md`: who owns which files
- `docs/QA.md`: test findings
- `tools/audio-test.html`: listen to all music and sounds (through `npm run serve`)
