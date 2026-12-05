# Add Instant-play shell to the Sort Rush starter

`index.html` is a complete game built on the Falling-item sort element; build on it. `index.README.md` documents its extension points. Add:

- `ad-shell.js` (one global, `GameDNA_AdShell`), API in `ad-shell.README.md`

## Rules

1. **Modules verbatim:** load each addon module in the ADDONS SLOT `<script>` (pasted unchanged) or as `<script src>` tags right above it (the starter already loads `skins.js` and `art/*.js` beside it: keep those files next to `index.html`). Never edit a module or the starter's own systems; add code only through the extension points.
2. **Register each addon** as one object: push it onto `GAME.addons` in the ADDONS SLOT `<script>` of `index.html` (it runs before the game boots, so addons see the first run and every `?t=` frame) (hooks: `onSort(ev, game)` (also `onHit`), `onKey(key, game)`, `update(game, info)`, `draw(g, layer, game)`, `drawUI(g, game)`, `onRunStart(game)`, `onRunEnd(result, info, game)`, `onScene`, `onEvent`). New categories and items go in the same slot through `GAME.addCategory(bin, items)` and `GAME.addItem(def)`. **Positions:** use the live `GAME.anchor(id)` (a bin `'bin-<id>'` from `ev.target`, or an item `'i<n>'`; canvas logical px) and avoid `GAME.uiRects()` (HUD, banners, the card, side cards).
3. **Turn off the starter's built-in equivalent** of each addon (check its README flags); otherwise both draw.
4. **Keep everything working:** `?auto=1`, `?t=<ms>&freeze=1`, `?seed=`, `?skin=`, `?speed=`, keys P (autoplay), Z (start, play again), arrows / A D, Down / Space, 1-4, K (skin), Esc, M, swipes and taps on the canvas. Addons advance only in the `update` hook (never on real time), so `?t=` fast-forward shows them; consume no game key.
5. Keep the native resolution and integer scaling; anything new you draw or name is original (no real game, character, place or brand names).

## Instant-play shell

Turns any small game into a short instant-play session without touching its rules: a frame around the canvas (portrait first, landscape side panels), a short themed pre-roll, a tutorial hand on the core action within 5 s, an idle hint 3 s after the last input, an optional fail-first attract demo (the game's autoplayer loses once in a funny way, then wins), a session timer with tries left, an "Oops!" banner with instant retry, and an end card with ONE button. It follows its host page: starts only once the host is ready and the game is in view, pauses the game when hidden, opens the end-card link through the host and never on the session's first tap; no close button of its own. Config is data with a checker; a size report holds the single file under 5 MB.

**Parameters:** `sessionMs` = 45000, `maxTries` = 3, `attract` = off, `frame` = off, `idleMs` = 3000, `ctaLabel` = Play the full game, `ctaUrl` = https://example.com/.

**Wiring** (one addon object):

1. *Create, once, in the registration slot (the canvas and the game object exist):* `GAME.flags.builtinHint = false` (the shell's hand and idle hint replace the starter's arrow), then `ad = GameDNA_AdShell.create({canvas, brand, cta: {label: 'Play the full game', url: 'https://example.com/'}, hint, outcome, onStart, onRetry, score, params: {sessionMs: 45000, maxTries: 3, attract: 'off', frame: 'off', idleMs: 3000}})` with **canvas** `document.getElementById('game')`; **brand** from the skin being played, `GAME.skin()`: `name` = `brand.name + ' ' + brand.kind` (or the skin `name` when `brand` is null), `tagline` = `copy.tagline`, `monogram` = its first letter, `colors: {primary: palette.accent, accent: brand ? brand.colors[2] : '#f2c230', ink: palette.ink, cream: palette.paper, bg: [palette.sky, palette.ground]}`; **hint** () => the right bin of the glowing item (`GAME.V.state()`: `active`, `items[].bin`; the middle bin before the first item; null outside `GAME.scene === 'play'` and on the score card) as `{x, y, gesture: 'tap', text: GAME.skin().copy.how}`, where x, y = the centre of `GAME.anchor('bin-' + id)` (logical px) times `GAME.layout.dpr * GAME.layout.k`; **outcome** () => while `GAME.scene === 'play'` and `GAME.V.state().phase === 'card'`: `result === 'win' ? 'win' : 'fail'` (a strike-out is the fail); otherwise null; **onStart** () => `GAME.press('ok')` unless `GAME.scene === 'play'` (the title confirm); **onRetry** () => on the score card `GAME.press('ok')` (its Play again); mid-round `GAME.V.start({seed: GAME.V.state().seed})`; **score** () => `score + ' points, ' + stars + ' of 3 stars'` from `GAME.V.state()`.
2. *Gate the game step:* In the addon object's `update(game)` (every tick, every scene): `if (!ad.update(game.clock.paused ? 0 : 1000 / 60)) game.hitStop(1);` The starter has no step to put a first line in: `hitStop(1)` holds the round (timer included) for the next tick, so the round waits through the pre-roll, while hidden and on the end card. Do not use `GAME.pause` (it shows the Paused card)
3. *Draw:* the addon object's `drawUI()` calls `ad.draw()` (it runs last, in every scene)

**Common mistakes:**

- The game runs during the pre-roll or while hidden -> the gate does not run every step, or it was pushed after boot.
- The hand points at an empty spot -> `hint()` must return NATIVE canvas px (backing-store px), not logical or css px.
- A link opens on the first tap -> only the shell opens the end-card link; add no link of your own.
- A key or touch pressed during the pre-roll does nothing when play starts -> the game's input was filtered with `ad.blocking()` or cleared in `onStart` / `onRetry`; the gate already stops the world, so keep the game's input handlers as they were.
- Sort Rush only: the starter keeps its own layout (`frame: 'off'`: its name strip and side cards already frame the field); a 40 s round needs `sessionMs` 45000 to reach its score card; the starter's `?auto=1` demo (one funny wrong sort, then a win) is the fail-first demo, so `attract` stays off and no `onDemo` is passed. Add no new actions, rules or timings.

## Checks

- [Instant-play shell] Play starts by itself within about 1.5 s, a hand points at the core action within 5 s; after a press and 3 s idle the hand returns.
- [Instant-play shell] Lose: "Oops!" and a tap retries; after the last try, the session time or a win, the end card shows ONE end-card button and the shell's small Replay link (keep `params.replay` on; Replay is not a second button); the first tap of the session never opens the link.
- [Instant-play shell] `?auto=1` ends exactly as before (end card on top), `?t=&freeze=1` stills match play, no console errors, 390 x 844 and 1280 x 720 without overlaps or sideways scroll.
- `?auto=1` still plays seed 7 to the score card (a win, 3 stars), with the addons working on every relevant event; `?t=<ms>&freeze=1` shows them mid-game; no built-in duplicates; no console errors.

## Self-check without a browser

- Each module file is byte-identical to the one given: `ad-shell.js` sha256 `1fd7f965b36fbf5b...`.
- `node --check` your addon script (copy an inline script to a temp .js). Outside the registration slot, the starter is unchanged (diff it).
- [Instant-play shell] The gate is the only new thing that stops the game; `ad.draw()` runs last in every scene; one `cta` object with a verb label and an https URL; no `useCustomClose`, no close button of your own.
- Trace one autoplay event from the hit site (`onSort` during an autoplay run: one right sort, and the demo's wrong sort of the second item) through your addon hooks to the draw, and say which hooks you added.
