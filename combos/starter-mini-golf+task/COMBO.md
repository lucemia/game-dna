# Add one hole with a new obstacle to the Fernbrook Green starter

`index.html` is a complete mini golf game; build on it. `index.README.md` documents its extension points (read "Extension points", item 9 "Content", and "Adding a hole and an obstacle"); `mini-golf.README.md` documents the module inside `index.html` and the exact hole and obstacle formats ("Holes are data", "Obstacle types are data + pure functions"). Add, **through the extension points only**:

1. **A new obstacle type** with an original name and type id (not `windmill`, not `bumper`, not the README's example `gate`), registered with `GAME.addObstacle(type, def)`. It must move on a fixed cycle (for example a block that slides along a rail, a turning paddle, a pair of jaws that open and close): `moving(o, t, P)` returns its shapes at hole time `t` (frames) as a pure function of the obstacle data and `t`. Give it `bounce`, a `box(o)` that covers its whole sweep, and its own look (`draw` under the ball and/or `drawTop` over it, in world units, flashing or reacting when `info.hit` is small).
2. **A new hole** with an original name and id, added with `GAME.addHole(def)` (it becomes hole 10). Its layout must make the player deal with your obstacle: the obstacle guards a gap or sits across the direct line from tee to cup. A par between 2 and 4, and the hole **must be holeable within its par**.

Every new name is original (no real game, character, place or brand names).

## Rules

1. **Extension points only:** register both in the ADDONS SLOT `<script>` of `index.html`. Never edit `GameDNA_MiniGolf` (the module script block) or the game script; outside the ADDONS SLOT the file is unchanged.
2. **Data, not hacks:** the hole is a plain object in the documented format (outline, walls, obstacles, tee, cup, par); the obstacle type is the documented functions. No `Math.random`, clock, DOM or state in them: the physics, the dotted preview, autoplay and the shot search must all agree.
3. **Keep everything working:** `?auto=1` (autoplay now plays ten holes to the final card), `?t=<ms>&freeze=1`, `?hole=10` (starts at your hole), the drag putt, keys, the Score card and Autoplay buttons.

## Checks

- `node check-holes.mjs index.html` prints `ok` for every hole including yours ("every hole can be holed within par"): it runs the module's deterministic shot search on each hole with your obstacle type. If yours fails, change the layout or raise the par.
- `?auto=1` plays all ten holes with no console errors; on your hole the obstacle moves, blocks or deflects the ball, and the score card shows a tenth row with your hole's name and par.
- `?hole=10&t=3000&freeze=1` shows your hole with the obstacle drawn.

## Self-check without a browser

- `node check-holes.mjs index.html` (above). `node --check` your ADDONS SLOT script (copy it to a temp .js). Diff `index.html` against the original: only the ADDONS SLOT changed.
- Read your `moving` function and say where the obstacle is at t = 0, a quarter cycle and half a cycle, and that `box` contains it at every t.
- Say how a player sees the new obstacle and the new score card row.
