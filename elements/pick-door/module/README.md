# pick-door.js (P-03, `GameDNA_PickDoor`) v1.0.0

A playable ad hook for the moment **between two scenes** of a game: two or three doors in a lantern-lit stone hall,
each hiding an outcome from plain data: a **reward** (gold chest, tonic, gem, the way out), a **trap** (spikes, a flame
jet, falling rocks) or a **funny fail** (a boxing glove on a spring, a bucket of water, a broom closet). The player picks
one (arrows + confirm, or one tap), the door swings open and the outcome plays out. **The game applies every outcome with
its own reward and damage code** (`onOutcome`); the module only shows, times and reports. A wrong door is boarded up and
the player picks again (`retry: 'on'`), a right door ends the choice (`onDone`), and the game goes on to its next scene.
One classic script, no dependencies, ASCII only, no image or audio files.

## Rules it keeps for you

- **Modal while open.** `busy()` is true from `open()` to the end of the closing fade: pause the world, route keys and
  taps to `key()` / `tap()`. Both return `false` when nothing is open, so the game keeps its input.
- **One outcome per opened door**, synchronously inside `update()`, at the moment the outcome hits (about 0.3 s after
  the door has swung open). `onDone(result)` once per opening, after the last door, also inside `update()`.
- **Every set has a right door.** A right door is a reward (`correct` defaults to `kind === 'reward'`).
  `GameDNA_PickDoor.check(sets)` proves it for your data, and that every order of picks ends (see Data checker).
- **Deterministic.** The door order is shuffled from `seed` and the opening count only (never from the screen size);
  all state advances in `update(dt)`; `draw()` only paints, so `?t=&freeze=1` stills match play.
- **Readable at any size.** HD vector look, or a crisp pixel look (palette pass, 1 px outline, 5x7 font) below 300 px
  tall (`look: 'auto'`). The hall avoids your `uiRects()` (HUD bars) and, when it can, your `avoid()` boxes (the hero).
- **Hint.** After `hintMs` (3 s) without input a pointing hand taps the door under the cursor; the autoplayer shows it
  too. Never throws; host callbacks are wrapped in try/catch.

## API

| call | what |
|---|---|
| `GameDNA_PickDoor.create(opts)` | Create ONCE. `opts.view` `{w, h}` native canvas px; `opts.sets` door sets (default: the 5 built-in sets); `opts.params` (below); **`opts.onOutcome(outcome, info)`**: apply it with the game's own code; **`opts.onDone(result)`**: go on to the next scene; `opts.uiRects()` HUD rects to keep clear; `opts.avoid()` boxes to avoid when possible (the hero); `opts.debug(e)`; `opts.skin` (GameDNA skin id, optional: HD font family) |
| `pd.open(which, {who})` | open a set: an id, a set object, or nothing (the next built-in set in turn). Returns `true`. While one is open the next one queues |
| `pd.busy()` | `true` while the doors are on screen: pause the world, send input here |
| `pd.update(stepMs)` | the game's fixed step, EVERY step (also while busy, `?t=` fast-forward and autoplay loops) |
| `pd.key(eventOrName)` | keydown handler (`KeyboardEvent`, or `'left'` / `'right'` / `'confirm'`). Left / Right (also Up / Down, A / D) move, Z / Enter / Space open. Returns `true` when used (only while busy) |
| `pd.tap(x, y)` | pointer down in native canvas px: a tap on a door opens it. `true` when used (only while busy) |
| `pd.point(x, y)` | optional mouse hover: moves the cursor to the door under the pointer |
| `pd.choose(position)` | open the door at a position (0 = left), e.g. from the game's own autopilot |
| `pd.draw(ctx)` | the hall, after the world (before or after the HUD). Dims the screen by `dim` |
| `pd.state()` / `pd.lastDrawn()` / `pd.layout()` | stage (`enter`, `choose`, `approach`, `open`, `reveal`, `shut`, `win`, `lose`, `exit`, `idle`), cursor, order, opened, tries; drawn rects; the panel and door rects |
| `pd.setParams(p)` / `pd.params()` / `pd.setView({w, h})` / `pd.clear()` | change params; resize; drop everything (new game) |
| `GameDNA_PickDoor.check(sets)` / `.simulate(set, picks, params)` / `.order(set, seed, n)` / `.layout(view, n, ui, avoid)` / `.pixelate(canvas, x, y, w, h, {outline})` | data checker; headless run; seeded order; pure layout; the pixel palette pass for your own scene |

`outcome` = `{kind: 'reward' | 'trap' | 'funny', fx, amount, stat: 'gold' | 'hp' | null, text, data}`;
`info` = `{set, door, index, position, tries, correct, who, auto}`;
`result` = `{set, correct, tries, picks, doors, outcomes, who, auto}`.

Params: `seed` 1, `retry` `'on'` (wrong door: board it up, pick again) / `'off'` (one pick, then go on), `shuffle` `'on'`,
`look` `'auto'` / `'hd'` / `'pixel'`, `autoplay` false (the module picks by itself: demos, `?auto=1`), `autoPick`
`'failFirst'` (a funny door first, then the right one: the ad signature) / `'correct'` / `'first'` / `'random'`, `dim`
0.6, `hintMs` 3000, `labels` `'numerals'` / `'letters'` / `'none'`, `speed` 1, `title` `'on'`.

## Door set data

```js
{ id: 'vault', title: 'THE LAST VAULT', doors: [
  { id: 'a', look: 'oak',     outcome: { fx: 'flame', amount: 8 } },          // trap: the game takes 8 HP
  { id: 'b', look: 'crimson', outcome: { fx: 'chest', amount: 60 } },         // reward (right door): the game adds 60 gold
  { id: 'c', look: 'sea',     outcome: { fx: 'bucket' } } ] }                 // funny fail: nothing changes
```

`look`: `oak`, `iron`, `crimson`, `sea`. `fx` (its kind and default stat): rewards `chest` (gold), `potion` (hp), `gem`
(gold), `exit` (none); traps `spikes`, `flame`, `rocks` (hp); funny `glove`, `bucket`, `closet`. Optional: `label` (up to
10 characters on the door sign), `correct`, `outcome.text` (up to 16), `outcome.stat`, `outcome.data` (anything; handed
back). Title up to 22 characters.

**Data checker** `check(sets)`: 2-3 doors, unique ids, at least one right door, not every door right, a right door is
a reward, every fx known and of its kind, traps do damage, amounts 0-999, texts in range; then a headless run of every
order of wrong doors before a right one (retry on), each door alone (retry off) and the fail-first autoplayer:
each ends, calls `onOutcome` once per opened door with that door's data, and the autoplayer fails once, then wins.

## Integration (15 lines, generic)

```js
const doors = GameDNA_PickDoor.create({ view: { w: VIEW_W, h: VIEW_H },
  params: { seed: 1, retry: 'on', autoplay: AUTO },             // AUTO = the game's ?auto=1 / demo flag
  uiRects: () => [HUD_RECT], avoid: () => [heroBox()],
  onOutcome: (o, info) => {                                     // the game's OWN functions, its own numbers
    if (o.kind === 'reward' && o.stat === 'hp') healHero(o.amount);
    else if (o.kind === 'reward' && o.stat === 'gold') addGold(o.amount);
    else if (o.kind === 'trap') damageHero(o.amount);           // keep the game's death check
  },
  onDone: r => goToNextScene() });                              // what the game did here before
// where the game moved on to the next stage after a win: doors.open();  (instead of moving on at once)
// fixed step:   if (doors.busy()) { doors.update(STEP); return; }  doors.update(STEP);
// keydown:      if (doors.key(e)) { e.preventDefault(); return; }
// pointerdown:  if (doors.tap(xNative, yNative)) return;
// draw, last:   doors.draw(ctx);
```

## Self-check without a browser

- The module is byte-identical and loads before the game script; `doors` exists before the first step.
- `open()` sits on every path that moved on to the next scene (keys, taps, autopilot), and `goToNextScene` runs only from
  `onDone`; nothing else moves on while `busy()`.
- `update()` runs every fixed step, also while busy and in the `?t=` loop; the autopilot does not press keys while busy
  (or passes `autoplay: true` and lets the module pick).
- `onOutcome` calls the same heal / gold / damage functions the game already uses (with its death check), never sets
  numbers itself.
- Walk one opening: `open()` -> 0.4 s doors rise -> confirm -> 0.7 s door opens -> outcome (`onOutcome`) -> wrong: 0.6 s
  boarded, pick again -> right: 1.1 s -> 0.4 s fade -> `onDone` -> the next scene.
