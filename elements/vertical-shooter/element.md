# A-19 Vertical scrolling shooter

## What it is

A vertical scrolling shooter in a fixed 360 x 640 field. The player's ship flies freely (arrows / WASD, Shift for a slow focus move, or a drag anywhere on a phone: the ship follows the finger 1:1 and fires while touching) and fires a stream of bolts while the fire key is held. **Three power levels**: twin bolts, then four (two angled out), then six with heavier centre bolts; red **P** capsules (dropped by supply pods and by a whole formation shot down) raise it, a lost ship lowers it by one. The **bomb** (X, or the round button on phones) sends a shock ring from the ship: every enemy bullet on screen becomes a gold coin that drifts a moment and is then pulled into the ship (20 points each), every enemy on screen takes 24 damage, and the ship is untouchable for 2.4 s. Enemies fly in as **formations** given as data: a **line** that drops in and holds, a **fan** that opens from one point, a **swoop** that dives in a U from one side and climbs out the other, a **column** that snakes down, and a **single** craft. After the last wave a **WARNING** banner and the **boss** (Stormkeel, a flying fortress with three turrets that track the ship) with three phases: at 66 % and 33 % its armour plates blow off (debris, explosions), its bullets turn into coins and its patterns change (fan and ring; spiral and aimed shards; flower, weaving wave and curving ring). The ground scrolls under it all: farmland with crop rows, hedgerows and farmhouses, a river, a forest, then the coast and the sea at the boss; two cloud layers (low wisps under the craft, big puffs above them that the ship flies under, with their shadows on the ground) move faster than the ground. Every craft casts a shadow on the ground.

**Enemy bullets are the A-08 bullet-patterns module** (`GameDNA_Bullets`, required and loaded first, never copied): each enemy and boss phase names an A-08 pattern; this module decides when and where it is fired (only while the craft holds its position, or always, and never from below the ship's line), the A-08 module moves, draws and hit-tests the bullets with the ship's 3 px hit circle.

**Content is data**: `ENEMIES`, `WAVES` and `STAGE` in one place; `checkContent()` validates them and `simulate()` plays a stage headless with the built-in **autoplayer**, which picks one of 17 moves each step and checks every move **along its path** (every 2 frames for 0.27 s, then 0.25 s standing) against nearby bullets (velocity from their last step) and enemy bodies, then takes the clear move closest to its goal (under a target, on a capsule); with no clear move it takes the clearest and bombs if a hit is 0.15 s away. `checks/content.mjs` runs the checker in Node for CI. Everything runs on a fixed 60 Hz step from a seed: `?t=&freeze=1` stills and `?auto=1` runs are deterministic, and the field never depends on the window: the same seed is the same game at any screen size.

## Default parameters

| key | default | meaning |
|---|---|---|
| `lives` | 3 | ships (game over when the last is lost) |
| `bombs` | 2 | bombs at the start and after a respawn (at least), max 5 |
| `power` | 1 | power level at the start (1-3) |
| `bulletSpeed` | 1 | A-08 speed multiplier for every enemy pattern |
| `density` | 1 | A-08 bullet count multiplier |
| `scroll` | 26 | ground scroll px/s (clouds 1.7x and 3.2x of it) |
| `shipSpeed` | 210 | px/s (focus 105) |
| `clouds` | on | the two cloud layers and their shadows |

Fixed: field 360 x 640, A-08 `scale` 1.2, ship hit circle 3 px, bolts 760 px/s every 90 / 85 / 80 ms, respawn invulnerability 2.4 s, coin magnet 64 px, boss timeout 110 s (it retreats: stage clear without the boss bonus).

## Variants

- **Standard stage**: defaults (3 waves, Stormkeel).
- **Bullet storm**: `bulletSpeed` 1.3, `density` 1.4.
- **Easy cruise**: 5 ships, 3 bombs, `bulletSpeed` 0.8.
- **Clear skies**: no clouds, scroll 40.

## Interface

Needs: `GameDNA_Bullets` loaded first; a fixed step calling `update(dt)` (0 while paused); held keys through `setInput(x, y, fire, focus)`, `bomb()`, pointer events through `pointer(type, x, y)` in field px; a 2D context translated to the field and clipped for `drawWorld` / `drawFieldUI`, and the host canvas for `drawHUD(ctx, layout)`; `onEnd(result, info)`.

Provides: `create(options)` -> `start({seed})`, `update(stepMs)`, `drawWorld(ctx)`, `drawFieldUI(ctx)`, `drawHUD(ctx, layout)`, `hudHit(x, y)`, `setInput`, `pointer`, `bomb(force)`, `setAuto(on)`, `pause(on)`, `hitStop(ms)`, `setParams`; `onHit(ev)` per HP change (`{kind, target ('hero' | 'e<n>'), enemy, source ('shot' | 'bomb' | 'bullet' | 'contact'), amount, hpBefore, hpAfter, killed, x, y, boss}`), `onEvent(ev)` (`start, wave, spawn, fire, kill, exit, drop, pickup, power, bomb, death, respawn, waveClear, warning, boss, bossPhase, bossDown, bossEscape, stageClear, won, lost, badGroup, badWave`), `onEnd(result, info)` once; `anchor(id)`, `unitRects()`, `uiRects()`, `enemies()`, `ship()`, `state()`, `hash()`, `stats()`; `addEnemy(id, def)`, `addWave(def, {after | before})`, `spawn(group)`; static `checkContent(spec)`, `simulate(spec)`, `ENEMIES`, `WAVES`, `STAGE`. The starter adds `GAME.addons` hooks, `GAME.addEnemy / addWave`, `GAME.held`, `GAME.shipped`.

## Screen rules (360 x 640 field, logical px)

- The field is always 360 x 640. Landscape: H = 640, W = 640 x aspect, panels left and right (when each is >= 150 px; else a thin overlay HUD); portrait: W = 360, H = 360 / aspect (up to 900), strips above (up to 64 px) and below the field when they are >= 70 px together. The simulation never reads the canvas.
- Ship 34 x 38 px, nose up, five bank frames (wing foreshortened toward the turn), two engine flames (longer when climbing), a muzzle glow while firing; invulnerable: a cyan shield bubble (r 25, pulsing) and a white overlay at 45 % every other 70 ms on the opaque ship (never see-through). Focus shows the 3 px hit circle (white, red rim).
- Enemies: dart 30, hornet 30, pod 30, gunship 60, boss 224 x 156 px; small craft are drawn along their heading (32 cached angles; the light stays top-left in screen space), big ones always face down. Hit flash: a white silhouette over the opaque sprite at 65 % (boss 30 %) for 60 ms at most every 150 ms.
- Shadows: every craft's silhouette at 30 % on the ground, offset 12-14 px right and 22-30 px down (boss 26 / 44), under the low clouds. High clouds at 78 %, low wisps at 50 %; enemy bullets are drawn above everything in the world.
- Banners: a band across the field at y 330 (50 px, big ones 74 px), slide in 320 ms, fade out 380 ms, each shown once: STAGE 1, WAVE n, WAVE n CLEAR, WARNING (hazard stripes, blinking text), PHASE 2 / 3, STAGE CLEAR, GAME OVER.
- Boss bar: 290 px wide at the top of the field (y 6-34), name and PHASE n/3 in 10 px, phase ticks at 66 % and 33 %, a white trail draining behind the bar.
- HUD side panels (landscape): cards 230 px wide max: SCORE (28 px) and HI, SHIPS, BOMBS (five slots), POWER (three pips, LV / MAX, weapon name), STAGE with the wave track (dots, a B for the boss), BOSS (bar and %), CONTROLS. Portrait strips: score and HI top left, wave top right; ships and bombs bottom left, POWER pips centre, the BOMB button (r 22) bottom right on touch screens. No text below 10 px (11 px in the strips).

## Common mistakes

- Enemies pop in on screen -> placing them by hand; formations start outside the field (y -40 to -60, swoops at x -40 / 400); use `spawn(group)` or the wave data.
- A bomb leaves bullets or no coins -> calling A-08 `cancel()` alone; the module reads `list()` first and turns every live bullet into a coin.
- The autoplayer walks into bullets -> it tested only where it ends up; every move is tested along its path (`autoPath: 'path'`, the content checker's mutant `end` drops the clear rate from 1.0 to 0.0).
- Bullets fired from below the ship or from a craft leaving the screen -> fire only while holding position (`fireWhen: 'hold'`) and never when the craft is within 90 px above the ship.
- Different runs at different window sizes -> the field size must be fixed; the HUD adapts around it.
- `?t=&freeze=1` differs from play -> anything moved in draw; banners, coins, the boss bar trail and every effect advance in `update()` (the bar trail only eases toward the value).
- The boss fight never ends -> no player damage on the boss under armour; armour is only on during its entry, and it retreats after 110 s.

## Acceptance moments

Demo (`demo/index.html`, seed 7, autoplay):

1. `?t=3300&freeze=1`: wave 1: a line of five darts flying in from the top, the WAVE 1 banner fading, twin bolts.
2. `?t=7400&freeze=1`: six hornets swooping down in a U from the left, their aimed triple shots.
3. `?t=11600&freeze=1`: seven darts opening into a fan, power 2 spread bolts, a supply pod.
4. `?t=65250&freeze=1`: the bomb: the shock ring around the ship and every enemy bullet turned into a gold coin flying to the ship; Stormkeel above.
5. `?t=60500&freeze=1`: Stormkeel phase 1 over the coast: a fan and a ring, the boss bar, three turrets aimed at the ship.
6. `?start=boss&power=3&t=27000&freeze=1`: phase 2: armour plates gone, a spiral and aimed shards.
7. `?start=boss&power=3&t=41000&freeze=1`: phase 3: a flower ring and weaving shots.
8. Portrait (390 x 844): strips above and below the field, the same seed plays the same game.

Starter (`starter/index.html`, seed 7):

9. `?t=800&freeze=1`: title COPPER GALE, the ship large, HIGH SCORE and HOW TO PLAY cards.
10. `?t=24800&freeze=1`: wave 2: the gunship holding the centre, hornets swooping in.
11. `?t=66000&freeze=1`: the boss fight at full power over the sea.
12. `?t=108000&freeze=1`: STAGE CLEAR and the results panel.
