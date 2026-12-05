# Add Pull-the-pin rescue to my game

Add the game element below to MY existing game, which you have not seen. It is a finished module file given with this prompt:

- `pin-rescue.js` (one global, `GameDNA_PinRescue`), API reference `pin-rescue.README.md`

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
3. **Integrate one element at a time** (foundations, systems, UI, effects): (1) Pull-the-pin rescue [systems].
4. **After each element, check the game still runs:** `node --check` each touched script (inline: copy to a temp .js), reload if you have a browser, run its self-check. Then the next.
5. Then the cross-element wiring and the merged checks.

## Prerequisites my game must already have

- **Pull-the-pin rescue:** floors as data (walls as cell rectangles, pins, material fills, the hero, imps, the share of treasure needed, a solution and an optional bait order); a fixed 60 Hz update step; a tap or click (or a key) to pull a pin; a canvas area for the tower (any size: the world is 256 x 400 px, drawn at any scale); a place to go on a win and on a fail (onEvent win / fail).

## Element 1: Pull-the-pin rescue (`pin-rescue.js`, `GameDNA_PinRescue`)

Adds a pull-the-pin rescue floor: a cut-away tower of chambers where pins hold back sand, water, lava, treasure and small foes; a tap slides a pin out and the materials fall and mix by fixed-step cell rules (water + lava = stone, lava burns foes and the hero, sand buries foes, treasure that reaches the hero is hers). A win needs the hero alive with enough treasure and nothing moving; a fail has a cause and an instant retry. Floors are data; the same rules prove every floor headless (a winning order exists, a wrong order fails). Instant mini-game touches: a tutorial hand, an idle hint, a fail-once-then-win autoplay.

**Parameters chosen:** `pullMs` = 260, `foeEvery` = 5, `collectPerStep` = 3, `hintMs` = 3000, `hints` = on, `settleMs` = 400, `auto` = off.

**Where it goes** (by role; find these places in my game):

1. *Where a puzzle floor starts:* `R = GameDNA_PinRescue.create({level: <floor data>, materials: <your extra materials, or omit>, art: <an art bundle, or omit>, params: {pullMs: 260, foeEvery: 5, collectPerStep: 3, hintMs: 3000, hints: 'on', settleMs: 400}, auto: <your autoplay flag> ? 'bait' : false, autoRetry: false, onEvent: ev => <your feedback; ev.kind win / fail ends the floor>})`. Next floor: `R.load(floor)`; retry: `R.retry()`.
2. *Your fixed step (every loop that steps the game, fast-forwards included):* `R.update(stepMs)` once per step while the floor shows; never behind an animation check.
3. *Where the floor is drawn:* `R.drawWorld(ctx, x, y, s)` with `s = min(w / 256, h / 400)` for the area you give it; then your HUD from `R.state()` (collected / need, phase, cause) or `R.drawUI(ctx, {w, h})`.
4. *Your input:* pointer down: world point `(px - x) / s` -> `R.pinAt(wx, wy, 24 / s)` != null ? `R.tap(wx, wy)` : `R.input()`; your retry key -> `R.retry('player')`; any key -> `R.input()` (resets the idle hint).
5. *Where the floor ends:* On `ev.kind === 'win'` (`ev.collected`, `ev.need`) or `'fail'` (`ev.cause`: lava, foe, lost, short): show your card once, about 0.7-0.9 s later so the burn, the bite or the confetti is seen; retry or go on from there.

**Common mistakes** (symptom -> fix):

- A floor ends before anyone pulls -> a material sits in the hero's room or over an open drop: run `GameDNA_PinRescue.check(floor).problems`.
- Stills differ from play -> only `R.update` moves time; never step it from a wall clock or skip it in a fast-forward.
- Taps miss the pins on phones -> pass a slop of about 24 CSS px converted to world px (`24 / s`).
- Autoplay never wins -> give the floor a `solution` (or let the module search one) and do not call `R.retry` while autoplay retries by itself (`autoRetry: false` when your game retries).

## Merged acceptance checks (screenshot if you can; otherwise describe the trace)

- [Pull-the-pin rescue] A tap on a pin slides it out toward its ring; sand piles, water levels, lava flows slowly; water touching lava turns to stone with steam.
- [Pull-the-pin rescue] Sunstones that reach the hero stream into her; the floor is won only when she has enough and nothing moves; lava or an imp ends it with a visible cause.
- [Pull-the-pin rescue] Your autoplay pulls with a pointing hand; in bait mode the first try fails, the retry wins; no console errors.
- [combined] My game's autoplay (if any) still finishes a whole game; a full battle or turn cycle and a restart run with no console errors; at 500 px wide, no horizontal scroll.

## Self-check without a browser (report each)

- Each module file is byte-identical to the one given: `pin-rescue.js` sha256 `75b6f2a786c6bd46...` (`shasum -a 256`).
- No function removed or renamed (compare name lists before/after).
- Every identifier you call exists where called; each instance exists before first use.
- [Pull-the-pin rescue] For each floor: `GameDNA_PinRescue.check(floor).ok` is true (a winning order, a failing order, the solution wins).
- [Pull-the-pin rescue] Trace one pull: tap -> pinAt -> tap -> update (pin slides 260 ms) -> event pinOut -> materials fall -> event win or fail -> your card.
- **Mandatory traces** (write each step: function, values): (1) one full autoplay battle or turn cycle through the new code, from start to the next turn or the end; (2) one enemy phase or enemy action. If my game has no autoplay, trace the same path from player input.
- Say how each caller listed in step 1 still works.
- Report which of my functions you changed for each element, and anything you could not do.
