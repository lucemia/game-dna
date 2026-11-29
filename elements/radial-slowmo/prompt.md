# Add a radial menu with slow motion to my game

Defaults (change any of these before pasting):
`{{slowmo}}` = 0.2 · `{{holdMs}}` = 180 · `{{key}}` = q · `{{dim}}` = 0.5 · `{{slots}}` = 4-8 things the player can pick

---

You are given `radial-slowmo.js`, a finished module, and its `README.md`. **Include the module verbatim** (`<script src>` before the game script, or pasted unchanged into its own `<script>`). Never rewrite it. It defines `GameDNA_RadialSlowmo`. Read the README first.

Add code only; never replace, rename or delete existing functions.

**First, map my game**: the fixed step and its callers (loop, `?t=` fast-forward, `?auto=1`); where input is read and its fields; camera; scenes; HUD and dialog rects; keys in use; what the player can do or carry. With fewer than 4 such things, add slots reusing existing mechanics (a heal using HP, a dash using movement), each visibly doing something.

**Integration points**

1. **Load** the module before the game script.
2. **Create one instance** once:
```js
const radial = GameDNA_RadialSlowmo.create({
  canvas, view: { w: LOGICAL_W, h: LOGICAL_H },
  anchor: () => ({ x: /* hero centre x - camera x */, y: /* hero centre y - camera y */ }),
  slots: () => [ /* {id, label, icon, count?} x 4-8; icon: sword bow bomb potion fire frost shield boomerang bolt lantern */ ],
  uiRects: () => [ /* HUD rects, plus the dialog box while open */ ],
  canOpen: () => /* true only in normal play: no title, pause, menu, dialogue, battle menu or end screen */,
  onSelect: slot => { /* do it: equip, throw, cast, drink */ },
  params: { slowmo: {{slowmo}}, holdMs: {{holdMs}}, key: '{{key}}', dim: {{dim}} }
});
```
3. **Gate the step**: in the fixed step, right after input is read and before the autopilot and the world update: `if (!radial.step(STEP_MS)) return;`. A skipped step changes nothing (movement, enemies, timers, counters, RNG).
4. **Neutral input**: when `radial.capturing()` is true, pass the world an input with nothing pressed, so the hero stands still (also for keys held before the ring opened) while the world moves slowly.
5. **Draw**: `radial.draw(ctx)` as the very last call of render, after the HUD.
6. **Clear**: `radial.clear()` where a new game, level, scene or respawn begins.

**Keep every other caller working**: `?auto=1` reaches the same ending as before; `?t=<ms>&freeze=1` gives the same frame every run; pause, restart, title and shortcuts are unchanged. The hold key must not be one the game already uses.

**Self-check without a browser**
- The module is byte-identical to the one given and loads before `create`.
- The gate sits right after input reading in the ONE fixed step fast-forward also calls.
- The neutral input object has every field the update reads.
- `anchor()` subtracts the camera; `uiRects()` is in the same coordinates as `view`.
- `canOpen()` is false on every non-play screen; `clear()` runs on each new run.
- Walk one use: hold 0.18 s (opens), 1 s open = 12 world steps instead of 60, Up highlights the top slot, release calls `onSelect` once.

**Acceptance checks** (screenshots if you can)
1. Hold the key: the ring springs open around the hero, the scene dims, enemies move slowly.
2. Arrow keys, mouse angle and a touch drag each highlight a slot; release uses it; a quick tap does not open the ring; Escape cancels.
3. Next to a screen edge the ring stays fully on screen and off the HUD.
4. `?auto=1` to the end: no console errors, same outcome as before.
