# P-00 Ad playable shell

## What it is

A wrapper that turns a small game into an interactive ad (a "playable ad hook"). The game keeps its own rules, state,
input and drawing; the shell only shows, pauses and ends:

1. **Wait** until the ad container is ready and viewable (MRAID `ready`, `viewableChange` / `exposureChange`; the page
   visibility when there is no MRAID). The game does not step.
2. **Pre-roll** (1.4 s): the game's first frame under a brand badge and name; any tap skips it.
3. **Attract demo** (optional, when the game gives `onDemo`): the game's autoplayer loses once in a funny way ("Oops!"),
   then wins ("Like this!"), then "Your turn!". A tap at any time stops it and starts the player's turn.
4. **Play** with a tutorial hand on the core action (within 5 s of the start), a caption, tries left and a session ring;
   after the first input the hand returns whenever the player is idle for 3 s.
5. **Fail**: an "Oops!" banner and "Tap to try again" (instant retry); after the last try, the end card.
6. **Win**: confetti and "You did it!", then the end card.
7. **End card**: brand badge, headline, score line, ONE call-to-action button (a verb) and a small Replay link.

Honest ads only: the shell never draws a close button (the ad network owns close), never calls
`useCustomClose`, never opens the store before a user tap after the first one or without a tap on the CTA, never
imitates system UI and never says the mini-game is another product's content. The brands in the demo are invented.

Art direction of the demo (Tall Order): a warm, sunlit painted bakery with glossy hand-painted cake layers (generated
original art, no characters), and a clean modern card UI drawn in code (rounded cream panels, raspberry and honey
accents, a white cartoon hand with a dark outline). No mascot, no rescued hero, no room cut-away.

## Default parameters

| param | default | rule |
|---|---|---|
| `sessionMs` | 30000 | 15000-60000 ms of play |
| `capMs` | 60000 | hard cap from start to the end card |
| `prerollMs` | 1400 | <= 3000 |
| `handMs` | 600 | pre-roll + hand <= 5000 (first prompt by 5 s) |
| `idleMs` | 3000 | 2500-3500 |
| `maxTries` | 3 | >= 1 |
| `winMs` / `failMs` | 1200 / 1500 | celebration / banner before the end card |
| `retryWaitMs` | 6000 | a fail banner without a tap ends in the end card |
| `ctaDelayMs` | 600 | >= 300: the end card ignores CTA taps this long |
| `attract` | on | needs `onDemo` |
| `frame` | fit | `off` = overlay over the canvas only |
| `budgetBytes` | 5 MB | single-file budget |

## Variants

- Brand mini-game (default): 30 s, attract demo on, three tries.
- Short and sweet: 15 s, one try.
- No attract demo: play starts after the pre-roll.
- Overlay only (`frame: 'off'`): the page layout stays; the overlay covers the canvas.

## Interface

Needs: the game's fixed step gated by `ad.update(STEP_MS)`; `ad.draw()` last in every render path; `hint()` (native canvas
px, gesture, caption), `outcome()` (`'win'` / `'fail'` / `null`), `onStart`, `onRetry`; optional `onDemo(mode)`,
`onPause`, `onResume`, `onEnd`, `onSound`, `score()`.

Provides: the frame and overlay, the MRAID lifecycle, `state()` (phase, timings, taps, hand, idle hints, end reason, CTA
opens), `lastDrawn()`, `sizeReport()`, static `lint(config)`, `measureHtml(html)`, `mockMraid()`.

## Screen rules

- Portrait (W < H): header 66 px (badge, brand name, tagline, tries hearts, session ring), game centred, footer 86 px
  (caption pill 36 px, "Playable ad" line 10 px). Landscape with at least 190 px each side: no header; a brand panel on
  the left, the session ring, tries and caption on the right. Narrower landscape: a 48-58 px header and the caption over
  the bottom of the game.
- Pixel-art canvases (<= 480 px wide) scale by an integer when the scale is 2 or more, else fit.
- The hand is 54-92 px, its fingertip clamped inside the game rect; text never overlaps (checked at 390x844, 844x390,
  1280x720, 1280x900 for every moment); nothing scrolls sideways.
- End card: 360 px wide max, 26 px radius; compact layout below 420 px of height (smaller badge, lines dropped before
  they touch the button); the CTA is 52-58 px tall.
- Every timer counts `update()` time only; every frame redraws from a reset context; `?t=&freeze=1` equals live play.

## Common mistakes

| symptom | fix |
|---|---|
| The game moves during the pre-roll or while hidden | `ad.update` is not the first line of the step, or another path advances the game |
| The end card never comes in `?auto=1` | `outcome()` never returns `'win'` / `'fail'`; read the game's own end scene |
| The hand points at nothing | `hint()` returned screen px instead of native canvas px |
| The first tap opened the store | own code calls `window.open`; only the shell opens the CTA |
| Two logos / an old title on top | `onStart` must start play (the old title confirm), not show the title |
| Stills differ from play | context state (lineJoin, alpha) leaking between frames; the module resets it, do not draw on its overlay |

## Acceptance moments

`demo/ad.html?t=<ms>&freeze=1<extra>` (shots/moments.txt; checks/state.json confirms each event):

1. 800: pre-roll, badge and brand name over the first frame.
2. 2400: attract demo, "Watch!", hand on the swinging layer.
3. 6400: the demo's fail, "Oops!", cake splat on the counter.
4. 14600: the demo's win, "Like this!", five layers and the cherry.
5. 17000: end card (win), "Sweet stack!", one CTA "Order your cake", Replay.
6. 3200 `&attract=off`: play with the tutorial hand and caption.
7. 6800 `&attract=off&bot=fail`: the fail banner with "Tap to try again" and tries hearts.
8. 18000 `&attract=off&session=15`: end card "Time's up!".
9. 17000 `&brand=kettlebloom`: the second invented brand (colours, name, CTA "Book a table").
10. 4200 `&attract=off&hideAt=3000`: hidden, the game paused under a pause badge.
