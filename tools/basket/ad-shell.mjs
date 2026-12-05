// Basket hint for P-00 ad-shell: how to wrap an UNKNOWN game into a short instant-play session, by role.
// A UI layer around play: it gates the game's fixed step, frames the canvas, draws on its own overlay and opens the end-card link.
// It never changes the game's rules; under ?auto=1 / ?t= the end card does not stop the game, so autoplay still ends.
export default {
  stage: 'ui',
  does: 'Wraps the game into a short instant-play session: a themed frame (portrait first, landscape side panels), a short themed pre-roll, a tutorial hand on the core action within 5 s, an idle hint 3 s after the last input, an optional fail-first attract demo, a session timer with tries, an "Oops!" banner with instant retry, and an end card with ONE button. Starts only once the host page is ready and the game is in view, pauses the game when hidden, opens the end-card link through the host and never on the first tap; no close button of its own.',
  params: {
    sessionMs: 'create `params.sessionMs` (15000-60000)', maxTries: 'create `params.maxTries`', attract: 'create `params.attract`',
    frame: 'create `params.frame`', idleMs: 'create `params.idleMs`', ctaLabel: 'create `cta.label` (starts with a verb)', ctaUrl: 'create `cta.url`'
  },
  steps: [
    ['Once, after the canvas and the game state exist',
      '`ad = GameDNA_AdShell.create({canvas, brand: {name: <invented name>, tagline, monogram, colors: {primary, accent, ink, cream, bg: [top, bottom]}}, cta: {label: \'{{ctaLabel}}\', url: \'{{ctaUrl}}\'}, hint: () => ({x, y, gesture: \'tap\'|\'hold\'|\'swipe\', text}) /* native canvas px of the core action */, outcome: () => <\'win\' | \'fail\' | null from the game\'s own end screens>, onStart: () => { <exactly the old title confirm> }, onRetry: () => { <the game\'s restart> }, onPause, onResume, score: () => <one result line>, params: {sessionMs: {{sessionMs}}, maxTries: {{maxTries}}, attract: \'{{attract}}\', frame: \'{{frame}}\', idleMs: {{idleMs}}}})`. Do not filter or clear the game\'s own key/pointer state with `ad.blocking()` or in `onStart` / `onRetry` / `onPause` / `onResume`: `ad.update()` already stops the world, and a key the player pressed during the pre-roll must still be held when play starts (clearing on window blur is fine). Add `onDemo(mode)` only when the game\'s autoplayer can lose once (\'fail\') and then win (\'win\'), and leave it out under the game\'s URL autoplay (`onDemo: AUTO ? undefined : mode => ...`) so ?auto=1 plays exactly the original run.'],
    ['First line of the fixed step (the loop, the ?t= replay and autoplay all call it)',
      '`if (!ad.update(STEP_MS)) return;` so the world waits while the shell is not ready, hidden, in the pre-roll or on the end card.'],
    ['Every render path, last (title, play, results, early returns)', '`ad.draw()`.']
  ],
  gotchas: [
    'The game runs during the pre-roll or while hidden -> `ad.update` is not the first line of the ONE step function, or a second path advances the game.',
    'The hand points at an empty spot -> `hint()` returns screen or world px; it must be native canvas px of what is on screen now (subtract the camera).',
    'No end card in ?auto=1 -> `outcome()` never returns \'win\' / \'fail\'; read the game\'s own end scene.',
    'The old title shows over the frame -> `onStart` must start play (what the title confirm does), not show the title.',
    'A link opens on the first tap -> the game\'s own code opens a URL; only the shell may (remove the game\'s link).',
    'The hero stands still although an arrow is held -> the game dropped keys pressed during the pre-roll (a `blocking()` guard or a clear in `onStart`); keep the game\'s input handlers as they were.',
    'Manual sessions that expect "Z returns to the title" after the end stay on the end card: that is the session ending, not a hang.'
  ],
  checks: [
    'A themed frame appears, play starts by itself within about 1.5 s, a hand points at the core action within 5 s; after a press and 3 s idle the hand returns.',
    'Lose: "Oops!" and a tap retries; after the last try, the session time or a win, the end card shows ONE end-card button and the shell\'s small Replay link (keep `params.replay` on; Replay is not a second button); the first tap of the session never opens the link.',
    '`?auto=1` ends exactly as before (end card on top), `?t=&freeze=1` stills match play, no console errors, 390 x 844 and 1280 x 720 without overlaps or sideways scroll.'
  ],
  selfcheck: [
    '`ad.update` first in the step; `ad.draw()` last in every render path.',
    '`onStart` / `onRetry` call existing code; no game helper removed; one `cta` object with a verb label and an https URL; no `useCustomClose`, no own close button.'
  ],
  // Starter baskets (FORMAT v1.2): how to wire the shell through a starter's extension points. {{with.key}} = the note for that starter.
  addon: {
    steps: [
      ['Create, once, in the registration slot (the canvas and the game object exist)',
        '{{with.before}}`ad = GameDNA_AdShell.create({canvas, brand, cta: {label: \'{{ctaLabel}}\', url: \'{{ctaUrl}}\'}, hint, outcome, onStart, onRetry, score, params: {sessionMs: {{sessionMs}}, maxTries: {{maxTries}}, attract: \'{{attract}}\', frame: \'{{frame}}\', idleMs: {{idleMs}}}})` with **canvas** {{with.canvas}}; **brand** {{with.brand}}; **hint** {{with.hint}}; **outcome** {{with.outcome}}; **onStart** {{with.onStart}}; **onRetry** {{with.onRetry}}; **score** {{with.score}}.'],
      ['Gate the game step', '{{with.gate}}'],
      ['Draw', '{{with.draw}}']
    ],
    gotchas: [
      'The game runs during the pre-roll or while hidden -> the gate does not run every step, or it was pushed after boot.',
      'The hand points at an empty spot -> `hint()` must return NATIVE canvas px (backing-store px), not logical or css px.',
      'A link opens on the first tap -> only the shell opens the end-card link; add no link of your own.',
      'A key or touch pressed during the pre-roll does nothing when play starts -> the game\'s input was filtered with `ad.blocking()` or cleared in `onStart` / `onRetry`; the gate already stops the world, so keep the game\'s input handlers as they were.',
      '{{with.gotcha}}'
    ],
    checks: [
      'Play starts by itself within about 1.5 s, a hand points at the core action within 5 s; after a press and 3 s idle the hand returns.',
      'Lose: "Oops!" and a tap retries; after the last try, the session time or a win, the end card shows ONE end-card button and the shell\'s small Replay link (keep `params.replay` on; Replay is not a second button); the first tap of the session never opens the link.',
      '`?auto=1` ends exactly as before (end card on top), `?t=&freeze=1` stills match play, no console errors, 390 x 844 and 1280 x 720 without overlaps or sideways scroll.'
    ],
    selfcheck: [
      'The gate is the only new thing that stops the game; `ad.draw()` runs last in every scene; one `cta` object with a verb label and an https URL; no `useCustomClose`, no close button of your own.'
    ],
    with: {
      'drop-sort': {
        params: { sessionMs: 45000, attract: 'off', frame: 'off' },
        before: '`GAME.flags.builtinHint = false` (the shell\'s hand and idle hint replace the starter\'s arrow), then ',
        canvas: '`document.getElementById(\'game\')`',
        brand: 'from the skin being played, `GAME.skin()`: `name` = `brand.name + \' \' + brand.kind` (or the skin `name` when `brand` is null), `tagline` = `copy.tagline`, `monogram` = its first letter, `colors: {primary: palette.accent, accent: brand ? brand.colors[2] : \'#f2c230\', ink: palette.ink, cream: palette.paper, bg: [palette.sky, palette.ground]}`',
        hint: '() => the right bin of the glowing item (`GAME.V.state()`: `active`, `items[].bin`; the middle bin before the first item; null outside `GAME.scene === \'play\'` and on the score card) as `{x, y, gesture: \'tap\', text: GAME.skin().copy.how}`, where x, y = the centre of `GAME.anchor(\'bin-\' + id)` (logical px) times `GAME.layout.dpr * GAME.layout.k`',
        outcome: '() => while `GAME.scene === \'play\'` and `GAME.V.state().phase === \'card\'`: `result === \'win\' ? \'win\' : \'fail\'` (a strike-out is the fail); otherwise null',
        onStart: '() => `GAME.press(\'ok\')` unless `GAME.scene === \'play\'` (the title confirm)',
        onRetry: '() => on the score card `GAME.press(\'ok\')` (its Play again); mid-round `GAME.V.start({seed: GAME.V.state().seed})`',
        score: '() => `score + \' points, \' + stars + \' of 3 stars\'` from `GAME.V.state()`',
        gate: 'In the addon object\'s `update(game)` (every tick, every scene): `if (!ad.update(game.clock.paused ? 0 : 1000 / 60)) game.hitStop(1);` The starter has no step to put a first line in: `hitStop(1)` holds the round (timer included) for the next tick, so the round waits through the pre-roll, while hidden and on the end card. Do not use `GAME.pause` (it shows the Paused card)',
        draw: 'the addon object\'s `drawUI()` calls `ad.draw()` (it runs last, in every scene)',
        gotcha: 'Sort Rush only: the starter keeps its own layout (`frame: \'off\'`: its name strip and side cards already frame the field); a 40 s round needs `sessionMs` 45000 to reach its score card; the starter\'s `?auto=1` demo (one funny wrong sort, then a win) is the fail-first demo, so `attract` stays off and no `onDemo` is passed. Add no new actions, rules or timings.'
      },
      'power-tower': {
        params: { sessionMs: 30000, attract: 'off', frame: 'off' },
        before: '`GAME.flags.builtinHint = false` (the shell\'s hand and idle hint replace the module\'s hand and the starter\'s hint line), then ',
        canvas: '`document.getElementById(\'game\')`',
        brand: '`{name: \'Tinwick\\\'s Toy Tower\', tagline: \'Bigger number wins\', monogram: \'T\', colors: {primary: \'#3fa98b\', accent: \'#d9a441\', ink: \'#2b1a12\', cream: \'#fbead0\', bg: [\'#2a1f4a\', \'#1b1533\']}}` (an invented name)',
        hint: '() => the drag that still wins, `GAME.hintTarget()` (null outside play, while something moves or on a card) as `{x: from.x * s, y: from.y * s, gesture: \'swipe\', dx: (to.x - from.x) * s, dy: (to.y - from.y) * s, text: \'Drag Tinwick to a smaller number!\'}` with `s = GAME.layout.dpr * GAME.layout.k` (logical px -> native canvas px)',
        outcome: '() => `GAME.scene === \'end\'` ? \'win\' : while `GAME.scene === \'play\'` and `GAME.state().card` is shown: `card.kind === \'win\' ? \'win\' : \'fail\'`; otherwise null',
        onStart: '() => `GAME.press(\'ok\')` while `GAME.scene === \'title\'` (the title confirm)',
        onRetry: '() => on an Oops card `GAME.press(\'retry\')` (its Try again); if the tower is already back in play (`GAME.scene === \'play\'` and no `GAME.state().card`: the starter or its autoplay already retried) do nothing; otherwise `GAME.goLevel(0)` (tower 1 from the start)',
        score: '() => `\'Tower \' + (GAME.index + 1) + \': Tinwick reached \' + GAME.V.state().hero.n`',
        gate: 'In the addon object\'s `update(game)` (every tick, every scene): `game.holdInput = !ad.update(game.clock.paused ? 0 : 1000 / 60); if (game.holdInput) game.hitStop(1);` The starter has no step to put a first line in: `hitStop(1)` holds the tower (fights, the bot and the hints) for the next tick and `game.holdInput` makes queued keys and pointer events wait with it, so the game waits through the pre-roll, while hidden and on the end card. Do not use `GAME.pause` (it shows the Paused card)',
        draw: 'the addon object\'s `drawUI()` calls `ad.draw()` (it runs last, in every scene)',
        gotcha: 'Tinwick\'s Toy Tower only: the starter keeps its own layout (`frame: \'off\'`: its title strip, side cards and HUD already frame the field); a session is one tower (a win card is the shell\'s win); the starter\'s `?auto=1` demo (the bait bonk, then the solution) is the fail-first demo, so `attract` stays off and no `onDemo` is passed. With frame \'off\' the shell draws no session timer or tries; do not draw your own strip or caption. Add no new actions, rules or timings.'
      },
    }
  },
  offers: {
    'ui-rects': { title: 'shell frame', text: 'While `ad.blocking()` the game is paused (pre-roll, hidden, end card); other overlays should hide or wait. `ad.lastDrawn()` gives the shell\'s rects in css px.' }
  },
  wants: {
    'ui-rects': { title: 'HUD rects', text: 'Keep the game\'s HUD clear of the bottom 60 native px in landscape without side room: the caption pill sits there.', check: 'The caption never covers the game\'s score or buttons.' }
  }
};
