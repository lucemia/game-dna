# Add Falling-item sort to my game

Add the game element below to MY existing game, which you have not seen. It is a finished module file given with this prompt:

- `drop-sort.js` (one global, `GameDNA_DropSort`), API reference `drop-sort.README.md`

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
3. **Integrate one element at a time** (foundations, systems, UI, effects): (1) Falling-item sort [systems].
4. **After each element, check the game still runs:** `node --check` each touched script (inline: copy to a temp .js), reload if you have a browser, run its self-check. Then the next.
5. Then the cross-element wiring and the merged checks.

## Prerequisites my game must already have

- **Falling-item sort:** a fixed 60 Hz update step; left / right / drop / bin-n actions from keys and pointer down / up in field px (swipes and taps); a canvas: the host translates to the 360 x 640 field and clips; a skin (bins, items, labels, colours, optional pictures loaded before the round) and a place to go when the round ends (onEnd 'win' | 'lose').

## Element 1: Falling-item sort (`drop-sort.js`, `GameDNA_DropSort`)

Adds a falling-item sort round in a fixed 360 x 640 portrait field (an instant mini-game): items fall in lanes toward 2-4 bins; swipe or tap to send each into the right bin; right bins bounce and score with a streak multiplier, wrong bins buzz, show a red X and spit the item back out (a chance lost); streaks speed the fall up along a speed curve; a 30-45 s round ends with a score card (0-3 stars) and an instant replay. Items, bins, labels, colours, names and art are a theme skin (plain data), rules are data; a headless checker proves perfect play earns 3 stars and random swipes 0. Seeded, frame-stepped; an autoplayer (perfect, the fail-first demo with one funny miss, random, passive).

**Parameters chosen:** `roundSec` = 40, `strikes` = 3, `speed` = 1.

**Where it goes** (by role; find these places in my game):

1. *Before your game script:* load `drop-sort.js` unchanged (`<script src>` or pasted).
2. *How your game maps onto it (decide before coding):* the sort round is a mode or scene of your game (keep your title, menus and other modes); your own things to sort become a skin (`{bins: [{id, label, color, art?}], items: [{id, name, bin, art? | draw?(ctx, size) | color}], palette, backdrop?}`, format in the README); pictures are optional (code-drawn crates and sticker discs otherwise) and must be loaded before the round starts.
3. *Once, where the mode starts:* `sort = GameDNA_DropSort.create({seed, skin, art: images, params: {roundSec: 40, strikes: 3, speed: 1}, onSort: ev => <your feedback>, onEvent: ev => <optional>, onEnd: (result, info) => <your results code, once>})`, then `sort.start({seed})`.
4. *Your fixed step (every loop that steps the game, fast-forwards included):* `sort.update(stepMs)` once per step; `update(0)` while paused or behind a menu. Your autoplay -> `sort.setAuto('perfect')` (or `'demo'` for an attract loop).
5. *Your input during the mode:* left / right -> `sort.press('left' | 'right')`, down -> `sort.press('drop')`, number keys -> `sort.press('bin0'..)`; pointer down / up -> `sort.pointer(type, x - fieldX, y - fieldY)` in field px (swipes and taps); on the card `sort.hit(x, y) === 'again'` replays.
6. *Where the mode is drawn:* translate to the field's top-left (and scale if your canvas is not in logical px), clip to 360 x 640, `sort.drawWorld(ctx)`, your effects, `sort.drawFieldUI(ctx)`, `sort.drawCard(ctx)`; restore. The field never changes size with the window.
7. *Where the round ends:* in `onEnd(result, info)` ('win' | 'lose', `info.score`, `info.stars`): run your existing results code exactly once.

**Common mistakes** (symptom -> fix):

- Items pop or the round freezes behind menus -> `update` must be called every step, with 0 while stopped, never from draw.
- Bins show a blank plate and no label -> the bin picture needs `plate` (fractions) or leave `art` out for the code-drawn crate.
- A still at `?t=` shows crates where pictures should be -> images were not decoded before the first frame: wait for them.
- The game differs on a phone -> the field was resized to the window; keep 360 x 640 and change only the layout around it.
- Every sort counts as wrong -> an item's `bin` does not match a bin `id` (run `GameDNA_DropSort.checkContent({skin})`).

## Merged acceptance checks (screenshot if you can; otherwise describe the trace)

- [Falling-item sort] READY / SORT!, items slide out from under the HUD, the lowest one glows; left / right moves it with a glide, down drops it.
- [Falling-item sort] A right bin bounces and shows +100 (x2, x3 with a streak); a wrong bin shakes with a red X and "Nope!" and spits the item out; three wrong sorts end the round.
- [Falling-item sort] After the timer the score card counts up with stars; replay starts a fresh round at once; your autoplay still finishes.
- [combined] My game's autoplay (if any) still finishes a whole game; a full battle or turn cycle and a restart run with no console errors; at 500 px wide, no horizontal scroll.

## Self-check without a browser (report each)

- Each module file is byte-identical to the one given: `drop-sort.js` sha256 `79dd3fbdbefe45b7...` (`shasum -a 256`).
- No function removed or renamed (compare name lists before/after).
- Every identifier you call exists where called; each instance exists before first use.
- [Falling-item sort] Module file byte-identical; loaded before your code.
- [Falling-item sort] Trace one sort: spawn -> press right -> drop -> `onSort` with `correct: true, points: 100` -> score 100.
- [Falling-item sort] Worked example: with the default curve a streak of 3 raises the fall from 92 to 112 px/s; the 5th right sort in a row scores 200 (x2).
- **Mandatory traces** (write each step: function, values): (1) one full autoplay battle or turn cycle through the new code, from start to the next turn or the end; (2) one enemy phase or enemy action. If my game has no autoplay, trace the same path from player input.
- Say how each caller listed in step 1 still works.
- Report which of my functions you changed for each element, and anything you could not do.
