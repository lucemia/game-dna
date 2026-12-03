# Add modern damage numbers to the Sort Rush starter

`index.html` is a complete game built on the falling-item sort element; build on it. `index.README.md` documents its extension points. Add:

- `damage-pop.js` (one global, `GameDNA_DamagePop`), API in `damage-pop.README.md`

## Rules

1. **Modules verbatim:** load each addon module in the ADDONS SLOT `<script>` (pasted unchanged) or as `<script src>` tags right above it (the starter already loads `skins.js` and `art/*.js` beside it: keep those files next to `index.html`). Never edit a module or the starter's own systems; add code only through the extension points.
2. **Register each addon** as one object: push it onto `GAME.addons` in the ADDONS SLOT `<script>` of `index.html` (it runs before the game boots, so addons see the first run and every `?t=` frame) (hooks: `onSort(ev, game)` (also `onHit`), `onKey(key, game)`, `update(game, info)`, `draw(g, layer, game)`, `drawUI(g, game)`, `onRunStart(game)`, `onRunEnd(result, info, game)`, `onScene`, `onEvent`). New categories and items go in the same slot through `GAME.addCategory(bin, items)` and `GAME.addItem(def)`. **Positions:** use the live `GAME.anchor(id)` (a bin `'bin-<id>'` from `ev.target`, or an item `'i<n>'`; canvas logical px) and avoid `GAME.uiRects()` (HUD, banners, the card, side cards).
3. **Turn off the starter's built-in equivalent** of each addon (check its README flags); otherwise both draw.
4. **Keep everything working:** `?auto=1`, `?t=<ms>&freeze=1`, `?seed=`, `?skin=`, `?speed=`, keys P (autoplay), Z (start, play again), arrows / A D, Down / Space, 1-4, K (skin), Esc, M, swipes and taps on the canvas. Addons advance only in the `update` hook (never on real time), so `?t=` fast-forward shows them; consume no game key.
5. Keep the native resolution and integer scaling; anything new you draw or name is original (no real game, character, place or brand names).
6. **Damage numbers on sorts:** in `onSort(ev)`, a right sort (`ev.correct`) -> `dp.spawn(ev.target, ev.points, 'damage', {type: 'physical'})`, and `'crit'` in place of `'damage'` only on the sort where `ev.mult` goes up (higher than on the previous sort; remember it, reset in `onRunStart`); a wrong sort -> `dp.spawn(ev.target, 0, 'miss')`. Bins are not damage types: no fire / ice / shock / arcane per bin, every right sort is `physical`.

## Modern damage numbers

2020s damage numbers: each hit arcs out of the target and lands, crits pop with a big overshoot, a burst and a short shake, rapid hits on one target roll into one punching total (12 → 47 → 83), every damage type has its own colour and a small procedural icon, misses and blocks are small words, big numbers stay on top, and nothing lands on another unit or the UI. Smooth bold sans on HD canvases, a crisp 1-bit raster on native pixel canvases. Replaces E-01 bouncing numbers (use one or the other).

**Parameters:** `size` = 0, `duration` = 1100, `arc` = 1, `punch` = 0.6, `merge` = 600, `hitstop` = 50, `palette` = vivid, `icons` = on, `crit` = burst, `render` = auto, `stack` = on.

Wire it through the extension points above; the API is in `damage-pop.README.md`.

## Checks

- [Modern damage numbers] A hit shows its number on the hit frame, arcing up and landing above the target, then fading.
- [Modern damage numbers] Three quick hits of one type on one target show one rolling total that punches on each add; a crit is bigger with a burst; heals green `+n`; `MISS` / `BLOCK` as small words; type colours and icons.
- [Modern damage numbers] No number touches another unit, its HP bar, a window, a banner or another number; big numbers are never covered by small ones.
- `?auto=1` still plays seed 7 to the score card (a win, 3 stars), with the addons working on every relevant event; `?t=<ms>&freeze=1` shows them mid-game; no built-in duplicates; no console errors.

## Self-check without a browser

- Each module file is byte-identical to the one given: `damage-pop.js` sha256 `a605a213fceb55b2...`.
- `node --check` your addon script (copy an inline script to a temp .js). Outside the registration slot, the starter is unchanged (diff it).
- Trace one autoplay event from the hit site (`onSort` during an autoplay run: one right sort, and the demo's wrong sort of the second item) through your addon hooks to the draw, and say which hooks you added.
