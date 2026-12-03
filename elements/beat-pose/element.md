# E-21 Beat-synced animation (`beat-pose`)

## What it is

An add-on that makes everything the game already draws move **on the beat**. Each attached sprite gets a pose that is a
pure function of the beat phase: in the last share of every beat it **rises and leans back** (the anticipation: the tell
that a beat is coming), **on the beat it squashes** (deeper on the bar's first beat), and between beats it bounces,
sways, hops, floats or glows, by groove style. When the player lands a beat the character gets an **accent** (an extra
squash and rebound); when they miss one, a **stumble** (a lurch, a wobble, knees buckling, the groove fading for about a
beat). The module is a canvas transform about each sprite's feet (props: about their centre) plus pose names (`rest`,
`ready`, `hit`, `stumble`) for games that have frames. It never changes positions, hit boxes, timing or rules.

Beats come from the game's own music when it has one: an F-04 beat judge (`source: beatJudge`) or F-03 chip music
(`source: music`); otherwise from the module's own tempo clock, which plays a soft woodblock tick on each beat (higher on
the bar's first beat) scheduled ahead on the AudioContext clock once the player has clicked or pressed a key. The site
plays silent loops: the whole street dipping together, the lamps flaring and the beat lamps show the beat without sound.

**Art direction of the demo** (owner rule: our own look, never another rhythm series'): a painted night market in warm
lantern light, a three-piece street band (lute, frame drum, tambourine) facing a small crowd, hand-painted fantasy
townsfolk with thin warm-brown line art and soft gradients (the demo-kit look), no flat pastel fields, no thick black
outlines, no TV-stage framing. The three musicians are original art made for this element (tools/assets/gen.sh, one
image_gen call each with our demo-kit keeper as the only style reference), four poses each: rest, ready (instrument
raised: the tell), hit (the strike, knees dipped), stumble. The crowd, campfire and backdrop are demo-kit art.

## Default parameters

| key | default | meaning |
|---|---|---|
| `bpm` | 112 | own clock tempo (ignored with a source); a change lands on the next beat |
| `amount` | 1 | scales every motion (0..2), times the actor's own `amount` |
| `squash` | 0.10 | sy on the beat = 1 - 0.10 (x 1.4 = 0.86 on the bar's first beat, `accent`) |
| `stretch` | 0.05 | rise before the beat (sy up to 1.05) |
| `lean` | 0.08 | shear: back by up to 0.08 before the beat, forward 0.05 on it |
| `ant` | 0.28 | anticipation window, share of a beat (140 ms at 120 bpm) |
| `decay` | 0.20 | squash release time constant, share of a beat (22..170 ms) |
| `hop`, `sway` | 0.05, 0.10 | hop height (share of the sprite height), sway shear |
| `moving` | 0.5 | groove while walking; airborne = 0 |
| `fade` | 140 ms | back to rest when the beat stops |
| `latency` | auto | the pose is shown this much later than the audio clock (output latency) |
| `sound` | auto | woodblock tick with the own clock only |

## Variants

- **Street band** (defaults): crowd bounce, enemies hop on the off-beat (`offset: 0.5`), props pulse.
- **Subtle town life**: `amount` 0.5, sway for NPCs: a town that breathes with the music.
- **Big stage**: `amount` 1.6, `ant` 0.34, `accent` 1.6: a rhythm game's main stage.
- **Off-beat crowd**: half the actors with `offset: 0.5` so the screen bounces on every half beat.
- **Pixel-snapped**: `snap: 'pixel'` (auto on canvases with smoothing off): whole-pixel scales and leans.
- **Reduced motion**: half amplitude, no hop, small leans.

## Interface

Needs: `bp.update(STEP_MS)` once per fixed step in every scene; `bp.wrap(ctx, id, footX, footY, drawFn)` around each
sprite draw only; optionally a beat source (F-04 or F-03 instance), `bp.rate` / `bp.miss` / `bp.accent` where the game
already decides a rating, a hit taken or a landed beat, and `bp.motion(id, vx, vy, onGround)` per moving actor.

Provides: the pose (`transform(id)`: `sx, sy, k, s, dxPx, dyPx`, `pose`), pose names (`pose(id)`), a 0..1 beat pulse
(`level()`), beat lamps (`drawLamps`), the beat list and state (`beats`, `state`), own-clock sound, `render()` for checks,
and the pure `curve()` plus the style data for the headless style checker.

## Screen rules

- Feet never move: the transform's fixed point is the feet point (props: the centre); hop lifts the whole sprite and is
  the only motion that leaves the ground (at most `hop` x sprite height, 5 %); shadows stay on the ground and narrow.
- The squash is deepest on the beat: within one 60 Hz step after it, measured on the audio clock (checks/core-check.mjs:
  latest 18.7 ms after the heard beat over a minute at 120 bpm with a drifting audio clock).
- The anticipation starts at least 60 ms before every beat at any tempo up to 200 bpm (style checker).
- 0.7 <= sy <= 1.3 and |lean| <= 0.35 for every style at amount 2 (style checker); the module clamps to 0.55..1.6, 0.6.
- Within `fade` (140 ms) of the beat stopping, every pose is at rest; nothing moves while stopped.
- Shadows, HP bars, names and the HUD are never inside the transform (judge probe: `leak`, `unpaired`).
- Sound: ticks on AudioContext time scheduled 130 ms ahead (never at the frame); a stumble sound on the next half-beat
  line after the miss (never at the press, at most half a beat later). No AudioContext before a gesture.

## Common mistakes

| symptom | fix |
|---|---|
| Sprites slide sideways or sink when squashed | feet point wrong: use the bottom centre of the drawn image, in draw coordinates with the camera applied |
| The HUD or HP bars bounce | they were drawn inside `wrap`; move them out |
| `?t=&freeze=1` stills differ from play | `update` is in the render loop or skipped in a scene; put it in the fixed step of every scene |
| Characters keep grooving after the music stops | own clock: call `stop()`; with a source the module stops by itself |
| Hit boxes or the autoplay ending changed | the game read `transform()`; only drawing code may use it |
| Everyone squashes on different beats | ids collide or `offset` used by mistake; check `attach` |
| The tick plays late or drifts | the game re-created the instance per scene; create it once |

## Acceptance moments

Demo `elements/beat-pose/demo/index.html` (band source: F-03 tune at 116 bpm, F-04 judge; autoplay script: every beat
pressed 0-24 ms late, a press 62 ms late every 8th beat, 190 ms late every 16th; a two-bar break after 40 beats).
Every moment is confirmed from `window.__state()` by checks/demo-check.py.

1. `?t=4170&freeze=1` downbeat squash: bar 3 beat 1, 29 ms after it: the band in strike frames, the crowd squashed, the
   first beat lamp orange, PERFECT above the drummer.
2. `?t=5115&freeze=1` pre-beat rise: 72 ms before a beat: mallets, tambourine and strumming hand raised (the tell).
3. `?t=3205&freeze=1` good, late: a press 62 ms late, GOOD LATE, the drummer's strike (smaller accent).
4. `?t=7200&freeze=1` drummer trips: a press 190 ms late, MISS, the drummer's stumble; the band keeps the groove.
5. `?t=8850&freeze=1` perfect strike: the drummer's strike frame just after a beat.
6. `?t=23000&freeze=1` music stopped: everyone at rest, the beat lamps dark, MUSIC STOPPED shown.

Audio (the critic cannot listen): `checks/audio/waveform.png` (own clock, 112 bpm, 8 bars, four misses: the rendered
waveform with beat lines, half-beat lines, the miss presses and the pose curve) and `checks/audio/events.md`.
