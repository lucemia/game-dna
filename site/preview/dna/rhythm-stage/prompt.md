# Add One-button rhythm stage to my game

Add the game element below to MY existing game, which you have not seen. It is a finished module file given with this prompt:

- `rhythm-stage.js` (one global, `GameDNA_RhythmStage`), API reference `rhythm-stage.README.md`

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
3. **Integrate one element at a time** (foundations, systems, UI, effects): (1) One-button rhythm stage [systems].
4. **After each element, check the game still runs:** `node --check` each touched script (inline: copy to a temp .js), reload if you have a browser, run its self-check. Then the next.
5. Then the cross-element wiring and the merged checks.

## Prerequisites my game must already have

- **One-button rhythm stage:** Beat judge beat-judge (required, loaded first): the beat clock and the event-time judge; Chip music chip-music for the song and the audio clock (optional); a fixed update step in every scene (the stage reads the Beat judge clock after beat.update); the action key down and up with their input events (taps and holds), kept until the step; two characters or props to pose: the caller (idle, raise, strike, pleased, dismayed) and the player (idle, raise, strike, oops, cheer); a strip about 64 px tall for the call / answer rail.

## Element 1: One-button rhythm stage (`rhythm-stage.js`, `GameDNA_RhythmStage`)

Adds a one-button call-and-response rhythm stage: a caller plays a rhythm in one bar and the player answers it one bar later (tap, or hold and release for a heavy blow). Every cue has a visible tell a beat ahead (the caller raises the hammer; answer rings appear on a call / answer rail at the call), every press is judged through Beat judge beat-judge at its event time, sounds land on the beat on the audio clock, misses never stop the song, and the results give one of three grades with a comment from the weakest part. Charts and cue types are data with a headless checker.

**Parameters chosen:** `perfect` = 45, `good` = 100, `lead` = 1, `superb` = 0.85, `strayCost` = 0.2.

**Where it goes** (by role; find these places in my game):

1. *Load order:* Paste or load `beat-judge.js` (Beat judge) and, for a song, `chip-music.js` (Chip music) before `rhythm-stage.js`, all unchanged. Create ONCE at startup: `music = GameDNA_ChipMusic.create({})`, `music.addSong('song', <your Chip music song data>)`, `beat = GameDNA_BeatJudge.create({music})`.
2. *Where the rhythm scene starts:* `stage = GameDNA_RhythmStage.create({beat, music, chart: <your chart data>, cues: <extra cue types or {}>, grades: [{id: 'superb', name, min: 0.85}, {id: 'ok', name, min: 0.6}, {id: 'try', name, min: 0}], params: {perfect: 45, good: 100, lead: 1, strayCost: 0.2}, onEvent: ev => <your sparks / reactions>})`; then `music.play('song', {at: 'now', restart: true}); stage.start();` and, under your autoplay flag, `stage.setAuto('perfect')`.
3. *Your fixed step (every loop that steps the game, fast-forwards included):* `music.update(stepMs); beat.update(stepMs); stage.update(stepMs);` in this order, every scene. Under a `?t=` fast-forward (or any loop that does not run in real time) create music and beat with `offline: true` so the clock is game time.
4. *Your input:* keydown of the action key (not repeats) -> keep the EVENT, then in the step `stage.press(event)`; keyup -> `stage.release(event)`; pointerdown / pointerup the same. Never call press for autoplay (setAuto does that through the same judge).
5. *Where the characters are drawn:* `const a = stage.actors()`: draw the caller from `a.caller.pose` (idle, raise = the visible tell, strike, pleased, dismayed; `charge` 0-1 during a held cue) and the player from `a.player.pose` (idle, raise while holding, strike, oops on a miss, cheer). Then the HUD: `stage.drawRail(ctx, {x, y, w, h: 64})` and `stage.drawPops(ctx, x, y)` near the player.
6. *Where the scene ends:* When `stage.phase() === 'done'`: `stage.result()` -> `{grade, name, score, sections, worst, comment}`: show the grade, the comment and the per-part scores; leave or replay from there.

**Common mistakes** (symptom -> fix):

- Ratings are late or random -> press() got no event (or a new object): pass the ORIGINAL keydown / pointerdown event; Beat judge judges its time stamp.
- The song or the clock freezes in `?t=` stills -> music and beat need `offline: true` in loops that do not run in real time (and in test harnesses with a fake page clock).
- Off-beats always rate MISS -> you used Beat judge press() ratings; use the stage's `rate` events (it rates against the chart note).
- The player cannot see when to act -> draw the caller from actors() (the raise pose is the tell) and keep the rail on screen.
- A chart edit fails silently -> run `GameDNA_RhythmStage.check(chart)`: tells >= 1 beat, 150 ms between player actions, no call inside an answer.

## Merged acceptance checks (screenshot if you can; otherwise describe the trace)

- [One-button rhythm stage] The caller raises the hammer a beat before each cue and the answer rings appear on the rail at her call; with autoplay every answer is PERFECT and the results say the top grade.
- [One-button rhythm stage] Pressing at random gives MISS / strays and the bottom grade; the song never stops on a miss.
- [One-button rhythm stage] Sounds land on the beat (calls ahead of time; an early press waits for its beat).
- [combined] My game's autoplay (if any) still finishes a whole game; a full battle or turn cycle and a restart run with no console errors; at 500 px wide, no horizontal scroll.

## Self-check without a browser (report each)

- Each module file is byte-identical to the one given: `rhythm-stage.js` sha256 `8eb3634133bf6634...` (`shasum -a 256`).
- No function removed or renamed (compare name lists before/after).
- Every identifier you call exists where called; each instance exists before first use.
- [One-button rhythm stage] Trace one press: keydown -> kept event -> stage.press(ev) -> beat.press(ev) inside -> `rate` event -> the player's strike pose and pop.
- [One-button rhythm stage] `GameDNA_RhythmStage.check(<your chart>).ok` is true.
- **Mandatory traces** (write each step: function, values): (1) one full autoplay battle or turn cycle through the new code, from start to the next turn or the end; (2) one enemy phase or enemy action. If my game has no autoplay, trace the same path from player input.
- Say how each caller listed in step 1 still works.
- Report which of my functions you changed for each element, and anything you could not do.
