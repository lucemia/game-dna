// Basket hint for P-01 pin-rescue: how to wire the module into an UNKNOWN game, by role, and the starter's extension points.
// Never name a host's functions here. {{key}} = parameter value chosen for this combo.
// (Coordinator copy: elements/pin-rescue/basket-hint.mjs.)
export default {
  stage: 'systems',
  does: 'Adds a pull-the-pin rescue floor: a cut-away tower of chambers where pins hold back sand, water, lava, treasure and small foes; a tap slides a pin out and the materials fall and mix by fixed-step cell rules (water + lava = stone, lava burns foes and the hero, sand buries foes, treasure that reaches the hero is hers). A win needs the hero alive with enough treasure and nothing moving; a fail has a cause and an instant retry. Floors are data; the same rules prove every floor headless (a winning order exists, a wrong order fails). Instant mini-game touches: a tutorial hand, an idle hint, a fail-once-then-win autoplay.',
  params: {
    pullMs: 'create `params.pullMs`', foeEvery: 'create `params.foeEvery`', collectPerStep: 'create `params.collectPerStep`', hintMs: 'create `params.hintMs`',
    hints: 'create `params.hints`', settleMs: 'create `params.settleMs`', auto: 'create `auto` (your autoplay flag picks the mode)'
  },
  steps: [
    ['Where a puzzle floor starts',
      '`R = GameDNA_PinRescue.create({level: <floor data>, materials: <your extra materials, or omit>, art: <an art bundle, or omit>, params: {pullMs: {{pullMs}}, foeEvery: {{foeEvery}}, collectPerStep: {{collectPerStep}}, hintMs: {{hintMs}}, hints: \'{{hints}}\', settleMs: {{settleMs}}}, auto: <your autoplay flag> ? \'bait\' : false, autoRetry: false, onEvent: ev => <your feedback; ev.kind win / fail ends the floor>})`. Next floor: `R.load(floor)`; retry: `R.retry()`.'],
    ['Your fixed step (every loop that steps the game, fast-forwards included)',
      '`R.update(stepMs)` once per step while the floor shows; never behind an animation check.'],
    ['Where the floor is drawn',
      '`R.drawWorld(ctx, x, y, s)` with `s = min(w / 256, h / 400)` for the area you give it; then your HUD from `R.state()` (collected / need, phase, cause) or `R.drawUI(ctx, {w, h})`.'],
    ['Your input',
      'pointer down: world point `(px - x) / s` -> `R.pinAt(wx, wy, 24 / s)` != null ? `R.tap(wx, wy)` : `R.input()`; your retry key -> `R.retry(\'player\')`; any key -> `R.input()` (resets the idle hint).'],
    ['Where the floor ends',
      'On `ev.kind === \'win\'` (`ev.collected`, `ev.need`) or `\'fail\'` (`ev.cause`: lava, foe, lost, short): show your card once, about 0.7-0.9 s later so the burn, the bite or the confetti is seen; retry or go on from there.']
  ],
  gotchas: [
    'A floor ends before anyone pulls -> a material sits in the hero\'s room or over an open drop: run `GameDNA_PinRescue.check(floor).problems`.',
    'Stills differ from play -> only `R.update` moves time; never step it from a wall clock or skip it in a fast-forward.',
    'Taps miss the pins on phones -> pass a slop of about 24 CSS px converted to world px (`24 / s`).',
    'Autoplay never wins -> give the floor a `solution` (or let the module search one) and do not call `R.retry` while autoplay retries by itself (`autoRetry: false` when your game retries).'
  ],
  checks: [
    'A tap on a pin slides it out toward its ring; sand piles, water levels, lava flows slowly; water touching lava turns to stone with steam.',
    'Sunstones that reach the hero stream into her; the floor is won only when she has enough and nothing moves; lava or an imp ends it with a visible cause.',
    'Your autoplay pulls with a pointing hand; in bait mode the first try fails, the retry wins; no console errors.'
  ],
  selfcheck: [
    'For each floor: `GameDNA_PinRescue.check(floor).ok` is true (a winning order, a failing order, the solution wins).',
    'Trace one pull: tap -> pinAt -> tap -> update (pin slides {{pullMs}} ms) -> event pinOut -> materials fall -> event win or fail -> your card.'
  ],
  // Starter basket (FORMAT v1.2): the documented extension points of starter/index.html (see starter/README.md).
  starter: {
    name: 'Lamplight Rescue',
    modules: 'in the ADDONS SLOT `<script>` (pasted unchanged) or as `<script src>` tags right above it',
    register: 'push it onto `GAME.addons` in the ADDONS SLOT `<script>` of `index.html` (it runs before the game boots, so addons see the title, every floor and every `?t=` frame) (hooks: `onEvent(ev, game)`, `onLevel`, `onPull`, `onPinOut`, `onReact`, `onCollect`, `onFoeKill`, `onBite`, `onHeroHit`, `onLand`, `onWin`, `onFail`, `onRetry`, `onHit(hit, game)`, `onKey(key, game)`, `update(game, info)`, `draw(g, layer, game)` with layers `world | fx | hud | overlay`, `drawUI(g, game)`, `onWindow({id, open}, game)`, `onScene`, `onNewGame`, `onEnd`). New materials and floors go in the same slot: `GAME.addMaterial(id, def)`, `GAME.addLevel(def)`; prove a floor with `GAME.check(def)`. **Positions:** anything placed on the hero, an imp or a pin uses the live `GAME.anchor(\'hero\' | \'imp0\' | <pin id>)` (CSS px) and stays outside `GAME.uiRects()`',
    hit: '`onHit(hit, game)` runs when an imp burns or the hero is hit: `hit = {kind: \'burn\' | \'bite\', target: \'imp0\' | \'hero\', from, x, y (CSS px, the top of the target), crit: false, t}`; `onWin({collected, need, pulls})`, `onFail({cause})`, `onCollect({count, total, need})`. Feedback helpers: `GAME.shake(px, frames)`, `GAME.hitStop(frames)`',
    draw: '`draw(g, layer, game)` with `layer === \'world\'`: world px (256 x 400, cell 4 px), inside the tower clip, after the materials, pins, characters and effects; `\'fx\'`: CSS px over the tower, before the HUD; `\'hud\'`: after the built-in strip, meter and hint; `\'overlay\'`: last, every scene',
    rects: '`GAME.uiRects()` (CSS px: `strip`, `meter`, `retry`, `hint` while shown, `win` / `fail` card while shown, `pause`, `title`, `end`) and `GAME.unitRects()` (the hero and each living imp)',
    field: '`GAME.fieldRect()` (the tower area in CSS px; it changes with the window: read it every frame, never hard-code it)',
    anchor: '`GAME.anchor(\'hero\' | \'imp0\' | <pin id>)` -> `{x, y, top, left, w, h, footY, world}` in CSS px, live; `GAME.worldToScreen(x, y)`',
    clock: '`update(game, info)` runs every 60 Hz frame of every scene; `info.dt` is 16.67 ms, or 0 while paused or in hit-stop; the floor only moves inside `GAME.P.update`',
    reset: '`onLevel(ev, game)` (a floor starts), `onRetry` or `onNewGame(game)`',
    builtins: { cards: 'set `GAME.flags.builtinCards = false` (the win / fail cards; the scenes and keys stay)', hud: 'set `GAME.flags.builtinHud = false` (the sunstone meter and retry button)', hint: 'set `GAME.flags.builtinHint = false` (the hint row)' },
    keep: '`?auto=1` (and `&automode=`), `?t=<ms>&freeze=1`, `?level=`, `?unlock=1`, `?hints=`, taps on pins, the strip and the buttons, keys arrows / WASD, Z / Enter / Space, R, X / Esc, P',
    traceFrom: 'the event site (`onEvent` of an autoplay run: the bait pull of pin b on floor 1 and its `fail` (lava), the retry, the `collect` stream and the `win` of floor 1, the `foeKill` on floor 3)',
    autoCheck: '`?auto=1` still fails floor 1 once, retries, wins every floor and reaches the end card (about 107 s for the 8 shipped floors)',
    // starter.comboRules: extra numbered rules for one addon mix (cold-tested: toasts runs pushed one card per collect frame, spam 32 in all 3)
    comboRules: [{ when: ['toasts'], text: '**Toasts on sunstones:** `collect` fires every frame while sunstones stream in; push from `onCollect` only at milestones (half and full of the floor\'s need, one key per floor), never on every collect event.' }]
  },
  offers: {
    'hit-site': 'Every burn or bite goes through `onEvent` with `kind: \'foeKill\'` or `\'heroHit\'`; the outcome with `kind: \'win\' | \'fail\'`.',
    'freeze': '`R.update(0)` (or not calling it) freezes the floor, the bot and the hints.',
    'ui-rects': '`R.uiRects({w, h})` lists the small HUD (meter, retry) in CSS px.',
    'anchor': '`R.anchor(\'hero\' | \'imp0\' | <pin id>)` -> `{x, y, top, left, w, h, footY}` in world px (256 x 400).',
    'battle-start': 'A floor starts at `create({level})` / `load(level)` / `retry()` (an `onEvent` with `kind: \'level\'`).'
  }
};
