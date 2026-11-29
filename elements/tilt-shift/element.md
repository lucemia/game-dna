# J-04 Tilt-shift miniature

## 1. What it is

A lens effect for the finished picture. A horizontal **focus band** stays exactly as the game drew it; above and below it the picture blurs more and more, and colours and contrast lift a little, so a top-down or 3/4 level reads as a **tabletop model** photographed with a tilted lens. The band **pulls focus**: a timed, eased glide to a new point of interest (the selected unit, the cursor row, a speaker), or it **follows** a moving target (the hero, a cart) with a short lag. The band can be tilted. A **depth mode** focuses one layer of a parallax game instead of screen rows.

It is a J-family element on I-08: four passes (`tilt-down`, `tilt-h`, `tilt-v`, `tilt`, order 400–403, the depth-of-field band) on the shared `GameDNA_Post` chain. HUD rects are copied unchanged and never smeared into the blur. Without WebGL, or with `?webgl=0`, nothing changes.

## 2. Default parameters

Fractions are of the view height; pixel sizes are for a 360 px tall view and scale with the view height.

| Key | Default | Range | Meaning |
|---|---|---|---|
| `center` | 0.55 | −0.5–1.5 | Module-only: band centre (moved by `focus` / `track`) |
| `band` | 0.2 | 0–0.6 (module 0–2) | Height of the sharp band |
| `falloff` | 0.3 | 0.05–0.8 | Distance over which the blur grows from 0 to `blur` |
| `blur` | 6 px | 0–14 (module 0–16) | Full blur radius (Gaussian sigma = radius / 2) |
| `angle` | 0° | −30–30 (module ±60) | Band tilt |
| `saturation` | 0.18 | 0–0.6 | Saturation lift outside the HUD |
| `contrast` | 0.08 | 0–0.4 | Contrast lift outside the HUD |
| `pullMs` | 600 ms | 0–2000 | Default focus-pull time |
| `lag` | 220 ms | | Module-only: `track` spring time scale with `update()` (settles in about 2.4 × lag) |
| `res` | auto | auto, 1, 0.5, 0.25 | Module-only: blur buffer scale (auto: 0.5, 0.25 when the overlay is taller than 800 px) |
| `mode` | band | band, depth | Module-only |

## 3. Variants

- **Default**: as above.
- **Gentle**: band 0.3, falloff 0.4, blur 3.5, saturation 0.1, contrast 0.04 (playable all the time).
- **Strong miniature**: band 0.12, falloff 0.2, blur 10, saturation 0.28, contrast 0.12 (title screens, photo mode).
- **Tilted**: band 0.18, falloff 0.28, blur 7, angle −14.
- **No colour lift**: saturation 0, contrast 0 (blur only).

## 4. Interface

**Needs**
- I-08 `webgl-post.js` loaded first; the game's instance passed as `post`, or the module finds or makes one for the canvas.
- `render()` (or `post.render()`) once per drawn frame on every draw path, including the single draw after the `?t=` fast-forward.
- The game's step clock in ms. Optional: a point of interest (`focus(y | {x, y}, {ms, band})` where it changes, or `track(fn)` plus `update(dtMs)` per step), `uiRects` (with `view` when the backing store is scaled), a layer-depth canvas (`depth`).

**Provides**
- The four passes; `focus`, `track`, `update`, `band()`, `blurAt(x, y)`; `setParams`, `setEnabled`, `setUiRects`, `setDepth`; `stats()`.

**Delivery (v1).** `module/tilt-shift.js` (one global `GameDNA_TiltShift`; API, a 15-line integration and a self-check in `module/README.md`), shipped with `webgl-post.js`. The module draws nothing on the game canvas and never writes the shared `uiMask` (other J elements own it); it reads it and keeps its own exact `tiltMask` input.

## 5. Screen rules (exact numbers)

- **Distance**: band mode: p = ((x − W/2)/H, y/H), d = |dot(p − (0, c), n)| with n = (−sin a, cos a); depth mode: d = |depth − c|.
- **Ramp**: r = clamp((d − band/2) / falloff, 0, 1); ramp = r²(3 − 2r) (smoothstep: never decreasing, flat at both ends). Radius R = ramp × blur × H/360 game px.
- **Band rows** (R = 0): output = lift(input) exactly; HUD pixels: output = input.
- **Low-resolution blur**: a 4-tap box downsample to the buffer scale s (taps 0.25/s source px from the texel centre), HUD taps weight 0 (premultiplied); then a horizontal and a vertical 13-tap Gaussian with tap spacing R·s/6 buffer px and weights exp(−i²/18) (sigma = R/2 at every radius).
- **Near the band** (R < 1.5/s device px): a 25-tap disc at full resolution (rings at R/3, 2R/3, R; weights exp(−2ρ²)), HUD taps weight 0; crossfaded into the low-resolution blur with smoothstep(0.6/s, 1.5/s, R), where both have about the same spread: no seam row.
- **Lift**: c = mix(luma, c, 1 + saturation); c = (c − 0.5)(1 + contrast) + 0.5 (Rec. 601 luma), everywhere except HUD pixels.
- **Focus pull**: centre(t) = from + (to − from) × easeInOutCubic((t − t0)/ms) on the game clock; a repeated identical target (within 0.002 of the height) does not restart it. **Track**: a critically damped spring per `update(dt)` (ω = 2000/lag per s; v += (ω²(target − centre) − 2ωv)·dt, substeps ≤ 8 ms), starting from rest, no overshoot, settling in about 2.4 × lag; without `update` the band sits on the target; a new track starts from the current centre.
- **Idle**: blur 0 and no lift → all passes skipped; blur 0 with a lift → only the composite runs.

## 6. Common mistakes (symptom → fix)

- The sharp band sits above or below the hero → focus on world coordinates or the sprite's top-left corner; use on-screen y of the sprite's middle (camera subtracted, map HUD offset added).
- The band jumps instead of gliding → `setParams({center})` or `focus(..., {ms: 0})` on every change; use `focus(y, {ms})` once per change, or `track`.
- The band lags in play but sits on the target in `?t=&freeze=1` stills (or the other way round) → `focus` / `update` called in draw instead of the step.
- A blurred halo of panel colour around the HUD, or blurred HUD text → the panel is missing from `uiRects`, or the rects are in CSS px instead of canvas px.
- Menus or battle screens blurred and unreadable → `setEnabled(false)` while they are open.
- Two overlays, a double grade → `GameDNA_Post.create` called twice for one canvas; create once and pass `post`.

## 7. Acceptance moments

Demo stills (`checks/state.json`, each moment's event checked by `checks/demo-check.py`):
- `?t=3000&freeze=1`: band on the market well; plaza sharp, top and bottom rows at full blur; both HUD panels crisp.
- `?t=10500&freeze=1`: band follows the buggy on the south part of the ring road; the plaza is in the upper blur.
- `?t=13600&freeze=1`: mid-pull from the buggy toward the red cottage at the top.
- `?t=16500&freeze=1`: band on the red cottage at the top edge; the lower two thirds blurred.
- `?t=22500&freeze=1`: band follows a villager walking the ring road.
- `?t=28000&freeze=1`: band on the pond and its fence at the bottom.
- `?webgl=0`: pixel-identical to the game without the element; `?auto=1` ends the same with WebGL on and off.
