# drop-sort.js (P-02 module, v1.0.0)

One plain script, no dependencies, no `import` / `export`, ASCII only. It defines one global, `GameDNA_DropSort`. Paste it into a `<script>` tag or load it with `<script src>`, without changing it.

It owns a **falling-item sort round** in a fixed **360 x 640 portrait field**: items fall in lanes (one lane per bin, 2-4 bins along the bottom), the player swipes or taps to send each one into the right bin. A right bin bounces, sparkles and scores `points x multiplier` (the multiplier grows with the streak); a wrong bin buzzes, shows a red X and "Nope!", spits the item back out in a spinning arc and costs a chance. The streak speeds the fall up along a **speed curve** (a "Faster!" toast); a wrong sort resets it. The round lasts `roundMs` (30-45 s) or ends after `strikes` wrong sorts, then a **score card** with 0-3 stars, the score counting up and a "Play again" button. It also draws the HUD (score + multiplier + streak, a timer pill, chances as hearts), READY / SORT! and end banners.

Everything a brand changes is **data**: the skin (items, bins, labels, colours, the label plate and mouth on each bin picture, the palette, copy) and its art (images keyed by name). The rules (round length, chances, points, star bands, speed curve) are data too. Same seed + same inputs = the same round; `update()` is the only place state changes, `draw*()` only reads.

## API

`GameDNA_DropSort.create(options)` returns an instance; `GameDNA_DropSort.checkContent({skin, rules})` and `GameDNA_DropSort.simulate({seed, skin, rules, player})` are pure (they run in Node).

| option | meaning |
|---|---|
| `seed` | Round seed (items and lanes). |
| `skin` | The skin object (format below). Without one the module uses a plain three-colour skin drawn in code. |
| `art` | `{key: HTMLImageElement}`: the images the skin's `art` / `backdrop` keys name. Missing or not yet loaded images fall back to code-drawn art (a painted crate, a sticker disc). Wait for the images before the first frame (a `?t=` still must not catch them loading). |
| `rules` | Overrides of `GameDNA_DropSort.RULES` (below). |
| `params` | `{roundSec, strikes, speed}`: convenience overrides (`speed` multiplies the fall speed and divides the gap). |
| `onEvent(ev)` | Every event: `start {seed, skin, bins}`, `go`, `spawn {id, item, bin, lane, x, y}`, `move {id, lane}`, `drop {id, bin, lane, how}` (`how`: `drop` key / swipe down, `tap` on a bin, `swipe`, `land` = it reached the bins by itself), `sort` (below), `strike {n, of}`, `speed {level, streak}`, `timeup`, `strikeout`, `end {result, score, stars, why}`, `badItem` / `badBin` (content errors). Each has `t` (round ms). |
| `onSort(ev)` | The hit site: every sort, on its frame, after the score changed: `{kind: 'sort', id, item, bin, want, correct, points, amount, mult, streak, strike, x, y (field px of the bin mouth), target: 'bin-<binId>', how}`. Read-only. |
| `onEnd(result, info)` | Once per round: `result` `'win'` (time ran out with at least one star) or `'lose'` (a strike-out always has 0 stars); `info = {score, stars, best, correct, wrong, sorted, why: 'time' | 'strikeout', ms}`. |
| `pops` | `false` turns off the module's own `+points` / "Nope!" pops over the bins (when your game shows its own numbers). |
| `uiSkin` | Optional `GameDNA_Skin` id: its smooth UI font is used for the HUD. |

| method | |
|---|---|
| `start({seed})` | (Re)starts a round: READY / SORT! for `introMs`, then items. |
| `update(dtMs)` | Advance by world time. Call every fixed step; `update(0)` while paused. The only place state changes (autoplay included). |
| `press(action)` | `'left'`, `'right'` (move the glowing item one lane), `'drop'` (throw it into the bin below it), `'bin0'..'bin3'` (throw it into that bin). Returns true if it did something. |
| `pointer(type, x, y)` | `'down'` / `'up'` / `'cancel'` in FIELD px. A sideways swipe moves the glowing item by lanes (wherever it starts); a downward swipe drops it; a tap on a bin throws the glowing item into that bin; a tap elsewhere below the HUD moves it to that lane. |
| `hit(x, y)` | On the score card: `'again'` when (x, y) is on the "Play again" button. |
| `setAuto(mode)` | `'perfect'`, `'demo'` (the ad demo: the second item goes into a wrong bin, a funny fail, then perfect), `'random'` (random swipes and taps), `'passive'` (does nothing), `null` (off). |
| `drawWorld(ctx)` | Backdrop, lane guides, bins with labels, items (the glowing one = the lowest falling item), the spat-out item, particles. In field px: translate the context to the field's top-left first. |
| `drawFieldUI(ctx)` | HUD, score pops over the bins, banners, the "Faster!" toast. |
| `drawCard(ctx, {button})` | The score card (only in phase `card`). |
| `draw(ctx)` | All three. |
| `state()` | `{phase: 'intro' | 'play' | 'end' | 'card', t, playT, score, stars, result, streak, best, strikes, level, sorted, correct, wrong, active, auto, skin, seed, items: [{id, item, bin, lane, x, y, state}], bins, ended, cardTms}`. |
| `anchor(id)` | `{x, y, cy, top, left, w, h, footY, dead}` in field px for an item `'i<n>'` or a bin `'bin-<id>'`. |
| `uiRects()` | `[{name, x, y, w, h}]` field px: `score`, `timer`, `chances`, and when shown `toast`, `banner`, `card`, `button`. |
| `unitRects()` | Falling / flying items and every bin, with `id`. |
| `binGeom(i)`, `laneX(i)` | Bin `i`'s box and mouth, lane centre x (field px). |
| `addBin(def, items)`, `addItem(def)` | Add a category (up to 4 bins) or an item to this instance before `start()`. |
| `items()`, `active()`, `ended()`, `result()`, `stats()` | Live items; the glowing item's id; round over; the `onEnd` info; counters `{sorted, correct, wrong, flings, moves, spawned, cbErrors, drawErrors}`. |

## Content is data

```js
skin = { id: 'market', name: 'Market Morning', brand: null | { name, kind, mark, colors: [a, b, c] },
  palette: { ink, paper, panel, edge, accent, good, bad, sky, ground },
  backdrop: 'market.backdrop',                                   // art key (portrait, covers 360 x 640)
  bins: [ { id: 'fruit', label: 'Fruit', color: '#7a9a55', art: 'market.bin.fruit', plate: [0.5, 0.625, 0.46, 0.22], mouth: 0.17 }, ... ],   // 2-4
  items: [ { id: 'apple', name: 'Apple', bin: 'fruit', art: 'market.item.apple' }, ... ],
  copy: { title, tagline, how, win, lose } }
```

- `plate` = the label plate on the bin picture `[centre x, centre y, width, height]` as fractions; the label is drawn there in code (so a picture has a blank plate). `mouth` = the opening's y fraction (items vanish into it). Labels are at most 12 characters.
- An item without `art` is drawn by its `draw(ctx, size)` (paint around 0, 0 within `size`) or as a sticker disc in its `color` with its initial. A bin without `art` is a painted crate in its `color` with a plate.
- Optional `weight` on an item changes how often it falls. That is a rule, not art: a branded skin that should play exactly like the default leaves it out.

```js
RULES = { roundMs: 40000, introMs: 1500, strikes: 3, points: 100, multEvery: 4, multMax: 4, bands: [4000, 9000, 13500],
  speed: [ {streak: 0, fall: 92, gap: 1250}, {streak: 3, fall: 112, gap: 1100}, {streak: 6, fall: 136, gap: 960},
           {streak: 10, fall: 164, gap: 840}, {streak: 15, fall: 196, gap: 740} ], flyMs: 240, endHoldMs: 700 }
```

`speed` rows apply from their streak upward (`fall` px/s, a new item every `gap` ms). Perfect play scores about 16400 in 40 s; random swipes strike out with 0-400.

`checkContent({skin, rules})` returns `{ok, errors, warnings}`: 2-4 bins with labels <= 12 chars, unique ids, every item's bin exists, every bin has items, round 30-45 s, three ascending bands, a curve that only speeds up, no two items in one lane overlapping (`fall x gap >= item size + 8`). `node checks/content.mjs` runs it plus the feel bands (perfect = 3 stars, random and passive = 0, the ad demo wins) on 20 seeds for every skin, and checks that two skins with the same bin count play the identical timeline.

## Integration (generic, 15 lines)

```js
const sort = GameDNA_DropSort.create({ seed, skin: mySkin, art: myImages,           // images already loaded
  onSort: ev => { myFeedback(ev); }, onEnd: (result, info) => { myResultsOnce(result, info); } });
sort.start({ seed });
function fixedStep() {                                                               // every 60 Hz step, fast-forwards too
  sort.update(paused ? 0 : 1000 / 60);
}
onKey(k => sort.press({ ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'drop', '1': 'bin0', '2': 'bin1', '3': 'bin2' }[k]));
onPointer((type, x, y) => sort.pointer(type, x - field.x, y - field.y));             // field px
function draw(ctx) {
  ctx.save(); ctx.translate(field.x, field.y); ctx.beginPath(); ctx.rect(0, 0, 360, 640); ctx.clip();
  sort.drawWorld(ctx); /* your effects */ sort.drawFieldUI(ctx); sort.drawCard(ctx);
  ctx.restore();
}
```

## Self-check without a browser

- The module file is byte-identical to the original; it loads before your code.
- `update` is called from the fixed step only (never from `draw`), with 0 while paused; a `?t=` fast-forward calls it too.
- `GameDNA_DropSort.checkContent({skin, rules})` returns `ok: true` for your skin.
- Walk one item: spawn under the HUD -> falls -> you press right -> `drop` -> `sort` with `correct` -> `+100` over the bin.
- Your results code runs once, from `onEnd`.
