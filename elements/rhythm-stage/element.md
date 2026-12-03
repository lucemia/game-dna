# F-06 One-button rhythm stage (`rhythm-stage`, system)

## What it is

A call-and-response rhythm mini-game on one key. A caller (the master smith) plays a rhythm in one bar; the player (her
apprentice) answers it on the same beats one bar later. One key strikes; holding it is a second action (a heavy blow:
press on one beat, release on a later beat). Every cue shows a **visible tell at least one beat ahead**: the caller raises
the hammer a beat before each cue (it glows while a heavy blow charges), and the answer rings appear on the call / answer
rail the moment she calls. Every press is judged by **F-04 beat-judge** at its event time (time stamp, output latency,
calibration offset) and rated perfect / good / miss against the chart note with F-04's windows. Sounds are **scheduled on
the beat** on the audio clock (calls ahead; an answered hit at max(beat, press)); a miss plays a comic fumble and the song
never stops; strays (presses with no note in reach) cost a little so mashing never wins. The results card gives one of
three grades (Superb! / Not bad / Try again) with the matching sword, a comment picked from the weakest part and a score
per part. Charts and cue types are plain data with a headless checker (tells >= 1 beat, 150 ms between player actions,
no call inside an answer). Music: F-03 chip-music (the backing loop, the audio clock).

The starter, **The Night Forge**, ships one song of four parts (warm-up, off-beats, swing and triplets, heavy blows; 104
bpm, 34 bars, about 79 s) in a painted village forge at night.

**Art direction (original):** warm hand-painted gouache illustration, thin warm-brown line art (no black outlines),
grounded proportions (about five heads tall), an ember-orange key light from the hearth between the two smiths and
deep teal shade; a cosy interior with a real hearth, tools and a night window. Not a TV stage, not flat pastel fields,
not white mascots. The five images (two pose sheets, the backdrop, the props) were generated for this element with Codex
image_gen through `tools/assets/gen.sh` (prompts in `art-gen/*/PROMPT.md`, records in `meta.json`); the apprentice's sheet
was generated facing right and is mirrored once at build time so his light falls on his front (he is never flipped at run
time; `checks/facing-set.json`). The rail, sparks, embers, glows, panels and text are drawn in code.

## Default parameters

| param | default | meaning |
|---|---|---|
| `perfect` / `good` | 45 / 100 ms | judging half-windows (F-04's) |
| `lead` | 1 beat | the caller's tell before each called cue |
| `echo` | 1 bar (4 beats) | the answer's delay after the call |
| `minGap` | 150 ms | the closest two player actions may be (checker) |
| `superb` / ok | 0.85 / 0.6 | grade bars on the score (perfect 1, good 0.7, minus `strayCost` 0.2 per stray, over the notes) |
| `countIn` / `outro` | 1 bar / 1 bar | count-in numerals before the first call; a bar after the last answer |
| `lookahead` | 240 ms | call sounds scheduled ahead on the audio clock |

## Variants

- **Standard** (above).
- **Strict:** perfect 30 ms, good 70 ms, Superb! at 0.95.
- **Forgiving:** perfect 60 ms, good 140 ms, a two-beat tell.
- **Mashing costs more:** strayCost 0.4.
- Content variants are data: one part only (`?section=`), new cue types (`GAME.addCue`), new parts (`GAME.addSection`).

## Interface

Needs: F-04 beat-judge (required, loaded first) and optionally F-03 chip-music; a fixed step in every scene
(`music.update`, `beat.update`, `stage.update` in that order); the action key's down and up EVENTS; two characters to pose
from `stage.actors()`; a strip about 64 px tall for the rail.

Provides: `GameDNA_RhythmStage.create({beat, music, chart, cues, grades, params, onEvent})` -> `start`, `update`, `press(ev)`,
`release(ev)`, `setAuto(mode)`, `actors()`, `drawRail`, `drawPops`, `state`, `result`, `timeline`, `notes`, `addCue`,
`addSection`, `check`; statics `check(chart)`, `render(spec)` (OfflineAudioContext, event table), `compile`, `grade`,
`answerSoundAt`. Events `start`, `count`, `go`, `section`, `tell`, `call`, `rate`, `hit`, `miss`, `stray`, `phrase`, `end`.
The starter adds `GAME.addons` hooks, `onHit` (a blow lands on an anvil), `uiRects`, `unitRects`, `anchor`, `shipped`.

## Screen rules

- The caller's raise pose starts exactly `lead` beats (>= 1) before each called cue; answer rings appear on the rail at
  the call, 4 beats ahead of the answer.
- The rail (wide screens: centred at the top, 60 % of the width up to 620 px, 78 px tall; phones: a band above the world,
  70 px) never covers a character; the part banner sits between the two smiths; rating words rise in the free middle
  between the anvils; the results card fills only the gap between the smiths (phones: the panel under the world).
- Text: serif, at least 11 CSS px at 390 px wide; the phone layout adds a strike pad under the world that says whose turn it is.
- Strike pose held 0.32 beat; a miss shows the fumble pose for one beat (he hops back 46 world px from his anvil), the
  master's dismayed or pleased reaction for 1.25 beats after each phrase.
- The smiths breathe on the beat (a 1.8 % squash at the beat, easing out over a third of a beat); the hearth flickers.
- Same chart = same game at any viewport; `?t=&freeze=1` equals live play at the same frame (`checks/freeze-live.py`).

## Common mistakes

| symptom | fix |
|---|---|
| ratings drift or look random | `press` must get the ORIGINAL input event (F-04 judges its time stamp), not a new object or a frame time |
| off-beats and triplets always MISS | do not use F-04's own `press` ratings: the stage rates against the chart note |
| answer sounds a frame late | sounds go through the stage (scheduled on the audio clock), never `new Audio().play()` at the press |
| `?t=` stills frozen at the count-in, or `?auto=1` never ends in a test harness | the music clock follows real audio: create F-03 and F-04 with `offline: true` in fast-forward loops and fake-clock harnesses (`?clock=game`) |
| players cannot see when to act on a silent video | pose the caller from `actors()` (raise = the tell) and keep the rail on screen |
| a new part feels unfair | run `check()`: tells >= 1 beat, 150 ms gaps, the caller free before each tell |

## Acceptance moments

`shots/manifest.json` lists each still with what it must show (`checks/moments.json` verifies the state at each):
1. `?t=9300&freeze=1` the master raises her hammer one beat before her blow; its ring already on the rail.
2. `?t=5000&freeze=1` her blow lands: sparks and flare at her anvil, the call dot lit, the PART 1 banner.
3. `?t=6300&freeze=1` the answer bar active, a gold-filled ring, PERFECT rising beside the apprentice.
4. `?t=7420&freeze=1&automode=beat1` a miss: red X, MISS, the apprentice hopping with a stung hand, the master rolling her eyes.
5. `?t=60000&freeze=1` a heavy blow charging: the raised hammer glows, a capsule from press to release on the rail.
6. `?t=82500&freeze=1` results: Superb!, the masterwork sword, the comment, per-part bars; both smiths celebrate.
7. `shots/audio-waveform.png`: every call and answer onset on its beat line (event table `checks/audio-events.json`).

## Checks

`node checks/chart-check.mjs` (chart checker + 6 mutants), `node checks/feel.mjs` (perfect -> Superb!, late -> Not bad,
random and 10/s mashing -> Try again over 20 / 10 seeds, beat-1-only -> Try again; mutants: grade bars swapped, no stray
cost, tell lead 0, sound at press time), `checks/audio-check.py` (offline render: calls on the beat, early presses held to
the beat, a waveform attack within 6 ms of each sound; mutant soundAtPress fails), `checks/sync-check.py` (live play on a
mock 128-sample AudioContext clock with jittered frames: call and answer sounds within 1.5 ms of their beats, scheduled
before their time, tells >= 1 beat; mutants lookahead 0 and soundAtPress fail), `checks/freeze-live.py` (6 moments equal,
a wall-clock mutant fails), judge author runs `checks/judge-author-run.json` and `checks/judge-author-task.json`, sprites
`shots/sheet.png` + `checks/gates.json` (via `checks/facing-set.json`), `shots/rhythm-stage.state.txt` (statecheck ok).
