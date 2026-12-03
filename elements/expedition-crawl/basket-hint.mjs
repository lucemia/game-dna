// Basket hint for A-25 expedition-crawl: how to wire the module into an UNKNOWN game, by role, and the starter's extension points.
// Never name a host's functions here. {{key}} = parameter value chosen for this combo. (Coordinator: copy to tools/basket/expedition-crawl.mjs.)
export default {
  stage: 'systems',
  does: 'Adds a gothic expedition crawl: a party of four walks right through candle-lit corridors and rooms of a small seeded room graph (choose a path, scout, turn back), meets ambushes, traps and curios, and fights in place as a side-view turn battle in speed order where every skill is rank-limited through the A-24 rank-positions module (rank-positions.js, shipped beside it, loaded first). Torches, food and keys; light drains as the party walks; hunger without food. Classes, skills, enemies, packs, curios, traps and events are plain data with a headless checker and an autoplayer.',
  params: {
    walkSpeed: 'create `params.walkSpeed`', lightPerSeg: 'create `params.lightPerSeg`', torchLight: 'create `params.torchLight`', surprise: 'create `params.surprise`',
    scout: 'create `params.scout`', flee: 'create `params.flee`', corpses: 'create `params.corpses`', speed: 'create `params.speed`'
  },
  steps: [
    ['Before your game script', 'load `rank-positions.js` and then `expedition-crawl.js`, both unchanged. For the look, also load the gothic skin and the art your game already has (heroes through `attachArt({cutout, sprites, meta})`, see the README; without art the module draws plain silhouettes).'],
    ['How your game maps onto it (decide before coding)', 'the crawl is a mode of your game (keep your title, menus and hub). Your heroes, foes and rooms become data (`create({content: {classes, skills, enemies, packs, curios, traps, events, party}})`, formats in the README): every skill names `from` ranks and `hits` ranks; never write your own rank rules.'],
    ['Once, where an expedition starts', '`crawl = GameDNA_ExpeditionCrawl.create({seed, content, skin: \'gothic\', params: {walkSpeed: {{walkSpeed}}, lightPerSeg: {{lightPerSeg}}, torchLight: {{torchLight}}, surprise: {{surprise}}, scout: {{scout}}, flee: {{flee}}, corpses: \'{{corpses}}\', speed: {{speed}}}, hooks: {onHit, onEvent, onEnd}})`, `crawl.attachArt(art)`, then `crawl.start({seed, supplies: {torch, food, key}, gold, party})`.'],
    ['Your fixed step (every loop that steps the game, fast-forwards included)', '`crawl.setHeld({left, right})` from your held keys, then `crawl.update(stepMs)` once per step (`update(0)` while paused). Your autoplay -> `crawl.setAuto(true)`.'],
    ['Your input during the mode', 'discrete keys -> `crawl.press(k)` with k = left / right / up / down / ok / back / torch / 1-4 / move / pass / flee; a tap -> `crawl.tap(x, y)` in canvas logical px (HUD buttons, path rows, targets).'],
    ['Where the mode is drawn', '`L = crawl.layout(W, H)` (W, H = the canvas in logical px), then `crawl.drawWorld(ctx, L)`, your world effects, `crawl.drawDark(ctx, L)` (or your own light), `crawl.drawWorldUI(ctx, L)`, `crawl.drawHUD(ctx, L)`. Same transform for all four.'],
    ['Where the expedition ends', 'in `onEnd(result, info)` (\'victory\' | \'defeat\' | \'retreat\', `info.gold`, `info.relics`, `info.survivors`): run your results code exactly once.']
  ],
  gotchas: [
    'An error at create about rank-positions -> `rank-positions.js` is missing or loads after `expedition-crawl.js`.',
    'Skills greyed out everywhere -> a skill\'s `from` ranks do not include the rank the hero stands in; every class needs a skill usable from every rank (run `checkContent`).',
    'The party walks through a wall or stops in mid-air -> you moved the camera or the party yourself; the module owns both, draw with its layout.',
    'Numbers or bars on top of each other -> draw extra bars only into `barSlot(id).extra` (one slot per rank, never wider than the rank spacing).',
    'The fight freezes on a hero\'s turn under autoplay -> `setAuto(true)` was not called on the instance (autoplay picks are shown for a moment, then commit).',
    '`?t=` stills differ from play -> anything you draw on top must be advanced in the step, not in render.'
  ],
  checks: [
    'The party walks right through a corridor with candles; holding left walks back; the walls at both ends stop it where they are drawn.',
    'A fight starts in place: the turn strip shows the speed order; on a hero\'s turn skills that cannot be used from its rank are greyed and only legal targets get a chevron; push / pull / swap slide the units.',
    'Torches restore the light; food is eaten every few passages; reaching the boss room and winning ends the expedition once; your autoplay still finishes.'
  ],
  selfcheck: [
    'Both module files byte-identical, rank-positions.js first.',
    'Trace one hit: action -> A-24 act (reach, moves) -> `onHit` (target id) -> HP bar.',
    'Worked example: the Lancer in rank 3 can use Long Thrust (from 2-3, hits 1-2) on the foe in rank 1 or 2, not Sweep (from 1-2).'
  ],
  // Starter basket (FORMAT v1.2): the documented extension points of starter/index.html (see starter/README.md).
  starter: {
    name: 'The Sunken Abbey',
    modules: 'in the ADDONS SLOT `<script>` (pasted unchanged) or as `<script src>` tags right above it (`rank-positions.js` is already loaded by the starter: never load it twice). **Ranks, stress and light follow the starter\'s own rules and override the add-on READMEs\' generic advice:** ranks are A-24\'s (the starter already runs it: never create a second rank instance), an addon\'s bars go only into `GAME.barSlot(id).extra` (under the HP bar, one slot per rank) and the party rows\' spare line (`drawPartyRow`), light changes only through the `dark` draw layer and the `modSurprise` / `modLoot` / `modCrit` hooks with `GAME.flags.builtinLight = false`, and actions change only through `chooseAction`',
    register: 'push it onto `GAME.addons` in the ADDONS SLOT `<script>` of `index.html` (it runs before the game boots, so addons see the first run and every `?t=` frame) (hooks: `onHit(ev, game)`, `onKey(key, game)`, `update(game, info)`, `draw(g, layer, game)` with layer `fx` | `dark` | `overlay`, `drawUI(g, game)`, `drawBar(g, info, game)`, `drawPartyRow(g, info, game)`, `onRunStart(game)`, `onRunEnd(result, info, game)`, `onScene`, `onEvent`, `onTurn`, `onKill`, `onAction`, `onStep`, `onLoot`, `onBattleStart`, `onBattleEnd`, and the chains `chooseAction(action, unit, info)`, `modSurprise(chance, info)`, `modLoot(mult, info)`, `modCrit(chance, info)` that return a new value). New classes, skills, enemies and packs go in the same slot through `GAME.addSkill`, `GAME.addClass`, `GAME.addEnemy`, `GAME.addPack`. **Unit positions:** use the live `GAME.anchor(id)` (`\'h0\'`..`\'h3\'` heroes, `\'f<n>\'` foes, canvas logical px where it is drawn this frame) and avoid `GAME.uiRects()` (turn strip, banners, bars, HUD panels)',
    hit: '`onHit(ev, game)` runs on the frame of every HP change, after the module applied it: `ev = {kind: \'damage\' | \'heal\' | \'miss\', target (\'h<n>\' | \'f<n>\'), side (\'a\' party | \'b\' foes), source (attacker id or \'trap\' / \'hunger\'), skill, amount, hpBefore, hpAfter, crit, killed, corpse}`. Read-only. Helpers: `GAME.shake(px)`, `GAME.flash(color, frames, alpha)`, `GAME.hitStopMs(ms)`',
    draw: '`draw(g, layer, game)` with `layer === \'fx\'`: the logical canvas, during a run, after the world (scenery, props, units) and before the darkness, the bars, the turn strip and the HUD',
    rects: '`GAME.uiRects()` (the turn strip, banners, each unit\'s bar block `bar-<id>`, the HUD panels party / actions / expedition, plus the starter\'s title / shop / results / paused panels; logical px, last drawn frame) and `GAME.unitRects()` (every living unit\'s box with `id`)',
    field: '`GAME.viewRect()` = the world view `{x, y, w, h}` in logical canvas px (it changes with the window: read it every frame)',
    anchor: '`GAME.anchor(id)` -> `{x, y, cy, footY, top, left, w, h, dead, side}` where the unit is drawn this frame (canvas logical px)',
    clock: '`update(game, info)` runs every tick of every scene; `info.dt` is 16.67 ms, 0 while paused (Esc) or in hit-stop',
    reset: '`onRunStart(game)`',
    builtins: { numbers: '`GAME.flags.builtinNumbers = false` in the ADDONS SLOT (the starter then passes `numbers: \'off\'` to the module); keep `builtinFlash` unless the addon flashes itself' },
    keep: '`?auto=1`, `?t=<ms>&freeze=1`, `?seed=`, `?speed=`, keys P (autoplay), Z (ok), X (back), Esc (pause), T (torch), 1-4 (skills), M (move), F (flee), arrows / WASD through `GAME.held`, taps and the touch walk arrows',
    traceFrom: 'the hit site (`onHit` during an autoplay run: one hero skill on a foe, one foe skill on a hero)',
    autoCheck: '`?auto=1` still plays seed 13 to the results scene'
  },
  offers: {
    'hit-site': 'Every HP change goes through `onHit(ev)` on its frame: `{kind, target, side, source, skill, amount, hpBefore, hpAfter, crit, killed}`.',
    'freeze': '`update(0)` freezes the expedition and the battle.',
    'ui-rects': '`crawl.uiRects()` lists the turn strip, banners, bar blocks and HUD panels of the last drawn frame.',
    'anchor': '`crawl.anchor(id)` -> `{x, y, cy, footY, top, left, w, h, dead, side}` in logical canvas px; `crawl.unitRects()` = living units with ids.',
    'battle-start': 'A battle starts at the `battleStart` event (`hooks.onEvent`), in place in the corridor or room.'
  }
};
