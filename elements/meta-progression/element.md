# G-09 Meta-progression hub

## 1. What it is

The between-runs layer of a roguelite. Every run pays a currency (Embers by default) from the run's own numbers; between runs the player visits a hall with a **permanent unlock tree**: nodes joined by links, each with a cost, prerequisites and optionally ranks. Buying one plays a lit-up animation (a white flash and a ring at the node, sparks, light running down each link to the nodes it opens, padlocks popping off), and the wallet rolls down. The next run starts with the summed boons, handed to the game **exactly once per run**, and a banner lists them. When a run ends, a summary counts each earning line up, then the total, then the wallet. Progress is saved under the module's own checksummed storage key with an export / import code, or inside the game's own save (I-04 save-slots). The module enforces every rule; the game only applies the bonus it is handed and reports the run's numbers.

Not the in-run level-up pick (G-07 upgrade-draft) and not a shop of consumables (G-05): meta-progression is permanent and between runs.

## 2. Default parameters

| key | default | meaning |
|---|---|---|
| `opens` | X on the title and results screens | where the hall opens (the designer's words) |
| `title` | THE EMBER HALL | hall title (serif caps, gold) |
| `currency` | Embers | currency name (the icon is `currencyIcon`, default a flame) |
| `buyVerb` | KINDLE | the buy button |
| `theme` | ember | `ember frost verdant royal` (panel gradient, accent, glow) |
| `costScale` | 1 | multiplies every cost |
| `layout` | auto | landscape (tree left, detail card right) or portrait (tree over card) by view shape |
| `countMs` / `lineGap` | 420 / 360 ms | summary: each line counts for 420 ms, lines start 360 ms apart |
| `bannerMs` | 2900 ms | run-start banner hold |
| `autoStepMs` | 420 ms | hub bot: aim, then buy, about one node a second |

## 3. Variants

- **Ember hall**: the default, warm gold.
- **Wayshrine (cards)**: `royal` theme, Glimmer, OFFER (a deck-building run: max HP, a card added, a card removed).
- **Frost forge**: `frost` theme, Shards, FORGE.
- **Slow grind**: `costScale` 2 (two runs per node early on).

## 4. Interface

Needs: one `beginRun()` where a run really starts (apply `r.bonus` inside `if (r.fresh)`, as base + bonus), one `endRun(lines)` per run end (`{label, count, rate}` or `{label, amount}`), a between-runs key that calls `openHub()`, keys / pointers routed to `key()` / `pointer()` while `isOpen()`, `update(ms)` every step, `draw(ctx)` last; optional `uiRects()`, the autoplay flag, `icon()` for painted icons, `store: 'none'` + `serialize()` / `deserialize()` for a host save.

Provides: `bonuses()` (numbers summed per rank, lists for item or weapon ids, reserved `earn` = +% currency applied by `endRun`), the hall, the summary, the banner, the entry badge, `status / buy / canBuy` from code, `exportText / importText`, debug events (`begin end buy save load import open close grant`).

## 5. Screen rules (exact numbers)

- 640x360 logical = scale 1 (it scales with the view; portrait views use a 360-wide reference). Hall panel inset 10 px; header 42; footer 24; detail card 184 wide (landscape) or up to 170 tall (portrait).
- Nodes: radius 11-19 px from the grid gap; rim = gold (owned or affordable), steel (open but short), dark iron (sealed); a padlock on sealed nodes; a cost pill 13 px tall under each node (red when short), a check when fully kindled; rank pips above. Affordable nodes pulse a ring every 1.1 s; owned nodes breathe a glow.
- Links: dark groove 6 px; owned-to-owned glowing accent 2.8 px with two light dots flowing; owned-to-open dashed and marching; sealed dotted.
- Buy: flash 0-30 % of 760 ms, ring to 2.9x radius, 16 sparks, ignite along each child link 520 ms (staggered 70 ms), padlock pops at 620 ms; `-cost` floats under the wallet for 1 s; the wallet rolls (no jump).
- Summary: 240 wide (204 or 176 when the screen is crowded), placed clear of `uiRects()` while it fades in (280 ms), then it stays put. Lines at 260 + i x 360 ms, total after the last line, wallet roll after the total.
- Text: body 10 px, labels 8.5 px minimum at scale 1 (phone portrait at 390 CSS px stays >= 9 CSS px); no two text lines overlap (checked).

## 6. Common mistakes (symptom -> fix)

- The bonus applies twice or grows every run -> it was added with `+=` to something that survives, or applied on every `beginRun()`: apply only when `fresh`, as base + bonus.
- The first run after a reload has no bonus -> `beginRun()` was also called at load (new-game code that runs before the title), so the real start got `fresh: false`: call it where the run starts.
- Currency is paid twice / never -> `endRun()` in two places (scene change and run-end callback) or before `beginRun()`: one call per run end.
- The hall never closes under autoplay or the next run starts behind it -> open it only after `summaryDone()` on the results screen; `beginRun()` closes it.
- Keys move the hero while the hall is open -> route every key to `meta.key()` while `isOpen()` and return.
- Stills differ between loads -> something read storage on a `?t=&freeze=1` page; the module never does, so do not load your own copy either.

## 7. Acceptance moments

Demo `demo/index.html` (one clock for the tour and `?t=`; checks/state.json lists each moment's expected state):

1. `?t=3500&freeze=1`: run over, the summary counting its lines (total not yet).
2. `?t=5400&freeze=1`: summary done, +73, wallet 0 -> 73.
3. `?t=7600&freeze=1`: the hall open, Hearth Oil affordable and selected, the rest sealed.
4. `?t=8150&freeze=1`: Hearth Oil kindled: burst, light running down both links, -20 under the wallet.
5. `?t=10300&freeze=1`: Swift Stride kindled, links flowing, NEXT RUN STARTS WITH chips.
6. `?t=11800&freeze=1`: Whetstone too dear: NEED 47 MORE, the button shakes.
7. `?t=13000&freeze=1`: Ember Tithe sealed: REQUIRES Swift Stride (check) and Lodestone (padlock).
8. `?t=15300&freeze=1`: run 2 starts with +20 MAX HP and +10% SPEED; the host HP bar reads 140.
9. `?t=21800&freeze=1`: run 2 summary, wallet 18 -> 121.
10. `?t=24300&freeze=1`: autoplay in the hall: the bot kindled Lodestone.
11. `?t=30700&freeze=1`: run 3 banner with four boons.
12. `?t=37600&freeze=1`: run 3 summary with the Boon bonus +25% line, total +141.
13. `?view=tree&t=1500&freeze=1`: promotion still, a grown tree with Whetstone at rank 2 of 3.
Phone (390 px, portrait layout): moments 2, 4, 8 and 13 with `&portrait=1`.
