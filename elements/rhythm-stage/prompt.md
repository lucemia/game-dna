# Add a one-button call-and-response rhythm stage to your game

Parameters (defaults): `{{perfect}}` = 45 ms, `{{good}}` = 100 ms (judging half-windows), `{{lead}}` = 1 beat (the caller's tell), `{{superb}}` = 0.85 (top grade), `{{strayCost}}` = 0.2.

You get three files: `beat-judge.js` (F-04: beat clock and event-time judge), `chip-music.js` (F-03: chip synth for the song, optional) and `rhythm-stage.js` (one global `GameDNA_RhythmStage`), each with a README. Include them **unchanged**, in that order. The stage plays a rhythm scene: a caller character plays a rhythm in one bar, the player answers it on the same beats one bar later with one key (hold-and-release for a held cue). Presses are judged through F-04 at their event time; sounds land on the beat; a miss never stops the song; results give three grades and a comment.

## Steps

1. **Find the place a rhythm scene fits** (a forge, a dance, a drum duel, a minigame between levels) and two characters or props: the caller and the player's character. Write a chart as data (module README "Charts and cue types are data"): sections of phrases like `'tap@1 tap@3'`, `'double@1 triplet@3'`, `'heavy@1 tap@4'`. Run `GameDNA_RhythmStage.check(chart)`: `ok` must be true.
2. **Create once:** `music = GameDNA_ChipMusic.create({})`, `music.addSong('song', SONG)` (F-03 song data at the chart's bpm), `beat = GameDNA_BeatJudge.create({music})`. In any loop that does not run in real time (a `?t=` fast-forward, a test harness) pass `offline: true` to both so the clock is game time.
3. **Start the scene:** `stage = GameDNA_RhythmStage.create({beat, music, chart, grades: [{id: 'superb', name: 'Superb!', min: {{superb}}}, {id: 'ok', name: 'OK', min: 0.6}, {id: 'try', name: 'Try again', min: 0}], params: {perfect: {{perfect}}, good: {{good}}, lead: {{lead}}, strayCost: {{strayCost}}}, onEvent})`, then `music.play('song', {at: 'now', restart: true}); stage.start();`. Under your game's autoplay or demo flag: `stage.setAuto('perfect')`.
4. **Your fixed step, every scene:** `music.update(dt); beat.update(dt); stage.update(dt);` in that order.
5. **Input:** on keydown of your action key (not repeats) keep the EVENT and call `stage.press(event)` in the step; keyup -> `stage.release(event)`; the same for pointerdown / pointerup. Never call `press` for autoplay.
6. **Draw:** `const a = stage.actors()`. Pose the caller from `a.caller.pose` (`raise` is the visible tell one beat before each cue, `strike`, `pleased`, `dismayed`, `idle`; `charge` 0-1 during a held cue) and the player from `a.player.pose` (`strike`, `raise` while holding, `oops` after a miss, `cheer`, `idle`). Then the HUD: `stage.drawRail(ctx, {x, y, w, h: 64})` in a free strip and `stage.drawPops(ctx, x, y)` beside the player.
7. **End:** when `stage.phase() === 'done'`, show `stage.result()`: `name` (grade), `comment`, `sections[i].score`; then return to your game.

## Keep the rest of the game working

Hook, don't replace. Find every caller of what you touched: autoplay / demo mode, `?t=&freeze=1` fast-forward, pause, restart, keyboard shortcuts. Never consume a key the game needs outside the rhythm scene.

## Check it yourself

- The caller raises a beat before each cue; answer rings appear on the rail at her call; autoplay gets all PERFECT and the top grade.
- Mashing gives MISS / strays and the bottom grade; the song never stops on a miss.
- No console errors; `?auto=1` and `?t=&freeze=1` still work.

## Self-check without a browser

- Load order: beat-judge, chip-music, rhythm-stage; each created once; `update` order music, beat, stage in every scene.
- `press` gets the original input event; trace one press: keydown -> kept event -> `stage.press(ev)` -> `rate` event -> strike pose and pop.
- `GameDNA_RhythmStage.check(chart).ok` is true; walk one phrase by hand: her beats, your beats one bar later.
- The three module files are byte-identical to the ones given.
