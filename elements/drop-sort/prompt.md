# Add a falling-item sort round to this game

Add a short sorting mini-game: things fall in lanes toward 2-4 bins, the player swipes or taps to send each into the right bin; right bins score with a streak multiplier, wrong bins buzz and spit the item back out (three wrong sorts end the round), streaks speed the fall up, and a 30-45 s round ends with a score card (0-3 stars) and an instant replay. Use the module `drop-sort.js` (global `GameDNA_DropSort`, documented in `drop-sort.README.md`). Include it **unchanged**; do not rewrite or trim it.

## Decide first (write it down before coding)

1. **Where it lives.** A mode or scene of the game (a bonus round, a mini-game between levels). Keep the title, menus, other modes and every existing control.
2. **What gets sorted.** Turn the game's own things into a skin: 2-4 bins (`id`, a label of at most 12 characters, a colour) and 6-12 items, each naming its bin. Use the game's existing pictures if it has them (load them before the round starts and pass them as `art`); otherwise leave `art` out and give each item a `color` or a `draw(ctx, size)` that paints it around 0, 0, and each bin a `color`: the module draws painted crates and sticker discs.
3. **Where it ends.** Which existing results, reward or return code runs when the round ends.

## Wiring

- **Create once per round:** `GameDNA_DropSort.create({seed, skin, art, onSort, onEnd})`, then `start({seed})`. Seed it from the game's seed, never `Math.random`.
- **Fixed step:** call `update(stepMs)` once per game step in every loop that steps the game (fast-forward and replay loops too), `update(0)` while paused. Never call it from the draw code.
- **Input:** left / right -> `press('left' | 'right')`, down -> `press('drop')`, number keys -> `press('bin0')`...; pointer down and up -> `pointer('down' | 'up', x, y)` in **field px** (subtract the field's top-left, divide by your scale). On the score card, `hit(x, y) === 'again'` (or the confirm key) starts a new round.
- **Drawing:** the module draws a fixed 360 x 640 portrait field. Translate (and scale) to where the field sits, clip to 360 x 640, then `drawWorld(ctx)`, your effects, `drawFieldUI(ctx)`, `drawCard(ctx)`. On a wide screen place the field in the middle; never stretch it to the window.
- **Feedback:** `onSort(ev)` fires on the frame of every sort (`ev.correct`, `ev.points`, `ev.streak`, `ev.x`, `ev.y` in field px). Hook the game's own sound or shake there; if the game already shows numbers, pass `pops: false`.
- **End:** `onEnd(result, info)` runs once ('win' when time ran out with at least one star, else 'lose'; `info.score`, `info.stars`). Run the game's results code there, exactly once.
- **Autoplay:** if the game has an autoplayer or a `?auto` / demo mode, call `setAuto('perfect')` (or `'demo'` for an attract loop) so it still finishes.

## Keep working

Every existing caller: the game's autoplay must still reach its end, a `?t=` / freeze or replay mode (if any) must show the same frame as play, restart must start a fresh round, and existing keys keep their meaning outside the round.

## Self-check without a browser

- `drop-sort.js` is byte-identical and loads before your code.
- `GameDNA_DropSort.checkContent({skin})` returns `ok: true` (every item's `bin` matches a bin `id`, every bin has items).
- `update` is called only from the fixed step; draw code only draws.
- Trace one sort: an item spawns -> you press right -> `press('drop')` -> `onSort` with `correct: true, points: 100` -> score 100.
- `onEnd` calls the results code once; replay calls `start` again.
