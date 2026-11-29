# C-13 Radial menu with slow motion

## What it is

A quick-select ring for real-time games. The player holds a key (default Q), the right mouse button or a round touch button (or long-presses the screen); after a short hold a ring of 4-8 slots (weapons, items, spells, actions) springs open around the hero. While it is open the world runs in slow motion (default 0.2x: on a fixed-step game the world runs one step in five), the scene dims and greys out except for a lit circle around the hero, and the player points at a slot with the arrow keys / WASD / number keys, a gamepad stick, the mouse angle or a finger drag. Releasing uses the highlighted slot (`onSelect`). A quick tap never opens the ring (`onTap`, e.g. "use the equipped item"); Escape, a click outside the ring or a second finger cancels. The ring opens and closes with spring motion, glides to stay inside the view near edges and off the HUD, and shows the highlighted slot's name and count on a plate. All state advances in `step()`, so `?t=&freeze=1` stills equal live play.

## Default parameters

| key | default | range |
|---|---|---|
| slowmo | 0.2 | 0.1-0.3 (0.02-1 accepted) |
| slots | 6 | 4-8 (the game passes its own list) |
| holdMs | 180 ms | 0-400 |
| dim | 0.5 | 0-0.8 |
| desat | 0.85 | 0-1 |
| key | q | any letter / digit, shift, tab, space |
| mouse | right | right, off |
| touch | auto | auto (coarse pointer or after the first touch), on, off |
| longpress | on, 420 ms | 150-1500 ms |
| spring | springy | springy, snappy |
| style | auto | auto (pixel when the view is <= 270 px tall), pixel, smooth |

## Variants

- **Item wheel (default)**: 6 slots, 0.2x.
- **Four quick tools**: 4 slots, 120 ms hold, snappy motion.
- **Eight-spell ring, near stop**: 8 slots, 0.1x, stronger dim.
- **Light touch**: 0.3x, light dim and desaturation (the world keeps reading clearly).

## Interface

Needs: the fixed step (`if (!radial.step(STEP_MS)) return;` right after input reading, before the autopilot and world update, also in `?t=` fast-forward); a neutral input object while `radial.capturing()`; `anchor()` = hero centre on screen (camera subtracted); `uiRects()` (HUD, open dialog); `canOpen()` (false on title, pause, menus, dialogue, end screens); `slots` (up to 8 `{id, label, icon, count, disabled}`); `onSelect(slot)`; `radial.draw(ctx)` last in render; `radial.clear()` on new game / scene change.

Provides: the world-time gate and `scale()`; selection by every input method; `onSelect`, `onCancel`, `onTap`, `onOpen`, `onClose`; the backdrop, ring, plate, badges, icons and touch button drawn in code (pixel and smooth looks); `state()`, `stats()` (`opens, selects, cancels, taps, openSteps, runOpen, skipped, swallowed, clamped, noAnchor, errors, byMethod`), `lastDrawn()`.

## Screen rules

- Slot 0 at the top, the rest clockwise (the equipped slot carries a small gold pip at its lower left; the gold wedge inside the ring points at the highlighted slot), evenly spaced (6 slots: every 60 degrees). Ring radius about 0.2 x the shorter view side (pixel: 29 px on 256x144, 45 px on 256x224), grown so 8 slots never touch.
- Pixel look: slot plates radius 10 px (12 when highlighted), 12x12 icons with a 1 px outline, 5x7 font, every coordinate a whole pixel. Smooth look: slot radius 23 px at 360 px tall (scales with the view), vector icons, 14 px bold system font.
- Ring plus plate kept >= 3 px (pixel) / 8 px (smooth) inside the view and off every `uiRects` rect; when that shifts the ring so far that slots would sit on the hero (offset > R - slotR - 14 px), the ring moves clear of him (centre >= ring extent + 12 px away, pixel) and a dotted tether points from the ring to him; nothing the ring draws ever covers the hero; the plate goes below the ring, or above when the bottom has no room; the centre glides after the hero (30 % per step), never jumps.
- Backdrop: desaturate up to 0.85 and dim up to 0.5 outside a lit circle of 11 px (pixel, 3 soft steps of 3 px) / 26-70 px (smooth, gradient) around the hero; never over `uiRects`.
- Timing: open after `holdMs`; spring K 0.2, damping 0.66 per 60 Hz step (slots overshoot about 8 % in size, the ring radius never passes its rest value); closing fades at x0.8 per step (gone in about 0.25 s); world speed eases to `slowmo` at 35 % per step and back to 1 after release; label crossfade (old out, then new in) over 8 steps with a 4-step minimum dwell.
- Selection: keys and stick are sticky (letting go keeps the slot); mouse and touch are positional (inside 0.42 x radius clears the highlight, so release cancels; faint dots from the hub show the pointer direction). A release over no slot cancels and the next hold opens at once; Escape / click outside / second finger swallow only their own release. The name plate slides in (6 px) and fades with the open amount.

## Common mistakes

| symptom | fix |
|---|---|
| The world runs at full speed with the ring open | `step()` called but its result ignored, or called from render; return early on `false` in the fixed step. |
| The hero keeps walking while the ring is open | the world still reads the held-key set; pass neutral input while `capturing()`. |
| Timers or the clock keep counting in slow motion | they sit above the gate; move them below it. |
| The ring appears in the wrong place / far from the hero | `anchor()` returns world coords; subtract the camera (and add a HUD offset if the field is drawn below the HUD). |
| The ring opens on the title or in a dialog | `canOpen()` missing or too permissive. |
| A key press used to pick also attacks after release | the game reads taps on a skipped step; the module swallows key-downs while open, so the game must read input only through its own handlers (no extra listeners added for the ring). |
| `?t=&freeze=1` differs from play | something advances in render; keep all ring logic in `step()`. |

## Acceptance moments

1. `?t=1000&freeze=1`: the hero walks right with walk frames; two slimes hop in from the right, two bats circle; ring closed, HUD clock 1.0X.
2. `?t=1610&freeze=1`: Q held past the hold time: the ring springs open around the hero, slots growing outward, the scene starting to dim.
3. `?t=2200&freeze=1`: up-right on the arrow keys: Bow highlighted (gold rim, pointer wedge, BOW X12 plate), scene dim and grey outside the lit circle, HUD clock 0.2X.
4. `?t=2700&freeze=1`: Q released: the hero faces the slime holding his bow and the arrow flies at it; the ring has faded out; the world speeds back up.
5. `?t=5900&freeze=1`: right mouse button held: the drawn pointer has swung onto the Bomb slot (down-right), highlighted.
6. `?t=7100&freeze=1`: the bomb thrown on release explodes between the slimes: fireball, shock ring, debris, the slimes flash white as they are blown away, a scorch mark stays.
7. `?t=8800&freeze=1`: a finger held on the round button bottom-right has dragged the selection onto the Potion slot (bottom); a hollow touch ring keeps the potion icon readable.
8. `?t=9300&freeze=1`: the potion healed the hero: +2 above his head and green sparkles, the two refilled hearts blink.
9. `?t=11000&freeze=1`: Q held again, Fire highlighted (down-left).
10. `?t=11500&freeze=1`: Escape cancelled: the ring fades out, no fire was cast.
11. `?t=14400&freeze=1`: the hero at the right edge: the ring sits fully on screen to his left with a dotted tether to him (no slot covers him), Shield highlighted, plate below the HUD.
12. `?t=15000&freeze=1`: the shield ward shimmers around the hero.
