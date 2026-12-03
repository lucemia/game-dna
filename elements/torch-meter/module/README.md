# torch-meter.js (J-10 Torchlight risk meter), module v1.0.0

One plain script, no dependencies, Canvas 2D only (no WebGL), ASCII only. Defines `window.GameDNA_TorchMeter`. Include it
verbatim (a `<script src>` or pasted into the game's own `<script>`); do not rewrite it.

The explorer's light runs from 100 to 0 **while it moves** and comes back when a torch is lit. The light falls through tiers
(plain data). Each darker tier draws a darker screen with a smaller pool of light around the torch and reports bigger
multipliers for **loot**, enemy **surprise** (first strike, ambush) and enemy **crits**. The module never touches the game's
numbers: the game asks `torch.loot(n)`, `torch.surprise(p)`, `torch.crit(p)` inside its OWN rolls. The HUD is never darkened.
Everything advances in `step()`; the draw calls only paint, so `?t=<ms>&freeze=1` stills match live play.

## Integration (generic, 15 lines)

```js
const torch = GameDNA_TorchMeter.create({
  view: { w: VIEW_W, h: VIEW_H },                         // logical canvas size (the size the HUD is drawn in)
  params: { drainPerSec: 1, torchAmount: 60, meter: 'bottom-left' },
  source: () => ({ x: hero.x, y: hero.y - HERO_H / 2 }),   // the torch-bearer, world px
  camera: () => ({ x: cam.x, y: cam.y }),                 // world -> screen offset (leave out if there is no camera)
  uiRects: () => [HUD_PANEL, GOAL_BOX, BOSS_BAR_PLACE].concat(openWindowRects()),   // logical screen px
  avoid: () => [heroScreenRect].concat(enemyScreenRects)  // optional: no eyes on characters
});
// fixed play step, after the hero moved:   torch.step(STEP_MS, heroMovedThisStep);
// after the world, before the HUD:   torch.drawDark(ctx);      after the HUD, before windows:   torch.drawMeter(ctx);
// in the game's own rolls:   gold = Math.round(torch.loot(gold));   if (rng() < torch.surprise(0.1)) enemyActsFirst();
//                            const crit = rng() < torch.crit(0.05);
// a torch item / shop row / rest point:   torch.refuel();          new game / restart:   torch.clear();
```

## API

| call | what |
|---|---|
| `create(options)` | options below; returns the instance |
| `step(dt, moving)` | one fixed world step (dt ms). `moving`: `true` / `false`, or 0..2 (share of normal speed). Light drops by `drainPerSec * dt/1000 * moving`; nothing drains when `moving` is false or missing. Call it on the map / in the dungeon, not in menus or dialogue |
| `refuel(n?)` | light a torch: +`n` (default `torchAmount`), max 100; a flare, the eyes retreat |
| `spend(n)`, `set(v)` | take light away (a trap, a gust) / set it |
| `light()`, `tier()`, `tiers()`, `mult()` | light 0..100; `{index, name, dark, sight, loot, surprise, crit, color, last}`; the table; `{loot, surprise, crit, sight, dark, tier}` |
| `loot(n)`, `surprise(p)`, `crit(p)`, `apply(kind, v)` | the hooks: `n * loot` (not rounded), `p * surprise` and `p * crit` clamped to 0..1; counted in `stats().applied` |
| `drawDark(ctx)` | the darkness layer, eyes and the warm glow, in logical screen px under the current transform. After the world, before the HUD. Every `uiRects()` rect is cut out of it |
| `drawMeter(ctx)` | the meter (flame, tier name, %, gauge with tier ticks, loot / surprise / crit chips). Placed once, off `uiRects()` and `keepClear()`, in its corner's half of the view (else the next corner), never moves during play; not drawn while a `uiRects()` rect covers its place |
| `draw(ctx)` | both |
| `clear()`, `layout()` | new game (light back to `startLight`); forget the meter's place (after a resize) |
| `meterRect()`, `state()`, `stats()`, `lastDrawn()`, `lastDark()`, `setParams(p)`, `setTiers(t)`, `params()` | layout, checks and judges |
| `GameDNA_TorchMeter.lint(tiers)`, `.tierOf(tiers, light)`, `.presets` | static helpers |

**Options:** `view` (`{w, h}` or a function), `canvas`, `params`, `tiers` (a preset name or an array), `source()`, `camera()`,
`lights()` (`[{x, y, r}]` world px: braziers, lamps; each punches its own pool), `uiRects()`, `keepClear()` (rects the meter must
not cover that are not HUD, e.g. a banner band; not cut out of the darkness), `avoid()`, `onTier(now, before,
{why, light})`, `onOut({light, tier})` (once each time the light reaches 0), `onRefuel({amount, light})`, `skin` (a GameDNA skin
id or object; without `skin-api.js` the module draws its own look).

**Params:** `drainPerSec` 1 (0-50), `torchAmount` 60, `startLight` 100, `tiers` five / four, `darkness` 1 (0-1.5, scales the
table), `meter` bottom-left / bottom-right / top-left / top-right / off, `tint` warm / cold / none, `eyes` on / off, `style`
auto / pixel / smooth (auto = pixel when the view is 270 px tall or less: banded light rings, 5x7 font), `uiScale` (auto),
`reduced` system / on / off (no flicker), `seed`.

## Tier data

```json
[ { "name": "Radiant", "above": 75, "dark": 0.00, "sight": 1.00, "loot": 1.00, "surprise": 1.00, "crit": 1.00, "color": "#ffe7a0" },
  { "name": "Dim",     "above": 25, "dark": 0.48, "sight": 0.66, "loot": 1.25, "surprise": 1.60, "crit": 1.25 },
  { "name": "Dark",    "above": null, "dark": 0.86, "sight": 0.36, "loot": 1.75, "surprise": 2.50, "crit": 2.00 } ]
```

Brightest first. A tier holds while `light > above`; the last tier has `above: null` and holds the rest, light 0 included.
`dark` = darkness outside the pool (0..0.92, never pitch black), `sight` = the pool's size (0.15..1). `lint()` rejects a
table where darkness does not rise, sight does not shrink, or loot / surprise / crit fall from one tier to the next, and
one where the darkest tier pays no more loot or raises no risk. The repo's `checks/tier-check.mjs my-tiers.json` adds a
simulation (every tier visited in order, each lasting at least 8 s of walking at drain 1, one torch leaves the last tier).

## Screen rules

- The darkness eases (at most 0.012 alpha per step; 0.05 during a torch flare): a tier change never pops in one frame.
- Pixels away from the pool are darkened by exactly the tier's `dark` x `darkness`; the HUD rects are cut out.
- Eyes (1 pair in tiers with darkness >= 0.55, 3 at >= 0.75) open beyond the pool, off `uiRects()`, `avoid()` and the meter,
  anchored to the world; they retreat when the light reaches them or a torch is lit.
- The meter is 184 x 48 logical px at 360 px view height (94 x 28 px in the pixel look), text >= 10 px x `uiScale`.

## Robustness

Never throws from `step` or the draw calls (callbacks wrapped; `stats().errors`). A broken tier table is rejected
(`stats().lastError`) and the five-tier preset is used. Junk rects and lights are skipped. No `Math.random`, no wall clock.

## Self-check without a browser

1. `torch.step(STEP_MS, moved)` sits in the ONE fixed play step after the explorer moved, and the `?t=` fast-forward and
   `?auto=1` reach it; `moved` is the real movement of this step (not "a key is held"), so standing still never drains.
2. `source()` and `camera()`: world px minus camera = where the torch-bearer is drawn (check one example by hand).
3. `drawDark` runs after the world and BEFORE the HUD; `uiRects()` lists every HUD rect and open window, and reserves the
   place of HUD pieces that appear later (a boss bar), so the meter is not placed there.
4. Every multiplier goes through the game's own roll: `Math.round(torch.loot(base))`, `rng() < torch.surprise(p)`,
   `rng() < torch.crit(p)`; no new damage numbers; the game's random function, not `Math.random`.
5. Something lights a torch (`refuel()`), and `?auto=1` still ends when the light is 0 for the rest of the run.
6. Walk one example: drain 1/s, 60 steps of walking = -1 light; at light 20 (Gloom) `loot(10)` = 15, `surprise(0.1)` = 0.2.
