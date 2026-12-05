# Add Instant-play shell to my game

Add the game element below to MY existing game, which you have not seen. It is a finished module file given with this prompt:

- `ad-shell.js` (one global, `GameDNA_AdShell`), API reference `ad-shell.README.md`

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
3. **Integrate one element at a time** (foundations, systems, UI, effects): (1) Instant-play shell [ui].
4. **After each element, check the game still runs:** `node --check` each touched script (inline: copy to a temp .js), reload if you have a browser, run its self-check. Then the next.
5. Then the cross-element wiring and the merged checks.

## Prerequisites my game must already have

- **Instant-play shell:** a fixed 60 Hz update step; ad.draw() at the end of every render path; hint(): the core action in native canvas px with a gesture and a caption; outcome(): 'win' / 'fail' from the game's own end screens; onStart / onRetry: the game's own start / restart code; optional onDemo(mode) for the fail-first attract demo, left out under the game's ?auto=1.

## Element 1: Instant-play shell (`ad-shell.js`, `GameDNA_AdShell`)

Wraps the game into a short instant-play session: a themed frame (portrait first, landscape side panels), a short themed pre-roll, a tutorial hand on the core action within 5 s, an idle hint 3 s after the last input, an optional fail-first attract demo, a session timer with tries, an "Oops!" banner with instant retry, and an end card with ONE button. Starts only once the host page is ready and the game is in view, pauses the game when hidden, opens the end-card link through the host and never on the first tap; no close button of its own.

**Parameters chosen:** `sessionMs` = 30000, `maxTries` = 3, `attract` = on, `frame` = fit, `idleMs` = 3000.

**Where it goes** (by role; find these places in my game):

1. *Once, after the canvas and the game state exist:* `ad = GameDNA_AdShell.create({canvas, brand: {name: <invented name>, tagline, monogram, colors: {primary, accent, ink, cream, bg: [top, bottom]}}, cta: {label: 'Play the full game', url: 'https://example.com/'}, hint: () => ({x, y, gesture: 'tap'|'hold'|'swipe', text}) /* native canvas px of the core action */, outcome: () => <'win' | 'fail' | null from the game's own end screens>, onStart: () => { <exactly the old title confirm> }, onRetry: () => { <the game's restart> }, onPause, onResume, score: () => <one result line>, params: {sessionMs: 30000, maxTries: 3, attract: 'on', frame: 'fit', idleMs: 3000}})`. Do not filter or clear the game's own key/pointer state with `ad.blocking()` or in `onStart` / `onRetry` / `onPause` / `onResume`: `ad.update()` already stops the world, and a key the player pressed during the pre-roll must still be held when play starts (clearing on window blur is fine). Add `onDemo(mode)` only when the game's autoplayer can lose once ('fail') and then win ('win'), and leave it out under the game's URL autoplay (`onDemo: AUTO ? undefined : mode => ...`) so ?auto=1 plays exactly the original run.
2. *First line of the fixed step (the loop, the ?t= replay and autoplay all call it):* `if (!ad.update(STEP_MS)) return;` so the world waits while the shell is not ready, hidden, in the pre-roll or on the end card.
3. *Every render path, last (title, play, results, early returns):* `ad.draw()`.

**Common mistakes** (symptom -> fix):

- The game runs during the pre-roll or while hidden -> `ad.update` is not the first line of the ONE step function, or a second path advances the game.
- The hand points at an empty spot -> `hint()` returns screen or world px; it must be native canvas px of what is on screen now (subtract the camera).
- No end card in ?auto=1 -> `outcome()` never returns 'win' / 'fail'; read the game's own end scene.
- The old title shows over the frame -> `onStart` must start play (what the title confirm does), not show the title.
- A link opens on the first tap -> the game's own code opens a URL; only the shell may (remove the game's link).
- The hero stands still although an arrow is held -> the game dropped keys pressed during the pre-roll (a `blocking()` guard or a clear in `onStart`); keep the game's input handlers as they were.
- Manual sessions that expect "Z returns to the title" after the end stay on the end card: that is the session ending, not a hang.

## Merged acceptance checks (screenshot if you can; otherwise describe the trace)

- [Instant-play shell] A themed frame appears, play starts by itself within about 1.5 s, a hand points at the core action within 5 s; after a press and 3 s idle the hand returns.
- [Instant-play shell] Lose: "Oops!" and a tap retries; after the last try, the session time or a win, the end card shows ONE end-card button and the shell's small Replay link (keep `params.replay` on; Replay is not a second button); the first tap of the session never opens the link.
- [Instant-play shell] `?auto=1` ends exactly as before (end card on top), `?t=&freeze=1` stills match play, no console errors, 390 x 844 and 1280 x 720 without overlaps or sideways scroll.
- [combined] My game's autoplay (if any) still finishes a whole game; a full battle or turn cycle and a restart run with no console errors; at 500 px wide, no horizontal scroll.

## Self-check without a browser (report each)

- Each module file is byte-identical to the one given: `ad-shell.js` sha256 `1fd7f965b36fbf5b...` (`shasum -a 256`).
- No function removed or renamed (compare name lists before/after).
- Every identifier you call exists where called; each instance exists before first use.
- [Instant-play shell] `ad.update` first in the step; `ad.draw()` last in every render path.
- [Instant-play shell] `onStart` / `onRetry` call existing code; no game helper removed; one `cta` object with a verb label and an https URL; no `useCustomClose`, no own close button.
- **Mandatory traces** (write each step: function, values): (1) one full autoplay battle or turn cycle through the new code, from start to the next turn or the end; (2) one enemy phase or enemy action. If my game has no autoplay, trace the same path from player input.
- Say how each caller listed in step 1 still works.
- Report which of my functions you changed for each element, and anything you could not do.
