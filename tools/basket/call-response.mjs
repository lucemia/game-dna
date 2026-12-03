// Basket hint for F-07 call-response: how to wire the module into an UNKNOWN game, by role.
// (The coordinator copies this file to tools/basket/call-response.mjs.)
// The module never changes the game's numbers: it times cues and rates answers; the game resolves each answer itself.
export default {
  stage: 'ui',
  does: 'Call-and-response rhythm cues: a caller shows a rhythm on the beat (a tell icon at least one beat early, a lamp and a sound per note) and the player repeats it a few beats later (answer gap: {{gap}}); each answer socket fills Perfect / Good / Miss. Patterns are plain data. The game resolves every answer beat with its own hit, block or dodge rule.',
  params: {
    patterns: 'the ids passed to `cr.cue()` in turn (`all` = single, double, triple, offbeat, feint, swing, triplet, countin)',
    bpm: 'create `params.bpm` (ignored when an F-04 instance is passed as `beat`)', gap: 'create `params.gap`', good: 'create `params.good`',
    align: 'create `params.align`', style: 'create `params.style` (keep `auto`)', labels: 'create `params.labels`'
  },
  steps: [
    ['Once, after the canvas exists (a variable declared before the first step)',
      '`cr = GameDNA_CallResponse.create({beat: <the F-04 instance if any>, view: {w: VIEW_W, h: VIEW_H}, params: {bpm: {{bpm}}, gap: \'{{gap}}\', good: {{good}}, align: \'{{align}}\', style: \'{{style}}\', labels: \'{{labels}}\', autoplay: <the ?auto=1 flag>}, caller: () => <the calling character: {x, y} canvas px above its head, camera applied>, answerer: () => <the player character, same>, uiRects: () => [<HUD rects>], avoid: () => [<character boxes, canvas px>], onResolve: slot => <slot.rating === \'miss\' ? the attack\'s existing hit (its number split over the answers) : the game\'s existing block / guard / dodge>})`.'],
    ['Where the calling character\'s attack starts', '`cr.cue(<next id of {{patterns}}>, {who: <id>})`; that attack now resolves per answer in `onResolve` (keep its code for the other paths). Real-time game: start a cue only when an enemy\'s existing attack starts (wind-up or contact), at most one cue per caller; only that caller pauses its own attack while its cue runs. The player, the autopilot and other enemies keep moving and attacking during a cue (never make the autopilot wait for `cr.pending()`); `?auto=1` should take no more than about 1.5x as long as before.'],
    ['The fixed step (also reached by ?t= fast-forward and ?auto=1)', '`cr.update(STEP_MS);` in every scene. Turn-based: keep the caller\'s turn open while `cr.pending()`, then continue as before.'],
    ['Answer key / tap handler', '`const r = cr.press(event);` (`cr.press(event, \'alt\')` for a second action); `null` = nothing due: the key keeps its old action.'],
    ['Draw, after the world, with the HUD transform', '`cr.draw(ctx)`'],
    ['New game / restart / end screens', '`cr.clear()`.']
  ],
  gotchas: [
    'Plates far from the characters -> `caller` / `answerer` in world px; they need canvas px (camera applied).',
    'A cue never ends in a turn-based game -> `cr.update` is not reached in that phase; call it in every scene.',
    'Damage numbers changed -> `onResolve` must call the attack\'s existing hit with its existing number (split over the answers).',
    'The answer key stops working outside cues -> use the old action when `cr.press()` returns null.',
    '`?auto=1` stalls -> pass `params.autoplay: true` when the game autoplays (the module answers itself).',
    '`?auto=1` takes several times longer (real-time game) -> the autopilot or every enemy waits for `cr.pending()`; keep them running, pause only the caller.'
  ],
  checks: [
    'An enemy attack shows a tell icon, lamps on the beat, then answer sockets with sweeping rings over the player; pressing on each beat fills them and the game\'s block happens; no press: MISS and the game\'s own hit.',
    'Keys work as before outside a cue; `?auto=1` still ends; `?t=<ms>&freeze=1` is deterministic.'
  ],
  selfcheck: [
    '`cr.update` is in the ONE fixed step and `cr` exists before the first step; `onResolve` runs once per answer.',
    'Walk one cue at 120 bpm: tell 0 ms, calls 500 / 1000 / 1500, answers 2500 / 3000 / 3500; a press at 2530 is perfect.'
  ],
  // Starter basket (FORMAT v1.2): how this addon plugs into a system starter's extension points ({{sys.*}}, {{with.*}}).
  addon: {
    steps: [
      ['Create', '{{with.create}}'],
      ['Cues', '{{with.cue}}'],
      ['Answers', '{{with.press}}'],
      ['Clock', '{{sys.clock}}. {{with.clock}}'],
      ['Draw', '{{with.draw}}'],
      ['Reset', '{{sys.reset}}: {{with.reset}}']
    ],
    gotchas: [
      'Plates far from the characters -> `caller` / `answerer` must be canvas px above the heads (the starter\'s anchors already are).',
      'A cue never shows in `?t=&freeze=1` stills -> `cr.update` advanced on real time; call it only in `update`.',
      '{{with.gotcha}}'
    ],
    checks: ['{{with.check}}'],
    selfcheck: ['{{with.selfcheck}}'],
    with: {
      'rhythm-stage': {
        create: 'The stage already IS the call and the answer, so here F-07 only shows the master\'s phrase on two plates over the smiths (a tell icon, a lamp per call blow over her head, a socket per answer over his), judged with the same F-04 windows. It adds no cue, no rule and no timing: `patterns` is not used. In `onSongStart` (one instance per song, like the starter\'s stage): `cr = GameDNA_CallResponse.create({beat: GAME.beat, view: {w: GAME.view().w, h: GAME.view().h}, params: {gap: \'data\', good: {{good}}, align: \'beat\', rest: 0, style: \'{{style}}\', labels: \'{{labels}}\', sound: \'off\', strike: \'off\', autoplay: GAME.autoplay.on}, caller: () => { const a = GAME.anchor(\'master\'); return {x: a.x, y: a.top - 4}; }, answerer: () => { const a = GAME.anchor(\'apprentice\'); return {x: a.x, y: a.top - 4}; }, uiRects: () => GAME.uiRects() (plus the rhythm-grade pops `grade.lastDrawn()` when that addon is there), avoid: () => GAME.unitRects(), onResolve: s => {} /* the stage already scores every answer */})` (sounds off: the starter plays the anvils).',
        cue: 'Mirror every second phrase (`phrase` index 0, 2, 4, ...: one cue runs until its answers end, so the next phrase cannot share it). Read `GAME.stage.timeline()` once per song; for such a phrase take its rows with `role === \'call\'` and `kind === \'press\'` (beats `b`, sorted) and its first answer press (beat `a0`). With `B = Math.floor(b[0])` (cue tells start on whole beats), in `update`, once `GAME.stage.beatOf() >= B - 1.5` and before `B - 1`, call once: `cr.cue({id: \'phrase\', call: b.map(x => x - b[0]), gap: a0 - b[0], lead: 1 + b[0] - B, tell: \'raise\', act: \'tap\', label: \'HER CALL\'})`. Its tell then lands with her raise (half a beat earlier when her first blow is an off-beat), its lamps on her blows, its sockets on your answers (swing and triplets included; a heavy blow is one socket for its press).',
        press: 'In `onKey(key)`: when `key.act && key.down && cr`, `cr.press(key.ev)` with the ORIGINAL event; ignore the result and return false (the stage judges the same press: never consume a strike).',
        clock: 'In `update(game, info)`: `if (cr) { cr.setParams({autoplay: game.autoplay.on}); cr.update(info.dt); }`',
        draw: 'when `layer === \'hud\'` and the scene is `play`: `cr.draw(g)` (CSS px, after the rail)',
        reset: 'the new instance; on the title (`onWindow({id: \'title\', open: true})`) `cr.clear()`',
        gotcha: 'Lamps one beat after her blows -> the cue was issued after her raise (the tell starts on the NEXT grid beat); issue it in `[B - 1.5, B - 1)`.',
        check: 'Over her head a tell and a lamp per blow appear with her raise and blows; over his head the sockets fill on the same beats and with the same rating as the rail (every second phrase); the rail, the strikes and `?auto=1` are unchanged.',
        selfcheck: 'Walk phrase 1 (`tap@1 tap@3` after a one-bar count-in at 104 bpm): b = [4, 6], B = 4, a0 = 8, cue issued at beat 2.5, tell 3, lamps 4 and 6, sockets 8 and 10; an off-beat start (b = [52.5, 54]): B = 52, lead 1.5, call [0, 1.5], tell 51, sockets 56.5 and 58.'
      }
    }
  },
  offers: {
    'hit-site': { title: 'answer results', text: 'Each answer beat calls `onResolve(slot)` once: put other hit effects (numbers, sparks, shake) next to the game\'s hit or block code there.' },
    'ui-rects': { title: 'plate rects', text: '`cr.lastDrawn()` lists the call and answer plates; add them to other elements\' UI rects so toasts or numbers never land on them.' },
    'events': { title: 'cue events', text: '`onTell`, `onCall` (each call note on its beat: animate the caller), `onDue` (an answer beat: the strike lands) for other elements.' }
  },
  wants: {
    'music': { title: 'beat source', text: 'Pass the F-04 instance as `beat` (it follows F-03 music when it has one), so cues land on the music\'s beats.', check: '`cr.state().source === \'beat-judge\'`.' },
    'ui-rects': { title: 'UI rects', text: 'Return them from `uiRects()` too, so the plates stay off those windows.', check: 'No plate on the HUD.' },
    'battle-start': { title: 'reset', text: 'Call `cr.clear()` there.' }
  }
};
