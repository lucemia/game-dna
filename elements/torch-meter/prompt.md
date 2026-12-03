# Add a torchlight risk meter to my game

Defaults (change before pasting):
`{{drainPerSec}}` = 1 (light lost per second of walking) · `{{torchAmount}}` = 60 · `{{tiers}}` = five · `{{meter}}` = bottom-left · `{{tint}}` = warm

---

You are given `torch-meter.js`, a finished module, and its `README.md`. **Include the module verbatim** (`<script src>` before the game script, or pasted unchanged into its own `<script>`). Never rewrite it. It defines `GameDNA_TorchMeter`. Read the README first.

Add code only; never delete functions or change existing numbers.

**First, map my game**: the fixed step and its callers (loop, `?t=` fast-forward, `?auto=1`); where the explorer moves and how to tell it really moved this step; camera; where the world, the HUD and windows are drawn; every HUD rect and window rect (also ones that appear later, such as a boss bar); the game's random function; its loot, enemy first-strike / ambush and enemy crit rolls (or the nearest equivalents); items, shops, pickups or rest points; restart; autopilot.

**Integration points**

1. **Load** the module before the game script.
2. **Create one instance** once, before the first step:
```js
const torch = GameDNA_TorchMeter.create({
  view: { w: LOGICAL_W, h: LOGICAL_H },
  params: { drainPerSec: {{drainPerSec}}, torchAmount: {{torchAmount}}, tiers: '{{tiers}}', meter: '{{meter}}', tint: '{{tint}}' },
  source: () => ({ x: HERO_X, y: HERO_Y_CHEST }),   // world px
  camera: () => ({ x: CAM_X, y: CAM_Y }),
  uiRects: () => [ /* every HUD rect, reserved places, open windows; logical screen px */ ],
  avoid: () => [ /* hero and enemy screen rects */ ]
});
```
3. **Fixed step**: right after the explorer moved, `torch.step(STEP_MS, movedThisStep)`, only while exploring (not menus or dialogue). The `?t=` fast-forward and `?auto=1` must reach it.
4. **Draw**: `torch.drawDark(ctx)` after the world and BEFORE the HUD; `torch.drawMeter(ctx)` after the HUD and before windows.
5. **Apply the multipliers inside the game's own rolls**, with the game's own random function: loot `Math.round(torch.loot(amount))`; a first strike or ambush `rng() < torch.surprise(baseChance)`; an enemy crit `rng() < torch.crit(baseChance)` (crit damage = the game's existing doubling or its own rule). Use the game's existing numbers as the base; if a roll does not exist, add the smallest one (base 0.1 surprise, 0.05 crit).
6. **A way to light a torch**: `torch.refuel()` from an existing item, a new shop row or pickup, or a rest / healing point. Do not change what the autopilot buys.
7. **Restart / new game**: `torch.clear()`.

**Common mistakes**
- Light drains while standing -> `moving` must be the real movement of this step, not a held key.
- The HUD goes dark -> `drawDark` after the HUD, or a HUD rect missing from `uiRects()`.
- The meter sits on a boss bar -> reserve that place in `uiRects()` from the start.
- Light pool away from the hero -> camera applied twice or missing.
- Stills differ from play -> `torch.step` outside the fixed step.

**Acceptance checks (run them yourself)**
- Walking lowers the light; standing still does not; lighting a torch raises it with a flare.
- Each tier makes the screen darker and the pool smaller; the HUD stays exactly as bright.
- In a dark tier, loot is bigger and enemies strike first and crit more often, through the game's own rolls.
- `?t=<ms>&freeze=1` matches live play; `?auto=1` still ends, also when the light stays at 0.

**Self-check without a browser**: re-read every caller of what you touched; `torch` exists before the first step; walk one example (drain 1/s: 60 steps of walking = -1 light; light 20 = Gloom: `loot(10)` = 15, `surprise(0.1)` = 0.2).
