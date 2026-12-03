# Make my game's characters move on the beat

Defaults (change before pasting):
`{{bpm}}` = 112 (only without music) · `{{amount}}` = 1 · `{{heroStyle}}` = bounce · `{{enemyStyle}}` = hop · `{{propStyle}}` = pulse

---

You are given `beat-pose.js`, a finished module, and its `README.md`. **Include the module verbatim** (`<script src>` before the game script, or pasted unchanged into its own `<script>`). Never rewrite it. It defines `GameDNA_BeatPose`. Read the README first.

Add code only; never delete functions, change rules, hit boxes or existing numbers.

**First, map my game**: the fixed step and every caller (loop, `?t=` fast-forward, `?auto=1`, restart, title); every place a character or prop sprite is drawn (and the feet point of each: bottom centre of the drawn image, camera applied); shadows, bars and names drawn next to sprites; where the hero takes damage; any music or beat-judge module already in the game.

**Integration points**

1. **Load** the module before the game script.
2. **Create one instance** before the first step. If the game has a beat judge (`GameDNA_BeatJudge`) or chip music (`GameDNA_ChipMusic`), pass it as `source`; otherwise omit `source` (its own tempo clock ticks softly once sound starts):
```js
const bp = GameDNA_BeatPose.create({ params: { bpm: {{bpm}}, amount: {{amount}} } });
bp.attach('hero', { style: '{{heroStyle}}', w: HERO_W, h: HERO_H });
// each enemy / NPC: bp.attach(id, { style: '{{enemyStyle}}', w, h, offset: 0.5 });  flyers: style 'float'
// lamps, torches, coins: bp.attach(id, { style: '{{propStyle}}', h });
```
   Attach new actors when they spawn.
3. **Fixed step**, last line, in EVERY scene: `bp.update(STEP_MS)`. Optional: `bp.motion(id, vx, vy, onGround)` after each actor moved.
4. **Draw**: wrap ONLY the sprite draw call: `bp.wrap(ctx, id, footX, footY, () => drawSprite(...))`. Shadows, HP bars, name tags and the HUD stay outside.
5. **Events where the game already decides them**: the hero takes damage -> `bp.miss('hero', awayDir)` (a stumble); a beat-judge rating -> `bp.rate('hero', rating)`; a strong landed hit (a critical or max-damage hit the game already marks; if it has none, every landed hero hit) -> `bp.accent('hero', 1)`. Only the hero stumbles on `bp.miss`.
6. Optional: a silent beat readout `bp.drawLamps(ctx, x, y, { scale })` in a free HUD corner.
7. Respawn / new game: `bp.clear()`. Game over or a paused song: `bp.stop()`, then `bp.start()`.

**Common mistakes**
- Sprites slide or sink when squashed -> wrong feet point (use the drawn bottom centre, camera applied).
- The HUD or bars wobble -> they were drawn inside `wrap`.
- Stills differ from play -> `update` in the render loop instead of the fixed step.
- Hit boxes or timing changed -> the game read `transform()` values; only drawing may use them.
- Characters move with no music -> the source's music is stopped but `stop()` was not called (own clock).

**Acceptance checks (run them yourself)**
- Everyone dips together on each beat (deeper on the first beat of the bar) and rises just before it; the hero stumbles when hurt; nothing moves after `bp.stop()`.
- Feet stay on the ground line in every frame; shadows, bars and HUD do not move with the beat.
- `?t=<ms>&freeze=1` matches live play; `?auto=1` still ends with the same result as before.
- Sound (own clock) starts only after the first click or key.

**Self-check without a browser**: re-read every caller of what you touched; `bp` exists before the first step; every `wrap` holds exactly one sprite draw; walk one beat at 120 bpm (beat 500 ms): rise from 360 ms, `sy` 0.90 at 500 ms (0.86 on the bar's first beat), 0.96 at 600 ms; the collision box never changes.
