# Add hit sparks & spell bursts to the Fernbrook Green starter

`index.html` is a complete game built on the mini golf with par holes element; build on it. `index.README.md` documents its extension points. Add:

- `hit-sparks.js` (one global, `GameDNA_HitSparks`), API in `hit-sparks.README.md`

## Rules

1. **Modules verbatim:** load each addon module in the ADDONS SLOT `<script>` (pasted unchanged) or as `<script src>` tags right above it. Never edit a module or the starter's own systems; add code only through the extension points.
2. **Register each addon** as one object: push it onto `GAME.addons` in the ADDONS SLOT `<script>` of `index.html` (it runs before the game boots, so addons see the title, the first hole and every `?t=` frame) (hooks: `onHit(ev, game)`, `onKey(key, game)`, `update(game, info)`, `draw(g, layer, game)`, `drawUI(g, game)`, `onEvent(ev, game)`, `onShot(ev, game)`, `onHoleStart(hole, game)`, `onHoleEnd(result, game)`, `onRoundStart(game)`, `onRoundEnd(result, game)`, `onScene`, `onNewGame`). New holes and obstacle types go in the same slot through `GAME.addHole(def)` and `GAME.addObstacle(type, def)`. **Positions:** an addon that places anything must use the live `GAME.anchor('ball' | 'cup' | obstacle id)` and avoid `GAME.unitRects()` and `GAME.uiRects()`, staying inside `GAME.fieldRect()`.
3. **Turn off the starter's built-in equivalent** of each addon: set `GAME.flags.builtinBumps = false` (it turns off the module's own bump puffs; splashes, sand puffs and confetti stay); otherwise both draw.
4. **Keep everything working:** `?auto=1`, `?t=<ms>&freeze=1`, `?seed=`, `?hole=n` and the other rule overrides, keys arrows / Z / Space / Enter / X / C / P, the drag putt, the Score card and Autoplay buttons, `GAME.held`. Addons advance only in the `update` hook (never on real time), so `?t=` fast-forward shows them; consume no game key.
5. Keep the native resolution and integer scaling; anything new you draw or name is original (no real game, character, place or brand names).

## Hit sparks & spell bursts

On the frame a blow lands, a few frames of impact at the contact point (slash streak, star burst, cross spark or ring shockwave) with pooled pixel sparks that fall under gravity; spells get palette-cycled fire, ice, thunder and heal bursts; criticals are bigger, flash white for 3 frames and ask for hit-stop and shake. Deterministic with a seed.

**Parameters:** `size` = 1, `life` = 14, `sparks` = 8, `gravity` = 0.15, `hitstop` = 50, `shake` = 2, `critFlash` = screen, `style` = auto, `cycle` = 2, `cap` = 192.

**Wiring** (one addon object):

1. *Create:* In the addon object, create `fx` once: `GameDNA_HitSparks.create({view: <`GAME.fieldRect()` (the area the hole is drawn in: under the top panels on wide screens, between the top strip and bottom bar on phones; it changes with the window, read it, never hard-code it)>, seed: 1, params: {size: 1, life: 14, sparks: 8, gravity: 0.15, hitstop: 50, shake: 2, critFlash: 'screen', style: 'auto', cycle: 2, cap: 192}, getObstacles, uiRects, onHitStop, onShake})`. 
2. *Anchors and obstacles:* `GAME.anchor('ball')` / `GAME.anchor('cup')` / `GAME.anchor('windmill-0')` -> `{x, y, cy, left, top, w, h, footY, visible}` where it is drawn now (logical px). `getObstacles()` returns each living unit's box `{x, y, w, h, id}` in the same coordinates as the hit points; `uiRects()` returns `GAME.uiRects()` (the hole and score panels or the phone's top strip and bottom bar, the help line, Score card and Autoplay buttons, the hole banner, the score word over the cup and the score card while shown; logical px) and `GAME.unitRects()` (the ball, the cup with its flag and every obstacle, each with its `id`).
3. *Hit:* `onHit(ev, game)` runs on the frame the ball bumps a rail, a block or an obstacle: `ev = {kind: 'bump', target ('wall' | 'block' | 'windmill-0' | 'bumper-0' | an obstacle id), what ('wall' | 'obstacle'), x, y (the contact point in logical px), wx, wy (world units), nx, ny (the surface normal, world), speed (units / s into the surface), power (0-1), seq}`. Read-only. Rolling along a rail sends nothing; a bounce sends one. Feedback helpers: `GAME.shake(px, frames)`, `GAME.flash(color, frames, alpha)`, `GAME.hitStopMs(ms)` (pauses the ball, it only delays it). 
4. *Clock:* `update(game, info)` runs every frame of every scene; `info.dt` is 16.67 ms, or 0 while frozen (`GAME.pause(true)`, hit-stop). The course only moves inside `GAME.C.update`. 
5. *Draw:* `draw(g, layer, game)` with `layer === 'fx'`: the logical context (logical px = CSS px, already scaled to the backing store), during play, inside the shake, after the course, the ball and the module's effects, before the HUD, banner and score card: 
6. *Reset:* `onHoleStart(hole, game)` (and `onRoundStart(game)`): `fx.clear()`

**Common mistakes:**

- Effects missing in `?t=&freeze=1` shots -> they advanced on real time; advance only in `update`.
- Double shake on criticals -> the starter already shakes on hits; keep one of the two (`shake: 0` here, or the starter flag off).

## Checks

- [Hit sparks & spell bursts] Every hit shows one impact at its target on the hit frame (spells their burst, criticals bigger with a white flash); nothing covers UI rects.
- `?auto=1` still plays the round to the final card (seed 7: about 96 s), with the addons working on every relevant event; `?t=<ms>&freeze=1` shows them mid-game; no built-in duplicates; no console errors.

## Self-check without a browser

- Each module file is byte-identical to the one given: `hit-sparks.js` sha256 `4ffa37bc1a39cbcb...`.
- `node --check` your addon script (copy an inline script to a temp .js). Outside the registration slot, the starter is unchanged (diff it).
- [Hit sparks & spell bursts] Trace one hit: hit site -> `fx.hit` / `fx.burst` -> `update` -> `draw`.
- Trace one autoplay event from the hit site (`onHit` of an autoplay round: a rail bounce on hole 1, a windmill sail on Mill Lane, a bumper on Bumper Garden) through your addon hooks to the draw, and say which hooks you added.
