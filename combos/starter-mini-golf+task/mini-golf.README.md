# G-12 mini-golf module: `GameDNA_MiniGolf`

`mini-golf.js` is one plain script (no dependencies, no `import`/`export`, ASCII only) that defines one global,
`GameDNA_MiniGolf`. It owns a round of top-down mini golf: the physics, the shot search, the holes and score card, the
input (drag to aim and putt, keys), autoplay and all the drawing. Your game keeps its own title, menus and other modes.

Everything depends only on the hole data, the parameters, the inputs and `update()` time: no `Math.random`, no wall
clock. The same putt at the same hole frame always ends in the same place, at any window size, so `?t=&freeze=1` stills
equal live play and the shot search can prove a hole is holeable.

## Quick start (15 lines)

```js
const golf = GameDNA_MiniGolf.create({
  view: { x: 0, y: 0, w: canvasW, h: canvasH },          // logical px (best: logical px = CSS px)
  params: { greenSpeed: 1, preview: 1 },                 // see Parameters
  auto: autoplayFlag,                                    // the shot search plays every hole
  onHit: ev => playBump(ev.x, ev.y, ev.power),           // every bounce off a rail or obstacle
  onEnd: res => showResults(res.total, res.toPar)        // once, after the final card
});
golf.start();
// fixed 60 Hz step (also inside any fast-forward loop):
golf.update(1000 / 60);                                   // 0 while your game is paused
// draw:
golf.drawScene(ctx); /* your effects */ golf.drawUI(ctx);
// input (logical px):
canvas.onpointerdown = e => golf.pointer('down', x(e), y(e), e.pointerId);   // and move / up / cancel
onKey = k => golf.key(k);                                 // 'left' 'right' 'up' 'down' 'ok' 'back' 'card'
```

## API

| call | |
|---|---|
| `create(options)` | `view {x, y, w, h}`, `params`, `course` (array of holes; default `GameDNA_MiniGolf.COURSE`, the nine of Fernbrook Green), `types` (extra obstacle types, merged over the built-ins), `seed` (effects only), `auto`, `plans` (`{holeId: [[a, p, w], ...]}`: scripted first shots for showcases), `effects` (`{bumps: false}` turns off the bump puffs), `courseName`, `finalHint`, `skin`, callbacks below |
| `onEvent(ev)` | every event: `holeStart {par, name, id, of}`, `shot {stroke, a, p, x, y}`, `bump` (as onHit), `sand`, `water {x, y}`, `penalty {strokes}`, `rest {x, y, strokes}`, `holed {strokes, par}`, `holeEnd {strokes, par, diff, holed, word}`, `card`, `roundEnd {total, par, toPar}`. Every event has `seq`, `hole` (index), `holeId`, `frame` (hole frame) |
| `onHit(ev)` | the hit site: `{kind: 'bump', target ('wall' \| 'block' \| obstacle id), what, x, y (logical px), wx, wy (world), nx, ny, speed, power 0-1}`. Read-only |
| `onHole(result)`, `onHoleStart(h)`, `onEnd(res)`, `onAuto(on)` | hole result `{hole, id, strokes, par, diff, word, holed, penalties}`; round result `{total, par, toPar, scores, holes}` (once); `onAuto` = the canvas Autoplay button (without it the button is not drawn) |
| `start({hole, seed, course})`, `next()` | start the round (at hole n); go on from the score card |
| `update(ms)`, `drawScene(ctx)`, `drawUI(ctx)`, `draw(ctx)` | fixed step (accumulates whole 60 Hz frames); scene; HUD, banner, score card |
| `pointer(type, x, y, id)`, `key(k)`, `hold(k, on)` | a drag anywhere aims (pull back) and putts on release; keys; held arrows turn the aim / change the power smoothly |
| `setAuto(on)`, `auto()`, `shoot(a, p)`, `setView(v)`, `setParams(o)`, `setEffects(o)`, `openCard(on)` | commands |
| `anchor(id)` | `'ball'`, `'cup'` or an obstacle id (`windmill-0`, `bumper-0`, or the data's `id`) -> `{x, y, cy, left, top, w, h, footY, visible}` in logical px, where it is drawn now |
| `unitRects()`, `uiRects()`, `fieldRect()` | the ball, cup + flag and obstacles; panels, buttons, banner, score word, score card; the course area |
| `state()`, `actors()`, `events()`, `shots()`, `cardRows()`, `audit()` | text state; noFace actors; recent events; this hole's shots; the hole ids the last drawn score card showed; tunnel audit `{outside, checks}` (must stay 0) |
| `solve(holeOrIndex, o)`, `simulate(from, shot, o)`, `types()`, `params()`, `course()`, `hole()` | the shot search and physics with this instance's types and parameters |

Static: `GameDNA_MiniGolf.COURSE`, `TYPES`, `DEFAULTS`, `validate(hole, types)`, `compile(hole, types, params)`,
`simulate(H, from, shot, {path, bumps, maxFrames})`, `stepFrame(H, ball, frame, out)`, `replay(H, plan)`,
`solve(holeOrCompiled, {types, params, maxStrokes, minStrokes, from, budget})`, **`check(hole, {types, params})` ->
`{ok, problems, strokes, plan, sims}`** (valid data AND holed within par), `text`, `drawBall`, `drawFlag`, `scoreWord`.

A shot is `[a, p, w]`: angle in half degrees (0 = +x, 180 = +y, 0-719), power 1-100 (% of `maxPower`), and a wait in
frames before it is struck. Inputs are rounded to that grid, so every human putt is replayable.

## Parameters

| key | default | |
|---|---|---|
| `greenSpeed` | 1 | rolling friction is 115 / greenSpeed units / s^2 |
| `bounce` | 0.78 | rail restitution (windmill sails 0.62, bumpers 0.95 + a 70 units / s kick) |
| `sandDrag` | 1 | sand friction 620 x sandDrag |
| `slopeForce` | 1 | each slope pushes 80 x its `force` x slopeForce units / s^2 |
| `millSpeed` | 1 | windmill turn rate |
| `maxPower` | 430 | ball speed at full power, units / s |
| `cupSpeed` | 200 | the cup catches a ball slower than this when its centre is 2 units inside the rim; faster balls skip over |
| `preview` | 1 | dotted preview: 0 off, 1 (48 frames or two bounces), 2 (twice that) |
| `maxStrokes` | 7 | after this many strokes the ball is picked up and the hole scores this many |
| `intro`, `gap` | 72, 54 | frames of the hole banner; frames from the ball resting to the autoplay's next putt |
| `holes` | 0 | play the first N holes (0 = all) |
| `ui` | 1 | UI scale |

## Holes are data

```json
{ "id": "mill-lane", "name": "Mill Lane", "par": 3,
  "outline": [[20, 50], [340, 50], [340, 170], [20, 170]],
  "walls": [[[180, 50], [180, 98]], [[180, 128], [180, 170]]],
  "blocks": [[[150, 92], [192, 92], [192, 128], [150, 128]]],
  "zones": [{ "type": "sand", "poly": [[...]] }, { "type": "slope", "poly": [[...]], "dir": [0, 1], "force": 1.35 },
            { "type": "water", "poly": [[...]] }],
  "obstacles": [{ "type": "windmill", "x": 180, "y": 86, "r": 34, "sails": 4, "period": 3.2, "dir": -1, "house": [163, 50, 34, 38] },
                { "type": "bumper", "x": 150, "y": 128, "r": 9 }],
  "tee": [50, 113], "cup": [292, 113], "solution": [[0, 45, 12], [0, 60, 0]] }
```

World units, x right, y down; a hole fits in 520 x 400 (the nine are about 320 x 180). `outline` is the rail around the
green (closed automatically); `walls` are open rails; `blocks` are solid planters (closed); `zones` are polygons;
`obstacles` use a registered type. The ball radius is 4.5, the cup radius 7.5, rails are 3.5 thick (half). `solution`
is optional: a stored plan that autoplay replays when it still holes within par. The course of the starter is
`elements/mini-golf/data/course.json` (inlined into this file at build time).

**Proving a hole:** `GameDNA_MiniGolf.check(hole, {types})` validates the data and runs the shot search (a distance field
ranks resting balls; breadth by strokes over a 3-degree x 12-power grid plus a fine fan toward the cup, at a few waits
when obstacles move; the best 5 positions are kept). `ok` = holed within par. In Node:
`node elements/mini-golf/checks/holes.mjs my-holes.json` or `node elements/mini-golf/checks/holes.mjs game.html` (every
hole of a game built on the starter, custom obstacle types included).

## Obstacle types are data + pure functions

```js
types: { gate: {
  solid(o)        -> {segs: [[x1, y1, x2, y2, half thickness]], circles: [[x, y, r]]},   // never move (optional)
  moving(o, t, P) -> {segs: [...], circles: [...]},   // shapes at hole time t in frames (fractional); same count every t
  ground(o, x, y) -> null | {decel, ax, ay, water},  // optional ground effect
  bounce: 0.7, kick: 0,                              // restitution, extra speed along the normal on a hit
  box(o) -> {x, y, w, h},                            // for anchors and a cheap reach test (cover the whole sweep)
  draw(ctx, o, t, info), drawTop(ctx, o, t, info)    // world units; under / over the ball; info.hit = frames since a bump
} }
```

Pure functions of `(o, t)` only (no `Math.random`, clock or state), or the search and the replay stop agreeing with
play. The module computes a moving shape's surface velocity itself. A type without `draw` is painted as timber (solid)
and blue-steel bars (moving). The built-ins are `windmill` (a mill house that blocks, sails that sweep the gap below its
hub; `x, y` = hub, `r` sail length, `sails`, `period` s per turn, `phase` 0-1, `dir` 1 | -1, `house [x, y, w, h]`) and
`bumper` (`x, y, r`).

## Common mistakes

| symptom | fix |
|---|---|
| Drags aim the wrong way or too strong | pass logical px (canvas CSS px scaled to your logical size), not page px |
| The same putt ends elsewhere in another window | never derive anything of the hole from the view; `setView` on resize |
| `?t=` stills differ from play | call `update` in the fast-forward loop too; nothing may move on a wall clock |
| Autoplay waits forever on a custom obstacle | its `moving` is not a pure function of `(o, t)`, or `box` does not cover its sweep |
| The ball passes through a custom obstacle | shapes thinner than 1 unit or teleporting more than 8 units a frame: thicken / slow them |
| A new hole cannot be finished | `check(hole, {types})` and fix the data or raise the par |

## Self-check without a browser

- `node --check` the file; it is byte-identical to the one given (`shasum -a 256`).
- `update` runs once per fixed step in every loop (fast-forward included), `0` while paused; `drawScene` then `drawUI`.
- Every hole you add passes `check` (Node: `checks/holes.mjs`).
