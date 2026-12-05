// Basket hint for P-02 drop-sort: how to wire the module into an UNKNOWN game, by role, and the starter's extension points.
// Never name a host's functions here. {{key}} = parameter value chosen for this combo. (Coordinator: copy to tools/basket/drop-sort.mjs.)
export default {
  stage: 'systems',
  does: 'Adds a falling-item sort round in a fixed 360 x 640 portrait field (an instant mini-game): items fall in lanes toward 2-4 bins; swipe or tap to send each into the right bin; right bins bounce and score with a streak multiplier, wrong bins buzz, show a red X and spit the item back out (a chance lost); streaks speed the fall up along a speed curve; a 30-45 s round ends with a score card (0-3 stars) and an instant replay. Items, bins, labels, colours, names and art are a theme skin (plain data), rules are data; a headless checker proves perfect play earns 3 stars and random swipes 0. Seeded, frame-stepped; an autoplayer (perfect, the fail-first demo with one funny miss, random, passive).',
  params: {
    roundSec: 'create `params.roundSec` (30-45)', strikes: 'create `params.strikes` (0 = no strike-out)', speed: 'create `params.speed` (fall speed x)'
  },
  steps: [
    ['Before your game script', 'load `drop-sort.js` unchanged (`<script src>` or pasted).'],
    ['How your game maps onto it (decide before coding)', 'the sort round is a mode or scene of your game (keep your title, menus and other modes); your own things to sort become a skin (`{bins: [{id, label, color, art?}], items: [{id, name, bin, art? | draw?(ctx, size) | color}], palette, backdrop?}`, format in the README); pictures are optional (code-drawn crates and sticker discs otherwise) and must be loaded before the round starts.'],
    ['Once, where the mode starts', '`sort = GameDNA_DropSort.create({seed, skin, art: images, params: {roundSec: {{roundSec}}, strikes: {{strikes}}, speed: {{speed}}}, onSort: ev => <your feedback>, onEvent: ev => <optional>, onEnd: (result, info) => <your results code, once>})`, then `sort.start({seed})`.'],
    ['Your fixed step (every loop that steps the game, fast-forwards included)', '`sort.update(stepMs)` once per step; `update(0)` while paused or behind a menu. Your autoplay -> `sort.setAuto(\'perfect\')` (or `\'demo\'` for an attract loop).'],
    ['Your input during the mode', 'left / right -> `sort.press(\'left\' | \'right\')`, down -> `sort.press(\'drop\')`, number keys -> `sort.press(\'bin0\'..)`; pointer down / up -> `sort.pointer(type, x - fieldX, y - fieldY)` in field px (swipes and taps); on the card `sort.hit(x, y) === \'again\'` replays.'],
    ['Where the mode is drawn', 'translate to the field\'s top-left (and scale if your canvas is not in logical px), clip to 360 x 640, `sort.drawWorld(ctx)`, your effects, `sort.drawFieldUI(ctx)`, `sort.drawCard(ctx)`; restore. The field never changes size with the window.'],
    ['Where the round ends', 'in `onEnd(result, info)` (\'win\' | \'lose\', `info.score`, `info.stars`): run your existing results code exactly once.']
  ],
  gotchas: [
    'Items pop or the round freezes behind menus -> `update` must be called every step, with 0 while stopped, never from draw.',
    'Bins show a blank plate and no label -> the bin picture needs `plate` (fractions) or leave `art` out for the code-drawn crate.',
    'A still at `?t=` shows crates where pictures should be -> images were not decoded before the first frame: wait for them.',
    'The game differs on a phone -> the field was resized to the window; keep 360 x 640 and change only the layout around it.',
    'Every sort counts as wrong -> an item\'s `bin` does not match a bin `id` (run `GameDNA_DropSort.checkContent({skin})`).'
  ],
  checks: [
    'READY / SORT!, items slide out from under the HUD, the lowest one glows; left / right moves it with a glide, down drops it.',
    'A right bin bounces and shows +100 (x2, x3 with a streak); a wrong bin shakes with a red X and "Nope!" and spits the item out; three wrong sorts end the round.',
    'After the timer the score card counts up with stars; replay starts a fresh round at once; your autoplay still finishes.'
  ],
  selfcheck: [
    'Module file byte-identical; loaded before your code.',
    'Trace one sort: spawn -> press right -> drop -> `onSort` with `correct: true, points: 100` -> score 100.',
    'Worked example: with the default curve a streak of 3 raises the fall from 92 to 112 px/s; the 5th right sort in a row scores 200 (x2).'
  ],
  // Starter basket (FORMAT v1.2): the documented extension points of starter/index.html (see starter/README.md).
  starter: {
    name: 'Sort Rush',
    modules: 'in the ADDONS SLOT `<script>` (pasted unchanged) or as `<script src>` tags right above it (the starter already loads `skins.js` and `art/*.js` beside it: keep those files next to `index.html`)',
    register: 'push it onto `GAME.addons` in the ADDONS SLOT `<script>` of `index.html` (it runs before the game boots, so addons see the first run and every `?t=` frame) (hooks: `onSort(ev, game)` (also `onHit`), `onKey(key, game)`, `update(game, info)`, `draw(g, layer, game)`, `drawUI(g, game)`, `onRunStart(game)`, `onRunEnd(result, info, game)`, `onScene`, `onEvent`). New categories and items go in the same slot through `GAME.addCategory(bin, items)` and `GAME.addItem(def)`. **Positions:** use the live `GAME.anchor(id)` (a bin `\'bin-<id>\'` from `ev.target`, or an item `\'i<n>\'`; canvas logical px) and avoid `GAME.uiRects()` (HUD, banners, the card, side cards)',
    hit: '`onSort(ev, game)` (and `onHit`) runs on the frame of every sort, after the score changed: `ev = {kind: \'sort\', id, item, bin, want, correct, points, amount (0 when wrong), mult, streak, strike, x, y (FIELD px of the bin mouth; use GAME.anchor(ev.target) for canvas px), target (\'bin-<binId>\'), how}`. Read-only; about one sort a second. The module already shows `+points` / "Nope!" over the bin: an addon that shows its own numbers sets `GAME.flags.builtinPops = false` in the slot. Helpers: `GAME.shake(px)`, `GAME.flash(color, frames, alpha)`, `GAME.hitStopMs(ms)` (it also stops the round timer: keep it <= 60 ms)',
    draw: '`draw(g, layer, game)` with `layer === \'fx\'`: the logical canvas (scaled to the backing store, NOT translated to the field: use canvas px from `GAME.anchor`), clipped to the field, during a run, after the backdrop, bins, items and particles, before the HUD, the module\'s pops, banners and the score card',
    rects: '`GAME.uiRects()` (the HUD\'s score / timer / chances, and when shown toast / banner / card / button / hint, the side cards sideLeft / sideRight or topStrip / bottomStrip; logical px, last drawn frame) and `GAME.unitRects()` (falling items and bins with `id`)',
    field: '`GAME.fieldRect()` = `{x, y, w: 360, h: 640}` in logical canvas px (it moves with the window layout: read it every frame)',
    anchor: '`GAME.anchor(id)` -> `{x, y, cy, top, left, w, h, footY, dead}` where it is drawn this frame (canvas logical px); a bin `\'bin-<id>\'` (from `ev.target`) or an item `\'i<n>\'` (from `ev.id`; `dead: true` once sorted)',
    clock: '`update(game, info)` runs every tick of every scene; `info.dt` is 16.67 ms, 0 while paused (Esc) or in hit-stop',
    reset: '`onRunStart(game)`',
    builtins: { numbers: 'the module\'s `+points` / "Nope!" pops over the bins: set `GAME.flags.builtinPops = false` in the ADDONS SLOT when the addon draws numbers; keep `builtinShake` unless the addon shakes itself' },
    keep: '`?auto=1`, `?t=<ms>&freeze=1`, `?seed=`, `?skin=`, `?speed=`, keys P (autoplay), Z (start, play again), arrows / A D, Down / Space, 1-4, K (skin), Esc, M, swipes and taps on the canvas',
    traceFrom: 'the hit site (`onSort` during an autoplay run: one right sort, and the demo\'s wrong sort of the second item)',
    autoCheck: '`?auto=1` still plays seed 7 to the score card (a win, 3 stars)',
    // starter.comboRules: extra numbered rules for one addon mix (cold-tested: damage-pop runs mapped bins to elements and made every multiplier sort a crit)
    comboRules: [{ when: ['damage-pop'], text: '**Damage numbers on sorts:** in `onSort(ev)`, a right sort (`ev.correct`) -> `dp.spawn(ev.target, ev.points, \'damage\', {type: \'physical\'})`, and `\'crit\'` in place of `\'damage\'` only on the sort where `ev.mult` goes up (higher than on the previous sort; remember it, reset in `onRunStart`); a wrong sort -> `dp.spawn(ev.target, 0, \'miss\')`. Bins are not damage types: no fire / ice / shock / arcane per bin, every right sort is `physical`.' }]
  },
  offers: {
    'hit-site': 'Every sort goes through `onSort(ev)` on its frame: `{correct, points, mult, streak, strike, target: \'bin-<id>\', x, y (field px)}`.',
    'freeze': '`update(0)` freezes the round (timer included).',
    'ui-rects': '`sort.uiRects()` lists the HUD boxes, banner, toast and the card (field px).',
    'anchor': '`sort.anchor(id)` -> `{x, y, cy, top, left, w, h, footY, dead}` in field px for a bin `\'bin-<id>\'` or an item.',
    'battle-start': 'A round starts at `sort.start({seed})`.'
  }
};
