# rank-positions.js (A-24 Rank positions & skill reach), module v1.0.0

One plain script, no dependencies, one global: `GameDNA_RankPositions`. Works pasted into a `<script>` tag or loaded with
`<script src>`, in the browser and in node (`module.exports`). Source is ASCII only.

Each side of a battle stands in one line of ranks 1..n (default 4; rank 1 is the front, nearest the enemy). Every skill
says from which ranks it can be **used** and which enemy (or ally) ranks it **hits**. A skill used from the wrong rank is
refused (grey it out), only legal targets light up, and push / pull / swap / shift skills slide units past each other.
When a unit falls the line closes up (or a corpse holds the rank). **The module never changes damage, hit chance or turn
order**: the game keeps its own rules. It only decides who may act, whom they may hit and where everyone stands.

## Skill data (content as data)

```js
skills: {
  slash:  { use: '12',   hits: '12' },                 // melee from the front two, hits the enemy front two
  shove:  { use: '12',   hits: '12', push: 1 },        // the target slides 1 rank back, the unit behind it 1 forward
  hook:   { use: '234',  hits: '234', pull: 1 },       // the target slides 1 rank forward
  arrow:  { use: '234',  hits: '1234' },
  blast:  { use: '34',   hits: '12', aoe: true },      // hits everyone on ranks 1-2
  lunge:  { use: '34',   hits: '12', self: -2 },       // the user steps 2 ranks forward after the hit
  mend:   { use: '1234', hits: '1234', side: 'ally' },
  rally:  { use: '1234', hits: '1234', side: 'ally', swap: true },   // swap places with the chosen ally
  guard:  { use: '1234', side: 'self' },
  step:   'shift',                                     // a preset name: move one rank (target = -1 forward, +1 back)
  bash:   { preset: 'melee', name: 'Bash' }            // a preset with changes
}
```

Ranks are written `'12'`, `'1-3'`, `'1,2'`, `[1, 2]` or `'any'`. Fields: `use`, `hits`, `side` (`foe` default, `ally`,
`self`), `aoe`, `push`, `pull`, `self` (user's own move, + = back), `swap`, `shift`, `corpse` (may target corpses),
`name`. Presets (`GameDNA_RankPositions.presets`): melee, reach, lunge, ranged, magic, blast, sweep, shove, hook, heal,
guard, rally, retreat, shift. `GameDNA_RankPositions.lint(skills, ranks)` returns a list of problems (empty = clean).
One unit takes one rank (no two-rank-wide units in v1).

## API

| call | what |
|---|---|
| `create(opts)` | `opts = {ranks, skills, isAlive(id), anchor(id), uiRects(), onMove(m), params, skin, debug(e)}`. `anchor(id)` -> `{x, footY, top, w}` in the canvas px the unit is drawn at this frame (screen px: world minus camera). `isAlive(id)` lets the module notice falls in `update()`. All callbacks optional and guarded (a throwing callback never breaks the module). |
| `params` | `fallen: 'close' \| 'corpse'`, `corpseActs` (actions until a corpse crumbles, 6), `slideMs` (320), `retarget: 'nearest' \| 'off'`, `plates: 'always' \| 'aim' \| 'off'` (rank numerals and rings), `ui` (px per UI pixel: 1 on a 256-wide pixel canvas, 2-3 on HD), `style: 'auto' \| 'pixel' \| 'smooth'`, `pulse`, `arrows` |
| `line(side, ids, {reset})` | the side's units, front first. Call at every battle / wave start. Known ids keep their order, new ids join at the back, missing ids leave. `reset: true` takes the list as given. |
| `order(side)`, `rank(id)`, `at(side, r)`, `side(id)`, `isCorpse(id)` | where everyone stands now (ranks are 1-based, 0 = not in a line) |
| `usable(actor, skill)` | `{ok, why}`; why = `rank` (wrong rank: grey it out), `no-target`, `dead`, `not-in-line`, `unknown-skill` |
| `skillsFor(actor, [skills])` | `[{id, name, ok, why}]` for a menu |
| `targets(actor, skill)` | legal target ids (empty when not usable). `canHit(actor, skill, target)` |
| `act(actor, skill, target)` | **call when the action resolves**, before applying the game's own damage: `{ok, why, hit: [ids], target, moves, retargeted}`. Not ok -> skip the action (nobody moved). `hit` = the units to apply the game's effect to (all of them for `aoe`). A target that moved out of reach since it was chosen is replaced by the nearest legal one (`retargeted`). Push / pull / swap / self moves happen here. For `shift`, `target` is -1 (forward) or 1 (back). |
| `act(actor, skill, target, {defer: true})` + `commit(res, alive?)` | the same, with the moves held back: apply the game's damage first, then `commit(res)`; a target that fell meanwhile (`alive(id)` false, or the `isAlive` callback) is not pushed or pulled, the actor's own step still happens. Use it when a killing blow should not shove the body. |
| `plan(actor, [skills], {pick(list, skill)})` | for enemy AI and autopilot: the first usable skill in the given order and a legal target (`pick` chooses, default the front-most), or `{skill: null, shift: -1 \| 1}` toward a rank where one of its skills works |
| `retarget(actor, skill, target)` | a legal target nearest the old one's rank, or null |
| `move(id, delta, kind)`, `swap(a, b)`, `shift(id, dir)` | scripted moves (delta > 0 = back); the units passed slide the other way. Return the moves. |
| `fall(id)`, `revive(id)`, `remove(id)`, `clearCorpse(id)` | falls (automatic when `isAlive` is given), revives (a closed-up unit rejoins at the back) |
| `update(dtMs)` | once per fixed step, also in `?t=` fast-forward and autoplay: slides and falls |
| `place(id, spots)` | where to draw the unit: `spots[r - 1] = {x, y}` (the game's own slot points, rank 1 first) or `r => ({x, y})`; glides during a slide, returns the last place for a fallen unit |
| `moving(id)` | `{from, to, k, kind, dir}` while sliding (pick a walk pose for `shift` / `self` / `swap` / `close`, a knocked pose for `push` / `pull`), else null |
| `aim(actor, skill, target)`, `aim(null)` | while the player picks a skill or a target: the actor's ring turns gold, legal targets get a pulsing ring and a chevron, the others dim |
| `drawGround(ctx)` | rings under the feet: call after the floor, before the units |
| `draw(ctx)` | rank numerals under the feet, target chevrons over heads, push / pull arrows: call after the units, before the HUD (draws the ground pass too if `drawGround` was not called this step) |
| `drawPips(ctx, skill, x, y, {actor, scale})` | the reach icon for a menu row: `use` pips for ranks n..1 (gold, the actor's rank marked white) / `hits` pips for ranks 1..n (red foe, green ally); greyed when the actor cannot use it. `pipsSize({scale})` -> `{w, h}` |
| `state()`, `stats()`, `lastDrawn()`, `params()`, `set(params)`, `reset()`, `skill(id)`, `addSkills(map)` | checks and judges; `stats()` counts acts, legal / illegal (by why), moves, pushes, pulls, swaps, shifts, closes, corpses, permErrors |

Drawing goes through `GameDNA_Skin.resolve(opts.skin)` colours when `skin-api.js` is loaded, else a built-in pixel look.
Nothing is drawn over `uiRects()`. `draw` never changes state (freeze-safe: `?t=&freeze=1` equals play).

## Integration example (generic)

```js
const rp = GameDNA_RankPositions.create({
  ranks: 4, skills: SKILL_RANKS,                       // your skill ids -> {use, hits, side, push, pull, ...}
  isAlive: id => unitById(id).hp > 0,
  anchor: id => { const u = unitById(id); return { x: u.drawX, footY: u.drawY, top: u.drawY - u.h, w: u.w }; },
  uiRects: () => HUD_RECTS, params: { ui: 1 }
});
function battleStart() { rp.line('party', party.map(u => u.id)); rp.line('foes', foes.map(u => u.id)); }
function step(dt) { /* ...game step... */ rp.update(dt); }
// menu: rp.skillsFor(actor.id, actor.skills) -> grey out !ok rows; target list = rp.targets(actor.id, skill)
// while aiming: rp.aim(actor.id, skill, target); after confirm: rp.aim(null)
function resolve(actor, skill, target) {
  const r = rp.act(actor.id, skill, target); if (!r.ok) return;     // refused: skip, nobody moved
  for (const id of r.hit) applyMyOwnEffect(actor, skill, unitById(id)); // the game's own damage / heal, unchanged
}
// enemy AI: const p = rp.plan(foe.id, foe.skills); p.skill ? resolve(foe, p.skill, p.target) : rp.act(foe.id, 'shift', p.shift)
// draw: positions from rp.place(u.id, SLOT_POINTS[side]); rp.drawGround(ctx) before units, rp.draw(ctx) after
```

## Self-check without a browser

- Grep every place a target is chosen (player menu, tap / click hit test, enemy AI, autoplay): each takes its list from
  `rp.targets` or `rp.plan`. Grep every place an action resolves: each calls `rp.act` first and skips when not ok.
- Every unit is drawn at `rp.place(id, spots)`; hit tests and other overlays read the same position.
- `rp.update` runs once per fixed step in every loop (live, `?t=` fast-forward, autoplay); `rp.line` runs at every
  battle / wave start and restart; nothing calls `rp.act` from a draw function.
- Walk one example: knight rank 1 Shove (use 12, hits 12, push 1) on the enemy at rank 1 -> it moves to rank 2, the
  enemy at rank 2 moves to rank 1. The mage at rank 4 has only `slash` (use 12): `usable` says `rank`, `plan` says
  `shift: -1`.
- Every side always holds ranks 1..n with no gaps or repeats (`stats().permErrors` stays 0).
