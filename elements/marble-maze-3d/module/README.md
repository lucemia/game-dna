# marble-maze-3d.js (N-07 module, v1.0.0)

One plain script, no `import`/`export`, ASCII only. It defines one global, `GameDNA_MarbleMaze3D`. Load three.js 0.149.0
(classic build, `three.min.js`, `window.THREE`) first, then this file, without changing it. Works from `file://` and http.

It owns a tilting marble maze: the level (a text map plus moving platforms as data), the board tilt, the marble physics in
fixed 60 Hz steps, gems, checkpoints, falls and respawns, the goal cup, an autoplay route, a level checker, and the 3D view
(board, walls or hedges, holes, cup, gems, lanterns, platforms, the marble, sky and clouds, lights and shadows, a camera that
leans slightly with the board, particles) plus a 2D HUD helper. Your game owns menus, the level list, input devices and the
main loop. No physics library: the marble is a rolling sphere on a tilted plane (gravity along the board x 5/7, rolling
drag, circle-vs-square wall bounces, tipping over rims and edges).

The rules, the physics, the route and the checker need no THREE and run in Node (`checks/levels.mjs`).

## Levels are data

```js
{ id: 'sky-ferry', name: 'Sky Ferry', palette: 'garden', par: 60,           // palette: garden | dusk | frost; par in s (optional)
  map: ['######_____#####',                                                 // one string per row, one character per 1 m cell
        '#S...#_____#..*#',
        '#..o.#_____#.o.#',
        '#....._____....#',
        '#*...#_____#...#',
        '######_____#C..#',
        '___________#.o.#',
        '___________#..G#',
        '___________#####'],
  movers: [{ id: 'ferry', path: [[6, 3], [10, 3]], size: [1, 1], period: 7, pause: 1.5, phase: 0 }] }
```

| char | cell |
|---|---|
| `#` | wall block (the marble bounces) |
| `.` | floor |
| `o` | floor with a hole (radius `holeRadius`): the marble tips over the rim and falls |
| `_` or space | open sky: no floor (the marble falls off the edge) |
| `S` | start (one) - also the first respawn point |
| `C` | checkpoint: reached = the new respawn point |
| `*` | gem |
| `G` | goal cup (one): opens when every gem is taken (`gemsToOpen: 'all'`; `'none'` = always open) |

A **moving platform** (`movers`) is a plank deck whose top is level with the floor. `path` = its two stops `[[col, row],
[col, row]]` on one row or one column; every cell from stop to stop must be open sky (`_`). It waits `pause` s at each stop and
glides (smoothstep) between them; its deck has a low brass rim on every side, and the gate facing the dock sinks (and lets
the marble on or off) only while it waits at that stop; `period` = one full cycle in s; `phase` shifts it (0-1 of a period). The marble rides it (it
is carried), and boards or leaves it at a stop next to a floor cell. A floor cell next to a stop (across the edge) is the dock.

**Check a level before it ships:** `GameDNA_MarbleMaze3D.check(def)` -> `{ok, problems, route, auto}`. It applies the static
rules (one `S`, one `G`, known characters, platform lanes over open sky on one row or column, at least 0.8 s per glide), plans
the autoplay route (grid search: every gem in the shortest order, then the goal; platforms are edges between their stops) and
then RUNS that route on the real physics headless: it must reach the goal with every gem within 150 s, never inside a wall,
with the marble never off its support, and two runs must end bit-identical. With `par` it must also finish within par.

## API

`GameDNA_MarbleMaze3D.create(options)` returns an instance. Check `inst.ok`; without WebGL or THREE it is a fallback whose
`drawFallback()` writes a readable message on the canvas, and every other method is a safe no-op.

| option | meaning |
|---|---|
| `canvas` | the WebGL canvas (fill your game area; put a 2D canvas on top for the HUD) |
| `THREE` | optional, default `window.THREE` |
| `params` | see below |
| `onEvent(ev)` | every event (see Events) |
| `preserve` | `preserveDrawingBuffer` (pixel checks only) |

| param | default | meaning |
|---|---|---|
| `maxTilt` | 14 | board tilt cap, degrees |
| `tiltRate` | 90 | how fast the board follows the stick, deg/s |
| `gravity` | 18 | m/s2 (arcade; 9.8 is real) |
| `drag` | 0.35 | rolling drag, 1/s |
| `maxSpeed` | 6 | m/s |
| `bounce` | 0.35 | wall restitution |
| `radius` / `holeRadius` | 0.3 / 0.4 | m (cells are 1 m) |
| `fallMs` | 950 | time from falling to the respawn |
| `gemsToOpen` | all | `all` or `none` |
| `camLean` | 0.2 | share of the board tilt the camera follows (0 = fixed camera, 1 = the board looks still) |
| `camDist`, `camHeight`, `fov` | 4.0, 7.4, 50 | chase camera, steep; it looks ahead along the motion and toward the open cup, and pulls back so the board's width (up to 11.5 m) fits on narrow screens |
| `palette` | garden | when the level has none |
| `marble` | glass | glass, ember, steel |
| `shadows` | soft | soft, hard, off |
| `maxDpr` | 2 | |
| `botMistake` | off | `on`: the autoplay rolls into the nearest hole once after the first gem (attract mode, demos) |
| `botSpeed` | 2.6 | autoplay top speed, m/s |

| method | |
|---|---|
| `load(def, {ready})` | build the level (`ready: true` = the marble waits until `go()`; the clock does not run) |
| `go()` | start a `ready` level (event `go`) |
| `restart({ready})` | back to the start: gems, clock, falls reset (event `restart`) |
| `step(stick, dt)` | once per fixed 60 Hz step. `stick = {x, y}` in -1..1: x rolls right, y rolls toward the camera (down the screen). `null` = no input |
| `setAuto(on)` / `autoInput()` | the autoplay route drives `step` / what it would press (pass it as the stick yourself) |
| `render()` | draw (only reads the state: `?t=` stills equal play) |
| `resize(cssW, cssH)` | |
| `drawHud(ctx, w, h, {levelNo, levelLabel, par, top, gauge, bottomPad})` | level pill, gems and falls, clock, par, tilt gauge, on a 2D context in CSS px; returns the rects |
| `hudRects()` | rects of the last `drawHud` |
| `anchor(id)` | `'marble'`, `'goal'`, `'gem0'`.., a platform id -> `{x, y, w, h, cx, cy, footX, footY, depth, visible}` CSS px |
| `project(x, y, z)` | board-local metres -> `{x, y, depth, visible}` CSS px |
| `measureGap()` | `{mode, on, gap, ray, rim}`: the marble's gap to its support measured from the drawn meshes (m) |
| `state()` | `{t, phase, level, marble {x, y, z, vx, vz, speed, mode, on, spin}, tilt, target, gems, goalOpen, falls, rides, rideMs, checkpoint, movers, timeMs, actors}` |
| `sim`, `level`, `scene`, `camera`, `renderer`, `board` | read-only; `board` is the tilting `THREE.Group` (add your own 3D props to it in board-local metres, y up, floor at y = 0) |

Static: `check(def)`, `simulate(def, {params, maxSec, events})`, `plan(def)`, `compile(def)`, `sim(def, params)` (a headless
stepper), `DEFAULTS`, `PALETTES`, `MARBLES`, `CHARS`, `fmtTime(ms)`, `VERSION`.

Coordinates: board-local metres; x = column (east), z = row (south, toward the camera), the board centre at 0; cell (c, r)
centre = `(c + 0.5 - W/2, r + 0.5 - H/2)`. Phases: `ready -> play -> goal -> clear`.

## Events

`level {id, name, gems, movers}`, `go`, `restart`, `gem {gem, got, total}`, `open` (the goal cup opens), `checkpoint {check}`,
`fall {into: 'hole' | 'edge', x, z}`, `respawn {x, z, check}`, `land`, `bump {speed}` (a wall hit over 0.6 m/s), `board
{mover}`, `alight {mover}`, `goal {ms, gems, falls}`, `clear {ms, gems, falls}` (about 1.1 s after `goal`). Each has `t`
(level ms) and `frame`.

## Integration (15 lines)

```js
// <script src="three.min.js"></script><script src="marble-maze-3d.js"></script> before your game script
const mz = GameDNA_MarbleMaze3D.create({ canvas: glCanvas, params: { maxTilt: 14 }, onEvent: ev => {
  if (ev.type === 'clear') onMazeDone(ev.ms, ev.gems);            // your reward, then leave the mode
  if (ev.type === 'gem') playSound('gem');
} });
if (!mz.ok) mz.drawFallback();
mz.resize(cssW, cssH);
mz.load(MY_LEVEL, { ready: true });                                 // show it; mz.go() when your intro ends
function fixedStep() {                                              // 60 Hz, every loop that advances time (fast-forward too)
  const stick = autoplay ? mz.autoInput() : { x: right - left, y: down - up };
  mz.step(stick, 1 / 60);
}
function render() { mz.render(); hud.setTransform(dpr, 0, 0, dpr, 0, 0); hud.clearRect(0, 0, cssW, cssH);
  mz.drawHud(hud, cssW, cssH, { levelLabel: MY_LEVEL.name }); /* your UI clear of mz.hudRects() */ }
```

## What it guarantees

- Contact: the marble centre is exactly `radius` above a floor or platform, or `sqrt(r^2 - e^2)` above a rim edge it tips over;
  the gap measured from the drawn meshes (`measureGap`, `checks/contact.py`) stays under 1 mm.
- Rolling, not sliding: the marble's spin is integrated from the distance it travels relative to its support (axis = up x
  velocity, angle = distance / r); while it falls it keeps the spin it had, slowly damped.
- Determinism: same level, same sticks per step -> the same state, bit for bit; no `Math.random`, no clock.
- Never throws from `step`, `render`, `drawHud` (host callbacks are wrapped).
