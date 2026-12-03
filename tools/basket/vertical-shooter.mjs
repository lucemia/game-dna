// Basket hint for A-19 vertical-shooter: how to wire the module into an UNKNOWN game, by role, and the starter's extension points.
// Never name a host's functions here. {{key}} = parameter value chosen for this combo. (Coordinator: copy to tools/basket/vertical-shooter.mjs.)
export default {
  stage: 'systems',
  does: 'Adds a vertical scrolling shooter stage in a fixed 360 x 640 field: the ship flies freely and fires while a key is held, three power levels from capsules, a bomb that turns every enemy bullet on screen into coins pulled to the ship, enemy waves flying in as formations (line, fan, swoop, column, single), a warning and a three-phase boss, scrolling farmland, river, coast and two cloud layers, explosions, and a HUD drawn around the field. Every enemy bullet is the A-08 bullet-patterns module (bullet-patterns.js, shipped beside it, loaded first). Seeded, frame-stepped; enemies, waves and the boss are plain data with a headless checker; an autoplayer dodges along its path.',
  params: {
    lives: 'create `params.lives`', bombs: 'create `params.bombs`', power: 'create `params.power`', bulletSpeed: 'create `params.bulletSpeed`',
    density: 'create `params.density`', scroll: 'create `params.scroll` (px/s)', shipSpeed: 'create `params.shipSpeed` (px/s)', clouds: 'create `params.clouds`'
  },
  steps: [
    ['Before your game script', 'load `bullet-patterns.js` and then `vertical-shooter.js`, both unchanged (two `<script src>` tags or pasted in that order).'],
    ['How your game maps onto it (decide before coding)', 'the shooter is a mode or scene of your game (keep your title, menus and other modes); your own enemies and levels become data (`create({enemies, waves, stage})`, formats in the README: `look` one of dart / hornet / gunship / pod with a `tint`, or your own `draw(ctx, {size})` painting nose up; formations line / fan / swoop / column / single).'],
    ['Once, where the mode starts', '`stage = GameDNA_VerticalShooter.create({seed, params: {lives: {{lives}}, bombs: {{bombs}}, power: {{power}}, bulletSpeed: {{bulletSpeed}}, density: {{density}}, scroll: {{scroll}}, shipSpeed: {{shipSpeed}}, clouds: \'{{clouds}}\'}, onHit: ev => <your hit feedback>, onEvent: ev => <optional>, onEnd: (result, info) => <your results code, once>})`, then `stage.start({seed})`.'],
    ['Your fixed step (every loop that steps the game, fast-forwards included)', '`stage.setInput(x, y, fireHeld, focusHeld)` from your held keys, then `stage.update(stepMs)` once per step; `update(0)` while paused or behind a menu. Your autoplay -> `stage.setAuto(true)`.'],
    ['Your input during the mode', 'bomb key -> `stage.bomb()`; pointer down / move / up -> `stage.pointer(type, x - fieldX, y - fieldY)` in field px (a drag flies the ship 1:1 and fires); on touch screens a tap where `stage.hudHit(x, y) === \'bomb\'` bombs.'],
    ['Where the mode is drawn', 'translate to the field\'s top-left (and scale if your canvas is not in logical px), clip to 360 x 640, `stage.drawWorld(ctx)`, your effects, `stage.drawFieldUI(ctx)`; restore; then `stage.drawHUD(ctx, {W, H, field: {x, y, w: 360, h: 640}, mode: \'side\' | \'strips\' | \'overlay\', hi, touch})` in your canvas space. The field never changes size with the window.'],
    ['Where the stage ends', 'in `onEnd(result, info)` (\'win\' | \'lose\', `info.score`, `info.kills`, `info.coins`): run your existing results / game-over code exactly once.']
  ],
  gotchas: [
    'No enemy bullets, or an error at create -> `bullet-patterns.js` is missing or loads after `vertical-shooter.js`.',
    'Everything is offset or doubled -> the field translation applied twice (once by you, once by a camera); translate once, clip to 360 x 640.',
    'The game differs on a phone -> the field was resized to the window; keep 360 x 640 and let only the HUD layout change.',
    'Enemies pop in on screen -> placed by hand; use the wave data or `stage.spawn(group)`: formations start outside the field.',
    'The stage freezes behind menus forever or runs while paused -> `update` must be called every step, with 0 while stopped.',
    'A bomb that clears bullets without coins -> you called the A-08 `cancel()` yourself; call `stage.bomb()`.',
    '`?t=` stills differ from play -> anything you draw on top must be advanced in the step, not in render.'
  ],
  checks: [
    'The ship flies in from the bottom, moves with your keys, fires while fire is held; waves fly in from outside the field as lines, swoops and fans.',
    'A P capsule raises the power (2, 4, 6 bolts); the bomb turns every enemy bullet into coins that fly into the ship.',
    'After the last wave: WARNING, the boss and its bar, phases at 66 % and 33 %; STAGE CLEAR runs your results once; losing every ship runs your game over once; your autoplay still finishes.'
  ],
  selfcheck: [
    'Both module files byte-identical, bullet-patterns.js first.',
    'Trace one hit: bolt -> `onHit` (target \'e<n>\') -> kill event -> coin -> score.',
    'Worked example: at power 2 a volley is four bolts (0, 0, -7, +7 degrees) every 85 ms; a dart (4 HP) dead ahead takes 2 per volley.'
  ],
  // Starter basket (FORMAT v1.2): the documented extension points of starter/index.html (see starter/README.md).
  starter: {
    name: 'Copper Gale',
    modules: 'in the ADDONS SLOT `<script>` (pasted unchanged) or as `<script src>` tags right above it (`bullet-patterns.js` is already loaded by the starter: never load it twice)',
    register: 'push it onto `GAME.addons` in the ADDONS SLOT `<script>` of `index.html` (it runs before the game boots, so addons see the first run and every `?t=` frame) (hooks: `onHit(ev, game)`, `onKey(key, game)`, `update(game, info)`, `draw(g, layer, game)`, `drawUI(g, game)`, `onRunStart(game)`, `onRunEnd(result, info, game)`, `onScene`, `onEvent`, `onKill`, `onWave`, `onWaveClear`, `onBoss`). New enemies and waves go in the same slot through `GAME.addEnemy(id, def)` and `GAME.addWave(def, {after | before})`. **Unit positions:** use the live `GAME.anchor(id)` (`\'hero\'` or an enemy id `\'e<n>\'`, canvas logical px where it is drawn this frame) and avoid `GAME.uiRects()` (boss bar, banners, HUD cards)',
    hit: '`onHit(ev, game)` runs on the frame of every HP change, after the module applied it: `ev = {kind: \'damage\', target (\'hero\' or \'e<n>\'), enemy, source (\'shot\' | \'bomb\' | \'bullet\' | \'contact\'), amount, hpBefore, hpAfter, killed, x, y (FIELD px; use GAME.anchor(ev.target) for canvas px), boss}`; for the ship HP = ships left. Read-only; bolts hit 12-14 times a second at full power. Helpers: `GAME.shake(px)`, `GAME.flash(color, frames, alpha)`, `GAME.hitStopMs(ms)`',
    draw: '`draw(g, layer, game)` with `layer === \'fx\'`: the logical canvas (scaled to the backing store, NOT translated to the field: use canvas px from `GAME.anchor`), clipped to the field, during a run, after the world and the A-08 bullets, before the field UI (pop-ups, boss bar, banners) and the HUD',
    rects: '`GAME.uiRects()` (the field\'s bossBar and banner, the HUD cards score / ships / bombs / power / wave / bossCard / controls, or in portrait strips score / wave / status / power / bombButton, plus the starter\'s title / results / paused panels; logical px, last drawn frame) and `GAME.unitRects()` (the ship and every on-screen enemy box with `id`)',
    field: '`GAME.fieldRect()` = `{x, y, w: 360, h: 640}` in logical canvas px (it moves with the window layout: read it every frame)',
    anchor: '`GAME.anchor(id)` -> `{x, y, cy, top, left, w, h, footY, dead}` where the craft is drawn this frame (canvas logical px); `\'hero\'` or `\'e<n>\'` (from `ev.target` or `GAME.V.enemies()`); a killed enemy keeps answering with `dead: true`',
    clock: '`update(game, info)` runs every tick of every scene; `info.dt` is 16.67 ms, 0 while paused (Esc) or in hit-stop',
    reset: '`onRunStart(game)`',
    builtins: { numbers: 'the starter draws no damage numbers (nothing to turn off); keep `GAME.flags.builtinFlash` and `builtinShake` unless the addon flashes or shakes itself' },
    keep: '`?auto=1`, `?t=<ms>&freeze=1`, `?seed=`, `?speed=`, keys P (autoplay), Z (fire, start), X (bomb), Shift (focus), Esc (pause), arrows / WASD through `GAME.held`, drag to fly and the touch bomb button',
    traceFrom: 'the hit site (`onHit` during an autoplay run: one bolt on a dart, one bolt on the boss)',
    autoCheck: '`?auto=1` still plays seed 7 to STAGE CLEAR',
    // the shooter kit (+ C-11 damage-pop + E-02 hit-sparks, combos/starter-vertical-shooter+damage-pop+hit-sparks, cold 3/3 with this rule; without it hit-stop on every bolt doubled the run)
    comboRules: [{ when: ['damage-pop', 'hit-sparks'], text: '**Hit-stop only on kills:** this is a shooter whose bolts hit 12-14 times a second, so a freeze on every hit doubles the length of a run. Both addons ask for hit-stop (`onHitStop(ms)` in damage-pop and hit-sparks): forward a request to `GAME.hitStopMs(ms)` only while handling a hit that killed its target (`ev.killed`, including the boss\'s last hit) or is a critical; ignore every other request. Ordinary hits still get their sparks and numbers, with no freeze. Keep at most one shake source per hit (see Common mistakes). Check: with `?auto=1` a full run takes about as long as the original starter (within 10%).' }]
  },
  offers: {
    'hit-site': 'Every HP change of the stage goes through `onHit(ev)` on its frame: `{kind, target, enemy, source, amount, hpBefore, hpAfter, killed, x, y (field px), boss}`.',
    'freeze': '`stage.hitStop(ms)` (or `update(0)`) freezes the stage, bullets included; `stage.pause(true)` stops it.',
    'ui-rects': '`stage.uiRects()` lists the boss bar and banners (field px) and the HUD cards (canvas px) of the last drawn frame.',
    'anchor': '`stage.anchor(id)` -> `{x, y, cy, top, left, w, h, footY, dead}` in field px; `stage.unitRects()` = the ship and on-screen enemies with ids.',
    'battle-start': 'A stage starts at `stage.start({...})`.'
  }
};
