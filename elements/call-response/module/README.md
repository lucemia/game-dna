# call-response.js (F-07, `GameDNA_CallResponse`) v1.0.1

A cue engine for call-and-response rhythm moments: a caller (an enemy, a drummer, an NPC) **shows a rhythm on the beat**,
and the player **repeats it a set number of beats later**. Every cue has a sound and a visual tell: a tell icon at least
one beat before the first call note, a lamp for every call note, and an answer socket with a sweeping ring for every
press that is due. **The game keeps its own damage and rules**: the module only says when a cue shows and when a press
is due, and tells you how each press went. One classic script, no dependencies, ASCII only, no audio files.

## Rules it keeps for you

- **Visible before audible.** Each cue: tell icon (raised fist, lantern, eye or 3-2-1 count) `lead` beats (>= 1) before
  the first call note; a lamp per call note on its beat (each lamp is the tell for its answer, `gap` beats later, >= 1);
  a socket per answer that appears with its lamp and fills with the rating. Works with the sound off.
- **Sounds on the beat.** Tell, call notes and the strike swish are scheduled ahead on the AudioContext clock at their grid
  times. An answer pressed before its beat sounds exactly on the beat (never at the key press); a late one sounds at once.
- **Judged at the event.** `press(event)` maps `event.timeStamp` onto the beat clock (minus output latency and calibration
  offset), so a press is not late by the frame that handles it. Ratings `perfect` / `good` / `miss` use F-04's
  `rateDelta` when it is loaded (same windows), the same rule otherwise.
- **Never eats your key.** `press()` returns `null` when no answer is due (outside a cue's answer phase): the game keeps
  the key for its own action. Inside a cue's answer phase a press near a due beat but outside its window costs that press (mashing never scores); one far from every due beat (> 2 windows and > 0.4 beat) returns `{rating: null, stray: true}` and costs nothing.
- **Beats from F-04** when you pass `beat` (a `GameDNA_BeatJudge` instance, also when it follows F-03 music); otherwise
  its own beat clock (`params.bpm`): game time from `update()` until sound runs, then the audio clock.
- **Deterministic.** All state advances in `update()`; `draw()` only paints, so `?t=&freeze=1` stills match play.
  Silent until the first click, tap or key. Never throws; without WebAudio every sound is a silent no-op.

## API

| call | what |
|---|---|
| `GameDNA_CallResponse.create(opts)` | Create ONCE. `opts.params` (below); `opts.beat` an F-04 instance; `opts.caller(cue)` / `opts.answerer(cue)` -> `{x, y}` canvas px just above the caller's and the answerer's heads (the plates sit above, or slide aside); `opts.uiRects()` HUD rects to keep clear; `opts.avoid()` character boxes (canvas px) the plates avoid when they can; `opts.view` `{w, h}` (or `opts.canvas`); `opts.patterns` extra patterns `{id: pattern}`; callbacks below; `opts.skin` (GameDNA skin id, optional) |
| `cr.cue(id, {who, from, to, data})` | queue a cue; it starts on the next beat (or bar, `align: 'bar'`) after the previous cue ends. Returns the cue `{seq, tellT, calls, due, ...}` or `null` (unknown or invalid pattern). `from` / `to` override `caller` / `answerer` for this cue |
| `cr.update(stepMs)` | the game's fixed step, in EVERY scene that shows cues (also `?t=` fast-forward and autopilot loops) |
| `cr.press(event, act)` | the player's answer key; `act` `'tap'` (default) or `'alt'` (a second action, e.g. dodge). Pass the keydown / pointerdown event (or `{clock: ms}`). Returns the rated slot `{cue, i, due, rating, delta, why}` or `null` (nothing due: use the key as usual) |
| `cr.draw(ctx)` | the call plate over the caller and the answer plate over the answerer, in canvas px (after the world, before or after the HUD). Returns the drawn rects (also `cr.lastDrawn()`) |
| callbacks | `onTell(cue)` the tell shows; `onCall({cue, i, t, act, last})` a call note on its beat (animate the caller); `onDue(slot)` an answer beat arrives (the strike lands now); **`onResolve(slot)`** the press for that beat is final: `slot.rating` `'perfect'` / `'good'` / `'miss'` (`why`: `'none'`, `'early'`, `'late'`, `'wrong'`) - apply the game's own result here, once per slot; `onResult(slot)` a key press was rated; `onEnd({cue, counts, clean})` |
| `cr.pending()` / `cr.active()` / `cr.due(ms)` / `cr.state()` | a cue queued or running (turn-based games wait for it); running cues; unrated presses due within `ms` (autopilots); the clock, bpm, beat, cues, counts |
| `cr.setParams(p)` / `cr.params()` / `cr.mute()` / `cr.volume(v)` / `cr.toggle()` / `cr.unlock()` | params (timing changes apply to the next cue); sound |
| `cr.clear()` / `cr.restart()` / `cr.sounds()` / `cr.stats()` / `cr.destroy()` | drop all cues (restart, scene change); the sound log `[{kind, t}]`; counters |
| `GameDNA_CallResponse.lint(pattern, {bpm})` / `.timeline(pattern)` / `.simulate(spec)` / `.render(spec)` | data check (tells >= 1 beat, presses >= `minGapMs` apart, answers after the call); beat timeline; a headless scripted run (event table); an OfflineAudioContext render of it |

Params: `bpm` 120 (own clock), `beatsPerBar` 4, `perfect` 45 / `good` 100 ms (from the F-04 instance when given),
`lead` 1 (minimum tell lead in beats), `gap` `'data'` or beats (override every pattern's answer gap), `minGapMs` 150, `rest`
1 beat between cues, `align` `'beat'` / `'bar'`, `autoplay` false (answers every press perfectly itself: demos, `?auto=1`),
`volume` 0.6, `mute`, `sound` `'on'`, `strike` `'on'` (a quiet swish on each due beat), `style` `'auto'` (pixel when the view
is <= 270 px tall) / `'pixel'` / `'smooth'`, `scale` 0 (auto), `labels` `'on'`, `textScale` 1 (captions and rating words only: larger text on phones without wider plates), `latency` `'auto'`, `offset` 0.

The plates show the beat **as heard**: `cr.viewClock()` is the clock minus the audio output latency, and a press is judged at its event minus the same latency, so pressing when the ring closes is on time. Animate the caller and answerer with `cr.viewClock()` too.

Pattern data: `{call: [0, 1, 1.5], gap: 4, lead: 1, tell: 'raise' | 'lamp' | 'wink' | 'count', act: ['tap', 'tap', 'alt'],
sound: 'drum' | 'bell' | 'horn' | 'clap', label: 'THREE'}`. Built in: `single`, `double`, `triple`, `offbeat`, `feint` (last
press is `alt`), `swing`, `triplet`, `countin`.

## Integration (15 lines, generic)

```js
const cr = GameDNA_CallResponse.create({ beat /* F-04 instance, if the game has one */, view: { w: VIEW_W, h: VIEW_H },
  caller: () => ({ x: foe.screenX, y: foe.screenTop - 4 }), answerer: () => ({ x: hero.screenX, y: hero.screenTop - 4 }),
  uiRects: () => [/* HUD panels */],
  onCall: n => foe.playWindUp(),                                   // the caller's own animation, if it has one
  onResolve: s => { if (s.rating === 'miss') applyExistingHit(); else applyExistingBlock(); } });
function enemyAttackStarts() { cr.cue('triple', { who: foe.id }); }  // where the enemy's attack begins
function fixedStep(dt) {
  cr.update(dt);                                                   // every scene, also ?t= and autoplay loops
  if (enemyTurn && cr.pending()) return;                           // a turn-based game waits for the cue
}
// real-time game: one cue per caller, started where its existing attack starts; only that caller pauses its attack,
// the player, the autopilot and other enemies keep acting (never wait for cr.pending()); ?auto=1 within about 1.5x as long
onKeyDown(e => { if (e.key === 'z') { const r = cr.press(e); if (!r) heroAttacks(); } });   // null: the key is yours
// draw (after the world): cr.draw(ctx);   restart: cr.clear();   ?auto=1: create with params.autoplay = AUTO
```

## Self-check without a browser

- `create` runs once; `update` is reached in every scene where cues run, also in `?t=` and autopilot loops.
- `press` gets the real input event; a `null` return leaves the key's old action untouched.
- `onResolve` calls the game's EXISTING hit / block / dodge code with the game's own numbers; nothing else changes them.
- `caller` / `answerer` return canvas px (camera already applied), above the heads; the plates stay clear of `uiRects`.
- `?auto=1` uses `params.autoplay` (or presses `cr.due()` slots at their due time), so the run still ends.
- Real-time game: at most one cue per caller and only the caller pauses; `?auto=1` takes no more than about 1.5x as long.
- The module file is byte-identical to the one given.
