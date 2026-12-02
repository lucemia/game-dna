// Basket hint for G-12 mini-golf: how to wire the module into an UNKNOWN game, by role, and the starter's extension points.
// Never name a host's functions here. {{key}} = parameter value chosen for this combo.
// (Committed as tools/basket/mini-golf.mjs too, byte-identical.)
export default {
  stage: 'systems',
  does: 'Adds top-down mini golf: drag back from the ball to aim and set the power (a dotted preview shows the first part of the real path), the ball rebounds off rails, slopes push it, sand slows it, water costs a stroke, a turning windmill blocks its gap and bumpers kick it back; a round of par holes with a score card. Holes are plain JSON and obstacle types a small registry; the physics is deterministic, and a shot search proves each hole can be holed within par (headless in Node too) and drives autoplay. It draws the course, the ball, its effects and its own HUD.',
  params: {
    greenSpeed: 'create `params.greenSpeed`', bounce: 'create `params.bounce`', sandDrag: 'create `params.sandDrag`', slopeForce: 'create `params.slopeForce`',
    millSpeed: 'create `params.millSpeed`', maxPower: 'create `params.maxPower`', cupSpeed: 'create `params.cupSpeed`', preview: 'create `params.preview` (0 off, 1, 2)',
    maxStrokes: 'create `params.maxStrokes`', holes: 'create `params.holes` (0 = the whole course)'
  },
  steps: [
    ['Where the mini-golf mode starts',
      '`golf = GameDNA_MiniGolf.create({view: {x: 0, y: 0, w, h} (your logical canvas; best when logical px = CSS px), seed, params: {greenSpeed: {{greenSpeed}}, bounce: {{bounce}}, sandDrag: {{sandDrag}}, slopeForce: {{slopeForce}}, millSpeed: {{millSpeed}}, maxPower: {{maxPower}}, cupSpeed: {{cupSpeed}}, preview: {{preview}}, maxStrokes: {{maxStrokes}}, holes: {{holes}}}, course: <your holes or leave out for the nine built in>, types: <your obstacle types or {}>, auto: <your autoplay flag>, onHit: ev => <your bump feedback at ev.x, ev.y>, onEnd: res => <your end-of-round code, once>})`, then `golf.start()`.'],
    ['Your fixed step (every loop that steps the game, fast-forwards included)',
      '`golf.update(stepMs)` once per step while the mode runs, `0` only while your game is paused; never behind a menu or animation check.'],
    ['Where the mode is drawn',
      '`golf.drawScene(ctx)`, then your effects, then `golf.drawUI(ctx)`; your own top UI after it.'],
    ['Your input while the mode runs',
      'Pointer down / move / up / cancel -> `golf.pointer(type, x, y, pointerId)` in logical px (a drag aims and putts); keys -> `golf.key(\'left\' | \'right\' | \'up\' | \'down\' | \'ok\' | \'back\' | \'card\')` on press, and `golf.hold(\'left\' | \'right\' | \'up\' | \'down\', true | false)` on key down / up for smooth aiming; your autoplay -> `golf.setAuto(true)`; window resize -> `golf.setView({x, y, w, h})`.'],
    ['Where the mode ends',
      'In `onEnd(res)` (`res.total`, `res.toPar`, `res.scores`): run your existing end code exactly once.']
  ],
  gotchas: [
    'Drags aim the wrong way -> pass logical px (canvas CSS px scaled to your logical size), not page px.',
    'The same putt ends somewhere else in another window size -> never derive anything of the hole from the view; resize with `golf.setView`.',
    'A `?t=` still differs from live play -> nothing may animate from a wall clock; only `golf.update` moves time.',
    'A new hole cannot be finished -> run `GameDNA_MiniGolf.check(hole, {types})` on it (Node or the console) and fix the data or the par.',
    'Autoplay stalls on a custom obstacle -> its shapes must be a pure function of (o, t): no Math.random, no clock, no state.'
  ],
  checks: [
    'Drag back from anywhere: an arrow, a power ring and a dotted preview show; release: the ball rolls, rebounds off rails, slows in sand, splashes in water (back to where it was hit, +1 stroke).',
    'Holing out shows the score word and the score card with that hole filled in; after the last hole the final card shows the total.',
    'Your autoplay plays every hole to the final card with no console errors.'
  ],
  selfcheck: [
    'Trace one round: create -> start -> update each step -> pointer down / move / up -> onHit per bump -> holed -> score card -> next hole ... -> onEnd once -> your next screen.',
    'Walk one putt: power 50 is 0.5 x {{maxPower}} units / s; rolling friction 115 / {{greenSpeed}} units / s^2, so on a flat green it rolls about (0.5 x {{maxPower}})^2 / (2 x 115 / {{greenSpeed}}) units.',
    'Walk one water hit: the ball comes back to where it was hit from and the hole costs one stroke more.'
  ],
  // Starter basket (FORMAT v1.2): the documented extension points of starter/index.html (see starter/README.md).
  starter: {
    name: 'Fernbrook Green',
    modules: 'in the ADDONS SLOT `<script>` (pasted unchanged) or as `<script src>` tags right above it',
    register: 'push it onto `GAME.addons` in the ADDONS SLOT `<script>` of `index.html` (it runs before the game boots, so addons see the title, the first hole and every `?t=` frame) (hooks: `onHit(ev, game)`, `onKey(key, game)`, `update(game, info)`, `draw(g, layer, game)`, `drawUI(g, game)`, `onEvent(ev, game)`, `onShot(ev, game)`, `onHoleStart(hole, game)`, `onHoleEnd(result, game)`, `onRoundStart(game)`, `onRoundEnd(result, game)`, `onScene`, `onNewGame`). New holes and obstacle types go in the same slot through `GAME.addHole(def)` and `GAME.addObstacle(type, def)`. **Positions:** an addon that places anything must use the live `GAME.anchor(\'ball\' | \'cup\' | obstacle id)` and avoid `GAME.unitRects()` and `GAME.uiRects()`, staying inside `GAME.fieldRect()`',
    hit: '`onHit(ev, game)` runs on the frame the ball bumps a rail, a block or an obstacle: `ev = {kind: \'bump\', target (\'wall\' | \'block\' | \'windmill-0\' | \'bumper-0\' | an obstacle id), what (\'wall\' | \'obstacle\'), x, y (the contact point in logical px), wx, wy (world units), nx, ny (the surface normal, world), speed (units / s into the surface), power (0-1), seq}`. Read-only. Rolling along a rail sends nothing; a bounce sends one. Feedback helpers: `GAME.shake(px, frames)`, `GAME.flash(color, frames, alpha)`, `GAME.hitStopMs(ms)` (pauses the ball, it only delays it)',
    draw: '`draw(g, layer, game)` with `layer === \'fx\'`: the logical context (logical px = CSS px, already scaled to the backing store), during play, inside the shake, after the course, the ball and the module\'s effects, before the HUD, banner and score card',
    rects: '`GAME.uiRects()` (the hole and score panels or the phone\'s top strip and bottom bar, the help line, Score card and Autoplay buttons, the hole banner, the score word over the cup and the score card while shown; logical px) and `GAME.unitRects()` (the ball, the cup with its flag and every obstacle, each with its `id`)',
    field: '`GAME.fieldRect()` (the area the hole is drawn in: under the top panels on wide screens, between the top strip and bottom bar on phones; it changes with the window, read it, never hard-code it)',
    anchor: '`GAME.anchor(\'ball\')` / `GAME.anchor(\'cup\')` / `GAME.anchor(\'windmill-0\')` -> `{x, y, cy, left, top, w, h, footY, visible}` where it is drawn now (logical px)',
    clock: '`update(game, info)` runs every frame of every scene; `info.dt` is 16.67 ms, or 0 while frozen (`GAME.pause(true)`, hit-stop). The course only moves inside `GAME.C.update`',
    reset: '`onHoleStart(hole, game)` (and `onRoundStart(game)`)',
    builtins: { sparks: 'set `GAME.flags.builtinBumps = false` (it turns off the module\'s own bump puffs; splashes, sand puffs and confetti stay)' },
    keep: '`?auto=1`, `?t=<ms>&freeze=1`, `?seed=`, `?hole=n` and the other rule overrides, keys arrows / Z / Space / Enter / X / C / P, the drag putt, the Score card and Autoplay buttons, `GAME.held`',
    traceFrom: 'the hit site (`onHit` of an autoplay round: a rail bounce on hole 1, a windmill sail on Mill Lane, a bumper on Bumper Garden)',
    autoCheck: '`?auto=1` still plays the round to the final card (seed 7: about 96 s)'
  },
  offers: {
    'hit-site': 'Every bounce of the ball goes through `onHit(ev)` on its frame: `{target (\'wall\' | \'windmill-0\' | \'bumper-0\' | ...), x, y (logical px), nx, ny, speed, power}`.',
    'freeze': '`golf.update(0)` (or not calling it) freezes the ball, the windmill and the autoplay; it only delays them.',
    'ui-rects': '`golf.uiRects()` lists the panels, buttons, banner, score word and score card; `golf.fieldRect()` is the course area.',
    'anchor': '`golf.anchor(\'ball\' | \'cup\' | obstacle id)` -> `{x, y, top, left, w, h, footY, visible}` where it is drawn now; `golf.unitRects()` = the ball, the cup and the obstacles with their ids.',
    'battle-start': 'A hole starts with a `holeStart` event (`onEvent`); the round at `golf.start()`.'
  }
};
