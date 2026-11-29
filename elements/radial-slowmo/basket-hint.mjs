// Basket hint for C-13 radial-slowmo: how to wire the module into an UNKNOWN real-time game, by role.
// (The coordinator copies this file to tools/basket/radial-slowmo.mjs.)
// The module never moves anything: it gates the world's fixed step (slow motion), owns its own input while open and draws the ring.
export default {
  stage: 'ui',
  does: 'Hold a key (default Q), the right mouse button or a touch button to open a ring of 4-8 slots (weapons, items, spells) around the hero; the world runs at 0.1-0.3x while it is open (a fixed-step gate: one world step in five at 0.2x), the scene dims and greys out except around the hero, and releasing on a slot picked by arrow keys, stick, mouse angle or finger drag uses it. A quick tap never opens it; Escape, a click outside or a second finger cancels. The ring stays on screen and off the HUD, and never covers the hero.',
  params: {
    slowmo: 'create `params.slowmo`', holdMs: 'create `params.holdMs`', key: 'create `params.key` (a key the game does not use)',
    dim: 'create `params.dim`', desat: 'create `params.desat`', spring: 'create `params.spring`', style: 'create `params.style` (keep `auto`)',
    slots: 'how many entries the `slots()` list returns (4-8)'
  },
  steps: [
    ['Once, after the canvas and the hero exist',
      '`radial = GameDNA_RadialSlowmo.create({canvas, view: {w: VIEW_W, h: VIEW_H}, anchor: () => ({x: <hero centre x - camera x>, y: <hero centre y - camera y (+ HUD offset if the field is drawn below it)>}), slots: () => [<{id, label, icon, count} for each weapon / item / spell / action>], uiRects: () => [<HUD rects, plus open dialog boxes>], canOpen: () => <normal play only>, onSelect: slot => <use it>, params: {slowmo: {{slowmo}}, holdMs: {{holdMs}}, key: \'{{key}}\', dim: {{dim}}}})`.'],
    ['The fixed step (the one ?t= fast-forward and ?auto=1 also run), right after input is read',
      '`if (!radial.step(STEP_MS)) return;` before the autopilot and the world update; then the world gets `radial.capturing() ? <input with nothing pressed> : <the usual input>`.'],
    ['Things to pick', 'With fewer than 4 existing weapons / items / actions, add slots that reuse existing mechanics (a heal on the existing HP, a dash on existing movement), each visibly doing something.'],
    ['Render', '`radial.draw(ctx)` as the very last call, after the HUD.'],
    ['New game / level / scene / respawn', '`radial.clear()`.']
  ],
  gotchas: [
    'The world runs at full speed with the ring open -> `step()` result ignored or called from render.',
    'The hero keeps walking while the ring is open -> the world still reads the held-key set; pass neutral input while `capturing()`.',
    'Timers or the play clock keep counting in slow motion -> they sit above the gate.',
    'The ring opens far from the hero -> `anchor()` in world coords; subtract the camera.',
    'The ring opens on the title or in a dialog -> `canOpen()` missing.',
    'The hold key also does something in the game -> pick another `key`.'
  ],
  checks: [
    'Hold the key in play: the ring springs open around the hero, the scene dims, enemies crawl at the slow speed; arrows / mouse / finger highlight a slot and release uses it.',
    'A quick tap does not open the ring; Escape cancels; next to an edge the ring stays on screen and never covers the hero; `?auto=1` ends as before.'
  ],
  selfcheck: [
    'The gate is right after input reading in the ONE fixed step; a skipped step changes nothing.',
    'The neutral input has every field the update reads; `canOpen()` is false off-play; `clear()` on each new run; `draw` last.',
    'Walk one use: hold 0.18 s (opens), 1 s open = 12 world steps instead of 60, Up highlights the top slot, release calls `onSelect` once.'
  ],
  offers: {
    'freeze': { title: 'slow motion', text: 'While the ring is open `radial.step()` returns false on the skipped steps: place other gates (hit-stop, rewind) next to it in the same fixed step, each returning early on its own result.' }
  },
  wants: {
    'ui-rects': { title: 'UI rects', text: 'Return them from `uiRects()` too (logical px), so the ring and its plate stay off those windows and the dim never covers them.', check: 'The ring never sits on the other element\'s HUD or windows.' },
    'battle-start': { title: 'reset', text: 'Call `radial.clear()` there.' },
    'anchor': { title: 'drawn positions', text: 'Use the same drawn hero position for `anchor()` (camera subtracted).' }
  }
};
