# Add WebGL post-process pipeline and Tilt-shift miniature to my game

Add the 2 game elements below to MY existing game, which you have not seen. Each is a finished module file given with this prompt:

- `webgl-post.js` (one global, `GameDNA_Post`), API reference `webgl-post.README.md`
- `tilt-shift.js` (one global, `GameDNA_TiltShift`), API reference `tilt-shift.README.md`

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
3. **Integrate one element at a time** (foundations, systems, UI, effects): (1) WebGL post-process pipeline [effects], (2) Tilt-shift miniature [effects].
4. **After each element, check the game still runs:** `node --check` each touched script (inline: copy to a temp .js), reload if you have a browser, run its self-check. Then the next.
5. Then the cross-element wiring and the merged checks.

## Prerequisites my game must already have

- **WebGL post-process pipeline:** the canvas element the game draws on (any size, any CSS scaling); render() once per drawn frame on every draw path (before or after the game's own drawing); a world clock in ms that can pause (optional); optional: HUD rects in canvas px (uiRects) or a shared uiMask input canvas: HUD pixels are never graded or colour-split; the places where HP/MP change (hit frame) (optional); optional: extra input canvases (depth map, light mask) for later passes.
- **Tilt-shift miniature:** WebGL post-process pipeline webgl-post (GameDNA_Post) loaded first; the game's existing instance, or one the module creates; render() once per drawn frame on every draw path; a world clock in ms that can pause; optional: a point of interest on screen (hero, cursor, selected unit) for focus() or track(); a fixed 60 Hz update step (optional); optional: HUD rects in canvas px or view units (uiRects), or the shared uiMask; optional: a layer-depth canvas for depth mode.

## Element 1: WebGL post-process pipeline (`webgl-post.js`, `GameDNA_Post`)

The game keeps drawing on its 2D canvas exactly as now. The module lays a WebGL canvas exactly over it (same box, clicks pass through, device resolution), uploads each frame and runs shader passes: a filmic grade with warm/cool split toning and a vignette, and a chromatic hit-pulse that splits the colours outward from a hit and fades in game time. Later light and post elements add their own passes to the same instance. Without WebGL, or with `?webgl=0`, it does nothing and the game looks exactly as before.

**Parameters chosen:** `passes` = grade+pulse, `look` = filmic, `vignette` = 0.35, `chroma` = 5, `decay` = 260, `sample` = auto.

**Where it goes** (by role; find these places in my game):

1. *Once, after the game canvas exists and before anything calls `post.clear()`:* `post = GameDNA_Post.create({canvas: <the game canvas>, clock: () => <frame counter> * <step ms>, uiRects: () => [<HUD rects, canvas px>], params: {passes: 'grade+pulse', look: 'filmic', vignette: 0.35, chroma: 5, decay: 260, sample: 'auto'}})`. Do not change the canvas size, its CSS, the context transform or smoothing.
2. *EVERY draw path (title, play, pause, result screens, and the single draw after the `?t=` fast-forward):* `post.render()` once per drawn frame. It may go first or last in the draw function: the post frame is taken at the end of the task.
3. *Every place a hit is ACCEPTED (on the step HP changes, once):* `post.pulse(<0.4 chip / 0.7 normal / 1.2 killing blow or critical>, {at: {x, y}})` with `at` in CANVAS pixels (subtract the camera from world positions).
4. *Where a level, battle or run STARTS (not on death or a life restart: it would wipe the killing-blow pulse):* `post.clear()`.

**Common mistakes** (symptom -> fix):

- A screen frozen on an old picture, or `post.stats().watchdog` climbing -> that draw path has no `post.render()`.
- HUD text fringed by the pulse or tinted by the grade -> `uiRects` missing or not in canvas px. Every light / post element in the basket shares one `uiMask` input: give them all the same rects.
- An ungraded (or unlit) box around HUD text -> a rect masks text that has no panel behind it. Mask the panel, not the text: leave plate-less text unmasked or give it a backing box (a `soft` rect still shows as a patch).
- A `?t=&freeze=1` screenshot without the grade -> the single draw after the fast-forward does not reach `post.render()`.
- The pulse spreads from the wrong place on scrolling levels -> `at` was in world coordinates.
- Freeze frames differ between runs -> `clock` reads wall-clock time; use the step counter.
- The game ends differently with `?webgl=0` -> game logic must never read `post.active` or the overlay.

## Element 2: Tilt-shift miniature (`tilt-shift.js`, `GameDNA_TiltShift`)

Tilt-shift miniature on the WebGL post-process pipeline WebGL post layer: a horizontal band of the frame stays exactly as drawn, the blur grows smoothly above and below it, saturation and contrast lift a little, so a top-down or tactics map reads as a tabletop model. The band glides to the point of interest (`focus`) or follows a moving one (`track`). HUD rects never blur and never smear into the scene. **It requires WebGL post-process pipeline: `webgl-post.js` is shipped in this basket and must load before `tilt-shift.js`.** If the game (or another basket element) already creates a `GameDNA_Post` instance, create it first and pass it as `post`. Without WebGL, or with `?webgl=0`, nothing changes.

**Parameters chosen:** `band` = 0.2, `falloff` = 0.3, `blur` = 6, `angle` = 0, `saturation` = 0.18, `contrast` = 0.08, `pullMs` = 600.

**Where it goes** (by role; find these places in my game):

1. *Page head, before the game script:* Load `webgl-post.js`, then `tilt-shift.js`, both verbatim.
2. *Once, after the game canvas exists (and after the game's own `GameDNA_Post.create`, if any):* `tilt = GameDNA_TiltShift.create({canvas: <the game canvas> (or post), clock: () => <frame counter> * <step ms>, params: {band: 0.2, falloff: 0.3, blur: 6, angle: 0, saturation: 0.18, contrast: 0.08, pullMs: 600}, uiRects: () => <every HUD panel, bar and open window drawn now, canvas px>})`. On a scaled backing store add `view: {w, h}`.
3. *Point of interest the camera follows (hero, vehicle):* once: `tilt.track(() => <its on-screen y, sprite middle, camera subtracted, map HUD offset added>)`; in the fixed step: `tilt.update(<step ms>)`.
4. *Where the point of interest JUMPS (cursor moves, unit selected, enemy acts, speaker changes), in the step:* `tilt.focus(<on-screen y of its middle>, {ms: 600})`.
5. *Where a menu, battle screen or full-screen window opens / closes:* `tilt.setEnabled(false)` / `tilt.setEnabled(true)` (unless that screen is a map that should stay a miniature).
6. *EVERY draw path (title, play, pause, result, and the single draw after the `?t=` fast-forward):* `tilt.render()` as the last line.

**Common mistakes** (symptom -> fix):

- The sharp band sits above or beside the hero -> world coordinates or the sprite corner; use the on-screen y of the sprite middle plus any HUD offset of the map.
- The band snaps instead of gliding -> `setParams({center})` on each change; use `focus(y, {ms})` or `track`.
- Stills from `?t=&freeze=1` differ from play -> `focus` / `update` called in draw; move them into the step.
- A blurred halo of panel colour around the HUD -> that panel is missing from `uiRects` (canvas px, not CSS px).
- Menus or battle text unreadable -> `setEnabled(false)` while they are open.

## Merged acceptance checks (screenshot if you can; otherwise describe the trace)

- [WebGL post-process pipeline] With WebGL: deeper shadows, a warm/cool tone and darker corners, the HUD still readable; a hit briefly splits the colours outward from the contact point.
- [WebGL post-process pipeline] With `?webgl=0`: the game looks and plays exactly as before; `?auto=1` ends the same with WebGL on and off.
- [Tilt-shift miniature] The rows around the point of interest are crisp; the blur grows smoothly toward the top and bottom, no seam.
- [Tilt-shift miniature] When the point of interest changes the band glides there; HUD stays crisp; menus and battles readable.
- [Tilt-shift miniature] With `?webgl=0`: looks and plays exactly as before; `?auto=1` ends the same with WebGL on and off.
- [combined] My game's autoplay (if any) still finishes a whole game; a full battle or turn cycle and a restart run with no console errors; at 500 px wide, no horizontal scroll.

## Self-check without a browser (report each)

- Each module file is byte-identical to the one given: `webgl-post.js` sha256 `5834454b15435dbb...`, `tilt-shift.js` sha256 `6aedfa7e45feca3c...` (`shasum -a 256`).
- No function removed or renamed (compare name lists before/after).
- Every identifier you call exists where called; each instance exists before first use.
- [WebGL post-process pipeline] Every draw path ends with (or starts with) `post.render()`; `clock` is the step-counted game time.
- [WebGL post-process pipeline] Every damage site calls `post.pulse` once with a canvas-pixel point; walk `pulse(0.7)`: 3.5 px split at the edges, a quarter of it 130 ms later, gone at 260 ms.
- [Tilt-shift miniature] Load order `webgl-post.js` -> `tilt-shift.js` -> game; exactly one `GameDNA_Post.create` for the canvas.
- [Tilt-shift miniature] Every draw path ends with `tilt.render()`; `clock` is the step counter; `focus` / `update` run in the step.
- [Tilt-shift miniature] Walk the defaults on a 224 px tall game, target y = 100: sharp rows 78-122, full blur (3.7 px) above 11 and below 189.
- **Mandatory traces** (write each step: function, values): (1) one full autoplay battle or turn cycle through the new code, from start to the next turn or the end; (2) one enemy phase or enemy action. If my game has no autoplay, trace the same path from player input.
- Say how each caller listed in step 1 still works.
- Report which of my functions you changed for each element, and anything you could not do.
