# rhythm-stage.js (F-06, `GameDNA_RhythmStage`) v1.0.0

A one-button **call-and-response rhythm stage**. A caller (an NPC) plays a pattern in one bar; the player answers it
`echo` beats later (one bar by default) with one key, held for a heavy blow (press on the beat, release on a later
beat). The chart is plain data; every press is judged by **F-04 beat-judge** (event time, output latency, calibration
offset) and rated **perfect / good / miss** against the chart note with F-04's windows; a results grade (three tiers)
with a comment picked from the weakest section. One classic script, ASCII only, no audio files. **Requires**
`GameDNA_BeatJudge` (F-04, `elements/beat-judge/module/beat-judge.js`) loaded before it; F-03 chip-music is optional
(the song and the audio clock).

## Rules it keeps for you

- **One clock.** Everything (tells, calls, misses, poses, the rail) derives from the F-04 clock (`beat.clock()`): the
  music clock with F-03, the audio clock once sound runs, else the game time you pass to `update()`. `?t=` fast-forward
  and autoplay give the same stills; the autoplayer presses through the same `press()` path at the chart times.
- **Judged at the event.** `press(ev)` sends the keydown / pointerdown event to `beat.press(ev)` (F-04 maps the event
  to the beat clock: timeStamp, output latency, offset) and rates `judged - note` with `GameDNA_BeatJudge.rateDelta`
  (F-04's own per-beat rating is ignored: off-beats and triplets are not on its beat grid).
- **Sounds on the beat.** Call hits are scheduled ahead on the AudioContext clock at their beat; an answered hit sounds
  at `max(note time, press time)` (an early press waits for its beat). The decision is one function
  (`GameDNA_RhythmStage.answerSoundAt`) shared with the offline `render()`.
- **Tells before every action.** A called cue's tell = the caller raises the hammer `lead` beats (default 1) before its
  first hit (`tell` event, `actors().caller.pose === 'raise'`); an answer's tell = the call itself, `echo` beats before
  (its ring appears on the rail at the call). `check()` refuses a chart where any tell is shorter than 1 beat.
- **The song never stops.** A miss resolves on its own (`miss` event, the player's `oops` pose) and play goes on.
  One rating per note; a press with no note in reach is a `stray` (costs `strayCost` in the grade, mashing never wins).
- Never throws from `update`, `press`, `release`, `draw*`; silent without WebAudio.

## API

| call | what |
|---|---|
| `GameDNA_RhythmStage.create(opts)` | `opts.beat` an F-04 instance (created with your F-03 `music` if you have one; if omitted the module makes its own and updates it), `opts.music` F-03 (sound context), `opts.chart` (below; default a short two-section chart), `opts.cues` extra cue types, `opts.grades` `[{id, name, min}]` (default superb 0.85 / ok 0.6 / try 0), `opts.params` (below), `opts.onEvent(ev)` |
| `s.start({at})` | arm the song: bar 0 (the count-in) starts on the next downbeat of the F-04 grid (or clock `at`). Call it right after `music.play(track, {at: 'now', restart: true})` |
| `s.update(stepMs)` | the fixed step of every scene, AFTER `beat.update(stepMs)` (and `music.update`) |
| `s.press(ev)` / `s.release(ev)` | the action key down / up with its event (`{clock: ms}` for scripted presses). `press` returns `{rating, delta, note, soundAt}` or `{rating: 'stray'}`; `release` matters only during a held cue |
| `s.setAuto(mode, {seed})` | autoplayer: `'perfect'` (true), `'late'` (+70 ms: all good), `'random'` (seeded mashing, 3 presses/s), `'beat1'` (only beat 1 of each bar), false. Call after `start()` (or pass `params.auto`) |
| `s.actors()` | poses for your two characters: `{caller: {pose: idle / raise / strike / pleased / dismayed, k, charge}, player: {pose: idle / raise / strike / oops / cheer, k, charge, stray, heavy}}`; `raise` with `charge` 0..1 during a heavy blow |
| `s.drawRail(ctx, {x, y, w, h}, {clock})` | the HUD rail (64 px tall reads best): HER CALL bar and YOUR ANSWER bar of the phrase in play, beat ticks, call dots, answer rings filled by rating, a playhead, the count-in numerals. Returns the drawn rects (`lastDrawn()`) |
| `s.drawPops(ctx, x, y, {scale})` / `s.pops()` | rating words (PERFECT / GOOD / MISS, EARLY / LATE) rising over a point; or the raw list to draw your own |
| `s.state()` | `{phase: idle / count / play / done, clock, beat, bar, beatMs, section, phrase, turn: call / answer, counts {perfect, good, miss, pending}, strays, holding, auto, result, actors}` |
| `s.result()` | after the song: `{grade, name, score 0..1, rank, of, totals, sections: [{id, name, n, perfect, good, miss, strays, score}], worst, comment}` |
| `s.timeline()` / `s.notes()` / `s.sections()` | every event with beat, clock time, tell time; the answer notes with their results; section spans |
| `s.addCue(id, def)` / `s.addSection(def, at)` / `s.setChart(chart)` / `s.check()` | content at run time (call before `start()`); each returns the checker report |
| `s.setParams(p)`, `s.params()`, `s.beat()`, `s.stats()`, `s.stop()`, `s.destroy()` | params (mute, volume), the F-04 instance, counters (`judgedByF04`, `calls`, `scheduled`, `strays`), reset |
| `GameDNA_RhythmStage.check(chart, cues, params)` | headless checker (node or browser): parse errors, minimum gap between player actions (`minGap` ms), every tell >= 1 beat, the caller free when a tell starts, no call inside an answer (overlap) -> `{ok, problems, stats}` |
| `GameDNA_RhythmStage.render(spec)` | Promise: OfflineAudioContext render of the cue voices for a fixed input script `{chart, cues, params, presses: [{t, up}]}` (ms from the count-in's first beat) -> `{left, rate, beats, table: [{beat, role, cue, action, due, press, rating, sound, voice}]}` |
| `GameDNA_RhythmStage.compile / grade / parsePos / answerSoundAt` | the pure pieces the instance uses |

Params: `echo` null (= one bar; beats), `lead` 1 (beats of caller tell), `minGap` 150 ms, `countIn` 1 bar, `outro` 1 bar,
`perfect` / `good` null (= F-04's windows, ms each side), `valuePerfect` 1, `valueGood` 0.7, `strayCost` 0.2, `strike`
0.32 beats (strike pose), `react` 1.25 beats, `lookahead` 240 ms, `volume` 0.8, `mute` false, `auto` false.

## Charts and cue types are data

```js
{ id: 'night-shift', name: 'Night Shift', bpm: 104, beatsPerBar: 4, countIn: 1, outro: 1, praise: 'Line for the top grade.',
  sections: [
    { id: 'warm-up', name: 'Warm-up', tip: 'Comment when this is the weakest part.', phrases: ['tap@1 tap@3', 'tap@1 tap@2 tap@3'] },
    { id: 'swing', name: 'Swing', swing: true, echo: 4, phrases: ['double@1 triplet@3'] } ] }
```

A phrase = 2 bars (`phraseBars`): the call bar, then the answer bar. Tokens `cue@position`: position `1`..`4`, `2&`
(half beat; 2/3 in a `swing` section), `2t2` / `2t3` (triplet thirds), `2e` / `2a` (sixteenths). Built-in cues:
`tap` (one blow), `double` (two, a half beat apart; swung in a swing section), `triplet` (three in one beat), `heavy`
(press on the beat, hold 2 beats, release on the beat). A new cue: `{name, hits: [beat offsets], hold: beats (optional),
sound: 'clang' | 'tink' | 'heavy' | function (ctx, out, at, info), color: '#rrggbb'}` (`info.role` 'call' / 'answer',
`info.kind` 'press' / 'release').

Events (`onEvent`): `start`, `count {n, of}`, `go`, `section {id, name, index}`, `tell {group, cue, due}`, `call {id, cue,
action, phrase}`, `rate {note, cue, action, rating, delta, section, due}`, `hit`, `miss {how: none / held / early / late}`,
`stray`, `phrase {phrase, ok}`, `end {grade, name, score, worst, comment}`. Each has `t` (clock ms).

## Integration (15 lines, generic)

```js
const music = GameDNA_ChipMusic.create({}); music.addSong('song', SONG);            // F-03 (optional)
const beat = GameDNA_BeatJudge.create({ music });                                    // F-04 (required)
const stage = GameDNA_RhythmStage.create({ beat, music, chart: CHART, onEvent: ev => {/* sparks, sounds */} });
function startSong() { music.play('song', { at: 'now', restart: true }); stage.start(); if (autoplay) stage.setAuto('perfect'); }
function fixedStep(dt) { music.update(dt); beat.update(dt); stage.update(dt); }      // every scene, also ?t= loops
onKeyDown(e => { if (isActionKey(e) && !e.repeat) pending.push(['down', e]); });     // keep the EVENT
onKeyUp(e => { if (isActionKey(e)) pending.push(['up', e]); });
// in the step: for (const [k, e] of pending) k === 'down' ? stage.press(e) : stage.release(e);
function draw(ctx) {
  const a = stage.actors();             // caller.pose / player.pose -> your sprites (raise, strike, oops, ...)
  drawCaller(a.caller); drawPlayer(a.player);
  stage.drawRail(ctx, { x: 8, y: 8, w: 560, h: 64 }); stage.drawPops(ctx, playerX, playerTopY);
  if (stage.phase() === 'done') showResults(stage.result());   // grade, comment, per-section scores
}
```

## Self-check without a browser

- `GameDNA_BeatJudge` is loaded before this file; `create` once per song; `update` runs after `beat.update` in every scene.
- `press` / `release` get the real input event (never called per frame, never for autoplay: use `setAuto`).
- `node -e` the checker on your chart: `GameDNA_RhythmStage.check(chart).ok` is true (every tell >= 1 beat, no overlap).
- Your sprites follow `actors()` (the caller's raise is the visible tell); nothing else draws a rating or moves on its own clock.
- The module file is byte-identical to the one given.
