# Add a block-push puzzle with undo to my game

Defaults: walk {{walkMs}} ms per tile, slide {{slideMs}} ms per tile, rewind {{rewindMs}} ms per undone move (held undo x{{rewindAccel}} per move), restart {{restartMs}} ms, stuck-crate hints {{deadHints}}, show fewest moves {{showMin}}, autoplay mistake {{botMistake}}.

You get `block-push-puzzle.js` (one global, `GameDNA_BlockPush`) and its README. Include the file **verbatim** (`<script src>` or pasted into a `<script>`); never edit it. It owns a crate-pushing room: rules, unlimited undo shown as a rewind, restart, counters, stuck-crate hints, a solver, a bot and all drawing (pixel room at 16 px per tile, HUD at CSS size). Your game keeps its title, menus, level order and saving.

## Wire it in (by role; read the game first and note where each role lives)

1. **Levels as data**: write your rooms as text maps in one place: `{id, name, map: ['#####', '#@$.#', '#####'], min}` (`#` wall, space floor, `.` plate, `$` crate, `@` hero, `_` nothing). Crates must equal plates. Get `min` from `GameDNA_BlockPush.solve(level).moves`.
2. **Where a puzzle starts**: `P = GameDNA_BlockPush.create({level, params: {walkMs: {{walkMs}}, slideMs: {{slideMs}}, rewindMs: {{rewindMs}}, rewindAccel: {{rewindAccel}}, restartMs: {{restartMs}}, deadHints: '{{deadHints}}', showMin: '{{showMin}}', botMistake: '{{botMistake}}'}, auto: <your autoplay flag>, onEvent, onSolved})`. Next room: `P.load(level)`.
3. **Your fixed step** (every loop that steps the game, fast-forwards included): `P.update(stepMs)`.
4. **Drawing**: an offscreen canvas of `P.size().w` x `P.size().h + 8`, `P.drawWorld(off, 0, 8)`, blit it with smoothing off at a whole number of device pixels inside `P.layout({w, h}).field`; then `P.drawUI(ctx, {w, h})` in CSS px.
5. **Input**: keydown (not repeats): arrows -> `P.key(dir)` + `P.setHeld(dir, true)`; your undo key -> `P.key('undo')` + `P.setHeld('undo', true)`; restart -> `P.key('restart')`; keyup -> `setHeld(..., false)`. Taps: `P.tapUI(x, y, {w, h})`, else `P.tapCell(cx, cy)`. Keep every existing key elsewhere.
6. **End**: `onSolved(ev)` (`ev.moves`, `ev.min`) runs once per solve: your success code; leave the room after about 1.2 s so the lighting plays.
7. **Autoplay / tests**: your autoplay flag -> `P.setAuto(true)` (the bot plays the shortest solution). If your game has `?t=<ms>&freeze=1`, its fast-forward loop must call `P.update` too.

## Common mistakes

- A quick arrow tap is lost -> call `key()` on keydown; `setHeld` only repeats.
- One undo press undoes two moves -> ignore key repeats; the module repeats a held undo itself.
- Stills differ from play -> nothing may animate from a wall clock; only `P.update` moves time.
- Blurry pixels -> native-size offscreen, whole-number device-pixel scale, smoothing off.

## Acceptance checks (run them yourself)

- Arrows walk tile by tile with walk frames; walking into a crate pushes it; two crates in a row or a crate against a wall do not move.
- Z plays the last move backwards with a REWIND pill; holding Z rewinds faster; R rewinds to the start; the counter follows.
- The last crate on a plate lights all plates; a stranded crate is marked red.
- Autoplay solves the room with no console errors; your other modes, keys and URL parameters still work.

## Self-check without a browser

- Re-read every call site you changed; you removed no helper; the module file is byte-identical.
- Every load-time name you use is defined before use.
- For each level: `GameDNA_BlockPush.solve(level).solvable` is true and `.moves` equals its `min`.
- Walk one push: hero `@` at x 1, crate at x 2, floor at x 3: `right` -> hero at 2, crate at 3, moves 1, pushes 1; `undo` -> back, moves 0.
