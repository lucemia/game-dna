# Add torchlight risk meter to my game

Add the game element below to MY existing game, which you have not seen. It is a finished module file given with this prompt:

- `torch-meter.js` (one global, `GameDNA_TorchMeter`), API reference `torch-meter.README.md`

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
3. **Integrate one element at a time** (foundations, systems, UI, effects): (1) Torchlight risk meter [effects].
4. **After each element, check the game still runs:** `node --check` each touched script (inline: copy to a temp .js), reload if you have a browser, run its self-check. Then the next.
5. Then the cross-element wiring and the merged checks.

## Prerequisites my game must already have

- **Torchlight risk meter:** the fixed play step: torch.step(STEP_MS, moving) once per world step while the explorer is on the map (also in ?t= fast-forward and ?auto=1); moving = the explorer really moved this step; a camera offset; uiRects(): every HUD rect in logical screen px (also the place of HUD pieces that appear later, such as a boss bar); the game's own loot, first-strike and crit rolls, scaled through torch.loot(n), torch.surprise(p), torch.crit(p); a way to light a torch: torch.refuel() from an existing item, shop row, pickup or rest point; render: torch.drawDark(ctx) after the world and before the HUD; torch.drawMeter(ctx) after the HUD and before windows; torch.clear() on a new game.

## Element 1: Torchlight risk meter (`torch-meter.js`, `GameDNA_TorchMeter`)

The explorer's light runs from 100 to 0 while it walks (4 per second of movement) and a torch brings back 60. Each darker tier (five tiers) draws a darker screen with a smaller pool of light around the torch-bearer and reports bigger multipliers for loot, enemy first strikes and enemy crits; the game applies them in its own rolls. A meter shows the flame, the tier and the multipliers; the HUD is never darkened.

**Parameters chosen:** `drainPerSec` = 4, `torchAmount` = 60, `tiers` = five, `darkness` = 1, `meter` = bottom-left, `tint` = warm, `eyes` = on, `style` = auto.

**Where it goes** (by role; find these places in my game):

1. *Once, before the first step (a variable declared before the loop):* `torch = GameDNA_TorchMeter.create({view: {w: VIEW_W, h: VIEW_H}, params: {drainPerSec: 4, torchAmount: 60, tiers: 'five', meter: 'bottom-left', tint: 'warm'}, source: () => <torch-bearer world px>, camera: () => ({x: camX, y: camY}), uiRects: () => [<every HUD rect, the place of HUD pieces that appear later, open windows>], avoid: () => [<hero and enemy screen rects>]})`.
2. *The fixed play step, after the explorer moved (also reached by ?t= fast-forward and ?auto=1):* `torch.step(STEP_MS, movedThisStep)` only while exploring; `movedThisStep` = the explorer really moved.
3. *World draw:* `torch.drawDark(ctx)` after the world, BEFORE the HUD.
4. *HUD:* `torch.drawMeter(ctx)` after the HUD, before windows and dialogue boxes.
5. *Loot, first-strike and crit rolls (the game's own random function):* loot `Math.round(torch.loot(amount))`; ambush / first strike `rng() < torch.surprise(base)`; enemy crit `rng() < torch.crit(base)` with the game's existing crit rule.
6. *An item, shop row, pickup or rest point:* `torch.refuel()` lights a fresh torch (never change what an autopilot buys).
7. *New game / restart:* `torch.clear()`.

**Common mistakes** (symptom -> fix):

- Light drains while standing -> pass the real movement of the step, not a held key.
- The HUD goes dark -> `drawDark` before the HUD, every HUD rect in `uiRects()`.
- Meter on a boss bar -> reserve the bar's place in `uiRects()` from the start.
- Pool of light away from the hero -> camera applied twice or missing.
- Multipliers do nothing -> each roll must call `torch.loot / surprise / crit` with the game's own base number.
- Stills differ from play -> `torch.step` outside the fixed step or skipped by the ?t= fast-forward.

## Merged acceptance checks (screenshot if you can; otherwise describe the trace)

- [Torchlight risk meter] Walking lowers the light, standing does not, a torch raises it with a flare; each tier darkens the screen and shrinks the pool; the HUD stays exactly as bright.
- [Torchlight risk meter] In a dark tier loot is bigger and enemies strike first and crit more often through the game's own rolls; `?auto=1` still ends with the light at 0.
- [combined] My game's autoplay (if any) still finishes a whole game; a full battle or turn cycle and a restart run with no console errors; at 500 px wide, no horizontal scroll.

## Self-check without a browser (report each)

- Each module file is byte-identical to the one given: `torch-meter.js` sha256 `0efcd7284dcbba8a...` (`shasum -a 256`).
- No function removed or renamed (compare name lists before/after).
- Every identifier you call exists where called; each instance exists before first use.
- [Torchlight risk meter] `torch` exists before the first step; `torch.step` is in the ONE fixed step after movement; `drawDark` before the HUD, `drawMeter` after it.
- [Torchlight risk meter] Walk one example: drain 1/s, 60 steps of walking = -1 light; at light 20 (Gloom) `loot(10)` = 15 and `surprise(0.1)` = 0.2.
- **Mandatory traces** (write each step: function, values): (1) one full autoplay battle or turn cycle through the new code, from start to the next turn or the end; (2) one enemy phase or enemy action. If my game has no autoplay, trace the same path from player input.
- Say how each caller listed in step 1 still works.
- Report which of my functions you changed for each element, and anything you could not do.
