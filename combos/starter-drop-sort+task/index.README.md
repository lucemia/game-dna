# P-02 starter: Sort Rush (falling-item sort, interactive ad mini-game)

`index.html` is a complete portrait mini-game of the kind seen as a playable ad hook. Items fall in lanes toward a row of bins; swipe or tap to send each one into the right bin. Right bins bounce and score with a streak multiplier, wrong bins buzz and spit the item back out (three wrong sorts end the round), and streaks speed the fall up. A round lasts 40 s, then a score card with 0-3 stars and an instant "Play again". It ships **three skins as data**: Market Morning (neutral default: fruit, veggies, bakery), Pipfizz Juice Stand (an invented juice brand: citrus, berry, tropical) and Loopkin Recycling Drive (an invented recycling drive: paper, plastic, glass, metal). Switching skins changes only data and art; the game code is the same. The UI is in English. The field is always 360 x 640 logical px: a wide screen gets a "how to play" card and a sort guide beside it, a phone held upright gets a brand strip above and a hint strip below.

It is the system element of a basket. Build your game from this file and plug addons and new content into the extension points below rather than editing the round itself. Beside it: `skins.js` (the three skins) and `art/<skin>-art.js` (their pictures as data URIs; generated for this element, original).

## Run

| URL / key | Effect |
|---|---|
| `?auto=1` | the ad demo plays: one funny wrong sort, then perfect play to three stars; the card shows 6 s, then the title and the next run |
| `?t=<ms>&freeze=1` | fast-forward the deterministic 60 Hz simulation (autoplay on unless `&auto=0`), draw one frame; `window.__frozen` is then true and `<html data-state>` holds `GAME.state()` |
| `?skin=market` / `juice` / `recycle`, `?seed=n`, `?speed=0.25..4`, `?reduced=1`, `?roundSec=`, `?strikes=`, `?fall=` | skin, run seed (default 7), playback speed, no shake, rules (testing) |
| Left / Right (A / D) | move the glowing item one lane |
| Down / Space (S) | drop it into the bin below |
| 1-4 | throw it into that bin |
| swipe left / right, swipe down, tap a bin, tap a lane | the same on touch or with a mouse |
| Z / Enter | start (title), play again (card) |
| K or the chips on the title | change the skin |
| Esc / X | pause (on the card: back to the title) |
| P | toggle autoplay (any game key or a touch takes over) |
| M | mute |

Under `?auto=1` (seed 7) the run starts at 1.5 s, SORT! at 3.0 s, the wrong sort (the second item, a "Nope!") at about 5.7 s, "Faster!" at about 10 s, time is up at about 43 s and the card shows from about 43.7 s (a win, 3 stars, 14900).

## Structure

Script blocks, in order: `skins.js`, `art/*-art.js` (`<script src>`); `GameDNA_DropSort` (`module/drop-sort.js`, verbatim); the game (defines `window.GAME`, boots on `DOMContentLoaded` once the pictures are decoded); the **ADDONS SLOT**.

| # | Section | What is there |
|---|---|---|
| 1 | Config and content | URL flags, `PARAMS`, `CARD_HOLD_AUTO`, `TITLE_HOLD_AUTO`, the skin order |
| 2 | Game object | `game` (= `window.GAME`): the public surface and extension points |
| 3 | Run setup | `activeSkin()` (the chosen skin plus your categories and items), `makeInstance()` (one `GameDNA_DropSort.create(...)` per run), `newRun()`, `endRun()` |
| 4 | Hit site | `hitSite(ev)`: the sounds and the shake on a wrong sort, then the addons' `onSort` / `onHit` |
| 5 | Scenes | title (an attract round plays behind the title card), play (the round and its card); `sceneKey()`, `sceneAuto()`, `pointerScene()` |
| 6 | Main tick | `tick()`: key queue through the addons' `onKey` -> scene keys -> pointer -> `V.update()` -> addons' `update` |
| 7 | Drawing | `render()`: backdrop + side cards; inside the field clip: `V.drawWorld` -> `draw(g, 'fx')` -> `V.drawFieldUI` -> hint -> `V.drawCard` -> pause; then `draw(g, 'overlay')` -> `drawUI(g)` |
| 8 | Input | key map, pointer -> logical px, a tiny synth (starts after the first gesture) |
| 9 | Boot | `fit()` (layout), image loading, `maybeBoot()` (waits for `GAME.holdBoot()` releases): `?t` fast-forward or the main loop; `GAME.step(n)`, `GAME.render()`, `GAME.press(key)`; `window.__state()` |

`V.update()` runs on every tick of a run. Never gate it on a menu or an animation (pause with `GAME.pause(true)`, which passes 0).

## Extension points

**Where addons and content go: the ADDONS SLOT.** Paste each addon's module and its `GAME.addons.push(...)`, and every `GAME.addCategory` / `GAME.addItem`, into the marked `<script>` block (or put `<script src>` tags right above it). The slot runs after `window.GAME` exists and **before the game boots**, so they are there for the first run and every `?t=&freeze=1` frame.

```js
GAME.addons.push({
  name: 'my-addon',
  onSort(ev, game) {},             // every sort, right or wrong, on its frame (read-only, see 1); onHit gets the same ev
  onKey(key, game) { return false; },   // key = 'left' | 'right' | 'drop' | 'bin0'..'bin3' | 'ok' | 'back' | 'auto' | 'skin' | 'mute'; true consumes it
  update(game, info) {},           // every 60 Hz tick, every scene; info = {dt, frozen, paused, scene}
  draw(g, layer, game) {},         // 'fx' (play: after the world, before the HUD and the card; clipped to the field) or 'overlay' (after everything else, every scene)
  drawUI(g, game) {},              // top UI hook: after everything
  onRunStart(game) {}, onRunEnd(result, info, game) {}, onScene(scene, game) {}, onEvent(ev, game) {}
});
```

1. **Hit site.** The module scores the sort, then calls the starter's `hitSite`, which plays the sound, shakes on a wrong sort (`GAME.flags.builtinShake`) and forwards to the addons' `onSort(ev)` and `onHit(ev)`.
   - `ev = {kind: 'sort', id (item 'i<n>'), item, bin, want, correct, points, amount (= points, 0 when wrong), mult, streak, strike, x, y (FIELD px: the bin mouth), target ('bin-<binId>'), how}`. Convert with `GAME.anchor(ev.target)` (canvas logical px) or add `GAME.fieldRect().x / .y`.
   - **Read-only.** Change outcomes through content and rules.
   - Built-in feedback: the bin bounce and sparkles, `+points` / "Nope!" pops over the bin (`GAME.flags.builtinPops`; set it false when an addon shows numbers), the red X (module); the shake and sounds (starter: `GAME.flags.builtinShake`, `builtinSound`). There are no other damage numbers.
   - Helpers: `GAME.shake(px)`, `GAME.flash(color, frames, alpha = 0.3)` (both skipped under `?reduced=1`), `GAME.hitStopMs(ms)` / `GAME.hitStop(frames)` (freezes the round; it only delays it).
2. **Draw-effects slot.** `draw(g, 'fx', game)` runs on the logical canvas (already scaled to the backing store; NOT translated: use `GAME.anchor` / `GAME.fieldRect()`), clipped to the field, during a run, after the world (backdrop, bins, items, particles) and before the HUD, pops, banners and the card. `draw(g, 'overlay', game)` runs after everything in every scene.
3. **UI rects: `GAME.uiRects()`.** `[{name, x, y, w, h}]` in logical px of the last frame: the HUD's `score`, `timer`, `chances`; when shown `toast`, `banner`, `card`, `button`, `hint`; the side cards `sideLeft` / `sideRight` (wide screens) or `topStrip` / `bottomStrip` (phones); the title's `title` and `skin-<id>` chips. `GAME.fieldRect()` is the field (it moves with the window: read it every frame).
4. **Anchor: `GAME.anchor(id)`** -> `{x, y, cy, top, left, w, h, footY, dead}` in logical px where it is drawn this frame: an item `'i<n>'` (from `ev.id`) or a bin `'bin-<id>'` (from `ev.target`). `GAME.unitRects()` lists the falling items and the bins with their ids.
5. **Input chain.** Keys are queued; each tick every key goes to the addons' `onKey` in array order; the first that returns `true` consumes it. Otherwise `auto` toggles autoplay, any other game key during autoplay hands control to the player, then the scene handles it. Pointer events go to `GAME.V.pointer` in field px (title chips, the card button and pause are handled by the starter).
6. **Autoplay.** `GAME.autoplay.on` (`?auto=1`, P). `?auto=1` runs the ad demo (`setAuto('demo')`); P mid-round switches to `'perfect'`. Addons must not consume game keys during autoplay unless they mean to.
7. **World clock.** `GAME.clock = {frame, runFrame, paused}`. `GAME.pause(true)` stops the round; addons' `update(game, info)` runs every tick, `info.dt` = 16.67 ms or 0 while paused or in hit-stop.
8. **Run events.** `onRunStart` after `start()`; `onEvent(ev)` for every module event (`start`, `go`, `spawn`, `move`, `drop`, `sort`, `strike`, `speed`, `timeup`, `strikeout`, `end`); `onRunEnd(result, info)` once per round (`'win'` | `'lose'`, `info.score`, `info.stars`).
9. **Content.** In the ADDONS SLOT:
   - `GAME.addCategory(bin, items)`: a new bin and its items, added to whichever skin is played (a skin has at most 4 bins: Market Morning and Pipfizz have room for one more, Loopkin is full). `bin = {id, label (<= 12 chars), color, art?, plate?, mouth?}`; each item `{id, name, color, art?, draw?(ctx, size)}` (`bin` is filled in). Without pictures the bin is a painted crate in `color` with its label, and an item is drawn by your `draw(ctx, size)` (paint around 0, 0 within `size`, a cream sticker edge looks native) or as a coloured sticker disc with its initial.
   - `GAME.addItem({id, name, bin, color, draw?})`: one more item for an existing bin.
   - Skins are plain data in `skins.js` (format in `../module/README.md` "Content is data"); a new skin is a new object there plus its pictures.
   - `GAME.shipped = {bins, items, skins}` lists the ids this file ships with. `GAME.skin()` is the skin this run uses (with your additions); `GAME.V.lib` is what the live round uses.
   - Check new content headless: `GameDNA_DropSort.checkContent({skin: GAME.skin()})` in the console, or `node checks/content.mjs --content my-skin.json` in the element folder.
   - If something loads asynchronously, take `const release = GAME.holdBoot()` in the slot and call `release()` when ready.

`GAME.V` (the module instance of the run, API in `../module/README.md`), `GAME.scene` (`title` / `play`), `GAME.results` (`'w'` / `'l'` per round), `GAME.layout`, `GAME.state()` are readable.

## Adding a category

```js
GAME.addCategory({ id: 'dairy', label: 'Dairy', color: '#7fb3d8' }, [
  { id: 'cheese', name: 'Cheese', color: '#f2c94c', draw(ctx, size) { /* paint a wedge around 0, 0 */ } },
  { id: 'milk', name: 'Milk', color: '#e8f1fb' }
]);
```

With Market Morning the round then has four lanes (items 56 px instead of 64); the perfect autoplayer still sorts everything, and `checks/content.mjs` passes the skin.

## Adding damage numbers (e.g. C-11 damage-pop)

```js
const dp = GameDNA_DamagePop.create({ bounds: () => GAME.fieldRect(), getAnchor: id => GAME.anchor(id), getObstacles: () => GAME.uiRects() });
GAME.flags.builtinPops = false;   // the module's own '+100' / 'Nope!' pops off: yours replace them
GAME.addons.push({ name: 'damage-pop',
  onSort(ev) { if (ev.correct) dp.spawn(ev.target, ev.points, ev.mult > 1 ? 'crit' : 'damage'); else dp.spawn(ev.target, 0, 'miss'); },
  update(game, info) { dp.update(info.dt); }, draw(g, layer) { if (layer === 'fx') dp.draw(g); }, onRunStart() { dp.clear(); } });
```

Sorts come about once a second: no merge is needed. Hit-stop requests from an addon delay the round's clock (the timer pauses too), so keep them short (<= 60 ms).
