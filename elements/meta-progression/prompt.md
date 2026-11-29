# Add a meta-progression hub (permanent unlocks between runs) to my game

Defaults: `{{title}}` = THE EMBER HALL, `{{currency}}` = Embers, `{{buyVerb}}` = KINDLE, `{{theme}}` = ember, `{{costScale}}` = 1, `{{opens}}` = X on the title and results screens.

My game is run-based (runs start, end in a win or loss, and start again). Add a meta-progression layer: currency earned every run, a hub between runs with a permanent unlock tree, bonuses applied once at the next run's start, and a run-end summary that counts the earnings up. I give you `meta-progression.js` (one global, `GameDNA_MetaProgression`) and its `README.md` (the API). **Include the module verbatim** (`<script src>` before my game script, or pasted unchanged). It enforces costs, prerequisites and ranks, draws everything, saves progress, and never touches my variables.

## Steps

1. **Read my game first.** Find where a run starts (every path; new-game code that also runs at load does not count), where it ends (once, with its numbers), title / results screens, the fixed step, the draw pass, key and pointer handlers, the autoplay flag, HUD rects.
2. **Design a tree of 6-8 nodes** with original names, as `nodes` data (`id, name, icon, cost, col, row, requires, effects, text`). Effects must be things my game can apply at a run start (max HP, speed, pickup reach, a starting item or weapon, a deck change) plus one `earn` node (reserved key: +% currency). Costs `{{costScale}}` x what one average run earns for the root, rising along the tree.
3. **Create it once**: `GameDNA_MetaProgression.create({view: {x, y, w, h}, key: '<my-game>', nodes, labels: {maxHp: 'max HP', ...}, params: {title: '{{title}}', currency: '{{currency}}', buyVerb: '{{buyVerb}}', theme: '{{theme}}'}, autoplay: () => <autoplay flag>, uiRects: () => <my HUD and panels>})`.
4. **Run start** (the one real place): `const r = meta.beginRun(); if (r.fresh) <apply r.bonus>` as `base + bonus` (never `+=` on something that survives the run). If my run setup reads its config before that point, write the config from `meta.bonuses()` (absolute values) before the run is created and still call `beginRun()`.
5. **Run end** (once): `meta.endRun([{label, count, rate}, {label, amount}])` from the run's own numbers (kills, level, win).
6. **Hub**: `{{opens}}` calls `meta.openHub()` between runs only; `meta.showEntry(true, {x, y})` on those screens. While `meta.isOpen()`, keys go to `meta.key(k)` and pointers to `meta.pointer(type, x, y)` only (keep my autoplay toggle). Under autoplay, open it once on the results screen after `meta.summaryDone()`; its bot buys and closes it before my autoplay moves on.
7. **Every step** `meta.update(stepMs)` (every scene, fast-forwards included); **draw** `meta.draw(ctx)` last.

## Keep everything working

`?auto=1` still plays to its end; `?t=<ms>&freeze=1` stills unchanged; my keys, restart and title keep working; nothing removed or renamed. All names original.

## Acceptance checks

- A run ends: the summary counts each line up, then the total, then the wallet.
- The hub opens with `{{opens}}`: locked nodes show a padlock and their requirements, unaffordable ones say how much is missing, buying lights the node and its links and charges exactly the cost.
- The next run starts with the bonus once (a second `beginRun()` returns `fresh: false`); reload keeps the progress.

## Self-check without a browser

- The module is byte-identical. Grep `beginRun(`: one place, bonus applied inside `if (r.fresh)`; `endRun(`: one call per run end.
- Worked example: 1044 kills x 0.05 + 30 = 82 currency (102 with a +25 % earn node); buying a 20-cost root leaves 62; the next run's max HP = base + its bonus, not base + 2 x bonus.
- `update(` every step, `draw(` last, `openHub(` never during a run.
