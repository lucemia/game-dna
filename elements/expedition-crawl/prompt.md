# Add a gothic expedition crawl to my game

Defaults: walkSpeed {{walkSpeed}} (190), lightPerSeg {{lightPerSeg}} (9), torchLight {{torchLight}} (32), surprise {{surprise}} (0.22), scout {{scout}} (0.65), flee {{flee}} (0.7), corpses {{corpses}} (on), speed {{speed}} (1).

You get two files: `rank-positions.js` (A-24, global `GameDNA_RankPositions`) and `expedition-crawl.js` (global `GameDNA_ExpeditionCrawl`), plus their READMEs. Include both **verbatim**, rank-positions first. The crawl module owns the expedition (rooms, corridors, supplies, light, hunger), the side-view turn battle (speed order, rank-limited skills through A-24) and its drawing. My game keeps its title, menus and results.

## Map my game onto it (decide before coding)

- The crawl is a **mode** of my game, entered from where an adventure starts.
- My heroes and foes become **data**: `create({content: {classes, skills, enemies, packs, party}})` (formats in the README). Every skill names `from` ranks (where its user stands) and `hits` ranks (whom it reaches). Never write rank rules yourself: A-24 decides, the module asks it.
- Art: `attachArt({cutout, sprites, meta})` (README); without art it draws silhouettes.

## Integration points

1. **Load order:** `rank-positions.js`, then `expedition-crawl.js`, before my game script. Optional: `skin-api.js` + a skin (`skin: 'gothic'`).
2. **Start:** `crawl = GameDNA_ExpeditionCrawl.create({seed, content, skin, params: {walkSpeed: {{walkSpeed}}, lightPerSeg: {{lightPerSeg}}, torchLight: {{torchLight}}, surprise: {{surprise}}, scout: {{scout}}, flee: {{flee}}, corpses: '{{corpses}}', speed: {{speed}}}, hooks: {onHit, onEvent, onEnd}})`, then `crawl.start({seed, supplies: {torch, food, key}, gold})`.
3. **Fixed step** (every loop that steps the game, fast-forwards included): `crawl.setHeld({left, right})` from held keys, then `crawl.update(1000 / 60)`; `update(0)` while paused. My autoplay calls `crawl.setAuto(true)`.
4. **Input:** keys -> `crawl.press(k)` (`left right up down ok back torch 1 2 3 4 move pass flee`); taps -> `crawl.tap(x, y)` in canvas logical px.
5. **Draw:** `L = crawl.layout(W, H)` for my canvas in logical px, then `drawWorld`, my world effects, `drawDark` (or my own light), `drawWorldUI`, `drawHUD`, all with the same transform. Never scale the world myself.
6. **End:** `onEnd(result, info)` (`victory`, `defeat`, `retreat`; `info.gold`, `relics`, `survivors`) runs my results code exactly once.

My hit feedback goes in `onHit(ev)` (`target`, `side`, `amount`, `crit`, `killed`); `crawl.setNumbers(false)` if my game draws numbers.

## Common mistakes

- Rank rules in my own code, or an action picked without checking: the module refuses it (event `illegal`). Pick targets from `crawl.fight().targets(id, skill)`.
- A class without a skill usable from every rank: after a shove the hero can do nothing. Run `GameDNA_ExpeditionCrawl.checkContent(content)` (`ok` must be true).
- Drawing the darkness over the HUD, or extra bars outside `crawl.barSlot(id).extra`: bars of neighbouring ranks must never overlap.
- Animating in draw: `?t=<ms>&freeze=1` stills must equal play.

## Acceptance checks (run them yourself)

- The party walks right through a candle-lit corridor; holding left walks back; it stops exactly at the drawn walls.
- In a room the path list opens; passages, scouting and leaving work.
- A fight starts in place; the turn strip shows the speed order; on a hero's turn skills its rank cannot use are greyed and only legal targets light up; a shove swaps two foes.
- Torches raise the light; food is eaten every few passages; the boss fight ends the expedition once.
- My autoplay (or `?auto=1`) still reaches an end with no console errors.

## Self-check without a browser

- Both module files byte-identical; rank-positions first.
- `update` is called once per step in every loop; nothing in a draw function changes state.
- `checkContent(content).ok` is true for my data; for one hero, say which skill it can use from rank 1 and from rank 4.
- Trace one hit: action -> A-24 reach and moves -> `onHit` -> HP bar.
