// Basket hint for J-04 tilt-shift: how to wire the module into an UNKNOWN game, by role. Requires I-08 webgl-post.js.
// (The coordinator copies this file to tools/basket/tilt-shift.mjs.)
export default {
  stage: 'effects',
  does: 'Tilt-shift miniature on the I-08 WebGL post layer: a horizontal band of the frame stays exactly as drawn, the blur grows smoothly above and below it, saturation and contrast lift a little, so a top-down or tactics map reads as a tabletop model. The band glides to the point of interest (`focus`) or follows a moving one (`track`). HUD rects never blur and never smear into the scene. **It requires I-08: `webgl-post.js` is shipped in this basket and must load before `tilt-shift.js`.** If the game (or another basket element) already creates a `GameDNA_Post` instance, create it first and pass it as `post`. Without WebGL, or with `?webgl=0`, nothing changes.',
  params: {
    band: 'create `params.band` (sharp band, fraction of the view height)', falloff: 'create `params.falloff` (fraction of the view height)',
    blur: 'create `params.blur` (px at a 360 px view)', angle: 'create `params.angle` (degrees)', saturation: 'create `params.saturation`',
    contrast: 'create `params.contrast`', pullMs: 'create `params.pullMs` (focus pull, game ms)'
  },
  steps: [
    ['Page head, before the game script', 'Load `webgl-post.js`, then `tilt-shift.js`, both verbatim.'],
    ['Once, after the game canvas exists (and after the game\'s own `GameDNA_Post.create`, if any)',
      '`tilt = GameDNA_TiltShift.create({canvas: <the game canvas> (or post), clock: () => <frame counter> * <step ms>, params: {band: {{band}}, falloff: {{falloff}}, blur: {{blur}}, angle: {{angle}}, saturation: {{saturation}}, contrast: {{contrast}}, pullMs: {{pullMs}}}, uiRects: () => <every HUD panel, bar and open window drawn now, canvas px>})`. On a scaled backing store add `view: {w, h}`.'],
    ['Point of interest the camera follows (hero, vehicle)', 'once: `tilt.track(() => <its on-screen y, sprite middle, camera subtracted, map HUD offset added>)`; in the fixed step: `tilt.update(<step ms>)`.'],
    ['Where the point of interest JUMPS (cursor moves, unit selected, enemy acts, speaker changes), in the step', '`tilt.focus(<on-screen y of its middle>, {ms: {{pullMs}}})`.'],
    ['Where a menu, battle screen or full-screen window opens / closes', '`tilt.setEnabled(false)` / `tilt.setEnabled(true)` (unless that screen is a map that should stay a miniature).'],
    ['EVERY draw path (title, play, pause, result, and the single draw after the `?t=` fast-forward)', '`tilt.render()` as the last line.']
  ],
  gotchas: [
    'The sharp band sits above or beside the hero -> world coordinates or the sprite corner; use the on-screen y of the sprite middle plus any HUD offset of the map.',
    'The band snaps instead of gliding -> `setParams({center})` on each change; use `focus(y, {ms})` or `track`.',
    'Stills from `?t=&freeze=1` differ from play -> `focus` / `update` called in draw; move them into the step.',
    'A blurred halo of panel colour around the HUD -> that panel is missing from `uiRects` (canvas px, not CSS px).',
    'Menus or battle text unreadable -> `setEnabled(false)` while they are open.'
  ],
  checks: [
    'The rows around the point of interest are crisp; the blur grows smoothly toward the top and bottom, no seam.',
    'When the point of interest changes the band glides there; HUD stays crisp; menus and battles readable.',
    'With `?webgl=0`: looks and plays exactly as before; `?auto=1` ends the same with WebGL on and off.'
  ],
  selfcheck: [
    'Load order `webgl-post.js` -> `tilt-shift.js` -> game; exactly one `GameDNA_Post.create` for the canvas.',
    'Every draw path ends with `tilt.render()`; `clock` is the step counter; `focus` / `update` run in the step.',
    'Walk the defaults on a 224 px tall game, target y = 100: sharp rows 78-122, full blur (3.7 px) above 11 and below 189.'
  ],
  wants: {
    'ui-rects': { title: 'HUD rects', text: 'Pass the same HUD / window rects to tilt-shift as `uiRects` (canvas px) so HUD pixels never blur.', check: 'HUD text stays crisp in the most blurred rows.' },
    'battle-start': { title: 'readable screens', text: 'Call `tilt.setEnabled(false)` where a battle screen or menu opens and `setEnabled(true)` where it closes.' }
  }
};
