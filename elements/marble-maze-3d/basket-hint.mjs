// Basket hint for N-07 marble-maze-3d: how to wire the module into an UNKNOWN game, by role, and the starter's extension points.
// Never name a host's functions here. {{key}} = parameter value chosen for this combo.
// (Coordinator: copy to tools/basket/marble-maze-3d.mjs.)
export default {
  stage: 'systems',
  does: 'Adds a tilting marble maze in 3D (three.js 0.149.0): a board floating in the sky that the player tilts with keys, a drag stick or the phone tilt; a glass marble rolls under gravity (its own fixed-step physics: a rolling sphere on a tilted plane, wall bounces, tipping over hole rims and edges), falls back to the last checkpoint, collects gems that open a goal cup, rides plank platforms across gaps. Levels are text maps plus platform data; a level check runs an autoplay route on the real physics headless (also in Node). The camera leans slightly with the board.',
  params: {
    level: 'the built-in level id for `load` (`\'{{level}}\'`) or your own level object', palette: 'create `params.palette` (`level` = leave it out)', marble: 'create `params.marble`',
    maxTilt: 'create `params.maxTilt`', tiltRate: 'create `params.tiltRate`', gravity: 'create `params.gravity`', drag: 'create `params.drag`', bounce: 'create `params.bounce`',
    camLean: 'create `params.camLean`', camDist: 'create `params.camDist`', camHeight: 'create `params.camHeight`', fov: 'create `params.fov`', shadows: 'create `params.shadows`', mode: 'demo only, ignore'
  },
  steps: [
    ['Load (once, in the page)',
      '`<script src="three.min.js">` (the pinned 0.149.0 copy shipped in the basket) and then the module `<script src>`, before your game script.'],
    ['Where your game enters a mode or level (a menu entry, a level, a mini-game trigger)',
      'Add a maze mode with its own WebGL canvas behind a 2D canvas, both filling your game area; hide your 2D world while it runs. Once: `mz = GameDNA_MarbleMaze3D.create({canvas, params: {maxTilt: {{maxTilt}}, tiltRate: {{tiltRate}}, gravity: {{gravity}}, drag: {{drag}}, bounce: {{bounce}}, camLean: {{camLean}}, camDist: {{camDist}}, camHeight: {{camHeight}}, fov: {{fov}}, marble: \'{{marble}}\', shadows: \'{{shadows}}\'}, onEvent})`; if `!mz.ok` call `mz.drawFallback()` and stay in your game. `mz.resize(cssW, cssH)` now and on resize. `mz.load(\'{{level}}\' or your level, {ready: true})`, your intro, then `mz.go()`.'],
    ['Your fixed step (every loop that steps the game, fast-forwards included)',
      '`mz.step({x: right - left, y: down - up}, 1 / 60)` once per 60 Hz step while the mode is on (a drag or the phone tilt can give the same stick); your autoplay passes `mz.autoInput()`. Never move the marble or the board yourself.'],
    ['Where you draw',
      '`mz.render()`, then on the 2D canvas scaled to CSS px `mz.drawHud(ctx, w, h, {levelLabel})`, then your own UI clear of `mz.hudRects()`.'],
    ['Where the maze ends',
      'In `onEvent(ev)`: `ev.type === \'clear\'` `{ms, gems, falls}`: award your prize once, then leave the mode as your game leaves any other. Sounds / effects on `gem`, `fall`, `checkpoint`, `board`, `goal`.']
  ],
  gotchas: [
    'The marble hovers, sinks or slides without spinning -> your code moved or rotated it; the module owns every marble and board transform.',
    'A different run every reload, or `?t=` stills that differ -> `step()` is skipped or called per animation frame; call it once per fixed 60 Hz step, no `Math.random()` / clock in levels or input.',
    'A level cannot be finished or a platform is useless -> `GameDNA_MarbleMaze3D.check(level).ok` must be true (it runs the autoplay route on the real physics); platform lanes are `_` cells on one row or column.',
    'Black screen -> WebGL missing: check `mz.ok` and call `mz.drawFallback()`.',
    'HUD over your panels -> keep your panels outside `mz.hudRects()`.'
  ],
  checks: [
    'Tilting rolls the marble the way you tilt; it stays on the board, visibly rolls, bounces off walls.',
    'A hole drops it back to the checkpoint; the cup opens after the last gem; a platform carries it across a gap.',
    'Your autoplay finishes the maze; your game continues afterwards.'
  ],
  selfcheck: [
    'Load the module in Node (`node -e`; it runs without THREE) and print `GameDNA_MarbleMaze3D.check(level)` for each of your levels: `ok: true`.',
    'Trace one session: enter mode -> load -> go -> step each fixed step -> clear -> back to your game; confirm every place time advances calls `mz.step` once per step while the mode is on.'
  ],
  // Starter basket (FORMAT v1.2): the documented extension points of starter/index.html (see starter/README.md).
  starter: {
    name: 'Skyward Marbles',
    modules: 'in the ADDONS SLOT `<script>` (pasted unchanged) or as `<script src>` tags right above it; three.js is already loaded',
    register: 'push it onto `GAME.addons` in the ADDONS SLOT `<script>` of `index.html` (it runs before the game boots, so addons see every `?t=` frame) (hooks: `init`, `gate`, `onKey(key, game)`, `onStep(info, game)`, `update(info, game)`, `draw(g, layer, game)` with layers `world | hud | overlay`, `onEvent`, `onLevelSetup`, `onLevelStart`, `onRestart`, `onGem`, `onGoalOpen`, `onCheckpoint`, `onFall`, `onRespawn`, `onPlatform`, `onBump`, `onGoal`, `onClear(result)`, `onPhase`, `onNewGame`, `onEnd`). New levels go in the same slot: `GAME.addLevel({id, name, palette, par, map, movers})` (appended after the shipped gardens; check it with `GameDNA_MarbleMaze3D.check(def).ok`)',
    hit: 'there is no combat: the event sites are `onGem(ev)` `{gem, got, total}`, `onFall(ev)`, `onCheckpoint(ev)`, `onPlatform(ev)` (`board` / `alight`), `onGoal(ev)`, `onClear(result)` `{ms, gems, falls, stars}`; the marble\'s screen box is `GAME.anchor(\'marble\')`',
    draw: '`draw(g, layer, game)` with `layer === \'world\'`: the 2D overlay context in CSS px, right after the 3D render, before the HUD and cards',
    rects: '`GAME.uiRects()` (level pill, gems, clock, par, tilt gauge, title / intro / clear / end cards, start and help pills, toasts, MOTION button, pause menu, as drawn this frame; CSS px; also under `?t=` fast-forward)',
    field: 'the whole canvas; 3D scene in `GAME.three = {THREE, scene, camera, renderer, board}` (`board` tilts; rebuilt per level: add props in `onLevelSetup`)',
    anchor: '`GAME.anchor(id)` -> `{x, y, w, h, cx, cy, footX, footY, depth, visible}` (CSS px) for `\'marble\'`, `\'goal\'`, `\'gem0\'`.., a platform id; `GAME.worldToScreen(x, y, z)` (board-local metres)',
    clock: 'fixed 60 Hz; `onStep(info)` after each world step (`info.dt` s, `info.t` ms); `update(info)` every frame (`info.dt` ms, 0 while held); `gate(game)` returning false holds the world',
    reset: '`onLevelSetup(def, game)` (each level), `onRestart(index, game)`, `onNewGame(game)`',
    builtins: { toasts: '`GAME.flags.builtinToasts = false` (the starter\'s own gem / goal-open / checkpoint toasts)', hud: '`GAME.flags.builtinHud = false` hides the HUD and cards (keep it on unless you replace them)' },
    keep: '`?auto=1`, `?t=<ms>&freeze=1`, `?level=`, `?shadows=`, `?dpr=`, `?touch=1`, keys arrows / WASD, Enter / Space / Z, R, Esc / X (pause), P (autoplay), the drag stick and the MOTION button',
    traceFrom: 'the `onGem` and `onClear` of garden 1 under autoplay',
    autoCheck: '`?auto=1` still plays every garden to the end card (phase `end`)'
  },
  offers: {
    'anchor': '`mz.anchor(id)` -> `{x, y, w, h, cx, cy, footX, footY, depth, visible}` in CSS px for the marble, the goal, each gem and platform (after `mz.render()`).',
    'ui-rects': '`mz.hudRects()` lists the HUD blocks drawn this frame (level, gems, clock, par, tilt gauge).',
    'events': 'Every maze event goes through `onEvent(ev)`: gem, open, checkpoint, fall, respawn, board, alight, bump, goal, clear.',
    'battle-start': 'A maze starts at `mz.load(level, {ready: true})` + `mz.go()`; the `go` event marks the start.'
  }
};
