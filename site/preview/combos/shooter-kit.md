# Add Modern damage numbers and Hit sparks & spell bursts to the Copper Gale starter

`index.html` is a complete game built on the Vertical scrolling shooter element; build on it. `index.README.md` documents its extension points. Add:

- `damage-pop.js` (one global, `GameDNA_DamagePop`), API in `damage-pop.README.md`
- `hit-sparks.js` (one global, `GameDNA_HitSparks`), API in `hit-sparks.README.md`

## Rules

1. **Modules verbatim:** load each addon module in the ADDONS SLOT `<script>` (pasted unchanged) or as `<script src>` tags right above it (`bullet-patterns.js` is already loaded by the starter: never load it twice). Never edit a module or the starter's own systems; add code only through the extension points.
2. **Register each addon** as one object: push it onto `GAME.addons` in the ADDONS SLOT `<script>` of `index.html` (it runs before the game boots, so addons see the first run and every `?t=` frame) (hooks: `onHit(ev, game)`, `onKey(key, game)`, `update(game, info)`, `draw(g, layer, game)`, `drawUI(g, game)`, `onRunStart(game)`, `onRunEnd(result, info, game)`, `onScene`, `onEvent`, `onKill`, `onWave`, `onWaveClear`, `onBoss`). New enemies and waves go in the same slot through `GAME.addEnemy(id, def)` and `GAME.addWave(def, {after | before})`. **Unit positions:** use the live `GAME.anchor(id)` (`'hero'` or an enemy id `'e<n>'`, canvas logical px where it is drawn this frame) and avoid `GAME.uiRects()` (boss bar, banners, HUD cards).
3. **Turn off the starter's built-in equivalent** of each addon (check its README flags); otherwise both draw.
4. **Keep everything working:** `?auto=1`, `?t=<ms>&freeze=1`, `?seed=`, `?speed=`, keys P (autoplay), Z (fire, start), X (bomb), Shift (focus), Esc (pause), arrows / WASD through `GAME.held`, drag to fly and the touch bomb button. Addons advance only in the `update` hook (never on real time), so `?t=` fast-forward shows them; consume no game key.
5. Keep the native resolution and integer scaling; anything new you draw or name is original (no real game, character, place or brand names).
6. **Hit-stop only on kills:** this is a shooter whose bolts hit 12-14 times a second, so a freeze on every hit doubles the length of a run. Both addons ask for hit-stop (`onHitStop(ms)` in damage-pop and hit-sparks): forward a request to `GAME.hitStopMs(ms)` only while handling a hit that killed its target (`ev.killed`, including the boss's last hit) or is a critical; ignore every other request. Ordinary hits still get their sparks and numbers, with no freeze. Keep at most one shake source per hit (see Common mistakes). Check: with `?auto=1` a full run takes about as long as the original starter (within 10%).

## Modern damage numbers

2020s damage numbers: each hit arcs out of the target and lands, crits pop with a big overshoot, a burst and a short shake, rapid hits on one target roll into one punching total (12 → 47 → 83), every damage type has its own colour and a small procedural icon, misses and blocks are small words, big numbers stay on top, and nothing lands on another unit or the UI. Smooth bold sans on HD canvases, a crisp 1-bit raster on native pixel canvases. Replaces Bouncing damage numbers bouncing numbers (use one or the other).

**Parameters:** `size` = 0, `duration` = 1100, `arc` = 1, `punch` = 0.6, `merge` = 600, `hitstop` = 50, `palette` = vivid, `icons` = on, `crit` = burst, `render` = auto, `stack` = on.

Wire it through the extension points above; the API is in `damage-pop.README.md`.

## Hit sparks & spell bursts

On the frame a blow lands, a few frames of impact at the contact point (slash streak, star burst, cross spark or ring shockwave) with pooled pixel sparks that fall under gravity; spells get palette-cycled fire, ice, thunder and heal bursts; criticals are bigger, flash white for 3 frames and ask for hit-stop and shake. Deterministic with a seed.

**Parameters:** `size` = 1, `life` = 14, `sparks` = 8, `gravity` = 0.15, `hitstop` = 50, `shake` = 2, `critFlash` = screen, `style` = auto, `cycle` = 2, `cap` = 192.

**Wiring** (one addon object):

1. *Create:* In the addon object, create `fx` once: `GameDNA_HitSparks.create({view: <`GAME.fieldRect()` = `{x, y, w: 360, h: 640}` in logical canvas px (it moves with the window layout: read it every frame)>, seed: 1, params: {size: 1, life: 14, sparks: 8, gravity: 0.15, hitstop: 50, shake: 2, critFlash: 'screen', style: 'auto', cycle: 2, cap: 192}, getObstacles, uiRects, onHitStop, onShake})`. 
2. *Anchors and obstacles:* `GAME.anchor(id)` -> `{x, y, cy, top, left, w, h, footY, dead}` where the craft is drawn this frame (canvas logical px); `'hero'` or `'e<n>'` (from `ev.target` or `GAME.V.enemies()`); a killed enemy keeps answering with `dead: true`. `getObstacles()` returns each living unit's box `{x, y, w, h, id}` in the same coordinates as the hit points; `uiRects()` returns `GAME.uiRects()` (the field's bossBar and banner, the HUD cards score / ships / bombs / power / wave / bossCard / controls, or in portrait strips score / wave / status / power / bombButton, plus the starter's title / results / paused panels; logical px, last drawn frame) and `GAME.unitRects()` (the ship and every on-screen enemy box with `id`).
3. *Hit:* `onHit(ev, game)` runs on the frame of every HP change, after the module applied it: `ev = {kind: 'damage', target ('hero' or 'e<n>'), enemy, source ('shot' | 'bomb' | 'bullet' | 'contact'), amount, hpBefore, hpAfter, killed, x, y (FIELD px; use GAME.anchor(ev.target) for canvas px), boss}`; for the ship HP = ships left. Read-only; bolts hit 12-14 times a second at full power. Helpers: `GAME.shake(px)`, `GAME.flash(color, frames, alpha)`, `GAME.hitStopMs(ms)`. 
4. *Clock:* `update(game, info)` runs every tick of every scene; `info.dt` is 16.67 ms, 0 while paused (Esc) or in hit-stop. 
5. *Draw:* `draw(g, layer, game)` with `layer === 'fx'`: the logical canvas (scaled to the backing store, NOT translated to the field: use canvas px from `GAME.anchor`), clipped to the field, during a run, after the world and the Bullet-pattern emitter bullets, before the field UI (pop-ups, boss bar, banners) and the HUD: 
6. *Reset:* `onRunStart(game)`: `fx.clear()`

**Common mistakes:**

- Effects missing in `?t=&freeze=1` shots -> they advanced on real time; advance only in `update`.
- Double shake on criticals -> the starter already shakes on hits; keep one of the two (`shake: 0` here, or the starter flag off).

## Checks

- [Modern damage numbers] A hit shows its number on the hit frame, arcing up and landing above the target, then fading.
- [Modern damage numbers] Three quick hits of one type on one target show one rolling total that punches on each add; a crit is bigger with a burst; heals green `+n`; `MISS` / `BLOCK` as small words; type colours and icons.
- [Modern damage numbers] No number touches another unit, its HP bar, a window, a banner or another number; big numbers are never covered by small ones.
- [Hit sparks & spell bursts] Every hit shows one impact at its target on the hit frame (spells their burst, criticals bigger with a white flash); nothing covers UI rects.
- `?auto=1` still plays seed 7 to STAGE CLEAR, with the addons working on every relevant event; `?t=<ms>&freeze=1` shows them mid-game; no built-in duplicates; no console errors.

## Self-check without a browser

- Each module file is byte-identical to the one given: `damage-pop.js` sha256 `a605a213fceb55b2...`, `hit-sparks.js` sha256 `4ffa37bc1a39cbcb...`.
- `node --check` your addon script (copy an inline script to a temp .js). Outside the registration slot, the starter is unchanged (diff it).
- [Hit sparks & spell bursts] Trace one hit: hit site -> `fx.hit` / `fx.burst` -> `update` -> `draw`.
- Trace one autoplay event from the hit site (`onHit` during an autoplay run: one bolt on a dart, one bolt on the boss) through your addon hooks to the draw, and say which hooks you added.
