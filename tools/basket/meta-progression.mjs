// Basket hint for G-09 meta-progression: how to wire the module into an UNKNOWN run-based game, by role.
// Never name a host's functions here. {{key}} = parameter value chosen for this combo. (Coordinator: copy to tools/basket/meta-progression.mjs.)
export default {
  stage: 'ui',
  lead: 'The hall opens at: {{opens}}, between runs only. Nothing else opens it except the autoplay path on the results screen.',
  does: 'The between-runs layer of a roguelite: currency earned every run from the run\'s own numbers, a hall between runs with a permanent unlock tree (costs, prerequisites, ranks, a lit-up animation when a node is bought), the summed bonuses handed to the next run exactly once (`beginRun().fresh`), a run-end summary that counts every line, the total and the wallet up, and a run-start banner. The module enforces the rules and saves progress (own checksummed storage key, export / import code, or the game\'s save via `serialize()`); the game only applies the bonus and reports the numbers.',
  params: {
    opens: 'where the hall opens (shown at the top)', title: 'create `params.title`', currency: 'create `params.currency`', buyVerb: 'create `params.buyVerb`',
    theme: 'create `params.theme`', costScale: 'create `params.costScale`', layout: 'create `params.layout`'
  },
  steps: [
    ['First, read the game', 'Find every path that starts a run (start key, restart, autoplay timer; new-game code that ALSO runs at load does not count), the one place a run ends with its numbers (kills, level, win), the title / results screens, the fixed step, the draw pass, the key and pointer handlers, the autoplay flag and the HUD rects.'],
    ['Design the tree (data)', '6-8 nodes `{id, name, icon, cost, col, row, requires: [ids], effects: {key: amount | [per rank] | \'id\'}, text: \'+{value} ...\'}` with original names: effects the game can apply at a run start (max HP, speed, reach, a starting item or weapon, a deck change) and one `earn` node (reserved key: +% currency, applied by the module). Root cost about what one run earns x {{costScale}}, rising along the tree.'],
    ['Once, after the canvas exists', '`meta = GameDNA_MetaProgression.create({view: {x, y, w, h} (logical), key: \'<short-unique-game-name>\', nodes, labels: {maxHp: \'max HP\', ...}, params: {title: \'{{title}}\', currency: \'{{currency}}\', buyVerb: \'{{buyVerb}}\', theme: \'{{theme}}\', costScale: {{costScale}}, layout: \'{{layout}}\'}, autoplay: () => <autoplay flag>, uiRects: () => <HUD and panels>})`.'],
    ['Where a run starts (the one real place)', '`const r = meta.beginRun(); if (r.fresh) <apply r.bonus as base + bonus>`. If the run setup reads its config before that point, write that config from `meta.bonuses()` as absolute values before the run is created (and after each purchase), and still call `beginRun()` at the start.'],
    ['Where a run ends (once)', '`meta.endRun([{label: \'Foes felled\', count: kills, rate: 0.05}, {label: won ? \'Victory\' : \'Survived\', amount: won ? 30 : 10}, ...])`.'],
    ['Between runs', '{{opens}} -> `meta.openHub()`; `meta.showEntry(true, {x, y})` on those screens (hide it in a run). While `meta.isOpen()`: every key to `meta.key(k)` (keep the autoplay toggle), pointer downs to `meta.pointer(\'down\', x, y)`, then return. Under autoplay: open it once on the results screen after `meta.summaryDone()`; its bot spends and closes it before the game\'s autoplay leaves that screen. Hide the summary (`meta.hideSummary()`) when leaving the results screen.'],
    ['Fixed step and draw', '`meta.update(stepMs)` once per step in every scene (fast-forwards included); `meta.draw(ctx)` last in the draw pass.']
  ],
  gotchas: [
    'The bonus doubles or grows each run -> applied with `+=` on something that survives the run, or on every `beginRun()`: apply inside `if (r.fresh)` as base + bonus.',
    'Run 1 after a reload has no bonus -> `beginRun()` also ran at load (new-game code before the title), so the real start got `fresh: false`.',
    'Currency paid twice or not at all -> `endRun()` in two places, or no `beginRun()` for that run (it returns null).',
    'The next run starts behind the open hall, or the hall eats the start key -> open it only between runs; `beginRun()` closes it; route keys to it only while `isOpen()`.',
    'Autoplay stalls on the results screen -> the hall was opened without autoplay passed to `create`; its bot only runs when `autoplay()` is true.',
    'The summary covers the result screen -> pass `uiRects()` with the result panel; the module places the summary clear of it (narrower when crowded).',
    'Stills change between loads -> do not read the progress yourself on a `?t=&freeze=1` page (the module never does).'
  ],
  checks: [
    'A run ends: the summary counts each line, the total and the wallet up; {{opens}} opens the hall; a sealed node shows its requirements, a short one says how much is missing, buying lights it and its links and charges exactly the cost.',
    'The next run starts with the bonus once (base + bonus, not base + 2 x bonus); reload keeps the progress; export / import a code works.',
    '`?auto=1` still plays to its end (and spends between runs); `?t=<ms>&freeze=1` unchanged; no console errors.'
  ],
  selfcheck: [
    'Grep `beginRun(`: one call, where every run starts, bonus applied inside `if (r.fresh)`; grep `endRun(`: one call per run end.',
    'Worked example: 1044 kills x 0.05 + 30 = 82 (102 with a +25 % earn node); buy a 20-cost root -> wallet - 20; next run max HP = base + 20.',
    '`update(` every step, `draw(` last, `openHub(` only between runs, keys to `key()` while `isOpen()`.'
  ],
  offers: {
    'ui-rects': { title: 'hall and summary', text: '`meta.lastDrawn()` lists the hall panel, the summary, the banner and the entry badge; other overlays should not draw over the open hall (it is modal).' },
    'save': { title: 'host save', text: 'With I-04 save-slots, pass `store: \'none\'` and put `meta.serialize()` inside the slot data, `meta.deserialize(d)` in the load.' }
  }
};
