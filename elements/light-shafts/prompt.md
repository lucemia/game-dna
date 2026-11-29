# Add light shafts (god rays) to my game

Defaults:
`{{intensity}}` = 0.9 · `{{decay}}` = 0.965 · `{{density}}` = 0.85 · `{{threshold}}` = 0.72 · `{{reach}}` = 0.6 · `{{tint}}` = #ffe2b0 · `{{blend}}` = add · `{{source}}` = both · `{{samples}}` = 32 · `{{quality}}` = auto · `{{dust}}` = 0.5

---

You are given `webgl-post.js` (global `GameDNA_Post`), `light-shafts.js` (global `GameDNA_LightShafts`) and their READMEs. **Include both verbatim**, `webgl-post.js` first, before the game script; never rewrite them. Read the light-shafts README first.

Bright, unoccluded pixels near a light are blurred toward it, so darker things in front cut streaks pointing away from the light. Add code only: never replace, rename or delete existing functions; never change the canvas size, CSS, transform or smoothing.

**First, map my game**: the canvas and any draw scale; the fixed step and frame counter; every draw path (title, play, pause, battle, result, and the draw after the `?t=` fast-forward); the camera; HUD and menu rectangles; where light should come from (a sun or moon, windows, lamps, glowing things) and what is bright or dark near it. Reuse any existing `GameDNA_Post`.

**Integration points**

1. **Create**, once, after the canvas exists:
```js
const post = GameDNA_Post.create({ canvas: <game canvas>, clock: () => <frame counter> * <step ms>, params: { passes: 'none' } });
const shafts = GameDNA_LightShafts.create({ post, clock: () => <frame counter> * <step ms>,
  light: () => ({ x: <light x on screen>, y: <light y on screen> }),
  params: { intensity: {{intensity}}, decay: {{decay}}, density: {{density}}, threshold: {{threshold}}, reach: {{reach}}, tint: '{{tint}}', blend: '{{blend}}', source: '{{source}}', samples: {{samples}}, quality: '{{quality}}', dust: {{dust}} },
  uiRects: () => [ /* whole HUD plates drawn now, canvas px */ ] });
```
   Light in screen units (world minus camera); off-screen is fine (a sun above a top corner). Scaled backing store: pass `view: {w, h}`.
2. **Light layer** (lamps, wisps, windows, a sun disc you draw): in the draw path `const L = shafts.layer();` (cleared each frame), `shafts.disc(x, y, r, colour)` or fill the opening, then draw what stands in front of that light with `L.globalCompositeOperation = 'destination-out'`.
3. **Render**: `shafts.render()` as the last line of every draw path.

**Choosing the source**: bright sky behind darker trees or ruins: `'luma'`, threshold just above the brightest solid surface near the light. A bright ground (grass, sand, top-down daylight): light off-screen in a top corner, threshold 0.8–0.9, intensity 0.5–0.8, `blend: 'screen'`. Night or lamp light: `'layer'`. A threshold under the ground colour hazes everything.

**Keep every other caller working**: never read `shafts.active` or the overlay for game logic; `?auto=1` must end the same with WebGL on and off.

**Self-check without a browser**
- Modules byte-identical, loaded in order; one `GameDNA_Post` per canvas; `clock` step-counted (no `Date.now()`).
- Every draw path ends with `shafts.render()`.
- `light`, `uiRects`, layer drawing use the same screen units as the game's draw.
- Walk one pixel: light (100, 50), pixel (300, 150), density 0.85, 32 samples: it gathers toward the light every 5.9 px; a dark sprite on that line removes samples, so the pixel is darker than its neighbours: a streak pointing away from the light.
- Threshold sits between the brightest channel of your solid surfaces and of the sky.

**Acceptance checks**
1. Visible shafts radiate from the light; trees, walls and sprites in front cut streaks pointing away from it; a hidden light makes none.
2. HUD looks exactly as before; nothing hazes the whole screen.
3. `?webgl=0` looks and plays exactly as before; `?auto=1` ends as the original with WebGL on and off, no console errors.
