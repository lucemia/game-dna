# Add Block-push puzzle with undo to my game

Add the game element below to MY existing game, which you have not seen. It is a finished module file given with this prompt:

- `block-push-puzzle.js` (one global, `GameDNA_BlockPush`), API reference `block-push-puzzle.README.md`

README example names are placeholders.

## Shared premises

1. **Include each module file verbatim; never edit it.** Load it with its own `<script src>` before the game's script, or paste it unchanged into its own `<script>` tag. If a module seems to need a change, adapt my game around it and tell me.
2. **Resolution:** keep my game's native resolution and integer scaling as they are. Call module draw functions on my 2D context inside the same transform as my sprites (one module pixel = one game pixel), and keep my game's own image-smoothing setting (off for pixel art, on for smooth or HD games; never switch it).
3. **Time:** drive every module from one fixed 60 Hz step (1000 / 60 ms). If my loop uses variable delta time, accumulate it and run whole steps (at most 250 ms per frame). Turn/phase logic stays mine; modules still update every step to animate.
4. **Coordinates:** native screen pixels (world minus camera) unless a section says tiles.
5. **Art and names:** anything new you draw or name is original (no real game, character, place or brand names); English UI text; do not restyle my game.
6. **Hook, don't replace:** add calls or change bodies; never delete or rename a function.
7. **Keep every other caller working.** Find every caller and reader of what you change (turn order, input, moves, menus, HUD): autopilot/AI, test hooks, URL parameters such as `?auto=1`, `?t=` and `?freeze=1`, keyboard shortcuts, end-turn buttons. Update each one. My game's own autoplay must still finish a whole game. Keep existing HUD info (HP bars, max HP) and existing commands.

## Order of work

1. **Read the game first.** Write down (file, function) where these live: loop/update step; draw pass and its order (background, actors, effects, HUD); input; where damage/HP changes are applied; where turns, actions or selections are chosen and played; HUD windows and their rects; camera; battle/scene start and end; and every caller from premise 7.
2. **Check the prerequisites** below against those notes. If one is missing, add the smallest working version and tell me.
3. **Integrate one element at a time** (foundations, systems, UI, effects): (1) Block-push puzzle with undo [systems].
4. **After each element, check the game still runs:** `node --check` each touched script (inline: copy to a temp .js), reload if you have a browser, run its self-check. Then the next.
5. Then the cross-element wiring and the merged checks.

## Prerequisites my game must already have

- **Block-push puzzle with undo:** levels as text maps ('#' wall, ' ' floor, '.' plate, '$' crate, '@' hero, '_' nothing; your own tile characters); a fixed 60 Hz update step; key input (directions with keydown / keyup, undo with hold, restart) or taps / swipes; a canvas to draw the room at a whole-number scale and a HUD at CSS size; a place to go when a level is solved (onSolved).

## Element 1: Block-push puzzle with undo (`block-push-puzzle.js`, `GameDNA_BlockPush`)

Adds a top-down crate-pushing puzzle: the hero walks one tile per key (walk and push frames) and pushes one crate at a time onto plates; when the last crate lands every plate lights. Unlimited undo plays the moves backwards on screen (faster while held), restart is a fast rewind, a move and push counter shows the fewest possible moves, a crate that can never reach a plate is marked. Levels are text maps and tiles are data (a tile can slide); a breadth-first solver proves each level and gives its minimum, headless in node.

**Parameters chosen:** `walkMs` = 150, `slideMs` = 70, `rewindMs` = 120, `rewindAccel` = 0.85, `restartMs` = 900, `deadHints` = on, `showMin` = on, `botMistake` = off.

**Where it goes** (by role; find these places in my game):

1. *Where a puzzle room starts:* `puzzle = GameDNA_BlockPush.create({level: {id, name, map: [rows], min}, tiles: <your own tiles, or omit>, params: {walkMs: 150, slideMs: 70, rewindMs: 120, rewindAccel: 0.85, restartMs: 900, deadHints: 'on', showMin: 'on', botMistake: 'off'}, auto: <your autoplay flag>, onEvent: ev => <your sounds / effects>, onSolved: ev => <open the door, next level>})`. One instance per room; `puzzle.load(level)` for the next.
2. *Your fixed step (every loop that steps the game, fast-forwards included):* `puzzle.update(stepMs)` once per step while the room is shown; never behind a menu or animation check.
3. *Where the room is drawn:* Draw the world into an offscreen canvas at native size (`puzzle.size()` gives w, h in px, 16 per tile; add 8 px above for the hero over the top row): `puzzle.drawWorld(off, 0, 8)`, then blit it scaled by a whole number of device pixels; then `puzzle.drawUI(ctx, {w, h})` at CSS size (counters, Undo / Restart buttons, rewind pill, hints, banner).
4. *Your input while the room runs:* keydown: directions -> `puzzle.key(dir)` and `puzzle.setHeld(dir, true)`; your undo key -> `puzzle.key('undo')` and `puzzle.setHeld('undo', true)`; restart -> `puzzle.key('restart')`; keyup -> `setHeld(..., false)`. A tap: `puzzle.tapUI(x, y, {w, h})` first (the HUD buttons), else `puzzle.tapCell(cx, cy)` (next to the hero: one step or push; further: walk there).
5. *Where the room ends:* In `onSolved(ev)` (`ev.moves`, `ev.min`): your existing success code once; leave the room after about `params.lightMs` (1100 ms) so the plates and lanterns are seen lighting.

**Common mistakes** (symptom -> fix):

- The undo key does nothing, or undoes two moves -> send `key('undo')` on keydown only (not on key repeat) and the held state with `setHeld('undo', on)`; the module repeats a held undo itself.
- A quick tap of an arrow is lost -> call `key()` on keydown (it latches), never only `setHeld`.
- The rewind or the hero jumps in `?t=` stills -> only `update(stepMs)` moves time; never animate from a wall clock.
- Blurry pixel room -> draw at native size and blit with smoothing off at a whole number of device px.
- A new level reports no solution -> check it with `GameDNA_BlockPush.solve(level, tiles)` (crates must equal plates; nothing stuck at the start).

## Merged acceptance checks (screenshot if you can; otherwise describe the trace)

- [Block-push puzzle with undo] Arrows walk tile by tile with walk frames; walking into a crate pushes it with the push pose; two crates in a row or a crate against a wall do not move.
- [Block-push puzzle with undo] Z undoes the last move as a short backwards animation with a REWIND pill; holding Z rewinds move after move, faster; R rewinds to the start.
- [Block-push puzzle with undo] The last crate on a plate lights every plate in a wave and the counters show moves against the fewest possible; your autoplay solves the room with no console errors.
- [combined] My game's autoplay (if any) still finishes a whole game; a full battle or turn cycle and a restart run with no console errors; at 500 px wide, no horizontal scroll.

## Self-check without a browser (report each)

- Each module file is byte-identical to the one given: `block-push-puzzle.js` sha256 `514f33bbb2fd8f5d...` (`shasum -a 256`).
- No function removed or renamed (compare name lists before/after).
- Every identifier you call exists where called; each instance exists before first use.
- [Block-push puzzle with undo] Trace one move: keydown -> key(dir) -> update -> event push -> drawWorld; one undo: key('undo') -> update -> event undo (history -1) -> the rewind look for about 120 ms.
- [Block-push puzzle with undo] Walk one level through the solver: `GameDNA_BlockPush.solve(level).moves` equals the level's min.
- **Mandatory traces** (write each step: function, values): (1) one full autoplay battle or turn cycle through the new code, from start to the next turn or the end; (2) one enemy phase or enemy action. If my game has no autoplay, trace the same path from player input.
- Say how each caller listed in step 1 still works.
- Report which of my functions you changed for each element, and anything you could not do.
