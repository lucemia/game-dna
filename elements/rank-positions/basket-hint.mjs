// Basket hint for A-24 rank-positions: how to wire the module into an UNKNOWN game, by role (no host names).
export default {
  stage: 'systems',
  does: 'Each side of the battle stands in one line of ranks 1..{{ranks}} (rank 1 = front). Every command has rank data: the ranks it can be used from and the ranks it reaches; a command used from a wrong rank is greyed out and only reachable targets can be picked. Push, pull, lunge, swap and a Step command slide fighters past each other; a fall closes the line ({{fallen}}). The game keeps its own damage, hit chance and turn order: the module decides who may act, whom they may hit and where everyone stands.',
  params: {
    ranks: 'create `ranks`', fallen: 'create `params.fallen` (close: the units behind step forward; corpse: remains hold the rank)',
    corpseActs: 'create `params.corpseActs`', slideMs: 'create `params.slideMs`', plates: 'create `params.plates`',
    retarget: 'create `params.retarget`', style: 'create `params.style` (auto follows the skin / canvas)'
  },
  steps: [
    ['Rank data, next to the game\'s command and enemy attack definitions',
      'One object `SKILLS = {id: {use, hits, side, aoe, push, pull, self, swap}}` with an entry for EVERY command, spell, item and enemy attack (ranks as strings like `\'12\'`). Melee `use: \'12\', hits: \'12\'`; ranged and spells from the back (`use: \'234\'` or `\'123\'`) with wider hits; heals and items `side: \'ally\'`; guard `side: \'self\'`; area spells `aoe: true`; one strong enemy attack gets `push: 1`; add `step: \'shift\'`. Every fighter must have a usable command from every rank it can stand on (check: `GameDNA_RankPositions.lint(SKILLS, {{ranks}})` returns []).'],
    ['Once (or at every battle start), before anything calls it',
      '`rp = GameDNA_RankPositions.create({ranks: {{ranks}}, skills: SKILLS, isAlive: id => <that fighter\'s HP > 0>, anchor: id => ({x: <feet centre x>, footY: <feet y>, top: <sprite top>, w: <sprite width>}) in the canvas px it is drawn at, uiRects: () => [<HUD rects>], params: {fallen: \'{{fallen}}\', corpseActs: {{corpseActs}}, slideMs: {{slideMs}}, plates: \'{{plates}}\', retarget: \'{{retarget}}\', style: \'{{style}}\', ui: <1 on a 256-px pixel canvas, 2-3 on HD>}})`. Give every fighter a stable string id.'],
    ['Where a battle or wave starts (and restarts)', '`rp.line(\'party\', <ids front first>)`; `rp.line(\'foes\', <ids, nearest the party first>)`.'],
    ['Where fighters\' screen positions come from',
      'Keep the game\'s slot points as an array per side (rank 1 = the slot nearest the enemy) and draw each fighter at `rp.place(id, SLOTS[side])` (it glides during slides). Hit tests, effects and anchors must read the same position.'],
    ['Every menu, tap test, enemy AI and autoplay that picks a command or a target',
      'Grey out a command when `!rp.usable(actorId, skill).ok` and refuse it. Target lists = `rp.targets(actorId, skill)` (for area commands, all of them). Enemy AI and autoplay: `const p = rp.plan(id, <its skills in priority order>, {pick: list => <the game\'s own choice among list>})`; `p.skill` with `p.target`, or a step when only `p.shift` (-1 forward, 1 back) is set. Add a player "Step" command that moves one rank.'],
    ['Where an action applies its effect (the moment it resolves)',
      '`const r = rp.act(actorId, skill, targetId, {defer: true}); if (!r.ok) <skip the action>;` apply the game\'s own effect to every id in `r.hit`; then `rp.commit(r)` (moves after the damage: a fighter who just fell is not shoved). The Step command: `rp.act(id, \'step\', -1 | 1)`.'],
    ['The fixed update step (live loop, `?t=` fast-forward and autoplay all reach it)', '`rp.update(<step ms>)` once per step.'],
    ['Drawing', '`rp.drawGround(ctx)` after the floor, before the fighters; `rp.draw(ctx)` after the fighters, before the HUD. While the player chooses a command or a target: `rp.aim(actorId, skill, targetId)`; otherwise `rp.aim(null)`. Optional in a menu row: `rp.drawPips(ctx, skill, x, y, {actor: actorId})`.']
  ],
  gotchas: [
    'An enemy or autoplay hits a fighter out of reach -> one chooser still builds its own target list: every chooser uses `rp.targets` or `rp.plan`.',
    'A greyed command still fires -> the action resolves without `rp.act`, or ignores `ok: false`.',
    'Fighters stay put after a shove -> positions still come from fixed slots: draw at `rp.place(id, SLOTS[side])`.',
    '`?auto=1` stalls or loops -> a fighter with no usable command never acts: use `rp.plan` and act its `shift` with the step skill.',
    'A fighter falls and the next wave starts with a gap -> call `rp.line` at every battle and wave start.',
    'ReferenceError or a blank screen at load -> `rp` used before `create` ran; create it first.'
  ],
  checks: [
    'A melee fighter on a back rank sees its melee command greyed; only enemies in its reach can be targeted; the reach rings light only those.',
    'A push slides the target one rank back and its neighbour one forward; a fall closes the line (or leaves remains with `corpse`).',
    '`rp.stats().illegal` stays 0 and `rp.stats().permErrors` 0 after a full `?auto=1` run, which still ends; `?t=<ms>&freeze=1` matches live play.'
  ],
  selfcheck: [
    'Grep every target list, every enemy / autoplay choice and every damage call: each goes through `rp.targets` / `rp.plan` / `rp.act`.',
    'Every fighter is drawn at `rp.place`; `rp.update` runs once per fixed step in every loop; `rp.line` runs at every battle / wave start.',
    'Walk one push: the enemy at rank 1 is shoved -> it moves to rank 2 and the enemy at rank 2 moves to rank 1; a fighter at rank 4 whose only command is melee (`use 12`) gets `plan` -> `{shift: -1}`.'
  ],
  addon: {
    builtin: 'positions',
    steps: [
      ['Load', '{{sys.modules}}: `rank-positions.js`. Do not paste it into the game script.'],
      ['Rank data and the instance (ADDONS SLOT)', '{{with.data}}'],
      ['Positions (starter, section 3)', '{{with.positions}}'],
      ['Commands and targets (starter, section 6)', '{{with.menu}}'],
      ['Resolve (starter, section 4)', '{{with.resolve}}'],
      ['Clock and drawing', '{{with.clock}}']
    ],
    gotchas: [
      'Enemies or autoplay still hit out of reach -> the enemy chooser or autoplay tactics still pick from every living fighter.',
      'Fighters do not move after a push -> the starter still draws from its fixed positions; copy `rp.place` into them every frame.',
      'A queued action hits a fighter that moved -> it is resolved by `rp.act` at the hit frame, which retargets the nearest legal fighter or refuses.'
    ],
    checks: ['A knight at rank 1 shoves the front enemy back one rank; a fighter whose command is greyed cannot pick it; the autoplay ends battles with `rp.stats().illegal` 0.'],
    selfcheck: ['Trace one enemy turn: ATB queue -> `chooseEnemyAction` uses `rp.plan` -> `startAction` -> `resolveAction` calls `rp.act` -> `applyHit` for `r.hit` -> `rp.commit`.'],
    with: {
      'active-time-battle': {
        data: 'This add-on is the one exception to "add code only through the extension points": who may act and whom they may hit live in the starter\'s menu, autoplay, enemy chooser and resolve code, so it needs the small starter edits listed in the next steps (sections 3, 4, 6 and one line in 8). Keep everything else in the starter unchanged; the diff outside the ADDONS SLOT should be only those edits. Add `<script src="rank-positions.js"></script>` in the ADDONS SLOT, then one `<script>`: `SKILLS` with an entry per hero class Attack (`attack-knight: {use: \'12\', hits: \'12\', push: 1}`, `attack-rogue: {use: \'123\', hits: \'12\'}`, `attack-mage: {use: \'12\', hits: \'1\'}`), per spell (`flame: {use: \'234\', hits: \'123\'}`, `frost: {use: \'234\', hits: \'1234\'}`, `mend` and `quicken` with `side: \'ally\'`), per enemy type (`enemy-brute`, `enemy-sentinel`, `enemy-imp`, `enemy-gshaman`, `enemy-bat`, `enemy-slime`: melee types `use: \'12\'`, casters and flyers reach further) and `step: \'shift\'`. `GAME.skillOf(action)` maps an action `{cmd, spell, actor}` to a skill id (`magic` -> the spell, `enemy` -> `enemy-<look.type>`, `attack` -> `attack-<look.cls>`, `step`). `GAME.ranks = GameDNA_RankPositions.create({ranks: 4, skills: SKILLS, params: {ui: 1, style: \'pixel\'}, isAlive: id => <that actor in GAME.B.all is not dead>, anchor: id => GAME.anchor(id), uiRects: () => GAME.uiRects()})`. Register an addon whose `onBattleStart` calls `GAME.ranks.line(\'party\', ...)` and `line(\'foes\', ...)` with the ids from the starter (party in roster order, enemies nearest the party first).',
        positions: 'In `newBattle()`, after `POS` is filled: save the slot points per side (`GAME.slots = {party: [...], enemy: [...]}` in rank order; enemies sorted by x, nearest the party first) and the rank order ids, and expose `GAME.POS = POS`. Every frame (addon `update`) copy `GAME.ranks.place(id, GAME.slots[side])` (rounded) into `GAME.POS[id]`, so anchors, sprites, effects and gauges move with the ranks.',
        menu: 'Add `Step` to `CMDS` and `step: [34, 6]` to `DUR`; `confirm(3)` submits `{cmd: \'step\', dir: rank > 1 ? -1 : 1}` and `startAction` skips `stageFx` for it. In `menuKey`, Attack and each spell open their target stage only with a legal list: `legal(id, action, side)` = living fighters of that side whose id is in `GAME.ranks.targets(id, GAME.skillOf(action))`; arrows cycle that list. `drawHud` greys Attack and spells that `GAME.ranks.usable(...)` refuses. `decide()` (autoplay) picks from the same legal lists and returns `{cmd: 3}` (Step) when nothing reaches; `chooseEnemyAction` uses `GAME.ranks.plan(id, [GAME.skillOf({cmd: \'enemy\', actor: id})])` and returns `{cmd: \'step\', dir}` when it says shift.',
        resolve: 'At the top of `resolveAction(a)`: a step calls `GAME.ranks.act(a.actor, \'step\', a.dir)` and returns; otherwise `const r = GAME.ranks.act(a.actor, GAME.skillOf(a), a.target, {defer: true}); if (!r.ok) return;` set `a.target = r.target` (it may have been retargeted), run the original rules (moved into `resolveRules(a)`, unchanged: they call `applyHit`), then `GAME.ranks.commit(r)`.',
        clock: 'The addon `update(game, info)` calls `GAME.ranks.update(info.dt)` (0 while frozen) and sets `GAME.ranks.aim(...)` from `GAME.menu` (target stage: the command and `m.tgt`; menu open: the hero only; else `aim(null)`). Draw: one line in `drawField()` after the contact shadows, `GAME.ranks.drawGround(g)`; the addon `draw(g, layer)` calls `GAME.ranks.draw(g)` on the `fx` layer.'
      }
    }
  },
  offers: {
    'ui-rects': { title: 'rank marks', text: 'The rank rings and numerals sit just under each fighter\'s feet (`rp.lastDrawn()`); other overlays should keep the 12 px band under the feet free.' }
  },
  wants: {
    'battle-start': { title: 'lines', text: 'Call `rp.line(...)` for both sides there, after the other element has built the fighters.' },
    'hit-site': { title: 'hit sites', text: 'The other element\'s hit site runs for each id in `rp.act(...).hit`, after `act` and before `commit`.', check: 'A refused command shows no hit feedback at all.' }
  }
};
