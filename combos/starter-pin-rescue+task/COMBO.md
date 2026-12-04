# Add a new material and a new floor to the Lamplight Rescue starter

`index.html` is a complete pull-the-pin rescue game; build on it. `index.README.md` documents its extension points (read
"Extension points"; ignore its worked example, make your own); `pin-rescue.README.md` documents the module inside
`index.html`: the floor format ("Floors are data"), the material fields and the rules. `pin-rescue.js` is a reference copy
of that module (already inline in `index.html`: do not load or edit it) so you can check floors in node.

Add one new material and one new floor to this game, through its documented extension points only (do not edit the module
or the game script above the ADDONS SLOT):
1. A new **material** with a name and an id of your own that behaves differently from the shipped five (sand, water, lava,
   stone, sunstones): its own `kind` / `density` / flow and at least one reaction or effect that matters for a puzzle (for
   example it cools, dissolves, burns or blocks something). Give it its own colours so a player can tell it apart at a glance.
2. A **ninth floor** with a name of your own that needs the new material: the hero can only be saved if the new material
   does its job. It must be provable: at least one pin order saves her, at least one fails; give its `solution` (and a
   `bait` order that fails, for the fail-first demo).
Keep `?auto=1` (the computer still plays every floor, the new one too, and reaches the end card), `?t=&freeze=1`, `?level=`,
taps on pins, every key.

Every new name is original (no real game, character, place or brand names).

## Rules

1. **Extension points only:** register both in the ADDONS SLOT `<script>` of `index.html` with `GAME.addMaterial(id, def)`
   and `GAME.addLevel(def)`. Outside the ADDONS SLOT the file is unchanged.
2. **Data, not hacks:** the material and the floor are plain data in the formats the READMEs describe. No `Math.random`,
   clock or DOM in a material's look (a custom `draw` may only use the values it receives).
3. **Keep everything working:** `?auto=1`, `?t=<ms>&freeze=1`, `?level=`, `?unlock=1`, taps, keys arrows / Z / R / X / P.

## Checks

- `?auto=1` still plays all nine floors and reaches the end card with no console errors; the strip shows nine floors.
- `?level=<your id>&t=<ms>&freeze=1` shows your material on screen, readable at a glance, at a moment where it does its job.
- `GAME.check(<your floor>)` gives `ok: true` (in node: `GameDNA_PinRescue.check(floor, {materials: {<id>: def}})` with
  `require('./pin-rescue.js')`).

## Self-check without a browser

- `node --check` your ADDONS SLOT script (copy it to a temp .js). Diff `index.html` against the original: only the ADDONS
  SLOT changed.
- Run the node check above and paste its `stats` (orders, wins, fails, solution ms).
- Walk your floor by hand: which pin first, what the new material touches, why a wrong order fails.
- Say how a player can see each feature (which floor, which pin, which colours).
