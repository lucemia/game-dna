# Add a meta-progression shrine (permanent unlocks between roads) to The Lantern Road starter

`index.html` is a complete card-battle game; build on it. `index.README.md` documents its extension points; `card-battle.README.md` documents the module inside it. Add the between-runs layer with `meta-progression.js` (one global, `GameDNA_MetaProgression`; API in `meta-progression.README.md`), **through the extension points only** (one `GAME.addons.push({...})` in the ADDONS SLOT):

1. **Currency "Glimmer"** (`currencyIcon: 'gem'`, theme `royal`), paid once per road with `meta.endRun(lines)` when the scene becomes 'victory' or 'defeat': 8 per foe defeated (count `onEvent` 'death' events of foes), 15 per stop cleared (`onBattleEnd` 'win'), 25 if the road is lit or 5 if not.
2. **A tree of exactly 6 nodes** (original names, `col` 0-3): a root +8 max HP (cost 25); a node that adds one `lantern-flare` to the starting deck (40, needs the root; effect `{startCard: 'lantern-flare'}`); +12 max HP (40, needs the root); a node that removes one `thorn-jab` from the starting deck (50, needs the card node; `{removeCard: 'thorn-jab'}`); an `earn: 0.25` node (60, needs both tier-1 nodes); +20 max HP (110, needs the earn node).
3. **Apply the bonuses at each road start, once**: the road starts when the scene changes from 'title' to 'road' (`onScene`; note: `newGame()` and `onNewGame` also run once at load, before the title, so do not start the run there). Then `const r = meta.beginRun(); if (r.fresh)`: `game.hero.maxHp += maxHp` (the hero was just reset to 64 by the new game) and `game.hero.hp = game.hero.maxHp`; push each `startCard` onto `game.deck`, remove one of each `removeCard`.
4. **The shrine**: X on the title and the victory / defeat screens opens it, and a tap on the entry badge (`onKey` receives taps as `{tap, x, y}`: pass them to `meta.pointer('down', x, y)`, true = consumed). While it is open every key and tap goes to the module and `onKey` returns true (except 'auto'). Show the badge (`meta.showEntry(true, {x: 12, y: 12})`) on those screens only. Under autoplay, open it once on the victory / defeat screen about 4 s after it appears, when `meta.summaryDone()`; its bot spends and closes it before the starter returns to the title (10 s). Close it when a road starts; `meta.hideSummary()` on the title.
5. `meta.update(1000 / 60)` in the `update` hook, `meta.draw(g)` in `drawUI`, `uiRects: () => GAME.uiRects()`, `autoplay: () => GAME.autoplay.on`, view 640x360.

Every new name is original (no real game, character, place or brand names).

## Rules

1. **Module verbatim** (`<script src="meta-progression.js">` in the slot, or pasted unchanged). Never edit `GameDNA_CardBattle`, `GameDNA_MetaProgression` or the game script; outside the ADDONS SLOT the file is unchanged.
2. **Bonuses once per road**: only when `r.fresh`, on the freshly reset hero and deck.
3. **Keep everything working:** `?auto=1` (it now also spends between roads and starts the next road with the bonuses), `?t=<ms>&freeze=1`, `?seed=`, `?speed=`, E, P, Z, X, drag and tap play.

## Checks

- `?auto=1`: the first road ends as before (THE ROAD IS LIT, seed 7), the summary counts up (7 x 8 + 4 x 15 + 25 = +141), the shrine opens and the bot buys, and the next road starts with 84 max HP and a Lantern Flare in the deck.
- X (or a tap on the badge) on the title opens the shrine; arrows + Z or taps buy; a sealed node lists its requirements; X closes; reload keeps the progress.

## Self-check without a browser

- `meta-progression.js` byte-identical; `node --check` your slot script; diff `index.html`: only the ADDONS SLOT changed.
- Grep `beginRun(`: once, on title -> road; `endRun(`: once, on victory / defeat. Walk road 2 by hand: root + bark owned -> 64 + 8 + 12 = 84.
