# Add rank positions and skill reach to my battle

Defaults (change any of these before pasting):
`{{ranks}}` = 4 · `{{fallen}}` = close (or corpse) · `{{slideMs}}` = 320 · `{{plates}}` = always · `{{style}}` = auto

---

You are given `rank-positions.js`, a finished module, and its `README.md`. **Include the module verbatim** (`<script src>` before the game script, or pasted unchanged into its own `<script>`). Never rewrite it. It defines `GameDNA_RankPositions`. Read the README first.

Each side stands in one line of ranks 1..{{ranks}} (rank 1 = front, nearest the enemy). Every skill can be used only from its "use" ranks and reaches only its "hits" ranks; push, pull, lunge and swap skills move fighters. **Never change damage, hit chance or turn order**: the game keeps its rules; the module decides who may act, whom they may hit and where everyone stands. Add code only; never delete existing functions.

**First, map my game**: every command each side uses; battle / wave start; where fighter positions come from; every place a target is picked (menu, taps, enemy AI, autoplay); where actions apply effects; the fixed step and its callers (loop, `?t=` fast-forward, `?auto=1`); draw order; HUD rects.

**Integration points**

1. **Rank data**: one object `SKILLS = {id: {use, hits, side, aoe, push, pull, self, swap}}` covering every command. Melee: `use '12', hits '12'`; ranged / spells: `use '234'` or `'123'`, hits wider; heals `side: 'ally'`; guard `side: 'self'`; one enemy attack that pushes (`push: 1`); a `step: 'shift'` entry. Every fighter must have a usable command from every rank (or the step).
2. **Create** once (or per battle): `rp = GameDNA_RankPositions.create({ranks: {{ranks}}, skills: SKILLS, isAlive: id => <hp > 0>, anchor: id => ({x, footY, top, w}), uiRects: () => [<HUD rects>], params: {fallen: '{{fallen}}', slideMs: {{slideMs}}, plates: '{{plates}}', style: '{{style}}', ui: <1 on 256-px pixel games, 2-3 on HD>}})`. Give fighters stable string ids.
3. **Battle / wave start**: `rp.line('party', ids front first)`, `rp.line('foes', ...)`.
4. **Positions**: each fighter is drawn at `rp.place(id, SLOT_POINTS)` (the game's own slot points, rank 1 first). Hit tests and effects read the same position.
5. **Menus and targets**: grey out commands with `!rp.usable(actor, skill).ok`; every target list (menu, taps, enemy AI, autoplay) comes from `rp.targets(actor, skill)`. Enemy AI / autoplay: `rp.plan(id, skills)`; with nothing usable, step (`{shift}`). Add a "Step" command for the player.
6. **Resolve**: where an action applies its effect: `const r = rp.act(actor, skill, target, {defer: true}); if (!r.ok) skip;` apply the game's own effect to every id in `r.hit`; then `rp.commit(r)`.
7. **Step and draw**: `rp.update(STEP_MS)` once per fixed step; `rp.drawGround(ctx)` before fighters, `rp.draw(ctx)` after them, before the HUD; while the player aims, `rp.aim(actor, skill, target)`, else `rp.aim(null)`.

**Common mistakes**
- Enemy or autoplay hits from a wrong rank -> one target chooser still uses the old list.
- Fighters do not move after a push -> positions still come from fixed slots.
- `?auto=1` stalls -> an actor with no usable skill never steps; use `rp.plan`.

**Acceptance checks (run them yourself)**
- A back-rank melee fighter sees Strike greyed; only reachable enemies can be targeted.
- A push slides the target one rank back and its neighbour forward; a fall closes the line (or leaves remains with corpse).
- `rp.stats().illegal` stays 0 in `?auto=1`; `?auto=1` still ends; `?t=<ms>&freeze=1` matches live play.

**Self-check without a browser**: grep every target list and every damage call; each goes through `rp.targets` / `rp.act`. Walk one push: front enemy at rank 1 shoved -> rank 2, the one behind moves to rank 1.
