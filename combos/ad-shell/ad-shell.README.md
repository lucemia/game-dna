# ad-shell.js (P-00 module, v1.0.0)

One plain script, no dependencies, no `import`/`export`, ASCII only. It defines one global, `GameDNA_AdShell`. Load it
with `<script src>` before the game script, or paste it unchanged into its own `<script>` tag (a playable ad ships as ONE
HTML file, so pasting is the normal case).

It turns a small game into an **interactive ad** (a "playable ad hook") without changing the game's rules: a brand
**pre-roll**, a **tutorial hand** on the core action, an **idle hint** 3 s after the last input, an optional **fail-first
attract demo**, a **session timer**, a **funny-fail banner** with instant retry, an **end card** with ONE call to action,
the **MRAID** lifecycle (start after `ready` and while viewable, pause when not viewable, CTA through `mraid.open`) with a
mock for demos and checks, and a single-file **size report** against a 5 MB budget. The game keeps its own state, input
and drawing; the shell only shows, pauses and ends.

**How it draws.** `frame: 'fit'` (default) puts a brand frame around the game: a fixed full-window background, the game's
canvas centred between a header (logo, brand name, tagline, session ring) and a footer (instruction caption, tries left,
"Playable ad" line), portrait first, landscape works. Only the canvas's inline CSS (position, size) changes; its pixels
and size attributes are never touched. The shell draws on its own overlay canvas (fixed, `pointer-events: none`, device
pixel ratio aware). `frame: 'off'` keeps your page layout and only overlays the canvas.

**How it reads input.** Capture-phase `pointerdown` / `pointerup` / `keydown` on `window`. Every press is counted (first
interaction, idle timer). It consumes presses only in its own moments: the attract demo (a press stops it and starts
the player's turn), the fail banner (a press retries), "Your turn!" and the end card. During play it never consumes
anything, so the game sees every key and tap.

**Honest by construction.** No close button is ever drawn (the ad network owns close) and `useCustomClose` is never
called. The store opens only from a tap (or Enter on the focused button) on the end card's CTA, at least `ctaDelayMs`
after the card appears, and never on the session's first tap. Nothing opens by itself.

**Test flags.** `?auto=1` and `?t=<ms>` (the same flags the game uses) mean autoplay: the pre-roll ends by itself, a fail
banner retries by itself, and the end card does **not** stop the game, so the game's own autoplay still reaches its end.
All timers count fixed-step `update()` time, never wall time, so `?t=&freeze=1` stills equal live play. `?adshell=0` (or
`skip: true`) turns the shell off completely.

## API

`GameDNA_AdShell.create(options)` returns an instance.

| option | meaning |
|---|---|
| `canvas` | **Required.** The game's canvas element. |
| `brand` | `{name, tagline, monogram, logo, colors: {primary, accent, ink, cream, bg: [top, bottom]}}`. Invented brands only. `logo` is an optional loaded `Image`; without it a monogram badge is drawn. Hex colours. |
| `cta` | ONE `{label, url}`. The label starts with a verb ("Play the full game", "Order your cake"), 26 characters max. |
| `texts` | Override words: `preroll`, `watch`, `oops`, `retry`, `last`, `demoWin`, `turn`, `win`, `fail`, `time`, `sub`, `paused`, `replay`, `adTag`. |
| `hint()` | The core action now: `{x, y, gesture: 'tap'|'hold'|'swipe', dx, dy, text}` in the game's **native canvas px** (the hand's fingertip goes there; `text` is the footer caption). Return `null` to hide the hand. |
| `outcome()` | The game's own result, polled every step: `'win'`, `'fail'` or `null`. Return it while the result screen shows; the shell reacts to the change. |
| `onStart()` | Called once, when the ad becomes ready and viewable: put the game straight into play (what the old title confirm did). |
| `onRetry()` | Restart the round (after a fail, after the attract demo, Replay). |
| `onDemo(mode)` | Optional. `'fail'`: let your autoplayer play and lose once in a funny way; `'win'`: play and win; `null`: hand control back. Without it there is no attract demo. Leave it out under the game's URL autoplay (`onDemo: AUTO ? undefined : mode => ...`) so `?auto=1` plays exactly the original run. |
| `onPause()` / `onResume()` | Not viewable / viewable again (mute and resume your audio here). |
| `onEnd(reason)` | The end card appeared: `'win'`, `'fail'` or `'time'`. |
| `onSound(name)` | `card`, `win`, `fail`, `retry`, `cta`, `tap`: play your own sounds (after the first gesture). |
| `score()` | Optional one-line result for the end card ("5 of 5 layers"). |
| `mraid` | The MRAID object; default `window.mraid` when present. |
| `params` | `sessionMs` 30000 (15000-60000), `capMs` 60000, `prerollMs` 1400 (<= 3000), `handMs` 600, `idleMs` 3000, `maxTries` 3, `winMs` 1700, `failMs` 1500, `retryWaitMs` 6000, `ctaDelayMs` 600, `turnMs` 900, `demoMaxMs` 16000, `attract` `'on'`/`'off'`, `frame` `'fit'`/`'off'`, `pixel` `'auto'`/`'on'`/`'off'`, `budgetBytes` 5 MB, `replay` `'on'`/`'off'` (the small Replay link on the end card; keep it on: it is not a second call to action). |
| `skin` | Optional skin id (`skins/skin-api.js`): its accent colour is used when `brand.colors.primary` is missing. |
| `auto`, `skip` | Override the URL flags. `viewport()` / `ctx2d`: for headless checks only. |

| method | |
|---|---|
| `update(stepMs)` | Call first in the game's fixed step. **Returns false when the game must not step** (waiting for MRAID, not viewable, pre-roll, "Your turn!", end card). `if (!ad.update(STEP_MS)) return;` |
| `draw()` | Call last in every render path (also an early-return title or result path). |
| `blocking()`, `phase()` | `wait`, `preroll`, `demo`, `turn`, `play`, `win`, `fail`, `end`. |
| `state()` | Timings and counters: `playMs`, `tries`, `taps`, `handFirstT`, `handVisible`, `idleHints`, `endReason`, `ctaOpens`, `blockedOpens`, `pauses`, `viewable`, ... |
| `sizeReport()` | `{bytes, budgetBytes, external, ok}` for the page as loaded (inline bytes + fetched resources; `ok` needs zero external files). |
| `lastDrawn()` | The rects drawn last frame (css px, `kind`: header, hand, caption, banner, card, cta, replay, text...). |
| `destroy()` | Remove listeners, overlay and frame background. |

Static: `GameDNA_AdShell.lint(config)` (the data rules: hint <= 5 s, idle ~3 s, session 15-60 s, ONE CTA with a verb
label and an http(s) URL, budget <= 5 MB, no custom close, end card tap delay), `measureHtml(html)` (bytes and external
references of a single-file build), `mockMraid({ready, readyMs, viewable, install})` (a recording MRAID 3.0 mock:
`setViewable(bool)`, `fireReady()`, `opened[]`, `customClose[]`).

## Integration (generic)

```js
// <script src="ad-shell.js"></script> (or pasted), then after the game's canvas and state exist:
const ad = GameDNA_AdShell.create({
  canvas,
  brand: { name: 'Northwind Kites', tagline: 'Fly further', monogram: 'N', colors: { primary: '#2f6fd6', accent: '#ffc94a' } },
  cta: { label: 'Shop the kites', url: 'https://example.com/kites' },
  hint: () => ({ x: hero.x, y: hero.y - 8, gesture: 'tap', text: 'Tap to jump' }),   // native canvas px
  outcome: () => (scene === 'won' ? 'win' : scene === 'lost' ? 'fail' : null),
  onStart: () => startGame(),            // the same code the old title confirm ran
  onRetry: () => startGame(),
  onPause: () => audio.suspend(), onResume: () => audio.resume()
});
function step() {                         // the game's fixed step (loop, ?t= replay and autoplay all call it)
  if (!ad.update(STEP_MS)) return;        // waiting, paused, pre-roll or end card: the world waits
  /* ... the game's own update ... */
}
function render() { /* ... the game's own drawing ... */ ad.draw(); }
```

Do not filter or clear the game's own key/pointer state with `ad.blocking()` or in `onStart` / `onRetry` / `onPause` /
`onResume`: `ad.update()` already stops the world, and a key the player pressed during the pre-roll must still be held
when play starts (clearing on window blur is fine). The end card shows ONE call-to-action button and the shell's small
Replay link (keep `params.replay` on; Replay is not a second CTA).

## Common mistakes

| symptom | fix |
|---|---|
| The game runs during the pre-roll or while hidden | `ad.update` is not the first line of the ONE step function, or a second path advances the game. |
| The hero stands still although an arrow is held | The game dropped keys pressed during the pre-roll (a `blocking()` guard or a clear in `onStart`); keep the game's input handlers as they were. |
| `?auto=1` shows the fail demo's lose screen as the end | `onDemo` is passed under the game's URL autoplay; leave it out there (`onDemo: AUTO ? undefined : ...`). |
| The end card has no Replay link | `params.replay` was set to `'off'`; keep it on (one CTA button plus the small Replay link is the design). |
| The hand points at an empty spot | `hint()` returns screen or world px; it must be native canvas px of what is on screen now (subtract the camera). |

## Self-check without a browser

- `ad.update` is the first line of the ONE function that advances the game, so the loop, `?t=` fast-forward and autoplay
  all pass through it; `ad.draw()` ends every render path.
- `onStart` / `onRetry` call existing game code (reset + start); no game helper was deleted or renamed; the old title
  confirm, autoplay and `?t=` paths still exist and still compile.
- `outcome()` reads existing state only and returns `'win'` / `'fail'` on the game's real result screens.
- `hint()` returns native canvas px of something on screen during play (worked example: a 320 x 180 canvas framed at
  374 px wide is scaled 1.17; hint `{x: 160, y: 90}` puts the fingertip at the centre of the framed game).
- One `cta` object, label starts with a verb, `https://` URL; no code opens a URL anywhere else.
- No `useCustomClose`, no close button of your own, no `window.open` outside the shell.
