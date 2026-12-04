# Add ad playable shell to the Tinwick's Toy Tower starter

`index.html` is a complete game built on the number climb tower element; build on it. `index.README.md` documents its extension points. Add:

- `ad-shell.js` (one global, `GameDNA_AdShell`), API in `ad-shell.README.md`

## Rules

1. **Modules verbatim:** load each addon module in the ADDONS SLOT `<script>` (pasted unchanged) or as `<script src>` tags right above it. Never edit a module or the starter's own systems; add code only through the extension points.
2. **Register each addon** as one object: push it onto `GAME.addons` in the ADDONS SLOT `<script>` of `index.html` (it runs before the game boots, so addons see the title, every tower and every `?t=` frame) (hooks: `onHit(ev, game)`, `onKey(key, game)`, `onPointer(p, game)`, `update(game, info)`, `draw(g, layer, game)`, `drawUI(g, game)`, `onRunStart(game)`, `onRunEnd(result, info, game)`, `onScene(scene, game)`, `onEvent(ev, game)`). New pick-ups, foes and towers go in the same slot through `GAME.addPick(id, def)`, `GAME.addFoe(id, def)`, `GAME.addLevel(level)`. **Positions:** use the live `GAME.anchor('hero' | 'room-<id>')` (canvas logical px) and avoid `GAME.uiRects()` and the number badges `GAME.V.badgeRects()` (world px + `GAME.fieldRect()`).
3. **Turn off the starter's built-in equivalent** of each addon (check its README flags); otherwise both draw.
4. **Keep everything working:** `?auto=1` (and `&automode=`), `?t=<ms>&freeze=1`, `?level=`, `?unlock=1`, `?hints=`, drags and taps on the canvas, the round retry button, the tower strip, keys arrows / WASD, Z / Enter / Space, R, X / Esc, P, M. Addons advance only in the `update` hook (never on real time), so `?t=` fast-forward shows them; consume no game key.
5. Keep the native resolution and integer scaling; anything new you draw or name is original (no real game, character, place or brand names).

## Ad playable shell

Turns any small game into an interactive ad without touching its rules: a brand frame (portrait first, landscape side panels), a short brand pre-roll, a tutorial hand on the core action within 5 s, an idle hint 3 s after the last input, an optional fail-first attract demo (the game's autoplayer loses once in a funny way, then wins), a session timer with tries left, an "Oops!" banner with instant retry, and an end card with ONE call to action. It follows the ad container: starts only after MRAID ready and while viewable, pauses the game when hidden, opens the CTA through mraid.open and never on the session's first tap; no close button of its own. Config is data with a checker; a size report holds the single file under 5 MB.

**Parameters:** `sessionMs` = 30000, `maxTries` = 3, `attract` = off, `frame` = off, `idleMs` = 3000, `ctaLabel` = Play the full game, `ctaUrl` = https://example.com/.

**Wiring** (one addon object):

1. *Create, once, in the registration slot (the canvas and the game object exist):* `GAME.flags.builtinHint = false` (the shell's hand and idle hint replace the module's hand and the starter's hint line), then `ad = GameDNA_AdShell.create({canvas, brand, cta: {label: 'Play the full game', url: 'https://example.com/'}, hint, outcome, onStart, onRetry, score, params: {sessionMs: 30000, maxTries: 3, attract: 'off', frame: 'off', idleMs: 3000}})` with **canvas** `document.getElementById('game')`; **brand** `{name: 'Tinwick\'s Toy Tower', tagline: 'Bigger number wins', monogram: 'T', colors: {primary: '#3fa98b', accent: '#d9a441', ink: '#2b1a12', cream: '#fbead0', bg: ['#2a1f4a', '#1b1533']}}` (an invented brand); **hint** () => the drag that still wins, `GAME.hintTarget()` (null outside play, while something moves or on a card) as `{x: from.x * s, y: from.y * s, gesture: 'swipe', dx: (to.x - from.x) * s, dy: (to.y - from.y) * s, text: 'Drag Tinwick to a smaller number!'}` with `s = GAME.layout.dpr * GAME.layout.k` (logical px -> native canvas px); **outcome** () => `GAME.scene === 'end'` ? 'win' : while `GAME.scene === 'play'` and `GAME.state().card` is shown: `card.kind === 'win' ? 'win' : 'fail'`; otherwise null; **onStart** () => `GAME.press('ok')` while `GAME.scene === 'title'` (the title confirm); **onRetry** () => on an Oops card `GAME.press('retry')` (its Try again); if the tower is already back in play (`GAME.scene === 'play'` and no `GAME.state().card`: the starter or its autoplay already retried) do nothing; otherwise `GAME.goLevel(0)` (tower 1 from the start); **score** () => `'Tower ' + (GAME.index + 1) + ': Tinwick reached ' + GAME.V.state().hero.n`.
2. *Gate the game step:* In the addon object's `update(game)` (every tick, every scene): `game.holdInput = !ad.update(game.clock.paused ? 0 : 1000 / 60); if (game.holdInput) game.hitStop(1);` The starter has no step to put a first line in: `hitStop(1)` holds the tower (fights, the bot and the hints) for the next tick and `game.holdInput` makes queued keys and pointer events wait with it, so the game waits through the pre-roll, while hidden and on the end card. Do not use `GAME.pause` (it shows the Paused card)
3. *Draw:* the addon object's `drawUI()` calls `ad.draw()` (it runs last, in every scene)

**Common mistakes:**

- The game runs during the pre-roll or while hidden -> the gate does not run every step, or it was pushed after boot.
- The hand points at an empty spot -> `hint()` must return NATIVE canvas px (backing-store px), not logical or css px.
- A store opens on the first tap -> only the shell opens the CTA; add no link of your own.
- A key or touch pressed during the pre-roll does nothing when play starts -> the game's input was filtered with `ad.blocking()` or cleared in `onStart` / `onRetry`; the gate already stops the world, so keep the game's input handlers as they were.
- Tinwick's Toy Tower only: the starter keeps its own layout (`frame: 'off'`: its title strip, side cards and HUD already frame the field); a session is one tower (a win card is the shell's win); the starter's `?auto=1` demo (the bait bonk, then the solution) is the fail-first demo, so `attract` stays off and no `onDemo` is passed. With frame 'off' the shell draws no session timer or tries; do not draw your own strip or caption. Add no new actions, rules or timings.

## Checks

- [Ad playable shell] Play starts by itself within about 1.5 s, a hand points at the core action within 5 s; after a press and 3 s idle the hand returns.
- [Ad playable shell] Lose: "Oops!" and a tap retries; after the last try, the session time or a win, the end card shows ONE call-to-action button and the shell's small Replay link (keep `params.replay` on; Replay is not a second CTA); the first tap of the session never opens the store.
- [Ad playable shell] `?auto=1` ends exactly as before (end card on top), `?t=&freeze=1` stills match play, no console errors, 390 x 844 and 1280 x 720 without overlaps or sideways scroll.
- `?auto=1` still fails tower 1 once, retries, wins every tower and reaches the end card (about 150 s for the 8 shipped towers), with the addons working on every relevant event; `?t=<ms>&freeze=1` shows them mid-game; no built-in duplicates; no console errors.

## Self-check without a browser

- Each module file is byte-identical to the one given: `ad-shell.js` sha256 `1fd7f965b36fbf5b...`.
- `node --check` your addon script (copy an inline script to a temp .js). Outside the registration slot, the starter is unchanged (diff it).
- [Ad playable shell] The gate is the only new thing that stops the game; `ad.draw()` runs last in every scene; one `cta` object with a verb label and an https URL; no `useCustomClose`, no close button of your own.
- Trace one autoplay event from the hit site (`onHit` of an autoplay run: the bait on tower 1 (`bonk`), the retry, three `beat`s and the `win` of tower 1, the twin gears `pick` on tower 3) through your addon hooks to the draw, and say which hooks you added.
