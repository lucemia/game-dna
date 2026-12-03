# J-10 Torchlight risk meter

## What it is

A light resource for explorers. The party's light runs from 100 down to 0 while it walks (standing still costs nothing)
and comes back when a torch is lit. The light falls through tiers, plain data: each darker tier draws a darker screen
with a smaller pool of light around the torch-bearer, and reports bigger multipliers for loot, for enemies striking
first (ambush, surprise) and for enemy crits. Pressing on in the dark is a choice: more gold, more danger. The module
only reports the current tier's multipliers; the game applies them inside its own loot, first-strike and crit rolls,
with its own numbers and its own random function. When the light goes out an event fires and eyes open in the dark.
A meter (flame, tier name, gauge with tier ticks, three multiplier chips) sits in a corner off the HUD. The HUD is
never darkened. Canvas 2D only (no WebGL); a pixel look with banded light rings for low-resolution games.

## Default parameters

| key | default | range | meaning |
|---|---|---|---|
| `drainPerSec` | 1 | 0.25-10 (module 0-50) | light lost per second of real movement (`step(dt, moving)`) |
| `torchAmount` | 60 | 10-100 | light one `refuel()` restores (0 -> 60 = Lit) |
| `tiers` | five | five, four | the tier table (below), or your own array |
| `darkness` | 1 | 0.5-1.2 | scales every tier's darkness (capped at 0.92) |
| `meter` | bottom-left | 4 corners, off | where the meter is placed (once, off the HUD rects) |
| `tint` | warm | warm, cold, none | darkness and glow colour |
| `eyes` | on | on, off | eye pairs in the darkest tiers |
| `style` | auto | auto, pixel, smooth | auto = pixel when the view is 270 px tall or less |

Five tiers (light above / darkness / pool size / loot / surprise / crit):

| tier | light | dark | sight | loot | surprise | crit |
|---|---|---|---|---|---|---|
| Radiant | > 75 | 0.00 | 1.00 | x1.0 | x1.0 | x1.0 |
| Lit | > 50 | 0.26 | 0.82 | x1.1 | x1.25 | x1.1 |
| Dim | > 25 | 0.48 | 0.66 | x1.25 | x1.6 | x1.25 |
| Gloom | > 0 | 0.68 | 0.50 | x1.5 | x2.0 | x1.5 |
| Dark | 0 | 0.86 | 0.36 | x1.75 | x2.5 | x2.0 |

Four tiers: Bright > 66, Dim > 33, Gloom > 0, Dark 0 (darkness 0 / 0.40 / 0.64 / 0.84, loot up to x2.0, surprise up to x3.0).

## Variants

- **Crypt crawl (default)**: five tiers, warm light.
- **Short and harsh**: four tiers, `drainPerSec` 2, `torchAmount` 40.
- **Moonlit cave**: `tint` cold, `darkness` 0.85.
- **Gentle (younger players)**: `drainPerSec` 0.5, `torchAmount` 100, `eyes` off.

## Interface

Needs: `torch.step(STEP_MS, moving)` in the fixed play step after the explorer moved; `source()` (world px) and
`camera()`; `uiRects()` (every HUD rect and open window, and the place of HUD pieces that appear later); `drawDark(ctx)`
after the world, before the HUD; `drawMeter(ctx)` after the HUD, before windows; the game's own rolls through
`torch.loot(n)`, `torch.surprise(p)`, `torch.crit(p)`; `torch.refuel()` from a torch item, shop row, pickup or rest point;
`clear()` on a new game. Optional: `lights()` (braziers, lamps), `keepClear()` (bands the meter must not cover), `avoid()`, `onTier`, `onOut`, `onRefuel`, `skin`.
Provides: light, tiers, multipliers, the darkness layer, eyes, the meter, `lint()`, `state()` / `stats()` / `lastDrawn()` /
`lastDark()`.

## Screen rules

- Darkness outside the pool = the tier's `dark` x `darkness` exactly (the judge probe reads the pixels back); the pool's
  inner radius = `sight` x 0.35 x the view diagonal, soft edge to 1.45x (pixel look: three hard bands); flicker +-4 %.
- The shown darkness eases at most 0.012 alpha per step (0.05 during the 48-step torch flare): never a one-frame jump.
- Every `uiRects()` rect is cut out of the darkness (2 layer px margin); the HUD stays exactly as bright.
- Eyes: 1 pair at darkness >= 0.55, up to 3 at >= 0.75; never on a HUD rect, an `avoid()` rect, the meter or inside the pool;
  world-anchored; they fade in over 24 steps and retreat when the light reaches them, at a torch, or at the view edge.
- Meter: 184 x 48 logical px at a 360 px tall view (pixel look 94 x 28 at 224 px); placed once off the HUD rects and
  `keepClear()`, inside its corner's half of the view (else the next corner), never moved during play; not drawn while a window covers its place. Text >= 10 x `uiScale` logical px.
- Light: drains only while `moving`, rises only on `refuel()`; `onOut` fires once each time the light reaches 0.

## Common mistakes

| symptom | fix |
|---|---|
| light drains while standing | pass the real movement of the step (`moved`), not "a key is held" |
| the HUD goes dark | `drawDark` before the HUD; list every HUD rect in `uiRects()` |
| meter on top of a boss bar or a dialogue | reserve the boss bar's place in `uiRects()`; list open windows |
| pool of light away from the hero | camera applied twice, or `source()` in screen px with a camera |
| multipliers that change nothing | each roll must call `torch.loot / surprise / crit` with the game's own base numbers |
| new damage numbers | crit damage uses the game's existing rule (usually x2); never a new base number |
| stills differ from play | `torch.step` outside the fixed step or skipped by the `?t=` fast-forward |
| `?auto=1` never ends in the dark | the autopilot must not wait for light; a dark tier only scales the dice |

## Acceptance moments

Demo `demo/index.html` (640 x 360 crypt corridor, seed 7, autopilot on, demo drain 4.5 / s so every tier shows in 45 s):

1. `?t=3400&freeze=1` Radiant: the first chest opens, +10 GOLD, LOOT x1.0; no darkness.
2. `?t=17250&freeze=1` Dim: a lurker is spotted in time (FIRST STRIKE 40 %), the sword hero strikes first.
3. `?t=26800&freeze=1` Gloom: an ambush lands a crit on the lead hero, -14 CRIT (first strike 50 %, crit 30 %).
4. `?t=33500&freeze=1` Dark: the light is out, a small pool around the mage's staff, eyes in the dark, a chest pays LOOT x1.75.
5. `?t=37700&freeze=1` the mage lights a fresh torch: the light floods back (Dark -> Lit).
6. `?t=46600&freeze=1` the iron gate: end card with gold and torches.

Host trial integrations (scratch copies): topdown (the elder relights the torch; slimes may strike first and crit) and
hd-topdown (Pell sells pitch torches; coin drops scale with loot; enemies may rush in and crit).
