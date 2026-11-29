# Add WebGL post-process pipeline and Screen-space light shafts to my game

Add the 2 game elements below to MY existing game, which you have not seen. Each is a finished module file given with this prompt:

- `webgl-post.js` (one global, `GameDNA_Post`), API reference `webgl-post.README.md`
- `light-shafts.js` (one global, `GameDNA_LightShafts`), API reference `light-shafts.README.md`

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
3. **Integrate one element at a time** (foundations, systems, UI, effects): (1) WebGL post-process pipeline [effects], (2) Screen-space light shafts [effects].
4. **After each element, check the game still runs:** `node --check` each touched script (inline: copy to a temp .js), reload if you have a browser, run its self-check. Then the next.
5. Then the cross-element wiring and the merged checks.

## Prerequisites my game must already have

- **WebGL post-process pipeline:** the canvas element the game draws on (any size, any CSS scaling); render() once per drawn frame on every draw path (before or after the game's own drawing); a world clock in ms that can pause (optional); optional: HUD rects in canvas px (uiRects) or a shared uiMask input canvas: HUD pixels are never graded or colour-split; the places where HP/MP change (hit frame) (optional); optional: extra input canvases (depth map, light mask) for later passes.
- **Screen-space light shafts:** WebGL post-process pipeline webgl-post (GameDNA_Post) loaded first; the game's existing instance, or one the module creates; render() once per drawn frame on every draw path; a light position in screen px (point or function; may be off-screen); a world clock in ms that can pause (optional); optional: HUD rects in canvas px (uiRects) or the shared uiMask; optional: per-frame light-layer drawing of real light sources and the occluders in front of them.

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

## Element 2: Screen-space light shafts (`light-shafts.js`, `GameDNA_LightShafts`)

Screen-space light shafts (god rays) on the WebGL post-process pipeline WebGL post layer: bright, unoccluded pixels near a light position (a sun, a window, a lamp, a glowing creature), plus whatever the game draws into a light layer, are blurred radially toward that light, so trees, walls, pillars and sprites in front cut streaks that point away from it. The light may sit off-screen (a sun above a top corner) or follow a host object; dust motes drift inside the beams; a cheap 1/4-resolution mode for phones. HUD rects never emit and stay untouched. **It requires WebGL post-process pipeline: `webgl-post.js` is shipped in this basket and must load before `light-shafts.js`.** If the game (or another basket element) already creates a `GameDNA_Post` instance, create it first and pass it as `post`. Without WebGL, or with `?webgl=0`, nothing changes.

**Parameters chosen:** `intensity` = 0.9, `decay` = 0.965, `density` = 0.85, `threshold` = 0.72, `reach` = 0.6, `tint` = #ffe2b0, `blend` = add, `source` = both, `samples` = 32, `quality` = auto, `dust` = 0.5.

**Where it goes** (by role; find these places in my game):

1. *Page head, before the game script:* Load `webgl-post.js`, then `light-shafts.js`, both verbatim.
2. *Once, after the game canvas exists and after the state the clock reads (and after the game's own `GameDNA_Post.create`, if any):* `post = GameDNA_Post.create({canvas: <the game canvas>, clock: () => <frame counter> * <step ms>, params: {passes: 'none'}})` unless the game or another basket element already made one; then `shafts = GameDNA_LightShafts.create({post, clock: <same>, light: () => ({x, y}) /* screen units, camera subtracted; off-screen allowed */, params: {intensity: 0.9, decay: 0.965, density: 0.85, threshold: 0.72, reach: 0.6, tint: '#ffe2b0', blend: 'add', source: 'both', samples: 32, quality: 'auto', dust: 0.5}, uiRects: () => <HUD bars, windows, menus drawn now, canvas px>})`. If the game draws with a scale, add `view: {w, h}` and give the light and rects in those units.
3. *EVERY draw path (title, play, battle, pause, result, and the single draw after the `?t=` fast-forward):* Optional light layer: `const L = shafts.layer()` (cleared once per frame), `shafts.disc(x, y, r, colour)` on each lamp / glowing thing or fill a window opening, then draw what stands IN FRONT of that light with `L.globalCompositeOperation = 'destination-out'`. Then `shafts.render()` as the last line (screens without a light too).

**Common mistakes** (symptom -> fix):

- The whole screen hazes over with no streaks -> the threshold is under the ground or wall colour (everything emits); compute the brightest RGB channel of the ground and the sky and put the threshold between, or use `source: 'layer'`.
- Top-down daylight map -> light off-screen in a top corner, threshold 0.8-0.9, intensity 0.5-0.8, `blend: 'screen'`; trees and roofs cut the streaks.
- Nothing in a night scene -> no bright pixels; draw the lights into `layer()` / `disc()`.
- Streaks come from the HUD -> HUD plates missing from `uiRects` or in the wrong units (a 2x backing store needs `view`).
- Streaks slide with the camera or point toward the light -> the light was given in world coordinates; subtract the camera.
- A lamp behind a wall still shines -> cut the wall out of the layer with `destination-out` after drawing the lamp.
- Two overlays, the game looks blurry or double-graded -> `GameDNA_Post.create` called twice for the canvas; create once and pass `post`.
- Clock or uiRects read game state that is created later (a `let S = null` filled by a newGame) -> guard them (`S ? S.t : 0`) or create the module after that state exists.

## Merged acceptance checks (screenshot if you can; otherwise describe the trace)

- [WebGL post-process pipeline] With WebGL: deeper shadows, a warm/cool tone and darker corners, the HUD still readable; a hit briefly splits the colours outward from the contact point.
- [WebGL post-process pipeline] With `?webgl=0`: the game looks and plays exactly as before; `?auto=1` ends the same with WebGL on and off.
- [Screen-space light shafts] Visible shafts radiate from the light; things in front of it cut streaks pointing away from it; a hidden light makes none; the screen is not hazed all over.
- [Screen-space light shafts] HUD text and panels look exactly as without the module.
- [Screen-space light shafts] With `?webgl=0`: looks and plays exactly as before; `?auto=1` ends the same with WebGL on and off.
- [combined] My game's autoplay (if any) still finishes a whole game; a full battle or turn cycle and a restart run with no console errors; at 500 px wide, no horizontal scroll.

## Self-check without a browser (report each)

- Each module file is byte-identical to the one given: `webgl-post.js` sha256 `5834454b15435dbb...`, `light-shafts.js` sha256 `52742f9527a34c21...` (`shasum -a 256`).
- No function removed or renamed (compare name lists before/after).
- Every identifier you call exists where called; each instance exists before first use.
- [WebGL post-process pipeline] Every draw path ends with (or starts with) `post.render()`; `clock` is the step-counted game time.
- [WebGL post-process pipeline] Every damage site calls `post.pulse` once with a canvas-pixel point; walk `pulse(0.7)`: 3.5 px split at the edges, a quarter of it 130 ms later, gone at 260 ms.
- [Screen-space light shafts] Load order `webgl-post.js` -> `light-shafts.js` -> game; exactly one `GameDNA_Post.create` for the canvas.
- [Screen-space light shafts] Every draw path ends with `shafts.render()`; `clock` is the step counter; the light is in screen units.
- [Screen-space light shafts] Walk one pixel: light (100, 50), pixel (300, 150), density 0.85, 32 samples: one sample every 5.9 px toward the light; a dark sprite on that line makes the pixel darker than its neighbours.
- **Mandatory traces** (write each step: function, values): (1) one full autoplay battle or turn cycle through the new code, from start to the next turn or the end; (2) one enemy phase or enemy action. If my game has no autoplay, trace the same path from player input.
- Say how each caller listed in step 1 still works.
- Report which of my functions you changed for each element, and anything you could not do.
