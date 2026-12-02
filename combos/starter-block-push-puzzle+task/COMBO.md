# Add an ice tile and a new vault to The Lantern Vaults starter

`index.html` is a complete block-push puzzle game; build on it. `index.README.md` documents its extension points (read "Extension points"); `block-push-puzzle.README.md` documents the module inside `index.html`, the map characters and the exact tile format ("Levels and tiles are data").

Add one new tile type and one new vault to this game, through its documented extension points only (do not edit
the module or the game script above the ADDONS SLOT):
1. An "Ice" tile: crates and the hero that move onto it keep sliding the same way until the next tile is blocked (a
   wall, a crate) or they reach a tile that is not ice. Draw it so a player can tell it apart from the stone floor at a
   glance (its own colour and a look of its own).
2. A ninth vault with a name of your own that uses the ice: at least one crate must slide across ice on the way to its
   plate. It must be solvable; give it its `min` (the fewest moves) and check it with the game's solver.
Keep `?auto=1` (the computer still solves every vault, the new one too, and reaches the end card), `?t=&freeze=1`,
every key, tap and swipe working.

Every new name is original (no real game, character, place or brand names).

## Rules

1. **Extension points only:** register both in the ADDONS SLOT `<script>` of `index.html` with the calls the README describes. Never edit the module script block or the game script; outside the ADDONS SLOT the file is unchanged.
2. **Data, not hacks:** the tile and the vault are plain data in the formats the READMEs describe. No `Math.random`, clock or DOM in the tile's look (it may vary only by the values its draw call receives).
3. **Keep everything working:** `?auto=1`, `?t=<ms>&freeze=1`, `?level=`, every key, tap and swipe.

## Checks

- `?auto=1` still solves all nine vaults and reaches the end card with no console errors; the vault list shows the new vault.
- `?level=<your id>&t=2000&freeze=1` shows your ice, readable at a glance, and the autoplay solving the vault (a crate slides on the ice).
- The solver agrees with your `min`: `GAME.solve(<your level>)` gives `solvable: true` and `moves` equal to it.

## Self-check without a browser

- `node --check` your ADDONS SLOT script (copy it to a temp .js). Diff `index.html` against the original: only the ADDONS SLOT changed.
- Walk your vault by hand: the hero's first moves, the crate that slides over the ice and where it stops.
- Say how a player can see each feature (which vault, which tiles).
