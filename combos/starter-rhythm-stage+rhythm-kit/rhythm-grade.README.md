# rhythm-grade.js (C-18, `GameDNA_RhythmGrade`) v1.0.0

A grading layer on top of **F-04 beat-judge** (`GameDNA_BeatJudge`, required, never copied). F-04 still judges every
press; this module re-reads its ratings and adds:

- a fourth tier, **Barely**: a `good` whose |delta| is in the outer part of the Good window (`rules.barely` x Good, 0.7
  by default: 70-100 ms of a 100 ms window);
- a **sound per tier** (bright bell, clean pluck, wooden tonk, dull thud), scheduled **on the rated beat** in
  AudioContext time; a late press sounds at its own press time (never a frame later); never before the first gesture;
- a **pop per tier** at an anchor you give (Perfect bursts, Good settles, Barely teeters with a sweat drop, Miss drops
  with a puff), placed off your UI and characters, the side chosen in `update()` so `?t=&freeze=1` matches play;
- a **results card**: three grades (`SUPERB` / `OK` / `TRY AGAIN` by default), tier counts, one bar per section, and one
  comment picked from the worst section and what cost it the most (misses, barely strikes, leaning early or late);
- optional **perfect challenge** (the first miss ends the run: callback, card says FAILED) and one hidden **skill-star**
  beat (a Perfect on it earns the star on the card).

Grades, weights, the barely edge and the comment rules are plain data (`rules`, checked by `checkRules`). One classic
script, no dependencies, ASCII only. It never throws and never changes game state: the game decides what a rating does.

## API

| call | what |
|---|---|
| `GameDNA_RhythmGrade.create(opts)` | once. `opts.judge` the F-04 instance (clock, Good window, audio context); `opts.rules` (below); `opts.params` (below); `opts.anchor()` -> `{x, y}` canvas px just above the player's character (pops sit there); `opts.view()` -> `{x, y, w, h}` the canvas in native px; `opts.uiRects()` HUD rects to keep clear; `opts.units()` character rects to keep clear (include downed ones that are still drawn); `opts.star` `{bar, beat}` of the hidden skill-star beat (F-04 bar numbers) or null; `opts.skin` (optional GameDNA skin: palette and card frame; built-in pixel look otherwise); callbacks `onTier(ev)`, `onFinish(res)`, `onChallengeFail(ev)`, `onStar(ev)` |
| `g.rate(r, o)` | every F-04 rating: `onRate: r => grade.rate(r)` (or pass what `beat.press()` returned). Returns `ev = {tier: 'perfect'|'good'|'barely'|'miss', delta, beat, section, star, sound}` or null. `o.section` overrides the section; `o.anchor` a one-off anchor |
| `g.miss(o)` | an action the game expected that never came (a chart cue nobody answered): a Miss. `o.beat` `{t, bar, beat}` |
| `g.section(name)` | the ratings from now on belong to this section (a wave, a verse, a checkpoint). Without any call: one section per `rules.sectionBars` bars |
| `g.update(stepMs)` | the game's fixed step, every scene (pops animate, the card counts up, pop sides are placed here) |
| `g.draw(ctx, {bounds})` | pops, the challenge badge, the results card; draw it LAST in the HUD pass. Returns drawn rects `[{kind: 'pop'|'badge'|'card', x, y, w, h}]` (also `g.lastDrawn()`) |
| `g.finish()` | the song / level / battle is over: returns `res = {grade, label, score, counts, sections: [{name, score, n, cause}], worst, cause, comment, star, challenge}` and opens the card. With no rated action it returns `{empty: true}` and opens nothing (an autoplay run) |
| `g.cardOpen()` / `g.results()` / `g.events()` / `g.close()` / `g.reset({challenge, star})` | card open; last results; rated events; hide the card; new song (clears everything) |
| `g.challenge()` / `g.state()` / `g.soundLog()` / `g.stats()` | `{on, failed, at}`; a snapshot for tests; scheduled sounds `{tier, beat, target, at}`; counters |
| `g.setParams(p)` / `g.mute(on?)` / `g.volume(v)` / `g.unlock()` / `g.destroy()` | params; sound mute and volume; start audio from your own gesture handler; tear down |
| `GameDNA_RhythmGrade.evaluate(events, rules)` / `.checkRules(rules)` / `.tierOf(r, goodMs, rules)` / `.rules()` | pure functions for checkers (a community chart pack ships its own rules) |
| `GameDNA_RhythmGrade.render(spec)` | Promise: a fixed input script through F-04 + this module, rendered with OfflineAudioContext: `{bpm, ms, presses: [{at}]}` -> `{rate, left, voices, events, beats}` |

Params: `challenge` false, `sound` true, `volume` 0.6, `mute` false, `render` `'auto'` (crisp bitmap text for a canvas
<= 480 px wide or a pixel skin, smooth text otherwise) / `'crisp'` / `'smooth'`, `popSize` 1.3 (pop text vs card text),
`popScale` 0 (fixed pop unit; 0 = from the view), `title` `'RESULTS'`, `hint` `''`, `cardAlign` `'center'` / `'left'` / `'right'` (keep a character's reaction visible beside the card) (a line at the bottom of the card,
e.g. your continue key), `badge` `'top'` / `'bottom'` / `'none'`.

Rules (data, `rules/default.json`): `weights` {perfect 1, good 0.8, barely 0.4, miss 0}; `barely` 0.7; `grades`
[{id, label, min}] exactly three, mins strictly falling, the last 0 (superb 0.85, ok 0.6, retry 0); `minSection` 2;
`sectionBars` 4; `comments` [{grade?, cause, text}] where cause is `clean` / `miss` / `barely` / `late` / `early` and
`{section}` is replaced by the worst section's name (causes: `clean`, `miss` = cues nobody answered, `offbeat` = strikes
that missed the beat, `barely`, `late`, `early`, and `challenge` for a failed perfect challenge, which names the section
of the miss that ended it); the first matching rule wins. A failed perfect challenge always gets the last grade.

## Integration (15 lines, generic)

```js
const beat = GameDNA_BeatJudge.create({ params: { labels: false /* the pops say the tier */ }, onRate: r => grade.rate(r) });
const grade = GameDNA_RhythmGrade.create({ judge: beat,
  view: () => ({ x: 0, y: 0, w: CANVAS_W, h: CANVAS_H }),
  anchor: () => ({ x: player.screenX, y: player.screenTop - 2 }),          // just above the player's head
  uiRects: () => [hudRect, beatLaneRect], units: () => everyone.map(c => c.screenRect),
  params: { title: 'STAGE RESULTS', hint: 'Z: CONTINUE' } });
function fixedStep(dt) {
  beat.update(dt); grade.update(dt);                                       // every scene, also ?t= and autoplay loops
  if (newPartStarted) grade.section('Part ' + partNo);                     // optional: waves, verses, checkpoints
  if (levelOver && !grade.cardOpen()) grade.finish();                      // the card; nothing opens after a run with no presses
}
function newGame() { beat.reset(); grade.reset(); }
// HUD pass, last: grade.draw(ctx, { bounds: { x: 0, y: 0, w: CANVAS_W, h: CANVAS_H } });
```

## Self-check without a browser

- Anything the game draws on the beat (a cue strip, a tell, an autopilot's timing) uses the JUDGED clock: `beat.clock()` minus `beat.state().latency` and `.offset`, which is what F-04 subtracts from every press.
- Both module files byte-identical; `beat-judge.js` loads before `rhythm-grade.js`; each `create` runs once.
- `grade.rate` is reached only through F-04's `onRate` (or right after a real `beat.press()`); autopilot actions never.
- `update` runs in every scene; `draw` is the last HUD call; `finish` once per level end; `reset` on a new game.
- Walk one press: F-04 says good with delta +80 ms and Good 100 ms -> 80 >= 0.7 x 100 -> BARELY; +40 ms -> GOOD.
- `?auto=1` ends exactly as before (no rated presses: `finish()` opens nothing).
