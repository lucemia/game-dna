# P-03 Pick a door (playable ad hook)

## What it is

An interactive ad mini-game for the moment **between two scenes** of any game (after a wave, a fight, a room, a level):
the world pauses and a lantern-lit stone hall rises with two or three doors. Each door hides an outcome from plain data:
a **reward** (a chest of gold, a tonic, a gem, the way out), a **trap** (spikes, a flame jet, falling rocks) or a **funny
fail** (a boxing glove on a spring, a bucket of water, a broom closet). One tap (or arrows + Z) opens a door; it swings
open, the outcome plays out, and **the game applies it with its own heal, gold and damage code** (`onOutcome`). A wrong
door is boarded up with two planks and the player picks again; the right door shows WELL PICKED! and the game goes on to
its next scene (`onDone`). After 3 s without input a pointing hand taps the door under the cursor. The autoplayer (demos,
`?auto=1`) opens a funny door first, then the right one: the "fail once, then win" signature of playable ads.

This is a playable ad hook: used in a brand ad, the mini-game IS the ad (for example a product quiz:
"which door hides the right product?"); it never claims to be the content of another product. It works on its own inside
any game, and inside the P-00 ad shell when the shell is present.

**Art direction (own):** a storybook stone hall at night, warm lantern light on plum-grey masonry, four painted door
types (oak planks with iron bands, studded iron, crimson with a round window and gold trim, sea-green with a shell
emblem), gold name plaques with Roman numerals, a red title ribbon. Outcomes are chunky toy-like props with soft
highlights. The pixel look runs the same drawing through a palette pass (16-bit ramps, ordered dither on soft edges, a
1 px dark outline) and a 5x7 font. No character art in the module; the demo uses the library's own sword hero and painted
places.

## Default parameters

| key | default | |
|---|---|---|
| `when` | every time the game moves on from one scene to the next (a cleared wave, a won fight, a new room) | required, the designer's words |
| `sets` | built-in | five sets: WHICH DOOR?, ONE DOOR LEADS OUT, FIND THE TONIC, LEFT OR RIGHT?, THE LAST VAULT |
| `seed` | 1 | door order: seed + opening count only |
| `retry` | on | wrong door: boarded up, pick again (`off`: one pick, then go on) |
| `shuffle` | on | |
| `autoPick` | failFirst | `correct`, `first`, `random` |
| `look` | auto | pixel below 300 px tall, else HD |
| `dim` | 0.6 | |

Timing (ms at `speed` 1): doors rise 420, approach 220, swing open 460, outcome hits 320 after the door is open
(`onOutcome` then), outcome shown 1400, board-up 520, win 950, lose 1000, fade 380; idle hint after 3000 without input;
autoplayer dwell 1000 then 280 per cursor step. One opening: 3.4 s for a right first pick, about 9.5 s for fail-first.

## Variants

- **Ad hook** (`retry: on`, `autoPick: failFirst`): fail once in a funny way, then win.
- **One gamble** (`retry: off`): one pick decides, wrong or right, then the game goes on.
- **Fixed order** (`shuffle: off`): doors as written (tutorials, product quizzes with a fixed layout).
- **Pixel console** (`look: pixel`) and **light dim** (`dim: 0.3`).

## Interface

Needs: the one place where the game moves on to its next scene (replaced by `open()`, the move-on runs from `onDone`);
the game's own heal, gold / score and damage functions with its death check (`onOutcome`); `update(step)` every fixed step,
also while busy and in the `?t=` loop; keydown and pointerdown routed to `key()` / `tap()` first; the native view size;
HUD rects (`uiRects`) and the hero box (`avoid`).

Provides: door sets as data with `check(sets)`; the hall, doors and ten outcome animations (HD vector and pixel);
`busy()`; a seeded door order; `simulate()` and `layout()` for headless checks; `pixelate()` for a scene in the same
pixel look; `onOutcome(outcome, info)` and `onDone(result)` for other elements (toasts, damage numbers, P-00's end card).

## Screen rules (exact numbers)

- Hall: height `min(0.74 H, free band)` where the band excludes UI rects wider than 45 % of the view; width from the
  doors: door height 0.58 of the hall, door width 0.52 of the door height, gaps 0.62 door widths; narrower views shrink
  the doors (gaps >= 0.32 door widths) and the hall height follows. `u` = hall height / 100.
- The hall never overlaps a full-width HUD bar; narrower UI rects cost 8x their overlap and `avoid` boxes 1x in the
  placement search (7 rows x 3 columns), so it sits clear of the HUD and of the hero when it can.
- Door signs sit above each arch, at least 4 u below the title ribbon (checked for 2 and 3 doors at six view sizes).
- Text: HD title 6.4 u, result plate 5.6 u, door signs 4.6 u, 800 weight with a dark outline; pixel 5x7 font at an integer
  scale >= 1 with a 1 px outline. At 390 px wide (demo portrait) the title is 20.8 CSS px, the signs 14.9 CSS px.
- Lanterns between doors shrink with the gap and are left out below 0.55 of their size (never under a door frame).
- The cursor door glows (gold halo) and bobs 1.5 u; the result plate pops in (overshoot) above the opened door; a trap
  flashes the hall red for 140 ms; a funny fail shows a yellow star burst.
- Dim behind: `dim` x the rise / fade alpha; the game's HUD stays visible (only dimmed).

## Common mistakes (symptom -> fix)

- The game moves on while the doors are still open -> the old move-on still runs next to `open()`; move it into `onDone`.
- Doors open but HP / gold never change -> `onOutcome` is empty or writes a copy; call the game's own heal / gold /
  damage functions with `o.amount`.
- A trap ends the run at full health -> trap amounts too big for the game's HP; keep them small (one trap never kills).
- The hall freezes mid-swing -> `update()` is skipped while `busy()`; call it every step, also in the paused branch and
  the `?t=` loop.
- Keys move the hero behind the hall -> `key()` / `tap()` are not first in the handlers, or the world is not paused.
- `?auto=1` stalls at the doors -> the game's autopilot waits for the scene change; pass `autoplay: true` (the module
  picks) and keep the autopilot out while `busy()`.
- The hall covers the HUD -> `uiRects()` returns nothing; give the HUD bars in native px.
- Blurry pixel doors -> the canvas is scaled with smoothing; set `image-rendering: pixelated` on the game's canvas.

## Acceptance moments

`?t=<ms>&freeze=1` stills of the demo (`?auto=1` is implied by `freeze`; seed 3), events from `checks/state.json`
(each one verified from `window.__state()` by `checks/shoot.py`):

1. `t=2700` choose: the hall in the moonlit ruins, three doors, the cursor door glowing, the hint hand tapping it; the hero
   in front, facing the doors.
2. `t=4450` funny fail: door III open, a boxing glove on a spring bursts out with speed lines and a star burst, BONK! plate.
3. `t=6400` wrong door boarded: two planks across door III, TRY ANOTHER DOOR, the cursor on the nearest closed door.
4. `t=8700` reward: door I open, a chest with a gold glow and coins flying, +30 GOLD plate, the gold counter climbing, the
   hero cheering.
5. `t=12250&autoPick=first` trap (lantern market, the autoplayer opening doors from the left): a fire bursts from the
   crimson door, -8 HP plate, the hall flashes red, the hero recoils, the health bar drops.
6. `t=44000` end card: VAULT CLEARED!, the gold total, doors opened and wrong, one PLAY AGAIN button.
7. `t=16450` the way out: daylight, a meadow and a path behind the sea door, THE WAY ON.

Phone (390 x 844, portrait layout): moments 1, 2 and 4. Pixel look (`look=pixel`, 256 x 144): moment 4.
