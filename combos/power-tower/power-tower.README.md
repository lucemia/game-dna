# power-tower.js (P-04 module, v1.0.0)

One plain script, no dependencies, no `import`/`export`, ASCII only. It defines one global, `GameDNA_PowerTower` (and
`module.exports` in node). Load it with `<script src>` or paste it unchanged into its own `<script>` tag.

It is a **number climb tower**: a cut-away tower of floors; each room holds a foe or a pick-up with a power number; the
hero has his own number. Drag the hero into a room: a **higher** number wins and **adds** the foe's number to his own;
**lower or equal** is a funny defeat (a bonk). Pick-ups change the number (`+N`, `xN`, a shield that blocks one bonk, a
`/N` trap). A room with a padlock opens when every room of the floor below is clear. Beat the boss on the top floor to win.
A level is 2-15 s for a player who knows the order.

Everything is decided and animated in fixed 60 Hz steps inside `update()`, so `?t=&freeze=1` stills equal live play.

## Levels are data

```json
{ "id": "1", "name": "First Climb", "hero": 5,
  "floors": [
    { "rooms": [ { "id": "a", "foe": "dust", "n": 3 }, { "id": "b", "foe": "sock", "n": 6 } ] },
    { "rooms": [ { "id": "c", "foe": "boss", "n": 12, "lock": true } ] } ],
  "solution": ["a", "b", "c"], "bait": ["b"] }
```

| field | meaning |
|---|---|
| `hero` | the hero's starting number (whole, >= 1); `shield` optional starting shields |
| `floors` | bottom (index 0) to top, 2-4 floors, 1-3 rooms each |
| room `id` | unique in the level |
| room `foe` + `n` | a foe type (`dust`, `sock`, `blocks`, `boss` or your own) and its number |
| room `pick` + `n` | a pick-up type (`battery` +n, `gears` xn, `shield`, `oil` /n, or your own) and its value |
| room `lock` | true: closed until every room of the floor below is clear (never on floor 0) |
| room `boss` | the boss room (or a foe type with `boss: true`); exactly one, on the top floor; beating it wins |
| room `decor` | optional decoration index 0-7 in the room's corner, or `false` |
| `solution` | an order of room ids that wins (the hint and the autoplayer use it while it still fits) |
| `bait` | the tempting wrong order shown by the fail-first demo; it must lose on its last move and start differently from the solution |

**Pick-up types** (`options.picks`, merged with the built-ins): `{name, op: 'add' | 'sub' | 'mul' | 'div' | 'shield', art, ring}`
or your own rule `apply(hero, room) -> {n, shield}` (pure: no random, no clock) with `label(room) -> 'text'` for its badge
and optional `draw(ctx, size, room)` (paint around 0, 0 within `size`) when there is no picture. `trap: true` marks a bad one.
Optional `tip: 'text'`: one short line (e.g. `'Magnet: adds twice its number'`) listed in `state().tips` while a room with this
pick-up is still on the board and nothing moves; the starter's hint line cycles through them. Without it the pick-up has no tip.
**Foe types** (`options.foes`): `{name, art (art key prefix: '<art>-idle' / '-attack' / '-hit'), h (height vs the hero), ring, boss}`.

**Proof (node or browser):** `GameDNA_PowerTower.check(level, {picks, foes})` -> `{ok, problems, wins, losses, shortest,
maxN, solution, bait}`: at least one winning order, at least one losing order, the bait loses, the solution wins, no
number over `MAXN` (99999) in any order, a drag into a room locked at the start is refused, ids unique, types known.
`solve(level, opts)` counts every order; `play(level, order, opts)` replays one. `checks/levels.mjs` runs all of it plus
the live 2-15 s play-time check and the mutants.

## API

`GameDNA_PowerTower.create(options)` returns an instance.

| option | meaning |
|---|---|
| `level` | the level (or `load(level)` later) |
| `picks`, `foes` | your pick-up / foe types `{id: def}` (added to the built-ins) |
| `art` | `{images: {key: Image}, meta: {key: {w, h, cx, up}}}` from `loadArt(bundle, meta, cb)`; without it simple code shapes stand in |
| `params` | `hopMs` 400, `dropMs` 220, `fightMs` 1040, `loseMs` 1350, `blockMs` 1150, `pickMs` 820, `winMs` 1500, `hintMs` 3000 (idle time on a QUIET board before the hint hand), `tutorialMs` 500, `hints` 'on', `tutorial` 'on', `botWaitMs` 540, `botDragMs` 720, `retryMs` 1300 |
| `auto` | `false`, `'solve'`, `'bait'` (the level's bait order once, then the solution), `'random'` |
| `autoRetry` | default true: under autoplay a defeat restarts by itself after `retryMs` (set false when your game shows a card) |
| `onEvent(ev)` | every event (also `onWin`, `onFail`, `onBeat`... by name) |
| `seed`, `hand` (false: never draw the hand), `backdrop` (false: no backdrop picture), `floor` (false: no floor strip), `scenery` (true: a title / attract instance; probes skip it) |

| method | |
|---|---|
| `update(dtMs)` | once per fixed step (fast-forwards too); whole 60 Hz steps |
| `pointer(type, wx, wy)` | `'down'` / `'move'` / `'up'` / `'cancel'` in WORLD px (360 x 640): a drag that starts on the hero carries him; release over a room enters it; a tap on a room also enters it |
| `press(key)` | `'left'` / `'right'` / `'up'` / `'down'` move a room cursor, `'ok'` enters it |
| `enter(roomId, by)`, `input()` | enter a room directly; mark any other input (resets the idle hint) |
| `retry(by)`, `load(level)`, `setAuto(mode)`, `auto()` | |
| `drawWorld(ctx, ox, oy, scale)` | the tower in world px x `scale` with its top-left at (ox, oy), in any transform |
| `state()` | `{level, phase ('play' / 'won' / 'failed'), cause, attempt, t, hero: {n, shown, shield, at, pose}, rooms: [{id, floor, foe, pick, n, lock, open, cleared}], order, act, busy, drag, cursor, auto, bait, hint: {room, kind: 'tutorial' / 'idle'}, tips (the `tip` of each pick-up type still on the board; [] while something moves), quietMs, idleMs, inputs, retryIn}` |
| `actors()` | text state: the hero (`facing: 'right'`, target = the room he fights) and each standing foe (`facing: 'left'`, target `'hero'`) |
| `anchor(id)` | `'hero'` or `'room-<id>'` (also a bare room id) -> `{x, y, top, left, w, h, footY, ...}` in world px |
| `roomRect(id)`, `heroRect()`, `badgeRects()`, `uiRects()`, `hint()`, `nextMove()`, `level()`, `layout()`, `events()`, `tables()` | |

Events (`ev.kind`): `level`, `retry`, `grab`, `locked` (a drag into a padlocked room, refused), `enter` `{room, result, hero (before), n}`,
`hit` `{room, by: 'hero' | 'foe', blocked}` (the impact frame), `beat` `{room, foe, gain, hero (after), boss}`, `pick` `{room, pick, before, hero, shield, trap}`,
`block`, `unlock`, `win` `{hero, moves}`, `fail` `{cause: 'defeat', room, foe, n, hero}`, `auto`.

Static: `solve`, `check`, `play`, `resolve`, `applyPick`, `pickLabel`, `layoutTower`, `loadArt`, `FOES`, `PICKS`, `MAXN`, `WORLD` `{w: 360, h: 640}`, `STEP`.

## Integration (15 lines)

```js
// <script src="power-tower.js"></script>   (and optionally your art bundle)
let T = GameDNA_PowerTower.create({ level: MY_LEVELS[0], art: MY_ART, auto: AUTOPLAY ? 'bait' : false, autoRetry: false,
  onEvent: ev => { if (ev.kind === 'win') showWin(ev.hero); if (ev.kind === 'fail') showOops(ev.n, ev.hero); } });
function step() { T.update(1000 / 60); }                          // your fixed 60 Hz step, fast-forwards too
function render(ctx, area) {                                      // area = where the tower goes, in your canvas units
  const s = Math.min(area.w / 360, area.h / 640);
  T.drawWorld(ctx, area.x, area.y, s);
}
const toWorld = (e, s) => [(e.offsetX - area.x) / s, (e.offsetY - area.y) / s];
canvas.addEventListener('pointerdown', e => T.pointer('down', ...toWorld(e, scale())));
canvas.addEventListener('pointermove', e => T.pointer('move', ...toWorld(e, scale())));
canvas.addEventListener('pointerup', e => T.pointer('up', ...toWorld(e, scale())));
// retry button / key: T.retry('player'); next level: T.load(MY_LEVELS[i + 1])
```

## Self-check without a browser

- The module file is byte-identical and loaded before your code; `update` runs once per fixed step in every loop that
  steps the game (also the `?t=` fast-forward), never from draw.
- Worked example (level above): hero 5 -> room a (dust 3): 5 > 3, hero 8 -> room b (sock 6): 8 > 6, hero 14, room c
  unlocks -> room c (boss 12): 14 > 12, win with 26. The bait b first: 5 <= 6, defeat.
- `node -e "const P=require('./power-tower.js'); console.log(P.check(LEVEL))"` prints `ok: true` for every level you add.
