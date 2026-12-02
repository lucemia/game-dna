# B-17 Hex territory war

## What it is

A turn-based territory war on a strategy map seen from above. A seeded generator grows a fictional archipelago on a pointy-top hex grid (odd-r offset rows): 2-4 islands of 300-900 land hexes with deep sea, shallows, beach, plains, grassland, forest, hills, mountains, lakes and rivers, drawn in code with relief bevels, forest and mountain glyphs and coast foam. The land is split into 24-60 regions by a seeded, terrain-weighted flood fill (borders follow ridges and woods); regions touching by a hex edge are adjacent, and dashed sea routes (with a small boat) join every island to the rest. 3-6 fictional factions share the regions; each region shows a troop pill in its faction's colour with the faction's crest, its name (by zoom), a faction tint over the terrain and thick borders where factions meet.

Each turn a faction gets reinforcements on its frontline (max(3, regions / 3)), then attacks: from one of its regions with 2+ troops into an adjacent enemy region (or across a sea route). The battle is fought in rounds with a seeded roll; the defender's weight per round is the defender edge (1.2) times the target's terrain defense (mountains 1.55, hills 1.3, forest 1.15, plains and grassland 1, beach 0.95). The survivors move in on capture and one troop stays behind. Computer factions act after the player in a fixed order, each with up to 4 attacks, best odds first. Win: own every region; lose: no regions left; at the turn limit (30) factions rank by regions held.

The rules resolve at once into an event stream (turnStart, reinforce, attack, round, capture, hold, eliminated, turnEnd, end) and the screen plays it back: a turn banner with the faction's crest and its +N, "+N" pills floating up from the reinforced regions, a curved arc with a dashed flow and an arrow head from attacker to target, crossed blades over the target while the rounds run, troop counts ticking down round by round with a spark on the side that lost, then a white capture flash, a ring and the colour cross-fading to the new owner (or "Held"). A playback hook lets an add-on set every event's duration, pause or skip; the starter has one fixed speed and Skip (Space). Drag pans, the wheel and two-finger pinch zoom; animations stay anchored to their regions. Seeded and frame-stepped (`?t=&freeze=1` equals live play), with autoplay for every faction. The starter, The Tidebreak Isles, is a full war of four houses with a title, the war and a result card.

## Default parameters

| key | default | meaning |
|---|---|---|
| `factions` | 4 | factions in play (3-6), the first one is the player and moves first each turn |
| `edge` | 1.2 | defender weight in each round, times the target's terrain defense |
| `reinfMin`, `reinfDiv` | 3, 3 | reinforcements at turn start: max(reinfMin, ceil(regions held / reinfDiv)) |
| `aiAttacks` | 4 | attacks per computer turn (autoplay plays the player's turn with 6) |
| `turns` | 30 | turn limit, then rank by regions (ties: troops) |
| `islands` | 0 | 2-4; 0 = by seed |
| `land` | 560 | land hexes (300-900) |
| `regions` | 0 | 24-60; 0 = land / 14 |
| `speed` | 1 | playback speed (x 2.6 under autoplay) |
| `labels` | auto | region names by zoom (`on`, `off`) |
| `follow` | on | the camera glides to a computer battle that is off screen (not within 2.5 s of the player's own pan) |

Rules constants: a round removes a defender with probability a / (a + d x edge), else an attacker; the attacker sends all but one; a region holds at most 99; reinforcements go one at a time to the frontline regions with the fewest troops (ties: lower index); the computer's next attack is the largest margin (troops - 1) - defenders x edge > 0. Start: capitals far apart on the region graph, then each faction in turn claims the free region next to its land, 3 troops per region on average.

## Variants

- **Standard**: 4 factions, 560 land hexes, about 40 regions, 30 turns.
- **Big war**: 6 factions, 900 hexes, 60 regions.
- **Fortress isles**: edge 1.6, at least 4 reinforcements: slow, defensive wars.
- **Quick skirmish**: 3 factions, 360 hexes, 12 turns.
- **Aggressive computer**: 8 attacks per computer turn.

## Interface

Needs: a fixed 60 Hz step and a seed per war, key / pointer (ids for pinch) / wheel input while the war runs, a canvas in logical px (best = CSS px), a place to go when it ends; optional factions and terrains as data.

Provides: `create(options)` -> `start`, `update`, `drawScene`, `drawUI`, `key`, `pointer`, `wheel`, `setAuto`, `setView`; commands `attack`, `endTurn`, `select`, `skip`, `focus`; `onEvent` (rules time) and `onShow` / `onShown` (display time) for every event, `onHit(ev)` per battle round as shown (`{target 'r12', side, amount, hpBefore, hpAfter, from, to, attacker, round, x, y}`), `onEnd(result, info)`; the playback hook `setPlayback({duration(ev, baseMs), paused()})`, `pending()`, `showing()`; `anchor('r12')` (live troop pill), `unitRects()`, `uiRects()`, `fieldRect()`, `state()`, `actors()`, `rules()`, `shown()`, `map()`, `odds(a, d, edge)`; `GameDNA_HexTerritoryWar.generate(...)` for the map alone. The starter adds `GAME.addFaction`, `GAME.addTerrain`, `GAME.setPlayback`, `GAME.skip`, `GAME.focus`, `GAME.pending`, `GAME.addons` hooks, `GAME.held`.

## Screen rules (logical px = CSS px)

- Map: hex radius 10 world px, 46 x 34 cells; the camera fits the land's bounding box into the map area (x 0.97), zoom 0.8x-3.5x of that, and the view stays on the land; phones (under 620 px) start at up to 2.6x (the land fills the height), centred on the player's land. The terrain is a cached bitmap at 2-4x world scale, drawn hex by hex (only the visible ones) when zoomed in past 1.3x the cache.
- Hexes: terrain colour shaded by elevation (+-8%) and a per-hex jitter, a bevel light on the upper-left edges and shade on the lower-right ones, glyphs: 3-4 trees (conifers and broadleaves) per forest hex, 1-2 shaded peaks with snow caps per mountain hex, 1-2 humps per hill hex, grass tufts, field lines, sand dots. Coast: a wet-sand line on land, a white foam line 0.9 px and a dashed one 3.4 px out into the water; shallows within 2 hexes of land; rivers widen downstream (1.2 -> 3.4 px).
- Factions: tint 30% over the terrain, a 7 px inner glow band in the faction colour along borders with other factions and the coast, a 2.6 px dark border between factions, a 1.1 px dashed line between regions of one faction (all widths in screen px). Captures cross-fade the tint over 80% of the capture event.
- Troop pill: 18 px high (x 0.85-1.45 with zoom), crest disc on the left, a bold white number; it pops 22% when the number changes. Under 7.5 px hex radius on screen the pills drop the crest. Names: serif 11 px (x zoom scale) under the pill, shown when the region is wider than 34 px on screen and the name does not touch another name, any pill or a panel; they fade in and out over 140 ms.
- Arc: a quadratic curve from the attacker's pill to the target's, bulging up by 0.32 x distance + 12 (max 90) px, 7 px dark under-stroke, 4.6 px faction stroke, a 2 px dashed light flow moving toward the target, a 13 px arrow head; it grows over the attack event, then crossed blades in a faction disc sit 21 px above the target pill while the rounds run; it fades out over 380 ms after the result.
- Turn banner: top of the map area, 380 x 54 px, faction colour strip, crest, "TURN n" (and "YOUR MOVE"), the faction name in a 19 px serif, a green "+N troops" chip; slides in 14 px and fades over the first 18%, fades out over the last 20%; at least 900 ms.
- Wide layout (620 px and up): faction panel top right (170-210 px wide: turn n / limit, one row per faction with crest, name, share bar, regions and troops; the current faction's row glows; eliminated factions greyed and struck through), region card under it, terrain legend (each land terrain with its defender multiplier) above the Skip and End turn buttons (34 and 42 px high), help line and + / - buttons along the bottom. Phones: a 48 px top strip (turn, one chip per faction), a 58 px bottom bar (two-line help, Skip, End turn), two-finger pinch instead of zoom buttons, the region card above the bottom bar. With no region picked the wide card shows the last battle (or how to play). Text never gets cut: it shrinks to 75% and wraps first (`checks/text-fit.py`). The End turn button becomes Stop autoplay under autoplay and New war on the result card. All text 9.5-22 px at CSS size.
- Result card: centred on the map, the map dimmed 50%: title (THE ISLES ARE YOURS, VICTORY, DEFEAT, DRIVEN FROM THE ISLES), the reason, the ranking with crests, regions and troops.

## Common mistakes (symptom -> fix)

- Taps select the wrong region or none -> pointer coordinates in page px; pass logical px and a pointer id per finger.
- The war differs between a phone and a desktop -> the seed or the rules depend on the view; only the camera may.
- A `?t=` still differs from live play -> an animation or the camera glide reads a wall clock or moves in draw; move them in `update`.
- The counts on screen and the rules disagree after a battle -> the host wrote troops or owners; use `attack()` / `endTurn()`.
- A computer turn never happens -> `update()` is not called while a menu is open; call it every step.
- Region names pile up when zoomed out -> keep `labels: 'auto'` (names hide when they would touch a pill, a name or a panel).
- A custom terrain draws differently in each frame -> its `draw` uses `Math.random`; use `info.hash` / `info.cell`.
- The UI is tiny on a phone -> the host scaled a 640 px logical canvas down; make logical px equal CSS px.

## Acceptance moments

Demo (`demo/index.html`, seed 12, autoplay on in stills, 1280 px):
- A `?t=750&freeze=1`: turn 1, the Amber Court banner with "+N troops" and the +1 pills rising from its frontline regions.
- B `?t=13417&freeze=1`: an attack across a sea route: the long arc over the water, crossed blades over the target, counts ticking down.
- C `?t=13750&freeze=1`: the capture: white flash, ring, "Captured" tag, the target turning amber.
- D `?t=24617&freeze=1&zoom=2.2&at=1`: zoomed in: hexes drawn one by one (forests, mountains, beaches, foam, river), a sea-route attack arc.
- `?t=150000&freeze=1`: a late war (turn 12): borders moved, big stacks on the fronts.
- Phone: `?t=60000&freeze=1` at 390 px (top strip, bottom bar, readable pills).
Starter (`starter/index.html`, seed 7):
- `?t=800&freeze=1`: the title over the map. `?t=9000&freeze=1`: turn 1, the computer houses moving. `?t=240000&freeze=1`: the result card at the turn limit (ranking). Phone: `?t=60000&freeze=1` at 390 px.
- `?auto=1` reaches the result card with no errors (seed 7: turn limit, about 240 s).

## Credits

- usaciv by Andrej Karpathy, MIT - https://karpathy.ai/usaciv
- EarthCiv contributors, MIT - https://github.com/earthciv/earthciv
- taiwanciv contributors, MIT - https://github.com/lucemia/taiwanciv (the hex grid, territory adjacency, battle rounds, reinforcement, AI turn order and playback-speed ideas came from its `web/js/hex.js` and `web/js/game/game.js`)

The MIT licence text with all three copyright lines is in `THIRD-PARTY-LICENSE.md` and in the header of `module/hex-territory-war.js`. No data files of those projects were used; every map, name and faction here is generated or invented.
