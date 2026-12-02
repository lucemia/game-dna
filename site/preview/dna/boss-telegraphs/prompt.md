# Add Boss telegraphs & phase bar to my game

Add the game element below to MY existing game, which you have not seen. It is a finished module file given with this prompt:

- `boss-telegraphs.js` (one global, `GameDNA_BossTelegraphs`), API reference `boss-telegraphs.README.md`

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
3. **Integrate one element at a time** (foundations, systems, UI, effects): (1) Boss telegraphs & phase bar [effects].
4. **After each element, check the game still runs:** `node --check` each touched script (inline: copy to a temp .js), reload if you have a browser, run its self-check. Then the next.
5. Then the cross-element wiring and the merged checks.

## Prerequisites my game must already have

- **Boss telegraphs & phase bar:** the fixed play step: tg.step(STEP_MS) once per world step while the fight runs (also in ?t= fast-forward and ?auto=1); boss(): the boss's feet point in world px plus hp / maxHp (null before the fight); targets(): the hero (and allies) as world circles {id, x, y, r} (top-down) or boxes {id, x, y, w, h} (side view); onHit(id, info): the game's own damage function, with the game's own numbers; render: tg.drawGround(ctx) inside the world pass after the floor and before the characters; tg.drawHud(ctx) after the HUD; tg.clear() on restart.

## Element 1: Boss telegraphs & phase bar (`boss-telegraphs.js`, `GameDNA_BossTelegraphs`)

The boss announces every attack on the ground first: a red circle, cone or line fills up over its warning time (never under 600 ms) and only hits whoever still stands inside when it is full, through the game's own damage function and number. A segmented boss bar with phase notches; crossing a notch shows a PHASE banner, a short pause, then a faster attack cycle. Attack patterns are plain JSON data.

**Parameters chosen:** `minTelegraphMs` = 600, `speedUp` = data, `color` = red, `bar` = top, `banner` = on, `mode` = top, `scale` = 1, `style` = auto.

**Where it goes** (by role; find these places in my game):

1. *Once, after the boss and the hero exist (a variable declared before the first step):* `tg = GameDNA_BossTelegraphs.create({view: {w: VIEW_W, h: VIEW_H}, pattern: 'top', name: <boss name>, params: {mode: 'top', scale: 1, minTelegraphMs: 600, color: 'red', bar: 'top'}, boss: () => <in the fight ? {x: feet x, y: feet y, hp, maxHp} : null>, targets: () => [<hero: {id, x, y, r} top-down or {id, x, y, w, h} side view, world px>], onHit: (id, info) => <the existing hero-damage call with the boss's existing number>, camera: () => ({x: camX, y: camY}), uiRects: () => [<permanent HUD rects>], avoid: () => [<hero and boss screen rects>]})`.
2. *The fixed play step (also reached by ?t= fast-forward and ?auto=1), after the world moved:* `tg.step(STEP_MS);` only while playing (not title, dialogue, pause).
3. *World draw, inside the camera transform:* `tg.drawGround(ctx)` right after the floor / tiles, before any character.
4. *HUD:* `tg.drawHud(ctx)` after the HUD; skip drawing the game's own boss bar while the module's bar is on (keep its code).
5. *New game / restart:* `tg.clear()` (guard it if the instance does not exist yet).
6. *Autopilot (if any):* Before chasing the boss: `const e = tg.escape(<hero x, y, r or the hero box>)`; while `e` is not null steer toward `e`; never step where `tg.danger(...) >= 0`.

**Common mistakes** (symptom -> fix):

- Shapes far from the boss -> camera added or subtracted twice; `boss()` and `targets()` both in world px.
- Hits outside the shape, or never -> `targets()` in other units or the hero's draw box instead of its hit size.
- Damage numbers changed -> `onHit` must call the game's existing damage function with the existing value.
- Shapes cover the characters -> `drawGround` must come before the sprites.
- Stills differ from play -> `tg.step` outside the fixed step or not reached by the ?t= fast-forward.
- `?auto=1` dies in the boss fight -> the autopilot ignores `escape()` or walks back into `danger()`.

## Merged acceptance checks (screenshot if you can; otherwise describe the trace)

- [Boss telegraphs & phase bar] In the boss fight a red shape appears, fills for at least 600 ms, flashes, and only then the hero loses the game's usual damage, only if inside.
- [Boss telegraphs & phase bar] The bar shows notches; each crossing shows one PHASE banner, then faster attacks; `?auto=1` still ends; restart clears everything.
- [combined] My game's autoplay (if any) still finishes a whole game; a full battle or turn cycle and a restart run with no console errors; at 500 px wide, no horizontal scroll.

## Self-check without a browser (report each)

- Each module file is byte-identical to the one given: `boss-telegraphs.js` sha256 `44162e8d33691b1f...` (`shasum -a 256`).
- No function removed or renamed (compare name lists before/after).
- Every identifier you call exists where called; each instance exists before first use.
- [Boss telegraphs & phase bar] `tg.step` is in the ONE fixed play step and `tg` exists before the first step; `boss()` returns null outside the fight.
- [Boss telegraphs & phase bar] `onHit` uses an existing damage number; the game's damage function keeps its invulnerability frames.
- [Boss telegraphs & phase bar] Walk one attack: 1100 ms = 66 steps; at phase speed 1.5 it is 44 steps, still >= 36 (600 ms).
- **Mandatory traces** (write each step: function, values): (1) one full autoplay battle or turn cycle through the new code, from start to the next turn or the end; (2) one enemy phase or enemy action. If my game has no autoplay, trace the same path from player input.
- Say how each caller listed in step 1 still works.
- Report which of my functions you changed for each element, and anything you could not do.
