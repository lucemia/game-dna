# Add a vertical scrolling shooter to my game

Parameters (defaults): ships `{{lives}}` = 3, bombs `{{bombs}}` = 2, starting power `{{power}}` = 1, enemy bullet speed `{{bulletSpeed}}` = 1, bullet density `{{density}}` = 1, ground scroll `{{scroll}}` = 26 px/s, ship speed `{{shipSpeed}}` = 210 px/s, clouds `{{clouds}}` = on.

Include both files **verbatim**, `bullet-patterns.js` first (it owns every enemy bullet). `vertical-shooter.js` (global `GameDNA_VerticalShooter`, API in its README) runs a whole stage in a fixed 360 x 640 field: free flight, held fire, three power levels, a bomb that turns bullets into coins, formation waves, a three-phase boss, scrolling ground and clouds, a HUD.

## Work

1. Note my game's fixed step (and every loop calling it: main loop, `?t=` fast-forward, autoplay), scenes, input, drawing, results / game-over code, restart.
2. Make the shooter a mode of my game; keep my title, menus, shortcuts and URL parameters.
3. Where the mode starts: `stage = GameDNA_VerticalShooter.create({seed, params: {lives: {{lives}}, bombs: {{bombs}}, power: {{power}}, bulletSpeed: {{bulletSpeed}}, density: {{density}}, scroll: {{scroll}}, shipSpeed: {{shipSpeed}}, clouds: '{{clouds}}'}, onHit, onEvent, onEnd})`, then `stage.start({seed})`.
4. Every fixed step of the mode: `stage.setInput(x, y, fireHeld, focusHeld)` from my held keys, then `stage.update(stepMs)`; `update(0)` while paused or behind a menu; never from render. Bomb key: `stage.bomb()`. Pointer: `stage.pointer(type, x - fieldX, y - fieldY)` (field px). My autoplay: `stage.setAuto(true)`.
5. Draw: translate to the field's top-left (scale too if my canvas is not in logical px), clip to 360 x 640, `stage.drawWorld(ctx)`, my effects, `stage.drawFieldUI(ctx)`; restore; then `stage.drawHUD(ctx, {W, H, field: {x, y, w: 360, h: 640}, mode, hi, touch})` with mode `'side'` (landscape, panels at least 150 px each side), `'strips'` (portrait, room above and below) or `'overlay'`. On touch screens, a tap where `stage.hudHit(x, y) === 'bomb'` bombs.
6. `onEnd(result, info)` ('win' | 'lose', score, kills, coins): run my existing results code exactly once.
7. My own enemies or levels go in as data (`create({enemies, waves, stage})`, formats in the README); never write HP, lives or bullets myself.

The field size never depends on the window: only the HUD adapts. Every new name is original.

## Checks

- The ship flies in, moves with the keys, fires while fire is held; waves fly in from outside the field.
- A line drops in and holds, hornets swoop in a U, a fan opens.
- A P capsule raises the power level (2, 4, then 6 bolts); X turns every bullet into coins that fly into the ship; the score rises.
- After the last wave: WARNING, the boss with its bar, phases at 66 % and 33 %; STAGE CLEAR runs my results code once; losing every ship runs my game-over code once.
- My autoplay still finishes; `?t=` stills show the same frame every load; no console errors.

## Self-check without a browser

- Both files are byte-identical to the ones given and load in the right order before my game script.
- `update` is called once per fixed step in every loop that steps the game, with 0 while stopped; `start` on every new game and restart.
- The field translation is applied once (not twice) and the clip is 360 x 640; `drawHUD` gets my canvas space.
- Walk one volley at power 2: four bolts (0, 0, -7 and +7 degrees) at 760 px/s every 85 ms; the two centre bolts hit a dart dead ahead for 2 per volley: its 4 HP last two volleys.
- Nothing of mine was deleted; re-read every call site of anything renamed.
