# B-18 Block-push puzzle with undo

## What it is

A top-down crate-pushing puzzle on a tile grid, seen in a 3/4 view. The hero walks one tile per key press (a keeper in a crimson hood, 16 x 22 art px, facings down, up and side, an idle frame, 4 walk frames with swinging arms and a 1 px bob, and 4 push frames with both arms on the crate and a leaning body) and pushes one crate at a time: never two in a row, never pulled. Crates pushed onto rune plates light their lid rune; when the last plate is covered the vault is solved and every plate fires a light column in a wave from the last push, then the wall lanterns catch one by one and pour warm light on the floor.

Every move can be undone, without limit, and the undo is **shown**: the last move plays backwards on screen (the hero walks back still facing the way he moved, the crate slides back), the room takes a cool tint with rolling scan bands and a REWIND pill counts the undone moves; holding the undo key rewinds move after move, each one faster. Restart is the same rewind, all the way to the start, in under a second. A move and push counter sits beside the fewest possible moves (BEST). A crate that can never reach a plate (a static dead cell or a frozen 2 x 2 block) gets pulsing red corner brackets, a red lid rune and the hint "A crate is stuck: press Z to undo".

**Content is data.** A level is a text map (`#` wall, ` ` floor, `.` plate, `$` crate, `@` hero, `_` nothing) with its `min` (fewest moves) and a shortest `solution`; a tile is a small object (`slide: true` makes an ice-like tile: whoever enters keeps moving until blocked). A breadth-first solver over (hero, crates) proves a level solvable and finds its minimum moves; a static dead-state test prunes it and drives the hints, and is proven never wrong. The same rules run the game, the solver, the bot and `checks/levels.mjs`, which a CI job can run headless in node on any level file. The starter, The Lantern Vaults, is a full game of eight vaults with a title, a vault list with thumbnails, stars and locks, a pause menu, a clear card per vault and an end card.

## Default parameters

| key | default | meaning |
|---|---|---|
| `walkMs` | 150 | ms per tile walked or pushed |
| `slideMs` | 70 | ms per extra tile slid on a sliding tile |
| `rewindMs` | 120 | ms to play one undone move backwards |
| `rewindAccel` | 0.85 | a held undo: each next move takes this fraction of the last, down to 0.4 x `rewindMs` |
| `restartMs` | 900 | the whole restart rewind (every move, backwards) |
| `deadHints` | on | mark crates that can never reach a plate, and say so |
| `showMin` | on | show BEST (the fewest moves) beside the counters |
| `botMistake` | off | the autoplay bot strands a crate once, walks on, then rewinds the detour (attract mode) |

Rules: a move steps into the next tile if the hero may stand there; a crate there moves one tile further if that tile is free for crates (no wall, no crate); on a sliding tile the crate (first) and then the hero keep moving the same way until the next tile is blocked or they stand on a tile that does not slide; a sliding hero never pushes; a slide is one move. Solved = every plate holds a crate (crates = plates). Hold a direction for 170 ms to repeat it; keys are latched (a 0 ms tap counts, up to two wait during a move).

## Variants

- **Standard**: the defaults.
- **Snappy**: walk 100 ms, rewind 70 ms, restart 500 ms.
- **Show-off rewind**: rewind 220 ms per move, speed-up 0.92 (for videos and teaching).
- **Purist**: no stuck-crate hints, no BEST shown.
- **Attract mode**: the bot makes a mistake and rewinds it.

## Interface

Needs: levels as text maps (and your own tile objects, optional), a fixed 60 Hz step, key input with keydown / keyup (or taps and swipes), a canvas for the room at a whole-number scale and a HUD at CSS size, a place to go when a level is solved.

Provides: `create({level, tiles, params, auto, onEvent, onSolved, banner})` -> `update`, `key`, `setHeld`, `tapCell`, `tapUI`, `undo`, `restart`, `load`, `setAuto`, `drawWorld(ctx, ox, oy)`, `drawUI(ctx, view, o)`, `layout`, `uiRects`, `size`, `state`, `actors`, `anchor`, `history`, `solve`; events `level`, `move`, `push`, `bump`, `enter`, `slide`, `onTarget`, `offTarget`, `undo`, `undoEmpty`, `restart`, `dead`, `solved`, `noPath`. Static, also in node: `parse`, `solve(level, tiles, {maxNodes, prune, from})`, `rules.move / solved / dead`, `tileTable`, `drawHero`, `drawCrate`. The starter adds `GAME.addLevel`, `GAME.addTile`, `GAME.solve`, `GAME.setUI({window, row, glide, number})`, `GAME.addons` hooks (`onPush`, `onUndo`, `onSolved`, `onWindow`, ...), `GAME.shipped`.

## Screen rules (CSS px unless world px is said)

- The room: 16 world px per tile, drawn at native size into an offscreen canvas with 8 px of headroom (the hood over the top row) and scaled by the largest whole number of DEVICE px that fits the field (between the top panels and the hint row, 16 px side margin); 1280 x 720: 4x for an 8 x 8 vault; 390 x 844 at dpr 3: 2.33 CSS px per art px. Smoothing off.
- Walls: a 9 px top face of small dressed blocks (lit top-left edges, dark joints, a little moss) and a 7 px brick front face where no wall is below, a lit lip between them, 1 px dark outline where the wall meets floor or nothing; walls with no floor among their 8 neighbours are not drawn (the room keeps its own silhouette). Floors cast-shadowed 3 px under and right of walls (light from the top left).
- Lanterns: on wall front faces with floor below, at least 3 tiles apart; unlit (dark glass) until the vault is solved, then each lights 70 ms after the previous, starting after the last plate (110 ms per plate + 260 ms), with a 30 px warm pool of light and a flicker.
- Plates: a 14 px ring with a rune; lit: bright cyan core, a 32 px glow, a light column up to 44 px rising over 350 ms, sparks, a flash ring; plates light in order of distance from the last pushed crate, 110 ms apart.
- Crates: 14 x 14 boxes, a 10 px lid and a 4 px front, brass corners, lid rune dark / cyan on a plate / red when stuck; dust puffs behind a pushed crate; a ring pulse when one lands on a plate.
- Hero: feet 2 px above the bottom of the tile, a soft shadow; facing = the last move (left = right frames mirrored; no gear in the art); walk frame = floor(distance walked / 8) mod 4 (2 frames per tile); push frames while a push plays; a 2 px bump toward a blocked tile.
- Rewind: while a move plays backwards and 260 ms after, the room (not the outside) is tinted rgba(70,110,200,0.22), with 1 px scan lines every 4 px rolling and a 5 px bright band sweeping up; a REWIND pill (172 x 34) top centre with a double-triangle icon and "-n" undone moves.
- HUD: title panel top left (vault and name, 12 / 16 px), counters top right (MOVES, PUSHES, BEST; labels 10 px, numbers 16 px), Undo and Restart buttons (46 px high, 15 px text, key caps) bottom centre, the hint row (36 px) above them is always kept free of the room; the solved banner sits top centre between the panels (wide) or in the hint row (phones). Phones (< 560 px): title and counters stacked full width, buttons side by side. No text under 10 px; panels never cover the room.

## Common mistakes (symptom -> fix)

- A quick tap of an arrow does nothing -> call `key(dir)` on keydown; `setHeld` alone only repeats.
- One Z press undoes two moves, or holding Z does nothing -> `key('undo')` on keydown without repeats, plus `setHeld('undo', on)` on keydown and keyup.
- The rewind or the walk differs between a `?t=` still and live play -> only `update(stepMs)` may move time; never animate from a wall clock or in draw.
- Blurry or uneven pixels -> draw the room at native size and blit at a whole number of DEVICE px with smoothing off.
- The hero's hood is cut at the top row -> leave 8 px above the room in the offscreen canvas.
- A new level says "no solution" -> crates must equal plates, nothing stuck at the start; check with `GameDNA_BlockPush.solve(level, tiles)` or `node checks/levels.mjs file.json`.
- A custom tile looks different every frame -> its `draw` used `Math.random`; use `info.hash` and `info.t`.
- The solved card hides the lit vault -> leave the room visible for `lightMs` (1100 ms) and put the card beside it.

## Acceptance moments

Demo (`demo/index.html`, vault Four Lamps, autoplay with its mistake; 1280 x 900):
- A `?t=1500&freeze=1`: the keeper mid-push to the right (push frame, both hands on the crate, dust behind it).
- B `?t=7800&freeze=1`: the stranded crate (red brackets, red rune) and the hint "A crate is stuck: press Z to undo", Undo glowing.
- C `?t=8650&freeze=1`: the held-undo rewind: tint, scan bands, the REWIND pill counting, the keeper walking back.
- D `?t=11800&freeze=1`: all four plates lit, light columns, lanterns lit, the banner with 36 moves (best possible).
- `?level=frost&t=550&freeze=1`: a crate sliding on the demo's own ice tiles (tiles are data).
- Phone: `?t=11800&freeze=1` at 390 x 844 (stacked panels, banner in the hint row).
Starter (`starter/index.html`):
- `?t=800&freeze=1`: the title over a vault the bot is playing. `?t=2600&freeze=1`: the vault list. `?t=17000&freeze=1`: vault 3, a stranded crate. `?t=18100&freeze=1`: the rewind in vault 3. `?t=22300&freeze=1`: vault 3 lit, the clear card beside it (3 stars). Phone: `?t=18100&freeze=1` at 390 x 844.
- `?auto=1` reaches the end card with no errors (about 76 s).

Checks: `node checks/levels.mjs` (every vault solvable, its min and solution proven, dead hints never wrong over the whole state space, 11 mutants caught), `checks/freeze-live.py` (stills = live play, rewinds included; 2 mutants caught).
