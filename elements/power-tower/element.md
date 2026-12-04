# P-04 Number climb tower (`power-tower`)

## What it is

A one-screen ordering puzzle and interactive ad mini-game (a "playable ad hook"). A cut-away tower of 2-4 floors; every
room holds a foe or a pick-up with a power number; the hero has his own number on a gold badge. Drag the hero into a room:

- a foe with a **smaller** number is beaten and its number is **added** to the hero's (the number flies from the foe's badge
  into his and counts up); a foe with an **equal or bigger** number bonks him (dazed, stars, an Oops card, instant retry);
- pick-ups change the number: a battery `+N`, twin gears `xN`, a bottle-cap shield (blocks one bonk: the cap pops off and he
  hops back), rusty oil `/N` (a trap); games add their own rules as data;
- a padlocked room (chains and a padlock) refuses him until every room of the floor below is clear;
- beating the boss on the top floor wins the level.

Order is the whole puzzle: take the small foes first, multiply after you have added, swallow the trap while your number is
small. A level is 2-15 s for a player who knows the order. Levels are plain data; a headless solver proves every one.

**The ad signature.** A tutorial hand drags the hero toward the right room within 0.5 s of the first level, the idle hint
returns 3 s after the board goes quiet (never during a fight) and always points at a move that still wins from the current
state; `?auto=1` drags the hero into the stronger serpent first (the funny fail), retries at once and wins.

**Art direction (own, original).** A cozy midnight toy cabinet: a honey-wood cabinet with teal-and-cream striped cubbies in a
deep-indigo bedroom with a moonlit window. The hero is Tinwick, a mint-and-coral wind-up tin robot with amber lamp eyes and a
brass key; the foes are toys come alive (a grumpy dust bunny, a striped sock serpent, a block brute of plain wooden blocks,
the Pillow Baron in a thimble crown). Hand-painted gouache, thin warm-brown line art, warm lamplight from the upper left.
No plant or vine tower, no stick figures, no red floating numbers: numbers sit on cream enamel badges with coloured rims.
Characters, props, backdrop and textures were generated for this element (`art-gen/`, prompts pass `namecheck.py
--require-guard`); the cabinet frame, shelves, chains, badges, the hand, effects and UI are drawn in code.

## Default parameters

| key | default | meaning |
|---|---|---|
| `hintMs` | 3000 | idle hint after this long with no input on a quiet board |
| `tutorialMs` | 500 | the tutorial hand before the first input of the session |
| `hopMs` / `dropMs` | 400 / 220 | the hop into a room (tap / keys) / the short drop after a drag |
| `fightMs` | 1040 | punch at 110-420 ms, impact at 260 ms, the foe pops at 600 ms, the number lands at 940 ms |
| `loseMs` / `blockMs` / `pickMs` / `winMs` | 1350 / 1150 / 820 / 1500 | |
| `botWaitMs` / `botDragMs` | 540 / 720 | autoplay: quiet before it reaches for the hero / the drag (+260 ms grab); the starter's `?auto=1` demo uses `botWaitMs` 240 and `fightMs` 700 (tower 1 fails at 4.0 s and is won at 13.8 s) |
| `retryMs` | 1300 | autoplay retry after a defeat (module only; the starter shows its card 1.5 s) |
| `MAXN` | 99999 | the largest number any order may reach |

## Variants

- **Ad attract** (`auto: 'bait'`): the bait order once (a funny defeat), then the solution.
- **Snappy fights** (`fightMs: 700`, `hopMs: 260`).
- **Patient hints** (`hintMs: 2000`), **Purist** (`hints: 'off'`).
- Content variants are data: new pick-up rules (`apply` + `label`), new foe types (art keys), new levels.

## Interface

- **Needs:** levels as data; a fixed 60 Hz step; pointer down / move / up in world px (360 x 640) or `enter(roomId)` or keys;
  a canvas rect; reactions to `win` / `fail`.
- **Provides:** `create(options)` -> `update`, `drawWorld`, `pointer`, `press`, `enter`, `retry`, `load`, `setAuto`, `state`,
  `actors`, `anchor`, `roomRect`, `badgeRects`, `nextMove`, events; static `solve`, `check`, `play`, `applyPick`, `loadArt`.
- **Starter:** `starter/index.html` ("Tinwick's Toy Tower", 8 towers) with the ADDONS SLOT, `GAME.addPick / addFoe / addLevel`,
  `onHit` hit site, `fx` / `overlay` draw layers, `uiRects`, `anchor`, `hintTarget`, input chain, autoplay, clock / pause /
  hit-stop, run events, `GAME.shipped`, `window.__state()`.

## Screen rules

- The field is 360 x 640 world px at any window size (same seed = same game); phone 390 px: k = 1.08, wide 1280 x 720: k = 1.125.
- Floors: up to 128 px (the boss floor 158 px) high, 10 px shelves; rooms 1-3 per floor across 308 px; characters 44-84 px
  (Tinwick 1.0, dust bunny 0.78, sock serpent 1.0, block brute 1.02, the Pillow Baron 1.38).
- Tinwick stands at 29 % of the room (27 % in a one-room floor), the foe or pick-up at 71 % (66 %); Tinwick's art faces right
  (toward the foe), every foe faces left (toward him); nothing is mirrored.
- Badges: radius 14 (hero 17), text 16 / 19 px bold; inside a room the hero's badge sits left and the foe's right, pushed
  apart and kept inside the room so they never overlap (checked every 3rd frame of the whole autoplay); at the start,
  below the cabinet, the hero's badge sits beside him.
- Text at least 13 logical px (14 css px on a phone); the HUD panel, retry button and cards never cover the tower's rooms
  in play (the cards dim the screen and sit on the half of the tower away from the hero).
- A drag highlights every open room (gold outline), the hovered one brighter; a padlocked room shakes its padlock and
  refuses; the hero glides back when dropped elsewhere.

## Common mistakes

| symptom | fix |
|---|---|
| The hand points at a room that loses after the player went their own way | the hint must solve from the current state (`nextMove()`), not replay `level.solution` |
| The hint appears in the middle of a fight | count the idle time only while nothing moves (`quietMs`), not from the last tap |
| `?t=&freeze=1` shows a different moment than play | every timer, effect and the bot advance in `update()`; draw reads only |
| Numbers overlap when the hero enters a 3-room floor | lay the badges out together per room (`layoutBadges`), never one by one |
| A level is unwinnable or wins in every order | run `node checks/levels.mjs`: it needs a win, a loss and a losing bait |
| The hero walks into a padlocked room | the rule is checked in `resolve()` for every input path (drag, tap, keys, bot) |
| A card does not react to a tap | the whole card (and the dimmed field) is the button; test with touch and with a mouse |

## Acceptance moments

`shots/manifest.json` lists each still with what it must show; `checks/moments.json` verifies the state at each (`src/shots.py`):
1. `?t=500&freeze=1` the title card over tower 1 (Tinwick cheering, Play).
2. `?t=2000&freeze=1` the ad demo's hand drags Tinwick (5) toward the sock serpent (6): the bait.
3. `?t=3300&freeze=1` the funny fail: the serpent lunged, Tinwick knocked back, dazed with stars.
4. `?t=4700&freeze=1` the Oops card ("Sock serpent 6 vs Tinwick 5", Try again).
5. `?t=7400&freeze=1` after the retry: Tinwick (5) punches the dust bunny (3), sparks.
6. `?t=14300&freeze=1` tower 1 cleared: Tinwick (26) cheering in the boss room under confetti, the win card.
7. `?level=3&t=6533&freeze=1` twin gears flying into Tinwick (9 -> x2).
8. `?level=1&auto=0&t=1500&freeze=1` a manual player: the tutorial hand drags Tinwick toward the dust bunny.
`shots/contact.png` is the 3 x 2 sheet of moments 2-7 on a phone; `shots/sheet/power-tower.png` every character alone.

## Checks

`checks/levels.mjs` (levels + mutants), `checks/hints.mjs` (hints + mutant), `checks/flow.py` (fail-first, freeze == live,
tutorial, idle hint, touch and mouse drags, card taps, badges, layout, input held by `GAME.holdInput`; mutants `nohint`, `nobait`,
`nocard`, `noholdinput`),
`tools/sprites/sheet.py --registry checks/facing-set.json`, `tools/sprites/statecheck.py`, the judge probe
`judge/probes/power-tower.js` with the host adapter `judge/hosts/starter-tower.py`.
