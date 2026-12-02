# A-22 Boss telegraphs & phase bar

## What it is

An add-on for a game's boss or strongest enemy. Every attack is announced on the ground first: a danger shape (circle, cone
or line) appears in red, fills up from its origin over a set warning time, and only when it is full does it hit whoever is
still inside; then it flashes and fades. The boss's HP bar sits at the top of the screen, cut into segments by phase
notches; when the HP crosses a notch a PHASE banner (with an optional title such as ENRAGED) appears once, the boss waits a
beat so the player can read it, and the attack cycle of the new phase runs faster, but never with a warning shorter than
the minimum. The module only decides who is inside a shape at resolution and calls the game's own hit function: the
game's damage numbers, HP and objects are never touched. The attacks are plain JSON data; a headless checker (CI-able)
proves every warning lasts the minimum and that a dodging player survives while a careless one is hit.

## Default parameters

| key | default | range | meaning |
|---|---|---|---|
| `minTelegraphMs` | 600 | 400-1200 (module 300-3000) | no shape ever resolves sooner after it appears |
| `speedUp` | `data` | data, 1, 1.2, 1.4 | per-phase speed from the pattern, or a fixed factor per phase |
| `color` | red | red, orange, magenta | danger colour (orange for low red-green contrast floors) |
| `bar` | top | top, bottom, off | where the boss bar goes (placed once, off the HUD rects) |
| `banner` | on | on, off | PHASE banner and the pause before the faster pattern |
| `mode` | top | top, side | top-down shapes, or side view (circles become domes on the floor) |
| `scale` | 1 | 0.25-3 | multiplies every size in the pattern (presets are for ~40 px tiles) |
| `style` | auto | auto, pixel, smooth | auto = pixel look when the view is 270 px tall or less |

Built-in presets `top` and `side` (three phases at 100 / 66 / 33 % HP, speed 1, 1.25, 1.5; slam, fan of three cones, charge
line, target rain, star of four lines; stomp dome, lane, breath cone, rockfall domes).

## Variants

- **Top-down boss (default)**: `mode: top`.
- **Side-view boss arena**: `mode: side`, `pattern: 'side'`.
- **Generous warnings**: `minTelegraphMs: 900`, `speedUp: 1` (accessibility, younger players).
- **High-contrast orange**: `color: orange`.

## Interface

Needs: `boss()` (feet point, hp, maxHp; `null` outside the fight), `targets()` (circles top-down, boxes side view, world px),
`onHit(id, info)` (the game's damage call), `tg.step(STEP_MS)` in the fixed play step, `drawGround` in the world pass after
the floor, `drawHud` after the HUD, `clear()` on restart; optional `camera()`, `uiRects()`, `avoid()`, `onAttack`, `onPhase`,
`canStand`. Provides: the telegraph timeline, one hit per target per attack, phases, bar, banner, `escape()` / `danger()` for
autopilots, `lint()`, `state()` / `stats()` / `telegraphs()` / `lastDrawn()`.

## Screen rules

- A shape fills for at least `minTelegraphMs` (600 ms = 36 steps at 60 Hz) at every phase; it resolves on the exact step
  the fill is full (k = 1), never earlier; the resolution flash lasts 16 steps.
- What you see is what hits: the pixel look rasterises with the same point test the hit uses; the hit test treats the
  target as its circle or box.
- Shapes lie under every character and over the floor. Each shape has a dark outer rim (60-70 % opacity) and a bright
  inner edge, so it reads on dark stone and on light sand; base fill 16-20 %, fill 34-50 %, a hot leading edge.
- One hit per target per attack, however many shapes of the attack overlap it.
- The boss bar: 50 % of the view width (max 160 px pixel / 340 px HD), at the top; placed once per fight off `uiRects`
  (narrowed into the free gap, or moved down); it never moves during play. Notches at the phase thresholds, a lagging
  loss chunk that holds 30 steps, then drains; phase pips.
- The banner appears once per crossing, 110 steps (fade in 10, out 20); placed once, clear of the HUD and of the
  characters given by `avoid()`; if a character walks under it, it fades to 35 %. The next attack waits about 90 steps.
- Pixel text 5x7 (bar name) and 10x14 (banner), >= 10 CSS px on a 390 px phone.

## Common mistakes

| symptom | fix |
|---|---|
| shapes far from the boss | camera applied twice; `boss()` and `targets()` both in world px |
| hits outside the shape / never | `targets()` in other units, or the hero's draw box instead of its hit size |
| damage numbers change | `onHit` must call the game's existing damage function with its existing number |
| shapes over the characters | `drawGround` after the sprites; move it right after the floor |
| stills differ from play | `step()` outside the fixed step or not reached by `?t=` fast-forward |
| two boss bars | hide the game's bar while the module's is on, or `bar: 'off'` |
| `?auto=1` dies in the boss fight | the autopilot ignores `escape()` / walks back into `danger()` |
| warnings too short after a phase change | a pattern with `windupMs / speed < minTelegraphMs` (`lint()` says which) |

## Acceptance moments

Demo `demo/index.html` (256x144 pixel arena, seed 7, autopilot on):

1. `?t=2200&freeze=1` the slam circle about 64 % full under the boss while the hero walks out.
2. `?t=4800&freeze=1` three cones about 85 % full; the hero is waiting in the apex.
3. `?t=33750&freeze=1` a phase-3 fan resolves: the hero inside one cone flashes white and loses a heart.
4. `?t=7300&freeze=1` the charge line flashes after the hero stepped out of it.
5. `?t=13500&freeze=1` PHASE 2 / ENRAGED banner, placed clear of the boss and the hero; the bar's first notch crossed.
6. `?t=15800&freeze=1` three staggered rain circles at the hero's earlier positions (phase 2, faster).
7. `?t=27600&freeze=1` PHASE 3 / LAST STAND banner.
8. `?t=29570&freeze=1` four star lines filling (phase 3, speed 1.5, still >= 36 steps).
9. `?t=34800&freeze=1` victory: the boss sinks, the bar fades.
10. `?t=4800&freeze=1&ground=sand` the same cones on light sand: still readable.

Host trial integrations (scratch copies): hd-topdown (the Thornback fight, `top` preset) and hd-sidescroll (the arena boss,
`side` preset).
