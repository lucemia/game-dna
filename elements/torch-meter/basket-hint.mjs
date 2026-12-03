// Basket hint for J-10 torch-meter: how to wire the module into an UNKNOWN game, by role.
// (The coordinator copies this file to tools/basket/torch-meter.mjs.)
// The module never changes the game's numbers: it reports the light tier's multipliers; the game's own rolls apply them.
export default {
  stage: 'effects',
  does: 'The explorer\'s light runs from 100 to 0 while it walks ({{drainPerSec}} per second of movement) and a torch brings back {{torchAmount}}. Each darker tier ({{tiers}} tiers) draws a darker screen with a smaller pool of light around the torch-bearer and reports bigger multipliers for loot, enemy first strikes and enemy crits; the game applies them in its own rolls. A meter shows the flame, the tier and the multipliers; the HUD is never darkened.',
  params: {
    drainPerSec: 'create `params.drainPerSec`', torchAmount: 'create `params.torchAmount` (also the default of `refuel()`)', tiers: 'create `params.tiers`',
    darkness: 'create `params.darkness`', meter: 'create `params.meter`', tint: 'create `params.tint`', eyes: 'create `params.eyes`', style: 'create `params.style` (keep `auto`)'
  },
  steps: [
    ['Once, before the first step (a variable declared before the loop)',
      '`torch = GameDNA_TorchMeter.create({view: {w: VIEW_W, h: VIEW_H}, params: {drainPerSec: {{drainPerSec}}, torchAmount: {{torchAmount}}, tiers: \'{{tiers}}\', meter: \'{{meter}}\', tint: \'{{tint}}\'}, source: () => <torch-bearer world px>, camera: () => ({x: camX, y: camY}), uiRects: () => [<every HUD rect, the place of HUD pieces that appear later, open windows>], avoid: () => [<hero and enemy screen rects>]})`.'],
    ['The fixed play step, after the explorer moved (also reached by ?t= fast-forward and ?auto=1)', '`torch.step(STEP_MS, movedThisStep)` only while exploring; `movedThisStep` = the explorer really moved.'],
    ['World draw', '`torch.drawDark(ctx)` after the world, BEFORE the HUD.'],
    ['HUD', '`torch.drawMeter(ctx)` after the HUD, before windows and dialogue boxes.'],
    ['Loot, first-strike and crit rolls (the game\'s own random function)', 'loot `Math.round(torch.loot(amount))`; ambush / first strike `rng() < torch.surprise(base)`; enemy crit `rng() < torch.crit(base)` with the game\'s existing crit rule.'],
    ['An item, shop row, pickup or rest point', '`torch.refuel()` lights a fresh torch (never change what an autopilot buys).'],
    ['New game / restart', '`torch.clear()`.']
  ],
  gotchas: [
    'Light drains while standing -> pass the real movement of the step, not a held key.',
    'The HUD goes dark -> `drawDark` before the HUD, every HUD rect in `uiRects()`.',
    'Meter on a boss bar -> reserve the bar\'s place in `uiRects()` from the start.',
    'Pool of light away from the hero -> camera applied twice or missing.',
    'Multipliers do nothing -> each roll must call `torch.loot / surprise / crit` with the game\'s own base number.',
    'Stills differ from play -> `torch.step` outside the fixed step or skipped by the ?t= fast-forward.'
  ],
  checks: [
    'Walking lowers the light, standing does not, a torch raises it with a flare; each tier darkens the screen and shrinks the pool; the HUD stays exactly as bright.',
    'In a dark tier loot is bigger and enemies strike first and crit more often through the game\'s own rolls; `?auto=1` still ends with the light at 0.'
  ],
  selfcheck: [
    '`torch` exists before the first step; `torch.step` is in the ONE fixed step after movement; `drawDark` before the HUD, `drawMeter` after it.',
    'Walk one example: drain 1/s, 60 steps of walking = -1 light; at light 20 (Gloom) `loot(10)` = 15 and `surprise(0.1)` = 0.2.'
  ],
  // Starter baskets (combine.mjs --starter): the addon section below replaces the generic steps; `with.<starter id>` adds the
  // starter's own space, pace and check (expedition-crawl: cold test 2026-12-03 gothic-core 2/3, source in screen px and an
  // impossible 'ends at 0' check).
  addon: {
    steps: [
      ['Once, in the registration slot (before boot)',
        '`torch = GameDNA_TorchMeter.create({view, params: {drainPerSec: {{drainPerSec}}, torchAmount: {{torchAmount}}, tiers: \'{{tiers}}\', meter: \'{{meter}}\', tint: \'{{tint}}\'}, source, camera, uiRects, avoid})`; `source()` is the torch-bearer in WORLD px and `camera()` the world -> view offset, so `source() - camera()` is where the bearer is drawn in the px `drawDark` paints in. {{with.space}}'],
      ['The fixed play step (also reached by ?t= fast-forward and ?auto=1)', '`torch.step(stepMs, moved)` only while exploring; `moved` = the party really moved this step. {{with.step}}'],
      ['Darkness and meter', '`torch.drawDark(ctx)` after the world, before every bar and HUD panel; `torch.drawMeter(ctx)` after the HUD. {{with.draw}}'],
      ['Rolls', 'Multipliers only through the game\'s own rolls. {{with.rolls}}'],
      ['Torches and new runs', '`torch.refuel()` where the game lights a torch, `torch.clear()` on a new run. {{with.refuel}}']
    ],
    gotchas: [
      'Pool of light away from the leader, eyes on units -> `source()` returned screen px without `camera()` (or the camera twice); check `source() - camera()` against where the leader is drawn.',
      'Light drains while standing -> pass the real movement of the step, not a held key.',
      'Never add actions, rules, autopilot purchases or torch uses, and never change the game\'s pacing (walk speed, drain, route) to make a check pass; if a check cannot be met, report it.'
    ],
    checks: [
      'Walking lowers the light, standing does not, a torch raises it with a flare; each tier darkens the screen and shrinks the pool; the HUD stays exactly as bright.',
      'In a dark tier loot is bigger and enemies strike first and crit more often through the game\'s own rolls. {{with.autoCheck}}'
    ],
    selfcheck: [
      '`torch` exists before the first step; `torch.step` is in the ONE fixed step after movement; `drawDark` before the HUD, `drawMeter` after it.',
      'Walk one example: drain {{drainPerSec}}/s, 60 steps (1 s) of walking = -{{drainPerSec}} light; at light 20 (Gloom) `loot(10)` = 15 and `surprise(0.1)` = 0.2. {{with.selfcheck}}'
    ],
    with: {
      'expedition-crawl': {
        // Seed 13 under ?auto=1 walks about 56.8 s (onStep dx != 0) and lights no torch when builtinLight is false.
        // Five tiers: Gloom below 25, Dark at 0. Drain 2.85/s = the starter's own built-in pace (lightPerSeg 9 per 600 px
        // segment at walkSpeed 190 px/s): Gloom from ~26 s, Dark (light 0) from ~35 s, ~22 s of walking in the dark.
        params: { drainPerSec: 2.85 },
        space: 'Here the world is the abbey hall as drawn: `o = GAME.I.toScreen(0, 0)` is the hall origin in canvas px, `v = GAME.viewRect()`. `view: () => ({w: v.w, h: v.h})`; `camera: () => ({x: v.x - o.x, y: v.y - o.y})`; `source()` = the living hero with the lowest rank (the front, the torch-bearer): `a = GAME.anchor(id)`, return `{x: a.x - o.x, y: a.top + a.h * 0.3 - o.y}` (null while `GAME.I` or the anchor is missing). Draw the torch translated to the view (`g.translate(v.x, v.y)`, clipped to `v`), so `uiRects()` / `avoid()` are `GAME.uiRects()` / `GAME.unitRects()` minus `v.x, v.y`, plus each unit\'s `GAME.barSlot(id)` rects.',
        step: 'Set `moved = true` in `onStep(info)` when `info.dx !== 0`; in `update(game, info)`, when `game.scene === \'play\'` and `info.dt > 0`, call `torch.step(info.dt, moved)` and reset `moved`. drainPerSec {{drainPerSec}} per second of walking is the starter\'s own light pace (its built-in light lost 9 per 600 px segment at 190 px/s); keep it.',
        draw: 'Set `GAME.flags.builtinLight = false` in the ADDONS SLOT; `drawDark` in `draw(g, \'dark\', game)`, `drawMeter` in `drawUI(g, game)` during `play`.',
        rolls: '`modLoot(mult)` -> `torch.loot(mult)`; `modSurprise(chance)` -> `torch.surprise(chance)` (a probability); `modCrit(chance, info)` is in percent points: for `info.side === \'b\'` return `torch.crit(chance / 100) * 100`, heroes unchanged.',
        refuel: 'Refuel on the starter\'s `torch` event (`onEvent`, key T or the torch button; it already spends the torch), `torch.clear()` in `onRunStart`. Do not make the autoplayer light torches.',
        autoCheck: '`?auto=1` (seed 13, about 57 s of walking, no torch lit) reaches the Dark tier (light 0) at least once, about 35 s into the walking, and the run still ends on the results scene.',
        selfcheck: 'Seed 13: 100 / {{drainPerSec}} = about 35 s of walking to light 0, inside its about 57 s.'
      }
    }
  },
  offers: {
    'ui-rects': { title: 'torch meter', text: 'The meter\'s rect is `torch.meterRect()` (logical px): add it to other elements\' `uiRects()` so nothing is placed on it.' }
  },
  wants: {
    'ui-rects': { title: 'UI rects', text: 'Return them from the torch\'s `uiRects()` too, so they are never darkened and the meter is placed off them.', check: 'No other element\'s HUD is darkened by the torchlight.' },
    'battle-start': { title: 'reset', text: 'Call `torch.clear()` only on a new game, not at every battle: the light carries over.' },
    'freeze': { title: 'paused steps', text: 'Call `torch.step()` only on world steps that actually run (after hit-stop or slow-motion gates return).' }
  }
};
