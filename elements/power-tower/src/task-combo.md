# Add a new pick-up and a new tower to the Tinwick's Toy Tower starter

`index.html` is a complete number climb tower game; build on it. `index.README.md` documents its extension points (read
"Extension points", item 9 "Content"; ignore its worked example, make your own); `power-tower.README.md` documents the
module inside `index.html`: the level format ("Levels are data"), the pick-up fields and the rules. `power-tower.js` is a
reference copy of that module (already inline in `index.html`: do not load or edit it) so you can check towers in node.

Add one new pick-up type and one new tower to this game, through its documented extension points only (do not edit the
module or the game script above the ADDONS SLOT):
1. A new **pick-up** with an id and a name of your own whose rule differs from the shipped four (battery `+N`, twin gears
   `xN`, cap shield, rusty oil `/N`): a pure `apply(hero, room) -> {n, shield}` (or one of the built-in `op`s with a twist
   that matters), a `label(room)` for its badge, and its own look: a `draw(ctx, size, room)` that paints it around 0, 0 within
   `size` (a cream sticker edge and a dark outline look native) and a `ring` colour of its own.
2. A **ninth tower** with a name of your own that **needs** the new pick-up: without taking it no order wins. It must be
   provable: at least one order wins, at least one loses; give its `solution` and a `bait` order that loses (for the
   fail-first demo).
Keep `?auto=1` (the computer still plays every tower, the new one too, and reaches the end card), `?t=&freeze=1`,
`?level=`, drags, taps and every key.

Every new name is original (no real game, character, place or brand names).

## Rules

1. **Extension points only:** register both in the ADDONS SLOT `<script>` of `index.html` with `GAME.addPick(id, def)` and
   `GAME.addLevel(def)`. Outside the ADDONS SLOT the file is unchanged.
2. **Data, not hacks:** the pick-up and the tower are plain data in the formats the READMEs describe. `apply`, `label` and
   `draw` use only the values they receive (no `Math.random`, clock or DOM).
3. **Keep everything working:** `?auto=1`, `?t=<ms>&freeze=1`, `?level=`, `?unlock=1`, drags, taps, keys arrows / Z / R / X / P.

## Checks

- `?auto=1` still plays all nine towers and reaches the end card with no console errors; the strip shows nine towers.
- `?level=<your id>&auto=0&t=1500&freeze=1` shows your pick-up in its room with its badge, readable at a glance.
- `GAME.check(<your tower>)` gives `ok: true` (in node: `GameDNA_PowerTower.check(tower, {picks: {<id>: def}})` with
  `require('./power-tower.js')`), and the same tower with your pick-up's rooms taken out has `wins: 0`.

## Self-check without a browser

- `node --check` your ADDONS SLOT script (copy it to a temp .js). Diff `index.html` against the original: only the ADDONS
  SLOT changed.
- Run the node check above and paste its result (wins, losses, shortest order, the bait's result).
- Walk your tower by hand: the numbers after every move of the solution, and why the bait loses.
- Say how a player can see the new pick-up (which tower, which room, its colours and badge).
