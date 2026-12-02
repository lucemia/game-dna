# B-18 starter: The Lantern Vaults (block-push puzzle)

`index.html` is a complete single-file puzzle game on `GameDNA_BlockPush` (`../module/README.md`). Eight vaults: push every crate onto a rune plate and the vault lights (plates fire light columns, the wall lanterns catch). Undo as much as you like (Z; hold it to rewind move after move), restart (R), and see your moves against the fewest possible. A vault list with thumbnails, stars and locks, a pause menu, a clear card per vault and an end card. All art is drawn in code; the UI is in English. Logical px = CSS px of the canvas (devicePixelRatio-aware); the room is drawn at 16 px per tile and scaled by a whole number of device pixels.

It is the system element of a basket. Build your game from this file and plug addons and new content into the extension points below rather than editing the game script.

## Run

| URL / key | Effect |
|---|---|
| `?auto=1` | the bot solves every vault (the shortest solution from the level data; vaults 3 and 7 with a deliberate mistake and a held-undo rewind), the end card at about 76 s, the title again 10 s later |
| `?t=<ms>&freeze=1` | fast-forward the deterministic 60 Hz simulation (autoplay on unless `&auto=0`), draw one frame; `<html data-state>` holds `GAME.state()`, `window.__frozen` is true |
| `?level=<id>` | start in that vault; `?unlock=1` opens every vault in the list; `?walkMs=`, `?rewindMs=`, `?slideMs=`, `?restartMs=`, `?deadHints=`, `?showMin=`, `?botMistake=` override parameters |
| arrows / WASD | walk one tile, push the crate in front; hold to keep walking |
| Z / U / Backspace | undo the last move (the move plays backwards); hold to rewind, faster and faster; on menus and cards Z confirms |
| R | restart (a fast rewind to the start) |
| X / Esc | pause menu (Resume, Restart vault, Vault list, Title); back on the vault list |
| Enter / Space | confirm on menus and cards |
| P | autoplay on / off (any other key or tap takes over) |
| tap / swipe | a tap next to the hero steps or pushes, a tap further away walks there; a swipe moves one tile; the Undo and Restart buttons under the room; taps pick cards and menu rows |

## Structure

Three `<script>` blocks, in order:

1. `GameDNA_BlockPush`: `module/block-push-puzzle.js`, verbatim. It owns the rules, the undo / rewind, the solver, the bot, the room and the HUD.
2. The game. It defines `window.GAME` and boots on `DOMContentLoaded`. `LEVELS` (section 1) is `levels/levels.json` of the element, inlined: one text map per vault with its `min` and a shortest `solution`.
3. **ADDONS SLOT**: an empty, marked block where addons and new content go.

The game script has numbered sections (search for the `=== n.` banners):

| # | Section | What is there |
|---|---|---|
| 1 | Config and content | URL flags, `LEVELS` (the vaults, in order), `TILES` (the game's own tiles, empty: the module has wall, floor, plate, nothing), `PARAMS` |
| 2 | Game object | `game` (= `window.GAME`): the public surface and extension points, `GAME.ui` (window / row / glide / number) |
| 3 | Level instance, event site | `makeLevel()` (one `GameDNA_BlockPush.create(...)` per vault), `startLevel(i)`, `eventSite(ev)` |
| 4 | Scenes and windows | title -> select (vault list) -> play (pause menu) -> clear card -> ... -> end; `sceneAuto()` |
| 5 | Main tick | `tick()`: input chain -> scene autoplay -> `C.update()` -> addons' `update` |
| 6 | Drawing | `render()`: background -> room (`C.drawWorld`, then `draw(g, 'world')`, scaled) -> `draw(g, 'fx')` -> HUD -> `draw(g, 'hud')` -> windows -> `draw(g, 'overlay')` -> `drawUI(g)` |
| 7 | Input | key queue (a 0 ms tap counts), held directions and undo, taps and swipes, `GAME.held` |
| 8 | Boot | `boot()` after the ADDONS SLOT (waits for `GAME.holdBoot()` releases): `?t` fast-forward or the main loop; `GAME.step(n)`, `GAME.render()`, `GAME.press(key)`; `window.__state()` |

## Extension points

**Where addons and content go: the ADDONS SLOT.** Paste each addon's module and its `GAME.addons.push(...)`, and every `GAME.addLevel / addTile / setUI`, into the marked `<script>` block (or put `<script src>` tags right above it). The slot runs after `window.GAME` exists and **before the game boots**, so addons and content are there for the title, every vault and every `?t=&freeze=1` fast-forwarded frame.

```js
GAME.addons.push({
  name: 'my-addon',
  onEvent(ev, game) {},            // every module event (see 1), read-only
  onLevel(ev, game) {}, onMove(ev, game) {}, onPush(ev, game) {}, onBump(ev, game) {}, onUndo(ev, game) {}, onRestart(ev, game) {},
  onSolved(ev, game) {}, onDead(ev, game) {}, onEnter(ev, game) {}, onSlide(ev, game) {}, onTarget(ev, game) {},
  onKey(key, game) { return false; },   // 'up' | 'down' | 'left' | 'right' | 'undo' | 'restart' | 'ok' | 'back' | 'auto' | {tap, x, y} | {swipe} | {hold, on}; true consumes it
  update(game, info) {},           // every 60 Hz frame, every scene, also while frozen; info = {dt, frozen}
  draw(g, layer, game) {},         // 'world' (world px, 16 per tile, before scaling) | 'fx' (CSS px, over the room) | 'hud' (after the HUD) | 'overlay' (last)
  drawUI(g, game) {},              // top UI hook (CSS px), the end of EVERY render path
  onWindow(w, game) {},            // {id, open}: a window opened / closed this frame ('title', 'select', 'pause', 'clear', 'end')
  onScene(scene, game) {}, onNewGame(game) {}, onEnd(result, game) {}
});
```

1. **Event site.** Every module event passes `eventSite` (section 3): `onEvent`, then the named hook. Events: `level {id, name, w, h, crates, targets, min}`, `move` / `push {dir, from, to, crate, crateFrom, crateTo, slid, src}`, `bump {dir, into}`, `enter {who: 'hero' | 'crate', cell, tile}` (every tile entered, slides included), `slide`, `onTarget` / `offTarget {crate, cell}`, `undo {chain, src}`, `restart {steps}`, `dead {crates, why}`, `solved {moves, pushes, min, undos}`. Every event has `t`, `level`, `moves`; cells are `[x, y]`. **Read-only**: change a vault only through keys and the content calls.
2. **Windows, rows, highlights, numbers: `GAME.setUI({window, row, glide, number})`.** The starter draws every window through `GAME.ui.window(ctx, id, rect, drawFn, {selected, dim})`, each list row through `GAME.ui.row(ctx, id, k, drawFn, rowRect)`, each highlight at `GAME.ui.glide(key, rect)`, and the move counter and card numbers as `GAME.ui.number(key, value)`; by default they draw as is. A UI-motion addon replaces them (see below). `onWindow` tells when a window opens or closes.
3. **UI rects: `GAME.uiRects()`** `[{name, x, y, w, h}]` in CSS px, valid every frame and under `?t=` fast-forward: the HUD (`title`, `counts`, `undo`, `restart`, `rewind` and `hint` while shown) and the open windows (`title`, `select`, `pause`, `clear`, `end`). `GAME.fieldRect()` is the room area. `GAME.unitRects()` = the hero and each crate. Keep clear of them.
4. **Positions.** `GAME.anchor('hero' | 'crate0' | [cx, cy])` -> `{x, y, top, left, w, h, footY, world}` in CSS px (live: it follows the walk and the rewind); `GAME.cellRect(cx, cy)`, `GAME.worldToScreen(x, y)`, `GAME.view()` = `{w, h, scale, ox, oy}` (world px x scale + ox = CSS px).
5. **Input chain.** Keys, taps, swipes and holds are queued; each tick every one goes to the addons' `onKey` in order; the first that returns `true` consumes it. Otherwise `auto` toggles autoplay, any other key during autoplay hands control to the player, then the scene handles it (play: `GAME.C.key` / `setHeld` / `tapUI` / `tapCell`). `GAME.held` is maintained by keydown / keyup.
6. **Autoplay.** `GAME.autoplay.on` (`?auto=1`, P). The module's bot plays each vault's `solution` (or searches one for a vault without it) through the same key path. Addons must not consume directions or `undo` during autoplay.
7. **World clock.** `GAME.clock = {frame, paused, hitStop}`; `GAME.pause(true)` stops the room (moves, the rewind, the bot); `GAME.hitStop(frames)` freezes it for a few frames. Addons' `update(game, info)` runs every frame.
8. **Content**, in the ADDONS SLOT:
   - `GAME.addLevel({id, name, map: [rows], min, solution})`: one more vault after the shipped ones (map characters in `../module/README.md` "Levels and tiles are data"; `min` and `solution` are optional: the HUD then shows the minimum the solver finds and the bot searches its own). Check it first: `GAME.solve(def)` -> `{solvable, moves, path}` (crates must equal plates; nothing stuck at the start).
   - `GAME.addTile(id, {name, ch, solid, hero, crate, slide, target, color, draw(ctx, x, y, info)})`: a tile the maps can use by its `ch` (one character that is not `# . $ * @ + _ -` or a space). `slide: true` = whoever enters keeps moving until blocked; `color` = its floor colour; `draw` = its look over that floor (world px, deterministic: use `info.hash`, `info.t`, `info.same`).
   - The tables are readable as `GAME.levels`, `GAME.tiles`, `GAME.params`. `GAME.shipped` lists the level and tile ids this file ships with.

`GAME.C` (the module instance of the vault in play), `GAME.level`, `GAME.levelIndex`, `GAME.scene`, `GAME.progress` (best moves per vault), `GAME.results`, `GAME.lastEnd` and `GAME.state()` are readable.

## Adding UI motion (e.g. C-10 springy-ui)

```js
const ui = GameDNA_SpringyUI.create({ view: { x: 0, y: 0, w: GAME.view().w, h: GAME.view().h }, params: { open: 260, close: 140, bounce: 0.12 } });
GAME.setUI({
  window: (ctx, id, rect, fn, o) => ui.window(ctx, id, rect, fn, o),
  row: (ctx, id, k, fn, r) => ui.row(ctx, id, k, fn, r),
  glide: (key, rect) => ui.glide(key, rect),
  number: (key, v) => ui.count(key, v)
});
GAME.addons.push({ name: 'springy-ui',
  update(game, info) { ui.update(info.dt || 1000 / 60); },
  onWindow(w) { if (w.open) ui.open(w.id); else ui.close(w.id); },
  drawUI(g) { ui.draw(g); } });      // drawUI runs at the end of every render path
```

## Adding an ice tile and a vault that uses it

```js
GAME.addTile('ice', { name: 'Ice', ch: '~', slide: true, color: '#7aa8c8',
  draw: function (ctx, x, y, info) {                       // a glassy sheen and pale edges where the ice ends
    ctx.fillStyle = 'rgba(255,255,255,0.32)'; ctx.fillRect(x + 2, y + 3, 5, 1); ctx.fillRect(x + 9 + Math.floor(info.hash * 3), y + 10, 4, 1);
    ctx.fillStyle = 'rgba(220,245,255,0.55)'; if (!info.same.up) ctx.fillRect(x, y, 16, 1); if (!info.same.left) ctx.fillRect(x, y, 1, 16);
    ctx.fillStyle = 'rgba(30,60,110,0.35)'; if (!info.same.right) ctx.fillRect(x + 15, y + 1, 1, 14);
  } });
GAME.addLevel({ id: '9', name: 'Frost Hall', min: 13, solution: 'drrdruuulldlu',
  map: ['#########', '#.  ~~ .#', '# $~~~~ #', '#@ ~##~ #', '# $~~~~ #', '#   ~~  #', '#########'] });
```

Frost Hall is vault 9: crates pushed onto the ice slide to the far side; the solver finds 13 moves.
