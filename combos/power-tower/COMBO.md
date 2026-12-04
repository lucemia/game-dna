# Add number climb tower to my game

Add the game element below to MY existing game, which you have not seen. It is a finished module file given with this prompt:

- `power-tower.js` (one global, `GameDNA_PowerTower`), API reference `power-tower.README.md`

README example names are placeholders.

## Shared premises

1. **Include each module file verbatim; never edit it.** Load it with its own `<script src>` before the game's script, or paste it unchanged into its own `<script>` tag. If a module seems to need a change, adapt my game around it and tell me.
2. **Resolution:** keep my game's native resolution and integer scaling as they are. Call module draw functions on my 2D context inside the same transform as my sprites (one module pixel = one game pixel), and keep my game's own image-smoothing setting (off for pixel art, on for smooth or HD games; never switch it).
3. **Time:** drive every module from one fixed 60 Hz step (1000 / 60 ms). If my loop uses variable delta time, accumulate it and run whole steps (at most 250 ms per frame).
4. **Coordinates:** native screen pixels (world minus camera) unless a section says tiles.
5. **Art and names:** anything new you draw or name is original (no real game, character, place or brand names); English UI text; do not restyle my game.
6. **Hook, don't replace:** add calls or change bodies; never delete or rename a function.
7. **Keep every other caller working.** Find every caller and reader of what you change (turn order, input, moves, menus, HUD): autopilot/AI, test hooks, URL parameters such as `?auto=1`, `?t=` and `?freeze=1`, keyboard shortcuts, end-turn buttons. Update each one. My game's own autoplay must still finish a whole game. Keep existing HUD info (HP bars, max HP) and existing commands.

## Order of work

1. **Read the game first.** Write down (file, function) where these live: loop/update step; draw pass and its order (background, actors, effects, HUD); input; where damage/HP changes are applied; where turns, actions or selections are chosen and played; HUD windows and their rects; camera; battle/scene start and end; and every caller from premise 7.
2. **Check the prerequisites** below against those notes. If one is missing, add the smallest working version and tell me.
3. **Integrate one element at a time** (foundations, systems, UI, effects): (1) Number climb tower [systems].
4. **After each element, check the game still runs:** `node --check` each touched script (inline: copy to a temp .js), reload if you have a browser, run its self-check. Then the next.
5. Then the cross-element wiring and the merged checks.

## Prerequisites my game must already have

- **Number climb tower:** levels as data (floors of rooms with a foe or pick-up and a number, padlocks, the boss, the hero's number, a solution and a bait order); a fixed 60 Hz update step; a drag (pointer down on the hero, up over a room), a tap on a room, or keys (arrows + confirm); a canvas area for the tower (the world is 360 x 640 px, drawn at any scale); a place to go on a win and on a defeat (onEvent win / fail).

## Element 1: Number climb tower (`power-tower.js`, `GameDNA_PowerTower`)

Adds a number climb tower (an interactive ad mini-game): a cut-away tower of 2-4 floors where every room holds a foe or a pick-up with a number and the hero has his own; drag the hero into a room: a bigger number wins and adds the foe's number to his, equal or smaller is a funny defeat; pick-ups add, multiply, shield or divide (or your own pure rule); a padlocked room opens when the floor below is clear; beating the top-floor boss wins. Levels are plain data and a headless solver proves each (a winning order, a losing order, a losing bait, no overflow). A tutorial hand, an idle hint that always points at a move that still wins, a bait-then-solve autoplayer with a visible dragging hand; deterministic 60 Hz steps.

**Parameters chosen:** `hintMs` = 3000, `fightMs` = 1040, `hopMs` = 400, `botDragMs` = 720, `hints` = on, `auto` = off.

**Where it goes** (by role; find these places in my game):

1. *How your game maps onto it (decide before coding):* the tower is a mode or bonus scene of your game (keep your title, menus and other modes): your hero, your foes as foe types `{name, art, h}` (pictures `<art>-idle` / `-attack` / `-hit`, or none), your items as pick-ups `{op: 'add' | 'mul' | 'div' | 'shield'}` or a pure `apply(hero, room) -> {n, shield}` with `label(room)`; 2-4 levels as data, each proven with `GameDNA_PowerTower.check(level, {picks, foes}).ok`.
2. *Where the mode starts:* `T = GameDNA_PowerTower.create({level, picks, foes, art: <loadArt() result, or omit>, autoRetry: false, params: {hintMs: 3000, fightMs: 1040, hopMs: 400, botDragMs: 720, hints: 'on'}, auto: <your autoplay flag> ? 'bait' : false, onEvent: ev => <your feedback; ev.kind win / fail>})`.
3. *Your fixed step (every loop that steps the game, fast-forwards included):* `T.update(stepMs)` once per step while the tower shows; `update(0)` while paused; never from draw.
4. *Where the tower is drawn:* `T.drawWorld(ctx, x, y, s)` with `s = min(w / 360, h / 640)` for the area you give it; then your HUD from `T.state()` (hero.n, phase).
5. *Your input:* pointer down / move / up -> `T.pointer(type, (px - x) / s, (py - y) / s)` (a drag from the hero into a room; a tap on a room also works); arrows -> `T.press('left' | 'right' | 'up' | 'down')`, confirm -> `T.press('ok')`; retry -> `T.retry('player')`.
6. *Where the level ends:* on `ev.kind === 'win'` (`ev.hero`) or `'fail'` (`ev.foe`, `ev.n`, `ev.hero`): show your card once, about 0.3 s later so the bonk or the confetti is seen; retry with `T.retry('player')`, next with `T.load(next)`.

**Common mistakes** (symptom -> fix):

- The hand points at a losing room after the player went their own way -> never point at `level.solution` yourself: use `T.state().hint` / `T.nextMove()`.
- Stills differ from play -> only `T.update` moves time; never step it from a wall clock or skip it in a fast-forward.
- Drags miss the hero on phones -> pass pointer coordinates in WORLD px (divide by the scale you draw with), on down, move and up.
- A level never ends under autoplay -> it needs a `solution` that `check()` proves; with `autoRetry: false` your game must call `T.retry()` after a defeat.

## Merged acceptance checks (screenshot if you can; otherwise describe the trace)

- [Number climb tower] A drag from the hero into a room with a smaller number: a punch, the foe pops, its number flies into the hero's badge; into a bigger one: a bonk, dazed stars, a defeat.
- [Number climb tower] A padlocked room refuses the hero until the floor below is clear; pick-ups change the number by their badge; beating the top boss wins with confetti.
- [Number climb tower] A hand shows the first drag within 5 s and returns after 3 s idle on a quiet board; your autoplay still finishes; no console errors.
- [combined] My game's autoplay (if any) still finishes a whole game; a full battle or turn cycle and a restart run with no console errors; at 500 px wide, no horizontal scroll.

## Self-check without a browser (report each)

- Each module file is byte-identical to the one given: `power-tower.js` sha256 `1094581bf05a2f4f...` (`shasum -a 256`).
- No function removed or renamed (compare name lists before/after).
- Every identifier you call exists where called; each instance exists before first use.
- [Number climb tower] For each level: `GameDNA_PowerTower.check(level, {picks, foes}).ok` is true.
- [Number climb tower] Worked example: hero 5; dust 3, sock 6, boss 12 (locked): 5 > 3 -> 8, 8 > 6 -> 14 (the boss unlocks), 14 > 12 -> win with 26; the sock first: 5 <= 6, defeat.
- **Mandatory traces** (write each step: function, values): (1) one full autoplay battle or turn cycle through the new code, from start to the next turn or the end; (2) one enemy phase or enemy action. If my game has no autoplay, trace the same path from player input.
- Say how each caller listed in step 1 still works.
- Report which of my functions you changed for each element, and anything you could not do.
