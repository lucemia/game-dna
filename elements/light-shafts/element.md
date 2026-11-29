# J-05 Screen-space light shafts

## 1. What it is

Light shafts ("god rays") are the visible beams you see when a bright light shines past trees, pillars or window frames through slightly hazy air. This element fakes them in screen space, on the finished 2D frame: each pixel looks along the line toward a light position and gathers the bright, unoccluded pixels it meets (bright = sky, a window, a lamp; dark = something solid). Whatever is darker than the light in front of it therefore cuts a dark streak that always points away from the light, and the gaps between leaves or pillars become bright beams. There is no depth buffer: occlusion comes from brightness and from an optional **light layer**, a transparent canvas into which the game draws what really is a light (a window opening, a lamp, a glowing creature) and then cuts out what stands in front of it. Dust motes can drift inside the lit beams.

The light position is given by the game every frame: a sun or moon in the backdrop, an off-screen sun above a top corner (nearly parallel shafts), or a host object (a lantern, a wisp). It is a J-family element on I-08: four passes on the shared `GameDNA_Post` chain (order 500–503, the volumetric band, before bloom and colour grading). Without WebGL, or with `?webgl=0`, nothing changes.

## 2. Default parameters

| Key | Default | Range | Meaning |
|---|---|---|---|
| `intensity` | 0.9 | 0–3 | Strength of the shafts |
| `decay` | 0.965 | 0.8–1 | Weight kept per 1/64 of a ray, any sample count (lower = shafts fade faster away from their source) |
| `contrast` | 1.6 | 1–3 | Module-only: power on the gathered light (crisper streaks, less haze) |
| `haze` | 0.3 | 0–1 | Module-only: share added as fog; the rest lights what is there, so characters are lit, not fogged |
| `veil` | 0.7 | 0–1 | Module-only: how far the fog may go toward white (a glowing sprite keeps its face) |
| `wrap` | 0 | 0–1 | Module-only: light wrapping onto things right in front of the light (backlit posts keep their value) |
| `density` | 0.85 | 0.1–1 | Share of the distance to the light each ray gathers (longer streaks toward 1) |
| `threshold` | 0.72 | 0–1 | Brightest-RGB-channel value above which a pixel lets light through |
| `knee` | 0.35 | 0–1 | Module-only: soft knee as a fraction of the threshold |
| `reach` | 0.6 | 0.05–3 | Radius of the emitting area around the light, in screen heights (Gaussian falloff) |
| `tint` | #ffe2b0 | colour | Shaft colour (warm sunlight) |
| `blend` | add | add, screen | Soft add, or screen for bright daylight scenes |
| `source` | both | both, luma, layer | Bright pixels, the light layer, or both |
| `samples` | 32 | 8–64 | Coarse ray samples (high quality; × 6 fine samples); cheap ≤ 16 × 4 |
| `quality` | auto | auto, high, cheap | 1/2 resolution, or 1/4 for phones; auto = cheap on coarse pointers and overlays over 3.2 MP |
| `dust` | 0.5 | 0–1 | Dust motes inside the beams |
| `dustSize`, `dustStyle`, `wind` | 1, auto, 0.3 | | Module-only: mote size, soft / pixel squares (auto = pixel for views ≤ 480 px wide), drift |

## 3. Variants

- **Dusk sun** (demo "Dusk Meadow"): luma source, threshold 0.82, reach 0.45, intensity 1.8, contrast 1.8, haze 0.4, veil 0.8, wrap 0.2, warm tint #ffd49a, dust 0.7.
- **Window beams** (demo "Window Hall"): light-layer source (window openings), light just above the top edge, reach 1.7, intensity 1.5, haze 0.4, wrap 0 (crisp gaps between the beams), dust 0.7.
- **Lamp or wisp at night** (demo "Moonlit Ruins"): light-layer source following a host object, the columns in front cut out, reach 0.9, intensity 1.9, haze 0.4, veil 0.75, wrap 0.8, cool tint #bfe6ff; the wisp's light is a small core disc and a wide soft halo so its sprite stays readable, and the wall, floor and both columns are cut out of the layer (a light placed behind them by hand is hidden).
- **Daylight, off-screen sun**: luma, threshold 0.85, reach 0.9, intensity 0.6, screen blend, dust 0.3: a bright map where trees and roofs cut streaks without washing the ground.
- **Phone (cheap)**: quality cheap, 16 samples, dust 0.3.

## 4. Interface

**Needs**
- I-08 `webgl-post.js` loaded first (`GameDNA_Post`); the game's instance passed as `post`, or the module makes one.
- A light position every frame (`light: {x, y}` or a function, `setLight()`), in the game's screen units; off-screen allowed.
- `render()` (or `post.render()`) once per drawn frame on every draw path, including the single draw after the `?t=` fast-forward.
- Optional: the step clock in ms; HUD rects (`uiRects`, canvas px or `view` units) or the shared `uiMask`; light-layer drawing.

**Provides**
- Shaft passes on the post chain; `layer()` (cleared on the first call of each frame) and `disc(x, y, r, color, alpha)`.
- `setLight`, `light()`, `setParams`, `setEnabled`, `setUiRects`, `clear`, `stats()`.

**Delivery (v1).** `module/light-shafts.js` (one global `GameDNA_LightShafts`; API, a 15-line integration and a self-check in `module/README.md`), shipped with `webgl-post.js`. The module draws nothing on the game canvas. `tint` and `disc()` colours may be skin tokens resolved through `GameDNA_Skin.resolve(options.skin)`.

## 5. Screen rules (exact numbers)

- **Source** (1/2 res, 1/4 in cheap): four bilinear taps 0.75 input texel apart; per tap br = max(r, g, b), kw = threshold × knee, q = clamp(br − threshold + kw, 0, 2kw)² / 4kw, weight = clamp(max(q, br − threshold) / curve(1), 0, 1) (pure white passes fully); source = mean(colour × weight) × [luma on] + layer.rgb × layer.a × [layer drawn this frame]; × exp(−d² / reach²) with d the aspect-corrected distance (screen heights) from the light clamped to the screen; × (1 − HUD mask).
- **Coarse gather** (same res): delta = (light − uv) × density / N; one jittered start per pixel (stable hash, ±½ step); N samples weighted 1, d, d², … with d = decay^(64/N); samples outside the screen add 0; result divided by Σ decayⁱ (a weighted mean, 0..1).
- **Fine gather** (same res): 6 samples (4 in cheap) spread over one coarse step, plain mean: N × 6 effective samples without banding.
- **Composite** (full res): sc = gathered × max-channel^(contrast − 1); add = sc × tint × intensity × 2.2 × (1 + 0.6 (contrast − 1)); dust: two drifting grids of cells (22 and 14 view px; wind × 9 px/s sideways, 3 px/s down, the smaller grid × 0.6), a cell holds a mote when its hash < 0.25 + dust × 0.6, radius 0.8–1.7 × dustSize (× view height / 300 in soft style), twinkle 0.55 + 0.45 sin, visible only where luma(shafts) passes smoothstep(0.03, 0.15); fog = c + (1 − c)(1 − e^(−add)) × veil (`screen`: 1 − (1 − c)(1 − add × veil)); wide = the shafts averaged over 8 taps at 0.04 and 0.08 screen heights, addL = max(add, shaped(wide) × tint × gain × wrap); lit = c + c(1 − c)(1 − e^(−2.6 addL)) (at most c(2 − c): never clips, values keep their order); out = mix(lit, fog, haze); motes are a soft add on top; ±0.5/255 dither where add > 0.002; HUD mask pixels output unchanged.
- **Light** read once per frame (function or point); non-finite values keep the last good one; uv clamped to ±20 screens (a far light: parallel rays, never NaN).
- **Watchdog frames** (I-08 repaints without `render()`): the last light layer is kept.
- **Cost**: see `checks/cost.json` (1280 px at dpr 2 and 390 px at dpr 3, high and cheap).

## 6. Common mistakes (symptom → fix)

- The whole screen hazes over, no streaks → threshold below the ground or walls (everything emits) or reach too large; raise threshold above the brightest solid surface near the light, or switch to `source: 'layer'`.
- No shafts at all in a night scene → luma finds no bright pixel; draw the light (lamp, moon, wisp) into `layer()` / `disc()`.
- Shafts come from the HUD text or a white panel → the HUD is not in `uiRects` (or in the wrong units: pass `view`).
- Streaks point toward the light, or slide when the camera moves → the light position is in world coordinates; subtract the camera exactly as the draw does.
- A lamp behind a wall still throws beams → the occluder was not cut out of the layer; draw it with `destination-out` after the light.
- A glowing creature turns into a white blob on its own light → the core disc is too big or too strong, or `veil` is 1; use a small core (about half the sprite) and a wide soft halo, keep `veil` ≤ 0.8.
- A pale post in front of the light reads as a dark painted-over block → `wrap` is 0 or the post's cut-out is wider than the post; raise `wrap` (0.6–0.8) and cut out only the post's own pixels.
- Beams flicker on and off, or a frozen screenshot shows none from the layer → the layer is drawn in only some draw paths, or in the update step.
- Two overlays, double grade → `GameDNA_Post.create` called twice; create once and pass it as `post`.
- The game ends differently with `?webgl=0` → game logic read `shafts.active` or the overlay.
- Phones stutter → `quality: 'cheap'` (or leave `auto`), fewer samples.

## 7. Acceptance moments

| Shot | Must be visible |
|---|---|
| `demo/?scene=dusk&t=3000&freeze=1` | Shafts radiate from the sun; the oak's canopy and trunk cut streaks pointing away from it; motes in the lit sky; HUD plate crisp; the knight looks at the sun. |
| `demo/?scene=dusk&t=5500&freeze=1` | The harpy hovers in front of the sun, wings spread: light spills around it and shafts fan between the feathers. |
| `demo/?scene=hall&t=4000&freeze=1` | Three window beams across the hall floor, pillars cut gaps, motes only inside the beams; keeper and knight face each other. |
| `demo/?scene=ruins&t=4700&freeze=1` | The wisp peeks out from behind the column; streaks radiate from it, the column edge throws a dark streak away from it. |
| `demo/?scene=ruins&t=3200&freeze=1` | The wisp hides behind the column: its core is cut out, only the outer halo shines past both edges, rays fan out on both sides and the column throws a dark beam away from it. |
| `demo/?scene=ruins&t=6600&freeze=1` | The wisp behind the broken column: light spills past both sides, the stump throws a dark beam. |
| `demo/?scene=hall&t=4000&freeze=1&split=0.55` | Left without, right with the effect. |
| `demo/?scene=dusk&t=3000&freeze=1&webgl=0` | Plain 2D picture, no errors. |
| `demo/?scene=dusk&t=3000&freeze=1&quality=cheap` | The same shafts at 1/4 resolution, a little softer. |
| Hosts (`checks/hosts/`) | Top-down: an off-screen sun in a top corner, streaks through trees and roofs over the bright meadow, HUD bar untouched, the battle screen too. HD side-scroller: shafts from an off-screen sun through the tree silhouettes and the ridge, HUD panels untouched. `?auto=1` ends as the original with WebGL on and off. |
