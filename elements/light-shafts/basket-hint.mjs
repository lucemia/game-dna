// Basket hint for J-05 light-shafts: how to wire the module into an UNKNOWN game, by role. Requires I-08 webgl-post.js.
export default {
  stage: 'effects',
  does: 'Screen-space light shafts (god rays) on the I-08 WebGL post layer: bright, unoccluded pixels near a light position (a sun, a window, a lamp, a glowing creature), plus whatever the game draws into a light layer, are blurred radially toward that light, so trees, walls, pillars and sprites in front cut streaks that point away from it. The light may sit off-screen (a sun above a top corner) or follow a host object; dust motes drift inside the beams; a cheap 1/4-resolution mode for phones. HUD rects never emit and stay untouched. **It requires I-08: `webgl-post.js` is shipped in this basket and must load before `light-shafts.js`.** If the game (or another basket element) already creates a `GameDNA_Post` instance, create it first and pass it as `post`. Without WebGL, or with `?webgl=0`, nothing changes.',
  params: {
    intensity: 'create `params.intensity`', decay: 'create `params.decay` (0.8..1)', density: 'create `params.density` (ray length)',
    threshold: 'create `params.threshold` (0..1: just above the brightest SOLID surface near the light)', reach: 'create `params.reach` (screen heights)',
    tint: 'create `params.tint`', blend: 'create `params.blend` (`screen` on bright daylight)', source: 'create `params.source` (`luma` | `layer` | `both`)',
    samples: 'create `params.samples`', quality: 'create `params.quality` (`auto` picks cheap on phones)', dust: 'create `params.dust`'
  },
  steps: [
    ['Page head, before the game script', 'Load `webgl-post.js`, then `light-shafts.js`, both verbatim.'],
    ['Once, after the game canvas exists and after the state the clock reads (and after the game\'s own `GameDNA_Post.create`, if any)',
      '`post = GameDNA_Post.create({canvas: <the game canvas>, clock: () => <frame counter> * <step ms>, params: {passes: \'none\'}})` unless the game or another basket element already made one; then `shafts = GameDNA_LightShafts.create({post, clock: <same>, light: () => ({x, y}) /* screen units, camera subtracted; off-screen allowed */, params: {intensity: {{intensity}}, decay: {{decay}}, density: {{density}}, threshold: {{threshold}}, reach: {{reach}}, tint: \'{{tint}}\', blend: \'{{blend}}\', source: \'{{source}}\', samples: {{samples}}, quality: \'{{quality}}\', dust: {{dust}}}, uiRects: () => <HUD bars, windows, menus drawn now, canvas px>})`. If the game draws with a scale, add `view: {w, h}` and give the light and rects in those units.'],
    ['EVERY draw path (title, play, battle, pause, result, and the single draw after the `?t=` fast-forward)',
      'Optional light layer: `const L = shafts.layer()` (cleared once per frame), `shafts.disc(x, y, r, colour)` on each lamp / glowing thing or fill a window opening, then draw what stands IN FRONT of that light with `L.globalCompositeOperation = \'destination-out\'`. Then `shafts.render()` as the last line (screens without a light too).']
  ],
  gotchas: [
    'The whole screen hazes over with no streaks -> the threshold is under the ground or wall colour (everything emits); compute the brightest RGB channel of the ground and the sky and put the threshold between, or use `source: \'layer\'`.',
    'Top-down daylight map -> light off-screen in a top corner, threshold 0.8-0.9, intensity 0.5-0.8, `blend: \'screen\'`; trees and roofs cut the streaks.',
    'Nothing in a night scene -> no bright pixels; draw the lights into `layer()` / `disc()`.',
    'Streaks come from the HUD -> HUD plates missing from `uiRects` or in the wrong units (a 2x backing store needs `view`).',
    'Streaks slide with the camera or point toward the light -> the light was given in world coordinates; subtract the camera.',
    'A lamp behind a wall still shines -> cut the wall out of the layer with `destination-out` after drawing the lamp.',
    'Two overlays, the game looks blurry or double-graded -> `GameDNA_Post.create` called twice for the canvas; create once and pass `post`.',
    'Clock or uiRects read game state that is created later (a `let S = null` filled by a newGame) -> guard them (`S ? S.t : 0`) or create the module after that state exists.'
  ],
  checks: [
    'Visible shafts radiate from the light; things in front of it cut streaks pointing away from it; a hidden light makes none; the screen is not hazed all over.',
    'HUD text and panels look exactly as without the module.',
    'With `?webgl=0`: looks and plays exactly as before; `?auto=1` ends the same with WebGL on and off.'
  ],
  selfcheck: [
    'Load order `webgl-post.js` -> `light-shafts.js` -> game; exactly one `GameDNA_Post.create` for the canvas.',
    'Every draw path ends with `shafts.render()`; `clock` is the step counter; the light is in screen units.',
    'Walk one pixel: light (100, 50), pixel (300, 150), density 0.85, 32 samples: one sample every 5.9 px toward the light; a dark sprite on that line makes the pixel darker than its neighbours.'
  ],
  wants: {
    'ui-rects': { title: 'HUD rects', text: 'Pass the same HUD / window rects to light-shafts as `uiRects` (canvas px; whole backing plates) so HUD pixels never emit light and never change.', check: 'The HUD looks identical with and without the shafts.' }
  }
};
