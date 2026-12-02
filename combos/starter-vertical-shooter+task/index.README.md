# A-19 starter: Copper Gale (vertical scrolling shooter)

`index.html` is a complete single-file vertical shooter. You fly a white-and-teal fighter up over farmland, a river, a forest and the coast: three waves of enemy craft fly in as formations (lines of darts, swooping hornets, a fan, snaking columns, heavy gunships, supply pods that drop power capsules), then a WARNING and Stormkeel, a three-phase flying fortress. Hold fire, collect P capsules for three power levels, and bomb when the screen fills: every enemy bullet turns into a coin flying into your ship. Clear the stage (STAGE CLEAR) or lose your three ships (GAME OVER); the results panel counts up score, foes downed, coins, bombs used and ships left. Everything is drawn in code; the UI is in English. The field is always 360 x 640 logical px: landscape screens get panels left and right, a phone held upright gets strips above and below (with a bomb button), so the game is the same at every size.

It is the system element of a basket. Build your game from this file and plug addons and new content into the extension points below rather than editing the stage itself. It needs `bullet-patterns.js` (the A-08 module) beside it: every enemy bullet is A-08's.

## Run

| URL / key | Effect |
|---|---|
| `?auto=1` | the computer plays (it dodges along each move's path, fires, bombs when cornered) |
| `?t=<ms>&freeze=1` | fast-forward the deterministic 60 Hz simulation (autoplay on unless `&auto=0`), draw one frame; `window.__frozen` is then true and `<html data-state>` holds `GAME.state()` |
| `?seed=n`, `?speed=0.25..4`, `?reduced=1`, `?lives=`, `?bombs=`, `?power=`, `?bulletSpeed=`, `?density=` | run seed (default 7), playback speed, no shake / flash, rules (testing) |
| arrows / WASD | fly; **Shift** slow focus (shows the hit circle) |
| Z / Space / Enter (hold) | fire; Z also starts (title) and continues (results) |
| X | bomb |
| drag on the canvas (phones) | the ship follows the finger and fires while touching; tap the round button to bomb |
| Esc | pause |
| P | toggle autoplay (any other game key or a touch takes over from autoplay) |

Under `?auto=1` (seed 7) the stage is cleared with no ship lost; the boss falls at about 101 s after load, STAGE CLEAR shows from about 102.5 s, the results panel from about 106.5 s, and autoplay returns to the title 9 s later.

## Structure

Script blocks, in order:

1. `bullet-patterns.js` (`<script src>`): `GameDNA_Bullets`, the A-08 module, verbatim.
2. `GameDNA_VerticalShooter`: `module/vertical-shooter.js`, verbatim. It owns the stage, the ship, the enemies, the boss, scenery, effects and the HUD.
3. The game. It defines `window.GAME` and boots on `DOMContentLoaded`.
4. **ADDONS SLOT**: an empty, marked block where addons and new content go.

The game script has numbered sections (search for the `=== n.` banners):

| # | Section | What is there |
|---|---|---|
| 1 | Config and content | URL flags, `PARAMS`, `RESULT_HOLD`, `HI_START` |
| 2 | Game object | `game` (= `window.GAME`): the public surface and extension points |
| 3 | Run setup | `makeInstance()` (one `GameDNA_VerticalShooter.create(...)` per run, with your enemies, waves and the stage order), `newRun()`, `endRun()` |
| 4 | Hit site | `hitSite(ev)`: the red flash when a ship is lost, a shake when the boss falls, then the addons' `onHit` |
| 5 | Scenes | title (scrolling scenery from an `idle` instance), play, victory, defeat; `sceneAuto()`, `sceneKey()` |
| 6 | Main tick | `tick()`: key queue through the addons' `onKey` -> scene keys -> pointer -> held keys to `V.setInput` -> `V.update()` -> addons' `update` |
| 7 | Drawing | `render()`: inside the field clip: `V.drawWorld` -> `draw(g, 'fx')` -> `V.drawFieldUI` -> flash -> title / results / pause; then `V.drawHUD` -> `draw(g, 'overlay')` -> `drawUI(g)` |
| 8 | Input | key queue (a 0 ms tap counts), `GAME.held`, pointer -> logical px |
| 9 | Boot | `fit()` (layout), `maybeBoot()` (waits for `GAME.holdBoot()` releases): `?t` fast-forward or the main loop; `GAME.step(n)`, `GAME.render()`, `GAME.press(key)`; `window.__state()` |

`V.update()` runs on every tick of a run. Never gate it on a menu or an animation (pause with `GAME.pause(true)`, which passes 0).

## Extension points

**Where addons and content go: the ADDONS SLOT.** Paste each addon's module and its `GAME.addons.push(...)`, and every `GAME.addEnemy / addWave`, into the marked `<script>` block (or put `<script src>` tags right above it). The slot runs after `window.GAME` exists and **before the game boots**, so addons and content are there for the first run and every `?t=&freeze=1` frame.

```js
GAME.addons.push({
  name: 'my-addon',
  onHit(ev, game) {},              // every HP change, on its frame (read-only, see 1)
  onKey(key, game) { return false; },   // key = 'left' | 'right' | 'up' | 'down' | 'ok' | 'bomb' | 'back' | 'auto' | 'focus'; true consumes it
  update(game, info) {},           // every 60 Hz tick, every scene; info = {dt, frozen, paused, scene}
  draw(g, layer, game) {},         // 'fx' (play: after the world and the bullets, before the field UI; clipped to the field) or 'overlay' (after the HUD, every scene)
  drawUI(g, game) {},              // top UI hook: after everything
  onRunStart(game) {}, onRunEnd(result, info, game) {}, onScene(scene, game) {},
  onEvent(ev, game) {}, onKill(ev, game) {}, onWave(ev, game) {}, onWaveClear(ev, game) {}, onBoss(ev, game) {}
});
```

1. **Hit site.** The module applies the damage, then calls `onHit`; the starter adds its feedback and forwards to the addons (`hitSite`, section 4).
   - `ev = {kind: 'damage', target ('hero' or an enemy id 'e<n>'), enemy (kind), source ('shot' | 'bomb' | 'bullet' | 'contact'), amount, hpBefore, hpAfter, killed, x, y (FIELD px, the craft's centre), boss}`. For the ship, HP is ships left. Convert with `GAME.anchor(ev.target)` (canvas logical px; a killed craft keeps answering with `dead: true`) or add `GAME.fieldRect().x / .y`.
   - **Read-only.** Change outcomes through content (enemies, waves).
   - Built-in feedback: the red flash on a lost ship (`GAME.flags.builtinFlash`), the shake on the boss's fall (`builtinShake`). The module has no damage numbers.
   - Helpers: `GAME.shake(px)`, `GAME.flash(color, frames, alpha = 0.3)` (both skipped under reduced motion), `GAME.hitStop(frames)` / `GAME.hitStopMs(ms)` (freezes the stage, bullets included; it only delays it).
2. **Draw-effects slot.** `draw(g, 'fx', game)` runs on the logical canvas (already scaled to the backing store; NOT translated: use `GAME.anchor` / `GAME.fieldRect()`), clipped to the field, during a run, after the world (ground, clouds, craft, shots, coins, explosions and the A-08 bullets) and before the field UI (pop-ups, boss bar, banners). `draw(g, 'overlay', game)` runs after the HUD in every scene.
3. **UI rects: `GAME.uiRects()`.** `[{name, x, y, w, h}]` in logical px of the last frame: the field's `bossBar` and `banner`, the HUD cards (`score`, `ships`, `bombs`, `power`, `wave`, `bossCard`, `controls`, or in strips `score`, `wave`, `status`, `power`, `bombButton`), plus the starter's `title`, `titlePanel`, `results`, `paused`. `GAME.fieldRect()` is the field (it moves with the window: read it, never hard-code it). Place things inside the field and outside these rects.
4. **Unit anchor: `GAME.anchor(id)`** -> `{x, y, cy, top, left, w, h, footY, dead}` in logical px where the craft is drawn this frame; the ship is `'hero'`, enemies are `'e<n>'` (`GAME.V.enemies()` lists them, field px). `GAME.unitRects()` lists the ship and every on-screen enemy's box with its `id`.
5. **Input chain.** Keys are queued; each tick every key goes to the addons' `onKey` in array order; the first that returns `true` consumes it. Otherwise `auto` toggles autoplay, any other key during autoplay (except Esc) hands control to the player, then the scene handles it. Flying and firing read **`GAME.held`** (`{ArrowLeft: true, z: true, ...}` by `KeyboardEvent.key`), maintained by keydown / keyup only. Pointer events go to `GAME.V.pointer` in field px (a tap on the HUD bomb button bombs).
6. **Autoplay.** `GAME.autoplay.on` (`?auto=1`, P). The module's autoplayer flies through the same input. Addons must not consume `ok` or `bomb` during autoplay unless they mean to.
7. **World clock.** `GAME.clock = {frame, runFrame, paused}`. `GAME.pause(true)` stops the run; addons' `update(game, info)` runs every tick, `info.dt` = 16.67 ms or 0 while paused.
8. **Run events.** `onRunStart` after `start()`; `onEvent(ev)` for every module event (`wave`, `spawn`, `kill`, `waveClear`, `warning`, `boss`, `bossPhase`, `bossDown`, `bomb`, `power`, `pickup`, `death`, `respawn`, `stageClear`, `won`, `lost`, ...); `onKill`, `onWave`, `onWaveClear`, `onBoss`; `onRunEnd(result, info)` once.
9. **Content.** In the ADDONS SLOT (or section 1):
   - `GAME.addEnemy(id, def)`: an enemy type (format in `../module/README.md` "Content is data"): `look` one of `dart hornet gunship pod` (with `tint: {body, trim, glow}` to make it look new) or your own `draw(ctx, {size})` that paints it nose UP around (0, 0) (it is cached and rotated to its heading); `hp`, `r`, `size`, `score`, `coins`, `drop`, `fireWhen`, and `fire` as A-08 pattern data.
   - `GAME.addWave(def, {after: 'w2'} | {before: 'w1'})`: a wave `{id, name, groups: [...]}`; without a place it goes after the last wave, before the boss.
   - The tables are readable as `GAME.enemies`, `GAME.waves` (your additions), `GAME.stage()` (the order this run uses), `GAME.V.lib` (everything live). `GAME.shipped = {enemies, waves}` lists the ids this file ships with.
   - Check new content headless before you ship it: `node checks/content.mjs --content my.json` in the element folder (or call `GameDNA_VerticalShooter.checkContent({enemies, waves, stage})` in the console).
   - If something loads asynchronously, take `const release = GAME.holdBoot()` in the slot and call `release()` when ready.

`GAME.V` (the module instance, API in `../module/README.md`), `GAME.scene` (`title` / `play` / `victory` / `defeat`), `GAME.results`, `GAME.layout`, `GAME.state()` are readable.

## Adding damage numbers (e.g. C-11 damage-pop)

```js
const dp = GameDNA_DamagePop.create({ bounds: () => GAME.fieldRect(),
  getAnchor: id => GAME.anchor(id),                                  // canvas logical px where the craft is drawn now
  getObstacles: () => GAME.uiRects() });                              // never the HUD, the boss bar or a banner
GAME.addons.push({ name: 'damage-pop',
  onHit(ev) { if (ev.target === 'hero' || ev.amount <= 0) return; dp.spawn(ev.target, Math.max(1, Math.round(ev.amount)), ev.source === 'bomb' ? 'crit' : 'damage'); },
  update(game, info) { dp.update(info.dt); }, draw(g, layer) { if (layer === 'fx') dp.draw(g); }, onRunStart() { dp.clear(); } });
```

Bolts hit 12-14 times a second at power 3: keep the addon's merge on (hits on one craft within a short window roll into one number), or show only kills and boss hits.

## Adding an enemy and a wave

```js
GAME.addEnemy('lancer', { name: 'Lancer', look: 'dart', tint: { body: '#3a7bd5', trim: '#ffe066' }, hp: 7, r: 13, size: 34, score: 250, coins: 2, fireWhen: 'hold',
  fire: [{ pattern: { shape: 'fan', count: 5, spread: 50, speed: 120, aim: true, kind: 'rice', size: 4.5 }, every: 1800, first: 700, jitter: 400, color: 'azure' }] });
GAME.addWave({ id: 'w4', name: 'Wave 4', groups: [
  { at: 0, enemy: 'lancer', formation: 'line', n: 4, y: 120, spacing: 70, hold: 3500 },
  { at: 3000, enemy: 'lancer', formation: 'swoop', n: 5, side: 'right', drop: 'power' }] });   // after Wave 3, before the boss
```

With seed 7 Wave 4 then starts at about 52 s and the boss arrives about 10 s later; `checks/content.mjs` passes this content (clear rate 1.0, flawless 0.95).
