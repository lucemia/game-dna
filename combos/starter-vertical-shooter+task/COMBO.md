# Add one enemy type and one wave to the Copper Gale starter

`index.html` is a complete vertical scrolling shooter; build on it. `index.README.md` documents its extension points (read "Extension points", item 9 "Content", and "Adding an enemy and a wave"); `vertical-shooter.README.md` documents the module inside `index.html` and the exact enemy, wave and stage formats ("Content is data"). `bullet-patterns.js` fires every enemy bullet; your enemy's `fire` entries are its pattern data. Add, **through the extension points only**:

1. **A new enemy type** with an original name and id (not one already in the game or in the README examples): `look` one of `dart hornet gunship pod` with your own `tint` colours (or your own `draw(ctx, {size})` that paints it nose up around 0, 0), its own `hp`, `r`, `size`, `score`, and at least one `fire` entry with a bullet pattern of your choice.
2. **A new wave** with an original name and id that uses your enemy in at least two groups with different formations (`line`, `fan`, `swoop`, `column` or `single`), placed after Wave 1 and before the boss (`GAME.addWave(def, {after: 'w1'})` or later), so every run meets it.

Every new name is original (no real game, character, place or brand names).

## Rules

1. **Extension points only:** register both in the ADDONS SLOT `<script>` of `index.html` with `GAME.addEnemy(id, def)` and `GAME.addWave(def, where)`. Never edit `GameDNA_VerticalShooter` (the module script block), `bullet-patterns.js` or the game script; outside the ADDONS SLOT the file is unchanged.
2. **Data, not hacks:** plain objects in the README's formats. No `Math.random`, clock or DOM in them.
3. **Fair:** your wave must still be beatable: the stage keeps ending in STAGE CLEAR under `?auto=1`.
4. **Keep everything working:** `?auto=1`, `?t=<ms>&freeze=1`, `?seed=`, P (autoplay), Z, X, Shift, Esc, arrows / WASD, drag and the touch bomb button.

## Checks

- `?auto=1` still plays a whole stage to STAGE CLEAR with no console errors; your wave shows its own banner, your enemy flies in from outside the field in both formations, fires its pattern and can be shot down; the wave is cleared before the next wave or the boss.
- `GameDNA_VerticalShooter.checkContent({enemies: GAME.enemies, waves: GAME.waves, stage: GAME.stage()})` in the console returns `ok: true`.

## Self-check without a browser

- `node --check` your ADDONS SLOT script (copy it to a temp .js). Diff `index.html` against the original: only the ADDONS SLOT changed.
- Walk one group: its `at` (ms after the wave starts), its formation, how many craft, where they hold; how many power-1 volleys (2 damage when both centre bolts hit) your enemy takes.
- Say when a player meets your wave (after which wave, about how many seconds in).
