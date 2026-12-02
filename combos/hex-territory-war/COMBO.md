# Add hex territory war to my game

Add the game element below to MY existing game, which you have not seen. It is a finished module file given with this prompt:

- `hex-territory-war.js` (one global, `GameDNA_HexTerritoryWar`), API reference `hex-territory-war.README.md`

README example names are placeholders.

## Shared premises

1. **Include each module file verbatim; never edit it.** Load it with its own `<script src>` before the game's script, or paste it unchanged into its own `<script>` tag. If a module seems to need a change, adapt my game around it and tell me.
2. **Resolution:** keep my game's native resolution and integer scaling as they are. Call module draw functions on my 2D context inside the same transform as my sprites (one module pixel = one game pixel), and keep my game's own image-smoothing setting (off for pixel art, on for smooth or HD games; never switch it).
3. **Time:** drive every module from one fixed 60 Hz step (1000 / 60 ms). If my loop uses variable delta time, accumulate it and run whole steps (at most 250 ms per frame). Turn/phase logic stays mine; modules still update every step to animate.
4. **Coordinates:** native screen pixels (world minus camera) unless a section says tiles.
5. **Art and names:** anything new you draw or name is original (no real game, character, place or brand names); English UI text; do not restyle my game.
6. **Hook, don't replace:** add calls or change bodies; never delete or rename a function.
7. **Keep every other caller working.** Find every caller and reader of what you change (turn order, input, moves, menus, HUD): autopilot/AI, test hooks, URL parameters such as `?auto=1`, `?t=` and `?freeze=1`, keyboard shortcuts, end-turn buttons. Update each one. My game's own autoplay must still finish a whole game. Keep existing HUD info (HP bars, max HP) and existing commands.

## Order of work

1. **Read the game first.** Write down (file, function) where these live: loop/update step; draw pass and its order (background, actors, effects, HUD); input; where damage/HP changes are applied; where turns, actions or selections are chosen and played; HUD windows and their rects; camera; battle/scene start and end; and every caller from premise 7.
2. **Check the prerequisites** below against those notes. If one is missing, add the smallest working version and tell me.
3. **Integrate one element at a time** (foundations, systems, UI, effects): (1) Hex territory war [systems].
4. **After each element, check the game still runs:** `node --check` each touched script (inline: copy to a temp .js), reload if you have a browser, run its self-check. Then the next.
5. Then the cross-element wiring and the merged checks.

## Prerequisites my game must already have

- **Hex territory war:** a fixed 60 Hz update step; key, pointer (with ids for pinch) and wheel input routed to the map while the war runs; a canvas in logical px (best: logical px = CSS px) and a place to go when the war ends; terrain per tile (optional).

## Element 1: Hex territory war (`hex-territory-war.js`, `GameDNA_HexTerritoryWar`)

Adds a turn-based territory war on a seeded hex archipelago: 2-4 fictional islands with terrain, rivers and lakes split into 24-60 regions joined by land borders and sea routes, shared by 3-6 factions; frontline reinforcement each turn, attacks on adjacent enemy regions fought in rounds with a terrain defender edge, computer factions in a fixed order (best odds first), conquest / elimination / turn limit. The rules resolve at once into an event stream that the screen plays back (attack arcs, counts ticking down, +N pills, capture flash, turn banner); pan, zoom, pinch, a phone layout and its own UI.

**Parameters chosen:** `factions` = 4, `edge` = 1.2, `reinfMin` = 3, `reinfDiv` = 3, `aiAttacks` = 4, `turns` = 30, `islands` = 0, `land` = 560, `regions` = 0, `speed` = 1, `labels` = auto, `follow` = on.

**Where it goes** (by role; find these places in my game):

1. *Where the strategy mode starts:* `war = GameDNA_HexTerritoryWar.create({view: {x: 0, y: 0, w, h} (your logical canvas; best when logical px = CSS px), seed, params: {factions: 4, edge: 1.2, reinfMin: 3, reinfDiv: 3, aiAttacks: 4, turns: 30, islands: 0, land: 560, regions: 0, speed: 1, labels: 'auto', follow: 'on'}, auto: <your autoplay flag>, onHit: ev => <your hit feedback at ev.x, ev.y>, onEnd: (result, info) => <your win / lose code, once>})`, then `war.start({seed})`.
2. *Your fixed step (every loop that steps the game, fast-forwards included):* `war.update(stepMs)` once per step while the mode runs, `0` only while your game is paused; never behind a menu or animation check.
3. *Where the mode is drawn:* `war.drawScene(ctx)`, then your effects, then `war.drawUI(ctx)`; your own top UI after it.
4. *Your input while the mode runs:* Keys -> `war.key('left' | 'right' | 'up' | 'down' | 'ok' | 'back' | 'end' | 'skip' | 'zoomin' | 'zoomout')`; pointer down / move / up / cancel -> `war.pointer(type, x, y, pointerId)` in logical px; wheel -> `war.wheel(deltaY, x, y)`; your autoplay -> `war.setAuto(true)`; window resize -> `war.setView({x, y, w, h})`.
5. *Where the mode ends:* In `onEnd(result, info)` (`'win'` | `'lose'`, `info.reason`): run your existing win / lose code exactly once.

**Common mistakes** (symptom -> fix):

- A tap selects the wrong region -> pass logical px (canvas css px scaled to your logical size) and a pointer id per finger.
- A different war at another window size -> never derive the seed from the view; resize with `war.setView`.
- A `?t=` still differs from live play -> nothing may animate from a wall clock; only `war.update` moves time (camera included).
- Rules and screen disagree -> your code wrote troops or owners; change them only through `attack()` / `endTurn()` and content data.
- Panels too big on a tiny pixel canvas -> pass `params.ui: 0.75`; too small on a phone -> make logical px equal CSS px.

## Merged acceptance checks (screenshot if you can; otherwise describe the trace)

- [Hex territory war] Tapping your region (2+ troops) pulses its red neighbours; tapping one flies an arc, counts tick down round by round, then "Captured" or "Held".
- [Hex territory war] End turn: every computer faction shows a banner and +N pills, then attacks; Skip shows the rest at once.
- [Hex territory war] Your autoplay plays the war to a result card with no console errors.
- [combined] My game's autoplay (if any) still finishes a whole game; a full battle or turn cycle and a restart run with no console errors; at 500 px wide, no horizontal scroll.

## Self-check without a browser (report each)

- Each module file is byte-identical to the one given: `hex-territory-war.js` sha256 `36babdd61dd280c1...` (`shasum -a 256`).
- No function removed or renamed (compare name lists before/after).
- Every identifier you call exists where called; each instance exists before first use.
- [Hex territory war] Trace one war: start -> update each step -> pointer tap from / to -> onHit per round -> End turn -> onEnd once -> your next screen.
- [Hex territory war] Walk one battle round: 4 attackers against 3 defenders on plains, edge 1.2: the defender loses this round with chance 4 / (4 + 3 x 1.2).
- [Hex territory war] Walk one reinforcement: 10 regions held -> max(3, ceil(10 / 3)) troops onto the frontline.
- **Mandatory traces** (write each step: function, values): (1) one full autoplay battle or turn cycle through the new code, from start to the next turn or the end; (2) one enemy phase or enemy action. If my game has no autoplay, trace the same path from player input.
- Say how each caller listed in step 1 still works.
- Report which of my functions you changed for each element, and anything you could not do.
