# Add modern damage numbers to The Sunken Abbey starter

`index.html` is a complete game built on the gothic expedition crawl element; build on it. `index.README.md` documents its extension points. Add:

- `damage-pop.js` (one global, `GameDNA_DamagePop`), API in `damage-pop.README.md`

## Rules

1. **Modules verbatim:** load each addon module in the ADDONS SLOT `<script>` (pasted unchanged) or as `<script src>` tags right above it (`rank-positions.js` is already loaded by the starter: never load it twice). **Ranks, stress and light follow the starter's own rules and override the add-on READMEs' generic advice:** ranks are A-24's (the starter already runs it: never create a second rank instance), an addon's bars go only into `GAME.barSlot(id).extra` (under the HP bar, one slot per rank) and the party rows' spare line (`drawPartyRow`), light changes only through the `dark` draw layer and the `modSurprise` / `modLoot` / `modCrit` hooks with `GAME.flags.builtinLight = false`, and actions change only through `chooseAction`. Never edit a module or the starter's own systems; add code only through the extension points.
2. **Register each addon** as one object: push it onto `GAME.addons` in the ADDONS SLOT `<script>` of `index.html` (it runs before the game boots, so addons see the first run and every `?t=` frame) (hooks: `onHit(ev, game)`, `onKey(key, game)`, `update(game, info)`, `draw(g, layer, game)` with layer `fx` | `dark` | `overlay`, `drawUI(g, game)`, `drawBar(g, info, game)`, `drawPartyRow(g, info, game)`, `onRunStart(game)`, `onRunEnd(result, info, game)`, `onScene`, `onEvent`, `onTurn`, `onKill`, `onAction`, `onStep`, `onLoot`, `onBattleStart`, `onBattleEnd`, and the chains `chooseAction(action, unit, info)`, `modSurprise(chance, info)`, `modLoot(mult, info)`, `modCrit(chance, info)` that return a new value). New classes, skills, enemies and packs go in the same slot through `GAME.addSkill`, `GAME.addClass`, `GAME.addEnemy`, `GAME.addPack`. **Unit positions:** use the live `GAME.anchor(id)` (`'h0'`..`'h3'` heroes, `'f<n>'` foes, canvas logical px where it is drawn this frame) and avoid `GAME.uiRects()` (turn strip, banners, bars, HUD panels).
3. **Turn off the starter's built-in equivalent** of each addon (check its README flags); otherwise both draw.
4. **Keep everything working:** `?auto=1`, `?t=<ms>&freeze=1`, `?seed=`, `?speed=`, keys P (autoplay), Z (ok), X (back), Esc (pause), T (torch), 1-4 (skills), M (move), F (flee), arrows / WASD through `GAME.held`, taps and the touch walk arrows. Addons advance only in the `update` hook (never on real time), so `?t=` fast-forward shows them; consume no game key.
5. Keep the native resolution and integer scaling; anything new you draw or name is original (no real game, character, place or brand names).

## Modern damage numbers

2020s damage numbers: each hit arcs out of the target and lands, crits pop with a big overshoot, a burst and a short shake, rapid hits on one target roll into one punching total (12 → 47 → 83), every damage type has its own colour and a small procedural icon, misses and blocks are small words, big numbers stay on top, and nothing lands on another unit or the UI. Smooth bold sans on HD canvases, a crisp 1-bit raster on native pixel canvases. Replaces E-01 bouncing numbers (use one or the other).

**Parameters:** `size` = 0, `duration` = 1100, `arc` = 1, `punch` = 0.6, `merge` = 600, `hitstop` = 50, `palette` = vivid, `icons` = on, `crit` = burst, `render` = auto, `stack` = on.

Wire it through the extension points above; the API is in `damage-pop.README.md`.

## Checks

- [Modern damage numbers] A hit shows its number on the hit frame, arcing up and landing above the target, then fading.
- [Modern damage numbers] Three quick hits of one type on one target show one rolling total that punches on each add; a crit is bigger with a burst; heals green `+n`; `MISS` / `BLOCK` as small words; type colours and icons.
- [Modern damage numbers] No number touches another unit, its HP bar, a window, a banner or another number; big numbers are never covered by small ones.
- `?auto=1` still plays seed 13 to the results scene, with the addons working on every relevant event; `?t=<ms>&freeze=1` shows them mid-game; no built-in duplicates; no console errors.

## Self-check without a browser

- Each module file is byte-identical to the one given: `damage-pop.js` sha256 `a605a213fceb55b2...`.
- `node --check` your addon script (copy an inline script to a temp .js). Outside the registration slot, the starter is unchanged (diff it).
- Trace one autoplay event from the hit site (`onHit` during an autoplay run: one hero skill on a foe, one foe skill on a hero) through your addon hooks to the draw, and say which hooks you added.
