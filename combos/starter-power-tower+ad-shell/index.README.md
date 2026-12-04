# P-04 starter: Tinwick's Toy Tower (number climb tower, interactive ad mini-game)

`index.html` is a complete single-file game on `GameDNA_PowerTower` (`../module/README.md`). Tinwick, a small wind-up tin
robot, climbs a toy cabinet at midnight. Every cubby holds a foe or a pick-up with a number; Tinwick has his own. Drag him
into a cubby: a bigger number wins and adds the foe's number to his; equal or smaller is a funny bonk. Batteries add,
twin gears multiply, a bottle-cap shield blocks one bonk, rusty oil divides; a padlocked cubby opens when the floor below is
clear. Beat the Pillow Baron at the top. Eight towers (`levels/levels.json` of the element, inlined), a tower strip, a
retry button, an Oops card and a win card with one big button, an end card. Art: painted characters, props, backdrop and
textures generated for this element (inlined as data URIs; the file is self-contained, about 0.97 MB); the cabinet frame,
chains, number badges, effects and UI panels are drawn in code. English UI. It is a playable ad hook: a tutorial hand on
the first drag, an idle hint 3 s after the board went quiet, and an `?auto=1` demo that fails once in a funny way and then wins.

It is the system element of a basket. Build your game from this file and plug addons and new content into the extension
points below rather than editing the game script.

## Run

| URL / key | Effect |
|---|---|
| `?auto=1` | autoplay: tower 1 plays its bait (Tinwick is dragged into the stronger sock serpent: bonk, the Oops card at about 4.0 s), retries at once and wins (the win card at about 13.8 s); every next tower is won with its solution; the end card at about 150 s, the title again 9 s later. Autoplay pacing: `botWaitMs` 240 and `fightMs` 700 (a page opened without `?auto=1` / `?t=` keeps the module's 540 / 1040 for the player's fights, also when P turns autoplay on); the URL parameters below override both |
| `?t=<ms>&freeze=1` | fast-forward the deterministic 60 Hz simulation (autoplay on unless `&auto=0`), draw one frame; `window.__frozen` is true, `<html data-state>` holds `GAME.state()` |
| `?level=<id or n>` | start on that tower (skips the title); `&automode=bait\|solve\|random`, `?unlock=1` (all towers open), `?hints=off`, `?hintMs=`, `?fightMs=`, `?hopMs=`, `?botWaitMs=`, `?botDragMs=`, `?seed=`, `?reduced=1` (no shake) |
| drag Tinwick (finger or mouse) | into a cubby: he goes in (a padlocked cubby refuses him); a tap on a cubby works too |
| arrows / WASD, Z / Enter / Space | move a dashed room cursor, send Tinwick there; on a card: its button |
| R, the round button | retry the tower |
| X / Esc | pause (T in the pause: title) |
| P | autoplay on / off (any move of yours turns it off) |
| the tower strip (dots in the top panel, the list on wide screens) | jump to a tower you have reached |
| M | mute |

## Structure

Five `<script>` blocks, in order:

1. `window.GameDNA_TowerArt`: the painted art as data URIs (`art/tower-art.js`, made by `../src/make-art.py`).
2. `window.GameDNA_TowerLevels`: the eight towers (plain data).
3. `GameDNA_PowerTower`: `module/power-tower.js`, verbatim.
4. The game. It defines `window.GAME` and boots after the art has decoded and the page has loaded.
5. **ADDONS SLOT**: an empty, marked block where addons and new content go.

The game script has numbered sections (search for `=== n.`): 1 config and content (`LEVELS`, `PARAMS`, the fail lines,
autoplay holds), 2 the game object, 3 the tower instance and the hit site, 4 scenes (title -> play -> win / Oops card ->
next tower ... -> end), 5 the main tick, 6 drawing (backdrop, the tower, HUD, hint line, cards, side cards / phone strip),
7 input and sound, 8 boot. The field is always 360 x 640 logical px (the same game at any window size); a wide window gets
a how-to-play card and the tower list beside it, a phone a title strip above and a hint line below.

## Extension points

**Where addons and content go: the ADDONS SLOT.** Paste each addon's module and its `GAME.addons.push(...)`, and every
`GAME.addPick` / `GAME.addFoe` / `GAME.addLevel`, into the marked `<script>` block (or put `<script src>` tags right above
it). The slot runs after `window.GAME` exists and **before the game boots**, so everything is there for the first tower and
every `?t=&freeze=1` frame.

```js
GAME.addons.push({
  name: 'my-addon',
  onHit(ev, game) {},              // every resolved fight beat, bonk, block and pick-up on its frame (read-only, see 1)
  onKey(key, game) { return false; },   // 'left' | 'right' | 'up' | 'down' | 'ok' | 'retry' | 'back' | 'auto' | 'mute' | 'title'; true consumes it
  onPointer(p, game) { return false; }, // {type: 'down' | 'move' | 'up', x, y} canvas logical px; true consumes it
  update(game, info) {},           // every 60 Hz tick, every scene; info = {dt, frozen, paused, scene}
  draw(g, layer, game) {},         // 'fx' (play: after the tower, before the HUD and cards) or 'overlay' (after everything else)
  drawUI(g, game) {},              // top UI hook: last, every scene
  onRunStart(game) {}, onRunEnd(result, info, game) {}, onScene(scene, game) {}, onEvent(ev, game) {}
});
```

1. **Hit site: `onHit(ev)`.** Called on the impact frame of every fight and on every pick-up:
   - `{kind: 'hit', by: 'hero', target: 'room-<id>', amount: 0}` (the punch lands), `{kind: 'beat', target: 'hero', from:
     'room-<id>', amount: <the foe's number gained>, hero: <new number>, boss}`, `{kind: 'bonk', by: 'foe', target: 'hero'}`
     (the defeat), `{kind: 'block', target: 'hero'}` (a shield took it), `{kind: 'pick', target: 'hero', from: 'room-<id>',
     amount: <change, negative for a trap>, hero, pick, trap}`. `ev.room` is the room id.
   - **Read-only.** Change outcomes through content (levels, pick-ups), never by editing numbers.
   - Built-in feedback: the module's sparks, puffs, the number flying from the foe to Tinwick's badge, the badge count-up and
     pop, the dazed stars, confetti; the starter's shake (`GAME.flags.builtinShake`) and sounds (`builtinSound`). There are no
     other damage numbers.
   - Helpers: `GAME.shake(px)`, `GAME.flash(color, frames, alpha)` (both skipped under `?reduced=1`), `GAME.hitStopMs(ms)` /
     `GAME.hitStop(frames)` (freezes the tower; it only delays it).
2. **Draw-effects slot.** `draw(g, 'fx', game)` runs on the logical canvas (scaled to the backing store, NOT translated: use
   `GAME.anchor` / `GAME.fieldRect()`), during play, after the tower (cabinet, characters, badges, the module's effects and
   hand) and before the HUD, hint line and cards. `draw(g, 'overlay', game)` runs after everything, every scene.
3. **UI rects: `GAME.uiRects()`.** `[{name, x, y, w, h}]` in logical px of the last frame: `level` (the top panel), `retry`,
   when shown `hint`, `card`, `button`, `pause`; `sideLeft` / `sideRight` (wide) or `topStrip` (phone); the title's `title`.
   The number badges are `GAME.V.badgeRects()` (world px: add `GAME.fieldRect().x / .y`). `GAME.fieldRect()` is the field.
4. **Anchor: `GAME.anchor(id)`** -> `{x, y, top, left, w, h, footY, ...}` in canvas logical px where it is drawn this frame:
   `'hero'` or `'room-<id>'` (the foe or pick-up of that room; `room`, `cleared`, `open` added). `GAME.unitRects()` lists
   Tinwick and every standing foe with their ids. `GAME.hintTarget()` -> `{room, from, to}` (logical px) = the drag that
   still wins from here (null while something moves or a card is up).
5. **Input chain.** Keys are queued; each tick every key goes to the addons' `onKey` in order; the first that returns `true`
   consumes it. Then `auto` toggles autoplay, `mute` mutes, and the scene handles the rest. Pointer events go to the addons'
   `onPointer` first, then the scene (cards and buttons, then the tower: `GAME.V.pointer(type, x - field.x, y - field.y)`).
6. **Autoplay.** `GAME.autoplay.on` (`?auto=1`, P), `GAME.autoplay.mode` (`'bait'` for tower 1 the first time, then
   `'solve'`). The module draws its own hand while it plays. Addons must not consume game keys during autoplay.
7. **World clock.** `GAME.clock = {frame, runFrame, paused}`. `GAME.pause(true)` stops the tower (the Paused card shows);
   addons' `update(game, info)` runs every tick, `info.dt` = 16.67 ms or 0 while paused or in hit-stop. `GAME.hitStop(n)`
   holds the tower for n ticks without the Paused card (an ad shell's gate uses it). `GAME.holdInput` (default false): while
   it is true and a hit-stop holds the tower, queued keys and pointer events wait for the next live tick (nothing reacts:
   no cursor, no drag, no card button); a gate that holds the whole game sets it every tick, feel hit-stops leave it false.
   Starting a tower clears both input queues (taps buffered on a card or a held frame do not fire into the new tower).
8. **Run events.** `onRunStart` when a tower starts or restarts; `onEvent(ev)` for every module event (`level`, `retry`,
   `grab`, `locked`, `enter`, `hit`, `beat`, `pick`, `block`, `unlock`, `win`, `fail`, `auto`); `onRunEnd(result, info)` once
   per attempt (`'win'` | `'fail'`, `info.level`, `info.hero`). `GAME.state().card` = `{kind: 'win' | 'fail', shown, last}`
   while a card is up; `GAME.scene` = `'title'` | `'play'` | `'end'`.
9. **Content.** In the ADDONS SLOT:
   - `GAME.addPick(id, def)`: a new pick-up type. Built-in rules `{name, op: 'add' | 'sub' | 'mul' | 'div' | 'shield', ring}`
     or your own pure rule `apply(hero, room) -> {n, shield}` plus `label(room)` (the badge text) and `draw(ctx, size, room)`
     (paint it around 0, 0 within `size`; a cream sticker edge and a dark outline look native) when it has no picture.
     An optional `tip: 'text'` is shown in the hint line while that pick-up is still on the board.
   - `GAME.addFoe(id, def)`: a new foe type `{name, art, h, ring}` (with pictures named `<art>-idle` / `-attack` / `-hit` in
     `GameDNA_TowerArt`) .
   - `GAME.addLevel(level, at?)`: a new tower (format in `../module/README.md` "Levels are data"); it joins the strip.
   - `GAME.shipped = {levels, picks, foes}` lists the ids this file ships with. `GAME.levels` is the live list.
   - Check a new tower: `GAME.check(level)` in the console (uses your pick-ups and foes), or
     `node checks/levels.mjs my-levels.json --picks my-picks.js` in the element folder.
   - If something loads asynchronously, take `const release = GAME.holdBoot()` in the slot and call `release()` when ready.
10. **Flags.** `GAME.flags.builtinHint` (false: the module draws no tutorial hand or idle hint and the hint line is off: an
    ad shell's hand replaces them), `builtinCards` (false: no Oops / win cards drawn; `GAME.state().card` still runs),
    `builtinSound`, `builtinShake`.

`GAME.V` (the module instance, API in `../module/README.md`), `GAME.scene`, `GAME.index`, `GAME.results` (`'w'` / `'l'` per
attempt), `GAME.layout` (`k` = CSS px per logical px, `dpr`), `GAME.state()` are readable. `window.__state()` is the text
state for the sprite checks (`tools/sprites/statecheck.py`).

## Adding a pick-up and a tower

```js
GAME.addPick('magnet', { name: 'Magnet', ring: '#4d7fd1', apply: (h, room) => ({ n: h.n + room.n * 2, shield: h.shield }),
  label: room => '+' + room.n + '+' + room.n, draw(ctx, size) { /* paint a horseshoe around 0, 0 */ } });
GAME.addLevel({ id: 'm1', name: 'Pull Together', hero: 4, floors: [
  { rooms: [{ id: 'a', pick: 'magnet', n: 3 }, { id: 'b', foe: 'sock', n: 9 }] },
  { rooms: [{ id: 'c', foe: 'boss', n: 18, lock: true }] }], solution: ['a', 'b', 'c'], bait: ['b'] });
```

`GAME.check(GAME.levels[GAME.levels.length - 1])` then says `ok: true`: 4 + 3 x 2 = 10 > 9 -> 19 > 18 wins; the bait b
first is 4 <= 9, a bonk. Under `?auto=1` the autoplayer plays every tower including yours.

## Adding damage numbers (e.g. C-11 damage-pop)

```js
const dp = GameDNA_DamagePop.create({ bounds: () => GAME.fieldRect(), getAnchor: id => GAME.anchor(id), getObstacles: () => GAME.uiRects() });
GAME.addons.push({ name: 'damage-pop',
  onHit(ev) { if (ev.kind === 'beat') dp.spawn('hero', ev.amount, ev.boss ? 'crit' : 'heal'); else if (ev.kind === 'bonk') dp.spawn('hero', 0, 'miss'); },
  update(game, info) { dp.update(info.dt); }, draw(g, layer) { if (layer === 'fx') dp.draw(g); }, onRunStart() { dp.clear(); } });
```

Fights come about once every 2 s: no merge is needed. Keep hit-stop short (<= 60 ms): it stops the tower's clock.
