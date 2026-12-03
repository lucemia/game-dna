# Prompt: turn my game into a playable ad

Parameters (defaults): `{{sessionMs}}` = 30000, `{{maxTries}}` = 3, `{{attract}}` = on, `{{frame}}` = fit, brand = an
invented brand, `{{ctaLabel}}` = "Play the full game", `{{ctaUrl}}` = https://example.com/.

---

Wrap my game into an interactive ad with the attached `ad-shell.js` (global `GameDNA_AdShell`). Paste the file
**unchanged** into its own `<script>` before the game script (a playable ad ships as ONE HTML file). The game keeps its
rules, state, input and drawing; the shell adds the frame, pre-roll, tutorial hand, retry banner and end card, and
follows MRAID. `README.md` next to the module has the full API.

1. **Find the game's pieces first:** the ONE function that advances the game by a fixed step (loop, `?t=` fast-forward
   and autoplay all call it); every render path, including early returns; the code the title screen runs to start a
   round; where the game knows it was won or lost; the core action and where on the canvas it happens.
2. **Create the shell once**, after the canvas and state exist:
   `GameDNA_AdShell.create({ canvas, brand: {name, tagline, monogram, colors: {primary, accent, ink, cream, bg: [top, bottom]}}, cta: {label: '{{ctaLabel}}', url: '{{ctaUrl}}'}, hint, outcome, onStart, onRetry, onPause, onResume, params: {sessionMs: {{sessionMs}}, maxTries: {{maxTries}}, attract: '{{attract}}', frame: '{{frame}}'} })`.
   - `hint()` returns `{x, y, gesture: 'tap'|'hold'|'swipe', text}` in **native canvas pixels** of the core action
     now (the hero, the button), with a short imperative `text` ("Tap to jump").
   - `outcome()` returns `'win'` or `'fail'` while the game shows its real win or lose state, else `null`.
   - `onStart()` and `onRetry()` run the SAME code the title confirm or restart already runs. Never delete or rename
     game helpers.
   - Colours from the game's palette; the brand name is invented, never a real company.
   - Add `onDemo(mode)` only if the game's autoplayer can lose once (`'fail'`) and then win (`'win'`), and leave it
     out under the game's URL autoplay (`onDemo: AUTO ? undefined : mode => ...`) so `?auto=1` plays the original run.
   - Never filter or clear the game's key/pointer state with `ad.blocking()` or in `onStart` / `onRetry` / `onPause` /
     `onResume`: `ad.update()` already stops the world; a key held during the pre-roll must still be held when play
     starts (clearing on blur is fine).
3. **Gate the step:** first line of the fixed-step function: `if (!ad.update(STEP_MS)) return;`.
4. **Draw last:** `ad.draw()` at the end of every render path.
5. **Keep every caller working:** `?auto=1`, `?t=<ms>&freeze=1`, keys, touch, restart. No own close button, no
   `useCustomClose`, no URL opened by your code.

## Self-check without a browser

- `onStart` / `onRetry` call existing functions; the old title confirm, autoplay and `?t=` code still exist.
- `hint()` is inside the canvas, on the thing to press (320 x 180 canvas: `{x: 160, y: 90}` is its middle).
- Exactly one `cta` object; label starts with a verb; URL starts with `https://`.

## Acceptance checks (run them)

1. The game starts by itself within about 1.5 s; a hand points at the core action within 5 s and after 3 s idle.
2. Lose: "Oops!" and a tap retries. After {{maxTries}} fails, {{sessionMs}} ms of play or a win, the end card shows ONE
   call-to-action button and the small Replay link (keep `params.replay` on; Replay is not a second CTA); the first
   tap never opens the store.
3. `?auto=1` still plays to the game's own end with no console errors; `?t=4000&freeze=1` gives the same picture twice.
4. At 390 x 844 and 1280 x 720 nothing overlaps and the page does not scroll sideways.
