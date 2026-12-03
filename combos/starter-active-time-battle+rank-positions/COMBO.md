# Add rank positions & skill reach to the Ruin Skirmish starter

`index.html` is a complete game built on the active-time gauge battle element; build on it. `index.README.md` documents its extension points. Add:

- `rank-positions.js` (one global, `GameDNA_RankPositions`), API in `rank-positions.README.md`

## Rules

1. **Modules verbatim:** load each addon module with a `<script src>` (or pasted unchanged) in the ADDONS SLOT, before the code that uses it. Never edit a module or the starter's own systems; add code only through the extension points.
2. **Register each addon** as one object: push it onto `GAME.addons` in the ADDONS SLOT `<script>` of `index.html` (it runs before the battle boots, so addons see the first battle and every `?t=` frame; module `<script src>` tags go there too) (hooks: `beforeHit`, `onHit(ev, game)`, `onKey(key, game)`, `update(game, info)`, `draw(g, layer, game)`, `onBattleStart(game)`, `onBattleEnd(result, game)`).
3. **Turn off the starter's built-in equivalent** of each addon (check its README flags); otherwise both draw.
4. **Keep everything working:** `?auto=1`, `?t=<ms>&freeze=1`, `?mode=`, `?speed=`, `?status=`, `?seed=`, keys M (mode) and P (autoplay). Addons advance only in the `update` hook (never on real time), so `?t=` fast-forward shows them; consume no game key.
5. Keep the native resolution and integer scaling; anything new you draw or name is original (no real game, character, place or brand names).

## Rank positions & skill reach

Each side of a turn battle stands in one line of ranks 1 to 4, rank 1 at the front. Every skill says which ranks it can be used from and which ranks it reaches, shown as two rows of pips; a skill used from the wrong rank is greyed out and only targets in reach light up. Shoves, hooks, lunges and swaps slide fighters past each other, and when one falls the line closes up or the remains hold the rank. The game keeps its own damage and hit rules: the module only decides who may act, whom they may hit and where everyone stands. Skill rank sets are plain data with a headless checker.

**Parameters:** `ranks` = 4, `fallen` = close, `corpseActs` = 6, `slideMs` = 320, `plates` = always, `retarget` = nearest, `style` = auto.

**Wiring** (one addon object):

1. *Load:* with a `<script src>` (or pasted unchanged) in the ADDONS SLOT, before the code that uses it: `rank-positions.js`. Do not paste it into the game script.
2. *Rank data and the instance (ADDONS SLOT):* This add-on is the one exception to "add code only through the extension points": who may act and whom they may hit live in the starter's menu, autoplay, enemy chooser and resolve code, so it needs the small starter edits listed in the next steps (sections 3, 4, 6 and one line in 8). Keep everything else in the starter unchanged; the diff outside the ADDONS SLOT should be only those edits. Add `<script src="rank-positions.js"></script>` in the ADDONS SLOT, then one `<script>`: `SKILLS` with an entry per hero class Attack (`attack-knight: {use: '12', hits: '12', push: 1}`, `attack-rogue: {use: '123', hits: '12'}`, `attack-mage: {use: '12', hits: '1'}`), per spell (`flame: {use: '234', hits: '123'}`, `frost: {use: '234', hits: '1234'}`, `mend` and `quicken` with `side: 'ally'`), per enemy type (`enemy-brute`, `enemy-sentinel`, `enemy-imp`, `enemy-gshaman`, `enemy-bat`, `enemy-slime`: melee types `use: '12'`, casters and flyers reach further) and `step: 'shift'`. `GAME.skillOf(action)` maps an action `{cmd, spell, actor}` to a skill id (`magic` -> the spell, `enemy` -> `enemy-<look.type>`, `attack` -> `attack-<look.cls>`, `step`). `GAME.ranks = GameDNA_RankPositions.create({ranks: 4, skills: SKILLS, params: {ui: 1, style: 'pixel'}, isAlive: id => <that actor in GAME.B.all is not dead>, anchor: id => GAME.anchor(id), uiRects: () => GAME.uiRects()})`. Register an addon whose `onBattleStart` calls `GAME.ranks.line('party', ...)` and `line('foes', ...)` with the ids from the starter (party in roster order, enemies nearest the party first).
3. *Positions (starter, section 3):* In `newBattle()`, after `POS` is filled: save the slot points per side (`GAME.slots = {party: [...], enemy: [...]}` in rank order; enemies sorted by x, nearest the party first) and the rank order ids, and expose `GAME.POS = POS`. Every frame (addon `update`) copy `GAME.ranks.place(id, GAME.slots[side])` (rounded) into `GAME.POS[id]`, so anchors, sprites, effects and gauges move with the ranks.
4. *Commands and targets (starter, section 6):* Add `Step` to `CMDS` and `step: [34, 6]` to `DUR`; `confirm(3)` submits `{cmd: 'step', dir: rank > 1 ? -1 : 1}` and `startAction` skips `stageFx` for it. In `menuKey`, Attack and each spell open their target stage only with a legal list: `legal(id, action, side)` = living fighters of that side whose id is in `GAME.ranks.targets(id, GAME.skillOf(action))`; arrows cycle that list. `drawHud` greys Attack and spells that `GAME.ranks.usable(...)` refuses. `decide()` (autoplay) picks from the same legal lists and returns `{cmd: 3}` (Step) when nothing reaches; `chooseEnemyAction` uses `GAME.ranks.plan(id, [GAME.skillOf({cmd: 'enemy', actor: id})])` and returns `{cmd: 'step', dir}` when it says shift.
5. *Resolve (starter, section 4):* At the top of `resolveAction(a)`: a step calls `GAME.ranks.act(a.actor, 'step', a.dir)` and returns; otherwise `const r = GAME.ranks.act(a.actor, GAME.skillOf(a), a.target, {defer: true}); if (!r.ok) return;` set `a.target = r.target` (it may have been retargeted), run the original rules (moved into `resolveRules(a)`, unchanged: they call `applyHit`), then `GAME.ranks.commit(r)`.
6. *Clock and drawing:* The addon `update(game, info)` calls `GAME.ranks.update(info.dt)` (0 while frozen) and sets `GAME.ranks.aim(...)` from `GAME.menu` (target stage: the command and `m.tgt`; menu open: the hero only; else `aim(null)`). Draw: one line in `drawField()` after the contact shadows, `GAME.ranks.drawGround(g)`; the addon `draw(g, layer)` calls `GAME.ranks.draw(g)` on the `fx` layer.

**Common mistakes:**

- Enemies or autoplay still hit out of reach -> the enemy chooser or autoplay tactics still pick from every living fighter.
- Fighters do not move after a push -> the starter still draws from its fixed positions; copy `rp.place` into them every frame.
- A queued action hits a fighter that moved -> it is resolved by `rp.act` at the hit frame, which retargets the nearest legal fighter or refuses.

## Checks

- [Rank positions & skill reach] A knight at rank 1 shoves the front enemy back one rank; a fighter whose command is greyed cannot pick it; the autoplay ends battles with `rp.stats().illegal` 0.
- `?auto=1` still wins all waves, with the addons working on every relevant event; `?t=<ms>&freeze=1` shows them mid-game; no built-in duplicates; no console errors.

## Self-check without a browser

- Each module file is byte-identical to the one given: `rank-positions.js` sha256 `cc5f048dd1cacb08...`.
- `node --check` your addon script (copy an inline script to a temp .js). Outside the registration slot, the starter is unchanged (diff it).
- [Rank positions & skill reach] Trace one enemy turn: ATB queue -> `chooseEnemyAction` uses `rp.plan` -> `startAction` -> `resolveAction` calls `rp.act` -> `applyHit` for `r.hit` -> `rp.commit`.
- Trace one autoplay event from `GAME.applyHit` (an autoplay Attack and an enemy hit) through your addon hooks to the draw, and say which hooks you added.
