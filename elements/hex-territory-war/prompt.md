# Add a hex territory war to my game

Defaults: factions {{factions}}, defender edge {{edge}}, reinforcements max({{reinfMin}}, regions / {{reinfDiv}}), computer attacks {{aiAttacks}} per turn, turn limit {{turns}}, islands {{islands}} (0 = by seed), land hexes {{land}}, regions {{regions}} (0 = land / 14), playback speed {{speed}}, names {{labels}}, camera follow {{follow}}.

You get `hex-territory-war.js` (one global, `GameDNA_HexTerritoryWar`) and its README. Include the file **verbatim** (a `<script src>` tag or pasted into a `<script>`); never edit it. It owns the whole strategy layer: seeded hex islands, regions, sea routes, factions, reinforcement, battles in rounds, computer turns, their playback on screen, pan / zoom / pinch and its UI. Your game keeps its title, menus, other modes and result screens.

## Wire it in (by role; read the game first and note where each role lives)

1. **Where the strategy mode starts**: `war = GameDNA_HexTerritoryWar.create({view: {x: 0, y: 0, w, h}, seed, params: {factions: {{factions}}, edge: {{edge}}, reinfMin: {{reinfMin}}, reinfDiv: {{reinfDiv}}, aiAttacks: {{aiAttacks}}, turns: {{turns}}, islands: {{islands}}, land: {{land}}, regions: {{regions}}, speed: {{speed}}, labels: '{{labels}}', follow: '{{follow}}'}, auto: <your autoplay flag>, onHit, onEnd})`, then `war.start({seed})`. `w, h` = your logical canvas size; tiny logical canvases: add `params.ui: 0.75`.
2. **Your fixed step** (every loop that steps the game, fast-forwards included): `war.update(stepMs)` while the mode runs; `0` only while your game is paused.
3. **Drawing**: `war.drawScene(ctx)`, then your effects, then `war.drawUI(ctx)`, then your own top UI.
4. **Input while the mode runs**: keys -> `war.key('left'|'right'|'up'|'down'|'ok'|'back'|'end'|'skip'|'zoomin'|'zoomout')`; pointer down / move / up / cancel -> `war.pointer(type, x, y, pointerId)` in logical px; wheel -> `war.wheel(deltaY, x, y)`. Keep every existing key elsewhere.
5. **Feedback**: `onHit(ev)` fires on each battle round as it is shown (`ev.target` = `'r12'`, `ev.x, ev.y` = that region's troop pill): hook your hit sound or numbers there (read-only).
6. **End**: `onEnd(result, info)` (`'win'` | `'lose'`, `info.reason`) runs once: call your existing win / lose code there exactly once.
7. **Autoplay / tests**: your autoplay flag -> `war.setAuto(true)` (the computer plays every faction, faster). If your game has `?t=<ms>&freeze=1`, its fast-forward loop must call `war.update` too.


## Common mistakes

- A tap selects the wrong region -> pass logical px, not page px, and a pointer id per finger.
- The war differs between window sizes -> never derive the seed from the view; call `war.setView` on resize.
- Stills differ from play -> nothing may animate from a wall clock; only `war.update` moves time.
- Troops or owners edited by your code -> the screen and rules disagree; use `attack()` / `endTurn()`.

## Acceptance checks (run them yourself)

- Tap one of your regions with 2+ troops: its red neighbours pulse; tap one: an arc flies, counts tick down round by round, then "Captured" or "Held".
- End turn: each computer faction gets a banner, +N pills, then attacks; Skip jumps ahead.
- `?auto=1` (your flag) plays to a result card with no console errors; your other modes, keys and URL parameters still work.

## Self-check without a browser

- Re-read every call site you changed; you removed no helper of the game.
- Every load-time name you use is defined before use; the module file is byte-identical.
- Walk one battle: 4 attackers (5 troops in the region) against 3 defenders on plains, edge {{edge}} -> the first round's defender-loss chance is 4 / (4 + 3 x {{edge}}).
- Walk one reinforcement: 10 regions held -> max({{reinfMin}}, ceil(10 / {{reinfDiv}})) troops on the frontline.
