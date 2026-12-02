# N-07 Tilting marble maze (3D)

## 1. What it is

A board floating in the sky that the player tilts (arrow keys, a drag stick or the phone's tilt) while a glass marble rolls
under gravity. Walls (clipped hedges or stone) bounce it, it tips over hole rims and open edges and falls through, and comes
back at the last checkpoint; gems open the goal cup; plank platforms glide across the gaps and carry it. The camera follows the
marble and leans slightly with the board. Everything that moves is stepped at a fixed 60 Hz from one physics core written
for this element (no physics library): a rolling sphere on a tilted plane, circle-vs-square walls, rims, platforms. The same
core runs the game, the autoplay route and a headless level checker, so a level is plain data that a script can prove
finishable. Three.js 0.149.0, procedural art only.

## 2. Default parameters

| param | default | |
|---|---|---|
| maxTilt | 14 deg | board tilt cap |
| tiltRate | 90 deg/s | board follows the stick at this rate (linear) |
| gravity | 18 m/s2 | along the board: a = 5/7 g sin(tilt) (rolling solid sphere) |
| drag | 0.35 /s | rolling drag |
| bounce | 0.35 | wall restitution |
| radius / holeRadius | 0.3 / 0.4 m | 1 m cells |
| camLean | 0.2 | share of the tilt the camera follows |
| camDist / camHeight / fov | 4.0 m / 7.4 m / 50 deg | steep chase camera: looks up to 2.2 m ahead along the motion (more when rolling toward the camera) and toward the open cup within 6 m; pulls back so the board's width (up to 11.5 m) fits |
| gemsToOpen | all | the cup opens with the last gem |
| fallMs | 950 ms | fall -> respawn |

## 3. Variants

Default (Sky Ferry, garden), Dusk isles (open edges, a lift), Frost garden (steel marble), Twitchy (16 deg, 160 deg/s, 24
m/s2), Heavy and slow (8 deg, 12 m/s2, more drag, ember marble), Dramatic lean (camLean 0.65, low close camera), Play it
yourself.

## 4. Interface

Needs: `window.THREE` (0.149.0), a WebGL canvas (+ a 2D canvas for the HUD), a fixed 60 Hz step passing the stick `{x, y}`,
levels as data. Provides: events (`level go gem open checkpoint fall respawn land bump board alight goal clear restart`),
`state()`, `anchor()`, `project()`, `measureGap()`, `drawHud()` / `hudRects()`, `setAuto()` / `autoInput()`, static
`check(def)`, `simulate()`, `plan()`. Levels: text map (`#` wall, `.` floor, `o` hole, `_` sky, `S` start, `C` checkpoint,
`*` gem, `G` goal) + `movers` `[{id, path: [[c, r], [c, r]], size, period, pause, phase}]` + `palette`, `par`.

## 5. Screen rules

- The marble touches its support in every frame it rolls: centre at r above the floor or deck, at sqrt(r^2 - e^2) above a rim
  it tips over. Measured from the drawn meshes in world space (`measureGap`): |gap| < 1 mm (`checks/contact.py`, the judge
  probe uses 10 mm).
- The marble rolls, never slides: spin angle = distance / r about up x velocity (relative to a platform when riding).
- The board tilt is visible: up to 14 deg; the camera leans 20 % of it, so the board turns on screen and the horizon of
  clouds moves a little.
- Platform decks have a low brass rim; only the gate facing the dock opens, and only while the deck waits at that stop, so
  a rider cannot roll off mid-glide or off the far end.
- Holes read as holes from above (a dark throat), open edges show the soil slab and hanging rocks; the cup has a brass plate,
  a lid with one pip per gem that lights per gem, and a light beam once open.
- HUD at CSS size: level pill top-left, gems + falls top-right, clock (and par) top-centre (under the pills on a phone),
  tilt gauge bottom-left (r 38 px, 30 px on a phone). Text >= 12 px at 390 px. Toasts and captions sit under the clock (never over a HUD block); the tilt gauge shows only
  in play; the clear card sits below centre (bottom on a phone) while the marble is in the cup.
- The goal and the next hazards stay in view: the camera looks ahead and frames the open cup with the marble (from just
  before the last gem, within 10 m); `checks/camera.py`: the marble always on screen, the cup on screen from 0.6 s after it
  opens, every level, 1280 and 390 px.
- Same level + same sticks per step = same game at any screen size (the camera fit changes, the simulation does not).

## 6. Common mistakes

| symptom | fix |
|---|---|
| The marble hovers or sinks into the floor | never move the marble mesh yourself; the module sets its height from the support |
| Different runs or `?t=` stills that differ from play | call `step()` once per fixed 60 Hz step; never `Math.random`/clock in level data or input |
| The marble slides with no spin | do not overwrite `marble.quaternion`; the step integrates the roll |
| A level cannot be finished / a platform is useless | `GameDNA_MarbleMaze3D.check(def)` must be `ok` (it runs the autoplay route on the real physics) |
| A platform passes through the board | its lane (stop to stop) must be open sky `_`, on one row or column |
| The marble falls off a platform at once | the dock must be the floor cell right next to a stop; give it `pause` >= 1.2 s |
| Black screen | WebGL missing: check `ok`, call `drawFallback()` |
| The board looks still | `maxTilt` too small or `camLean` near 1 |

## 7. Acceptance moments

Demo (`demo/index.html`, Sky Ferry, showcase autoplay with one deliberate slip, 1280 px):
- A `?t=3000&freeze=1`: the board tilted hard (about 14 deg) toward the hole, the marble rolling at speed, its spin band turned.
- B `?t=4050&freeze=1`: the marble tips over the hole rim and drops into the dark throat ("Into the hole!").
- C `?t=16000&freeze=1`: the marble rides the plank platform over the gap between the two gardens, rails under the deck.
- D `?t=25300&freeze=1`: into the open goal cup: light beam, confetti, the clock stopped (green).
- `?t=5300&freeze=1`: respawned on the start pad (landing puff). `?t=21350&freeze=1`: the last gem bursts, the cup opens.
  Phone: `?t=16000&freeze=1` at 390 px.
Starter (`starter/index.html`):
- `?t=800&freeze=1`: the title over garden 1 playing itself. `?t=21000&freeze=1`: the card of garden 2. `?t=68500&freeze=1`:
  riding the ferry in garden 3. `?t=56300&freeze=1`: the clear card with three stars. `?t=140500&freeze=1`: the end card.
- `?auto=1` reaches the end card with no errors (about 140 s); `node checks/levels.mjs` passes with every mutant caught.
