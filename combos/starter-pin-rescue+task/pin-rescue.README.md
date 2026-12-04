# pin-rescue.js (P-01 module, v1)

One plain script, no dependencies, ASCII only, no `import` / `export`. It defines one global, `GameDNA_PinRescue` (and
`module.exports` under node). Paste it into a `<script>` tag or load it with `<script src>`, unchanged. It owns a
pull-the-pin rescue floor: the cell simulation (64 x 100 cells, 4 world px each: a 256 x 400 px world), the pins, the
materials and their reactions, the imps, the hero and her treasure, the outcome, a bot with a pointing hand, a tutorial
hand and an idle hint, and all the drawing of the tower. Your game keeps its title, menus, level order and saving.

**Deterministic.** Only the floor, the pulls and the clock you advance with `update(dt)` move it: no `Math.random`, no
`Date`. `?t=<ms>&freeze=1` stills equal live play, `?auto=1` always plays the same way, and the headless `simulate()` /
`solve()` / `check()` use the very same rules and the bot's timing.

## Floors are data

```json
{ "id": "1", "name": "First Light", "need": 0.5, "tutorial": true, "hint": "Pull the pin under the sunstones.",
  "walls": [[6, 2, 2, 96], [56, 2, 2, 96], [6, 2, 52, 2], [6, 96, 52, 2], [30, 4, 4, 42]],
  "pins": [{ "id": "a", "x": 8, "y": 44, "len": 22, "axis": "h", "out": "left" }, { "id": "b", "x": 34, "y": 44, "len": 22, "axis": "h", "out": "right" }],
  "fill": [{ "mat": "gold", "rect": [9, 30, 20, 14] }, { "mat": "lava", "rect": [34, 26, 22, 18] }],
  "hero": { "x": 20, "y": 95 }, "foes": [{ "x": 50, "y": 95, "dir": "left" }],
  "solution": ["a"], "bait": ["b", "a"] }
```

- Cells: x 0-63, y 0-99 (y grows down). `walls` and `fill.rect` are `[x, y, w, h]` in cells; the shipped tower has outer
  walls at x 6-7 and 56-57 so the pins' ring handles poke out over the sea.
- `pins`: two cells thick; `axis` `h` (cells x..x+len-1, rows y, y+1) or `v` (columns x, x+1, rows y..y+len-1); `out` is
  the side the ring handle is on (`left`/`right` or `up`/`down`): the pin slides that way and frees cells from its tip.
  `type` is free data (default `pin`).
- `hero` / `foes`: `x` = the centre column, `y` = the row the feet stand in (boxes 7 x 12 and 7 x 7 cells).
- `need`: a share (0-1) of the sunstones on the floor, or a count (> 1). `solution`: a winning pin order (the bot plays it);
  `bait`: a losing order for the fail-first ad demo. `tutorial: true` shows the hand on the first solution pin at once.

**Materials** (`GameDNA_PinRescue.MATERIALS`, add yours with `create({materials: {id: def}})`):

| field | meaning |
|---|---|
| `kind` | `powder` (falls, piles at 45 degrees, or flatter with `spread`, sinks through lighter liquids), `liquid` (falls, flows sideways toward a drop within `spread` cells, so pools level and rest), `static` (never moves) |
| `density` | powders sink through liquids of lower density; built-ins: water 1, lava 2, sand 3, sunstones 3, stone 4 |
| `spread`, `every` | liquids: sideways reach, and move only every N steps (lava: 3 and 2, a slow flow); a powder with `spread` slumps sideways toward a drop within that many cells (stone: 3, so cooled rock settles in a low even heap, v1.2.0) |
| `kills: {hero, foe}` | touching it burns the hero / an imp (lava) |
| `treasure` | the hero collects it (sunstones) |
| `react: {otherId: {self, other, fx}}` | when a cell of this material touches `otherId`: this cell becomes `self`, the other becomes `other` (`null` = gone, an id = that material, leave the key out = unchanged); `fx` `'steam'` or `'melt'`. Built-ins: water + lava -> stone (+ steam), lava + sunstones -> gone (melted) |
| `colors`, `look` | `[base, light, deep]`; `look` `liquid` (metaball surface), `glow` (lava), `grain` (speckled sand), `rock`, `gem` (sunstone sprites) |
| `draw(ctx, cells, info)` | optional own drawing (world px; `cells = [{x, y, v, top}]`) |

**Rules, per fixed step:** pins slide (cells free from the tip) -> materials move bottom-up, alternating scan direction,
pseudo-random sides from a hash of (x, y, step) -> reactions (each cell once) -> actors: unsupported actors fall one cell;
a hero touching a `kills.hero` cell is down (cause = that material); sunstones touching her, or anywhere in her room (the
cells connected to her without crossing a wall or a closed pin; it grows when a pin comes out), stream to her nearest-first,
`collectPerStep` per step; an imp in her room on her level or above hops toward her (step-up 2 cells), bites when it
touches her (cause `foe`), burns in lava, and is buried for good by sand resting on its head (it disappears under the pile,
event `foeKill` with `buried: true`). **Bodies are solid to grains** (v1.1.0): a grain never enters a head row (on her it
slides off her shoulders), a grain that slides in from the side is tucked under her (holes under her feet first) and she
rides up on it, if there is room above her head; anything left is pushed to the nearest free cell of the same room. Water
wades round a body, but a living head under water for 12 steps drowns: the hero fails with cause `water`, an imp is
washed out. A wading body stays opaque (v1.2.0): only a light tint over its wet rows and the pool's surface line across it
(`checks/wade.py` compares her coat wet and dry on frozen frames). `checks/bodies.mjs` proves no living body is ever inside
material or under water, that a pool never rests above her knees (4 of 12 rows; an imp 3 of 7) for more than half a
second, that the settled heap never stands round her in a notch, and (v1.2.1) that a falling mass never keeps a slot
round her: a grain over her head flows to the first open cell beside her shoulders, and walled in she climbs through the
mass a row per step (no lintel on her head, no pile against her side more than 4 rows above her feet for 6 steps). Floors hold only the water their lava needs. **Outcome:** `fail` the moment she is
down, or `lost` when too few sunstones are left; `win` when she holds `need` and nothing has moved for `settleMs`; `short`
when every pin is out, everything rests and she still has too few.

## API

`GameDNA_PinRescue.create(options)` returns an instance.

| option | meaning |
|---|---|
| `level` | the floor (or `load(level)` later) |
| `materials` | your materials `{id: def}` (added to the built-ins) |
| `params` | `pullMs` 260, `foeEvery` 5, `collectPerStep` 3, `reach` 4 (pickup reach in cells), `settleMs` 400, `hintMs` 3000 (idle time with the board quiet before the hint hand shows; v1.2.2: the clock runs only while nothing moves, so the hand never points at a pin mid-pour), `hints` 'on', `tutorial` 'on', `botWaitMs` 520 (quiet before the bot reaches for a pin), `botHandMs` 520 (the hand's glide), `retryMs` 1300 |
| `art` | `window.GameDNA_PinArt`-style bundle (data URIs) or a `loadArt()` result; without it simple code shapes stand in |
| `auto` | `false`, `'solve'`, `'bait'` (the bait order once, then the solution), `'random'` |
| `autoRetry` | default true: under autoplay a failed floor restarts by itself after `retryMs` (set false when your game shows a card and retries) |
| `onEvent(ev)` | every event; also `onWin`, `onFail`, `onPull`... by name |
| `hand` | false: never draw the hand |
| `scenery` | true: a background instance (title, thumbnails); probes skip it |

| method | |
|---|---|
| `update(dtMs)` | once per fixed step (`?t=` fast-forwards too); rounds to whole 60 Hz steps |
| `tap(wx, wy)`, `pinAt(wx, wy, slop)`, `pull(id, by)` | world px; a tap on a pin's rod or ring pulls it (a player pull turns autoplay off) |
| `input()` | any other input: resets the idle-hint timer |
| `retry(by)`, `load(level)`, `setAuto(mode)`, `auto()` | |
| `drawWorld(ctx, ox, oy, scale)` | the tower at world px x `scale` with its top-left at (ox, oy) in the context's units (any transform; caches materials at device resolution) |
| `drawUI(ctx, {w, h})`, `layout(view)`, `uiRects(view)`, `tapUI(x, y, view)` | a small HUD in CSS px (treasure meter, retry button) for games without their own |
| `state()` | `{level, phase ('play' / 'won' / 'failed'), cause, step, collected, need, gold, left, lost, pins: [{id, state, off}], pulls, hero, foes, counts, hint, hand, attempt, idleMs, busyMs (how long the board has been moving; 0 once quiet), retryIn, t}`; the starter shows "Wait for it to settle..." after 0.7 s of busy board |
| `actors()` | text state: the hero (`facing: 'front'`) and each imp (`facing` left/right toward her, `target`) |
| `anchor(id)` | `'hero'`, `'imp0'`..., or a pin id -> `{x, y, top, left, w, h, footY}` in world px |
| `pinRect(id)`, `hint()`, `size()`, `sim()`, `level()`, `events()`, `art()` | |

Static, also in node: `simulate(level, order, {materials, params, events})` -> `{result: 'win' | 'fail' | 'timeout', cause,
ms, collected, need, pulls, hero, foes, counts, seen}`; `solve(level, opts)` -> `{orders, wins, fails, winOrders, failOrders,
causes, best, winRate}`; `check(level, opts)` -> `{ok, problems, stats}` (structure, nothing ends before a pull, >= 1 order
wins, >= 1 fails, at most half win, the solution wins in 1.5-60 s, the bait fails); `orderFor(level, mode, seed)`;
`loadArt(bundle, cb)`; `drawHand(ctx, x, y, s, pressed)`.

Events (`ev.kind`, plus `t`, `step`, `level`): `level {id, name, pins, gold, need, attempt, materials}`, `pull {pin, by,
order, type}`, `pinOut {pin}`, `react {a, b, x, y, fx, product}`, `collect {count, total, need}`, `foeKill {foe, by, x, y}`,
`bite {foe}`, `heroHit {cause, foe}`, `land {who, cells}`, `win {collected, need, gold, pulls, steps}`, `fail {cause, ...}`,
`retry {by, attempt}`. Cells are grid coordinates.

## Integration (15 lines)

```js
// <script src="pin-rescue.js"></script>   (and optionally your art bundle)
let R = GameDNA_PinRescue.create({ level: MY_FLOORS[0], art: window.MY_ART, auto: AUTOPLAY ? 'bait' : false, autoRetry: false,
  onEvent: ev => { if (ev.kind === 'win') showWin(ev.collected); if (ev.kind === 'fail') showOops(ev.cause); } });
function step() { R.update(1000 / 60); }                         // your fixed 60 Hz step, fast-forwards too
function render(ctx, area) {                                     // area = where the tower goes, in CSS px
  const s = Math.min(area.w / 256, area.h / 400);
  R.drawWorld(ctx, area.x, area.y, s);
  R.drawUI(ctx, { w: canvasCssW, h: canvasCssH });               // or your own HUD from R.state()
}
canvas.addEventListener('pointerdown', e => {
  const s = Math.min(area.w / 256, area.h / 400), wx = (e.offsetX - area.x) / s, wy = (e.offsetY - area.y) / s;
  if (R.pinAt(wx, wy, 24 / s) != null) R.tap(wx, wy); else R.input();
});
// retry button / key: R.retry('player'); next floor: R.load(MY_FLOORS[i + 1])
```

## Self-check without a browser

- `node -e "const P=require('./pin-rescue.js'); console.log(P.check(MY_FLOOR).problems)"` prints `[]` for every floor.
- Every caller of your fixed step (the live loop, `?t=` fast-forward, autoplay) calls `R.update`; nothing animates from a
  wall clock. The module file is byte-identical to the one you were given.
