# Add a pull-the-pin rescue floor to my game

Defaults: pin slide {{pullMs}} ms, imp step every {{foeEvery}} frames, {{collectPerStep}} sunstones picked up per frame, idle hint after {{hintMs}} ms, hints {{hints}}, quiet {{settleMs}} ms before a win, autoplay {{auto}}.

You get `pin-rescue.js` (one global, `GameDNA_PinRescue`) and its README. Include it **verbatim** (`<script src>` or pasted into a `<script>`); never edit it. It owns a cut-away tower floor: pins, a fixed-step simulation of sand, water, lava, stone and treasure, foes, the hero, the outcome, a bot, hints and the drawing (a 256 x 400 world, any scale). Your game keeps its title, menus, level order, HUD and saving.

## Wire it in (by role; read the game first and note where each role lives)

1. **Floors as data**, in one place: `{id, name, need, walls: [[x, y, w, h]], pins: [{id, x, y, len, axis, out}], fill: [{mat, rect}], hero: {x, y}, foes: [{x, y}], solution, bait}` (cells, 64 x 100). New materials: `{kind, density, spread, every, kills, treasure, react, colors, look}` per the README.
2. **Where a floor starts**: `R = GameDNA_PinRescue.create({level, materials, art, params: {pullMs: {{pullMs}}, foeEvery: {{foeEvery}}, collectPerStep: {{collectPerStep}}, hintMs: {{hintMs}}, hints: '{{hints}}', settleMs: {{settleMs}}}, auto: <your autoplay flag> ? 'bait' : false, autoRetry: false, onEvent})`. Next floor: `R.load(floor)`; retry: `R.retry('player')`.
3. **Your fixed step** (every loop that steps the game, fast-forwards included): `R.update(stepMs)`.
4. **Drawing**: pick the area for the tower, `s = Math.min(w / 256, h / 400)`, `R.drawWorld(ctx, x, y, s)`; your HUD reads `R.state()` (`collected`, `need`, `phase`, `cause`), or call `R.drawUI(ctx, {w, h})`.
5. **Input**: on pointer down convert to world px `((px - x) / s, (py - y) / s)`; if `R.pinAt(wx, wy, 24 / s) != null` call `R.tap(wx, wy)`, else `R.input()`. Your retry key: `R.retry('player')`. Keep every existing key.
6. **End**: in `onEvent`, `ev.kind === 'win'` (`ev.collected`) or `'fail'` (`ev.cause`: `lava`, `foe`, `lost`, `short`) runs once per attempt: show your win or retry card about 0.8 s later so the moment is seen.
7. **Autoplay / tests**: your autoplay flag -> `auto: 'bait'` (fails once, then wins) or `'solve'`; when your game retries itself keep `autoRetry: false`. If your game has `?t=<ms>&freeze=1`, its fast-forward must call `R.update` too.

## Common mistakes

- A floor ends before any pull -> a material starts in the hero's room or over an open drop; run `GameDNA_PinRescue.check(floor)`.
- Stills differ from play -> nothing may animate from a wall clock; only `R.update` moves time.
- Taps miss on phones -> pass a slop of about 24 CSS px converted to world px.

## Acceptance checks (run them yourself)

- A tap on a pin slides it out toward its ring; sand piles, water levels, lava flows slowly; water on lava turns to stone with steam.
- Sunstones that reach the hero stream into her; a win needs enough of them and a quiet floor; lava or a foe ends it with a visible cause and a quick retry.
- Autoplay pulls with a pointing hand and solves every floor; your other modes, keys and URL parameters still work; no console errors.

## Self-check without a browser

- Re-read every call site you changed; you removed no helper; the module file is byte-identical.
- In node: `require('./pin-rescue.js').check(floor, {materials}).ok` is true for every floor (a winning order, a failing order, the solution wins).
- Trace one pull: tap -> `pinAt` -> `tap` -> `update` (pin slides) -> `pinOut` -> materials fall -> `win` or `fail` -> your card.
