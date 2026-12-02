# Add Tilting marble maze (3D) to my game

Add the game element below to MY existing game, which you have not seen. It is a finished module file given with this prompt:

- `marble-maze-3d.js` (one global, `GameDNA_MarbleMaze3D`), API reference `marble-maze-3d.README.md`

README example names are placeholders.

## Shared premises

1. **Include each module file verbatim; never edit it.** Load it with its own `<script src>` before the game's script, or paste it unchanged into its own `<script>` tag. If a module seems to need a change, adapt my game around it and tell me.
2. **Resolution:** keep my game's native resolution and integer scaling as they are. Call module draw functions on my 2D context inside the same transform as my sprites (one module pixel = one game pixel), and keep my game's own image-smoothing setting (off for pixel art, on for smooth or HD games; never switch it).
3. **Time:** drive every module from one fixed 60 Hz step (1000 / 60 ms). If my loop uses variable delta time, accumulate it and run whole steps (at most 250 ms per frame).
4. **Coordinates:** native screen pixels (world minus camera) unless a section says tiles.
5. **Art and names:** anything new you draw or name is original (no real game, character, place or brand names); English UI text; do not restyle my game.
6. **Hook, don't replace:** add calls or change bodies; never delete or rename a function.
7. **Keep every other caller working.** Find every caller and reader of what you change (turn order, input, moves, menus, HUD): autopilot/AI, test hooks, URL parameters such as `?auto=1`, `?t=` and `?freeze=1`, keyboard shortcuts, end-turn buttons. Update each one. My game's own autoplay must still finish a whole game. Keep existing HUD info (HP bars, max HP) and existing commands.

## Order of work

1. **Read the game first.** Write down (file, function) where these live: loop/update step; draw pass and its order (background, actors, effects, HUD); input; where damage/HP changes are applied; where turns, actions or selections are chosen and played; HUD windows and their rects; camera; battle/scene start and end; and every caller from premise 7.
2. **Check the prerequisites** below against those notes. If one is missing, add the smallest working version and tell me.
3. **Integrate one element at a time** (foundations, systems, UI, effects): (1) Tilting marble maze (3D) [systems].
4. **After each element, check the game still runs:** `node --check` each touched script (inline: copy to a temp .js), reload if you have a browser, run its self-check. Then the next.
5. Then the cross-element wiring and the merged checks.

## Prerequisites my game must already have

- **Tilting marble maze (3D):** three.js 0.149.0 classic build loaded as window.THREE before the module; a canvas for WebGL and (optional) a 2D canvas on top for the HUD and addons; a fixed 60 Hz update step; levels as text maps ('#' wall, '.' floor, 'o' hole, '_' open sky, 'S' start, 'C' checkpoint, '*' gem, 'G' goal) plus moving platforms as data.

## Element 1: Tilting marble maze (3D) (`marble-maze-3d.js`, `GameDNA_MarbleMaze3D`)

Adds a tilting marble maze in 3D (three.js 0.149.0): a board floating in the sky that the player tilts with keys, a drag stick or the phone tilt; a glass marble rolls under gravity (its own fixed-step physics: a rolling sphere on a tilted plane, wall bounces, tipping over hole rims and edges), falls back to the last checkpoint, collects gems that open a goal cup, rides plank platforms across gaps. Levels are text maps plus platform data; a level check runs an autoplay route on the real physics headless (also in Node). The camera leans slightly with the board.

**Parameters chosen:** `level` = sky-ferry, `palette` = level, `marble` = glass, `maxTilt` = 14, `tiltRate` = 90, `gravity` = 18, `drag` = 0.35, `bounce` = 0.35, `camLean` = 0.2, `camDist` = 4, `camHeight` = 7.4, `fov` = 50, `shadows` = soft, `mode` = showcase.

**Where it goes** (by role; find these places in my game):

1. *Load (once, in the page):* `<script src="three.min.js">` (the pinned 0.149.0 copy shipped in the basket) and then the module `<script src>`, before your game script.
2. *Where your game enters a mode or level (a menu entry, a level, a mini-game trigger):* Add a maze mode with its own WebGL canvas behind a 2D canvas, both filling your game area; hide your 2D world while it runs. Once: `mz = GameDNA_MarbleMaze3D.create({canvas, params: {maxTilt: 14, tiltRate: 90, gravity: 18, drag: 0.35, bounce: 0.35, camLean: 0.2, camDist: 4, camHeight: 7.4, fov: 50, marble: 'glass', shadows: 'soft'}, onEvent})`; if `!mz.ok` call `mz.drawFallback()` and stay in your game. `mz.resize(cssW, cssH)` now and on resize. `mz.load('sky-ferry' or your level, {ready: true})`, your intro, then `mz.go()`.
3. *Your fixed step (every loop that steps the game, fast-forwards included):* `mz.step({x: right - left, y: down - up}, 1 / 60)` once per 60 Hz step while the mode is on (a drag or the phone tilt can give the same stick); your autoplay passes `mz.autoInput()`. Never move the marble or the board yourself.
4. *Where you draw:* `mz.render()`, then on the 2D canvas scaled to CSS px `mz.drawHud(ctx, w, h, {levelLabel})`, then your own UI clear of `mz.hudRects()`.
5. *Where the maze ends:* In `onEvent(ev)`: `ev.type === 'clear'` `{ms, gems, falls}`: award your prize once, then leave the mode as your game leaves any other. Sounds / effects on `gem`, `fall`, `checkpoint`, `board`, `goal`.

**Common mistakes** (symptom -> fix):

- The marble hovers, sinks or slides without spinning -> your code moved or rotated it; the module owns every marble and board transform.
- A different run every reload, or `?t=` stills that differ -> `step()` is skipped or called per animation frame; call it once per fixed 60 Hz step, no `Math.random()` / clock in levels or input.
- A level cannot be finished or a platform is useless -> `GameDNA_MarbleMaze3D.check(level).ok` must be true (it runs the autoplay route on the real physics); platform lanes are `_` cells on one row or column.
- Black screen -> WebGL missing: check `mz.ok` and call `mz.drawFallback()`.
- HUD over your panels -> keep your panels outside `mz.hudRects()`.

## Merged acceptance checks (screenshot if you can; otherwise describe the trace)

- [Tilting marble maze (3D)] Tilting rolls the marble the way you tilt; it stays on the board, visibly rolls, bounces off walls.
- [Tilting marble maze (3D)] A hole drops it back to the checkpoint; the cup opens after the last gem; a platform carries it across a gap.
- [Tilting marble maze (3D)] Your autoplay finishes the maze; your game continues afterwards.
- [combined] My game's autoplay (if any) still finishes a whole game; a full battle or turn cycle and a restart run with no console errors; at 500 px wide, no horizontal scroll.

## Self-check without a browser (report each)

- Each module file is byte-identical to the one given: `marble-maze-3d.js` sha256 `1ff54271a41c0efb...` (`shasum -a 256`).
- No function removed or renamed (compare name lists before/after).
- Every identifier you call exists where called; each instance exists before first use.
- [Tilting marble maze (3D)] Load the module in Node (`node -e`; it runs without THREE) and print `GameDNA_MarbleMaze3D.check(level)` for each of your levels: `ok: true`.
- [Tilting marble maze (3D)] Trace one session: enter mode -> load -> go -> step each fixed step -> clear -> back to your game; confirm every place time advances calls `mz.step` once per step while the mode is on.
- **Mandatory traces** (write each step: function, values): (1) one full autoplay battle or turn cycle through the new code, from start to the next turn or the end; (2) one enemy phase or enemy action. If my game has no autoplay, trace the same path from player input.
- Say how each caller listed in step 1 still works.
- Report which of my functions you changed for each element, and anything you could not do.
