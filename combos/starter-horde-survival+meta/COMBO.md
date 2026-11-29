# Add a meta-progression camp (permanent unlocks between vigils) to The Long Vigil starter

`index.html` is a complete horde survival game; build on it. `index.README.md` documents its extension points; `horde-survival.README.md` documents the module inside it. Add the between-runs layer with `meta-progression.js` (one global, `GameDNA_MetaProgression`; API in `meta-progression.README.md`), **through the extension points only** (one `GAME.addons.push({...})` in the ADDONS SLOT):

1. **Currency "Embers"**, paid once per run in `onRunEnd(result, info)` with `meta.endRun(lines)`: `floor(info.kills x 0.05)` ("Foes felled"), 30 on a win or 10 on a loss, `info.level x 2` ("Level reached").
2. **A tree of exactly 6 nodes** (original names, `col` 0-3), as `nodes` data: a root +20 max HP (cost 20); +10 % move speed (35, needs the root); +30 % pickup reach (35, needs the root); start every run with the `blades` weapon (60, needs the speed node; effect `{startWeapon: 'blades'}`); an `earn: 0.25` node (60, needs speed AND reach); +40 max HP (120, needs the earn node).
3. **Apply the bonuses at each run start, once**: the starter reads `GAME.params` when it creates a run, so write them from `meta.bonuses()` as absolute values before every run (at load, on `onScene('title')` and when the camp closes): `GAME.params.heroHp = 120 + maxHp`, `GAME.params.heroSpeed = 100 x (1 + speed)`, `GAME.params.magnet = 70 x (1 + magnet)`. In `onRunStart(game)`: `const r = meta.beginRun(); if (r.fresh)` give each `r.bonus.startWeapon` with `game.H.giveWeapon(id)`.
4. **The camp**: X on the title and results screens opens it (`onKey` 'back' when the scene is not 'play'); while it is open every key goes to `meta.key(k)` and `onKey` returns true (except 'auto'). Show the entry badge (`meta.showEntry(true, {x: 12, y: <view height> - 34})`) outside a run. Under autoplay, open it once on the results screen about 4 s after the run ends, when `meta.summaryDone()`; its bot spends and closes it before the starter returns to the title (12 s). Close it and hide the badge when a run starts; `meta.hideSummary()` on the title.
5. `meta.update(1000 / 60)` in the `update` hook (note: this starter calls `update` with `(info, game)`; read `GAME` directly), `meta.draw(g)` in `drawUI`, `uiRects: () => GAME.uiRects()`, `autoplay: () => GAME.autoplay.on`. View: 640x360; a portrait canvas (taller than wide) is 360 wide and `360 x height / width` tall: pass it to `create` and `meta.setView()`.

Every new name is original (no real game, character, place or brand names).

## Rules

1. **Module verbatim** (`<script src="meta-progression.js">` in the slot, or pasted unchanged). Never edit `GameDNA_HordeSurvival`, `GameDNA_MetaProgression` or the game script; outside the ADDONS SLOT the file is unchanged.
2. **Bonuses once per run**: absolute values from `meta.bonuses()`, never `+=`; weapons only when `r.fresh`.
3. **Keep everything working:** `?auto=1` (it now also spends between runs and starts the next run with the bonuses), `?t=<ms>&freeze=1`, `?seed=`, `?speed=`, P, Z (start, back to the title), arrows / WASD, drag and card taps.

## Checks

- `?auto=1`: the first run ends as before (DAWN BREAKS at about 264 s), the summary counts up (52 + 30 + 26 = +108), the camp opens and the bot buys (root, speed, reach), and the second run starts with 140 max HP.
- X on the title opens the camp; arrows + Z buy; a sealed node lists its requirements; a short one reads NEED n MORE; X closes; reload keeps the progress.

## Self-check without a browser

- `meta-progression.js` byte-identical; `node --check` your slot script; diff `index.html`: only the ADDONS SLOT changed.
- Grep `beginRun(`: once, in `onRunStart`; `endRun(`: once, in `onRunEnd`. Walk run 2 by hand: owned root -> heroHp 140, not 160.
