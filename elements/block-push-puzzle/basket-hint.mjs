// Basket hint for B-18 block-push-puzzle: how to wire the module into an UNKNOWN game, by role, and the starter's extension points.
// Never name a host's functions here. {{key}} = parameter value chosen for this combo.
// (Coordinator: identical to tools/basket/block-push-puzzle.mjs.)
export default {
  stage: 'systems',
  does: 'Adds a top-down crate-pushing puzzle: the hero walks one tile per key (walk and push frames) and pushes one crate at a time onto plates; when the last crate lands every plate lights. Unlimited undo plays the moves backwards on screen (faster while held), restart is a fast rewind, a move and push counter shows the fewest possible moves, a crate that can never reach a plate is marked. Levels are text maps and tiles are data (a tile can slide); a breadth-first solver proves each level and gives its minimum, headless in node.',
  params: {
    walkMs: 'create `params.walkMs`', slideMs: 'create `params.slideMs`', rewindMs: 'create `params.rewindMs`', rewindAccel: 'create `params.rewindAccel`',
    restartMs: 'create `params.restartMs`', deadHints: 'create `params.deadHints`', showMin: 'create `params.showMin`', botMistake: 'create `params.botMistake` (autoplay only)'
  },
  steps: [
    ['Where a puzzle room starts',
      '`puzzle = GameDNA_BlockPush.create({level: {id, name, map: [rows], min}, tiles: <your own tiles, or omit>, params: {walkMs: {{walkMs}}, slideMs: {{slideMs}}, rewindMs: {{rewindMs}}, rewindAccel: {{rewindAccel}}, restartMs: {{restartMs}}, deadHints: \'{{deadHints}}\', showMin: \'{{showMin}}\', botMistake: \'{{botMistake}}\'}, auto: <your autoplay flag>, onEvent: ev => <your sounds / effects>, onSolved: ev => <open the door, next level>})`. One instance per room; `puzzle.load(level)` for the next.'],
    ['Your fixed step (every loop that steps the game, fast-forwards included)',
      '`puzzle.update(stepMs)` once per step while the room is shown; never behind a menu or animation check.'],
    ['Where the room is drawn',
      'Draw the world into an offscreen canvas at native size (`puzzle.size()` gives w, h in px, 16 per tile; add 8 px above for the hero over the top row): `puzzle.drawWorld(off, 0, 8)`, then blit it scaled by a whole number of device pixels; then `puzzle.drawUI(ctx, {w, h})` at CSS size (counters, Undo / Restart buttons, rewind pill, hints, banner).'],
    ['Your input while the room runs',
      'keydown: directions -> `puzzle.key(dir)` and `puzzle.setHeld(dir, true)`; your undo key -> `puzzle.key(\'undo\')` and `puzzle.setHeld(\'undo\', true)`; restart -> `puzzle.key(\'restart\')`; keyup -> `setHeld(..., false)`. A tap: `puzzle.tapUI(x, y, {w, h})` first (the HUD buttons), else `puzzle.tapCell(cx, cy)` (next to the hero: one step or push; further: walk there).'],
    ['Where the room ends',
      'In `onSolved(ev)` (`ev.moves`, `ev.min`): your existing success code once; leave the room after about `params.lightMs` (1100 ms) so the plates and lanterns are seen lighting.']
  ],
  gotchas: [
    'The undo key does nothing, or undoes two moves -> send `key(\'undo\')` on keydown only (not on key repeat) and the held state with `setHeld(\'undo\', on)`; the module repeats a held undo itself.',
    'A quick tap of an arrow is lost -> call `key()` on keydown (it latches), never only `setHeld`.',
    'The rewind or the hero jumps in `?t=` stills -> only `update(stepMs)` moves time; never animate from a wall clock.',
    'Blurry pixel room -> draw at native size and blit with smoothing off at a whole number of device px.',
    'A new level reports no solution -> check it with `GameDNA_BlockPush.solve(level, tiles)` (crates must equal plates; nothing stuck at the start).'
  ],
  checks: [
    'Arrows walk tile by tile with walk frames; walking into a crate pushes it with the push pose; two crates in a row or a crate against a wall do not move.',
    'Z undoes the last move as a short backwards animation with a REWIND pill; holding Z rewinds move after move, faster; R rewinds to the start.',
    'The last crate on a plate lights every plate in a wave and the counters show moves against the fewest possible; your autoplay solves the room with no console errors.'
  ],
  selfcheck: [
    'Trace one move: keydown -> key(dir) -> update -> event push -> drawWorld; one undo: key(\'undo\') -> update -> event undo (history -1) -> the rewind look for about {{rewindMs}} ms.',
    'Walk one level through the solver: `GameDNA_BlockPush.solve(level).moves` equals the level\'s min.'
  ],
  // Starter basket (FORMAT v1.2): the documented extension points of starter/index.html (see starter/README.md).
  starter: {
    name: 'The Lantern Vaults',
    modules: 'in the ADDONS SLOT `<script>` (pasted unchanged) or as `<script src>` tags right above it',
    register: 'push it onto `GAME.addons` in the ADDONS SLOT `<script>` of `index.html` (it runs before the game boots, so addons see the title, every vault and every `?t=` frame) (hooks: `onEvent(ev, game)`, `onLevel`, `onMove`, `onPush`, `onBump`, `onUndo`, `onRestart`, `onSolved`, `onDead`, `onEnter`, `onSlide`, `onTarget`, `onKey(key, game)`, `update(game, info)`, `draw(g, layer, game)` with layers `world | fx | hud | overlay`, `drawUI(g, game)`, `onWindow({id, open}, game)`, `onScene`, `onNewGame`, `onEnd`). Windows, rows, highlights and numbers go through `GAME.setUI({window, row, glide, number})`: a UI-motion addon replaces those four calls. New vaults and tiles go in the same slot: `GAME.addLevel({id, name, map: [rows], min})`, `GAME.addTile(id, {name, ch, slide, solid, color, draw})`. **Positions:** anything placed on the hero or a crate uses the live `GAME.anchor(\'hero\' | \'crate0\')` (CSS px) and stays outside `GAME.uiRects()`',
    hit: '`onPush(ev, game)` runs when a push starts (`ev = {dir, from, to, crate, crateFrom, crateTo, slid, pushes}`, cells as [x, y]); `onBump` when a step is blocked; `onSolved({moves, pushes, min})`. Read-only: change the room only through keys and the content calls. Feedback helpers: `GAME.hitStop(frames)`',
    draw: '`draw(g, layer, game)` with `layer === \'world\'`: world px (16 per tile, cell (0, 0) at the origin), after the room, crates and hero, before scaling; `\'fx\'`: CSS px over the scaled room, before the HUD; `\'hud\'`: after the built-in HUD; `\'overlay\'`: last, every scene',
    rects: '`GAME.uiRects()` (CSS px: `title`, `counts`, `undo`, `restart`, `rewind` and `hint` while shown, and every open window: `select`, `pause`, `clear`, `title`, `end`) and `GAME.unitRects()` (the hero and each crate)',
    field: '`GAME.fieldRect()` (the room area between the top panels and the hint row; it changes with the window, read it, never hard-code it)',
    anchor: '`GAME.anchor(\'hero\' | \'crate0\' | [cx, cy])` -> `{x, y, top, left, w, h, footY, world}` in CSS px, live; `GAME.cellRect(cx, cy)`',
    clock: '`update(game, info)` runs every frame of every scene; `info.dt` is 16.67 ms, or 0 while paused (`GAME.pause(true)`, hit-stop); the room only moves inside `GAME.C.update`',
    reset: '`onLevel(ev, game)` (a vault starts) or `onNewGame(game)`',
    builtins: { numbers: 'the starter draws no damage numbers; its counters (moves, pushes) and card numbers go through `GAME.ui.number(key, value)`' },
    keep: '`?auto=1`, `?t=<ms>&freeze=1`, `?level=`, `?unlock=1`, keys arrows / WASD, Z / U / Backspace (undo, hold to rewind), R, X / Esc, Enter / Space, P, taps on tiles and buttons, swipes, `GAME.held`',
    traceFrom: 'the event site (`onEvent` of an autoplay run: the first push in vault 1, the stuck crate and the held-undo rewind in vault 3, the solved event that lights the plates)',
    autoCheck: '`?auto=1` still solves every vault and reaches the end card (about 76 s for the 8 shipped vaults)'
  },
  offers: {
    'hit-site': 'Every push goes through `onEvent` with `kind: \'push\'` (`crate`, `crateFrom`, `crateTo`), every blocked step with `kind: \'bump\'`, the solve with `kind: \'solved\'`.',
    'freeze': '`puzzle.update(0)` (or not calling it) freezes the moves, the rewind and the bot; it only delays them.',
    'ui-rects': '`puzzle.uiRects({w, h})` lists the HUD panels and buttons (CSS px); `puzzle.layout({w, h}).field` is the room area.',
    'anchor': '`puzzle.anchor(\'hero\' | \'crate0\' | [cx, cy])` -> `{x, y, top, left, w, h, footY}` in world px (16 per tile).',
    'battle-start': 'A room starts at `create({level})` / `load(level)` (an `onEvent` with `kind: \'level\'`).'
  }
};
