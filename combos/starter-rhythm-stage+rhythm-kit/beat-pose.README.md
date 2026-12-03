# beat-pose.js (E-21, `GameDNA_BeatPose`) v1.0.0

Characters and props that move **on the beat**. Every sprite your game already draws gets a pose that follows the
beat phase: a **rise and lean back just before** each beat (anticipation, the tell), a **squash right on** the beat
(deeper on the bar's first beat), a bounce, sway, hop, float or glow between beats, an **accent** when the player
lands a beat and a **stumble** when they miss one. It is a canvas transform about the sprite's feet (or a prop's
centre) plus pose names (`rest`, `ready`, `hit`, `stumble`) for games that have frames for them. With the sound off
you can still see the beat. One classic script, no dependencies, ASCII only, no audio files.

## Rules it keeps for you

- **Never touches game logic.** It never reads or writes your game state, hit boxes, timers, random numbers or input
  (it only listens passively for the first click or key to start its own sound). Collisions, damage and autoplay
  endings stay exactly as they were.
- **Beats from the game's music when you pass it.** `create({source})`: an F-04 `GameDNA_BeatJudge` instance or an
  F-03 `GameDNA_ChipMusic` instance (their own beat schedule, tempo, track switches; no beats while the music is
  stopped or a pausing jingle plays). Otherwise its **own tempo clock** (`params.bpm`) with a soft woodblock tick on
  each beat (higher on the bar's first beat).
- **On the audio clock.** While sound runs, the beat clock is the audio clock; ticks are scheduled ahead on
  `AudioContext` time, never at the frame that passes the beat; the pose is shown `latency` ms later (output latency,
  auto) so the squash lands when the beat is heard. A miss's stumble sound waits for the next half-beat line.
- **Deterministic.** The pose is a pure function of the beat clock and the events, both advanced only in `update()`.
  `?t=` fast-forward and autoplay show the same frame; reading a pose never changes it.
- **Stops when the music stops.** No beats (own clock stopped, music stopped, a jingle gap) = every pose, accents and
  stumbles included, eases back to rest within `fade` ms (140) and stays there (accents and stumbles run on game time, so
  none is left frozen mid-pose). Never throws; without WebAudio every sound call is a silent no-op.

## API

| call | what |
|---|---|
| `GameDNA_BeatPose.create(opts)` | `opts.source` F-04 or F-03 instance (or nothing: own clock); `opts.params` (below); `opts.styles` extra groove styles `{name: {squash, stretch, lean, hop, sway, float, pulse, ant?, decay?}}`; `opts.onBeat(b)` each beat as the clock passes it `{t, bar, beat, down}`; `opts.skin` (a GameDNA skin for `drawLamps`, `false` = none); `opts.running: false` to start stopped. Create ONCE. |
| `bp.attach(id, o)` | an actor or prop: `style` `'bounce'` (default) `'hop'` `'sway'` `'nod'` `'heavy'` `'float'` (flyers) `'pulse'` (props, about the centre) `'still'`; `w`, `h` the drawn size in your units (used for pixel snapping and hop height); `amount` 0..2; `dir` 1 / -1 (the way it faces: leans go forward on the beat); `offset` 0..1 (a share of a beat: 0.5 = grooves on the off-beat); `pivot` `'feet'` / `'center'`; `frames` `'beat'` (pose names follow the beat) or `'events'` (the player's character: `hit` only from `accent`). Unknown ids are attached with defaults. |
| `bp.update(stepMs)` | **once per fixed step**, in every scene (also paused menus, `?t=` loops). The only place the clock moves. |
| `bp.motion(id, vx, vy, onGround)` | optional, per moving actor per step: walking halves the groove (`moving` param), airborne (`onGround === false`) stops it; leans follow `vx`. |
| `bp.accent(id, s)` / `bp.miss(id, dir)` / `bp.rate(id, r)` | a landed beat (`s` 0..2 or `'perfect'` / `'good'` / `'barely'`): an extra squash and rebound; a missed beat: a stumble (lurch toward `dir`, wobble, knees buckle) for about a beat, plus a stumble sound on the next half-beat line; `rate` takes an F-04 rating object or name and calls one of them. Call them where the game ALREADY decides a hit or a miss. |
| `bp.wrap(ctx, id, footX, footY, fn)` | draws `fn()` with the pose applied about the feet point (draw coordinates, camera included); `apply(ctx, id, footX, footY)` + `restore(ctx)` if you prefer, always paired. Wrap the SPRITE only, never bars, names, shadows or the HUD. |
| `bp.transform(id, ctx)` | `{sx, sy, k, s, dxPx, dyPx, pose, poseK, phase, beat}` (e.g. widen a shadow by `sx`; `dyPx` < 0 = lifted). `bp.pose(id)` -> `{name: 'rest'|'ready'|'hit'|'stumble', k, phase, beat}` to pick a frame. |
| `bp.level()` | 0..1 beat pulse (1 on the beat, decays; 0 when stopped): brighten lamps, glows, UI on the beat |
| `bp.drawLamps(ctx, x, y, o)` | optional silent beat readout: one lamp per beat of the bar, the current one lit (the first of the bar orange); `o.scale` integer, `o.color`, `o.downColor`, `o.offColor`, `o.backing`. Returns its rect. |
| `bp.start()` / `bp.stop()` / `bp.restart()` | own clock: run, hold (everyone settles), bar 1 on the next beat |
| `bp.state()` / `bp.beats(t0, t1)` / `bp.clock()` / `bp.planned()` | `{t, source, bpm, running, env, bar, beat, phase, latency, level, ...}`; the beat list; the clock; scheduled stumble sounds |
| `bp.setParams(p)` / `bp.params()` / `bp.mute(on?)` / `bp.volume(v)` / `bp.toggle()` / `bp.unlock()` | params live (a tempo change lands on the next beat); sound controls (`toggle` for a sound button: the click that starts audio only starts it) |
| `bp.clear(id?)` / `bp.detach(id)` / `bp.stats()` / `bp.destroy()` | drop events (respawn, level start); counters; tear down |
| `GameDNA_BeatPose.render(spec)` | Promise: the own clock's sounds rendered with OfflineAudioContext (tests): `{bpm, ms, misses: [ms], style}` -> `{left, rate, beats, sounds, curve}` |
| `GameDNA_BeatPose.curve(u, T, i, down, style, params, A)` / `.styles` | the pure pose curve and the built-in style data (checkers) |

Params: `bpm` 112 (own clock), `beatsPerBar` 4, `amount` 1 (0..2), `squash` 0.1 (sy on the beat = 1 - 0.1, x 1.4 on the
bar's first beat: `accent`), `stretch` 0.05 (rise before the beat), `lean` 0.08 (shear: lean back before, forward on
the beat), `ant` 0.28 (anticipation window, share of a beat), `decay` 0.2 (squash release, share of a beat), `hop`
0.05, `sway` 0.1, `moving` 0.5, `fade` 140 ms, `latency` `'auto'` or ms, `sound` `'auto'` (ticks with the own clock
only) / `'on'` / `'off'`, `volume` 0.5, `mute` false, `snap` `'auto'` (whole pixels when the canvas has
`imageSmoothingEnabled === false`) / `'pixel'` / `'smooth'`, `reduced` `'system'` / `'on'` / `'off'` (half amplitude, no hop,
small leans).

## Integration (15 lines, generic)

```js
const bp = GameDNA_BeatPose.create({ source: beatJudgeOrMusic /* or omit: own clock */, params: { bpm: 112 } });
bp.attach('hero', { style: 'bounce', w: 16, h: 24 });                 // drawn size of the sprite
for (const e of enemies) bp.attach(e.id, { style: 'hop', w: e.w, h: e.h, offset: 0.5 });
bp.attach('torch', { style: 'pulse', h: 20 });
function fixedStep(dt) {
  /* ...the game's own step... */
  bp.motion('hero', hero.vx, hero.vy, hero.onGround);                 // optional
  bp.update(dt);                                                       // every scene, last line of the step
}
// where the game already rates a press or takes a hit: bp.rate('hero', rating) or bp.miss('hero', dir)
function drawActor(a) {                                                // the existing draw: wrap the SPRITE only
  drawShadow(a, bp.transform(a.id, ctx).sx);
  bp.wrap(ctx, a.id, a.x + a.w / 2, a.y + a.h, () => drawSprite(a));   // feet = bottom centre of the drawn sprite
}
```

## Keep the rest of the game working

- **Hit boxes stay where they are.** Never feed `sx`, `sy`, `k`, `dyPx` or the pose back into positions, collisions,
  damage or timers. The transform exists only inside `wrap` (or between `apply` and `restore`).
- `update` in the fixed step, never in the render loop: `?t=<ms>&freeze=1` runs the step N times and draws once, and
  must show what play shows. Find every caller of what you touch (autoplay, `?t=`, restart, title, end screens).
- One feet point per sprite, in the coordinates it is drawn with (camera applied): bottom centre of the drawn image.
  A wrong pivot makes sprites sink or slide when squashed.
- Shadows, HP bars, names and UI go OUTSIDE the wrap. Hurt blinks that set `globalAlpha` inside the draw are fine.
- With an F-04 source, call `bp.rate(id, r)` with the rating `press()` returned; never call `press` for autopilot actions.
- Without music, attach everything with the own clock and pick a tempo that fits the game (90-130).

## Self-check without a browser

- The module file is byte-identical to the one you were given and loads before `create`.
- `bp.update(STEP)` runs once per fixed step in every scene; nothing else calls it.
- Every `wrap` surrounds one sprite draw; bars, names, shadows and the HUD are drawn outside it.
- No game variable reads `transform`, `pose` or `level` except drawing code.
- Walk one beat at 120 bpm with the defaults (beat = 500 ms): from 360 ms the sprite rises (sy up to 1.05) and leans
  back; at 500 ms sy = 0.90 (0.86 on the bar's first beat), about 0.96 at 600 ms and 0.99 at 700 ms; the collision box is the
  same on every frame.
- Walk one miss: `bp.miss(id, 1)` -> about 620 ms of stumble (lean forward up to ~0.3, a wobble, sy dips to 0.87),
  the groove fades during it and comes back; the stumble sound starts on the next half-beat line.
