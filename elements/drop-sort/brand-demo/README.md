# Brand playable kit: three single-file playable ads

Three interactive ads ("playable ad hooks") built from the **brand playable kit**: the P-02 Sort Rush starter
(`../starter/`) with the P-00 ad shell (`../../ad-shell/module/ad-shell.js`), wired only through the starter's extension
points (the same wiring as `combos/starter-drop-sort+brand-kit/COMBO.md`). One file per skin; the game is identical, only
the skin data, art and call to action change:

| file | skin | call to action (placeholder URL) |
|---|---|---|
| `market.html` | Market Morning (neutral default: fruit, veggies, bakery) | Play the full game |
| `juice.html` | Pipfizz Juice Stand (invented brand) | Find a Pipfizz stand |
| `recycle.html` | Loopkin Recycling Drive (invented brand) | Join the recycling drive |

Pipfizz and Loopkin are invented for this demo; they are not real companies. CTA URLs point at example.com.

## What the viewer gets

- Portrait first (360 x 640 field; the starter's brand strip above, caption strip below); landscape and desktop get the
  starter's side cards (how to play, sort guide).
- The game waits for MRAID `ready` and viewable, then a short brand pre-roll (1.4 s), then play. A tutorial hand points
  at the right bin for the glowing item 0.6 s into play, and comes back after 3 s without input.
- One 40 s round (swipe or tap items into bins; three wrong sorts end it). A strike-out shows "Oops!" and a tap retries
  (3 tries); a win, the last fail or 45 s of play shows the end card with ONE call-to-action button (and Replay).
- The CTA opens only through `mraid.open`, only from a tap on the end-card button, never on the session's first tap.
  No close button of its own; `useCustomClose` is never called. The game pauses while not viewable.
- `?auto=1` plays the starter's ad demo: one funny wrong sort ("Nope!", the item spat back out), then perfect play to
  a three-star win and the end card. This is the fail-first demo; the shell's own attract demo is off, because a 40 s
  round cannot finish inside its 16 s demo window.

## Generic network rules followed

These are the rules the major networks (for example Unity Ads and Meta Audience Network) publish for HTML5 playables in
general; the exact current spec of the chosen network still has to be checked (not verified here, 2026-12-03):

- one self-contained HTML file: every script, the art (WebP data URIs) and the config inline; no external requests,
  fonts are system fonts; sounds are synthesized after the first gesture;
- small: 0.35-0.43 MB each, under the common 5 MB limit and under the stricter 2 MB some networks use;
- MRAID 3.0 lifecycle (wait for `ready`, respect viewability, open the store with `mraid.open`); no auto-redirect,
  no store open on the first interaction, one clear CTA, no fake system UI and no custom close button;
- playable from the first second (no loading wait beyond the 1.4 s brand pre-roll), a result inside 60 s.

**Pending the business side:** which network(s) the ads go to, and with it the CTA call (some networks replace
`mraid.open` with their own function), the store or landing URLs, any required network SDK snippet, and the data-return
format (which events to report: impression, first interaction, round end, CTA tap, and where). The shell already exposes
the moments (`onStart`, `onEnd(reason)`, CTA opens in `state()`); nothing is sent anywhere yet.

When no real MRAID container is present (opening the file in a browser), a mock MRAID from the shell
(`GameDNA_AdShell.mockMraid`) is installed: ready after 300 ms, viewable; it records opens in `window.mraid.opened`.
`?mraid=none` skips the mock, `?viewable=0` starts hidden.

## Rebuild and check

```sh
node elements/drop-sort/brand-demo/src/build.mjs          # -> market.html, juice.html, recycle.html (prints bytes)
uv run --with playwright==1.65.0 python elements/drop-sort/brand-demo/src/check.py [shots-dir]   # -> check.json
```

- `src/build.mjs` reads the starter, `skins.js`, the skin's `art/<skin>-art.js` and the ad-shell module unchanged and
  inlines them; a small data script keeps only that skin; `src/brand-kit.js` (the wiring) and `src/brands.json` (title,
  CTA per skin) go into the starter's ADDONS SLOT. The build fails if a file keeps an external reference or reaches 5 MB.
  Rebuild after any change to the starter, its skins or art, or the ad-shell module.
- `src/check.py` (one headless browser) loads each file at 390 x 844 (touch, dpr 3) and 1280 x 720 (mouse): 0 errors,
  no sideways scroll, the hand within 5 s, hands-off play to the end card with one CTA, the first tap on it opens
  nothing and the second opens the CTA once, and the `?auto=1` demo makes exactly one wrong sort and then wins.
