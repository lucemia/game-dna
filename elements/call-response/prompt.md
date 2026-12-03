# Add call-and-response rhythm cues to my game

**Required:** `{{caller}}` = who announces the rhythm (e.g. "the enemy whose turn it is", "the boss") · `{{answer}}` = what the player's answer does in my game (e.g. "the hero blocks: the game's existing guard rule halves the hit").
Defaults: `{{patterns}}` = single, double, triple, offbeat · `{{bpm}}` = 120 · `{{gap}}` = data · `{{good}}` = 100 · `{{answerKey}}` = my confirm key

---

You are given `call-response.js`, a finished module, and its `README.md`. **Include the module verbatim** (`<script src>` before the game script, or pasted unchanged into its own `<script>`); never rewrite it. It defines `GameDNA_CallResponse`: `{{caller}}` shows a rhythm on the beat (tell icon, a lamp and sound per note) and the player repeats it `gap` beats later. Read the README first. Only ADD code; never remove or rename my functions or change my numbers.

**First, map my game**: the fixed step and EVERY loop calling it (animation, `?t=&freeze=1`, `?auto=1`); where `{{caller}}`'s attack starts and resolves; key and pointer handlers; both characters' screen positions; HUD rects; restart. Pass an existing `GameDNA_BeatJudge` instance as `beat`.

## Integration points

1. **Create once**: `const cr = GameDNA_CallResponse.create({ beat, view: { w: <canvas logical w>, h: <h> }, params: { bpm: {{bpm}}, gap: '{{gap}}', good: {{good}}, autoplay: <my auto flag> }, caller: () => ({ x, y }), answerer: () => ({ x, y }), uiRects: () => [ /* HUD rects */ ], avoid: () => [ /* character boxes */ ], onResolve: slot => { ... } });` `caller` / `answerer`: canvas px above each head, camera applied.
2. **Start cues** where `{{caller}}`'s attack starts: `cr.cue('<pattern>', { who: <id> })`, cycling `{{patterns}}`. The attack now resolves per answer, not there. Real-time game: at most one cue per caller; only that caller pauses its attack. The player, the autopilot and other enemies keep moving and attacking (never wait for `cr.pending()`); `?auto=1` takes at most about 1.5x as long.
3. **Fixed step, every scene and loop**: `cr.update(stepMs)`. Turn-based: keep `{{caller}}`'s turn open while `cr.pending()`, then continue as before.
4. **Resolve in `onResolve(slot)`**, once per answer beat: `slot.rating` is `'perfect'`, `'good'` or `'miss'`. Miss: the attack's EXISTING hit and number (split evenly over the answers). Perfect / good: `{{answer}}`. Only the game's own rules and numbers.
5. **Input**: in the `{{answerKey}}` / tap handler, `const r = cr.press(event)`; `null` means nothing was due: the key does what it did before.
6. **Draw** after the world: `cr.draw(ctx)` with the same transform as the HUD (canvas px).
7. **Restart / scene change**: `cr.clear()`.

## Keep every caller working

`?auto=1` must still finish: `params.autoplay: true` then (the module answers itself). `?t=&freeze=1` must reach `cr.update`. Never create an AudioContext yourself.

## Self-check without a browser

- Module byte-identical, loaded before the game; `create` once; `update` in every loop.
- `onResolve` runs once per answer; all misses together equal the old attack's damage.
- Walk one cue at 120 bpm: tell at 0 ms, call notes at 500, 1000, 1500, answers at 2500, 3000, 3500 (gap 4): a press at 2530 rates perfect (within 45 ms), at 3070 good, none at 3500 misses at 3600.

## Acceptance checks (run them)

1. The attack shows a tell, lamps on the beat, then sockets with sweeping rings; pressing on the beat gives PERFECT / GOOD and `{{answer}}`; no press: MISS and the game's own hit.
2. Mashing gives misses; keys outside a cue work as before.
3. `?auto=1` ends as before, no console errors; `?t=<ms>&freeze=1` is deterministic.
