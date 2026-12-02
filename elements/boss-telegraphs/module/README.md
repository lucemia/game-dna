# boss-telegraphs.js (A-22 Boss telegraphs & phase bar), module v1.0.0

One plain script, no dependencies, ASCII only. Defines `window.GameDNA_BossTelegraphs`. Include it verbatim (a `<script src>`
or pasted into the game's own `<script>`); do not rewrite it.

A boss's attacks are announced on the ground first: a circle, cone or line appears, fills over its warning time and only
hits when full. The module decides **who is inside the shape at that moment** and calls the game's own hit function once per
target per attack. It never touches the game's HP, damage numbers or objects. A segmented boss bar shows the phases;
crossing a notch shows a PHASE banner, waits a beat, then the pattern speeds up (never below `minTelegraphMs`).
Everything advances in `step()`; the draw calls only paint, so `?t=<ms>&freeze=1` stills match live play.

## Integration (generic, 15 lines)

```js
const tg = GameDNA_BossTelegraphs.create({
  view: { w: VIEW_W, h: VIEW_H },                       // logical canvas size (the size the HUD is drawn in)
  pattern: 'top',                                        // 'top' | 'side' preset, or your own pattern object (below)
  name: 'Boss name', params: { mode: 'top', scale: TILE / 40 },
  boss: () => bossFighting ? { x: boss.x, y: boss.y, hp: boss.hp, maxHp: boss.maxHp } : null,   // feet point, world px
  targets: () => [{ id: 'hero', x: hero.x, y: hero.y, r: hero.radius }],                         // or {id, x, y, w, h}
  onHit: (id, info) => hurtHero(BOSS_DAMAGE, boss),     // the game's OWN damage call and number
  camera: () => ({ x: cam.x, y: cam.y }),               // only for lastDrawn() / judges
  uiRects: () => [HUD_PANEL_RECT, GOAL_BOX_RECT],       // permanent HUD rects, logical screen px
  avoid: () => [heroScreenRect, bossScreenRect]          // optional: keep the PHASE banner off the characters
});
// fixed play step, after the world moved:   tg.step(STEP_MS);
// world draw (camera applied), after the floor, before characters:   tg.drawGround(ctx);
// after the HUD:   tg.drawHud(ctx);          new game / restart:   tg.clear();
```

## API

| call | what |
|---|---|
| `create(options)` | options below; returns the instance |
| `step(dt)` | one fixed world step. Call it once per play step (also inside `?t=` fast-forward and `?auto=1`), not in menus or dialogue. Counts steps, not wall time |
| `drawGround(ctx)` | the telegraphs, in **world coordinates** (call inside the camera transform, after the floor, before characters) |
| `drawHud(ctx)` | boss bar and PHASE banner, in logical screen px (after the game's HUD) |
| `draw(ctx)` | both, for games without a camera |
| `clear()` | forget everything (new game, restart, respawn at a checkpoint before the boss) |
| `escape(x, y, r[, opt])` / `escape({x, y, w, h}[, opt])` | for autopilots: `null` when the point / box is outside every filling shape, otherwise the nearest safe point `{x, y, dist, ms}` (side view: left / right only). `opt.margin` (6), `opt.canStand(x, y)` |
| `danger(x, y, r)` / `danger(box)` | ms until the soonest filling shape covering it resolves, or `-1` |
| `phase()`, `busy()` | current phase (1-based); an attack is in progress |
| `telegraphs()` | live shapes `{id, attack, type, state: fill / burst / cancel, x, y, r, a, half, len, w, dome, k, framesLeft, windup, hits, shape}` |
| `state()`, `stats()`, `lastDrawn()`, `barRect()` | for checks and judges (`stats().minFrames` = the shortest warning seen, in steps) |
| `setParams(p)`, `setPattern(p)`, `pattern()`, `params()`, `minFrames()` | |
| `GameDNA_BossTelegraphs.inside(shape, target)`, `.lint(pattern)`, `.presets` | static helpers |

**Options:** `view`, `canvas`, `pattern`, `name`, `params`, `boss()`, `targets()`, `onHit(id, info)` (info: `attack, phase, shape,
telegraph, frames`), `onResolve(r)` (every shape: `hits`), `onAttack(a)` (wind-up starts: play the boss's wind-up pose),
`onPhase(n, info)`, `camera()`, `uiRects()`, `avoid()`, `barRect` (force the bar rect), `canStand(x, y)`, `skin`.

**Params:** `minTelegraphMs` 600 (300-3000), `speedUp` `'data'` or a factor per phase, `color` red / orange / magenta, `bar`
top / bottom / off, `banner` on / off, `mode` top / side, `scale` (multiplies every size in the pattern), `style` auto / pixel /
smooth (auto = pixel when the view is 270 px tall or less), `phasePauseMs` (`'banner'`), `firstDelayMs` (`'data'`), `seed`.

## Pattern data

```json
{ "name": "Boss", "minTelegraphMs": 600, "firstDelayMs": 1200,
  "phases": [ { "at": 1, "label": "PHASE 1", "speed": 1, "cycle": ["slam", "fan"] },
              { "at": 0.5, "label": "PHASE 2", "title": "ENRAGED", "speed": 1.3, "cycle": ["fan", "slam"] } ],
  "attacks": {
    "slam": { "windupMs": 1100, "recoverMs": 1200, "shapes": [ { "type": "circle", "at": "boss", "r": 90 } ] },
    "fan":  { "windupMs": 1000, "recoverMs": 1200, "shapes": [ { "type": "cone", "at": "boss", "aim": "target", "r": 220, "spread": 34, "turn": -45 },
                                                               { "type": "cone", "at": "boss", "aim": "target", "r": 220, "spread": 34, "turn": 45 } ] } } }
```

- `phases[i].at`: the HP fraction at which phase i starts (first = 1, then descending); `speed` divides wind-up and recovery.
- shape `type`: `circle` (`r`), `cone` (`r`, `spread` degrees), `line` (`length`, `width`); `at`: `boss` | `target` (where the
  target stood when the shape appeared) | `point` (`pos: [x, y]`); `aim`: `target` | `facing` | degrees; `turn` degrees;
  `offset: [dx, dy]`, `ahead`, `delayMs` (stagger inside one attack). Side view: circles are domes on the floor, `lift` raises
  the apex (lines default to sitting on the floor), `turn` tips a shape upward.
- `lint(pattern)` rejects bad data and any telegraph that, at the fastest phase using it, is shorter than `minTelegraphMs`.
  `checks/pattern-check.mjs my.json` (repo) adds the simulated min-frames, dodge-rate and threat checks; a pattern's
  optional `"check"` block gives the arena, hero size and speed.

## Robustness

Never throws from `step` or the draw calls (callbacks are wrapped; `stats().errors`). Junk `boss()` / `targets()` results are
skipped. `boss()` returning `null` cancels the pending shapes (no hit); `hp <= 0` or `alive: false` ends the fight and fades
the bar. The bar is placed once when the fight starts (off the `uiRects`, narrowed or moved down if needed) and never moves
during play. The banner is placed once when it appears, clear of `uiRects` and `avoid()`; a character that walks under it
shows through. No `Math.random`, no wall clock.

## Self-check without a browser

1. `tg.step` sits in the ONE fixed play step, after the boss and hero moved; it is not called on the title, in dialogue or
   pause windows, and it IS reached by the `?t=` fast-forward loop and `?auto=1`.
2. `boss()` and `targets()` use the same world coordinates (both camera-free); the target size is the hero's hit size.
3. `onHit` calls the game's existing damage function with the existing number (no new damage values); it respects
   invulnerability frames because the game's function already does.
4. `drawGround` runs inside the camera transform before the characters; `drawHud` after the HUD; the game's own boss bar is
   not drawn twice (hide it while `bar` is on, or set `bar: 'off'`).
5. Walk one attack: windup 1100 ms at 60 steps/s = 66 steps; at phase speed 1.5 it is 44 steps, still >= 36 (600 ms).
6. If the game has an autopilot, before chasing the boss it steps toward `tg.escape(...)` while that is not null and never
   walks into a point where `tg.danger(...) >= 0`, so `?auto=1` still finishes.
