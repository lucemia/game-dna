# Add Pick a door (playable ad hook) to my game

Add the game element below to MY existing game, which you have not seen. It is a finished module file given with this prompt:

- `pick-door.js` (one global, `GameDNA_PickDoor`), API reference `pick-door.README.md`

README example names are placeholders.

## Where it goes in my game (my choice; follow it exactly)

- **Pick a door (playable ad hook):** Show the doors exactly: every time the player has won something and the game moves on to the next stage (a cleared wave, a won fight, a cleared room, also after the last one before the win screen); not when a fight starts, not at the title start, game over or restart.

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
3. **Integrate one element at a time** (foundations, systems, UI, effects): (1) Pick a door (playable ad hook) [systems].
4. **After each element, check the game still runs:** `node --check` each touched script (inline: copy to a temp .js), reload if you have a browser, run its self-check. Then the next.
5. Then the cross-element wiring and the merged checks.

## Prerequisites my game must already have

- **Pick a door (playable ad hook):** the one place where the game moves on to the next stage after a win (not at a fight start, title start, game over or restart): open() there; the move-on runs from onDone; onOutcome(outcome, info): the game's own heal, gold / score and damage functions (with its death check); the game's fixed update step in every scene (also ?t= fast-forward and ?auto=1), also while the doors are open; keydown and pointerdown routed to key() / tap() first (native px); the native view size; HUD rects to keep clear.

## Element 1: Pick a door (playable ad hook) (`pick-door.js`, `GameDNA_PickDoor`)

A playable ad hook between two scenes: `open()` pauses the world and raises a lantern-lit stone hall with two or three doors; each hides an outcome from plain data (a reward: chest of gold, tonic, gem, the way out; a trap: spikes, flame jet, falling rocks; a funny fail: boxing glove, bucket of water, broom closet). One tap or arrows + Z opens a door; the outcome plays out and the game applies it with its OWN heal, gold and damage functions in `onOutcome(outcome, info)`. A wrong door is boarded up and the player picks again; the right door ends the choice and `onDone(result)` runs the game's old move-on. After 3 s without input a hand points at a door; with `autoplay: true` the module fails once in a funny way, then picks the right door.

**Show the doors exactly: every time the player has won something and the game moves on to the next stage (a cleared wave, a won fight, a cleared room, also after the last one before the win screen); not when a fight starts, not at the title start, game over or restart.**

**Parameters chosen:** `seed` = 1, `retry` = on, `shuffle` = on, `autoPick` = failFirst, `look` = auto, `dim` = 0.6.

**Where it goes** (by role; find these places in my game):

1. *Once, after the screen size and HUD layout exist (one instance for the whole run):* `doors = GameDNA_PickDoor.create({view: {w: <native width>, h: <native height>}, /* sets: <the game's own door sets> only when the sets are not built-in (built-in) */ params: {seed: 1, retry: 'on', shuffle: 'on', autoPick: 'failFirst', look: 'auto', dim: 0.6, autoplay: <the game's autoplay flag>}, uiRects: () => [<HUD bars, native px>], avoid: () => [<hero box>], onOutcome: (o, info) => { <reward with o.stat 'hp': the game's heal(o.amount); 'gold': its gold / score add; trap: its damage(o.amount) with its death check; funny: a flinch or nothing> }, onDone: r => { <exactly what the game did at that moment before: the next scene> }})`.
2. *The ONE place where the game moves on to the next stage (every time the player has won something and the game moves on to the next stage (a cleared wave, a won fight, a cleared room, also after the last one before the win screen); not when a fight starts, not at the title start, game over or restart). Grep every path that reaches it (key, tap, autopilot):* Replace the move-on with `doors.open()` (an id or a set object picks the set; nothing = the next set in turn); the old move-on code goes into `onDone`. Hide the game's own "next scene" banner while `doors.busy()`.
3. *Top of your fixed update step (the one the animation loop, the `?t=&freeze=1` fast-forward and autoplay all call), before the world and the autopilot:* `if (doors.busy()) { doors.update(<step ms>); return; }` (keep reading / clearing the game's own buffered taps first); when not busy, `doors.update(<step ms>)` once per step. Never clear held movement keys.
4. *Key handler; pointer handler:* First line of keydown: `if (doors.key(e)) { e.preventDefault(); return; }` (false for every key when nothing is open). Games that poll an input object: `doors.key('left' | 'right' | 'confirm')` on key-down edges inside the step. First line of pointerdown: `if (doors.tap(x, y)) return;` with x, y in native canvas px.
5. *Your draw pass:* `doors.draw(ctx)` last, after the HUD, under the HUD's canvas transform, outside any shake translate.
6. *New game / restart / title:* `doors.clear()`.

**Common mistakes** (symptom -> fix):

- The game moves on while the doors are open -> the old move-on still runs next to `open()`; it belongs in `onDone` only.
- HP or gold never change -> `onOutcome` is empty or writes a copy; call the game's own heal / gold / damage functions with `o.amount`.
- A trap ends a healthy run -> trap amounts too big for this game's HP; keep them small, and keep the game's death check in the damage path.
- The hall stops mid-swing or `?auto=1` stalls -> `update()` is skipped while busy, or the autopilot waits for the scene change; call `update` every step and pass `autoplay`.
- The hero walks behind the hall -> `key()` / `tap()` are not first in the handlers, or the busy gate sits after the world update.
- The hall covers the HUD -> return the HUD bars from `uiRects()` in native px.

## Merged acceptance checks (screenshot if you can; otherwise describe the trace)

- [Pick a door (playable ad hook)] At these moments (every time the player has won something and the game moves on to the next stage (a cleared wave, a won fight, a cleared room, also after the last one before the win screen); not when a fight starts, not at the title start, game over or restart): the world pauses, two or three doors rise in a lantern-lit hall; arrows move the glow, Z or a tap opens a door.
- [Pick a door (playable ad hook)] The outcome plays out and the game's own HP / gold change by its amount; a wrong door is boarded up and another can be picked; the right door goes on to the next scene. After 3 s without input a hand points at a door.
- [Pick a door (playable ad hook)] `?t=<ms>&freeze=1` gives the same frame every time; `?auto=1` still ends (maybe differently, never stalled), no console errors.
- [combined] My game's autoplay (if any) still finishes a whole game; a full battle or turn cycle and a restart run with no console errors; at 500 px wide, no horizontal scroll.

## Self-check without a browser (report each)

- Each module file is byte-identical to the one given: `pick-door.js` sha256 `c5086bb52f69e1f4...` (`shasum -a 256`).
- No function removed or renamed (compare name lists before/after).
- Every identifier you call exists where called; each instance exists before first use.
- [Pick a door (playable ad hook)] Grep `open(`: it replaces the move-on at each of these moments (every time the player has won something and the game moves on to the next stage (a cleared wave, a won fight, a cleared room, also after the last one before the win screen); not when a fight starts, not at the title start, game over or restart) on every path; the move-on runs only from `onDone`. Grep `create(`: once.
- [Pick a door (playable ad hook)] Grep `update(`: every fixed step including while busy; the freeze loop calls that step; the busy gate sits before the autopilot.
- [Pick a door (playable ad hook)] Walk one opening: `open()` -> doors rise 0.4 s -> Z -> door opens 0.7 s -> `onOutcome` -> wrong: boarded 0.5 s, pick again -> right: WELL PICKED! 1 s -> fade 0.4 s -> `onDone` -> the next scene.
- **Mandatory traces** (write each step: function, values): (1) one full autoplay battle or turn cycle through the new code, from start to the next turn or the end; (2) one enemy phase or enemy action. If my game has no autoplay, trace the same path from player input.
- Say how each caller listed in step 1 still works.
- Report which of my functions you changed for each element, and anything you could not do.
