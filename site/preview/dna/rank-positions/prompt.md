# Add Rank positions & skill reach to my game

Add the game element below to MY existing game, which you have not seen. It is a finished module file given with this prompt:

- `rank-positions.js` (one global, `GameDNA_RankPositions`), API reference `rank-positions.README.md`

README example names are placeholders.

## Shared premises

1. **Include each module file verbatim; never edit it.** Load it with its own `<script src>` before the game's script, or paste it unchanged into its own `<script>` tag. If a module seems to need a change, adapt my game around it and tell me.
2. **Resolution:** keep my game's native resolution and integer scaling as they are. Call module draw functions on my 2D context inside the same transform as my sprites (one module pixel = one game pixel), and keep my game's own image-smoothing setting (off for pixel art, on for smooth or HD games; never switch it).
3. **Time:** drive every module from one fixed 60 Hz step (1000 / 60 ms). If my loop uses variable delta time, accumulate it and run whole steps (at most 250 ms per frame).
4. **Coordinates:** native screen pixels (world minus camera) unless a section says tiles.
5. **Art and names:** anything new you draw or name is original (no real game, character, place or brand names); English UI text; do not restyle my game.
6. **Hook, don't replace:** add calls or change bodies; never delete or rename a function.
7. **Keep every other caller working.** Find every caller and reader of what you change (turn order, input, moves, menus, HUD): autopilot/AI, test hooks, URL parameters such as `?auto=1`, `?t=` and `?freeze=1`, keyboard shortcuts, end-turn buttons. Update each one. My game's own autoplay must still finish a whole game. Keep existing HUD info (HP bars, max HP) and existing commands.

## Order of work

1. **Read the game first.** Write down (file, function) where these live: loop/update step; draw pass and its order (background, actors, effects, HUD); input; where damage/HP changes are applied; where turns, actions or selections are chosen and played; HUD windows and their rects; camera; battle/scene start and end; and every caller from premise 7.
2. **Check the prerequisites** below against those notes. If one is missing, add the smallest working version and tell me.
3. **Integrate one element at a time** (foundations, systems, UI, effects): (1) Rank positions & skill reach [systems].
4. **After each element, check the game still runs:** `node --check` each touched script (inline: copy to a temp .js), reload if you have a browser, run its self-check. Then the next.
5. Then the cross-element wiring and the merged checks.

## Prerequisites my game must already have

- **Rank positions & skill reach:** the fighters of each side with stable ids, in their order front to back, at every battle or wave start; every skill or command the fighters use, mapped to rank data (use ranks, hit ranks, ally / self, push, pull, lunge, swap); an enemy action chooser; the slot points where fighters stand, so their drawn place can follow their rank; a fixed 60 Hz update step.

## Element 1: Rank positions & skill reach (`rank-positions.js`, `GameDNA_RankPositions`)

Each side of the battle stands in one line of ranks 1..4 (rank 1 = front). Every command has rank data: the ranks it can be used from and the ranks it reaches; a command used from a wrong rank is greyed out and only reachable targets can be picked. Push, pull, lunge, swap and a Step command slide fighters past each other; a fall closes the line (close). The game keeps its own damage, hit chance and turn order: the module decides who may act, whom they may hit and where everyone stands.

**Parameters chosen:** `ranks` = 4, `fallen` = close, `corpseActs` = 6, `slideMs` = 320, `plates` = always, `retarget` = nearest, `style` = auto.

**Where it goes** (by role; find these places in my game):

1. *Rank data, next to the game's command and enemy attack definitions:* One object `SKILLS = {id: {use, hits, side, aoe, push, pull, self, swap}}` with an entry for EVERY command, spell, item and enemy attack (ranks as strings like `'12'`). Melee `use: '12', hits: '12'`; ranged and spells from the back (`use: '234'` or `'123'`) with wider hits; heals and items `side: 'ally'`; guard `side: 'self'`; area spells `aoe: true`; one strong enemy attack gets `push: 1`; add `step: 'shift'`. Every fighter must have a usable command from every rank it can stand on (check: `GameDNA_RankPositions.lint(SKILLS, 4)` returns []).
2. *Once (or at every battle start), before anything calls it:* `rp = GameDNA_RankPositions.create({ranks: 4, skills: SKILLS, isAlive: id => <that fighter's HP > 0>, anchor: id => ({x: <feet centre x>, footY: <feet y>, top: <sprite top>, w: <sprite width>}) in the canvas px it is drawn at, uiRects: () => [<HUD rects>], params: {fallen: 'close', corpseActs: 6, slideMs: 320, plates: 'always', retarget: 'nearest', style: 'auto', ui: <1 on a 256-px pixel canvas, 2-3 on HD>}})`. Give every fighter a stable string id.
3. *Where a battle or wave starts (and restarts):* `rp.line('party', <ids front first>)`; `rp.line('foes', <ids, nearest the party first>)`.
4. *Where fighters' screen positions come from:* Keep the game's slot points as an array per side (rank 1 = the slot nearest the enemy) and draw each fighter at `rp.place(id, SLOTS[side])` (it glides during slides). Hit tests, effects and anchors must read the same position.
5. *Every menu, tap test, enemy AI and autoplay that picks a command or a target:* Grey out a command when `!rp.usable(actorId, skill).ok` and refuse it. Target lists = `rp.targets(actorId, skill)` (for area commands, all of them). Enemy AI and autoplay: `const p = rp.plan(id, <its skills in priority order>, {pick: list => <the game's own choice among list>})`; `p.skill` with `p.target`, or a step when only `p.shift` (-1 forward, 1 back) is set. Add a player "Step" command that moves one rank.
6. *Where an action applies its effect (the moment it resolves):* `const r = rp.act(actorId, skill, targetId, {defer: true}); if (!r.ok) <skip the action>;` apply the game's own effect to every id in `r.hit`; then `rp.commit(r)` (moves after the damage: a fighter who just fell is not shoved). The Step command: `rp.act(id, 'step', -1 | 1)`.
7. *The fixed update step (live loop, `?t=` fast-forward and autoplay all reach it):* `rp.update(<step ms>)` once per step.
8. *Drawing:* `rp.drawGround(ctx)` after the floor, before the fighters; `rp.draw(ctx)` after the fighters, before the HUD. While the player chooses a command or a target: `rp.aim(actorId, skill, targetId)`; otherwise `rp.aim(null)`. Optional in a menu row: `rp.drawPips(ctx, skill, x, y, {actor: actorId})`.

**Common mistakes** (symptom -> fix):

- An enemy or autoplay hits a fighter out of reach -> one chooser still builds its own target list: every chooser uses `rp.targets` or `rp.plan`.
- A greyed command still fires -> the action resolves without `rp.act`, or ignores `ok: false`.
- Fighters stay put after a shove -> positions still come from fixed slots: draw at `rp.place(id, SLOTS[side])`.
- `?auto=1` stalls or loops -> a fighter with no usable command never acts: use `rp.plan` and act its `shift` with the step skill.
- A fighter falls and the next wave starts with a gap -> call `rp.line` at every battle and wave start.
- ReferenceError or a blank screen at load -> `rp` used before `create` ran; create it first.

## Merged acceptance checks (screenshot if you can; otherwise describe the trace)

- [Rank positions & skill reach] A melee fighter on a back rank sees its melee command greyed; only enemies in its reach can be targeted; the reach rings light only those.
- [Rank positions & skill reach] A push slides the target one rank back and its neighbour one forward; a fall closes the line (or leaves remains with `corpse`).
- [Rank positions & skill reach] `rp.stats().illegal` stays 0 and `rp.stats().permErrors` 0 after a full `?auto=1` run, which still ends; `?t=<ms>&freeze=1` matches live play.
- [combined] My game's autoplay (if any) still finishes a whole game; a full battle or turn cycle and a restart run with no console errors; at 500 px wide, no horizontal scroll.

## Self-check without a browser (report each)

- Each module file is byte-identical to the one given: `rank-positions.js` sha256 `cc5f048dd1cacb08...` (`shasum -a 256`).
- No function removed or renamed (compare name lists before/after).
- Every identifier you call exists where called; each instance exists before first use.
- [Rank positions & skill reach] Grep every target list, every enemy / autoplay choice and every damage call: each goes through `rp.targets` / `rp.plan` / `rp.act`.
- [Rank positions & skill reach] Every fighter is drawn at `rp.place`; `rp.update` runs once per fixed step in every loop; `rp.line` runs at every battle / wave start.
- [Rank positions & skill reach] Walk one push: the enemy at rank 1 is shoved -> it moves to rank 2 and the enemy at rank 2 moves to rank 1; a fighter at rank 4 whose only command is melee (`use 12`) gets `plan` -> `{shift: -1}`.
- **Mandatory traces** (write each step: function, values): (1) one full autoplay battle or turn cycle through the new code, from start to the next turn or the end; (2) one enemy phase or enemy action. If my game has no autoplay, trace the same path from player input.
- Say how each caller listed in step 1 still works.
- Report which of my functions you changed for each element, and anything you could not do.
