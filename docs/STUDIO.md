# Studio: teams, ownership, how we cooperate

Round 5 (docs/ROUND5.md) is finished; its contracts still describe how the files work together.

| Team | Owns (only they edit) | Mission |
|---|---|---|
| Art Direction | docs/ART.md, src/shaders.js, src/view.js, src/view-fx.js, src/pal.js, src/art-font.js | Create and GUARD the style. Veto over anything visual, including UI. |
| World & Matter | src/gen.js, src/matter.js, src/seal.js, tools/worlds.mjs, tools/sweep.mjs | Terraria-grade generation, Noita-grade material simulation. |
| Systems & Balance | src/sim.js, src/data.js, src/combo.js, tools/bot.mjs | Metabolism, symbiosis, ecology, bosses, roguelike depth, fair difficulty. |
| Experience (UX) | src/ui.js, src/ui-flow.js, src/ui-logo.js, src/save.js, src/main.js, index.html | HUD, onboarding, menus, juice, input, saves. |
| Ecology | src/fauna.js | Species, behaviour, casts. |
| Creatures | src/art.js, src/art-fauna.js | Sprites of every organism, reviewed by Art. |
| Audio | src/audio.js, tools/sfx.mjs | Score and SFX. |
| Director (main) | src/gl.js, mac/, tools/shot.mjs, tools/serve.mjs, docs/STATE.md, docs/STUDIO.md | Engine, Mac app, integration, final call. |
| QA (second wave) | docs/QA.md | Plays the build and tries to break it. |

## Rules
1. Edit only your own files. Need something elsewhere? Append a request to docs/BOARD.md AND message that team directly.
2. The game must run after every save: other teams are testing against your files right now. Make small, complete edits. Run `node --check` first.
3. Prove it with pixels: `node tools/shot.mjs out.png "<js>"` runs the real game in its own private Chrome. Look at the PNG yourself. Hooks: `g.go(level, ['cyano',...], seed)`, `await g.bot()`, `g.run(steps)`, `g.G.sim`, `g.G.state`, `g.stat`. Example: `node tools/shot.mjs /tmp-dir/x.png "await g.bot(); g.go(2,['cnido','spiro','aerobe'],7); g.G.sim.god=true; g.run(1800)"`. Write temp files to the scratchpad only.
4. Simulation: `node tools/bot.mjs 6` (playtests) and `node tools/bot.mjs stress`. Budget: sim step under 4 ms at 6,000 organisms, draw under 3 ms.
5. No git commands, no installs, no dependencies, no network assets. Never copy art, code or text from other games; learn principles only. Kill only processes you started.
6. Report briefly and honestly: what changed, what you measured or saw, what is unverified.

## References the user named
- **Noita**: every pixel is matter. Substances flow, burn, dissolve, mix. Emergent accidents.
- **Terraria**: layered procedural world, biomes with their own geometry, digging, finds worth a detour.
- **Dome Keeper**: tiny palette, big flat dark shapes, one light source, calm versus onslaught, very little UI.
User quotes: "even more minimalistic, less detail, raw", "almost scientific/biology style", "it's too cute now", "even start with single celled organisms", "super chaotic scenarios", "artstyle and creativity should be top priority".
