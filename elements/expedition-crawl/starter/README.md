# A-25 starter: The Sunken Abbey (gothic expedition crawl)

`index.html` is a complete single-file gothic expedition crawl. In the hamlet at the abbey gate you buy torches, food and keys; then a party of four (Brannoc the Warden, Isolde the Duelist, Corvin the Lancer, Maelis the Hexbinder) walks right through the candle-lit corridors and rooms of the Sunken Abbey. At each room you choose a passage on the map, scout ahead or turn back; passages hide ambushes, traps (spot them and disarm, or walk into them) and curios (a glimmering seam, a wayside lantern, a locked supply cache that needs a key, a grave cairn that may wake its dead). Fights start where you stand: a side-view turn battle in speed order where every skill can only be used from certain ranks and only reaches certain enemy ranks (A-24), with shoves, hooks, lunges, swaps, stuns and corpses that hold their rank. The light drains as you walk (darker = more surprises and better loot), the party eats every few passages and starves without food. Topple the Stone Colossus in the sunken nave to win; lose the party and the expedition ends; leave from the entrance to retreat. Everything is in English; heroes are the L-10 cut-out characters, foes are painted sprites, the abbey and the HUD are drawn in code with the gothic skin.

It is the system element of a basket. Build your game from this file and plug addons and new content into the extension points below rather than editing the expedition itself. It needs `rank-positions.js` (the A-24 module) and the `art/` folder beside it.

## Run

| URL / key | Effect |
|---|---|
| `?auto=1` | the computer plays (buys the standard kit, scouts, picks the shortest path to the boss, lights torches, fights: each pick is shown for 0.75 s) |
| `?t=<ms>&freeze=1` | fast-forward the deterministic 60 Hz simulation (autoplay on unless `&auto=0`), draw one frame; `window.__frozen` is then true and `<html data-state>` holds `GAME.state()` |
| `?seed=n`, `?speed=0.25..4`, `?walkSpeed=`, `?lightPerSeg=`, `?torchLight=`, `?surprise=`, `?scout=`, `?flee=`, `?corpses=off` | run seed (default 7), playback speed, rules (testing) |
| hold arrows / A D | walk the passage (right) or turn back (left); in menus arrows move the selection |
| Z / Space / Enter | confirm (title, buy, embark, choose a path, pick a skill, confirm a target); in a room Z opens the path list |
| X / Backspace | back (target -> skill list; a prompt's last option) |
| 1-4, M, F | pick skill 1-4, Move (swap with the hero next to you), Flee |
| T | light a torch |
| Esc | pause |
| P | toggle autoplay (any other game key or a tap takes over) |
| tap / click | HUD buttons, path rows, targets; on phones hold the left or right half of the view (arrows shown) to walk |

Under `?auto=1` (seed 13) the party reaches the nave and the Stone Colossus falls at about 3 min 32 s (four survivors; judge autoMs 211800); the results panel appears about 4.5 s later and autoplay returns to the title 10 s after that.

## Structure

Script blocks, in order:

1. The gothic skin (`skins/skin-api.js` and `skins/gothic/gothic.js`, verbatim): windows, engraved capitals, bars, numerals.
2. `art/cutout-characters.js` (the L-10 module, verbatim) and `art/crawl-art.js` (the art as data URIs, made by `../src/make-art.py`).
3. `rank-positions.js` (`<script src>`): `GameDNA_RankPositions`, the A-24 module, verbatim.
4. `GameDNA_ExpeditionCrawl`: `module/expedition-crawl.js`, verbatim. It owns the dungeon, the walking, supplies, light, hunger, the battle, the autoplayer, the world drawing and the HUD.
5. The game. It defines `window.GAME` and boots on `DOMContentLoaded` (after the art loads).
6. **ADDONS SLOT**: an empty, marked block where addons and new content go.

The game script has numbered sections (search for the `=== n.` banners):

| # | Section | What is there |
|---|---|---|
| 1 | Config and content | URL flags, `PARAMS`, `RESULT_HOLD` |
| 2 | Game object | `game` (= `window.GAME`): the public surface, content helpers and extension points |
| 3 | Run setup | `makeInstance()` (one `GameDNA_ExpeditionCrawl.create(...)` per run, with your content and every hook wired to the addons), `newRun()`, `endRun()` |
| 4 | Hit site | `hitSite(ev)`: a red flash on a crit against the party, a shake when someone falls, then the addons' `onHit` |
| 5 | Scenes | title, town (provisions), play, results; `sceneAuto()`, `sceneKey()` |
| 6 | Main tick | `tick()`: key queue through the addons' `onKey` -> scene keys -> pointer -> held keys to `I.setHeld` -> `I.update()` -> addons' `update` |
| 7 | Drawing | `render()`: `I.drawWorld` -> `draw(g, 'fx')` -> `I.drawDark` (or the addons' `draw(g, 'dark')`) -> `I.drawWorldUI` -> `I.drawHUD` -> pause, touch arrows -> `draw(g, 'overlay')` -> `drawUI(g)` |
| 8 | Input | key queue (a 0 ms tap counts), `GAME.held`, pointer -> logical px |
| 9 | Boot | `fit()` (layout), `maybeBoot()` (waits for `GAME.holdBoot()` releases and the art): `?t` fast-forward or the main loop; `GAME.step(n)`, `GAME.render()`, `GAME.press(key)`; `window.__state()` |

`I.update()` runs on every tick of a run. Never gate it on a menu or an animation (pause with `GAME.pause(true)`, which passes 0).

## Layout: who owns which part of the screen

- The canvas is the window in logical (css) px. `GAME.layout` = `I.layout(W, H)`: on wide screens a 1280 x 720 stage (scaled) with the world VIEW on top (470 high) and the HUD below (250); on tall screens (phones) the view spans the width (1100 world px across) and the HUD stacks below it at a readable size. The game state never depends on the layout.
- **Bars under the feet, one slot per rank:** each unit's HP bar sits under its feet, never wider than the rank spacing; `GAME.barSlot(id)` = `{hp, extra}`: `extra` is the reserved second bar right under the HP bar (for a stress or morale bar). Four ranks stand side by side and their slots never overlap. A-24's rank numerals sit between the feet and the bars.
- **The darkness** (`drawDark`) is drawn over the world and under every bar, marker, banner and HUD panel: nothing readable is ever darkened.
- The turn strip and banners sit at the top of the view, above the tallest unit (the boss).

## Extension points

**Where addons and content go: the ADDONS SLOT.** Paste each addon's module and its `GAME.addons.push(...)`, and every `GAME.addSkill / addClass / addEnemy / addPack`, into the marked `<script>` block (or put `<script src>` tags right above it). The slot runs after `window.GAME` exists and **before the game boots**, so addons and content are there for the first run and every `?t=&freeze=1` frame.

```js
GAME.addons.push({
  name: 'my-addon',
  onHit(ev, game) {},                       // every HP change, on its frame (read-only, see 1)
  onKey(key, game) { return false; },       // key = 'left' | 'right' | 'up' | 'down' | 'ok' | 'back' | 'torch' | '1'..'4' | 'move' | 'flee' | 'auto' | 'pause'; true consumes it
  update(game, info) {},                    // every 60 Hz tick, every scene; info = {dt, frozen, paused, scene}
  draw(g, layer, game) {},                  // 'fx' (after the world, before the darkness), 'dark' (only when GAME.flags.builtinLight is false), 'overlay' (after the HUD)
  drawUI(g, game) {},                       // top UI hook: after everything
  drawBar(g, info, game) {},                // per living unit: info = {id, side, slot: {x, y, w, h} (the reserved bar under the HP bar), unit}
  drawPartyRow(g, info, game) {},           // per hero row in the HUD: info = {id, rect (the spare line under the HP bar), unit}
  chooseAction(action, unit, info) {},      // return a new action or nothing: {kind: 'skill', skill, target} | {kind: 'move', target} | {kind: 'pass', reason} | {kind: 'flee'}
  modSurprise(chance, info) {}, modLoot(mult, info) {}, modCrit(chance, info) {},   // return a new number or nothing
  onStep(info, game) {}, onLoot(info, game) {}, onBattleStart(info, game) {}, onBattleEnd(info, game) {}, onTurn(ev, game) {}, onAction(info, game) {},
  onRunStart(game) {}, onRunEnd(result, info, game) {}, onScene(scene, game) {}, onEvent(ev, game) {}, onKill(ev, game) {}
});
```

1. **Hit site.** The module applies the change, then calls `onHit`; the starter adds its feedback and forwards to the addons (`hitSite`, section 4).
   - `ev = {kind: 'damage' | 'heal' | 'miss', target ('h0'..'h3' heroes, 'f<n>' foes), side ('a' party, 'b' foes), source (attacker id, or 'trap' / 'hunger'), skill, amount, hpBefore, hpAfter, crit, killed, corpse}`.
   - **Read-only.** Change outcomes through content and the chains below.
   - Built-in feedback: hit numbers through the gothic skin (`GAME.flags.builtinNumbers`, set it to false in the slot when an addon draws numbers), a red flash on a crit against the party (`builtinFlash`), a shake when someone falls.
   - Helpers: `GAME.shake(px)`, `GAME.flash(color, frames, alpha = 0.3)`, `GAME.hitStop(frames)` / `GAME.hitStopMs(ms)` (it only delays).
2. **Draw-effects slot.** `draw(g, 'fx', game)` runs on the logical canvas after the world (scenery, curios, traps, units, effects) and before the darkness, the bars, the turn strip and the HUD. `draw(g, 'overlay', game)` runs after the HUD in every scene.
3. **UI rects: `GAME.uiRects()`.** `[{name, x, y, w, h}]` in logical px of the last frame: `turnStrip`, `banner`, `bar-<id>` (each unit's bar block), `party`, `actions`, `expedition`, plus the starter's `title`, `shop`, `results`, `paused`, `walk-left`, `walk-right`. `GAME.viewRect()` is the world view (it changes with the window: read it, never hard-code it).
4. **Unit anchor: `GAME.anchor(id)`** -> `{x, y, cy, footY, top, left, w, h, dead, side}` in logical px where the unit is drawn this frame. `GAME.unitRects()` lists every living unit's box with its `id`. `GAME.barSlot(id)` -> `{hp, extra}`.
5. **Input chain.** Keys are queued; each tick every key goes to the addons' `onKey` in array order; the first that returns `true` consumes it. Otherwise `auto` toggles autoplay, `pause` pauses, any other key during autoplay (except T) hands control to the player, then the scene handles it. Walking reads **`GAME.held`** (by `KeyboardEvent.key`). Taps go to `GAME.I.tap(x, y)` (HUD buttons, path rows, targets), then to the walk halves of the view.
6. **Autoplay.** `GAME.autoplay.on` (`?auto=1`, P). The module's autoplayer walks, chooses paths and fights through the same actions a player has; its battle picks are shown on the HUD for 0.75 s. Addons must not consume `ok` during autoplay unless they mean to.
7. **World clock.** `GAME.clock = {frame, runFrame, paused}`. `GAME.pause(true)` stops the run; addons' `update(game, info)` runs every tick, `info.dt` = 16.67 ms or 0 while paused or in hit-stop.
8. **Run events.** `onRunStart` after `start()`; `onEvent(ev)` for every module event (`start`, `choose`, `path`, `scout`, `room`, `trapSpotted`, `trap`, `disarm`, `curio`, `loot`, `torch`, `meal`, `starve`, `battleStart`, `round`, `turn`, `action`, `moves`, `swap`, `hp`, `miss`, `stun`, `guard`, `kill`, `heroDown`, `crumble`, `flee`, `battleEnd`, `end`, ...); `onTurn`, `onKill`, `onAction`, `onBattleStart`, `onBattleEnd`, `onStep` (every walking step: `{dx, inCorridor, light, segs}`), `onLoot`; `onRunEnd(result, info)` once. **Chains:** `chooseAction` (every action of both sides before it runs: an affliction may replace it; the module re-checks it with A-24 and turns an illegal one into a pass), `modSurprise`, `modLoot`, `modCrit` (light, quirks, curios).
9. **Content.** In the ADDONS SLOT (or section 1), merged over the module's built-in tables (format in `../module/README.md` "Content is data"):
   - `GAME.addSkill(id, def)`: `{name, icon, from: [ranks], hits: [ranks], ally, self, multi, dmg: [a, b], heal: [a, b], acc, crit, stun, push, pull, move, guard, anim}` (enemy skills add `w`, the AI weight).
   - `GAME.addClass(id, def, {replace: '<class id>', name})`: `{name, art: 'sword' | 'spear' | 'mage' | 'warden', h, hp, spd, dodge, prot, crit, skills: [four ids]}`; with `replace` the new class takes that hero's place in the party (or `GAME.setParty([{cls, name}, ...])`, rank 1 first).
   - `GAME.addEnemy(id, def)`: `{name, art: 'skeleton' | 'cultist' | 'imp' | 'wolf' | 'wisp', tint (a CSS colour), h, hover, hp, spd, dodge, prot, skills, gold}`.
   - `GAME.addPack(tier, [ids])` (tier 1, 2 or 'boss', rank 1 first) and `GAME.setPacks(tier, [[ids], ...])`; `GAME.addCurio(id, def)`, `GAME.addEvent(table, ev)`.
   - The merged tables: `GameDNA_ExpeditionCrawl.mergeContent(GAME.content)`; `GAME.shipped = {classes, enemies, skills, party}` lists the ids this file ships with.
   - Check new content headless before you ship it: `node checks/content.mjs --content my.json` in the element folder (or `GameDNA_ExpeditionCrawl.checkContent(GAME.content)` in the console).
   - If something loads asynchronously, take `const release = GAME.holdBoot()` in the slot and call `release()` when ready.

`GAME.I` (the module instance of the run, API in `../module/README.md`), `GAME.scene` (`title` / `town` / `play` / `results`), `GAME.results`, `GAME.layout`, `GAME.shop`, `GAME.state()` are readable.

## Adding damage numbers (e.g. C-11 damage-pop)

```js
GAME.flags.builtinNumbers = false;                                   // the starter's own numbers off
const dp = GameDNA_DamagePop.create({ bounds: () => GAME.viewRect(),
  getAnchor: id => GAME.anchor(id), getObstacles: () => GAME.uiRects().concat(GAME.unitRects()) });
GAME.addons.push({ name: 'damage-pop',
  onHit(ev) { if (ev.kind === 'miss') dp.spawn(ev.target, 'MISS', 'miss'); else if (ev.amount > 0) dp.spawn(ev.target, ev.amount, ev.kind === 'heal' ? 'heal' : ev.crit ? 'crit' : 'damage'); },
  update(game, info) { dp.update(info.dt); }, draw(g, layer) { if (layer === 'fx') dp.draw(g); }, onRunStart() { dp.clear(); } });
```

## Adding a class and an enemy

```js
GAME.addSkill('cleave', { name: 'Cleave', icon: 'sword', from: [1, 2], hits: [1, 2], multi: true, dmg: [3, 6], acc: 85, anim: 'attack' });
GAME.addSkill('bolt', { name: 'Crossbow Bolt', icon: 'spear', from: [2, 3, 4], hits: [1, 2, 3, 4], dmg: [4, 7], acc: 88, anim: 'attack' });
GAME.addSkill('brace', { name: 'Brace', icon: 'guard', from: [1, 2, 3, 4], self: true, guard: 1, anim: 'guard' });
GAME.addSkill('salve', { name: 'Salve', icon: 'mend', from: [3, 4], ally: true, hits: [1, 2, 3, 4], heal: [4, 7], anim: 'cast' });
GAME.addClass('ranger', { name: 'Ranger', art: 'spear', hp: 28, spd: 4, dodge: 10, prot: 0.05, skills: ['cleave', 'bolt', 'brace', 'salve'] }, { replace: 'lancer', name: 'Wren' });
GAME.addEnemy('drowned', { name: 'Drowned Monk', art: 'cultist', tint: 'rgba(40,90,110,0.9)', hp: 16, spd: 3, dodge: 6, prot: 0.1, skills: ['hexbolt', 'unction'], gold: 45 });
GAME.addPack(1, ['bones', 'drowned']);
GAME.setPacks('boss', [['colossus', 'drowned', 'wisp']]);
```

`checks/content.mjs` passes this content (the Ranger and the Drowned Monk appear; win and flawless rates stay in their bands).
