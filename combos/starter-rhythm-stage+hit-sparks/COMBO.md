# Add hit sparks & spell bursts to The Night Forge starter

`index.html` is a complete game built on the one-button rhythm stage element; build on it. `index.README.md` documents its extension points. Add:

- `hit-sparks.js` (one global, `GameDNA_HitSparks`), API in `hit-sparks.README.md`

## Rules

1. **Modules verbatim:** load each addon module in the ADDONS SLOT `<script>` (pasted unchanged) or as `<script src>` tags right above it. Never edit a module or the starter's own systems; add code only through the extension points.
2. **Register each addon** as one object: push it onto `GAME.addons` in the ADDONS SLOT `<script>` of `index.html` (it runs before the game boots, so addons see the title, the song and every `?t=` frame) (hooks: `onEvent(ev, game)`, `onSongStart`, `onCount`, `onGo`, `onSection`, `onTell`, `onCall`, `onRate`, `onHitNote`, `onMiss`, `onStray`, `onPhrase`, `onSongEnd`, `onHit(hit, game)`, `onKey(key, game)`, `update(game, info)`, `draw(g, layer, game)` with layers `world | fx | hud | overlay`, `drawUI(g, game)`, `onWindow({id, open}, game)`, `onScene`, `onNewGame`, `onEnd`, `drawActor(g, id, footX, footY, drawFn, game)`). New cue types and parts go in the same slot: `GAME.addCue(id, {name, hits, hold, sound, color})`, `GAME.addSection({id, name, tip, swing, phrases})`; check with `GAME.check()`. **Positions:** anything placed on a smith or an anvil uses the live `GAME.anchor('master' | 'apprentice' | 'anvil-master' | 'anvil-apprentice')` (CSS px) and stays outside `GAME.uiRects()`.
3. **Turn off the starter's built-in equivalent** of each addon: set `GAME.flags.builtinSparks = false` (the starter's own anvil sparks and flares; the hot bar glow stays); otherwise both draw.
4. **Keep everything working:** `?auto=1` (and `&automode=`), `?t=<ms>&freeze=1`, `?clock=game`, `?section=`, `?perfect=`, `?good=`, `?lead=`, `?superb=`, keys Z / Space / J (strike, hold), Enter, X / Esc, C (calibration), M, P, taps and holds on the canvas, `GAME.held`; the starter judges strikes through `GAME.stage.press(ev)` with the original event. Addons advance only in the `update` hook (never on real time), so `?t=` fast-forward shows them; consume no game key.
5. Keep the native resolution and integer scaling; anything new you draw or name is original (no real game, character, place or brand names).

## Hit sparks & spell bursts

On the frame a blow lands, a few frames of impact at the contact point (slash streak, star burst, cross spark or ring shockwave) with pooled pixel sparks that fall under gravity; spells get palette-cycled fire, ice, thunder and heal bursts; criticals are bigger, flash white for 3 frames and ask for hit-stop and shake. Deterministic with a seed.

**Parameters:** `size` = 1, `life` = 14, `sparks` = 8, `gravity` = 0.15, `hitstop` = 50, `shake` = 2, `critFlash` = screen, `style` = auto, `cycle` = 2, `cap` = 192.

**Wiring** (one addon object):

1. *Create:* In the addon object, create `fx` once: `GameDNA_HitSparks.create({view: <`GAME.fieldRect()` (the world area in CSS px: the whole canvas on wide screens, between the rail band and the strike pad on phones; it changes with the window: read it every frame, never keep a copy or hard-code it)>, seed: 1, params: {size: 1, life: 14, sparks: 8, gravity: 0.15, hitstop: 50, shake: 2, critFlash: 'screen', style: 'auto', cycle: 2, cap: 192}, getObstacles, uiRects, onHitStop, onShake})`. `onHitStop: () => {}` (a rhythm stage never pauses: the song and the judge run on the music clock; or pass `hitstop: 0`), `onShake: (px, ms) => GAME.shake(px, Math.ceil(ms * 60 / 1000))`. On this starter leave `view` out of `create` (create keeps a copy and the field changes with the window); the Draw step clips to the live field instead.
2. *Anchors and obstacles:* `GAME.anchor('master' | 'apprentice' | 'anvil-master' | 'anvil-apprentice')` -> `{x, y, cy, top, left, w, h, footY, world}` in CSS px. `getObstacles()` returns each living unit's box `{x, y, w, h, id}` in the same coordinates as the hit points; `uiRects()` returns `GAME.uiRects()` (CSS px: `rail`, `bar`, `banner` while shown, `pad` on phones, `title`, `results`) and `GAME.unitRects()` (the two smiths and the two anvils, each with its `id`).
3. *Hit:* `onHit(hit, game)` runs on the frame a hammer blow lands on an anvil: `hit = {kind: 'strike', target: 'anvil-master' | 'anvil-apprentice', from: 'master' | 'apprentice', x, y (the contact point on the anvil, CSS px), dir (1 = her blows travel right, -1 = his travel left), crit (a PERFECT answer), heavy (the release of a heavy blow), rating, cue, note, t}`; the master's calls and the player's PERFECT / GOOD answers send it (misses and strays do not). Read-only. Feedback helpers: `GAME.shake(px, frames)`, `GAME.flash(color, frames, alpha)` (visual only: a rhythm game has no hit-stop, never pause the stage). In `onHit(hit, game)`: `fx.hit(hit.x, hit.y, {kind: hit.heavy ? 'ring' : 'auto', dir: hit.dir, crit: hit.crit, target: hit.target, from: hit.from})`, once per call.
4. *Clock:* `update(game, info)` runs every 60 Hz frame of every scene; `info.dt` is 16.67 ms. The stage clock is `GAME.stage.clock()` (the F-04 / F-03 music clock); animate on the beat with `GAME.stage.beatOf() % 1`. Never stop or slow the stage. In `update(game, info)`: `fx.update(info.dt)`.
5. *Draw:* `draw(g, layer, game)` with `layer === 'fx'`: CSS px over the world (the canvas context is already scaled to CSS px), after the smiths, anvils and built-in sparks, before the rail, rating words and cards; `'world'`: world px (960 x 540, feet on y = 486) inside the world transform: when `layer === 'fx'`: `const f = GAME.fieldRect(); g.save(); g.beginPath(); g.rect(f.x, f.y, f.w, f.h); g.clip(); fx.draw(g); g.restore();` (the live field every frame; the hit points are CSS px)
6. *Reset:* `onSongStart(ev, game)` (a song starts) or `onNewGame(game)`: `fx.clear()`

**Common mistakes:**

- Effects missing in `?t=&freeze=1` shots -> they advanced on real time; advance only in `update`.
- Double shake on criticals -> the starter already shakes on hits; keep one of the two (`shake: 0` here, or the starter flag off).

## Checks

- [Hit sparks & spell bursts] Every hit shows one impact at its target on the hit frame (spells their burst, criticals bigger with a white flash); nothing covers UI rects.
- `?auto=1` still plays the song to the results card with the top grade (about 82 s for the 4 shipped parts; about 18 s more per added 8-bar part), with the addons working on every relevant event; `?t=<ms>&freeze=1` shows them mid-game; no built-in duplicates; no console errors.

## Self-check without a browser

- Each module file is byte-identical to the one given: `hit-sparks.js` sha256 `4ffa37bc1a39cbcb...`.
- `node --check` your addon script (copy an inline script to a temp .js). Outside the registration slot, the starter is unchanged (diff it).
- [Hit sparks & spell bursts] Trace one hit: hit site -> `fx.hit` / `fx.burst` -> `update` -> `draw`.
- Trace one autoplay event from the event site (`onEvent` of an autoplay song: her first `call` in part 1, your first `rate` one bar later, a heavy blow's `call` release in part 4, the `end` event with the grade) through your addon hooks to the draw, and say which hooks you added.
