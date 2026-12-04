# P-01 Pull-the-pin rescue

## What it is

A playable ad hook and a small puzzle system: a cut-away tower of chambers where brass pins hold back sand, water, lava,
sunstones (the treasure) and bramble imps. A tap slides a pin out toward its ring handle; then everything falls and mixes
by fixed-step cell rules: sand piles, water levels out, lava creeps, water touching lava turns both to stone with a puff of
steam, lava melts sunstones and burns imps and the hero, sand piled on an imp buries it. Bodies are solid to grains: sand and stone
slide off her head, and a pile that rises round her lifts her so she stands on top of it; cooled stone slumps into a low
even heap under her; water wades round her at most to the knees (a light tint and the pool's surface line over her legs,
her coat keeps its colour) and never closes over a living head: that is a fail ('The water closed over her head!'). Sunstones that reach the
lamplighter's room stream into her nearest-first. She is saved when she holds the share of sunstones the floor needs and
nothing moves any more; she is lost the moment lava touches her or an imp bites her, or when too few sunstones are left.
Every attempt ends in 2-15 s with a cheer and confetti or a funny fail (singed, frizzled hair and smoke; a startled yelp)
and an instant retry. The ad touches: a tutorial hand on floor 1, an idle hint after 3 s of quiet (never mid-pour), and an autoplay that fails once
in a funny way and then wins.

Floors are data and the same rules run the game, the bot and a headless proof: every pin order is played with the bot's
timing; a floor is valid when at least one order saves her, at least one fails, at most half win, its `solution` wins in
1.5-60 s and its `bait` order fails.

**Art direction (original):** a cozy storybook seaside: a honey-sandstone lighthouse cut away at dusk over a teal sea; a
lamplighter girl in a mustard coat with a teal scarf, brass goggles and a lantern; round mossy bramble imps; amber
sunstones; thin plum line art, soft cel shading, warm light from the upper left. Characters, props, backdrop and textures
were generated for this element (`art-gen/`); materials, pins, effects and UI are drawn in code. It
avoids the common look of this ad format on purpose: its own place, characters and palette.

## Default parameters

| key | default | meaning |
|---|---|---|
| `pullMs` | 260 | a pin slides fully out in this time |
| `foeEvery` | 5 | an imp hops one cell every 5 frames (12 cells/s) |
| `collectPerStep` | 3 | sunstones taken from her room per frame (nearest first) |
| `hintMs` | 3000 | the hint hand shows after this much idle time (`hints` on) |
| `settleMs` | 400 | how long nothing must move before a win |
| `auto` | off | `bait` (fail once, then win), `solve`, `random` |

World: 64 x 100 cells of 4 px (256 x 400). Hero box 7 x 12 cells, imp 7 x 7. Pickup reach 4 cells beside her.

## Variants

- **Ad attract** (`auto: bait`): the first try pulls the bait order (floor 1: the lava pin) and fails, retries after
  1.3 s, then plays the solution.
- **Snappy** (`pullMs` 160, `collectPerStep` 6), **slow imps** (`foeEvery` 9, `hintMs` 2000), **purist** (`hints` off).
- New materials as data: the starter README adds bog water (a slow liquid that also cools lava) and a ninth floor.

## Interface

Needs: floors as data, a fixed 60 Hz step, a tap or a key per pull, a canvas area, somewhere to go on win / fail.
Provides: `create / update / tap / pull / retry / load / drawWorld / drawUI / state / actors / anchor / pinRect`, static
`simulate / solve / check` in node, events `level, pull, pinOut, react, collect, foeKill, bite, heroHit, land, win, fail,
retry`. Starter: `GAME.addons` hooks, `GAME.addMaterial`, `GAME.addLevel`, `GAME.check`, `GAME.shipped`, flags for the
built-in cards, HUD and hint row (module and starter READMEs).

## Screen rules (CSS px unless said)

- The tower keeps its 256 x 400 aspect, as large as fits: phone 390 x 844 -> about 380 x 594, with the floor strip (44 px
  badges), the sunstone meter (38 px) and the retry button (40 px) above it and the hint row (46 px) below; nothing of the
  HUD overlaps the tower (`checks/flow.py` layout at 390, 500 and 1280).
- Pins: two cells (8 world px) thick, a ring handle 13 world px past the out end; a tap within 24 CSS px of a pin pulls it.
- Text: 13-26 px, cream with a plum outline, on plum or wood panels; cards open 0.7 s (fail) / 0.9 s (win) after the event
  so the burn, the bite or the confetti is seen, and say the cause in words.
- Characters: the lamplighter is drawn front three-quarter (never mirrored); imps face the hero (mirrored art: no gear, light
  from the top left); an imp hops (crouch, hop, idle frames) and never slides; a burned imp turns to the charred pose, smokes,
  sinks and fades; grains never rest on her head.
- One clock: the 60 Hz step; stills under `?t=&freeze=1` equal live play (state, and fewer than 50 pixels off by > 8/255).

## Common mistakes (symptom -> fix)

- The floor ends on its own -> a material starts in her room or over an open drop: `check()` reports "ends without a pull".
- Every order wins -> the danger never reaches her (a curb too high, too little lava): `check()` reports "trivial".
- Lava creeps over the sunstones -> less lava or a curb (2 cells: imps step over it, lava stops).
- Autoplay hangs -> the floor never settles (an imp blocked but "moving"): the bot only pulls when everything is quiet.
- The win shows before the pour is seen -> keep `collectPerStep` low (1-4): sunstones stream in nearest-first.
- A character drawn inside sand or stone, or with water at her chin -> bodies are solid to grains (she rides up on a pile,
  grains slide off her head, a buried imp is gone under the pile, its leaf tip poking out) and a head under water drowns;
  a floor holds only the water its lava needs, so a pool rests at most at her knees; stone slumps flat (no notch round
  her); a falling mass parts round her head and cooled stone pours through a side opening beside her, never as a slab
  over her (no slot round her); `node checks/bodies.mjs` checks every step of every pin order and of the autoplay (mutants: the old behaviour, no
  drowning rule, the r5 floors 2 and 4 with water at her chin, r5 stone with a notch, the r6 slab slot).
- Water over a wading body washes it out -> only a light tint and the surface line are drawn over her wet rows;
  `checks/wade.py` measures her coat wet against dry on frozen frames of floors 2, 4 and 7 (mutant: the r5 see-through pool).
- `tools/sprites/statecheck.py` warns "asset imp not in the kit draw trace": expected; the imps are drawn by the module
  itself (not through the demo kit), so the trace never lists them. They are checked by facing in `actors()` and on the sheet.

## Acceptance moments

Starter (`starter/index.html`, `?auto=1` timeline; phone 390 x 844 and 1280 x 720):
- A `?t=600&freeze=1`: the title card over the first floor.
- B `?t=2600&freeze=1`: floor 1, the autoplay hand gliding to the lava pin (the bait).
- C `?t=5700&freeze=1`: the funny fail: lava around her, scorched pose with smoke, the "Oops!" card with the cause.
- D `?t=10000&freeze=1`: floor 1 won after the retry: cheer pose, confetti, the meter full (then floor 2 starts).
- E `?level=3&t=4300&freeze=1`: floor 3, lava pours on the imp (charred pose, smoke) before the gate.
- F `?level=2&t=7000&freeze=1`: water on lava turning to stone with steam.
Demo (`demo/index.html`): `?t=2600&freeze=1` (the hand and the lava pour), `?level=4&auto=solve&t=5200&freeze=1`, and
"Prove this floor" listing every pin order with saved / scorched / caught / melted.

Checks: `node checks/levels.mjs` (8 floors proven, determinism, 9 mutants caught), `node checks/bodies.mjs` (no body in
material or under water at any step, no pool above her knees, no notch, no slot while a mass falls; 5 mutants), `checks/wade.py` (her coat keeps its
colour when she wades, floors 2, 4, 7; mutant r5), `node checks/hints.mjs` (obeying the hint hand the moment it shows wins
every floor; the idle clock runs only while the board is quiet; mutant: the r7 tap-based clock), `checks/flow.py` (autoplay fails floor 1
once then wins all, attempts 1.5-60 s; freeze == live at 4 moments; tutorial hand and idle hint timing; tap / Z / R and touch
taps on the cards; layout at 3 sizes; mutants notap, nohint, nobait, wallclock each caught).
