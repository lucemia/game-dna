# F-06 starter: The Night Forge (one-button rhythm stage)

`index.html` is a complete single-file rhythm game on `GameDNA_RhythmStage` (`../module/README.md`). In a village forge at
night the master smith hammers a rhythm on her anvil (her CALL); the apprentice - the player - strikes the same rhythm on
his own anvil one bar later (the ANSWER). One key: Z / Space / a tap strikes; holding it through her glowing hammer and
letting go on her beat is a heavy blow. Four parts (warm-up, off-beats, swing and triplets, heavy blows) in one song that
never stops: a miss makes the apprentice hop and shake his stung hand, the master rolls her eyes, the music goes on. The
results card shows a grade (Superb! / Not bad / Try again), the sword the night produced, a comment picked from the weakest
part and a score per part. Art: five images generated for this element (painted characters, backdrop, anvils, swords,
see `../element.md` "Art"), the rail, sparks and UI drawn in code; English UI.

It is the system element of a basket. Build your game from this file and plug addons and new content into the extension
points below rather than editing the game script.

## Run

| URL / key | Effect |
|---|---|
| `?auto=1` | the autoplayer plays the song perfectly (results at about 82 s), the title again 9 s later; `&automode=late` (all GOOD), `random` (mashing: Try again), `beat1` (presses only on beat 1: Try again) |
| `?t=<ms>&freeze=1` | fast-forward the deterministic 60 Hz simulation (autoplay on unless `&auto=0`), draw one frame; `<html data-state>` holds the state, `window.__frozen` is true |
| `?clock=game` | silent, the stage clock is game time (test harnesses with a fake page clock set `window.RS_GAME_CLOCK = true` instead) |
| `?section=<id or 1-4>`, `?perfect=`, `?good=` (ms each side), `?lead=` (beats), `?superb=` (0-1) | play one part (a shipped id or one added with `GAME.addSection`: the filter runs in `boot()`, after the ADDONS SLOT); judging windows; the caller's tell; the top grade's bar |
| Z / Space / J, tap / hold anywhere on the canvas | strike (hold for a heavy blow); on the title and results: start |
| C (title) | the F-04 calibration window (8 taps; the offset is kept for judging) |
| X / Esc | back to the title | 
| M | sound on / off (the small speaker badge in the corner too) |
| P | autoplay on / off (any strike key takes over) |

## Structure

Six `<script>` blocks, in order:

1. `art/forge-art.js`: the painted art as data URIs (`window.GameDNA_ForgeArt`: two characters x five poses, the backdrop,
   two anvils, three swords; made by `../src/make-art.py`).
2. `beat-judge.js` (F-04) and `chip-music.js` (F-03): the required modules, byte for byte.
3. `GameDNA_RhythmStage`: `module/rhythm-stage.js`, verbatim.
4. The game. It defines `window.GAME` and boots on `DOMContentLoaded` (after the art has decoded). `CHART` and `SONG`
   (section 1) are `charts/night-shift.json` and `charts/night-shift.song.json` of the element, inlined.
5. **ADDONS SLOT**: an empty, marked block where addons and new content go.

The game script has numbered sections (search for the `=== n.` banners):

| # | Section | What is there |
|---|---|---|
| 1 | Config and content | URL flags, `CHART` (sections of phrases), `SONG` (the F-03 backing loop), `CUES` (extra cue types, empty), `GRADES`, `PARAMS` |
| 2 | Game object | `game` (= `window.GAME`): the public surface and extension points |
| 3 | Stage instance, event site | `makeAudio()` (F-03 music, F-04 beat), `makeStage()` (one `GameDNA_RhythmStage.create(...)` per song), `eventSite(ev)` |
| 4 | Scenes | title -> play -> results -> title; `newSong()`, `sceneAuto()`, `endSong()` |
| 5 | Main tick | `tick()`: input chain -> scene autoplay -> `music.update`, `beat.update`, `stage.update` -> built-in effects -> addons' `update` |
| 6 | Drawing | `render()`: world (backdrop, hearth glow, embers, anvils, the two smiths from `stage.actors()`, sparks; then `draw(g, 'world')`) -> `draw(g, 'fx')` -> HUD (the rail, rating pops, part banner, the phone strike pad, the bottom bar) -> `draw(g, 'hud')` -> title / results cards -> `draw(g, 'overlay')` -> `drawUI(g)` |
| 7 | Input | the action key down and up (kept with their events: judged at the event time), taps and holds, menus |
| 8 | Boot | `boot()` after the ADDONS SLOT (waits for `GAME.holdBoot()` releases): `?t` fast-forward or the main loop; `GAME.step(n)`, `GAME.render()`, `GAME.press(key)`; `window.__state()` |

## Extension points

**Where addons and content go: the ADDONS SLOT.** Paste each addon's module and its `GAME.addons.push(...)`, and every
`GAME.addCue / addSection`, into the marked `<script>` block (or put `<script src>` tags right above it). The slot runs
after `window.GAME` exists and **before the game boots**, so addons and content are there for the title, the song and every
`?t=&freeze=1` frame.

```js
GAME.addons.push({
  name: 'my-addon',
  onEvent(ev, game) {},            // every stage event (see 1), read-only
  onSongStart(ev, game) {}, onCount(ev, game) {}, onGo(ev, game) {}, onSection(ev, game) {}, onTell(ev, game) {}, onCall(ev, game) {},
  onRate(ev, game) {}, onHitNote(ev, game) {}, onMiss(ev, game) {}, onStray(ev, game) {}, onPhrase(ev, game) {}, onSongEnd(ev, game) {},
  onHit(hit, game) {},             // the impact site: a hammer blow lands on an anvil (see 2)
  onKey(key, game) { return false; },   // {act: true, down, ev} (the strike key or a tap) | 'ok' | 'back' | 'auto' | 'calib'; true consumes it
  update(game, info) {},           // every 60 Hz frame, every scene; info = {dt, frozen}
  draw(g, layer, game) {},         // 'world' (world px, 960 x 540, feet on y = 486) | 'fx' (CSS px, over the world) | 'hud' (after the built-in HUD) | 'overlay' (last)
  drawUI(g, game) {},              // top UI hook (CSS px), the end of every render path
  onWindow(w, game) {},            // {id, open}: 'title' | 'play' | 'results'
  onScene(scene, game) {}, onNewGame(game) {}, onEnd(result, game) {},
  drawActor(g, id, footX, footY, drawFn, game) { return false; }   // a smith's sprite (see 9): call drawFn() once and return true to wrap it
});
```

1. **Event site.** Every stage event passes `eventSite` (section 3): built-in feedback, `onEvent`, then the named hook.
   Events (module README "Events"): `start`, `count {n, of}`, `go`, `section {id, name, index}`, `tell {group, cue, due}`
   (the master raises her hammer: one beat before her cue), `call {id, cue, action, phrase, section}` (her blow lands),
   `rate {note, cue, action, rating, delta, section, due}` and `hit` / `miss {how}` (your answer), `stray` (a strike with no
   note in reach), `phrase {phrase, ok}`, `end {grade, name, score, worst, comment, totals}`. Every event has `t` (stage clock
   ms) and `scene`. Read-only.
2. **The impact site: `onHit(hit)`** on the frame a blow lands: `{kind: 'strike', target: 'anvil-master' | 'anvil-apprentice',
   from: 'master' | 'apprentice', x, y (the contact point on the anvil, CSS px), dir (1 her blows go right, -1 his go left),
   crit (a PERFECT answer), heavy (a heavy blow's release), rating, cue, note, t}`. Her calls and your PERFECT / GOOD answers
   send it; misses and strays do not. A heavy blow sends it on the release, not on the press. Turn off the built-in sparks
   with `GAME.flags.builtinSparks = false` when an impact addon draws its own (sparks and flares, the heavy release flare
   included; `builtinPops`, `builtinBob`, `builtinBanner` turn off the rating words, the beat breath of the smiths and the
   part banner; `builtinResults = false` hides the built-in results card so an add-on card can replace it: the results
   scene, its keys and its timing stay).
3. **UI rects: `GAME.uiRects()`** `[{name, x, y, w, h}]` in CSS px, valid every frame and under `?t=` fast-forward: `rail`,
   `bar` (bottom bar), `banner` while a part banner shows, `pad` (phones, under the world), `title`, `results` (while the built-in card shows).
   `GAME.fieldRect()` is the world area. `GAME.unitRects()` = the two smiths and the two anvils, each with its `id`. Keep clear of them.
4. **Positions.** `GAME.anchor('master' | 'apprentice' | 'anvil-master' | 'anvil-apprentice')` -> `{x, y, cy, top, left, w, h,
   footY, world}` in CSS px; `GAME.worldToScreen(x, y)`, `GAME.view()` = `{w, h, world: {x, y, w, h, scale}, stack}` (stack =
   the phone layout: the rail above the world, the strike pad below it).
5. **Input chain.** Strikes `{act: true, down: true|false, ev}` and named keys are queued; each tick every one goes to the
   addons' `onKey` in order; the first that returns `true` consumes it. A strike reaches `GAME.stage.press(ev)` /
   `release(ev)` with the ORIGINAL event (judged at its time stamp through F-04). Never consume strikes you do not need.
6. **Autoplay.** `GAME.autoplay = {on, mode}` (`?auto=1`, P). The stage's autoplayer presses through the same judge path
   (`stage.setAuto(mode)`); a strike from the player switches it off.
7. **Clock.** One clock: `GAME.stage.clock()` (the F-04 beat clock = the F-03 music clock; the audio clock once sound runs).
   Animate on the beat with `GAME.stage.beatOf()` (beats from the song start; `% 1` = phase) or `GAME.beat.phase()`.
   There is no pause and no hit-stop in a rhythm game: the song never stops. `GAME.shake(px, frames)` and
   `GAME.flash(color, frames, alpha)` are visual only. `GAME.clock.frame` counts ticks.
8. **Content**, in the ADDONS SLOT (both are data; the stage reads them when a song starts):
   - `GAME.addCue(id, {name, hits: [beat offsets], hold: beats (optional), sound: 'clang' | 'tink' | 'heavy' | function (ctx, out, at, info), color: '#rrggbb'})`:
     a cue type the chart can use as `id@position`. Offsets of `0.5` are swung in a swing section. Two player actions must
     stay at least 150 ms apart (`params.minGap`) and the master must have finished her previous cue when the tell (one beat
     before the cue) starts.
   - `GAME.addSection({id, name, tip, swing, phrases: ['cue@pos cue@pos', ...]})`: a part after the shipped ones (4 phrases =
     8 bars: each phrase is her call bar, then your answer bar). `tip` is the results comment when this part is the weakest.
   - Check them: `GAME.check()` -> `{ok, problems, stats}` (`GameDNA_RhythmStage.check` on the whole chart: tells >= 1 beat,
     gaps, overlaps, unknown cues). The tables are readable as `GAME.chart`, `GAME.cues`, `GAME.grades`, `GAME.params`;
     `GAME.shipped` lists the cue types and section ids this file ships with.

9. **Sprites: `drawActor(g, id, footX, footY, drawFn, game)`** runs for each smith's sprite (`id` 'master' | 'apprentice')
   inside the world transform (world px, feet on y = 486), after its ground shadow. The first addon that calls `drawFn()`
   once (inside its own transform, e.g. an E-21 beat pose about the feet) and returns `true` has drawn it; otherwise the
   starter draws it. Wrap the sprite only; turn off the starter's beat breath with `GAME.flags.builtinBob = false`.

`GAME.stage` (the module instance of the song in play), `GAME.beat` (F-04), `GAME.music` (F-03), `GAME.scene`,
`GAME.results` (grades so far), `GAME.lastEnd` and `GAME.state()` are readable.

## Adding a new cue type and an 8-bar part that uses it

```js
GAME.addCue('roll', { name: 'Drum roll', hits: [0, 0.5, 1, 1.5], sound: 'tink', color: '#b9f27a' });   // four even blows over two beats
GAME.addSection({ id: 'rolls', name: 'Rolls', tip: 'A roll is four even blows over two beats: count "one-and-two-and".',
  phrases: ['roll@1 tap@4', 'tap@1 roll@2', 'roll@1 double@4', 'double@1 roll@3'] });
```

Rolls is part 5 (8 bars after the heavy blows): her rolls show as four green dots on the rail, the autoplayer answers them,
and `GAME.check().ok` stays true (the smallest gap is the shipped triplet's 192 ms).
