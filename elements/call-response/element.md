# F-07 Call-and-response cues

## What it is

A cue engine for the oldest rhythm-game move: someone **calls** a rhythm on the beat and the player **answers** it a few
beats later. A cue is plain data: the call notes in beats (`[0, 1, 1.5]`: on-beats, off-beats, triplets, swing), the gap
from each call note to its answer, the lead of the tell, the tell kind and, per note, which action answers it. On a
host, an enemy announces its attack as a rhythm and the player blocks or dodges on the answer beats; the host keeps its
own damage. The module only says when a cue shows and when a press is due, judges each press at its key event, and
calls the game's `onResolve(slot)` once per answer beat with `perfect`, `good` or `miss`.

Every cue reads with the sound off (the site plays silent loops): a **tell icon** (raised fist, lantern, winking eye or a
3-2-1 count) appears at least one beat before the first call note; each **call lamp** lights on its beat and is the tell
for its answer `gap` beats later; each **answer socket** appears with its lamp, a ring sweeps round it until its beat,
and it fills gold (Perfect), cyan (Good) or red with a cross (Miss) while the word BLOCK! / DODGE! / GOOD / EARLY / LATE
/ MISS takes the plate's caption row. Sound: the tell, a call voice per note (drum, bell, horn or clap), a quiet swish on
each due beat, a clang (block) or a whoosh (dodge) on the due beat, a low thud half a beat after a miss; all scheduled
on the AudioContext clock, never at the key press. Beats come from an F-04 beat-judge instance when one is passed (and
through it from F-03 chip music), otherwise from the module's own clock.

Art direction of the demo (owner rule: original, no imitation of any rhythm-game series): a warm painted fantasy forge
at dusk; a moss-covered stone golem (generated pose sheet: wind-up, drum, punch; a blocked punch recoils along one continuous reach curve, never teleporting) calls; the demo-kit sword hero
answers with her shield. The plates are dark glass with warm (call) and cool (answer) rims, never a pastel field with
thick black outlines.

## Default parameters

| key | default | range | meaning |
|---|---|---|---|
| `bpm` | 120 | 40-260 | the own clock's tempo (with `beat`, F-04's beats rule) |
| `perfect` / `good` | 45 / 100 ms | 10-200 / 20-300 | half-windows (taken from the F-04 instance when given) |
| `lead` | 1 beat | 1-4 | the minimum tell lead; a pattern's own `lead` can only be longer |
| `gap` | `data` | data, 1-8 | override every pattern's call-to-answer gap |
| `minGapMs` | 150 | 60-600 | the closest two presses may be; a cue that breaks it at the current tempo is refused |
| `rest` | 1 beat | 0-8 | between the end of one cue and the tell of the next |
| `align` | beat | beat, bar | a cue's tell starts on the next beat or the next bar line |
| `autoplay` | false | | the module answers every press perfectly (demos, `?auto=1`) |
| `style` | auto | auto, pixel, smooth | pixel when the view is 270 px tall or less |
| `scale` | 0 (auto) | 0-8 | plate size (auto: view height / 224 pixel, / 360 smooth) |
| `labels` | on | on, off | READY / LISTEN / GET SET / ANSWER captions (the call plate shows the cue name and dims once the answers start) |
| `textScale` | 1 | 0.75-2 | captions and rating words only (phones: larger text, same plate width) |
| `volume` / `mute` / `sound` / `strike` | 0.6 / off / on / on | | cue sound |

Built-in patterns (each passes the checker up to 130 bpm): `single` [0] gap 2, `double` [0, 1] gap 2, `triple` [0, 1, 2]
gap 4, `offbeat` [0, 1.5, 2] gap 4 (lantern tell, bell), `feint` [0, 1, 2] with the last press `alt` (dodge), `swing`
[0, 0.667, 1, 1.667] (eye tell, clap), `triplet` [0, 0.333, 0.667, 2] (count tell, horn), `countin` [0, 1, 2, 3] lead 2.

## Variants

- **Enemy announces, hero blocks (default)**: single, double, triple, offbeat; cues start on the next beat.
- **Rhythm mini-game**: all patterns, `align: bar`, on the music's beat through F-04.
- **Gentle**: single and double, `gap: 2`, `good: 140`.
- **Tricky**: triple, offbeat, feint, swing, `good: 80`.

## Interface

Needs: `cr.update(stepMs)` in the fixed step of every scene that runs cues (also `?t=` and autoplay loops); `cr.cue(id)`
where the calling attack starts; `onResolve(slot)` applying the game's own hit / block / dodge once per answer;
`cr.press(event[, 'alt'])` in the answer key's handler (a `null` result leaves the key to the game); `cr.draw(ctx)` after
the world; `caller()` / `answerer()` canvas points above the heads; optional `beat` (F-04), `uiRects()`, `avoid()`,
`onTell`, `onCall`, `onDue`, `onResult`, `onEnd`, `view`, `skin`.
Provides: the cue timeline (`active()`, `due(ms)`, `pending()`, `state()`), ratings judged at the event time with F-04's
`rateDelta`, the call and answer plates, the cue sounds; `lint()`, `timeline()`, `simulate()` (a headless scripted run
and its event table) and `render()` (OfflineAudioContext) for checks.

## Screen rules

- Tell lead >= 1 beat (the tell icon's ring fills from the tell beat to the first call note; a `count` tell shows the
  beats left). Each answer is >= 1 beat after its call lamp; answers start >= half a beat after the last call note.
- Two due presses never closer than `minGapMs` (150 ms): at 120 bpm a triplet (167 ms) is allowed, at 180 bpm it is refused.
- Plates: one call plate over the caller and one answer plate over the answerer; the answer plate appears with the first
  call lamp. Width = span x pixels-per-beat (wide enough that neighbouring sockets never touch) + margins; smooth 40 x
  scale px tall, pixel 25 x scale. Each plate is placed ONCE per cue (above, slid sideways, beside the head, or below; never
  on `uiRects`, never on the other plate, as little as possible on `avoid()` boxes) and then follows its character with
  that offset: it never jumps sides during a cue. A finished cue fades out over 300 ms.
- Only the next unanswered socket shows the sweeping ring (white for the last half beat), so dense patterns stay clean.
- Rating words sit in the plate's caption row over their socket for 620 ms (the caption steps aside), so nothing floats
  over other UI. Smooth text 9-10.5 x scale px with a dark outline; pixel text 5x7.
- A miss shakes its socket for 240 ms (off with reduced motion).
- The plates run on `viewClock()` = the clock minus the audio output latency (the beat as heard); answer windows close that
  much later, so a press made when the ring closes is judged on time. The demo's golem and hero use the same clock.
- A finished cue fades out over 240 ms; the next cue's tell waits at least `rest` beats after the previous cue ends.

## Common mistakes (symptom -> fix)

- The plates hang far from the characters -> `caller` / `answerer` return world px; return canvas px (camera applied).
- A turn-based enemy turn never ends -> `cr.update` is only called in the play scene; call it in every scene, and wait on
  `cr.pending()` only in the enemy turn.
- Damage changed -> `onResolve` invented numbers; call the attack's existing hit with its existing number split over the
  answers, and the game's existing guard / brace / dodge rule for a block.
- The attack key no longer works outside cues -> `cr.press()` returned `null` and the game dropped the key; use the old
  action then.
- Answers judged late by a frame -> `press()` got `{}` instead of the key event; pass the event (or `{clock}`).
- `?auto=1` stalls in an enemy turn -> create with `params.autoplay: true` when autoplaying.
- The sound drifts from the lamps -> the game created its own AudioContext; let the module (or F-04) own it.

## Acceptance moments

`demo/index.html?t=<ms>&freeze=1` (demo play, seed 11), each listed with its event in `checks/state.json`:

1. `t=2250`: tell of the first cue: the golem raises its fist, the call plate READY with the fist icon's ring filling.
2. `t=4540`: a call note: the golem drums (both fists down, dust, chest crystal flare), the lamp pops on the beat.
3. `t=6040`: a block on the beat: punch meets the raised shield, spark, BLOCK! over a gold socket.
4. `t=15420`: a miss: no press, the hit lands (hero recoils, a heart empties), the socket shows a red cross and MISS.
5. `t=19560`: a dodge: the feint's last note is a purple diamond; the hero hops back, DODGE!.
6. `t=22420`: swing answers: the white ring is about to close on the next socket.
7. `t=26700`: triplet answers in quick succession, three gold sockets.
8. `t=28600`: count-in tell: the count shows 2 beats left over four dark lamps.
