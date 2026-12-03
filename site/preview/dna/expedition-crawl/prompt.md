# Add Gothic expedition crawl to my game

Add the game element below to MY existing game, which you have not seen. It is a finished module file given with this prompt:

- `expedition-crawl.js` (one global, `GameDNA_ExpeditionCrawl`), API reference `expedition-crawl.README.md`

README example names are placeholders.

## Shared premises

1. **Include each module file verbatim; never edit it.** Load it with its own `<script src>` before the game's script, or paste it unchanged into its own `<script>` tag. If a module seems to need a change, adapt my game around it and tell me.
2. **Resolution:** keep my game's native resolution and integer scaling as they are. Call module draw functions on my 2D context inside the same transform as my sprites (one module pixel = one game pixel), and keep my game's own image-smoothing setting (off for pixel art, on for smooth or HD games; never switch it).
3. **Time:** drive every module from one fixed 60 Hz step (1000 / 60 ms). If my loop uses variable delta time, accumulate it and run whole steps (at most 250 ms per frame). Turn/phase logic stays mine; modules still update every step to animate.
4. **Coordinates:** native screen pixels (world minus camera) unless a section says tiles.
5. **Art and names:** anything new you draw or name is original (no real game, character, place or brand names); English UI text; do not restyle my game.
6. **Hook, don't replace:** add calls or change bodies; never delete or rename a function.
7. **Keep every other caller working.** Find every caller and reader of what you change (turn order, input, moves, menus, HUD): autopilot/AI, test hooks, URL parameters such as `?auto=1`, `?t=` and `?freeze=1`, keyboard shortcuts, end-turn buttons. Update each one. My game's own autoplay must still finish a whole game. Keep existing HUD info (HP bars, max HP) and existing commands.

## Order of work

1. **Read the game first.** Write down (file, function) where these live: loop/update step; draw pass and its order (background, actors, effects, HUD); input; where damage/HP changes are applied; where turns, actions or selections are chosen and played; HUD windows and their rects; camera; battle/scene start and end; and every caller from premise 7.
2. **Check the prerequisites** below against those notes. If one is missing, add the smallest working version and tell me.
3. **Integrate one element at a time** (foundations, systems, UI, effects): (1) Gothic expedition crawl [systems].
4. **After each element, check the game still runs:** `node --check` each touched script (inline: copy to a temp .js), reload if you have a browser, run its self-check. Then the next.
5. Then the cross-element wiring and the merged checks.

## Prerequisites my game must already have

- **Gothic expedition crawl:** the Rank positions & skill reach rank-positions module (rank-positions.js) loaded before this module: every rank rule is its; a fixed 60 Hz update step; held left / right for walking and discrete keys (ok, back, arrows, 1-4, torch) or taps; a canvas in logical px; the module splits it into the world view and the HUD (layout(W, H)); a place to go when the expedition ends (onEnd 'victory' | 'defeat' | 'retreat').

## Element 1: Gothic expedition crawl (`expedition-crawl.js`, `GameDNA_ExpeditionCrawl`)

Adds a gothic expedition crawl: a party of four walks right through candle-lit corridors and rooms of a small seeded room graph (choose a path, scout, turn back), meets ambushes, traps and curios, and fights in place as a side-view turn battle in speed order where every skill is rank-limited through the Rank positions & skill reach rank-positions module (rank-positions.js, shipped beside it, loaded first). Torches, food and keys; light drains as the party walks; hunger without food. Classes, skills, enemies, packs, curios, traps and events are plain data with a headless checker and an autoplayer.

**Parameters chosen:** `walkSpeed` = 190, `lightPerSeg` = 9, `torchLight` = 32, `surprise` = 0.22, `scout` = 0.65, `flee` = 0.7, `corpses` = on, `speed` = 1.

**Where it goes** (by role; find these places in my game):

1. *Before your game script:* load `rank-positions.js` and then `expedition-crawl.js`, both unchanged. For the look, also load the gothic skin and the art your game already has (heroes through `attachArt({cutout, sprites, meta})`, see the README; without art the module draws plain silhouettes).
2. *How your game maps onto it (decide before coding):* the crawl is a mode of your game (keep your title, menus and hub). Your heroes, foes and rooms become data (`create({content: {classes, skills, enemies, packs, curios, traps, events, party}})`, formats in the README): every skill names `from` ranks and `hits` ranks; never write your own rank rules.
3. *Once, where an expedition starts:* `crawl = GameDNA_ExpeditionCrawl.create({seed, content, skin: 'gothic', params: {walkSpeed: 190, lightPerSeg: 9, torchLight: 32, surprise: 0.22, scout: 0.65, flee: 0.7, corpses: 'on', speed: 1}, hooks: {onHit, onEvent, onEnd}})`, `crawl.attachArt(art)`, then `crawl.start({seed, supplies: {torch, food, key}, gold, party})`.
4. *Your fixed step (every loop that steps the game, fast-forwards included):* `crawl.setHeld({left, right})` from your held keys, then `crawl.update(stepMs)` once per step (`update(0)` while paused). Your autoplay -> `crawl.setAuto(true)`.
5. *Your input during the mode:* discrete keys -> `crawl.press(k)` with k = left / right / up / down / ok / back / torch / 1-4 / move / pass / flee; a tap -> `crawl.tap(x, y)` in canvas logical px (HUD buttons, path rows, targets).
6. *Where the mode is drawn:* `L = crawl.layout(W, H)` (W, H = the canvas in logical px), then `crawl.drawWorld(ctx, L)`, your world effects, `crawl.drawDark(ctx, L)` (or your own light), `crawl.drawWorldUI(ctx, L)`, `crawl.drawHUD(ctx, L)`. Same transform for all four.
7. *Where the expedition ends:* in `onEnd(result, info)` ('victory' | 'defeat' | 'retreat', `info.gold`, `info.relics`, `info.survivors`): run your results code exactly once.

**Common mistakes** (symptom -> fix):

- An error at create about rank-positions -> `rank-positions.js` is missing or loads after `expedition-crawl.js`.
- Skills greyed out everywhere -> a skill's `from` ranks do not include the rank the hero stands in; every class needs a skill usable from every rank (run `checkContent`).
- The party walks through a wall or stops in mid-air -> you moved the camera or the party yourself; the module owns both, draw with its layout.
- Numbers or bars on top of each other -> draw extra bars only into `barSlot(id).extra` (one slot per rank, never wider than the rank spacing).
- The fight freezes on a hero's turn under autoplay -> `setAuto(true)` was not called on the instance (autoplay picks are shown for a moment, then commit).
- `?t=` stills differ from play -> anything you draw on top must be advanced in the step, not in render.

## Merged acceptance checks (screenshot if you can; otherwise describe the trace)

- [Gothic expedition crawl] The party walks right through a corridor with candles; holding left walks back; the walls at both ends stop it where they are drawn.
- [Gothic expedition crawl] A fight starts in place: the turn strip shows the speed order; on a hero's turn skills that cannot be used from its rank are greyed and only legal targets get a chevron; push / pull / swap slide the units.
- [Gothic expedition crawl] Torches restore the light; food is eaten every few passages; reaching the boss room and winning ends the expedition once; your autoplay still finishes.
- [combined] My game's autoplay (if any) still finishes a whole game; a full battle or turn cycle and a restart run with no console errors; at 500 px wide, no horizontal scroll.

## Self-check without a browser (report each)

- Each module file is byte-identical to the one given: `expedition-crawl.js` sha256 `26d25d9321183daa...` (`shasum -a 256`).
- No function removed or renamed (compare name lists before/after).
- Every identifier you call exists where called; each instance exists before first use.
- [Gothic expedition crawl] Both module files byte-identical, rank-positions.js first.
- [Gothic expedition crawl] Trace one hit: action -> Rank positions & skill reach act (reach, moves) -> `onHit` (target id) -> HP bar.
- [Gothic expedition crawl] Worked example: the Lancer in rank 3 can use Long Thrust (from 2-3, hits 1-2) on the foe in rank 1 or 2, not Sweep (from 1-2).
- **Mandatory traces** (write each step: function, values): (1) one full autoplay battle or turn cycle through the new code, from start to the next turn or the end; (2) one enemy phase or enemy action. If my game has no autoplay, trace the same path from player input.
- Say how each caller listed in step 1 still works.
- Report which of my functions you changed for each element, and anything you could not do.
