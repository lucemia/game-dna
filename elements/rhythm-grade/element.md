# C-18 Rhythm grade & "barely" feedback

## What it is

A grading layer for games that already judge an action against the beat with **F-04 beat-judge** (required; F-04 stays
the judge and is never copied). Every F-04 rating becomes one of four tiers: **PERFECT**, **GOOD**, **BARELY** (a Good in
the outer part of the Good window) or **MISS**. Each tier has its own sound, scheduled on the beat it answered, and its
own small animation above the player. When the song, level or battle ends, a results card counts up the tiers, shows one
bar per section, lands one of three grades (SUPERB / OK / TRY AGAIN) and types one comment picked from the worst section
and what cost it the most. Options: a perfect challenge (the first miss ends the run) and one hidden skill-star beat.
Grades, weights, the barely edge and the comment rules are plain data (`rules/default.json`) with a checker.

Art direction of the demo: a warm, hand-painted sunset training yard (demo-kit meadow backdrop and straw dummy, the L-10
sword heroine) and a drill master in plate armour generated for this element with `tools/assets/gen.sh` from the kit
knight (four poses: idle, the SIGNAL tell with the sword raised, cheer, dismay). Deliberately not the look of any rhythm
series: no outlined mascots on flat colour, no TV-stage framing; UI is dark glass plates with gold rims.

## Default parameters

| key | default | meaning |
|---|---|---|
| `barely` | 0.7 | a Good with \|delta\| >= 0.7 x F-04's Good window (70 ms of 100) is Barely |
| weights | 1 / 0.8 / 0.4 / 0 | Perfect / Good / Barely / Miss; the score is their mean |
| `superb` / `ok` | 0.85 / 0.6 | grade thresholds (the third grade, TRY AGAIN, from 0) |
| `minSection` | 2 | a section needs 2 rated beats to be the worst |
| `sectionBars` | 4 | without `section()` calls: one section per 4 bars |
| `challenge` | false | perfect challenge |
| `popSize` | 1.3 | pop text vs card text |

Comment causes: `clean`, `miss` (cues nobody answered), `offbeat` (strikes off the beat), `barely`, `late`, `early`,
`challenge` (a failed perfect challenge names the section of the miss that ended it).

Sounds: Perfect a bell (1046 + 1568 Hz, 0.42 s), Good a pluck (880 Hz, 0.2 s), Barely a wooden tonk (392 -> 330 Hz, two
detuned voices), Miss a thud (150 -> 55 Hz). Onset = max(beat, press) in AudioContext time.

## Variants

- **Default** as above.
- **Strict**: barely 0.6, SUPERB from 0.92, OK from 0.7.
- **Forgiving**: barely 0.85, SUPERB from 0.8, OK from 0.5.
- **Perfect challenge**: the first miss calls `onChallengeFail`, ends the run and the card says PERFECT CHALLENGE FAILED
  (always the last grade).

## Interface

Needs: the F-04 instance and its ratings (`onRate: r => grade.rate(r)`, F-04 `labels: false`), the fixed step in every
scene, a point just above the player (`anchor()`), HUD rects (`uiRects()`) and character rects (`units()`), section
starts (`section(name)`) and run ends (`finish()`). Chart games call `miss({beat})` for a cue nobody answered.
Provides: tiers (`rate()` return, `onTier`), sounds and pops, results (`finish()`, `onFinish`), `onChallengeFail`,
`onStar`, `render(spec)`, `evaluate(events, rules)`, `checkRules(rules)`.

## Screen rules

- Pops: one word per rating at the anchor; above the head first (3 u gap), else left, right, below, further left/right,
  whichever touches no HUD rect and no character; the side is picked in `update()` (freeze = play) and changes only with a
  120 ms glide when a character walks into it for 3 steps. Life: Perfect 760 ms (scale 1.45 -> 1 in 140 ms, white flash
  60 ms, 8 sparks), Good 680 ms (rise 4 u), Barely 900 ms (letters teeter +-1 u, sideways wobble 2.2 u decaying, sweat
  drop), Miss 820 ms (falls at most 2 u, grey puff); a newer pop fades the older out in 90 ms.
- Card: centred (or `cardAlign` left / right; the demo puts it right so the drill master's reaction stays visible), width min(view - 12 u, 232 u); timeline from `finish()`: slide in 260 ms, counts tick 250-850 ms, section
  bars 850 ms + 80 ms each, grade stamp at 1300-1500 ms, score line, comment types from 1700 ms (22 ms a letter), footer
  hint from 1900 ms. The worst section is orange with a pointer.
- Text: crisp 5x7 bitmap with a 1 u outline on canvases <= 480 px or pixel skins, smooth canvas text otherwise
  (`render`). Unit u = floor(min(w/256, h/200)) crisp, min(w/330, h/230) smooth; demo phone 1.9.
- Challenge badge: top centre (or bottom), moved below/above any UI rect it would touch.

## Common mistakes

| symptom | fix |
|---|---|
| The lane says GOOD while the pop says BARELY | create F-04 with `labels: false` |
| No pops, the card never opens | `grade.rate` not wired to F-04's `onRate`; or `finish()` not called at the run end |
| `?auto=1` ends differently / a card after an autoplay run | the autopilot reached `rate`; only F-04's onRate of real presses may |
| Ratings feel early by the speaker delay once sound is on | the game draws cues or times its autopilot on `beat.clock()`; use the judged clock `beat.clock() - state().latency - state().offset` |
| Pops on the HUD or on a character | `uiRects()` / `units()` missing or in world coordinates; give drawn (camera) positions |
| A still at `?t=` shows a pop in another place than play | `update()` not called in the fast-forward loop |
| The sound comes one frame late on early presses | an old copy scheduling at press time; the module schedules at the beat |
| The comment names the wrong part | `section()` called after the first rating of the part; call it when the part starts |

## Acceptance moments

`?t=<ms>&freeze=1` stills of the demo (`checks/state.json`, checked by `checks/demo-check.py` at 1280 / 500 / 390 px):

1. `?t=3300&freeze=1` count-in on the cue strip.
2. `?t=4600&freeze=1` the tell: the drill master raises his sword one beat before the first cue; its note on the strip.
3. `?t=5150&freeze=1` PERFECT burst above the heroine, dummy spinning, sparks.
4. `?t=8580&freeze=1` GOOD (62 ms late).
5. `?t=11800&freeze=1` BARELY (84 ms early): teetering word, sweat drop, small jolt.
6. `?t=21420&freeze=1` MISSED: an unanswered cue (grey note).
7. `?t=26030&freeze=1` MISS: a stray swing between cues.
8. `?t=37990&freeze=1` the hidden skill star struck PERFECT.
9. `?t=46000&freeze=1` results card SUPERB with the comment from the worst section.
10. `?t=46000&freeze=1&auto=struggle` results card TRY AGAIN.
11. `?t=9000&freeze=1&challenge=1` the perfect-challenge badge.
12. `?t=24500&freeze=1&challenge=1` challenge failed at the first miss: the card says so.
