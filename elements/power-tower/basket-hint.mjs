// Basket hint for P-04 power-tower: how to wire the module into an UNKNOWN game, by role, and the starter's extension points.
// Never name a host's functions here. {{key}} = parameter value chosen for this combo. (Identical to tools/basket/power-tower.mjs.)
export default {
  stage: 'systems',
  does: 'Adds a number climb tower (an interactive ad mini-game): a cut-away tower of 2-4 floors where every room holds a foe or a pick-up with a number and the hero has his own; drag the hero into a room: a bigger number wins and adds the foe\'s number to his, equal or smaller is a funny defeat; pick-ups add, multiply, shield or divide (or your own pure rule); a padlocked room opens when the floor below is clear; beating the top-floor boss wins. Levels are plain data and a headless solver proves each (a winning order, a losing order, a losing bait, no overflow). A tutorial hand, an idle hint that always points at a move that still wins, a bait-then-solve autoplayer with a visible dragging hand; deterministic 60 Hz steps.',
  params: {
    hintMs: 'create `params.hintMs`', fightMs: 'create `params.fightMs`', hopMs: 'create `params.hopMs`', botDragMs: 'create `params.botDragMs`',
    hints: 'create `params.hints`', auto: 'create `auto` (your autoplay flag picks the mode)'
  },
  steps: [
    ['How your game maps onto it (decide before coding)', 'the tower is a mode or bonus scene of your game (keep your title, menus and other modes): your hero, your foes as foe types `{name, art, h}` (pictures `<art>-idle` / `-attack` / `-hit`, or none), your items as pick-ups `{op: \'add\' | \'mul\' | \'div\' | \'shield\'}` or a pure `apply(hero, room) -> {n, shield}` with `label(room)`; 2-4 levels as data, each proven with `GameDNA_PowerTower.check(level, {picks, foes}).ok`.'],
    ['Where the mode starts', '`T = GameDNA_PowerTower.create({level, picks, foes, art: <loadArt() result, or omit>, autoRetry: false, params: {hintMs: {{hintMs}}, fightMs: {{fightMs}}, hopMs: {{hopMs}}, botDragMs: {{botDragMs}}, hints: \'{{hints}}\'}, auto: <your autoplay flag> ? \'bait\' : false, onEvent: ev => <your feedback; ev.kind win / fail>})`.'],
    ['Your fixed step (every loop that steps the game, fast-forwards included)', '`T.update(stepMs)` once per step while the tower shows; `update(0)` while paused; never from draw.'],
    ['Where the tower is drawn', '`T.drawWorld(ctx, x, y, s)` with `s = min(w / 360, h / 640)` for the area you give it; then your HUD from `T.state()` (hero.n, phase).'],
    ['Your input', 'pointer down / move / up -> `T.pointer(type, (px - x) / s, (py - y) / s)` (a drag from the hero into a room; a tap on a room also works); arrows -> `T.press(\'left\' | \'right\' | \'up\' | \'down\')`, confirm -> `T.press(\'ok\')`; retry -> `T.retry(\'player\')`.'],
    ['Where the level ends', 'on `ev.kind === \'win\'` (`ev.hero`) or `\'fail\'` (`ev.foe`, `ev.n`, `ev.hero`): show your card once, about 0.3 s later so the bonk or the confetti is seen; retry with `T.retry(\'player\')`, next with `T.load(next)`.']
  ],
  gotchas: [
    'The hand points at a losing room after the player went their own way -> never point at `level.solution` yourself: use `T.state().hint` / `T.nextMove()`.',
    'Stills differ from play -> only `T.update` moves time; never step it from a wall clock or skip it in a fast-forward.',
    'Drags miss the hero on phones -> pass pointer coordinates in WORLD px (divide by the scale you draw with), on down, move and up.',
    'A level never ends under autoplay -> it needs a `solution` that `check()` proves; with `autoRetry: false` your game must call `T.retry()` after a defeat.'
  ],
  checks: [
    'A drag from the hero into a room with a smaller number: a punch, the foe pops, its number flies into the hero\'s badge; into a bigger one: a bonk, dazed stars, a defeat.',
    'A padlocked room refuses the hero until the floor below is clear; pick-ups change the number by their badge; beating the top boss wins with confetti.',
    'A hand shows the first drag within 5 s and returns after 3 s idle on a quiet board; your autoplay still finishes; no console errors.'
  ],
  selfcheck: [
    'For each level: `GameDNA_PowerTower.check(level, {picks, foes}).ok` is true.',
    'Worked example: hero 5; dust 3, sock 6, boss 12 (locked): 5 > 3 -> 8, 8 > 6 -> 14 (the boss unlocks), 14 > 12 -> win with 26; the sock first: 5 <= 6, defeat.'
  ],
  // Starter basket (FORMAT v1.2): the documented extension points of starter/index.html (see starter/README.md).
  starter: {
    name: 'Tinwick\'s Toy Tower',
    modules: 'in the ADDONS SLOT `<script>` (pasted unchanged) or as `<script src>` tags right above it',
    register: 'push it onto `GAME.addons` in the ADDONS SLOT `<script>` of `index.html` (it runs before the game boots, so addons see the title, every tower and every `?t=` frame) (hooks: `onHit(ev, game)`, `onKey(key, game)`, `onPointer(p, game)`, `update(game, info)`, `draw(g, layer, game)`, `drawUI(g, game)`, `onRunStart(game)`, `onRunEnd(result, info, game)`, `onScene(scene, game)`, `onEvent(ev, game)`). New pick-ups, foes and towers go in the same slot through `GAME.addPick(id, def)`, `GAME.addFoe(id, def)`, `GAME.addLevel(level)`. **Positions:** use the live `GAME.anchor(\'hero\' | \'room-<id>\')` (canvas logical px) and avoid `GAME.uiRects()` and the number badges `GAME.V.badgeRects()` (world px + `GAME.fieldRect()`)',
    hit: '`onHit(ev, game)` runs on the impact frame of every fight and every pick-up: `{kind: \'hit\', by: \'hero\', target: \'room-<id>\'}` (the punch), `{kind: \'beat\', target: \'hero\', from: \'room-<id>\', amount: <number gained>, hero, boss}`, `{kind: \'bonk\', by: \'foe\', target: \'hero\'}` (the defeat), `{kind: \'block\', target: \'hero\'}`, `{kind: \'pick\', target: \'hero\', from, amount: <change>, hero, pick, trap}`; `ev.room`. Read-only. The module already flies the gained number into the hero\'s badge (there are no other damage numbers). Helpers: `GAME.shake(px)`, `GAME.flash(color, frames, alpha)`, `GAME.hitStopMs(ms)` (keep it <= 60 ms)',
    draw: '`draw(g, layer, game)` with `layer === \'fx\'`: the logical canvas (scaled to the backing store, NOT translated: use canvas px from `GAME.anchor`), during play, after the tower (cabinet, characters, badges, the module\'s effects and hand), before the HUD, the hint line and the cards; `\'overlay\'`: last, every scene',
    rects: '`GAME.uiRects()` (logical px of the last frame: `level` panel, `retry`, `hint`, `card`, `button`, `pause`, `sideLeft` / `sideRight` or `topStrip`, `title`) and `GAME.unitRects()` (the hero and each standing foe with `id`)',
    field: '`GAME.fieldRect()` = `{x, y, w: 360, h: 640}` in logical canvas px (it moves with the window layout: read it every frame)',
    anchor: '`GAME.anchor(\'hero\' | \'room-<id>\')` -> `{x, y, top, left, w, h, footY}` in canvas logical px where it is drawn this frame; `GAME.hintTarget()` -> `{room, from, to}` = the drag that still wins (null while busy or on a card)',
    clock: '`update(game, info)` runs every tick of every scene; `info.dt` is 16.67 ms, 0 while paused (Esc) or in hit-stop; `GAME.hitStop(n)` holds the tower n ticks without the Paused card',
    reset: '`onRunStart(game)` (a tower starts or restarts)',
    builtins: { hint: 'set `GAME.flags.builtinHint = false` in the ADDONS SLOT when the addon shows its own tutorial hand / idle hint (the module\'s hand and the hint line go away)', cards: 'set `GAME.flags.builtinCards = false` (the Oops / win cards; `GAME.state().card` still runs)' },
    keep: '`?auto=1` (and `&automode=`), `?t=<ms>&freeze=1`, `?level=`, `?unlock=1`, `?hints=`, drags and taps on the canvas, the round retry button, the tower strip, keys arrows / WASD, Z / Enter / Space, R, X / Esc, P, M',
    traceFrom: 'the hit site (`onHit` of an autoplay run: the bait on tower 1 (`bonk`), the retry, three `beat`s and the `win` of tower 1, the twin gears `pick` on tower 3)',
    autoCheck: '`?auto=1` still fails tower 1 once, retries, wins every tower and reaches the end card (about 150 s for the 8 shipped towers)'
  },
  offers: {
    'hit-site': 'Every fight resolves through `onEvent` with `kind: \'hit\'` (impact), `\'beat\'`, `\'block\'`, `\'pick\'`; the outcome with `kind: \'win\' | \'fail\'`.',
    'freeze': '`T.update(0)` (or not calling it) freezes the tower, the bot and the hints.',
    'anchor': '`T.anchor(\'hero\' | \'room-<id>\')` -> `{x, y, top, left, w, h, footY}` in world px (360 x 640).',
    'battle-start': 'A level starts at `create({level})` / `load(level)` / `retry()` (an `onEvent` with `kind: \'level\'`).'
  }
};
