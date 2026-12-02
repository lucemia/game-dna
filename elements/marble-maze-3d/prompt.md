Parameters (defaults): maxTilt {{maxTilt}} = 14, tiltRate {{tiltRate}} = 90, gravity {{gravity}} = 18, drag {{drag}} = 0.35, bounce {{bounce}} = 0.35, camLean {{camLean}} = 0.2, camDist {{camDist}} = 4, camHeight {{camHeight}} = 7.4, fov {{fov}} = 50, marble {{marble}} = glass, shadows {{shadows}} = soft, level {{level}} = sky-ferry.

Add a tilting marble maze to my game as a mode or mini-game: a 3D board floating in the sky that the player tilts while a marble rolls under gravity, falls through holes back to the last checkpoint, collects gems that open a goal cup, and rides moving platforms across gaps. Use the files I give you: `three.min.js` (three.js 0.149.0) and `marble-maze-3d.js` (global `GameDNA_MarbleMaze3D`). Include both verbatim with `<script src>` before my game script; do not edit or rewrite them. The module owns the board, physics, camera, effects and an autoplay route; my game owns menus, input and the loop. Read `marble-maze-3d.README.md` for the API and the level format.

Integration, by role (find these places in my game first and keep every existing caller working):

1. **Entering the mode** (a menu entry, a level, a trigger): add a WebGL canvas behind a 2D canvas, both filling the game area; hide my 2D world while the maze runs. Once: `mz = GameDNA_MarbleMaze3D.create({canvas, params: {maxTilt: {{maxTilt}}, tiltRate: {{tiltRate}}, gravity: {{gravity}}, drag: {{drag}}, bounce: {{bounce}}, camLean: {{camLean}}, camDist: {{camDist}}, camHeight: {{camHeight}}, fov: {{fov}}, marble: '{{marble}}', shadows: '{{shadows}}'}, onEvent})`. If `!mz.ok`, call `mz.drawFallback()` and stay in my game. Call `mz.resize(cssW, cssH)` now and on resize. Load a level: `mz.load('{{level}}', {ready: true})` (a built-in id) or a level object of my own (text map + `movers`), show my own intro, then `mz.go()`.
2. **My fixed step** (every loop that advances time, fast-forwards included): while the mode is on, `mz.step(stick, 1/60)` once per 60 Hz step, `stick = {x: right - left, y: down - up}` from keys, a drag, or the phone's tilt. My autoplay passes `mz.autoInput()` instead.
3. **Drawing**: `mz.render()`, then on the 2D canvas in CSS px `mz.drawHud(ctx, w, h, {levelLabel})`, then my own UI clear of `mz.hudRects()`.
4. **Results**: in `onEvent(ev)`, `ev.type === 'clear'` gives `{ms, gems, falls}`: award my prize once, then leave the mode as my game leaves any other. Sounds or effects on `gem`, `fall`, `checkpoint`, `board`, `goal`.

Rules:
- Every level must pass `GameDNA_MarbleMaze3D.check(level).ok` (it runs the autoplay route on the real physics). Platform lanes are open sky (`_`) on one row or column; the dock is the floor cell next to a stop.
- Never move, scale or rotate the marble or the board yourself, never call `Math.random` or the clock for anything that feeds the maze; `?t=`-style fast-forwards must call `step` the same way.
- Keep my game's keys, autoplay, restart and URL flags working; the maze must not eat keys outside its mode.
- Original names and art only.

Self-check without a browser:
- `node -e` load the module file (it runs without THREE) and print `GameDNA_MarbleMaze3D.check(myLevel)` for every level: `ok: true`, `auto.finished: true`.
- Trace one session: enter the mode -> load -> go -> step per fixed step -> clear -> back to my game. List every place time advances and confirm each calls `mz.step` exactly once per step while the mode is on.

Acceptance (I will check): tilting rolls the marble the way I tilt, it touches the board and visibly rolls, a hole drops it back to the checkpoint, the cup opens after the last gem, a platform carries it across a gap, my autoplay finishes the maze, my game continues afterwards.
