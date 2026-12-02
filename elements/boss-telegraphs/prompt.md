# Add boss telegraphs and a phase bar to my game

Defaults (change any of these before pasting):
`{{minTelegraphMs}}` = 600 · `{{color}}` = red · `{{bar}}` = top · `{{mode}}` = top (top-down) or side · `{{scale}}` = my tile size / 40

---

You are given `boss-telegraphs.js`, a finished module, and its `README.md`. **Include the module verbatim** (`<script src>` before the game script, or pasted unchanged into its own `<script>`). Never rewrite it. It defines `GameDNA_BossTelegraphs`. Read the README first.

Add code only; never replace or delete existing functions or change damage numbers.

**First, map my game**: the boss and when its fight starts; the fixed step and its callers (loop, `?t=` fast-forward, `?auto=1`); hero position and hit size; the existing hero-damage function and the boss's damage number; camera; where floor and characters are drawn; HUD rects; any boss bar; restart; autopilot.

**Integration points**

1. **Load** the module before the game script.
2. **Create one instance** once, after the boss and hero exist:
```js
const tg = GameDNA_BossTelegraphs.create({
  view: { w: LOGICAL_W, h: LOGICAL_H }, pattern: '{{mode}}', name: BOSS_NAME,
  params: { mode: '{{mode}}', scale: {{scale}}, minTelegraphMs: {{minTelegraphMs}}, color: '{{color}}', bar: '{{bar}}' },
  boss: () => bossInFight ? { x: bossFeetX, y: bossFeetY, hp: boss.hp, maxHp: boss.maxHp } : null,
  targets: () => [ /* top: {id:'hero', x, y, r}; side: {id:'hero', x, y, w, h} (top-left box) */ ],
  onHit: (id, info) => { /* the game's existing hero-damage call with the boss's existing damage number */ },
  camera: () => ({ x: camX, y: camY }),
  uiRects: () => [ /* permanent HUD panels, logical screen px */ ],
  avoid: () => [ /* hero and boss screen rects */ ]
});
```
`boss()` and `targets()` share world coordinates; `boss()` is `null` outside the fight.
3. **Fixed step**: `tg.step(STEP_MS)` once per play step, after the world moved, only while playing (not title, dialogue, pause). The `?t=` fast-forward and `?auto=1` must reach it.
4. **Draw**: `tg.drawGround(ctx)` inside the camera transform, after the floor and before any character, so the shapes lie under everyone. `tg.drawHud(ctx)` after the HUD. If the game already draws a boss HP bar, skip drawing it while the module's bar is on (keep its code).
5. **Restart / new game**: `tg.clear()`.
6. **Autopilot** (if the game has one): before its normal decision, `const e = tg.escape(...)` with the hero's position and size; while `e` is not null steer toward `e`; never step to a point where `tg.danger(...) >= 0`. `?auto=1` must still reach its ending.

**Common mistakes**
- Shapes far from the boss, or hits outside them -> camera applied twice, or `targets()` in other units / size.
- New damage numbers -> `onHit` must call the existing damage function with the existing value.
- Shapes drawn over characters -> `drawGround` after the sprites.
- Telegraphs frozen or fast in stills -> `tg.step` outside the fixed step or skipped by `?t=`.

**Acceptance checks (run them yourself)**
- In the boss fight a red shape appears, fills for at least {{minTelegraphMs}} ms, flashes, and only then the hero loses HP, by the game's usual amount, only if inside.
- Standing outside every shape at resolution: no damage. Shapes lie under the characters.
- The bar shows notches; at each notch a PHASE banner appears once and attacks come faster.
- `?t=<ms>&freeze=1` matches live play; `?auto=1` still ends; restart clears everything.

**Self-check without a browser**: re-read every caller of what you touched; `tg` exists before the first step; walk one attack (1100 ms = 66 steps; at speed 1.5, 44 steps); `onHit` uses an existing number.
