# Add springy ui motion to The Lantern Vaults starter

`index.html` is a complete game built on the block-push puzzle with undo element; build on it. `index.README.md` documents its extension points. Add:

- `springy-ui.js` (one global, `GameDNA_SpringyUI`), API in `springy-ui.README.md`

## Rules

1. **Modules verbatim:** load each addon module in the ADDONS SLOT `<script>` (pasted unchanged) or as `<script src>` tags right above it. Never edit a module or the starter's own systems; add code only through the extension points.
2. **Register each addon** as one object: push it onto `GAME.addons` in the ADDONS SLOT `<script>` of `index.html` (it runs before the game boots, so addons see the title, every vault and every `?t=` frame) (hooks: `onEvent(ev, game)`, `onLevel`, `onMove`, `onPush`, `onBump`, `onUndo`, `onRestart`, `onSolved`, `onDead`, `onEnter`, `onSlide`, `onTarget`, `onKey(key, game)`, `update(game, info)`, `draw(g, layer, game)` with layers `world | fx | hud | overlay`, `drawUI(g, game)`, `onWindow({id, open}, game)`, `onScene`, `onNewGame`, `onEnd`). Windows, rows, highlights and numbers go through `GAME.setUI({window, row, glide, number})`: a UI-motion addon replaces those four calls. New vaults and tiles go in the same slot: `GAME.addLevel({id, name, map: [rows], min})`, `GAME.addTile(id, {name, ch, slide, solid, color, draw})`. **Positions:** anything placed on the hero or a crate uses the live `GAME.anchor('hero' | 'crate0')` (CSS px) and stays outside `GAME.uiRects()`.
3. **Turn off the starter's built-in equivalent** of each addon (check its README flags); otherwise both draw.
4. **Keep everything working:** `?auto=1`, `?t=<ms>&freeze=1`, `?level=`, `?unlock=1`, keys arrows / WASD, Z / U / Backspace (undo, hold to rewind), R, X / Esc, Enter / Space, P, taps on tiles and buttons, swipes, `GAME.held`. Addons advance only in the `update` hook (never on real time), so `?t=` fast-forward shows them; consume no game key.
5. Keep the native resolution and integer scaling; anything new you draw or name is original (no real game, character, place or brand names).

## Springy UI motion

Motion design for the windows and menus a game already draws: panels open with an elastic pop, slide or unfold and close faster than they open, list rows stagger in, the selection highlight glides between rows on a damped spring and the chosen row lifts, numbers roll to their new value and a backdrop dim fades. The game keeps drawing every window at its final rect; the module only wraps those draw calls, never reads or delays input, and runs on its own step clock so frozen screenshots and autoplay stay deterministic.

**Parameters:** `open` = 260, `close` = 140, `bounce` = 0.12, `style` = auto, `stagger` = 30, `glide` = 140, `lift` = 2, `dim` = 0.35, `count` = 450, `reduced` = system.

Wire it through the extension points above; the API is in `springy-ui.README.md`.

## Checks

- [Springy UI motion] A menu opens with a small overshoot, its rows sliding in one after another; it closes faster than it opened; modal windows fade a backdrop dim.
- [Springy UI motion] Moving the cursor: the highlight or pointer glides to the new row, which lifts slightly; numbers roll when they change.
- [Springy UI motion] Pressing confirm the instant a window appears does what it did before; `?auto=1` ends exactly as before; `?t=...&freeze=1` gives the same frame every run.
- `?auto=1` still solves every vault and reaches the end card (about 76 s for the 8 shipped vaults), with the addons working on every relevant event; `?t=<ms>&freeze=1` shows them mid-game; no built-in duplicates; no console errors.

## Self-check without a browser

- Each module file is byte-identical to the one given: `springy-ui.js` sha256 `477d4f90a2f174be...`.
- `node --check` your addon script (copy an inline script to a temp .js). Outside the registration slot, the starter is unchanged (diff it).
- Trace one autoplay event from the event site (`onEvent` of an autoplay run: the first push in vault 1, the stuck crate and the held-undo rewind in vault 3, the solved event that lights the plates) through your addon hooks to the draw, and say which hooks you added.
