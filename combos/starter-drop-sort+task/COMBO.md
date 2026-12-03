# Add one item category and its bin to the Sort Rush starter

`index.html` is a complete falling-item sorting mini-game (a playable ad hook); build on it. `index.README.md` documents its extension points (read "Extension points", item 9 "Content", and "Adding a category"); `drop-sort.README.md` documents the module inside `index.html` and the skin format ("Content is data"). Keep `skins.js` and the `art/` folder beside `index.html`. Add, **through the extension points only**:

1. **A new category with its bin** for the default skin (Market Morning, which has three bins: fruit, veggies, bakery): an original id and label (at most 12 characters, not one already in `skins.js` or in the README examples), its own colour, so the round has four bins.
2. **At least two new items** in that category, each with an original id and name and its own look: a `draw(ctx, size)` that paints it around 0, 0 within `size` (a cream sticker edge around the shape matches the painted items), or at least a distinct `color`.

Every new name is original (no real game, character, place or brand names).

## Rules

1. **Extension points only:** register it in the ADDONS SLOT `<script>` of `index.html` with `GAME.addCategory(bin, items)` (and `GAME.addItem(def)` if you add more). Never edit `GameDNA_DropSort` (the module script block), `skins.js`, `art/` or the game script; outside the ADDONS SLOT the file is unchanged.
2. **Data, not hacks:** plain objects in the README's format; a `draw` function only draws (no `Math.random`, clock or DOM).
3. **Fair:** the round must still be winnable: `?auto=1` still reaches the score card with a win and three stars.
4. **Keep everything working:** `?auto=1`, `?t=<ms>&freeze=1`, `?seed=`, `?skin=`, P (autoplay), Z, arrows, Down / Space, 1-4, K, Esc, M, swipes and taps.

## Checks

- `?auto=1` still plays a whole round to the score card (a win, 3 stars) with no console errors; four bins stand on the counter, yours with its label on the plate; your items fall, glow when they are the lowest, and land in your bin with `+points`; the sort guide beside the field (wide screens) lists your category.
- `GameDNA_DropSort.checkContent({skin: GAME.skin()})` in the console returns `ok: true`.

## Self-check without a browser

- `node --check` your ADDONS SLOT script (copy it to a temp .js). Diff `index.html` against the original: only the ADDONS SLOT changed.
- Walk one of your items: its bin id matches your bin's `id`; with four bins it falls in lane 1-4 and the autoplayer moves it to your bin's lane (the fourth).
- Say which key throws an item into your bin (4) and what its label reads.
