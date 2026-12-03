// Basket hint for F-06 rhythm-stage: how to wire the module into an UNKNOWN game, by role, and the starter's extension points.
// Never name a host's functions here. {{key}} = parameter value chosen for this combo.
// (Coordinator: identical to tools/basket/rhythm-stage.mjs.)
export default {
  stage: 'systems',
  does: 'Adds a one-button call-and-response rhythm stage: a caller plays a rhythm in one bar and the player answers it one bar later (tap, or hold and release for a heavy blow). Every cue has a visible tell a beat ahead (the caller raises the hammer; answer rings appear on a call / answer rail at the call), every press is judged through F-04 beat-judge at its event time, sounds land on the beat on the audio clock, misses never stop the song, and the results give one of three grades with a comment from the weakest part. Charts and cue types are data with a headless checker.',
  params: {
    perfect: 'create `params.perfect` (ms each side)', good: 'create `params.good`', lead: 'create `params.lead` (beats)',
    superb: '`grades[0].min` (the top grade)', strayCost: 'create `params.strayCost`'
  },
  steps: [
    ['Load order', 'Paste or load `beat-judge.js` (F-04) and, for a song, `chip-music.js` (F-03) before `rhythm-stage.js`, all unchanged. Create ONCE at startup: `music = GameDNA_ChipMusic.create({})`, `music.addSong(\'song\', <your F-03 song data>)`, `beat = GameDNA_BeatJudge.create({music})`.'],
    ['Where the rhythm scene starts',
      '`stage = GameDNA_RhythmStage.create({beat, music, chart: <your chart data>, cues: <extra cue types or {}>, grades: [{id: \'superb\', name, min: {{superb}}}, {id: \'ok\', name, min: 0.6}, {id: \'try\', name, min: 0}], params: {perfect: {{perfect}}, good: {{good}}, lead: {{lead}}, strayCost: {{strayCost}}}, onEvent: ev => <your sparks / reactions>})`; then `music.play(\'song\', {at: \'now\', restart: true}); stage.start();` and, under your autoplay flag, `stage.setAuto(\'perfect\')`.'],
    ['Your fixed step (every loop that steps the game, fast-forwards included)',
      '`music.update(stepMs); beat.update(stepMs); stage.update(stepMs);` in this order, every scene. Under a `?t=` fast-forward (or any loop that does not run in real time) create music and beat with `offline: true` so the clock is game time.'],
    ['Your input',
      'keydown of the action key (not repeats) -> keep the EVENT, then in the step `stage.press(event)`; keyup -> `stage.release(event)`; pointerdown / pointerup the same. Never call press for autoplay (setAuto does that through the same judge).'],
    ['Where the characters are drawn',
      '`const a = stage.actors()`: draw the caller from `a.caller.pose` (idle, raise = the visible tell, strike, pleased, dismayed; `charge` 0-1 during a held cue) and the player from `a.player.pose` (idle, raise while holding, strike, oops on a miss, cheer). Then the HUD: `stage.drawRail(ctx, {x, y, w, h: 64})` and `stage.drawPops(ctx, x, y)` near the player.'],
    ['Where the scene ends',
      'When `stage.phase() === \'done\'`: `stage.result()` -> `{grade, name, score, sections, worst, comment}`: show the grade, the comment and the per-part scores; leave or replay from there.']
  ],
  gotchas: [
    'Ratings are late or random -> press() got no event (or a new object): pass the ORIGINAL keydown / pointerdown event; F-04 judges its time stamp.',
    'The song or the clock freezes in `?t=` stills -> music and beat need `offline: true` in loops that do not run in real time (and in test harnesses with a fake page clock).',
    'Off-beats always rate MISS -> you used F-04 press() ratings; use the stage\'s `rate` events (it rates against the chart note).',
    'The player cannot see when to act -> draw the caller from actors() (the raise pose is the tell) and keep the rail on screen.',
    'A chart edit fails silently -> run `GameDNA_RhythmStage.check(chart)`: tells >= 1 beat, 150 ms between player actions, no call inside an answer.'
  ],
  checks: [
    'The caller raises the hammer a beat before each cue and the answer rings appear on the rail at her call; with autoplay every answer is PERFECT and the results say the top grade.',
    'Pressing at random gives MISS / strays and the bottom grade; the song never stops on a miss.',
    'Sounds land on the beat (calls ahead of time; an early press waits for its beat).'
  ],
  selfcheck: [
    'Trace one press: keydown -> kept event -> stage.press(ev) -> beat.press(ev) inside -> `rate` event -> the player\'s strike pose and pop.',
    '`GameDNA_RhythmStage.check(<your chart>).ok` is true.'
  ],
  // Starter basket (FORMAT v1.2): the documented extension points of starter/index.html (see starter/README.md).
  starter: {
    name: 'The Night Forge',
    modules: 'in the ADDONS SLOT `<script>` (pasted unchanged) or as `<script src>` tags right above it',
    register: 'push it onto `GAME.addons` in the ADDONS SLOT `<script>` of `index.html` (it runs before the game boots, so addons see the title, the song and every `?t=` frame) (hooks: `onEvent(ev, game)`, `onSongStart`, `onCount`, `onGo`, `onSection`, `onTell`, `onCall`, `onRate`, `onHitNote`, `onMiss`, `onStray`, `onPhrase`, `onSongEnd`, `onHit(hit, game)`, `onKey(key, game)`, `update(game, info)`, `draw(g, layer, game)` with layers `world | fx | hud | overlay`, `drawUI(g, game)`, `onWindow({id, open}, game)`, `onScene`, `onNewGame`, `onEnd`, `drawActor(g, id, footX, footY, drawFn, game)`). New cue types and parts go in the same slot: `GAME.addCue(id, {name, hits, hold, sound, color})`, `GAME.addSection({id, name, tip, swing, phrases})`; check with `GAME.check()`. **Positions:** anything placed on a smith or an anvil uses the live `GAME.anchor(\'master\' | \'apprentice\' | \'anvil-master\' | \'anvil-apprentice\')` (CSS px) and stays outside `GAME.uiRects()`',
    hit: '`onHit(hit, game)` runs on the frame a hammer blow lands on an anvil: `hit = {kind: \'strike\', target: \'anvil-master\' | \'anvil-apprentice\', from: \'master\' | \'apprentice\', x, y (the contact point on the anvil, CSS px), dir (1 = her blows travel right, -1 = his travel left), crit (a PERFECT answer), heavy (the release of a heavy blow), rating, cue, note, t}`; the master\'s calls and the player\'s PERFECT / GOOD answers send it (misses and strays do not). Read-only. Feedback helpers: `GAME.shake(px, frames)`, `GAME.flash(color, frames, alpha)` (visual only: a rhythm game has no hit-stop, never pause the stage)',
    draw: '`draw(g, layer, game)` with `layer === \'fx\'`: CSS px over the world (the canvas context is already scaled to CSS px), after the smiths, anvils and built-in sparks, before the rail, rating words and cards; `\'world\'`: world px (960 x 540, feet on y = 486) inside the world transform',
    rects: '`GAME.uiRects()` (CSS px: `rail`, `bar`, `banner` while shown, `pad` on phones, `title`, `results`) and `GAME.unitRects()` (the two smiths and the two anvils, each with its `id`)',
    field: '`GAME.fieldRect()` (the world area in CSS px: the whole canvas on wide screens, between the rail band and the strike pad on phones; it changes with the window: read it every frame, never keep a copy or hard-code it)',
    actor: '`drawActor(g, id, footX, footY, drawFn, game)` runs for each smith\'s sprite (`id` \'master\' | \'apprentice\') inside the world transform (world px, feet on y = 486), after its ground shadow: the first addon that calls `drawFn()` once (inside its own transform) and returns true has drawn it; return false to let the starter draw it',
    anchor: '`GAME.anchor(\'master\' | \'apprentice\' | \'anvil-master\' | \'anvil-apprentice\')` -> `{x, y, cy, top, left, w, h, footY, world}` in CSS px',
    clock: '`update(game, info)` runs every 60 Hz frame of every scene; `info.dt` is 16.67 ms. The stage clock is `GAME.stage.clock()` (the F-04 / F-03 music clock); animate on the beat with `GAME.stage.beatOf() % 1`. Never stop or slow the stage',
    reset: '`onSongStart(ev, game)` (a song starts) or `onNewGame(game)`',
    builtins: { sparks: 'set `GAME.flags.builtinSparks = false` (the starter\'s own anvil sparks and flares; the hot bar glow stays)', pops: 'set `GAME.flags.builtinPops = false` (the PERFECT / GOOD / MISS words)', bob: 'set `GAME.flags.builtinBob = false` (the smiths\' small breath on the beat)', banner: 'set `GAME.flags.builtinBanner = false` (the PART n banner)', results: 'set `GAME.flags.builtinResults = false` (the built-in results card; the results scene, its keys and timing stay)' },
    keep: '`?auto=1` (and `&automode=`), `?t=<ms>&freeze=1`, `?clock=game`, `?section=`, `?perfect=`, `?good=`, `?lead=`, `?superb=`, keys Z / Space / J (strike, hold), Enter, X / Esc, C (calibration), M, P, taps and holds on the canvas, `GAME.held`; the starter judges strikes through `GAME.stage.press(ev)` with the original event',
    traceFrom: 'the event site (`onEvent` of an autoplay song: her first `call` in part 1, your first `rate` one bar later, a heavy blow\'s `call` release in part 4, the `end` event with the grade)',
    autoCheck: '`?auto=1` still plays the song to the results card with the top grade (about 82 s for the 4 shipped parts; about 18 s more per added 8-bar part)'
  },
  offers: {
    'hit-site': 'Every hammer blow that lands goes through `onHit(hit)` on its frame: `{target: \'anvil-master\' | \'anvil-apprentice\', x, y (CSS px), dir, crit (PERFECT), heavy, rating}`.',
    'beat': 'The stage clock and beat phase: `stage.clock()`, `stage.beatOf()`, `stage.beatMs()`, and F-04 `beat.phase()`; `tell` events one beat before each call.',
    'ui-rects': '`GAME.uiRects()` lists the rail, the bottom bar, the banner, the phone pad and the cards; `GAME.fieldRect()` is the world area.',
    'anchor': '`GAME.anchor(id)` for the two smiths and the two anvils, CSS px.',
    'battle-start': 'A song starts with a `start` event (`onEvent`), each part with `section`.'
  }
};
