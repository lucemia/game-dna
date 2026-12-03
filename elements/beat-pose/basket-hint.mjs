// Basket hint for E-21 beat-pose: how to wire the module into an UNKNOWN game, by role.
// (The coordinator copies this file to tools/basket/beat-pose.mjs.)
// The module never changes the game: it transforms each sprite draw about its feet by the beat phase.
export default {
  stage: 'effects',
  does: 'Every character and prop the game already draws moves on the beat: a rise and a lean back just before each beat, a squash right on it (deeper on the bar\'s first beat), then a {{heroStyle}} / {{enemyStyle}} / {{propStyle}} groove; an accent when the hero lands a beat and a stumble when they miss one or get hurt. Beats come from the game\'s beat judge or chip music when it has one, otherwise from the module\'s own {{bpm}} bpm clock with a soft woodblock tick (only after the first click or key). It is a canvas transform around the sprite draw only: positions, hit boxes, timing and rules never change, and with the sound off the screen still shows the beat.',
  params: {
    bpm: 'create `params.bpm` (own clock only)', amount: 'create `params.amount`', squash: 'create `params.squash`', stretch: 'create `params.stretch`',
    lean: 'create `params.lean`', ant: 'create `params.ant`', decay: 'create `params.decay`', accent: 'create `params.accent`', hop: 'create `params.hop`',
    sway: 'create `params.sway`', sound: 'create `params.sound`', reduced: 'create `params.reduced`', snap: 'create `params.snap`',
    heroStyle: 'the hero\'s `attach` style', enemyStyle: 'enemy and NPC `attach` style', propStyle: 'prop `attach` style'
  },
  steps: [
    ['Once, before the first step (a variable declared before the loop)',
      '`bp = GameDNA_BeatPose.create({source: <the game\'s GameDNA_BeatJudge or GameDNA_ChipMusic instance, if any; else omit>, params: {bpm: {{bpm}}, amount: {{amount}}, squash: {{squash}}, lean: {{lean}}, ant: {{ant}}, sound: \'{{sound}}\', reduced: \'{{reduced}}\', snap: \'{{snap}}\'}})`; then `bp.attach(\'hero\', {style: \'{{heroStyle}}\', w, h})`, each enemy / NPC `bp.attach(id, {style: \'{{enemyStyle}}\', w, h, offset: 0.5})` (flyers `style: \'float\'`), lamps / torches / coins `bp.attach(id, {style: \'{{propStyle}}\', h})`; w, h = drawn size. Attach actors created later where they spawn.'],
    ['Your fixed update step (also run by `?t=` fast-forward and `?auto=1`), in EVERY scene', '`bp.update(<step ms>)` as the last line; optional `bp.motion(id, vx, vy, onGround)` after each actor moved (walking halves the groove, airborne stops it).'],
    ['Each actor\'s sprite draw (only the sprite: not its shadow, HP bar, name or the HUD)',
      '`bp.wrap(ctx, id, footX, footY, () => <existing sprite draw>)`, feet = bottom centre of the drawn sprite in the coordinates it is drawn with (camera applied). If one function draws the body and a bar, wrap only the body part. A shadow may narrow by `bp.transform(id, ctx).sx`.'],
    ['Where the game ALREADY decides a hit, a miss or a rating', 'hero damage accepted -> `bp.miss(\'hero\', <away from the blow 1 | -1>)`; a beat-judge rating -> `bp.rate(\'hero\', rating)`; a strong landed hit (a critical or max-damage hit the game already marks; if it has none, every landed hero hit) -> `bp.accent(\'hero\', 1)`. Only the hero stumbles on `bp.miss`.'],
    ['Optional HUD', 'a silent beat readout in a free corner: `bp.drawLamps(ctx, x, y, {scale})`; lamps and glows may brighten by `bp.level()`.'],
    ['Respawn, new game, game over', '`bp.clear()` on respawn / new game; own clock: `bp.stop()` when the music would stop, `bp.start()` again.']
  ],
  gotchas: [
    'Sprites slide or sink when squashed -> the feet point is the top-left or the centre; pass the bottom centre in draw coordinates.',
    'The HUD or HP bars bounce with the beat -> they were drawn inside `wrap`.',
    'Stills from `?t=&freeze=1` differ from play -> `update` is in the render loop or skipped in a scene; once per fixed step, every scene.',
    'Autoplay ends differently -> game logic reads `transform()`; only drawing may use it.',
    'Off-beat groovers squash on the beat -> `offset: 0.5` missing; on-beat actors with an offset squash between beats.',
    'Pixel sprites shimmer with half-pixels -> keep `snap: auto` and the game\'s own `imageSmoothingEnabled` setting.',
    'Never add sounds, rules or input handling to make the beat audible; the module plays its own tick (own clock) after the first gesture.'
  ],
  checks: [
    'Everyone dips together on each beat (deeper on the first of the bar) and rises just before it; off-beat actors bounce between beats; the hero stumbles when hurt.',
    'Feet stay on the ground line; shadows, bars and the HUD do not move with the beat; after `bp.stop()` nothing moves.',
    '`?auto=1` reaches the same ending as without the element; `?t=&freeze=1` matches live play.'
  ],
  selfcheck: [
    '`bp` exists before the first step; `bp.update` once per fixed step in every scene; every `wrap` holds exactly one sprite draw.',
    'Walk one beat at 120 bpm (beat 500 ms): the rise starts at 360 ms, sy 0.90 at 500 ms (0.86 on the first beat of the bar), 0.96 at 600 ms; the collision box is identical on every frame.'
  ],
  // Starter basket (FORMAT v1.2): how this addon plugs into a system starter's extension points ({{sys.*}}, {{with.*}}).
  addon: {
    builtin: 'bob',
    steps: [
      ['Create', '{{with.create}}'],
      ['Sprites', '{{sys.actor}}. {{with.wrap}}'],
      ['Events', '{{with.events}}'],
      ['Clock', '{{sys.clock}}. {{with.clock}}'],
      ['Reset', '{{sys.reset}}: {{with.reset}}']
    ],
    gotchas: [
      'The HUD, shadows or bars bounce with the beat -> they were drawn inside `wrap`; wrap the sprite only.',
      'Stills from `?t=&freeze=1` differ from play -> `bp.update` ran outside `update`.',
      'Never add sounds, rules or input handling to make the beat audible.'
    ],
    checks: ['{{with.check}}'],
    selfcheck: ['{{with.selfcheck}}'],
    with: {
      'rhythm-stage': {
        create: 'Once, the first time `GAME.beat` exists (create in `update` or `onSongStart` when `!bp`): `bp = GameDNA_BeatPose.create({source: GAME.beat, params: {amount: {{amount}}, squash: {{squash}}, stretch: {{stretch}}, lean: {{lean}}, ant: {{ant}}, decay: {{decay}}, hop: {{hop}}, sway: {{sway}}, sound: \'{{sound}}\', reduced: \'{{reduced}}\', snap: \'{{snap}}\'}})`; `bp.attach(\'apprentice\', {style: \'{{heroStyle}}\', w: GAME.anchor(\'apprentice\').world.w, h: GAME.anchor(\'apprentice\').world.h, dir: -1})`, `bp.attach(\'master\', {style: \'{{enemyStyle}}\', w: GAME.anchor(\'master\').world.w, h: GAME.anchor(\'master\').world.h, dir: 1})` (both on the beat: no offset). The anvils stay still (the hammer lands on them).',
        wrap: 'In the addon: `drawActor(g, id, footX, footY, drawFn) { if (!bp) return false; bp.wrap(g, id, footX, footY, drawFn); return true; }`',
        events: 'Where the starter already decides them: `onRate(ev)`: `ev.rating === \'miss\' ? bp.miss(\'apprentice\', 1) : bp.rate(\'apprentice\', ev.rating)`; `onCall(ev)`: `bp.accent(\'master\', 0.6)`.',
        clock: 'In `update(game, info)`: `if (bp) bp.update(info.dt)` as the last line.',
        reset: '`bp.clear()`',
        check: 'Both smiths rise just before each beat and dip on it (deeper on the first of the bar) when they are idle between blows; the apprentice stumbles on a miss; their feet stay on the floor, the shadows, rail and HUD stay still; they groove to the title music too; do not fade or gate `amount`.',
        selfcheck: 'Trace one frame: `drawChar` -> `drawActor(g, \'apprentice\', x, 486, drawFn)` -> `bp.wrap` -> `drawFn()` once; the shadow was drawn before it, outside the wrap.'
      }
    }
  },
  offers: {
    'hit-site': 'Hero damage also calls `bp.miss(\'hero\', awayDir)` on the same step (a stumble).',
    'beat': 'A 0..1 beat pulse `bp.level()` and the beat list `bp.beats(t0, t1)` for other effects that want to flash on the beat.'
  },
  wants: {
    'beat': { title: 'beat source', text: 'If the basket has a beat judge or chip music, pass that instance as `source` so the poses follow its beats (no second clock).', check: 'The squash lands on the music\'s beats, not on a separate tempo.' },
    'hit-site': { title: 'hit sites', text: 'Call `bp.miss(\'hero\', awayDir)` where the hero\'s damage is accepted.', check: 'Every hit the hero takes makes them stumble.' }
  },
  tags: ['actor-draw', 'beat', 'fixed-step', 'freeze']
};
