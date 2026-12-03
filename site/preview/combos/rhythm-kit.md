# Add Call-and-response cues, beat judge, Rhythm grade & barely feedback and Beat-synced animation to The Night Forge starter

`index.html` is a complete game built on the One-button rhythm stage element; build on it. `index.README.md` documents its extension points. Add:

- `call-response.js` (one global, `GameDNA_CallResponse`), API in `call-response.README.md`
- `beat-judge.js` (one global, `GameDNA_BeatJudge`), API in `beat-judge.README.md`
- `rhythm-grade.js` (one global, `GameDNA_RhythmGrade`), API in `rhythm-grade.README.md`
- `beat-pose.js` (one global, `GameDNA_BeatPose`), API in `beat-pose.README.md`

## Rules

1. **Modules verbatim:** load each addon module in the ADDONS SLOT `<script>` (pasted unchanged) or as `<script src>` tags right above it. Never edit a module or the starter's own systems; add code only through the extension points.
2. **Register each addon** as one object: push it onto `GAME.addons` in the ADDONS SLOT `<script>` of `index.html` (it runs before the game boots, so addons see the title, the song and every `?t=` frame) (hooks: `onEvent(ev, game)`, `onSongStart`, `onCount`, `onGo`, `onSection`, `onTell`, `onCall`, `onRate`, `onHitNote`, `onMiss`, `onStray`, `onPhrase`, `onSongEnd`, `onHit(hit, game)`, `onKey(key, game)`, `update(game, info)`, `draw(g, layer, game)` with layers `world | fx | hud | overlay`, `drawUI(g, game)`, `onWindow({id, open}, game)`, `onScene`, `onNewGame`, `onEnd`, `drawActor(g, id, footX, footY, drawFn, game)`). New cue types and parts go in the same slot: `GAME.addCue(id, {name, hits, hold, sound, color})`, `GAME.addSection({id, name, tip, swing, phrases})`; check with `GAME.check()`. **Positions:** anything placed on a smith or an anvil uses the live `GAME.anchor('master' | 'apprentice' | 'anvil-master' | 'anvil-apprentice')` (CSS px) and stays outside `GAME.uiRects()`.
3. **Turn off the starter's built-in equivalent** of each addon: set `GAME.flags.builtinPops = false` (the PERFECT / GOOD / MISS words); set `GAME.flags.builtinBob = false` (the smiths' small breath on the beat); otherwise both draw.
4. **Keep everything working:** `?auto=1` (and `&automode=`), `?t=<ms>&freeze=1`, `?clock=game`, `?section=`, `?perfect=`, `?good=`, `?lead=`, `?superb=`, keys Z / Space / J (strike, hold), Enter, X / Esc, C (calibration), M, P, taps and holds on the canvas, `GAME.held`; the starter judges strikes through `GAME.stage.press(ev)` with the original event. Addons advance only in the `update` hook (never on real time), so `?t=` fast-forward shows them; consume no game key.
5. Keep the native resolution and integer scaling; anything new you draw or name is original (no real game, character, place or brand names).

## Call-and-response cues

A cue engine for rhythm moments: a caller shows a rhythm on the beat and the player repeats it a set number of beats later. Every cue reads with the sound off: a tell icon (raised fist, lantern, eye or a 3-2-1 count) at least one beat before the first call note, a lamp per call note on its beat, and an answer socket with a sweeping ring for every press that is due, filled with Perfect, Good or Miss. Sounds are scheduled on the beat on the audio clock, presses are judged at the key event, and a press with nothing due is left to the game. Patterns are plain data with a headless checker; the game keeps its own damage and only learns when a cue shows and when each press is due.

**Parameters:** `patterns` = single,double,triple,offbeat, `bpm` = 120, `gap` = data, `good` = 100, `align` = beat, `style` = auto, `labels` = on.

**Wiring** (one addon object):

1. *Create:* The stage already IS the call and the answer, so here Call-and-response cues only shows the master's phrase on two plates over the smiths (a tell icon, a lamp per call blow over her head, a socket per answer over his), judged with the same Beat judge windows. It adds no cue, no rule and no timing: `patterns` is not used. In `onSongStart` (one instance per song, like the starter's stage): `cr = GameDNA_CallResponse.create({beat: GAME.beat, view: {w: GAME.view().w, h: GAME.view().h}, params: {gap: 'data', good: 100, align: 'beat', rest: 0, style: 'auto', labels: 'on', sound: 'off', strike: 'off', autoplay: GAME.autoplay.on}, caller: () => { const a = GAME.anchor('master'); return {x: a.x, y: a.top - 4}; }, answerer: () => { const a = GAME.anchor('apprentice'); return {x: a.x, y: a.top - 4}; }, uiRects: () => GAME.uiRects() (plus the rhythm-grade pops `grade.lastDrawn()` when that addon is there), avoid: () => GAME.unitRects(), onResolve: s => {} /* the stage already scores every answer */})` (sounds off: the starter plays the anvils).
2. *Cues:* Mirror every second phrase (`phrase` index 0, 2, 4, ...: one cue runs until its answers end, so the next phrase cannot share it). Read `GAME.stage.timeline()` once per song; for such a phrase take its rows with `role === 'call'` and `kind === 'press'` (beats `b`, sorted) and its first answer press (beat `a0`). With `B = Math.floor(b[0])` (cue tells start on whole beats), in `update`, once `GAME.stage.beatOf() >= B - 1.5` and before `B - 1`, call once: `cr.cue({id: 'phrase', call: b.map(x => x - b[0]), gap: a0 - b[0], lead: 1 + b[0] - B, tell: 'raise', act: 'tap', label: 'HER CALL'})`. Its tell then lands with her raise (half a beat earlier when her first blow is an off-beat), its lamps on her blows, its sockets on your answers (swing and triplets included; a heavy blow is one socket for its press).
3. *Answers:* In `onKey(key)`: when `key.act && key.down && cr`, `cr.press(key.ev)` with the ORIGINAL event; ignore the result and return false (the stage judges the same press: never consume a strike).
4. *Clock:* `update(game, info)` runs every 60 Hz frame of every scene; `info.dt` is 16.67 ms. The stage clock is `GAME.stage.clock()` (the Beat judge / Chip music music clock); animate on the beat with `GAME.stage.beatOf() % 1`. Never stop or slow the stage. In `update(game, info)`: `if (cr) { cr.setParams({autoplay: game.autoplay.on}); cr.update(info.dt); }`
5. *Draw:* when `layer === 'hud'` and the scene is `play`: `cr.draw(g)` (CSS px, after the rail)
6. *Reset:* `onSongStart(ev, game)` (a song starts) or `onNewGame(game)`: the new instance; on the title (`onWindow({id: 'title', open: true})`) `cr.clear()`

**Common mistakes:**

- Plates far from the characters -> `caller` / `answerer` must be canvas px above the heads (the starter's anchors already are).
- A cue never shows in `?t=&freeze=1` stills -> `cr.update` advanced on real time; call it only in `update`.
- Lamps one beat after her blows -> the cue was issued after her raise (the tell starts on the NEXT grid beat); issue it in `[B - 1.5, B - 1)`.

## Beat judge

A beat clock and an input judge for rhythm actions: every press the game accepts is rated Perfect, Good or Miss against the nearest beat, measured at the moment of the key or tap event (never the frame that handles it), minus audio output latency and the player's calibration offset. Beats follow Chip music chip-music tracks when present (tempo, switches, no beats during a pausing jingle, back on the beat), otherwise its own beat clock with a woodblock click track. A beat track shows markers sliding to a judge ring with the windows, EARLY / LATE and the combo; a calibration window measures the player's offset from 8 taps. The game decides what a rating does.

**Parameters:** `bpm` = 120, `perfect` = 45, `good` = 100, `perfectMult` = 1.5, `missMult` = 0.5, `expect` = false, `calibrateKey` = C.

**Wiring** (one addon object):

1. *In this starter:* Already there: the starter loads `beat-judge.js` and creates the one Beat judge instance as `GAME.beat`; every strike goes through it inside `GAME.stage.press(ev)`, and C opens its calibration. Do not load it again, create a second instance or call `press()` yourself; give `GAME.beat` to the other addons as their beat source and judge.

## Rhythm grade & barely feedback

A grading layer on top of the beat judge: a fourth tier, Barely, at the outer edge of the Good window; a sound for every tier scheduled on the beat it answered (a late press sounds at its press) and a small animation for every tier above the player (Perfect bursts, Good settles, Barely teeters with a sweat drop, Miss drops with a puff); and when the song or level ends, a results card with three grades, a bar per section and one comment picked from the worst section and what cost it the most. Optional perfect challenge (the first miss ends the run) and one hidden skill-star beat. Grades, weights, the barely edge and the comment rules are plain data with a checker.

**Parameters:** `barely` = 0.7, `superb` = 0.85, `ok` = 0.6, `challenge` = false, `hint` = Z: CONTINUE.

**Wiring** (one addon object):

1. *Create:* Once, the first time `GAME.beat` exists (it is made at boot, after the ADDONS SLOT: create in `update` or `onSongStart` when `!grade`): `grade = GameDNA_RhythmGrade.create({judge: GAME.beat, rules: {barely: 0.7, grades: [{id: 'superb', label: 'SUPERB', min: 0.85}, {id: 'ok', label: 'OK', min: 0.6}, {id: 'retry', label: 'TRY AGAIN', min: 0}]}, params: {challenge: false, title: 'NIGHT RESULTS', hint: 'Z: CONTINUE'}, view: () => ({x: 0, y: 0, w: GAME.view().w, h: GAME.view().h}), anchor: () => { const a = GAME.anchor('apprentice'); return {x: a.x, y: a.top - 4}; }, uiRects: () => GAME.uiRects() (plus the call-response plates `cr.lastDrawn()` when that addon is there), units: () => GAME.unitRects()})`.
2. *Ratings:* The stage rates every answer against its chart note (Beat judge alone would rate off-beats against the nearest beat): in `onRate(ev, game)`, only when `!game.autoplay.on`: if `ev.how === 'none'` (nobody pressed) `grade.miss({beat: {t: ev.due, bar: Math.floor(ev.beat / 4), beat: ev.beat % 4}})`, else `grade.rate({rating: ev.rating, delta: ev.delta, early: ev.delta < 0, late: ev.delta > 0, t: ev.due + (ev.delta || 0), beat: {t: ev.due, bar: Math.floor(ev.beat / 4), beat: ev.beat % 4}})`. Nothing else calls `rate`.
3. *Parts and the end:* `onSection(ev)`: `grade.section(ev.name)`; `onSongEnd(ev)`: `if (!grade.cardOpen()) grade.finish();` (a song with no rated press opens nothing).
4. *Clock:* `update(game, info)` runs every 60 Hz frame of every scene; `info.dt` is 16.67 ms. The stage clock is `GAME.stage.clock()` (the Beat judge / Chip music music clock); animate on the beat with `GAME.stage.beatOf() % 1`. Never stop or slow the stage. In `update(game, info)`: `grade.update(info.dt); game.flags.builtinResults = !grade.cardOpen();` (the starter's results card hides while this card is open; an autoplay song opens no card and keeps the starter's; the results scene, its keys and timing stay).
5. *Draw:* when `layer === 'overlay'`: `grade.draw(g, {bounds: {x: 0, y: 0, w: GAME.view().w, h: GAME.view().h}})` (its card replaces the starter's results card: see Clock)
6. *Reset:* `onSongStart(ev, game)` (a song starts) or `onNewGame(game)`: `grade.reset()`; on the title (`onWindow({id: 'title', open: true})`) `grade.close()`

**Common mistakes:**

- A card appears after an autoplay run, or `?auto=1` ends differently -> autoplay ratings reached `rate`; only the player's own presses may.
- Pops jump between `?t=` stills and play -> `grade.update()` is missing from a scene.
- Every off-beat strike reads MISS -> `rate` got Beat judge's own `press()` result; use the stage's `rate` events.

## Beat-synced animation

Every character and prop the game already draws moves on the beat: a rise and a lean back just before each beat (the tell), a squash right on it (deeper on the bar's first beat), then a bounce, sway, hop, float or glow, an accent when the player lands a beat and a stumble when they miss one. It reads only the beat phase (from the game's chip music or beat judge, or its own tempo clock with a soft woodblock tick scheduled on the audio clock) and transforms each sprite about its feet, so hit boxes and rules never change; games with frames get pose names (rest, ready, hit, stumble) to pick them. With the sound off you can still see the beat. Groove styles are plain data with a headless checker.

**Parameters:** `bpm` = 112, `amount` = 1, `squash` = 0.1, `stretch` = 0.05, `lean` = 0.08, `ant` = 0.28, `decay` = 0.2, `accent` = 1.4, `hop` = 0.05, `sway` = 0.1, `heroStyle` = bounce, `enemyStyle` = hop, `propStyle` = pulse, `sound` = auto, `reduced` = system, `snap` = auto.

**Wiring** (one addon object):

1. *Create:* Once, the first time `GAME.beat` exists (create in `update` or `onSongStart` when `!bp`): `bp = GameDNA_BeatPose.create({source: GAME.beat, params: {amount: 1, squash: 0.1, stretch: 0.05, lean: 0.08, ant: 0.28, decay: 0.2, hop: 0.05, sway: 0.1, sound: 'auto', reduced: 'system', snap: 'auto'}})`; `bp.attach('apprentice', {style: 'bounce', w: GAME.anchor('apprentice').world.w, h: GAME.anchor('apprentice').world.h, dir: -1})`, `bp.attach('master', {style: 'hop', w: GAME.anchor('master').world.w, h: GAME.anchor('master').world.h, dir: 1})` (both on the beat: no offset). The anvils stay still (the hammer lands on them).
2. *Sprites:* `drawActor(g, id, footX, footY, drawFn, game)` runs for each smith's sprite (`id` 'master' | 'apprentice') inside the world transform (world px, feet on y = 486), after its ground shadow: the first addon that calls `drawFn()` once (inside its own transform) and returns true has drawn it; return false to let the starter draw it. In the addon: `drawActor(g, id, footX, footY, drawFn) { if (!bp) return false; bp.wrap(g, id, footX, footY, drawFn); return true; }`
3. *Events:* Where the starter already decides them: `onRate(ev)`: `ev.rating === 'miss' ? bp.miss('apprentice', 1) : bp.rate('apprentice', ev.rating)`; `onCall(ev)`: `bp.accent('master', 0.6)`.
4. *Clock:* `update(game, info)` runs every 60 Hz frame of every scene; `info.dt` is 16.67 ms. The stage clock is `GAME.stage.clock()` (the Beat judge / Chip music music clock); animate on the beat with `GAME.stage.beatOf() % 1`. Never stop or slow the stage. In `update(game, info)`: `if (bp) bp.update(info.dt)` as the last line.
5. *Reset:* `onSongStart(ev, game)` (a song starts) or `onNewGame(game)`: `bp.clear()`

**Common mistakes:**

- The HUD, shadows or bars bounce with the beat -> they were drawn inside `wrap`; wrap the sprite only.
- Stills from `?t=&freeze=1` differ from play -> `bp.update` ran outside `update`.
- Never add sounds, rules or input handling to make the beat audible.

## Checks

- [Call-and-response cues] Over her head a tell and a lamp per blow appear with her raise and blows; over his head the sockets fill on the same beats and with the same rating as the rail (every second phrase); the rail, the strikes and `?auto=1` are unchanged.
- [Beat judge] Every strike is judged once, by the one beat-judge instance (no second beat track, no second calibration window).
- [Rhythm grade & barely feedback] On the beat a strike pops PERFECT above the player; slightly off GOOD; at the edge BARELY (teetering word, sweat drop); far off or unanswered MISS; a different sound for each.
- [Rhythm grade & barely feedback] At the end of a played song the card counts up, lands a grade and names the worst part in its comment; `?auto=1` ends exactly as before with no card.
- [Beat-synced animation] Both smiths rise just before each beat and dip on it (deeper on the first of the bar) when they are idle between blows; the apprentice stumbles on a miss; their feet stay on the floor, the shadows, rail and HUD stay still; they groove to the title music too; do not fade or gate `amount`.
- `?auto=1` still plays the song to the results card with the top grade (about 82 s for the 4 shipped parts; about 18 s more per added 8-bar part), with the addons working on every relevant event; `?t=<ms>&freeze=1` shows them mid-game; no built-in duplicates; no console errors.

## Self-check without a browser

- Each module file is byte-identical to the one given: `call-response.js` sha256 `ec999934d672a429...`, `beat-judge.js` sha256 `dfa3ca915e0070df...`, `rhythm-grade.js` sha256 `3f76800d0e759c80...`, `beat-pose.js` sha256 `d351f1e85a2c875d...`.
- `node --check` your addon script (copy an inline script to a temp .js). Outside the registration slot, the starter is unchanged (diff it).
- [Call-and-response cues] Walk phrase 1 (`tap@1 tap@3` after a one-bar count-in at 104 bpm): b = [4, 6], B = 4, a0 = 8, cue issued at beat 2.5, tell 3, lamps 4 and 6, sockets 8 and 10; an off-beat start (b = [52.5, 54]): B = 52, lead 1.5, call [0, 1.5], tell 51, sockets 56.5 and 58.
- [Rhythm grade & barely feedback] Walk one press: the stage's `rate` with rating good, delta +80 (Good window 100 ms) -> `grade.rate` -> BARELY; +40 -> GOOD; a `how: none` miss -> `grade.miss`.
- [Beat-synced animation] Trace one frame: `drawChar` -> `drawActor(g, 'apprentice', x, 486, drawFn)` -> `bp.wrap` -> `drawFn()` once; the shadow was drawn before it, outside the wrap.
- Trace one autoplay event from the event site (`onEvent` of an autoplay song: her first `call` in part 1, your first `rate` one bar later, a heavy blow's `call` release in part 4, the `end` event with the grade) through your addon hooks to the draw, and say which hooks you added.
