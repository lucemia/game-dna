# Add Vertical scrolling shooter to my game

Add the game element below to MY existing game, which you have not seen. It is a finished module file given with this prompt:

- `vertical-shooter.js` (one global, `GameDNA_VerticalShooter`), API reference `vertical-shooter.README.md`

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
3. **Integrate one element at a time** (foundations, systems, UI, effects): (1) Vertical scrolling shooter [systems].
4. **After each element, check the game still runs:** `node --check` each touched script (inline: copy to a temp .js), reload if you have a browser, run its self-check. Then the next.
5. Then the cross-element wiring and the merged checks.

## Prerequisites my game must already have

- **Vertical scrolling shooter:** the Bullet-pattern emitter bullet-patterns module (bullet-patterns.js) loaded before this module: every enemy bullet is its; a fixed 60 Hz update step; held movement, fire and focus keys (setInput) and the bomb key; pointer drag in field px; a canvas: the host translates to the 360 x 640 field and clips; the HUD is drawn around it from a layout; a place to go when the stage ends (onEnd 'win' | 'lose').

## Element 1: Vertical scrolling shooter (`vertical-shooter.js`, `GameDNA_VerticalShooter`)

Adds a vertical scrolling shooter stage in a fixed 360 x 640 field: the ship flies freely and fires while a key is held, three power levels from capsules, a bomb that turns every enemy bullet on screen into coins pulled to the ship, enemy waves flying in as formations (line, fan, swoop, column, single), a warning and a three-phase boss, scrolling farmland, river, coast and two cloud layers, explosions, and a HUD drawn around the field. Every enemy bullet is the Bullet-pattern emitter bullet-patterns module (bullet-patterns.js, shipped beside it, loaded first). Seeded, frame-stepped; enemies, waves and the boss are plain data with a headless checker; an autoplayer dodges along its path.

**Parameters chosen:** `lives` = 3, `bombs` = 2, `power` = 1, `bulletSpeed` = 1, `density` = 1, `scroll` = 26, `shipSpeed` = 210, `clouds` = on.

**Where it goes** (by role; find these places in my game):

1. *Before your game script:* load `bullet-patterns.js` and then `vertical-shooter.js`, both unchanged (two `<script src>` tags or pasted in that order).
2. *How your game maps onto it (decide before coding):* the shooter is a mode or scene of your game (keep your title, menus and other modes); your own enemies and levels become data (`create({enemies, waves, stage})`, formats in the README: `look` one of dart / hornet / gunship / pod with a `tint`, or your own `draw(ctx, {size})` painting nose up; formations line / fan / swoop / column / single).
3. *Once, where the mode starts:* `stage = GameDNA_VerticalShooter.create({seed, params: {lives: 3, bombs: 2, power: 1, bulletSpeed: 1, density: 1, scroll: 26, shipSpeed: 210, clouds: 'on'}, onHit: ev => <your hit feedback>, onEvent: ev => <optional>, onEnd: (result, info) => <your results code, once>})`, then `stage.start({seed})`.
4. *Your fixed step (every loop that steps the game, fast-forwards included):* `stage.setInput(x, y, fireHeld, focusHeld)` from your held keys, then `stage.update(stepMs)` once per step; `update(0)` while paused or behind a menu. Your autoplay -> `stage.setAuto(true)`.
5. *Your input during the mode:* bomb key -> `stage.bomb()`; pointer down / move / up -> `stage.pointer(type, x - fieldX, y - fieldY)` in field px (a drag flies the ship 1:1 and fires); on touch screens a tap where `stage.hudHit(x, y) === 'bomb'` bombs.
6. *Where the mode is drawn:* translate to the field's top-left (and scale if your canvas is not in logical px), clip to 360 x 640, `stage.drawWorld(ctx)`, your effects, `stage.drawFieldUI(ctx)`; restore; then `stage.drawHUD(ctx, {W, H, field: {x, y, w: 360, h: 640}, mode: 'side' | 'strips' | 'overlay', hi, touch})` in your canvas space. The field never changes size with the window.
7. *Where the stage ends:* in `onEnd(result, info)` ('win' | 'lose', `info.score`, `info.kills`, `info.coins`): run your existing results / game-over code exactly once.

**Common mistakes** (symptom -> fix):

- No enemy bullets, or an error at create -> `bullet-patterns.js` is missing or loads after `vertical-shooter.js`.
- Everything is offset or doubled -> the field translation applied twice (once by you, once by a camera); translate once, clip to 360 x 640.
- The game differs on a phone -> the field was resized to the window; keep 360 x 640 and let only the HUD layout change.
- Enemies pop in on screen -> placed by hand; use the wave data or `stage.spawn(group)`: formations start outside the field.
- The stage freezes behind menus forever or runs while paused -> `update` must be called every step, with 0 while stopped.
- A bomb that clears bullets without coins -> you called the Bullet-pattern emitter `cancel()` yourself; call `stage.bomb()`.
- `?t=` stills differ from play -> anything you draw on top must be advanced in the step, not in render.

## Merged acceptance checks (screenshot if you can; otherwise describe the trace)

- [Vertical scrolling shooter] The ship flies in from the bottom, moves with your keys, fires while fire is held; waves fly in from outside the field as lines, swoops and fans.
- [Vertical scrolling shooter] A P capsule raises the power (2, 4, 6 bolts); the bomb turns every enemy bullet into coins that fly into the ship.
- [Vertical scrolling shooter] After the last wave: WARNING, the boss and its bar, phases at 66 % and 33 %; STAGE CLEAR runs your results once; losing every ship runs your game over once; your autoplay still finishes.
- [combined] My game's autoplay (if any) still finishes a whole game; a full battle or turn cycle and a restart run with no console errors; at 500 px wide, no horizontal scroll.

## Self-check without a browser (report each)

- Each module file is byte-identical to the one given: `vertical-shooter.js` sha256 `e22d391412813380...` (`shasum -a 256`).
- No function removed or renamed (compare name lists before/after).
- Every identifier you call exists where called; each instance exists before first use.
- [Vertical scrolling shooter] Both module files byte-identical, bullet-patterns.js first.
- [Vertical scrolling shooter] Trace one hit: bolt -> `onHit` (target 'e<n>') -> kill event -> coin -> score.
- [Vertical scrolling shooter] Worked example: at power 2 a volley is four bolts (0, 0, -7, +7 degrees) every 85 ms; a dart (4 HP) dead ahead takes 2 per volley.
- **Mandatory traces** (write each step: function, values): (1) one full autoplay battle or turn cycle through the new code, from start to the next turn or the end; (2) one enemy phase or enemy action. If my game has no autoplay, trace the same path from player input.
- Say how each caller listed in step 1 still works.
- Report which of my functions you changed for each element, and anything you could not do.
