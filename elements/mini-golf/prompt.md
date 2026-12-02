# Add mini golf with par holes to my game

Defaults: green speed {{greenSpeed}}, rail bounce {{bounce}}, sand drag {{sandDrag}}, slope push {{slopeForce}}, windmill speed {{millSpeed}}, full-power speed {{maxPower}}, cup catches below {{cupSpeed}}, preview {{preview}}, pick up after {{maxStrokes}} strokes, holes {{holes}} (0 = all).

You get `mini-golf.js` (one global, `GameDNA_MiniGolf`) and its README. Include the file **verbatim** (a `<script src>` tag or pasted into a `<script>`); never edit it. It owns the mini-golf mode: deterministic ball physics, holes with par, the score card, drag or key aiming with a dotted preview, autoplay through its shot search, its drawing and HUD. Your game keeps its title, menus and other modes.

## Wire it in (by role; read the game first and note where each role lives)

1. **Where the mini-golf mode starts**: `golf = GameDNA_MiniGolf.create({view: {x: 0, y: 0, w, h}, params: {greenSpeed: {{greenSpeed}}, bounce: {{bounce}}, sandDrag: {{sandDrag}}, slopeForce: {{slopeForce}}, millSpeed: {{millSpeed}}, maxPower: {{maxPower}}, cupSpeed: {{cupSpeed}}, preview: {{preview}}, maxStrokes: {{maxStrokes}}, holes: {{holes}}}, auto: <your autoplay flag>, onHit, onEnd})`, then `golf.start()`. `w, h` = your logical canvas size; without `course` the nine built-in holes play.
2. **Your fixed step** (every loop that steps the game, fast-forwards included): `golf.update(stepMs)` while the mode runs; `0` only while your game is paused.
3. **Drawing**: `golf.drawScene(ctx)`, then your effects, then `golf.drawUI(ctx)`, then your own top UI.
4. **Input while the mode runs**: pointer down / move / up / cancel -> `golf.pointer(type, x, y, pointerId)` in logical px (a drag anywhere aims and putts); keys -> `golf.key('left'|'right'|'up'|'down'|'ok'|'back'|'card')` on press, plus `golf.hold(name, true|false)` on arrow key down / up.
5. **Feedback**: `onHit(ev)` fires on each bounce (`ev.x, ev.y` = the contact point, `ev.power` 0-1, `ev.target` = `'wall'`, `'windmill-0'`...): hook your hit sound or effects there (read-only).
6. **End**: `onEnd(res)` (`res.total`, `res.toPar`) runs once after the final card: call your existing end code there exactly once.
7. **Autoplay / tests**: your autoplay flag -> `golf.setAuto(true)` (the shot search plays every hole). If your game has `?t=<ms>&freeze=1`, its fast-forward loop must call `golf.update` too.

## New holes and obstacles (optional)

Holes are JSON (README "Holes are data"), passed as `course: [...]`; obstacle types go in `types` as pure functions of the obstacle data and hole time (README "Obstacle types"). Prove each new hole with `GameDNA_MiniGolf.check(hole, {types}).ok`.

## Common mistakes

- Drags aim the wrong way -> pass logical px, not page px.
- A putt ends elsewhere at another window size -> nothing of the hole may come from the view; `golf.setView` on resize.
- Stills differ from play -> nothing may animate from a wall clock; only `golf.update` moves time.

## Acceptance checks (run them yourself)

- Drag back: an arrow, power ring and dotted preview show; let go: the ball rebounds off rails, slows in sand, splashes in water (back, +1 stroke).
- Holing out pops the score word and fills the score card; the final card shows the total.
- `?auto=1` (your flag) plays every hole to the final card with no console errors; your other modes, keys and URL parameters still work.

## Self-check without a browser

- Re-read every call site you changed; you removed no game helper; every load-time name is defined before use; the module file is byte-identical.
- Walk one putt: power 50 starts at 0.5 x {{maxPower}} units / s and slows by 115 / {{greenSpeed}} units / s^2, so on flat felt it rolls about (0.5 x {{maxPower}})^2 / (2 x 115 / {{greenSpeed}}) units.
- Trace one round: start -> update -> pointer drag -> onHit -> holed -> card -> onEnd once.
