# Add Beat-synced animation to my game

Add the game element below to MY existing game, which you have not seen. It is a finished module file given with this prompt:

- `beat-pose.js` (one global, `GameDNA_BeatPose`), API reference `beat-pose.README.md`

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
3. **Integrate one element at a time** (foundations, systems, UI, effects): (1) Beat-synced animation [effects].
4. **After each element, check the game still runs:** `node --check` each touched script (inline: copy to a temp .js), reload if you have a browser, run its self-check. Then the next.
5. Then the cross-element wiring and the merged checks.

## Prerequisites my game must already have

- **Beat-synced animation:** the fixed update step: bp.update(STEP_MS) once per step in every scene (also run by ?t= fast-forward and ?auto=1); the per-actor sprite draw call, wrapped by bp.wrap(ctx, id, footX, footY, drawFn) with the feet point in draw coordinates; shadows, bars and HUD outside it; optional beat source: an Beat judge beat-judge or Chip music chip-music instance (otherwise its own tempo clock); optional events where the game already decides them: a rating (bp.rate), damage taken (bp.miss), a landed beat (bp.accent); optional motion per moving actor (bp.motion): walking halves the groove, airborne stops it.

## Element 1: Beat-synced animation (`beat-pose.js`, `GameDNA_BeatPose`)

Every character and prop the game already draws moves on the beat: a rise and a lean back just before each beat, a squash right on it (deeper on the bar's first beat), then a bounce / hop / pulse groove; an accent when the hero lands a beat and a stumble when they miss one or get hurt. Beats come from the game's beat judge or chip music when it has one, otherwise from the module's own 112 bpm clock with a soft woodblock tick (only after the first click or key). It is a canvas transform around the sprite draw only: positions, hit boxes, timing and rules never change, and with the sound off the screen still shows the beat.

**Parameters chosen:** `bpm` = 112, `amount` = 1, `squash` = 0.1, `stretch` = 0.05, `lean` = 0.08, `ant` = 0.28, `decay` = 0.2, `accent` = 1.4, `hop` = 0.05, `sway` = 0.1, `heroStyle` = bounce, `enemyStyle` = hop, `propStyle` = pulse, `sound` = auto, `reduced` = system, `snap` = auto.

**Where it goes** (by role; find these places in my game):

1. *Once, before the first step (a variable declared before the loop):* `bp = GameDNA_BeatPose.create({source: <the game's GameDNA_BeatJudge or GameDNA_ChipMusic instance, if any; else omit>, params: {bpm: 112, amount: 1, squash: 0.1, lean: 0.08, ant: 0.28, sound: 'auto', reduced: 'system', snap: 'auto'}})`; then `bp.attach('hero', {style: 'bounce', w, h})`, each enemy / NPC `bp.attach(id, {style: 'hop', w, h, offset: 0.5})` (flyers `style: 'float'`), lamps / torches / coins `bp.attach(id, {style: 'pulse', h})`; w, h = drawn size. Attach actors created later where they spawn.
2. *Your fixed update step (also run by `?t=` fast-forward and `?auto=1`), in EVERY scene:* `bp.update(<step ms>)` as the last line; optional `bp.motion(id, vx, vy, onGround)` after each actor moved (walking halves the groove, airborne stops it).
3. *Each actor's sprite draw (only the sprite: not its shadow, HP bar, name or the HUD):* `bp.wrap(ctx, id, footX, footY, () => <existing sprite draw>)`, feet = bottom centre of the drawn sprite in the coordinates it is drawn with (camera applied). If one function draws the body and a bar, wrap only the body part. A shadow may narrow by `bp.transform(id, ctx).sx`.
4. *Where the game ALREADY decides a hit, a miss or a rating:* hero damage accepted -> `bp.miss('hero', <away from the blow 1 | -1>)`; a beat-judge rating -> `bp.rate('hero', rating)`; a strong landed hit (a critical or max-damage hit the game already marks; if it has none, every landed hero hit) -> `bp.accent('hero', 1)`. Only the hero stumbles on `bp.miss`.
5. *Optional HUD:* a silent beat readout in a free corner: `bp.drawLamps(ctx, x, y, {scale})`; lamps and glows may brighten by `bp.level()`.
6. *Respawn, new game, game over:* `bp.clear()` on respawn / new game; own clock: `bp.stop()` when the music would stop, `bp.start()` again.

**Common mistakes** (symptom -> fix):

- Sprites slide or sink when squashed -> the feet point is the top-left or the centre; pass the bottom centre in draw coordinates.
- The HUD or HP bars bounce with the beat -> they were drawn inside `wrap`.
- Stills from `?t=&freeze=1` differ from play -> `update` is in the render loop or skipped in a scene; once per fixed step, every scene.
- Autoplay ends differently -> game logic reads `transform()`; only drawing may use it.
- Off-beat groovers squash on the beat -> `offset: 0.5` missing; on-beat actors with an offset squash between beats.
- Pixel sprites shimmer with half-pixels -> keep `snap: auto` and the game's own `imageSmoothingEnabled` setting.
- Never add sounds, rules or input handling to make the beat audible; the module plays its own tick (own clock) after the first gesture.

## Merged acceptance checks (screenshot if you can; otherwise describe the trace)

- [Beat-synced animation] Everyone dips together on each beat (deeper on the first of the bar) and rises just before it; off-beat actors bounce between beats; the hero stumbles when hurt.
- [Beat-synced animation] Feet stay on the ground line; shadows, bars and the HUD do not move with the beat; after `bp.stop()` nothing moves.
- [Beat-synced animation] `?auto=1` reaches the same ending as without the element; `?t=&freeze=1` matches live play.
- [combined] My game's autoplay (if any) still finishes a whole game; a full battle or turn cycle and a restart run with no console errors; at 500 px wide, no horizontal scroll.

## Self-check without a browser (report each)

- Each module file is byte-identical to the one given: `beat-pose.js` sha256 `d351f1e85a2c875d...` (`shasum -a 256`).
- No function removed or renamed (compare name lists before/after).
- Every identifier you call exists where called; each instance exists before first use.
- [Beat-synced animation] `bp` exists before the first step; `bp.update` once per fixed step in every scene; every `wrap` holds exactly one sprite draw.
- [Beat-synced animation] Walk one beat at 120 bpm (beat 500 ms): the rise starts at 360 ms, sy 0.90 at 500 ms (0.86 on the first beat of the bar), 0.96 at 600 ms; the collision box is identical on every frame.
- **Mandatory traces** (write each step: function, values): (1) one full autoplay battle or turn cycle through the new code, from start to the next turn or the end; (2) one enemy phase or enemy action. If my game has no autoplay, trace the same path from player input.
- Say how each caller listed in step 1 still works.
- Report which of my functions you changed for each element, and anything you could not do.
