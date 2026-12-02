# B-17 starter: The Tidebreak Isles (hex territory war)

`index.html` is a complete single-file strategy game. Four houses (Amber Court, Tidewardens, Plum Concord, Rosehold) share a scattered, seeded archipelago of hex regions. You play the Amber Court and move first each turn: fresh troops land on your frontline, then you attack neighbouring regions (or one across a sea route) and the battle is fought in rounds; the computer houses move after you, one after another. Hold every region, or the most when turn 30 ends. All art is drawn in code; the UI is in English. Logical px = CSS px of the canvas (devicePixelRatio-aware), so the UI is crisp and readable on phones (a phone layout takes over under 620 px wide).

It is the system element of a basket. Build your game from this file and plug addons and new content into the extension points below rather than editing the war flow.

## Run

| URL / key | Effect |
|---|---|
| `?auto=1` | the computer plays every house to the end (conquest or turn 30), about 240 s of game time (seed 7: turn limit), then the result card; after 10 s the title again |
| `?t=<ms>&freeze=1` | fast-forward the deterministic 60 Hz simulation (autoplay on unless `&auto=0`), draw one frame; `<html data-state>` then holds `GAME.state()`, `window.__frozen` is true |
| `?seed=n` | the war's seed (default 7); `?turns=`, `?edge=`, `?aiAttacks=`, `?islands=`, `?land=`, `?regions=`, `?speed=`, `?labels=` override rules (testing) |
| tap / click | your region (2+ troops) selects it, a red neighbour attacks it, your region again cancels; the buttons on the canvas: End turn (Stop autoplay under autoplay, New war on the result card), Skip animation, + / - zoom (wide screens; phones pinch) |
| drag, wheel, two-finger pinch | pan and zoom the map (the camera never changes the war) |
| arrows, Z / Enter, X / Esc | move the region cursor, pick the region under it, cancel |
| E, Space, + / -, 0, P | End turn, skip the animation, zoom, whole map, toggle autoplay (any other game key takes over from autoplay; the keys are listed under the title card) |

## Structure

Four `<script>` blocks, in order:

1. `GameDNA_HexTerritoryWar`: `module/hex-territory-war.js`, verbatim. It owns the map, the rules, the playback, the camera, the UI.
2. The game. It defines `window.GAME` and boots on `DOMContentLoaded`.
3. **ADDONS SLOT**: an empty, marked block where addons and new content go.

The game script has numbered sections (search for the `=== n.` banners):

| # | Section | What is there |
|---|---|---|
| 1 | Config and content | URL flags, `FACTIONS` (the four houses in turn order, the first is the player), `TERRAINS` (added to the built-ins), `PARAMS` |
| 2 | Game object | `game` (= `window.GAME`): the public surface and extension points |
| 3 | War setup | `makeWar()` (one `GameDNA_HexTerritoryWar.create(...)` per war), `newWar()`, `endWar()` |
| 4 | Hit site | `hitSite(ev)`: forwards each battle round to the addons' `onHit` |
| 5 | Scenes | title (the next war's map behind the title card), war, over (the module's result card); `sceneAuto()` |
| 6 | Main tick | `tick()`: input chain -> scene autoplay -> `C.update()` -> effects -> addons' `update` |
| 7 | Drawing | `render()`: `C.drawScene` -> `draw(g, 'fx')` -> flash -> `C.drawUI` -> scene text -> `draw(g, 'overlay')` -> `drawUI(g)` |
| 8 | Input | key queue (a 0 ms tap counts), pointers with ids (tap, drag, pinch), wheel, `GAME.held` |
| 9 | Boot | `boot()` after the ADDONS SLOT (waits for `GAME.holdBoot()` releases): `?t` fast-forward or the main loop; `GAME.step(n)`, `GAME.render()`, `GAME.press(key)` for tests; `window.__state()` |

`C.update()` runs on every tick of a war. Never gate it on a menu or an animation.

## Extension points

**Where addons and content go: the ADDONS SLOT.** Paste each addon's module and its `GAME.addons.push(...)`, and every `GAME.addFaction / addTerrain / setPlayback`, into the marked `<script>` block (or put `<script src>` tags right above it). The slot runs after `window.GAME` exists and **before the game boots**, so addons and content are there for the title map, the first war and every `?t=&freeze=1` fast-forwarded frame.

```js
GAME.addons.push({
  name: 'my-addon',
  onHit(ev, game) {},              // every troop lost in a battle round, when the round is shown (read-only, see 1)
  onKey(key, game) { return false; },   // key = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'end' | 'skip' | 'zoomin' | 'zoomout' | 'home' | 'auto' | {tap, x, y}; true consumes it
  update(game, info) {},           // every 60 Hz frame, every scene, also while frozen; info = {dt, frozen, paused, hitStop}
  draw(g, layer, game) {},         // layer 'fx' (after the map, pills and arcs, before the panels) or 'overlay' (after every panel, every scene)
  drawUI(g, game) {},              // top UI hook: after everything, every scene
  onEvent(ev, game) {},            // rules time: every event in order, the moment the rules make it
  onShow(ev, game) {}, onShown(ev, game) {},   // display time: an event starts / finishes playing on screen
  onTurn(ev, game) {},             // a turnStart is shown
  onWarStart(game) {}, onWarEnd(result, info, game) {}, onScene(scene, game) {}, onNewGame(game) {}
});
```

1. **Hit site.** Each battle round, when it is shown: `ev = {kind: 'round', target ('r12', the region that lost a troop), side ('atk' | 'def'), amount (1), hpBefore, hpAfter (the region's shown troops), from, to ('r..'), attacker (faction index), round, x, y (the target pill's centre in logical px), seq}`. **Read-only**: outcomes come from the rules. Feedback helpers: `GAME.shake(px, frames)`, `GAME.flash(color, frames, alpha = 0.25)` (both skipped under reduced motion; `GAME.flags.builtinShake / builtinFlash` turn off the starter's own on captures), `GAME.hitStop(frames)` / `GAME.hitStopMs(ms)` (freezes the war display; it only delays it).
2. **Draw-effects slot.** `draw(g, 'fx', game)` runs in logical px (the context is already scaled to the backing store) after `C.drawScene` (sea, hexes, borders, sea routes, arcs, pills, names), inside the shake, before the panels and the banner. `draw(g, 'overlay', game)` runs after every panel in every scene.
3. **UI rects: `GAME.uiRects()`.** `[{name, x, y, w, h}]` in logical px: `factions` (or `top` / `bottom` on phones), `card`, `legend`, `help`, `endTurn`, `skip`, `zoomIn`, `zoomOut`, `banner` while shown, `toast`, `result`, plus the title card. `GAME.fieldRect()` is the map area (it changes with the window: read it, never hard-code it). Place things inside the map area and outside these rects.
4. **Unit anchor: `GAME.anchor('r12')`** (live) -> `{x, y, cy, left, top, w, h, footY, visible, owner, troops}`: where the region's troop pill is drawn now (it follows pan and zoom). `GAME.unitRects()` lists every pill with its `id`: the obstacles to avoid.
5. **Input chain.** Keys, taps and pointer moves are queued; each tick every key (and every pointer-down as `{tap, x, y}`) goes to the addons' `onKey` in array order; the first that returns `true` consumes it. Otherwise `auto` toggles autoplay, any other game key during autoplay hands control to the player (camera keys and Skip do not), then the scene handles it (war: `GAME.C.key` / `GAME.C.pointer` / `GAME.C.wheel`). **`GAME.held`** (`{ArrowLeft: true, ...}` by `KeyboardEvent.key`) is maintained by keydown / keyup only.
6. **Autoplay.** `GAME.autoplay.on` (`?auto=1`, P). The module plays every house through its rules, faster on screen (`autoSpeed` 2.6). Addons must not consume `ok` or `end` during autoplay unless they mean to: the `?t=` stills rely on it.
7. **World clock.** `GAME.clock = {frame, warFrame, paused, stop}`. `GAME.pause(true)` freezes the war (no playback, no computer turns); `GAME.hitStop` freezes the next frames. Addons' `update(game, info)` runs every frame: `info.dt` = 16.67 ms, or 0 while frozen.
8. **Turn and phase events (event stream).** `onEvent` (rules time) and `onShow` / `onShown` (display time) carry every event: `turnStart`, `reinforce`, `attack`, `round`, `capture`, `hold`, `eliminated`, `turnEnd`, `end` (fields in `../module/README.md` "Playback"). Every event has `seq` (in order), `turn` and `faction` (index into `GAME.factions`). `onWarStart`, `onWarEnd(result, info)`.
9. **Playback hook.** `GAME.setPlayback({duration(ev, baseMs) -> ms | null, paused() -> bool})`: the starter plays events at one fixed speed; a hook decides how long each one shows (0 = at once) and can hold the queue. `GAME.pending()` (queued events), `GAME.skip()` (show all now; Space and the Skip button), `GAME.skip(true)` (up to the player's next turn), `GAME.focus(evOrRegion)` (glide the camera there). The display never changes the rules: a hook only delays or speeds up what is shown, and `?auto=1` / `?t=` stay deterministic as long as the hook decides from the event and its own state only.
10. **Content.** In the ADDONS SLOT (or section 1):
    - `GAME.addFaction({id, name, color, crest})`: one more house in play (appended to the turn order, at most 6). `crest` = `'sun' | 'wave' | 'star' | 'leaf' | 'tower' | 'moon'` or `drawCrest(ctx, x, y, r)`.
    - `GAME.addTerrain(id, def)`: a terrain the generator places by its rule (format in `../module/README.md` "Terrain and factions are data"); `defense` multiplies the defender edge of regions where it is the main terrain; `draw(ctx, x, y, r, info)` draws its glyph (world px, around the hex centre; deterministic: use `info.hash`, never `Math.random`).
    - The tables are readable as `GAME.factions`, `GAME.terrains`, `GAME.params`. `GAME.shipped` lists the faction and terrain ids this file ships with.

`GAME.C` (the module instance, API in `../module/README.md`), `GAME.scene` (`title` / `war` / `over`), `GAME.results`, `GAME.lastEnd` and `GAME.state()` are readable.

## Adding damage numbers (e.g. C-11 damage-pop)

```js
const dp = GameDNA_DamagePop.create({ bounds: () => GAME.fieldRect(),
  getAnchor: id => GAME.anchor(id),                                 // live: follows pan and zoom
  getObstacles: () => GAME.unitRects().concat(GAME.uiRects()), onHitStop: ms => {} });
GAME.addons.push({ name: 'damage-pop',
  onHit(ev) { dp.spawn(ev.target, ev.amount, 'damage', { type: ev.side === 'def' ? 'physical' : 'fire' }); },
  update(game, info) { dp.update(info.dt); }, draw(g, layer) { if (layer === 'fx') dp.draw(g); }, onWarStart() { dp.clear(); } });
```

Battles lose one troop per round, several rounds a second: keep the module's merge on (hits on one region within 600 ms roll into one number).

## Adding a terrain and a house

```js
GAME.addTerrain('marsh', { name: 'Marsh', color: '#6f8f6a', defense: 1.6, cost: 1.8, order: 20,
  rule: { elevMax: 0.35, moistMin: 0.55 },                // low, wet ground; checked before the built-in rules
  draw: function (ctx, x, y, r, info) {                   // reeds and two pools
    ctx.fillStyle = 'rgba(60,110,120,0.75)';
    ctx.beginPath(); ctx.ellipse(x - r * 0.3, y + r * 0.2, r * 0.32, r * 0.14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + r * 0.32, y - r * 0.12, r * 0.24, r * 0.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3e5a2e'; ctx.lineWidth = 0.9;
    for (var k = 0; k < 4; k++) { var px = x + (k - 1.5) * r * 0.22; ctx.beginPath(); ctx.moveTo(px, y + r * 0.45); ctx.lineTo(px + (info.hash - 0.5) * 2, y - r * 0.05); ctx.stroke(); }
  } });
GAME.addFaction({ id: 'ember', name: 'Ember Reach', color: '#b5704a', crest: 'tower' });
```

With seed 7 the marsh is the main terrain of about ten regions, and Ember Reach starts with a fifth of the isles and moves fifth.
