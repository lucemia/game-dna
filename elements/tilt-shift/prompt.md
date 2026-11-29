# Add a tilt-shift miniature look to my game

Defaults:
`{{band}}` = 0.2 · `{{falloff}}` = 0.3 · `{{blur}}` = 6 · `{{angle}}` = 0 · `{{saturation}}` = 0.18 · `{{contrast}}` = 0.08 · `{{pullMs}}` = 600

---

You are given `webgl-post.js` (global `GameDNA_Post`), `tilt-shift.js` (global `GameDNA_TiltShift`) and their READMEs. **Include both verbatim**, `webgl-post.js` first, before the game script; never rewrite them.

A sharp band, growing blur above and below, a small colour lift: the level reads as a tabletop model. HUD pixels never blur. Add code only; never replace, rename or delete existing functions; never change the canvas size, CSS, transform or smoothing.

**First, map my game**: the canvas and any draw scale; the fixed step and frame counter; every draw path (title, play, battle, pause, result, and the draw after the `?t=` fast-forward); the camera and any HUD offset of the map; HUD panels and windows; the point of interest in each mode (hero, cursor, selected or acting unit) and its on-screen y; screens that must stay fully readable (menus, battle screens). Reuse any existing `GameDNA_Post`.

**Integration points**

1. **Create**, once, after the canvas exists:
```js
const tilt = GameDNA_TiltShift.create({ canvas: <game canvas>, clock: () => <frame counter> * <step ms>,
  params: { band: {{band}}, falloff: {{falloff}}, blur: {{blur}}, angle: {{angle}}, saturation: {{saturation}}, contrast: {{contrast}}, pullMs: {{pullMs}} },
  uiRects: () => [ /* every HUD panel, bar and open window drawn now: canvas px */ ] });
```
   If the game draws with a scale (a devicePixelRatio-sized backing store), pass `view: {w, h}` and give everything in those units.
2. **Focus** (on-screen y: camera subtracted, HUD offset added):
   - A moving point of interest the camera follows (hero): `tilt.track(() => <hero screen y>)` once, and `tilt.update(<step ms>)` in the fixed step.
   - A point that jumps (tactics cursor, selected unit, acting enemy, a speaker): `tilt.focus(<screen y>, { ms: {{pullMs}} })` in the step where it changes. Repeating the same target is harmless.
   - Aim at the sprite's middle, not its corner.
3. **Readable screens**: `tilt.setEnabled(false)` when a menu, battle screen or full-screen window opens, `setEnabled(true)` when it closes; or keep it on with a wide band if that screen is a map.
4. **Render**: `tilt.render()` as the last line of every draw path.

**Keep every other caller working**: never read `tilt.active` or the overlay for game logic; `?auto=1` and `?t=` must behave as before.

**Self-check without a browser**
- Modules byte-identical, loaded in order; one `GameDNA_Post` per canvas.
- `clock` is step-counted (no `Date.now()`); `focus` and `update` run in the step, so the `?t=` fast-forward replays them.
- Every draw path ends with `tilt.render()`, including the single draw after the fast-forward.
- `uiRects` lists every HUD element in canvas px; focus targets use the same units and camera offset as the draw.
- Walk the defaults on a 224 px tall game with the target at y = 100: sharp rows 78–122, blur growing to 3.7 px radius, full blur above y = 11 and below y = 189.

**Acceptance checks**
1. The rows around the point of interest are exactly as drawn; the blur grows smoothly toward the top and bottom with no visible seam.
2. When the focus target changes, the band glides there over about {{pullMs}} ms; it never jumps or points at empty ground.
3. HUD text and panels stay crisp, even in the most blurred rows, with no light smear around them.
4. `?webgl=0` looks and plays exactly as before; `?auto=1` ends as the original with WebGL on and off, no console errors.
