# G-12 Mini golf with par holes

## What it is

Top-down mini golf. The player presses anywhere on the course, pulls back and lets go: the ball is putted the opposite
way, harder the longer the pull. While aiming, an arrow and a power ring sit on the ball and a dotted line shows the
first part of the path the ball will really take (simulated with the same physics, through the first bounce or two).
The ball rolls with friction, rebounds off timber rails and planters, is pushed sideways by slopes, slows hard in sand,
splashes into ponds (it comes back to where it was hit from, one penalty stroke), is kicked back by bumpers and blocked
by the sails of a turning windmill that sweep the gap under its hub. A slow ball over the cup drops in; a fast one skips
over. Each hole has a par; after holing out a score word pops over the cup (HOLE IN ONE, BIRDIE, PAR, BOGEY...) and the
score card fills in that hole's row; after the last hole the final card shows the total against par.

Holes are plain JSON (outline, rails, planters, sand / slope / water zones, obstacles, tee, cup, par) and obstacle types
are a small registry of pure functions (static shapes, shapes at time t, an optional ground effect, drawing). The physics
(circle vs. segments and circles, fixed 60 Hz frames with speed-based substeps, written in the module) is deterministic,
and a shot search (a distance field ranks resting balls; breadth by strokes over a grid of angles and powers plus a fine
fan toward the cup, at several waits when obstacles move) proves each hole can be holed within par, in the browser or
headless in Node (`checks/holes.mjs`, the check a level jam's CI would run). Autoplay plays through the same search.
The starter, Fernbrook Green, is a nine-hole round on a garden course with a title and a final card.

## Default parameters

| key | default | meaning |
|---|---|---|
| `greenSpeed` | 1 | rolling friction 115 / greenSpeed units / s^2 |
| `bounce` | 0.78 | rail restitution (sails 0.62; bumpers 0.95 + a 70 units / s kick) |
| `sandDrag` | 1 | sand friction 620 x sandDrag units / s^2 |
| `slopeForce` | 1 | slopes push 80 x force x slopeForce units / s^2 |
| `millSpeed` | 1 | windmill turns at 1 turn / period x millSpeed |
| `maxPower` | 430 | ball speed at full power (units / s) |
| `cupSpeed` | 200 | the cup catches balls slower than this |
| `preview` | 1 | dotted preview 0 / 1 / 2 |
| `maxStrokes` | 7 | pick up (score 7) after 7 strokes |
| `holes` | 0 | first N holes (0 = all) |

Constants: ball radius 4.5 units, cup radius 7.5 (capture when the centre is 5.5 from the cup centre), rails 3.5 half
thickness, water: the ball splashes once its centre is 10 units past the pond's edge (over the water, not on the stone rim), back to the putt's start 54 frames later, +1 stroke; a resting test: under 4 units / s (or, on a slope
steeper than friction, pinned within 1.2 units for 24 frames). Shots are `[angle in half degrees, power 1-100, wait]`.

## Variants

- **Standard**: the nine holes of Fernbrook Green, par 24.
- **Fast greens, lively rails**: greenSpeed 1.35, bounce 0.9.
- **Beginner**: long preview, a forgiving cup (cupSpeed 300).
- **Quick round**: the first three holes.
- **Spinning mills, heavy sand**: millSpeed 1.6, sandDrag 1.6.

## Interface

Needs: a fixed 60 Hz step, pointer (drag) and key input while the mode runs, a canvas in logical px (best = CSS px), a
place to go when the round ends; optional holes and obstacle types as data.

Provides: `create(options)` -> `start`, `update`, `drawScene`, `drawUI`, `pointer`, `key`, `hold`, `setAuto`, `setView`,
`setParams`, `shoot`, `next`; `onEvent` (holeStart, shot, bump, sand, water, penalty, rest, holed, holeEnd, card,
roundEnd), `onHit(ev)` per bounce (`{target, x, y, nx, ny, speed, power}`), `onHole`, `onEnd`; `anchor('ball' | 'cup' |
obstacle id)`, `unitRects()`, `uiRects()`, `fieldRect()`, `state()`, `actors()`, `cardRows()`, `audit()`; the static
`validate`, `compile`, `simulate`, `stepFrame`, `replay`, `solve`, `check`. The starter adds `GAME.addHole`,
`GAME.addObstacle`, `GAME.checkHole`, the `GAME.addons` hooks and `GAME.held`.

## Screen rules (logical px = CSS px)

- Camera: the hole's outline box plus 14 units fits the course area (x 0.96 scale margin); when the area is more than
  1.15x taller than wide (phones) the hole is turned 90 degrees, tee at the top. Physics never depends on the view.
- Garden: world-anchored 26-unit cells hashed with the hole id hold trees (r 15-24, only 34+ units from the course),
  hedges, flower beds, stepping stones and grass tufts, under diagonal mowing stripes; the same garden at every window size.
- Course: a paved kerb 16 units wide under the outline, striped felt (12-unit bands) with grain, an inner shadow along the
  rails; rails 7.6 units with a dark edge, warm top, highlight and posts every 40 units; planters with soil, hedges and
  flowers; sand with rake arcs and a rim; ponds with a stone rim, lily pads, drifting ripples and glints; slopes shaded
  uphill-light / downhill-dark with chevrons flowing downhill. The static picture is cached at device resolution.
- Ball: radius 4.5 units with a contact shadow, shading, dimples and a highlight; a 16-frame trail while rolling; it sinks
  into the cup over 26 frames; in water it shrinks and fades over 14 frames under a splash.
- Flag: always upright on screen at the cup, at most 64 px tall (shorter near the top of the course area), faded to 35%
  while the ball is within 40 units; pulled while the ball sinks.
- Aim: an arrow 14-54 px from the ball edge coloured green -> yellow -> red with power, a power ring, the percentage beside
  the ball, a dashed pull line while dragging, up to 34 white preview dots 6.5 units apart fading out.
- Effects: bump puffs (sparks along the normal and a ring) on bounces over 18 units / s; sand puff on entering sand;
  splash droplets and rings; confetti at the cup (70 for an ace, 44 under par, 18 otherwise); the score word in a 28-34 px
  serif with a pop, at least 52 px above the cup (below it near the top edge), kept inside the course area.
- HUD (wide, 620 px and up): a hole panel top left (HOLE n / N, name, PAR, STROKE) and a score panel top right (TOTAL,
  to par, chips for the latest holes) in a 66 px band above the course; the help line and the Score card / Autoplay
  buttons in a 34 px band below it. Phones: a 58 px top strip and a 58 px bottom bar. Nothing of the HUD overlaps the
  course area; text 10-26 px at CSS size, never cut (it shrinks to 75%, then an ellipsis counted by `_truncated()`).
- Hole banner: in the top band (or over the phone strip) for the 72-frame intro: HOLE n, the name, a PAR pill; slides and fades.
- Score card: a paper card centred over the dimmed screen, one row per hole (14-24 px rows), the current row highlighted,
  under par circled in green, over par boxed in red, the new score popping in; TOTAL row; at the end ROUND COMPLETE.

## Common mistakes (symptom -> fix)

- Drags aim the wrong way or too strong -> pointer in page px; pass logical px.
- The same putt ends elsewhere at another window size -> something of the hole read from the view; only the camera may.
- A `?t=` still differs from play -> the fast-forward loop does not call `update`, or something animates from a wall clock.
- The ball passes through a custom obstacle -> its shapes are thinner than 1 unit or jump more than 8 units a frame.
- Autoplay hangs on a custom obstacle -> its shapes are not a pure function of `(o, t)` (Math.random, a clock, state), or
  `box` misses part of its sweep.
- A new hole cannot be finished -> run `check(hole, {types})` and fix the data or the par.
- The flag or the score word covers the HUD -> the host drew its own UI inside the course area; use `fieldRect()`.

## Acceptance moments

Demo (`demo/index.html`, the showcase reel, autoplay on in stills, 1280 px):
- A `?t=1900&freeze=1`: Mill Lane, aiming: the arrow, the power ring and the dotted preview running to the windmill.
- B `?t=2500&freeze=1`: a windmill sail blocks the putt: the bump puff at the sail.
- C `?t=14500&freeze=1`: Lily Pond: the ball splashes into the pond (droplets, rings).
- D `?t=30900&freeze=1`: the score card after Bunker Run, its row just filled in.
- `?t=25380&freeze=1`: the ball runs into the bunker (sand puff). `?t=36540&freeze=1`: a bumper kicks the ball back.
  `?t=7300&freeze=1`: holed: confetti and PAR above the cup. Phone: `?t=14500&freeze=1` at 390 px (the hole upright).
Starter (`starter/index.html`, seed 7):
- `?t=800&freeze=1`: the title over hole 1. `?t=3500&freeze=1`: the first putt rolling. `?t=96000&freeze=1`: the final
  card (ROUND COMPLETE). Phone: `?t=3500&freeze=1` at 390 px.
- `?auto=1` reaches the final card with no errors (seed 7: about 96 s).
