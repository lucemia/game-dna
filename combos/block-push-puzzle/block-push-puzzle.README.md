# block-push-puzzle.js (B-18 module, v1)

One plain script, no dependencies, no `import` / `export`. It defines one global, `GameDNA_BlockPush` (and `module.exports` under node). Paste it into a `<script>` tag or load it with `<script src>`, without changing it. It owns a crate-pushing puzzle room: the rules, unlimited undo shown as a rewind, restart, counters, stuck-crate hints, the solver, the bot and all the drawing (a code-drawn pixel room at 16 px per tile and a HUD at CSS size). Your game keeps its title, menus, level list and saving.

**Deterministic.** Everything reads only the level, the inputs and the clock you advance with `update(dt)`; no `Math.random`, no `Date`. `?t=<ms>&freeze=1` stills equal live play, and `?auto=1` always plays the same way.

## Levels and tiles are data

A level: `{id, name, map: [rows] | 'rows\nrows', min, solution, hero: [x, y], crates: [[x, y]], legend: {ch: {tile, crate, hero}}, botMistake}`. Only `id` and `map` are required.

| char | meaning |
|---|---|
| `#` | wall |
| ` ` or `-` | floor |
| `.` | target plate |
| `$` / `*` | crate / crate on a plate |
| `@` / `+` | hero / hero on a plate |
| `_` | nothing (outside the room; floor reachable from the map border without crossing a wall also counts as outside) |
| other | a tile from your tiles table, by its `ch` |

`min` = the fewest moves (shown as BEST; `checks/levels.mjs` proves it); `solution` = a shortest solution as `u d l r` letters (the bot plays it without searching); `hero` / `crates` put the hero or crates on a custom tile; `botMistake: true` makes the bot strand a crate once and rewind.

A tile: `{name, ch, solid, hero: false, crate: false, slide, target, color, draw(ctx, x, y, info)}`.

- `solid`: nobody enters (a wall look is only for the built-in `wall`; a solid custom tile is drawn as floor + your `draw`).
- `hero: false` / `crate: false`: only that one may not enter.
- `slide`: whoever enters keeps moving the same way until the next tile is blocked (wall, crate, a tile it may not enter) or until it steps onto a tile that does not slide; a pushed crate slides first, then the hero. A sliding hero never pushes. A slide counts as one move.
- `target`: a plate (the level is solved when every plate holds a crate).
- `color`: the floor colour (flagstones are drawn in shades of it); `draw(ctx, x, y, info)` draws your look over it, world px, x / y = the tile's top-left; `info = {cx, cy, hash (0..1 per cell), t (ms), same: {up, down, left, right} (neighbour is the same tile), size: 16}`. Deterministic: use `info.hash` and `info.t`, never `Math.random`.

Built-ins: `GameDNA_BlockPush.TILES` (`wall`, `floor`, `target`, `void`). Pass your own as `create({tiles: {ice: {...}}})`.

## API

`GameDNA_BlockPush.create(options)` returns an instance.

| option | meaning |
|---|---|
| `level` | the level to load (or call `load(level)` later) |
| `tiles` | your tiles `{id: def}` (added to the built-ins) |
| `params` | `walkMs` 150 (ms per tile), `slideMs` 70 (per slid tile), `rewindMs` 120 (per undone move), `rewindAccel` 0.85 (a held undo gets this much shorter per move, down to `rewindMin` 0.4), `restartMs` 900 (the whole restart rewind), `holdMs` 170 (a held direction repeats after this), `deadHints` 'on', `showMin` 'on', `lightMs` 1100 (how long the solved light takes), `botMs` 70, `botMistake` 'off', `ui` 1 (HUD scale) |
| `auto` | true: the bot plays (the shortest solution) |
| `onEvent(ev)` | every event (below) |
| `onSolved(ev)` | once per solve: `{id, moves, pushes, min, undos}` |
| `banner` | false: no solved banner in `drawUI` (show your own card) |
| `scenery` | true: a preview instance (a thumbnail, an attract room behind a title), not play; the module ignores it, test probes skip it |
| `skin` | a GameDNA_Skin id (optional; colours of the HUD accent) |

| method | |
|---|---|
| `update(dtMs)` | once per fixed step (also every step of a `?t=` fast-forward). Moves, slides, the rewind, the bot and the light all advance here. |
| `key(a)` | `'up' 'down' 'left' 'right' 'undo' 'restart'`: call on keydown (not on repeat). Latched: a 0 ms tap always counts; up to two keys wait while a move animates. |
| `setHeld(a, on)` | a held direction repeats after `holdMs`; a held `'undo'` keeps rewinding, faster each move. Call on keydown and keyup. |
| `tapCell(cx, cy)` | next to the hero: one step / push; further away: walks there by the shortest path without pushing. |
| `tapUI(x, y, view)` | CSS px; the Undo / Restart buttons; returns the action or null. |
| `undo()`, `restart()`, `load(level)`, `setAuto(on)`, `setBanner(on)` | |
| `drawWorld(ctx, ox, oy)` | the room at native px, cell (0, 0) at (ox, oy). Leave 8 px above the room (the hero's hood over the top row). Blit with smoothing off at a whole number of device px. |
| `drawUI(ctx, view, o)` | the HUD in CSS px, `view = {w, h}`. `o.label` (the small title line), `o.num(key, value)` (numbers to print, e.g. a rolling counter), `o.buttons` false hides Undo / Restart, `o.solvedTitle`. |
| `layout(view)`, `uiRects(view)` | the HUD rects (`title`, `counts`, `undo`, `restart`, `hint`, `rewind`, `banner`, `field` = the room area). |
| `size()` | `{w, h, cols, rows}` (px at 16 per tile). |
| `state()` | `{level, name, moves, pushes, undos, restarts, history, solved, solvedT, min, best, dead, deadCrates, hero: {cell, x, y, dir, pose, frame}, crates: [{id, cell, x, y, onTarget}], targets, anim, rewinding, chain, busy, auto, tile, t}` |
| `actors()` | text state for `window.__state()` (hero facing, target crate while pushing; crates with `noFace`) |
| `anchor(id)` | `'hero'`, `'crate0'`..., or `[cx, cy]` -> `{x, y, top, left, w, h, footY}` world px, live |
| `history()` | the moves so far as `udlr` letters |
| `solve()` | the shortest solution from the current state |
| `busy()`, `solved()`, `solvedMs()`, `board()`, `cell(cx, cy)`, `clock()` | |

Static, also in node: `GameDNA_BlockPush.parse(level, tiles)`, `solve(level, tiles, {maxNodes, prune, from})` -> `{solvable, moves, pushes, path, nodes, capped}`, `rules.move(board, hero, crates, dir)`, `rules.solved`, `rules.dead(board, crates)` -> `{dead, crates, why}` (never wrong: a flagged state has no solution), `tileTable`, `drawHero(ctx, x, footY, dir, pose, frame)`, `drawCrate(ctx, x, y, state)`.

Events (`ev.kind`, plus `t`, `level`, `moves`): `level`, `move`, `push` (`dir, from, to, crate, crateFrom, crateTo, slid, src`), `bump` (`into: 'wall' | 'crate'`), `enter` (`who, cell, tile`: every tile the hero or a crate enters, slides included), `slide`, `onTarget`, `offTarget`, `undo` (`chain`, `src: key | hold | restart | bot`), `undoEmpty`, `restart` (`steps`), `dead` (`crates, why`), `solved`, `noPath`. Cells are `[x, y]`.

## Integration (15 lines)

```js
// <script src="block-push-puzzle.js"></script>
const off = document.createElement('canvas'), og = off.getContext('2d');
let P = GameDNA_BlockPush.create({ level: MY_LEVELS[0], auto: AUTOPLAY, onSolved: ev => showWinCard(ev.moves, ev.min) });
function step() { P.update(1000 / 60); }                        // inside your fixed 60 Hz step, fast-forwards too
function render(ctx, cssW, cssH, dpr) {
  const s = P.size(); off.width = s.w; off.height = s.h + 8; og.imageSmoothingEnabled = false; P.drawWorld(og, 0, 8);
  const R = P.layout({ w: cssW, h: cssH }).field, k = Math.max(1, Math.floor(Math.min(R.w * dpr / off.width, R.h * dpr / off.height)));
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.drawImage(off, Math.round((R.x + R.w / 2) * dpr - off.width * k / 2), Math.round((R.y + R.h / 2) * dpr - off.height * k / 2), off.width * k, off.height * k);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); P.drawUI(ctx, { w: cssW, h: cssH });
}
const KEY = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', z: 'undo', r: 'restart' };
addEventListener('keydown', e => { const a = KEY[e.key]; if (!a || e.repeat) return; P.key(a); if (a !== 'restart') P.setHeld(a, true); });
addEventListener('keyup', e => { const a = KEY[e.key]; if (a && a !== 'restart') P.setHeld(a, false); });
```

## Keep the rest of the game working

- Call `update` in every loop that steps the game (the `?t=` fast-forward too); skip it only to pause the room on purpose.
- Keep every existing key elsewhere; the module consumes only what you pass it.
- Check new levels with `node checks/levels.mjs my-levels.json` (in this repo) or `GameDNA_BlockPush.solve(level, tiles)`.
