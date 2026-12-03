# P-02 Falling-item sort (`drop-sort`, system)

## What it is

A one-screen sorting mini-game of the kind used as a playable ad hook (an interactive ad mini-game: the ad is the game itself, nothing else is claimed). Items fall in lanes toward a row of 2-4 bins in a fixed **360 x 640 portrait field**. The lowest falling item glows and its lane lights up to the bin it will land in; the player moves it (always the glowing one) with a swipe or the arrow keys, drops it with a downward swipe or Down, or taps a bin (or presses 1-4) to throw it straight in. A **right bin** bounces, sparkles and shows `+100` (`+200`, `+300`, `+400` as the streak multiplier grows every 4 in a row); a **wrong bin** shakes with a red X and "Nope!", spits the item high back out over the field (a stretched, spinning arc that ends in a puff before it can reach another bin) and costs one of three chances. The **streak drives a speed curve**: at 3, 6, 10 and 15 in a row the fall gets faster and items come closer together ("Faster!" on the counter strip); a wrong sort resets it. A round lasts 40 s (30-45) or ends at the third wrong sort, then a **score card** counts up the score, pops 0-3 stars ("Stall stocked!"; a round lost on chances earns no stars: "What a mix-up!") and offers an instant "Play again". The rule is clear within a second (match the picture to the label), the first touch is prompted by an arrow over the right bin, an idle player gets the arrow again after 3 s, and a session is 15-60 s.

**Skins are data.** Items, the bin each belongs to, bin labels and colours, the label plate and mouth on each bin picture, the palette, the brand name and mark and the copy are one plain object; the pictures are separate. The starter ships three skins that play the **identical round** (same spawn times, lanes and outcomes for the same seed; the checker proves it): **Market Morning** (neutral default: fruit, veggies, bakery), **Pipfizz Juice Stand** (an invented juice brand: citrus, berry, tropical jars) and **Loopkin Recycling Drive** (an invented recycling drive: paper, plastic, glass, metal wheelie bins, four lanes). Both brands are made up for demonstration; they are not real companies.

**Art direction (own):** hand-painted gouache with soft brush texture, a thin warm dark-brown outline and light from the upper left; every item is a die-cut **sticker** with a thick cream border, so it reads on any backdrop; bins are chunky painted containers with a blank cream plate whose label is drawn in code; backdrops are soft, light, low-contrast portrait scenes (a village market, a seaside juice stand, a park on recycling day) with a counter or paved strip where the bins stand. No characters. The pictures were generated for this element with Codex image_gen through `tools/assets/gen.sh` (records in `art-gen/`); the HUD, labels, marks, pops, particles, banners, card and every fallback are drawn in code.

**The ad signature:** `?auto=1` plays the ad demo: the second item goes into a wrong bin (the funny fail: buzz, X, the item spat out), then perfect play to three stars. Random swipes strike out in about 10 s with the funny-fail card and an instant retry.

## Default parameters

| key | default | meaning |
|---|---|---|
| `roundSec` | 40 | round length (30-45 s) |
| `strikes` | 3 | wrong sorts that end the round (0 = never) |
| `speed` | 1 | fall speed multiplier (the gap between items shrinks with it) |

Rules data (`GameDNA_DropSort.RULES`): `points` 100, `multEvery` 4, `multMax` 4, `bands` [4000, 9000, 13500] for 1-3 stars (perfect play scores 16400 in 40 s), `speed` curve rows (streak 0: 92 px/s, an item every 1250 ms; 3: 112 / 1100; 6: 136 / 960; 10: 164 / 840; 15: 196 / 740), `introMs` 1500, `flyMs` 240, `endHoldMs` 700. Items are 64 px with three bins, 56 px with four.

## Variants

- **Standard round**: defaults.
- **Short ad round**: `roundSec` 30.
- **Rush**: `speed` 1.35, `strikes` 2.
- **Relaxed**: `strikes` 0 (no strike-out), `speed` 0.8.

## Interface

- `GameDNA_DropSort.create({seed, skin, art, rules, params, pops, onEvent, onSort, onEnd})`; `start`, `update(dt)` (the only place state changes), `press('left' | 'right' | 'drop' | 'bin0'..)`, `pointer(type, x, y)` (field px), `hit(x, y)` (the card button), `setAuto('perfect' | 'demo' | 'random' | 'passive' | null)`, `drawWorld` / `drawFieldUI` / `drawCard`, `state()`, `anchor(id)` (`'i<n>'` or `'bin-<id>'`), `uiRects()`, `unitRects()`, `addBin`, `addItem`, `stats()`; pure `checkContent({skin, rules})` and `simulate({seed, skin, rules, player})`.
- The hit site `onSort(ev)`: `{correct, points, mult, streak, strike, item, bin, want, target: 'bin-<id>', x, y}` on the frame of each sort.
- Starter (Sort Rush): `window.GAME` with addons (`onSort` / `onHit`, `onKey`, `update`, `draw(g, 'fx' | 'overlay')`, `drawUI`, run and scene events), `GAME.addCategory(bin, items)`, `GAME.addItem(def)`, `GAME.shipped = {bins, items, skins}`, `anchor`, `uiRects`, `unitRects`, `fieldRect`, flags (`builtinHint`, `builtinSound`, `builtinShake`, `builtinPops`), `?auto=1`, `?t=&freeze=1`, `?skin=`, `window.__state()`. Details: `module/README.md`, `starter/README.md`.

## Screen rules

- The field is always 360 x 640 logical px and the round is the same at every window size; the layout around it changes (a how-to card and a sort guide beside it on wide screens, a brand strip above and a hint strip below on a phone held upright). Same seed = same round at any size.
- Items spawn under the HUD band and slide out of it; nothing pops in on screen. The glowing item is always the lowest falling one; lane changes glide (55 ms ease), never jump.
- The HUD (score with multiplier and streak, timer pill, hearts) stays in the top band; pops sit over their own bin, and an older pop on the same bin fades out in 140 ms when a new one arrives; the "Faster!" toast sits on the counter strip under the bins where nothing falls; the card and banners cover the field only when the round is not running.
- Bin labels are drawn in code on the picture's blank plate and fitted to it; HUD text is at least 12 logical px (12 CSS px or more on a 390 px phone).
- Every state change happens in `update()`, so a `?t=&freeze=1` still equals live play at the same frame (checked pixel by pixel).

## Common mistakes

- Calling `update` from the draw loop or not at all behind a menu: items freeze or a `?t=` still differs from play.
- A bin picture without `plate` (blank plate, no label) or an item whose `bin` matches no bin id (every sort counts as wrong): run `checkContent`.
- Starting the round before the pictures are decoded: the first frames (and `?t=` stills) show the code fallbacks.
- Resizing the field to the window: the round then differs between a phone and a desktop.
- Giving a branded skin a different rule (an item `weight`, a shorter round): it no longer plays the same round as the default; brands change data and art only.
- An addon that shows its own numbers without `GAME.flags.builtinPops = false`: two numbers per sort.

## Acceptance moments

`shots/manifest.json` lists each still with what it must show; `checks/moments.json` verifies the state at each (`src/shots.py`):
1. `?t=2700&freeze=1` (demo) the first item slides out from under the HUD, glowing, its lane lit down to its bin.
2. `?t=4300&freeze=1` the ad demo's funny fail: the bread thrown into the Fruit crate, "Nope!", the red X, the bread spat out spinning, a heart lost.
3. `?t=8550&freeze=1` a right sort (+100 over its bin) and "Faster!" on the counter strip (streak 3: speed level 2).
4. `?t=30000&freeze=1&skin=juice` the Pipfizz skin mid-round on a long streak (x4, +400 pops): the same round as Market Morning.
5. `?t=30000&freeze=1&skin=recycle` the Loopkin skin with four wheelie bins.
6. `?t=44200&freeze=1` the score card: "Stall stocked!", three stars, 14900.
7. `?t=13800&freeze=1&player=random` random swipes strike out: "What a mix-up!", no stars, Play again.
Starter stills (`starter-*.png`, `phone-*.png`): the title with the skin chips, a round on a wide screen with the side cards, the Pipfizz card, and two phone frames (Loopkin's funny fail, Market mid-round). `shots/contact.png` is the 3 x 2 sheet of moments 2-7; `shots/sheet.png` every item and bin alone.

## Checks

- `node checks/content.mjs` (`checks/content.json`): every skin passes `checkContent`; on 20 seeds perfect play = 3 stars, random swipes = 0, doing nothing = 0, the ad demo wins; Market Morning and Pipfizz play the identical timeline. Nine mutants fail (missing bin, empty bin, swapped bands, a slowing curve, a 90 s round, overlapping items, bands random can reach, every bin counted right, a skin smuggling an item weight).
- `checks/freeze-live.py` (`freeze-live.json`): live play driven by a manual requestAnimationFrame equals `?t=&freeze=1` at 14 frames of the demo and the starter (state and pixels); the mutant that counts the score up in draw fails.
- `checks/layout.py` (`layout.json`): 84 layouts (7 sizes x 3 skins x 4 moments): no overflow, field and UI rects inside the canvas, no UI rects overlapping, side cards off the field, HUD text >= 12 CSS px (7 on a phone held sideways: a known limit); the mutant with a side card on the field fails.
- `src/shots.py` (`moments.json`), `src/sheet.py` (`gates.json`: every item and bin one alpha piece), `tools/sprites/statecheck.py drop-sort` (no side-facing actors: items and bins are seen face on).
- Judge: `judge/hosts/starter-sort.py` + `judge/probes/drop-sort.js`; author runs `checks/judge-author-run.json` (plain starter) and `checks/judge-author-task.json` (a Dairy category added in the slot: newBins 1, newCorrect 11 per session).
