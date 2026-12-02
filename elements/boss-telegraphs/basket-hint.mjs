// Basket hint for A-22 boss-telegraphs: how to wire the module into an UNKNOWN real-time game, by role.
// (The coordinator copies this file to tools/basket/boss-telegraphs.mjs.)
// The module never changes the game's numbers: it decides who is inside a shape when it resolves and calls the game's own hit.
export default {
  stage: 'effects',
  does: 'The boss announces every attack on the ground first: a red circle, cone or line fills up over its warning time (never under {{minTelegraphMs}} ms) and only hits whoever still stands inside when it is full, through the game\'s own damage function and number. A segmented boss bar with phase notches; crossing a notch shows a PHASE banner, a short pause, then a faster attack cycle. Attack patterns are plain JSON data.',
  params: {
    minTelegraphMs: 'create `params.minTelegraphMs`', speedUp: 'create `params.speedUp` (keep `data`)', color: 'create `params.color`',
    bar: 'create `params.bar`', banner: 'create `params.banner`', mode: 'create `params.mode` and `pattern` (`top` top-down, `side` side view)',
    scale: 'create `params.scale` (the game\'s tile size / 40)', style: 'create `params.style` (keep `auto`)'
  },
  steps: [
    ['Once, after the boss and the hero exist (a variable declared before the first step)',
      '`tg = GameDNA_BossTelegraphs.create({view: {w: VIEW_W, h: VIEW_H}, pattern: \'{{mode}}\', name: <boss name>, params: {mode: \'{{mode}}\', scale: {{scale}}, minTelegraphMs: {{minTelegraphMs}}, color: \'{{color}}\', bar: \'{{bar}}\'}, boss: () => <in the fight ? {x: feet x, y: feet y, hp, maxHp} : null>, targets: () => [<hero: {id, x, y, r} top-down or {id, x, y, w, h} side view, world px>], onHit: (id, info) => <the existing hero-damage call with the boss\'s existing number>, camera: () => ({x: camX, y: camY}), uiRects: () => [<permanent HUD rects>], avoid: () => [<hero and boss screen rects>]})`.'],
    ['The fixed play step (also reached by ?t= fast-forward and ?auto=1), after the world moved', '`tg.step(STEP_MS);` only while playing (not title, dialogue, pause).'],
    ['World draw, inside the camera transform', '`tg.drawGround(ctx)` right after the floor / tiles, before any character.'],
    ['HUD', '`tg.drawHud(ctx)` after the HUD; skip drawing the game\'s own boss bar while the module\'s bar is on (keep its code).'],
    ['New game / restart', '`tg.clear()` (guard it if the instance does not exist yet).'],
    ['Autopilot (if any)', 'Before chasing the boss: `const e = tg.escape(<hero x, y, r or the hero box>)`; while `e` is not null steer toward `e`; never step where `tg.danger(...) >= 0`.']
  ],
  gotchas: [
    'Shapes far from the boss -> camera added or subtracted twice; `boss()` and `targets()` both in world px.',
    'Hits outside the shape, or never -> `targets()` in other units or the hero\'s draw box instead of its hit size.',
    'Damage numbers changed -> `onHit` must call the game\'s existing damage function with the existing value.',
    'Shapes cover the characters -> `drawGround` must come before the sprites.',
    'Stills differ from play -> `tg.step` outside the fixed step or not reached by the ?t= fast-forward.',
    '`?auto=1` dies in the boss fight -> the autopilot ignores `escape()` or walks back into `danger()`.'
  ],
  checks: [
    'In the boss fight a red shape appears, fills for at least {{minTelegraphMs}} ms, flashes, and only then the hero loses the game\'s usual damage, only if inside.',
    'The bar shows notches; each crossing shows one PHASE banner, then faster attacks; `?auto=1` still ends; restart clears everything.'
  ],
  selfcheck: [
    '`tg.step` is in the ONE fixed play step and `tg` exists before the first step; `boss()` returns null outside the fight.',
    '`onHit` uses an existing damage number; the game\'s damage function keeps its invulnerability frames.',
    'Walk one attack: 1100 ms = 66 steps; at phase speed 1.5 it is 44 steps, still >= 36 (600 ms).'
  ],
  offers: {
    'hit-site': { title: 'boss hits', text: 'Each resolved shape calls `onHit(id, info)` once per target per attack: put other hit effects (numbers, sparks, shake) in the same place as the game\'s damage call there.' }
  },
  wants: {
    'ui-rects': { title: 'UI rects', text: 'Return them from `uiRects()` too (logical px), so the boss bar and the banner stay off those windows.', check: 'The boss bar never sits on another element\'s HUD.' },
    'battle-start': { title: 'reset', text: 'Call `tg.clear()` there.' },
    'freeze': { title: 'paused steps', text: 'Call `tg.step()` only on world steps that actually run (after hit-stop or slow-motion gates return), so warnings keep their length in world time.' }
  }
};
