# Add Torchlight risk meter to The Sunken Abbey starter

`index.html` is a complete game built on the Gothic expedition crawl element; build on it. `index.README.md` documents its extension points. Add:

- `torch-meter.js` (one global, `GameDNA_TorchMeter`), API in `torch-meter.README.md`

## Rules

1. **Modules verbatim:** load each addon module in the ADDONS SLOT `<script>` (pasted unchanged) or as `<script src>` tags right above it (`rank-positions.js` is already loaded by the starter: never load it twice). **Ranks, stress and light follow the starter's own rules and override the add-on READMEs' generic advice:** ranks are Rank positions & skill reach's (the starter already runs it: never create a second rank instance), an addon's bars go only into `GAME.barSlot(id).extra` (under the HP bar, one slot per rank) and the party rows' spare line (`drawPartyRow`), light changes only through the `dark` draw layer and the `modSurprise` / `modLoot` / `modCrit` hooks with `GAME.flags.builtinLight = false`, and actions change only through `chooseAction`. Never edit a module or the starter's own systems; add code only through the extension points.
2. **Register each addon** as one object: push it onto `GAME.addons` in the ADDONS SLOT `<script>` of `index.html` (it runs before the game boots, so addons see the first run and every `?t=` frame) (hooks: `onHit(ev, game)`, `onKey(key, game)`, `update(game, info)`, `draw(g, layer, game)` with layer `fx` | `dark` | `overlay`, `drawUI(g, game)`, `drawBar(g, info, game)`, `drawPartyRow(g, info, game)`, `onRunStart(game)`, `onRunEnd(result, info, game)`, `onScene`, `onEvent`, `onTurn`, `onKill`, `onAction`, `onStep`, `onLoot`, `onBattleStart`, `onBattleEnd`, and the chains `chooseAction(action, unit, info)`, `modSurprise(chance, info)`, `modLoot(mult, info)`, `modCrit(chance, info)` that return a new value). New classes, skills, enemies and packs go in the same slot through `GAME.addSkill`, `GAME.addClass`, `GAME.addEnemy`, `GAME.addPack`. **Unit positions:** use the live `GAME.anchor(id)` (`'h0'`..`'h3'` heroes, `'f<n>'` foes, canvas logical px where it is drawn this frame) and avoid `GAME.uiRects()` (turn strip, banners, bars, HUD panels).
3. **Turn off the starter's built-in equivalent** of each addon (check its README flags); otherwise both draw.
4. **Keep everything working:** `?auto=1`, `?t=<ms>&freeze=1`, `?seed=`, `?speed=`, keys P (autoplay), Z (ok), X (back), Esc (pause), T (torch), 1-4 (skills), M (move), F (flee), arrows / WASD through `GAME.held`, taps and the touch walk arrows. Addons advance only in the `update` hook (never on real time), so `?t=` fast-forward shows them; consume no game key.
5. Keep the native resolution and integer scaling; anything new you draw or name is original (no real game, character, place or brand names).

## Torchlight risk meter

The party's light runs from 100 down to 0 while it walks and comes back when a torch is lit. The light falls through tiers: each darker tier draws a darker screen with a smaller pool of light around the torch and reports bigger multipliers for loot, enemy first strikes and enemy crits, so pressing on in the dark is a choice between risk and reward. The module only reports the tier's multipliers; the game applies them with its own numbers and its own dice. A meter shows the torch, the tier and the multipliers; the HUD is never darkened. The tiers are plain data with a headless checker that proves darkness and every multiplier rise tier by tier. Canvas 2D, no WebGL.

**Parameters:** `drainPerSec` = 2.85, `torchAmount` = 60, `tiers` = five, `darkness` = 1, `meter` = bottom-left, `tint` = warm, `eyes` = on, `style` = auto.

**Wiring** (one addon object):

1. *Once, in the registration slot (before boot):* `torch = GameDNA_TorchMeter.create({view, params: {drainPerSec: 2.85, torchAmount: 60, tiers: 'five', meter: 'bottom-left', tint: 'warm'}, source, camera, uiRects, avoid})`; `source()` is the torch-bearer in WORLD px and `camera()` the world -> view offset, so `source() - camera()` is where the bearer is drawn in the px `drawDark` paints in. Here the world is the abbey hall as drawn: `o = GAME.I.toScreen(0, 0)` is the hall origin in canvas px, `v = GAME.viewRect()`. `view: () => ({w: v.w, h: v.h})`; `camera: () => ({x: v.x - o.x, y: v.y - o.y})`; `source()` = the living hero with the lowest rank (the front, the torch-bearer): `a = GAME.anchor(id)`, return `{x: a.x - o.x, y: a.top + a.h * 0.3 - o.y}` (null while `GAME.I` or the anchor is missing). Draw the torch translated to the view (`g.translate(v.x, v.y)`, clipped to `v`), so `uiRects()` / `avoid()` are `GAME.uiRects()` / `GAME.unitRects()` minus `v.x, v.y`, plus each unit's `GAME.barSlot(id)` rects.
2. *The fixed play step (also reached by ?t= fast-forward and ?auto=1):* `torch.step(stepMs, moved)` only while exploring; `moved` = the party really moved this step. Set `moved = true` in `onStep(info)` when `info.dx !== 0`; in `update(game, info)`, when `game.scene === 'play'` and `info.dt > 0`, call `torch.step(info.dt, moved)` and reset `moved`. drainPerSec 2.85 per second of walking is the starter's own light pace (its built-in light lost 9 per 600 px segment at 190 px/s); keep it.
3. *Darkness and meter:* `torch.drawDark(ctx)` after the world, before every bar and HUD panel; `torch.drawMeter(ctx)` after the HUD. Set `GAME.flags.builtinLight = false` in the ADDONS SLOT; `drawDark` in `draw(g, 'dark', game)`, `drawMeter` in `drawUI(g, game)` during `play`.
4. *Rolls:* Multipliers only through the game's own rolls. `modLoot(mult)` -> `torch.loot(mult)`; `modSurprise(chance)` -> `torch.surprise(chance)` (a probability); `modCrit(chance, info)` is in percent points: for `info.side === 'b'` return `torch.crit(chance / 100) * 100`, heroes unchanged.
5. *Torches and new runs:* `torch.refuel()` where the game lights a torch, `torch.clear()` on a new run. Refuel on the starter's `torch` event (`onEvent`, key T or the torch button; it already spends the torch), `torch.clear()` in `onRunStart`. Do not make the autoplayer light torches.

**Common mistakes:**

- Pool of light away from the leader, eyes on units -> `source()` returned screen px without `camera()` (or the camera twice); check `source() - camera()` against where the leader is drawn.
- Light drains while standing -> pass the real movement of the step, not a held key.
- Never add actions, rules, autopilot purchases or torch uses, and never change the game's pacing (walk speed, drain, route) to make a check pass; if a check cannot be met, report it.

## Checks

- [Torchlight risk meter] Walking lowers the light, standing does not, a torch raises it with a flare; each tier darkens the screen and shrinks the pool; the HUD stays exactly as bright.
- [Torchlight risk meter] In a dark tier loot is bigger and enemies strike first and crit more often through the game's own rolls. `?auto=1` (seed 13, about 57 s of walking, no torch lit) reaches the Dark tier (light 0) at least once, about 35 s into the walking, and the run still ends on the results scene.
- `?auto=1` still plays seed 13 to the results scene, with the addons working on every relevant event; `?t=<ms>&freeze=1` shows them mid-game; no built-in duplicates; no console errors.

## Self-check without a browser

- Each module file is byte-identical to the one given: `torch-meter.js` sha256 `0efcd7284dcbba8a...`.
- `node --check` your addon script (copy an inline script to a temp .js). Outside the registration slot, the starter is unchanged (diff it).
- [Torchlight risk meter] `torch` exists before the first step; `torch.step` is in the ONE fixed step after movement; `drawDark` before the HUD, `drawMeter` after it.
- [Torchlight risk meter] Walk one example: drain 2.85/s, 60 steps (1 s) of walking = -2.85 light; at light 20 (Gloom) `loot(10)` = 15 and `surprise(0.1)` = 0.2. Seed 13: 100 / 2.85 = about 35 s of walking to light 0, inside its about 57 s.
- Trace one autoplay event from the hit site (`onHit` during an autoplay run: one hero skill on a foe, one foe skill on a hero) through your addon hooks to the draw, and say which hooks you added.
