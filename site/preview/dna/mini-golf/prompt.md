# Add Mini golf with par holes to my game

Add the game element below to MY existing game, which you have not seen. It is a finished module file given with this prompt:

- `mini-golf.js` (one global, `GameDNA_MiniGolf`), API reference `mini-golf.README.md`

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
3. **Integrate one element at a time** (foundations, systems, UI, effects): (1) Mini golf with par holes [systems].
4. **After each element, check the game still runs:** `node --check` each touched script (inline: copy to a temp .js), reload if you have a browser, run its self-check. Then the next.
5. Then the cross-element wiring and the merged checks.

## Prerequisites my game must already have

- **Mini golf with par holes:** a fixed 60 Hz update step; pointer (drag) and key input routed to the course while it runs; a canvas in logical px (best: logical px = CSS px) and a place to go when the round ends; optional: holes and obstacle types as data (nine holes and two obstacle types ship).

## Element 1: Mini golf with par holes (`mini-golf.js`, `GameDNA_MiniGolf`)

Adds top-down mini golf: drag back from the ball to aim and set the power (a dotted preview shows the first part of the real path), the ball rebounds off rails, slopes push it, sand slows it, water costs a stroke, a turning windmill blocks its gap and bumpers kick it back; a round of par holes with a score card. Holes are plain JSON and obstacle types a small registry; the physics is deterministic, and a shot search proves each hole can be holed within par (headless in Node too) and drives autoplay. It draws the course, the ball, its effects and its own HUD.

**Parameters chosen:** `greenSpeed` = 1, `bounce` = 0.78, `sandDrag` = 1, `slopeForce` = 1, `millSpeed` = 1, `maxPower` = 430, `cupSpeed` = 200, `preview` = 1, `maxStrokes` = 7, `holes` = 0.

**Where it goes** (by role; find these places in my game):

1. *Where the mini-golf mode starts:* `golf = GameDNA_MiniGolf.create({view: {x: 0, y: 0, w, h} (your logical canvas; best when logical px = CSS px), seed, params: {greenSpeed: 1, bounce: 0.78, sandDrag: 1, slopeForce: 1, millSpeed: 1, maxPower: 430, cupSpeed: 200, preview: 1, maxStrokes: 7, holes: 0}, course: <your holes or leave out for the nine built in>, types: <your obstacle types or {}>, auto: <your autoplay flag>, onHit: ev => <your bump feedback at ev.x, ev.y>, onEnd: res => <your end-of-round code, once>})`, then `golf.start()`.
2. *Your fixed step (every loop that steps the game, fast-forwards included):* `golf.update(stepMs)` once per step while the mode runs, `0` only while your game is paused; never behind a menu or animation check.
3. *Where the mode is drawn:* `golf.drawScene(ctx)`, then your effects, then `golf.drawUI(ctx)`; your own top UI after it.
4. *Your input while the mode runs:* Pointer down / move / up / cancel -> `golf.pointer(type, x, y, pointerId)` in logical px (a drag aims and putts); keys -> `golf.key('left' | 'right' | 'up' | 'down' | 'ok' | 'back' | 'card')` on press, and `golf.hold('left' | 'right' | 'up' | 'down', true | false)` on key down / up for smooth aiming; your autoplay -> `golf.setAuto(true)`; window resize -> `golf.setView({x, y, w, h})`.
5. *Where the mode ends:* In `onEnd(res)` (`res.total`, `res.toPar`, `res.scores`): run your existing end code exactly once.

**Common mistakes** (symptom -> fix):

- Drags aim the wrong way -> pass logical px (canvas CSS px scaled to your logical size), not page px.
- The same putt ends somewhere else in another window size -> never derive anything of the hole from the view; resize with `golf.setView`.
- A `?t=` still differs from live play -> nothing may animate from a wall clock; only `golf.update` moves time.
- A new hole cannot be finished -> run `GameDNA_MiniGolf.check(hole, {types})` on it (Node or the console) and fix the data or the par.
- Autoplay stalls on a custom obstacle -> its shapes must be a pure function of (o, t): no Math.random, no clock, no state.

## Merged acceptance checks (screenshot if you can; otherwise describe the trace)

- [Mini golf with par holes] Drag back from anywhere: an arrow, a power ring and a dotted preview show; release: the ball rolls, rebounds off rails, slows in sand, splashes in water (back to where it was hit, +1 stroke).
- [Mini golf with par holes] Holing out shows the score word and the score card with that hole filled in; after the last hole the final card shows the total.
- [Mini golf with par holes] Your autoplay plays every hole to the final card with no console errors.
- [combined] My game's autoplay (if any) still finishes a whole game; a full battle or turn cycle and a restart run with no console errors; at 500 px wide, no horizontal scroll.

## Self-check without a browser (report each)

- Each module file is byte-identical to the one given: `mini-golf.js` sha256 `5fefc24fe1615081...` (`shasum -a 256`).
- No function removed or renamed (compare name lists before/after).
- Every identifier you call exists where called; each instance exists before first use.
- [Mini golf with par holes] Trace one round: create -> start -> update each step -> pointer down / move / up -> onHit per bump -> holed -> score card -> next hole ... -> onEnd once -> your next screen.
- [Mini golf with par holes] Walk one putt: power 50 is 0.5 x 430 units / s; rolling friction 115 / 1 units / s^2, so on a flat green it rolls about (0.5 x 430)^2 / (2 x 115 / 1) units.
- [Mini golf with par holes] Walk one water hit: the ball comes back to where it was hit from and the hole costs one stroke more.
- **Mandatory traces** (write each step: function, values): (1) one full autoplay battle or turn cycle through the new code, from start to the next turn or the end; (2) one enemy phase or enemy action. If my game has no autoplay, trace the same path from player input.
- Say how each caller listed in step 1 still works.
- Report which of my functions you changed for each element, and anything you could not do.
