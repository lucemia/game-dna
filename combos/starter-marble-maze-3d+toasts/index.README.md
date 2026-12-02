# N-07 starter: Skyward Marbles (tilting marble maze, 3D)

`index.html` is a complete single-file marble maze built on `module/marble-maze-3d.js` (pasted in unchanged) and three.js
0.149.0 (`three.min.js`, keep it next to `index.html`). Five floating gardens: tilt the board, roll the glass marble past holes
and open edges, take every gem to open the goal cup, ride plank platforms across the gaps. A title with the first garden
playing itself behind the logo, a card per garden, a clock with a par time, a clear card with three stars (every gem, no
falls, under par), a pause menu and an end card with every garden's time. Everything is procedural; English UI.

Build your game from this file and plug addons and new levels into the extension points below rather than editing the
module or the game script.

## Run

| URL / key | Effect |
|---|---|
| `?auto=1` | autoplay: the module's route plays every garden to the end card (about 140 s of game time); the title again 10 s later |
| `?t=<ms>&freeze=1` | fast-forward the deterministic 60 Hz simulation (autoplay on unless `&auto=0`), render one frame, `window.__frozen = true` |
| `?level=<n or id>` | start at garden n (1-based) or the level with that id, on its card |
| `?shadows=soft\|hard\|off`, `?dpr=1..3`, `?touch=1`, `?<param>=` (any module param, e.g. `?maxTilt=14`) | |
| Arrows / WASD | tilt the board (the marble rolls that way) |
| drag (mouse or touch) | tilt: a ring shows the stick |
| MOTION (phones) | tilt the phone to tilt the board |
| Enter / Space / Z, tap | start, go, next |
| R | restart the garden |
| Esc / X | pause menu (Resume, Restart level, Quit to title) |
| P | autoplay on / off (any tilt key or drag takes over) |

Without WebGL the page draws a readable message and never throws.

## Structure

Scripts in order: `three.min.js`, **`GameDNA_MarbleMaze3D`** (the module, verbatim), the game (`LEVELS` = the element's
`levels/levels.json`, then the game: defines `window.GAME`), the **ADDONS SLOT**, then `GAME.boot()`.

| # | Section | What is there |
|---|---|---|
| 1 | Config and content | `OPT` (URL flags), `TEXT`, `LEVEL_LIST` (the gardens, in order), `PARAMS` |
| 2 | Game object | `game` = `window.GAME`, `each(hook)`, `toast`, `addLevel`, `check` |
| 3 | World | the module instance `GAME.MZ`, `GAME.three`, `anchor`, `worldToScreen`, `level()`, `marble()` |
| 4 | Events and the level flow | module events -> addon hooks; `startLevel`, `restartLevel`, results and stars |
| 5 | Autoplay | `GAME.autoplay.decide` or the module's route |
| 6 | Input | keys, drag stick, device tilt, the input chain (`onKey`), pause menu |
| 7 | Main step | `step()` (60 Hz: keys, gates, phase timers, `MZ.step`, addons' `onStep`) |
| 8 | Drawing | `MZ.render()` (3D), then the 2D overlay: addon layer `world`, HUD (`MZ.drawHud`), cards, touch controls, toasts, pause, addon layers `hud`, `overlay` |
| 9 | Boot | `window.__state`, `window.__advance(ms)`, `GAME.boot()`, `GAME.shipped` |

Phases: `title (attract) -> intro (garden card; the marble waits) -> play -> clear (stars) -> intro (next) ... -> end -> title`.

## Extension points

**Where addons go: the ADDONS SLOT.** Put each addon module there (`<script src>` or pasted unchanged) and register it with
`GAME.addons.push({...})`. The slot runs after `window.GAME` and the 3D world exist and **before the game boots**, so addons
see every `?t=&freeze=1` frame. Every hook is optional:

```js
GAME.addons.push({
  name: 'my-addon',
  init(game) {},                        // once at boot
  gate(game) { return true; },          // first in every step; false = hold the world this step
  onKey(key, game) { return false; },   // 'up' 'down' 'left' 'right' 'ok' 'pause' 'restart' 'auto' | {tap, x, y} | {drag} | {motion}; true = consumed
  onStep(info, game) {},                // after each 60 Hz world step: {dt (s), t (ms), frame}
  update(info, game) {},                // every frame, every phase: {dt (ms, 0 while held), frozen, paused, t}
  draw(g, layer, game) {},              // 2D overlay context in CSS px; layer 'world' | 'hud' | 'overlay'
  onEvent(ev, game) {},                 // every module event (module README "Events")
  onLevelSetup(def, game) {},           // a level was built (the 3D board is new: add props to game.three.board here)
  onLevelStart(def, game) {}, onRestart(index, game) {},
  onGem(ev, game) {}, onGoalOpen(ev, game) {}, onCheckpoint(ev, game) {}, onFall(ev, game) {}, onRespawn(ev, game) {},
  onPlatform(ev, game) {},              // 'board' / 'alight'
  onBump(ev, game) {}, onGoal(ev, game) {}, onClear(result, game) {}, // result {id, name, ms, gems, total, falls, par, stars}
  onPhase(phase, game) {}, onNewGame(game) {}, onEnd({results, totalMs, stars}, game) {}
});
```

1. **New levels: `GAME.addLevel(def)`** appends a garden after the shipped ones (played under `?auto=1` too; `?level=6`
   opens the sixth). Format: module README "Levels are data" (text map, `movers`, `palette`, `par`). Check it first:
   `GameDNA_MarbleMaze3D.check(def).ok` must be true (addLevel logs the problems as a warning); `GAME.check(def)` is the same.
   In Node: `node checks/levels.mjs index.html` checks every level of the game file.
2. **3D scene: `GAME.three = {THREE, scene, camera, renderer, board}`** (null without WebGL). `board` is the tilting group:
   props added to it tilt with the board (board-local metres, floor at y = 0, cell (c, r) centre at `(c + 0.5 - W/2, r + 0.5 -
   H/2)`). Rebuilt per level: add props in `onLevelSetup`.
3. **The marble: `GAME.marble()`** -> `{x, y, z, vx, vz, mode ('roll' | 'fall' | 'spawn' | 'goal'), on ('floor' | 'mover' |
   'rim' | 'air')}` (read only; move it only through the stick). `GAME.MZ.sim` is the whole simulation state.
4. **Anchors (world -> screen): `GAME.anchor(id)`** with `'marble'`, `'goal'`, `'gem0'`.., a platform id -> `{x, y, w, h, cx,
   cy, footX, footY, depth, visible}` in CSS px; `GAME.worldToScreen(x, y, z)` (board-local) -> `{x, y, depth, visible}`.
5. **2D overlay and UI rects.** `draw(g, layer, game)`: `'world'` right after the 3D render, `'hud'` after the HUD, cards and
   toasts, `'overlay'` last. **`GAME.uiRects()`** -> `[{name, x, y, w, h}]` (level, gems, clock, par, tilt gauge, title / intro /
   clear / end cards, start and help pills, toasts, MOTION button, pause menu) as drawn this frame, also under `?t=`
   fast-forward: keep clear. `GAME.flags.builtinHud = false` hides the HUD and cards; `GAME.flags.builtinToasts = false` stops
   the starter's own toasts (gem n of m, goal open, checkpoint).
6. **Toasts: `GAME.toast(text, ms, color)`** (top centre, under the HUD).
7. **Input chain.** Keys are queued as `up down left right ok pause restart auto` (plus `{tap}`, `{drag}`, `{motion}`); each
   goes to the addons' `onKey` in order, first `true` consumes it. `GAME.held` is the held state; `GAME.virtualKey(key, down)`
   presses one; `GAME.press(key)` queues a tap.
8. **Autoplay.** `GAME.autoplay.on`, `GAME.setAuto(on)`. Replace the driver with `GAME.autoplay.decide = game => ({x, y}) |
   null` (null = the module's route); `GAME.MZ.autoInput()` is what the route would press.
9. **Clock and phases.** Fixed 60 Hz; `GAME.time` (ms), `GAME.frame`, `GAME.worldFrame`, `GAME.clock.paused`; `GAME.phase`,
   `GAME.MZ.sim.phase` (`ready play goal clear`), `GAME.levelIndex`; `GAME.startLevel(i)`, `GAME.restartLevel()`.
10. **Data.** `GAME.levels` (the list), `GAME.results` (per garden), `GAME.lastResult`, `GAME.params`. `GAME.shipped =
    {levels}` = the level ids the starter ships with (recorded before the ADDONS SLOT).
11. **State for checks: `window.__state()`** -> the module state (`{t, phase, level, marble, tilt, gems, falls, rides,
    movers, actors, ...}`) plus `gamePhase`, `levelIndex`, `levels`, `cleared`, `stars`, `totalMs`. `window.__advance(ms)`
    steps a frozen page and redraws (tests).

### Adding a level with a moving platform (reference)

```html
<script>
/* ADDONS SLOT */
GAME.addLevel({ id: 'lantern-lift', name: 'Lantern Lift', palette: 'frost', par: 45,
  map: ['#######__',
        '#S..*.#__',
        '#.o...#__',
        '###.###__',
        '___._____',
        '_________',
        '_________',
        '__.......',
        '__.*.o.G.',
        '__.......'],
  movers: [{ id: 'lift', path: [[3, 5], [3, 6]], size: [1, 1], period: 6, pause: 1.5 }] });
</script>
```

The dock cells are (3, 4) above the lift and (3, 7) below it; without the lift the lower garden cannot be reached, so the
check needs it. `GameDNA_MarbleMaze3D.check(...)` returns `ok: true` for it; with `?auto=1` the game now has six gardens.
