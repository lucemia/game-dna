# P-01 starter: Lamplight Rescue (pull-the-pin rescue)

`index.html` is a complete single-file game on `GameDNA_PinRescue` (`../module/README.md`). A young lamplighter is stuck at
the bottom of a cut-away seaside lighthouse; brass pins hold back sand, water, lava, sunstones and bramble imps. Tap the pins
in the right order: the sunstones must reach her room and nothing may burn or bite her. Eight floors (`levels/levels.json`
of the element, inlined), a level strip, a sunstone meter, a retry button, win and fail cards with an instant retry, an
end card. Art: painted characters, props, backdrop and textures generated for this element (inlined as data URIs, the file
is self-contained, about 370 KB); materials, pins, effects and UI panels drawn in code. English UI.

It is the system element of a basket. Build your game from this file and plug addons and new content into the extension
points below rather than editing the game script.

## Run

| URL / key | Effect |
|---|---|
| `?auto=1` | autoplay: floor 1 plays its bait order (lava, a funny fail), retries at once and wins; every next floor is won with its solution; the end card at about 107 s, the title again 10 s later |
| `?t=<ms>&freeze=1` | fast-forward the deterministic 60 Hz simulation (autoplay on unless `&auto=0`), draw one frame; `window.__frozen` is true, `<html data-state>` holds the state |
| `?level=<id or n>`, `&automode=bait\|solve\|random`, `?unlock=1`, `?hints=off`, `?pullMs=`, `?hintMs=` | start on a floor; the autoplayer's mode; all floors open in the strip; hints; pin slide time; idle hint delay |
| tap / click a pin (rod or ring) | pull it |
| arrows / WASD, Z / Enter / Space | choose a pin (dashed ring), pull it; on a card: next floor or try again |
| R, the round button | retry the floor |
| X / Esc | pause window (Esc in the pause window: title) |
| P | autoplay on / off (any pull of yours turns it off) |
| the level strip | tap a floor you have reached |

## Structure

Four `<script>` blocks, in order:

1. `window.GameDNA_PinArt`: the painted art as data URIs (`art/pin-art.js`, made by `../src/make-art.py`).
2. `GameDNA_PinRescue`: `module/pin-rescue.js`, verbatim.
3. The game. It defines `window.GAME` and boots after the art has decoded and the page has loaded.
4. **ADDONS SLOT**: an empty, marked block where addons and new content go.

The game script has numbered sections (search for `=== n.`): 1 config and content (`LEVELS`, `MATERIALS`, `PARAMS`, the
fail captions), 2 the game object, 3 the rescue instance and the event site, 4 scenes (title -> play -> win / fail card ->
next floor ... -> end), 5 the main tick, 6 drawing, 7 input, 8 boot.

## Extension points

**Where addons and content go: the ADDONS SLOT.** Paste each addon's module and its `GAME.addons.push(...)`, and every
`GAME.addMaterial` / `GAME.addLevel`, into the marked `<script>` block (or `<script src>` tags right above it). The slot runs
after `window.GAME` exists and **before the game boots**, so addons and content are there for the title, every floor and
every `?t=&freeze=1` frame.

```js
GAME.addons.push({
  name: 'my-addon',
  onEvent(ev, game) {},          // every rescue event, read-only (see 1)
  onLevel(ev, game) {}, onPull(ev, game) {}, onPinOut(ev, game) {}, onReact(ev, game) {}, onCollect(ev, game) {},
  onFoeKill(ev, game) {}, onBite(ev, game) {}, onHeroHit(ev, game) {}, onLand(ev, game) {}, onWin(ev, game) {}, onFail(ev, game) {},
  onRetry(ev, game) {},
  onHit(hit, game) {},           // the impact site (see 2)
  onKey(key, game) { return false; },  // 'left' 'right' 'up' 'down' 'ok' 'retry' 'next' 'pause' 'back' 'auto' or {tap, x, y}; true consumes it
  update(game, info) {},         // every 60 Hz frame, every scene; info = {dt (16.67, or 0 while paused / hit-stop), frozen}
  draw(g, layer, game) {},       // 'world' (world px 256 x 400, inside the tower clip) | 'fx' (CSS px, over the tower) | 'hud' (after the built-in HUD) | 'overlay' (last)
  drawUI(g, game) {},            // top UI hook (CSS px), the end of every frame
  onWindow(w, game) {},          // {id, open}: 'title' | 'win' | 'fail' | 'pause' | 'end'
  onScene(scene, game) {}, onNewGame(game) {}, onEnd(result, game) {}
});
```

1. **Event site.** Every event of the module passes `eventSite` (section 3): built-in feedback (screen shake on a burn or a
   bite), `onEvent`, then the named hook (`onPull`, `onWin`, ...). Events (module README "Events"): `level`, `pull {pin, by}`,
   `pinOut`, `react {a, b, x, y, product}` (water + lava = stone), `collect {count, total, need}`, `foeKill {foe, by}`,
   `bite`, `heroHit {cause}`, `land`, `win {collected, need, pulls}`, `fail {cause: 'lava' | 'foe' | 'lost' | 'short'}`,
   `retry`. Each has `t` (ms of the floor) and `scene`. Read-only: change the floor only through pulls and the content calls.
2. **Impact site: `onHit(hit)`** when an imp burns or the hero is hit: `{kind: 'burn' | 'bite', target: 'imp0' | 'hero',
   from, x, y (CSS px, the top of the target), crit: false, t}`. Use it for damage numbers or sparks.
3. **UI rects: `GAME.uiRects()`** `[{name, x, y, w, h}]` CSS px, every frame: `strip` (the floor strip), `meter`, `retry`,
   `hint` (while a hint shows), `win` / `fail` (the card while shown), `pause`, `title`, `end`. `GAME.fieldRect()` is the
   tower area; `GAME.unitRects()` the hero and each living imp. Keep clear of them (cards stack over the tower).
4. **Positions.** `GAME.anchor('hero' | 'imp0' | <pin id>)` -> `{x, y, top, left, w, h, footY, world}` in CSS px, live;
   `GAME.worldToScreen(x, y)`, `GAME.screenToWorld(x, y)`, `GAME.view()` = `{w, h, dpr, field, portrait}`.
5. **Input chain.** Keys and taps are queued; each tick every one goes to the addons' `onKey` in order; the first that
   returns `true` consumes it; otherwise the game handles it. Never consume keys you do not need.
6. **Autoplay.** `GAME.autoplay = {on}` (`?auto=1`, P). The module's bot pulls with a visible hand; floor 1 fails once first.
7. **Clock.** One clock: the 60 Hz tick. `GAME.pause(on)`, `GAME.hitStop(frames)` (the floor stops), `GAME.shake(px,
   frames)` (visual only), `GAME.clock.frame`, `GAME.clock.ms` (floor time). Animate in `update`, never from a wall clock.
8. **Flags.** `GAME.flags.builtinCards` (win / fail cards), `builtinHint` (the hint row), `builtinHud` (meter and retry
   button): set one to false when an addon replaces it; the scenes, keys and timing stay.
9. **Content**, in the ADDONS SLOT (both are data; read when a floor starts):
   - `GAME.addMaterial(id, def)`: a material (module README "Materials": `kind`, `density`, `spread`, `every`, `kills`,
     `treasure`, `react`, `colors`, `look`). A reaction is written on either material: `react: {lava: {self: null, other:
     'stone'}}` on yours means "my cell is gone, the lava cell becomes stone".
   - `GAME.addLevel(def)`: a floor after the shipped ones (format: module README "Floors are data"), with its `solution`.
   - Check them: `GAME.check(def)` -> `{ok, problems, stats}` (every pin order is played with the game's materials);
     `GAME.solve(def)`. `GAME.levels`, `GAME.materials`, `GAME.params` are readable; `GAME.shipped` lists the floors,
     materials and pin types this file ships with.

`GAME.P` (the module instance of the floor in play), `GAME.scene`, `GAME.index`, `GAME.results`, `GAME.lastEnd` and
`GAME.state()` are readable; `window.__state()` adds `t` and `actors`.

## Adding a material and a floor that uses it

```js
GAME.addMaterial('bog', { name: 'Bog water', kind: 'liquid', density: 1.5, spread: 4, every: 2, look: 'liquid',
  colors: ['#6f9a3a', '#93bd52', '#4f7428'], react: { lava: { self: null, other: 'stone', fx: 'steam' } } });
GAME.addLevel({ id: 'bog', name: 'Bog Ladder', need: 0.5, hint: 'Bog water is slow, but it still cools lava.',
  walls: [[6, 2, 2, 96], [56, 2, 2, 96], [6, 2, 52, 2], [6, 96, 52, 2], [30, 4, 4, 30]],
  pins: [{ id: 'a', x: 8, y: 34, len: 22, axis: 'h', out: 'left' }, { id: 'b', x: 8, y: 70, len: 48, axis: 'h', out: 'right' },
         { id: 'c', x: 34, y: 34, len: 22, axis: 'h', out: 'right' }],
  fill: [{ mat: 'bog', rect: [8, 12, 22, 22] }, { mat: 'gold', rect: [35, 20, 20, 14] }, { mat: 'lava', rect: [8, 66, 48, 4] }],
  hero: { x: 31, y: 95 }, foes: [], solution: ['a', 'c', 'b'], bait: ['c', 'a', 'b'] });
```

Bog Ladder is floor 9: the green bog oozes onto the lava and cools it to stone, then the sunstones and the floor pin; the
autoplayer solves it and `GAME.check(...)` is ok (2 of 6 orders win). The same data is `../checks/task-bog.json`
(`node checks/levels.mjs checks/task-bog.json` proves it headless).
