# Add one new garden with a moving platform to the Skyward Marbles starter

`index.html` is a complete 3D tilting marble maze game (three.js in `three.min.js`); build on it. `index.README.md` documents its extension points (ADDONS SLOT, adding levels, `GAME.shipped`); `marble-maze-3d.README.md` documents the module inside `index.html`, the level format (text map + `movers`) and `check(def)`. `check-levels.mjs` checks every level of a game file: `node check-levels.mjs index.html`. `marble-maze-3d.js` is a reference copy of the module that `index.html` already contains inline (do not load or edit it).

Add one new garden (level) to this game through its documented extension points only (do not edit the module or the game
script above the ADDONS SLOT): a level with a name of your own, at least one gem, and at least one moving platform that
glides left and right along a row across a gap of open sky at least three cells wide, which the marble must ride to reach a
gem or the goal (with the platform removed there must be no way through). It must pass the module's own level check
(`GameDNA_MarbleMaze3D.check(def).ok` is true: it runs the autoplay route on the real physics; or `node check-levels.mjs
index.html`), and with `?auto=1` the computer plays it as the sixth garden. Keep `?auto=1` (the computer still plays every
garden to the end card), `?t=&freeze=1`, `?level=`, every key, the drag stick and touch working.

Every new name is original (no real game, character, place or brand names).

## Rules

1. **Extension points only:** register everything in the ADDONS SLOT `<script>` of `index.html` with the calls the README describes. Never edit the module script block or the game script; outside the ADDONS SLOT the file is unchanged. Do not edit `three.min.js`.
2. **Data, not hacks:** the level is plain data in the README's format. No `Math.random`, clock or DOM in it.
3. **Keep everything working:** `?auto=1` (the computer plays every garden to the end card), `?t=<ms>&freeze=1`, `?level=`, every key, the drag stick and touch; the new level must pass the module's own check.

## Self-check without a browser

- `node check-levels.mjs index.html`: every level `ok`, yours marked `(new)` with `rides 1` or more.
- `node --check` your ADDONS SLOT script (copy it to a temp .js). Diff `index.html` against the original: only the ADDONS SLOT changed.
- Say how a player can see the new garden (`?level=6`).
