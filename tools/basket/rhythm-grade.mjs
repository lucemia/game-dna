// Basket hint for C-18 rhythm-grade: how to wire the module into an UNKNOWN game, by role. It requires F-04 beat-judge
// (the judge): ratings flow beat.press() -> onRate -> grade.rate(). It never changes game state: autopilot actions are
// never judged, so ?auto=1 ends as before and finish() opens no card after a run with no rated action.
export default {
  stage: 'ui',
  does: 'A grading layer on F-04 beat-judge: each rating becomes PERFECT, GOOD, BARELY (the outer part of the Good window) or MISS, with its own sound scheduled on the beat and its own pop above the player; at the end of a run a results card counts the tiers, shows a bar per section, lands one of three grades and one comment from the worst section. Optional perfect challenge and a hidden skill-star beat.',
  params: {
    barely: 'create `rules.barely`', superb: 'create `rules.grades[0].min`', ok: 'create `rules.grades[1].min`',
    challenge: 'create `params.challenge`', hint: 'create `params.hint` (the game\'s continue key on the card)'
  },
  steps: [
    ['Once at startup, right after the beat judge is created', '`grade = GameDNA_RhythmGrade.create({judge: beat, rules: {barely: {{barely}}, grades: [{id: \'superb\', label: \'SUPERB\', min: {{superb}}}, {id: \'ok\', label: \'OK\', min: {{ok}}}, {id: \'retry\', label: \'TRY AGAIN\', min: 0}]}, params: {challenge: {{challenge}}, title: \'<GAME> RESULTS\', hint: \'{{hint}}\'}, view: () => ({x: 0, y: 0, w, h}), anchor: () => ({x, y} just above the player), uiRects: () => [HUD rects, the beat lane], units: () => [every character\'s drawn rect]})`.'],
    ['The beat judge\'s create options', 'add `onRate: r => grade.rate(r)` and `labels: false` (the pops say the tier); nothing else calls `rate`.'],
    ['The fixed update step of EVERY scene, also ?t= and autoplay loops', '`grade.update(stepMs)` next to `beat.update(stepMs)`.'],
    ['Where a part of a run starts (wave, verse, checkpoint)', '`grade.section(\'<name> \' + n)`.'],
    ['Every place a run ends (win and lose)', '`if (!grade.cardOpen()) grade.finish();` The end screen\'s existing continue key or tap: `grade.close()` in the same handler, then continue exactly as before (one press; never add a press for the card).'],
    ['The HUD draw, as its LAST call (play and end scenes); new game', '`grade.draw(ctx, {bounds: {x: 0, y: 0, w, h}})`; `grade.reset()` next to `beat.reset()`.']
  ],
  gotchas: [
    'The beat lane says GOOD while the pop says BARELY -> create the beat judge with `labels: false`.',
    'A card appears after an autoplay run, or ?auto=1 ends differently -> the autopilot reached `rate`; only the beat judge\'s onRate of real presses may.',
    'Pops land on the HUD or on a character -> `uiRects` / `units` missing or in world coordinates; give drawn positions with the camera applied.',
    'The comment names the wrong part -> `section()` is called late; call it when the part starts, before its first rating.',
    'Pops jump between ?t= stills and play -> `update()` missing from the fast-forward loop.'
  ],
  checks: [
    'On the beat the action pops PERFECT above the player; slightly off GOOD; at the edge BARELY (teetering word, sweat drop); far off MISS; a different sound for each.',
    'At the end of a run the card counts up, lands a grade and names the worst part in its comment.',
    '`?auto=1` ends exactly as before with no console errors and no card; `?t=<ms>&freeze=1` is deterministic.'
  ],
  selfcheck: [
    '`rate(` appears only inside the beat judge\'s onRate; `update(` in every scene; `finish(` at every run end; `draw(` last in the HUD.',
    'Both module files unchanged; beat-judge.js loads before rhythm-grade.js; each `create` runs once.'
  ],
  // Starter basket (FORMAT v1.2): how this addon plugs into a system starter's extension points ({{sys.*}}, {{with.*}}).
  addon: {
    builtin: 'pops',
    steps: [
      ['Create', '{{with.create}}'],
      ['Ratings', '{{with.rate}}'],
      ['Parts and the end', '{{with.parts}}'],
      ['Clock', '{{sys.clock}}. {{with.clock}}'],
      ['Draw', '{{with.draw}}'],
      ['Reset', '{{sys.reset}}: {{with.reset}}']
    ],
    gotchas: [
      'A card appears after an autoplay run, or `?auto=1` ends differently -> autoplay ratings reached `rate`; only the player\'s own presses may.',
      'Pops jump between `?t=` stills and play -> `grade.update()` is missing from a scene.',
      '{{with.gotcha}}'
    ],
    checks: [
      'On the beat a strike pops PERFECT above the player; slightly off GOOD; at the edge BARELY (teetering word, sweat drop); far off or unanswered MISS; a different sound for each.',
      'At the end of a played song the card counts up, lands a grade and names the worst part in its comment; `?auto=1` ends exactly as before with no card.'
    ],
    selfcheck: ['{{with.selfcheck}}'],
    with: {
      'rhythm-stage': {
        create: 'Once, the first time `GAME.beat` exists (it is made at boot, after the ADDONS SLOT: create in `update` or `onSongStart` when `!grade`): `grade = GameDNA_RhythmGrade.create({judge: GAME.beat, rules: {barely: {{barely}}, grades: [{id: \'superb\', label: \'SUPERB\', min: {{superb}}}, {id: \'ok\', label: \'OK\', min: {{ok}}}, {id: \'retry\', label: \'TRY AGAIN\', min: 0}]}, params: {challenge: {{challenge}}, title: \'NIGHT RESULTS\', hint: \'{{hint}}\'}, view: () => ({x: 0, y: 0, w: GAME.view().w, h: GAME.view().h}), anchor: () => { const a = GAME.anchor(\'apprentice\'); return {x: a.x, y: a.top - 4}; }, uiRects: () => GAME.uiRects() (plus the call-response plates `cr.lastDrawn()` when that addon is there), units: () => GAME.unitRects()})`.',
        rate: 'The stage rates every answer against its chart note (F-04 alone would rate off-beats against the nearest beat): in `onRate(ev, game)`, only when `!game.autoplay.on`: if `ev.how === \'none\'` (nobody pressed) `grade.miss({beat: {t: ev.due, bar: Math.floor(ev.beat / 4), beat: ev.beat % 4}})`, else `grade.rate({rating: ev.rating, delta: ev.delta, early: ev.delta < 0, late: ev.delta > 0, t: ev.due + (ev.delta || 0), beat: {t: ev.due, bar: Math.floor(ev.beat / 4), beat: ev.beat % 4}})`. Nothing else calls `rate`.',
        parts: '`onSection(ev)`: `grade.section(ev.name)`; `onSongEnd(ev)`: `if (!grade.cardOpen()) grade.finish();` (a song with no rated press opens nothing).',
        clock: 'In `update(game, info)`: `grade.update(info.dt); game.flags.builtinResults = !grade.cardOpen();` (the starter\'s results card hides while this card is open; an autoplay song opens no card and keeps the starter\'s; the results scene, its keys and timing stay).',
        draw: 'when `layer === \'overlay\'`: `grade.draw(g, {bounds: {x: 0, y: 0, w: GAME.view().w, h: GAME.view().h}})` (its card replaces the starter\'s results card: see Clock)',
        reset: '`grade.reset()`; on the title (`onWindow({id: \'title\', open: true})`) `grade.close()`',
        gotcha: 'Every off-beat strike reads MISS -> `rate` got F-04\'s own `press()` result; use the stage\'s `rate` events.',
        selfcheck: 'Walk one press: the stage\'s `rate` with rating good, delta +80 (Good window 100 ms) -> `grade.rate` -> BARELY; +40 -> GOOD; a `how: none` miss -> `grade.miss`.'
      }
    }
  },
  offers: {
    'ui-rects': { title: 'pop and card rects', text: '`grade.lastDrawn()` lists the pops, the badge and the card; add them to the other element\'s UI rects so toasts or numbers never land on them.' },
    'events': { title: 'tiers and results for other elements', text: '`onTier(ev)`: a Perfect can trigger hit-stop or sparks, a Barely a small stumble; `onFinish(res)`: unlock or save by grade.' }
  },
  wants: {}
};
