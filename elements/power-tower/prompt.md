# Add a number climb tower to your game

Defaults: hintMs {{hintMs}} = 3000, fightMs {{fightMs}} = 1040, hopMs {{hopMs}} = 400, botDragMs {{botDragMs}} = 720, hints {{hints}} = on, auto {{auto}} = off.

You are adding a **number climb tower** to an existing game: floors of rooms, each with a foe or pick-up and a number; the
hero has his own. Drag the hero into a room: a bigger number wins and adds the foe's number, equal or smaller is a funny
defeat; pick-ups add, multiply, shield or divide; a padlocked room opens when the floor below is clear; the top-floor boss
wins it. It is a mode or bonus scene; keep everything else (title, menus, modes, saves) as it is.

Use the module `power-tower.js` (global `GameDNA_PowerTower`) **unchanged**: paste it into its own `<script>` tag or load
it with `<script src>` before your game code. Its README has the API and the level format.

## Steps

1. **Decide the mapping first.** Which of your characters is the hero and which are foes (each foe type: `{name, art, h}`;
   pictures named `<art>-idle`, `-attack`, `-hit`, or none: code shapes stand in), which of your items become pick-ups
   (`{op: 'add' | 'mul' | 'div' | 'shield'}` or a pure `apply(hero, room)`), where the mode starts and returns.
2. **Write 2-4 levels as data** (`{id, name, hero, floors: [{rooms: [{id, foe | pick, n, lock?}]}], solution, bait}`, one
   boss on the top floor) and prove each with `GameDNA_PowerTower.check(level, {picks, foes})`: it must say `ok: true` (a
   winning order, a losing order, the bait loses, no number over 99999).
3. **Create once where the mode starts:** `T = GameDNA_PowerTower.create({level, picks, foes, art, autoRetry: false,
   params: {hintMs: {{hintMs}}, fightMs: {{fightMs}}, hopMs: {{hopMs}}, botDragMs: {{botDragMs}}, hints: '{{hints}}'},
   auto: <your autoplay flag> ? 'bait' : false, onEvent: ev => ...})`. Pictures: `GameDNA_PowerTower.loadArt({key: url},
   meta, art => ...)` and wait for it before the first frame.
4. **Your fixed step** (every loop that steps the game, fast-forwards included): `T.update(stepMs)`; `T.update(0)` while
   paused. Never call it from draw.
5. **Draw** where the mode is shown: `T.drawWorld(ctx, x, y, scale)` with scale = your area / 360 x 640; draw your HUD after it.
6. **Input:** pointer down / move / up -> `T.pointer(type, (px - x) / scale, (py - y) / scale)`; your arrow keys ->
   `T.press('left' | 'right' | 'up' | 'down')`, confirm -> `T.press('ok')`; retry -> `T.retry('player')`.
7. **Outcome:** `onEvent`: `win` -> your reward / next level (`T.load(next)`); `fail` -> a short "Oops" with an instant retry.
   Your autoplay keeps working: `T.setAuto('solve')` plays to the end.

## Rules

- Never edit the module. Keep every entry point working (autoplay flags, `?t=` stills, restart, pause, keys). English, invented names.

## Self-check without a browser

- Re-read every call site you changed; nothing was deleted or renamed; every load-time identifier is defined.
- Walk one level by hand: hero 5, rooms dust 3, sock 6, boss 12 (locked): 5 > 3 -> 8, 8 > 6 -> 14 (the boss unlocks),
  14 > 12 -> win with 26. The bait sock first: 5 <= 6, defeat.
- `update` runs once per step in every loop; `drawWorld` only draws.

## Acceptance checks

- A hand demonstrates the first drag within 5 s; a smaller foe is beaten and the number grows; a bigger one bonks him and
  retry is one tap away; padlocks refuse until the floor below is clear; 3 s idle brings the hand back.
- Your autoplay still ends; `?t=` stills match play; no console errors at 390 px and 1280 px.
