# G-12 starter: Fernbrook Green (mini golf with par holes)

`index.html` is a complete single-file mini golf game: nine holes on a garden course (Garden Gate, Hedge Bend, Bunker
Run, Tilted Green, Mill Lane, Bumper Garden, Lily Pond, Switchback, The Old Mill), par 24. Drag back from anywhere and
let go to putt; the dotted line shows where the ball really goes for its first bounce or two. Bank off the rails, read
the slopes, stay out of the sand and the pond (a splash costs a stroke), time the windmill. After each hole the score card
fills in a row; after the last one the final card shows the total. All art is drawn in code; the UI is in English.
Logical px = CSS px of the canvas (devicePixelRatio-aware); under 620 px wide a phone layout takes over and the hole is
turned upright.

It is the system element of a basket. Build your game from this file and plug addons and new content into the extension
points below rather than editing the round flow.

## Run

| URL / key | Effect |
|---|---|
| `?auto=1` | the shot search plays every hole (it aims through the same aim line and preview), about 96 s for the round (seed 7), then the final card; after 10 s the title again |
| `?t=<ms>&freeze=1` | fast-forward the deterministic 60 Hz simulation (autoplay on unless `&auto=0`), draw one frame; `<html data-state>` then holds `GAME.state()`, `window.__frozen` is true |
| `?seed=n`, `?hole=n` | effects seed; start the first round at hole n (testing). `?greenSpeed=`, `?bounce=`, `?millSpeed=`, `?preview=`, `?maxStrokes=`, `?holes=` override rules |
| drag (mouse or touch) | press anywhere on the course, pull back away from where you want the ball to go, let go to putt (a short drag cancels) |
| Left / Right, Up / Down, Z / Space / Enter, X | turn the aim, change the power (hold for smooth changes), putt, clear the power |
| C, P | the score card (also the canvas button), autoplay on / off (also the canvas button); any other game key or a drag takes over from autoplay |

## Structure

Three `<script>` blocks, in order:

1. `GameDNA_MiniGolf`: `module/mini-golf.js`, verbatim. It owns the physics, the shot search, the holes, the score card, the input and the drawing.
2. The game. It defines `window.GAME` and boots on `DOMContentLoaded`.
3. **ADDONS SLOT**: an empty, marked block where addons and new content go.

The game script has numbered sections (search for the `=== n.` banners):

| # | Section | What is there |
|---|---|---|
| 1 | Config and content | URL flags, `HOLES` (copies of `GameDNA_MiniGolf.COURSE`), `OBSTACLES` (types added to the built-ins), `PARAMS` |
| 2 | Game object | `game` (= `window.GAME`): the public surface and extension points |
| 3 | Round setup | `makeRound()` (one `GameDNA_MiniGolf.create(...)` per round), `newRound()`, `endRound()` |
| 4 | Hit site | `hitSite(ev)`: a small shake on hard bounces, then the addons' `onHit` |
| 5 | Scenes | title (hole 1 behind the title card), play, over (the module's final card); `sceneAuto()` |
| 6 | Main tick | `tick()`: input chain -> scene autoplay -> `C.update()` -> effects -> addons' `update` |
| 7 | Drawing | `render()`: `C.drawScene` -> `draw(g, 'fx')` -> flash -> `C.drawUI` (or the title) -> `draw(g, 'overlay')` -> `drawUI(g)` |
| 8 | Input | key queue (a 0 ms tap counts), held aim keys, pointers with ids, `GAME.held` |
| 9 | Boot | `boot()` after the ADDONS SLOT (waits for `GAME.holdBoot()` releases): `?t` fast-forward or the main loop; `GAME.step(n)`, `GAME.render()`, `GAME.press(key)` for tests; `window.__state()` |

`C.update()` runs on every tick of a round. Never gate it on a menu or an animation.

## Extension points

**Where addons and content go: the ADDONS SLOT.** Paste each addon's module and its `GAME.addons.push(...)`, and every
`GAME.addHole / addObstacle`, into the marked `<script>` block (or put `<script src>` tags right above it). The slot runs
after `window.GAME` exists and **before the game boots**, so addons and content are there for the title, the first hole
and every `?t=&freeze=1` fast-forwarded frame.

```js
GAME.addons.push({
  name: 'my-addon',
  onHit(ev, game) {},              // every bounce of the ball, on its frame (read-only, see 1)
  onKey(key, game) { return false; },   // key = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'card' | 'auto' | {tap, x, y}; true consumes it
  update(game, info) {},           // every 60 Hz frame, every scene, also while frozen; info = {dt, frozen, paused, hitStop}
  draw(g, layer, game) {},         // layer 'fx' (after the course, ball and module effects, before the HUD) or 'overlay' (after every panel, every scene)
  drawUI(g, game) {},              // top UI hook: after everything, every scene
  onEvent(ev, game) {}, onShot(ev, game) {},   // every module event / every putt
  onHoleStart(hole, game) {}, onHoleEnd(result, game) {},
  onRoundStart(game) {}, onRoundEnd(result, game) {}, onScene(scene, game) {}, onNewGame(game) {}
});
```

1. **Hit site.** Every bounce off a rail, a planter or an obstacle, on its frame: `ev = {kind: 'bump', target ('wall' |
   'block' | 'windmill-0' | 'bumper-0' | your obstacle's id), what ('wall' | 'obstacle'), x, y (the contact point, logical
   px), wx, wy (world units), nx, ny (surface normal), speed (units / s into the surface), power (0-1), seq}`. Rolling
   along a rail sends nothing. **Read-only**: the physics decides. Feedback helpers: `GAME.shake(px, frames)`,
   `GAME.flash(color, frames, alpha = 0.25)` (both skipped under reduced motion), `GAME.hitStop(frames)` /
   `GAME.hitStopMs(ms)` (freezes the course; it only delays it). Built-ins: the module's bump puffs
   (`GAME.flags.builtinBumps`), the starter's shake on hard bounces (`builtinShake`) and flash on a hole in one (`builtinFlash`).
   **An addon that draws its own impact effects sets `GAME.flags.builtinBumps = false`.**
2. **Draw-effects slot.** `draw(g, 'fx', game)` runs in logical px after `C.drawScene` (garden, course, obstacles, ball,
   the module's effects, the flag and aim line), inside the shake, before the HUD, banner and score card.
   `draw(g, 'overlay', game)` runs after every panel in every scene.
3. **UI rects: `GAME.uiRects()`.** `[{name, x, y, w, h}]` in logical px: `holePanel`, `scorePanel`, `help` (or `top` /
   `bottom` on phones), `cardButton`, `autoButton`, `banner` while a hole is introduced, `scorePop` (the score word over
   the cup), `card` while the score card shows, plus the title panel. `GAME.fieldRect()` is the course area (it changes
   with the window: read it, never hard-code it). Place things inside the course area and outside these rects.
4. **Anchors: `GAME.anchor('ball' | 'cup' | 'windmill-0' | 'bumper-0')`** (live) -> `{x, y, cy, left, top, w, h, footY,
   visible}`. `GAME.unitRects()` lists the ball, the cup with its flag and every obstacle with its `id`: the obstacles to avoid.
5. **Input chain.** Keys and pointer downs are queued; each tick every key (and every pointer-down as `{tap, x, y}`) goes
   to the addons' `onKey` in array order; the first that returns `true` consumes it. Otherwise `auto` toggles autoplay,
   any other game key or a drag on the course hands control to the player, then the round handles it (`GAME.C.key` /
   `GAME.C.pointer`; held arrows go to `GAME.C.hold`). **`GAME.held`** (`{ArrowLeft: true, ...}` by `KeyboardEvent.key`)
   is maintained by keydown / keyup only.
6. **Autoplay.** `GAME.autoplay.on` (`?auto=1`, P, the canvas button). The module's shot search plans each hole (a
   stored `solution` first when it still holes within par) and aims through the same aim line, power ring and preview,
   then putts. Addons must not consume `ok` during autoplay unless they mean to.
7. **World clock.** `GAME.clock = {frame, roundFrame, paused, stop}`. `GAME.pause(true)` freezes the round; `GAME.hitStop`
   freezes the next frames. Addons' `update(game, info)` runs every frame: `info.dt` = 16.67 ms, or 0 while frozen.
8. **Round events.** `onEvent(ev)` carries every module event: `holeStart`, `shot`, `bump`, `sand`, `water`, `penalty`,
   `rest`, `holed`, `holeEnd`, `card`, `roundEnd` (fields in `../module/README.md`); `onShot(ev)` each putt;
   `onHoleStart({hole, id, name, par})`, `onHoleEnd({hole, id, strokes, par, diff, word, holed, penalties})`,
   `onRoundStart`, `onRoundEnd({total, par, toPar, scores})`.
9. **Content.** In the ADDONS SLOT (or section 1):
   - `GAME.addHole(def, {at})`: one more hole (appended, or inserted at index `at`; the same `id` replaces). Format in
     `../module/README.md` "Holes are data". It gets its own row on the score card and joins the round.
   - `GAME.addObstacle(type, def)`: a new obstacle type (format in `../module/README.md` "Obstacle types"): its shapes
     are pure functions of the obstacle's data and the hole time, so the physics, the preview, autoplay and the shot
     search all handle it.
   - **`GAME.checkHole(indexOrDef)`** runs the shot search with this game's obstacle types: `{ok, problems, strokes, plan}`.
     Without a browser: `node checks/holes.mjs index.html` (the element's checker) checks every hole of this file.
   - The tables are readable as `GAME.course`, `GAME.obstacles`, `GAME.params`. `GAME.shipped` lists the hole ids and
     obstacle types this file ships with.

`GAME.C` (the module instance, API in `../module/README.md`), `GAME.scene` (`title` / `play` / `over`), `GAME.results`,
`GAME.lastEnd` and `GAME.state()` are readable.

## Adding impact sparks (e.g. E-02 hit-sparks)

```js
GAME.flags.builtinBumps = false;                                     // the module's own bump puffs off
const fx = GameDNA_HitSparks.create({ view: GAME.fieldRect(), seed: 1, params: { hitstop: 0, shake: 0 },
  getObstacles: () => GAME.unitRects(), uiRects: () => GAME.uiRects() });
GAME.addons.push({ name: 'hit-sparks',
  onHit(ev) { fx.hit(ev.x, ev.y, { dir: ev.nx >= 0 ? 1 : -1, crit: ev.power > 0.8, target: ev.target }); },
  update(game, info) { fx.update(info.dt); }, draw(g, layer) { if (layer === 'fx') fx.draw(g, 0, 0); }, onHoleStart() { fx.clear(); } });
```

## Adding a hole and an obstacle

```js
GAME.addObstacle('gate', {
  name: 'Sliding gate',
  // a timber bar that slides up and down across a gap; o = {x, y (middle of its track), len, travel, period (s)}
  moving: function (o, t, P) {
    var y = o.y + Math.sin(t / 60 * 2 * Math.PI / (o.period || 2.4)) * (o.travel || 50) / 2, h = (o.len || 34) / 2;
    return { segs: [[o.x, y - h, o.x, y + h, 3.5]], circles: [] };
  },
  bounce: 0.7,
  box: function (o) { var r = (o.travel || 50) / 2 + (o.len || 34) / 2; return { x: o.x - 6, y: o.y - r, w: 12, h: r * 2 }; },
  draw: function (ctx, o, t, info) {           // the track under the ball, in world units
    var r = (o.travel || 50) / 2 + (o.len || 34) / 2;
    ctx.fillStyle = 'rgba(20,40,14,0.35)'; ctx.fillRect(o.x - 3, o.y - r, 6, r * 2);
    ctx.fillStyle = '#7a7364'; ctx.fillRect(o.x - 2, o.y - r, 4, r * 2);
  },
  drawTop: function (ctx, o, t, info) {        // the bar over the ball, flashing when hit
    var y = o.y + Math.sin(t / 60 * 2 * Math.PI / (o.period || 2.4)) * (o.travel || 50) / 2, h = (o.len || 34) / 2;
    ctx.fillStyle = 'rgba(20,40,14,0.35)'; ctx.fillRect(o.x - 2.5, y - h + 2, 7, h * 2);
    ctx.fillStyle = info.hit < 10 ? '#ffe6a8' : '#b0713a'; ctx.fillRect(o.x - 3.5, y - h, 7, h * 2);
    ctx.fillStyle = 'rgba(255,230,180,0.8)'; ctx.fillRect(o.x - 3.5, y - h, 2, h * 2);
    ctx.strokeStyle = '#5a3519'; ctx.lineWidth = 0.8; ctx.strokeRect(o.x - 3.5, y - h, 7, h * 2);
  }
});
GAME.addHole({ id: 'gatehouse', name: 'Gatehouse', par: 3,
  outline: [[20, 40], [340, 40], [340, 180], [20, 180]],
  walls: [[[200, 40], [200, 92]], [[200, 128], [200, 180]]],
  obstacles: [{ type: 'gate', x: 200, y: 110, len: 34, travel: 56, period: 2.4 }],
  tee: [50, 110], cup: [300, 110] });
```

The gate slides across the gap in the middle rail; `node checks/holes.mjs index.html` proves the new hole can be holed
within par 3, and the score card gets a tenth row.
