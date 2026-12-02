# hex-territory-war.js (B-17 module, v1.0.0)

One plain script, no dependencies, no `import`/`export`. It defines one global, `GameDNA_HexTerritoryWar`. Paste it into a `<script>` tag or load it with `<script src>`, without changing it. It owns a **turn-based territory war on a hex map**: a seeded generator for a fictional archipelago (terrain, rivers, lakes, regions, sea routes), the rules (reinforcement, battles in rounds, computer turns, win / lose / turn limit), the playback of every rules event on screen (attack arcs, counts ticking down, +N pills, capture flash, turn banner), a camera (drag, wheel, pinch, keys) and the UI (faction panel, region card, terrain legend, End turn / Skip buttons, help line, result card). Everything runs on a fixed step: `?t=&freeze=1` stills and `?auto=1` runs are deterministic, and the same seed plays the same war at any view size.

It draws in your logical px inside `view` (text and buttons at those px: make logical px = CSS px for crisp, readable UI; it reads the context transform for devicePixelRatio). Views 620 px wide and up get the side panel; narrower views get a top strip and a bottom bar (phones). All art is drawn in code, original, English.

## The map

`GameDNA_HexTerritoryWar.generate({seed, islands, land, regions, cols, rows, R})` (also called by `start`):

- **Grid**: pointy-top hexes, "odd-r" offset rows (odd rows shifted half a hex right), radius `R` = 10 world px, 46 x 34 cells. Directions 0 E, 1 SE, 2 SW, 3 W, 4 NW, 5 NE. `map.grid.cellAt(x, y)` picks the hex under a world point (cube rounding), `neighbour(i, d)`, `cx(i)`, `cy(i)`.
- **Islands**: 2-4 (by seed unless `islands` is set), 300-900 land hexes (`land`, default 560), grown best-first from seeded centres with a 2-hex sea gap; enclosed water and one planned lake per big island become lakes; up to 4 rivers run downhill to the sea.
- **Terrain**: water first (`deep`, `shallow` within 2 hexes of land, `lake`), then every land hex takes the first rule that matches (elevation and moisture are percentiles among the land hexes): `mountain` (elev >= 0.88), `hills` (>= 0.68), `beach` (coast, elev <= 0.3, moist <= 0.6), `forest` (moist >= 0.62), `grass` (moist >= 0.36), `plains` (the rest).
- **Regions**: 24-60 (`regions`, default land / 14), seeds by farthest point per island, two relaxation rounds, then a weighted flood fill (mountains, hills and forest cost more, so borders follow ridges). Every region is one connected piece. A region's `terrain` is its most common terrain; `defense` is that terrain's.
- **Adjacency**: two regions touching by a hex edge. **Sea links** join every island group to the nearest region already joined (and big groups get a second link); they count as adjacency and are drawn as dashed routes with a boat.

`map = {grid, terrain[], region[] (region index per cell, -1 water), regions: [{i, id: 'r12', name, cells, ax, ay (anchor), terrain, defense, adj[], sea[], coast, size}], links, rivers, islands, land, seed, ok}`.

## Terrain and factions are data

```js
// a terrain: placement rule (percentiles among land hexes), defender multiplier, flood-fill cost, colour, optional glyph
marsh: { name: 'Marsh', color: '#6f8f6a', defense: 1.6, cost: 1.8, order: 20,          // lower order = checked first
  rule: { elevMax: 0.35, moistMin: 0.55 },                                            // also coast: true | false
  draw: function (ctx, x, y, r, info) { /* glyph in world px around the hex centre; info = {cell, seed, terrain, elev, hash} */ } }
// a faction
{ id: 'ember', name: 'Ember Reach', color: '#b5704a', crest: 'tower' }                  // crest: sun wave star leaf tower moon, or drawCrest(ctx, x, y, r)
```

Built-ins: `GameDNA_HexTerritoryWar.TERRAINS` (`deep shallow lake mountain hills beach forest grass plains`) and `.FACTIONS` (Amber Court, Tidewardens, Plum Concord, Rosehold, Mossguard, Slate Pact). `create({terrains})` adds or replaces terrains; `create({factions})` gives the full list in turn order (3-6; else the first `params.factions` built-ins). Without `draw`, a terrain uses the built-in glyph named by `glyph` (`forest mountain hills grass plains beach`) or none.

## Rules

- **Start**: capitals far apart on the region graph; each faction in turn claims the next free region next to its land (equal counts); 2 troops per region plus `startTroops - 2` on average, placed by the seed.
- **Turn order**: the player's faction (`params.player`, default 0) first, then the others in list order; a faction with no regions is skipped.
- **Reinforcement** at turn start: `max(reinfMin, ceil(regions held / reinfDiv))` (3, 3), one at a time onto the frontline regions (those touching an enemy) with the fewest troops first (ties: lower index), round-robin; a region holds at most `maxTroops` (99).
- **Attack**: from an own region with 2+ troops to an ADJACENT enemy region (land edge or sea link). The attacker sends all but 1. Each round: the defender loses one with probability `a / (a + d * edge)`, else the attacker loses one; `edge = params.edge (1.2) x terrain defense` of the target (plains 1, beach 0.95, forest 1.15, hills 1.3, mountains 1.55). Until one side has none. On capture the survivors move in, 1 stays behind; on a hold, 1 stays behind too.
- **Computer turn**: up to `aiAttacks` (4) attacks, each the best margin `(troops - 1) - defender troops x edge` > 0 (ties: lower region index), then the turn ends. Autoplay plays the player's turn the same way with `autoAttacks` (6).
- **End**: the player holds every region (win, conquest), the player holds none (lose; under autoplay the war goes on until one faction holds everything: `conquered`), or the turn limit (`turns`, 30) passes: factions rank by regions, then troops; first place wins.

Odds example: 4 attackers (5 troops in the region) against 3 defenders on plains: `odds(4, 3, 1.2)` = 66%; on mountains (edge 1.86) 46%.

## Playback: rules first, screen second

Every rules change is an event, pushed at once to a queue (`onEvent` fires then) and shown one by one (`onShow` / `onShown`): `turnStart {turn, faction, mine}`, `reinforce {faction, total, rule, adds: [{region, n, troops}]}`, `attack {from, to, atk, def, a0, d0, edge, sea, terrain, rounds}`, `round {from, to, i, a, d, lost: 'atk' | 'def'}`, `capture {from, to, faction, prev, troops, left}`, `hold {from, to, faction, attacker, troops, left}`, `eliminated {faction, by}`, `turnEnd {faction, attacks}`, `end {result, reason, place, ranking, winner}`. Every event has `seq` (1, 2, 3 ... in order), `turn`, `faction` (index). Regions are indices here; the hit site and anchors use ids `'r12'`.

Base durations (ms at speed 1): turnStart 950, reinforce 820, attack 520, each round 1000 / rounds (36-150), capture 640, hold 480, eliminated 1100, turnEnd 160, end 500; the player's own attacks 0.8x and rounds 700 / rounds. The shown map (`shown()`) trails the rules (`rules()`) and equals it whenever the queue is empty. When the queue is empty and it is a computer turn (or autoplay is on) the next turn is resolved; after the player's End turn every computer turn is resolved at once and queued.

**Playback hook** (for an add-on that schedules or speeds up the display): `inst.setPlayback({duration(ev, baseMs) -> ms | null (null keeps base / speed), paused() -> bool})`. 0 ms shows an event instantly. `inst.skip()` shows everything queued now; `inst.skip(true)` stops before the player's next `turnStart`. `inst.pending()` is a copy of the queue, `inst.showing()` the event on screen, `inst.focus(evOrRegion)` glides the camera to it. Without a hook the speed is `params.speed` (x `autoSpeed` 2.6 under autoplay).

## API

`GameDNA_HexTerritoryWar.create(options)` returns an instance; `start({seed, map?})` begins a war (call it again for a new one).

| option | meaning |
|---|---|
| `view` | `{x, y, w, h}` in your logical px; `inst.setView(v)` on resize (the camera keeps its relative zoom) |
| `seed` | default seed for `start` |
| `params` | `factions` 4 (3-6), `player` 0, `edge` 1.2, `reinfMin` 3, `reinfDiv` 3, `aiAttacks` 4, `autoAttacks` 6, `turns` 30, `startTroops` 3, `maxTroops` 99, `islands` 0, `land` 560, `regions` 0, `speed` 1, `autoSpeed` 2.6, `follow` `'on'` (camera glides to off-screen computer battles), `labels` `'auto'` \| `'on'` \| `'off'`, `ui` 1 (scale of UI and pills) |
| `factions`, `terrains` | see above |
| `auto` | start with autoplay (the computer plays every faction); `setAuto(on)` later |
| `onEvent(ev, inst)` | rules time, every event, in order |
| `onShow(ev, inst)` / `onShown(ev, inst)` | when an event starts / finishes showing |
| `onHit(ev, inst)` | each battle round as it is shown: `{kind: 'round', target ('r12', the region that lost a troop), side ('atk' \| 'def'), amount 1, hpBefore, hpAfter (that region's shown troops), from, to, attacker, round, x, y (pill centre, logical px), seq}`. **Read-only.** |
| `onEnd(result, info, inst)` | once, when the `end` event has been shown: `'win'` \| `'lose'`, `info = {reason ('conquest' \| 'eliminated' \| 'conquered' \| 'turns'), place, ranking, turn, player}` |
| `playback` | the playback hook (above) |
| `skin` | a `GameDNA_Skin` id or object (optional; the built-in look is used without one) |

| method | |
|---|---|
| `update(stepMs)` | every fixed step; `0` (or not calling it) freezes everything: playback, camera glide, computer turns |
| `drawScene(ctx)` | sea, terrain (cached bitmap, or drawn per hex when zoomed in), faction tint and borders, sea links, arcs, pills, names, floats |
| `drawUI(ctx)` | banner, faction panel or top strip, region card, legend, buttons, help line, toast, result card |
| `key(k)` | `'left' 'right' 'up' 'down'` (move the region cursor), `'ok'` (pick the cursor region), `'back'`, `'end'` (End turn), `'skip'`, `'zoomin' 'zoomout' 'home'` |
| `pointer(type, x, y, id)` | `'down' 'move' 'up' 'cancel'`, logical px, `id` per finger: tap = select / attack / buttons, drag = pan, two fingers = pinch; a move with no button = hover (region card) |
| `wheel(dy, x, y)` | zoom about the pointer |
| `attack(from, to)`, `endTurn()`, `select(r)` | the player's commands (refused unless `canAct()`: the player's turn, nothing queued) |
| `setAuto(on)`, `auto()`, `setSpeed(s)`, `speed()`, `setPlayback(h)`, `skip(toMine)`, `focus(t)` | |
| `state()` | `{turn, shownTurn, current, rulesCurrent, player (faction ids), regions, shownRegions, troops (per faction id), pending, showing, over, ended, selected, battles, captures, seq, auto, seed, regionsTotal, zoom}` |
| `rules()`, `shown()`, `map()`, `factions()`, `terrains()`, `params()`, `pending()`, `showing()`, `ended()`, `camera()`, `now()` | reads (do not write) |
| `anchor(id)` | `'r12'` or 12 -> `{x, y, cy, left, top, w, h, footY, visible, owner, troops}`: the region's troop pill now, logical px |
| `unitRects()`, `uiRects()`, `fieldRect()` | pills of all regions; `[{name, x, y, w, h}]` of every panel and button; the map area |
| `canAttack(from, to)`, `reinforceCount(f)`, `odds(a, d, edge)`, `regionAt(x, y)`, `actors()` | |

## Integration (15 lines)

```js
var war = GameDNA_HexTerritoryWar.create({ view: { x: 0, y: 0, w: viewW, h: viewH }, seed: 7, auto: autoplayFlag,
  onHit: function (ev) { /* your hit feedback at ev.x, ev.y */ },
  onEnd: function (result, info) { /* your win / lose screen, once */ } });
war.start({ seed: 7 });
// every fixed 60 Hz step, also inside any fast-forward loop:
war.update(1000 / 60);
// drawing, after your background, before your top UI:
war.drawScene(ctx); /* your effects */ war.drawUI(ctx);
// input in logical px:
keydown: war.key(map[e.key]);  wheel: war.wheel(e.deltaY, x, y);
pointerdown / move / up / cancel: war.pointer(type, x, y, e.pointerId);
// autoplay flag: war.setAuto(true);   window resize: war.setView({x: 0, y: 0, w, h});
```

## Common mistakes

- A different war at another window size -> the camera may differ, the war may not: never feed view sizes into the seed.
- Animations stop while a menu is open -> `update()` is skipped; call it every step (0 only while frozen).
- A still at `?t=` differs from live play -> something animates from a wall clock; animate from `inst.now()` or your fixed-step frame only.
- Your code changed troops or owners -> the rules and the screen disagree; change them only through `attack()` / `endTurn()` / content.
- Taps miss regions -> pass logical px (canvas css px scaled to your logical size), not page px, and a pointer id per finger.
- UI too small on a phone -> make logical px equal CSS px (the module lays out a phone UI under 620 px wide).
