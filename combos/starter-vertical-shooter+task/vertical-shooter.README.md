# vertical-shooter.js (A-19 module, v1.0.0)

One plain script, no `import`/`export`, ASCII only. It defines one global, `GameDNA_VerticalShooter`. Paste it into a `<script>` tag or load it with `<script src>`, without changing it, **after `bullet-patterns.js`** (the A-08 module, `GameDNA_Bullets`): every enemy bullet is fired, moved, drawn and hit-tested by A-08; this module decides who fires which pattern when.

It runs a vertical scrolling shooter stage in a fixed **360 x 640 field**: the ship (free movement, held fire, focus, three power levels, bomb, lives, respawn), enemy waves flying in as formations, a warning and a three-phase boss, pick-ups and coins, explosions, scrolling ground and clouds, and a HUD drawn around the field. Everything advances in `update(dt)` from a seed (no `Math.random`, no wall clock), so `?t=<ms>&freeze=1` shows the same frame every run, and the field never depends on the window.

## API

`GameDNA_VerticalShooter.create(options)` returns an instance.

| option | meaning |
|---|---|
| `seed` | integer: formation jitter, fire timing, coin scatter, A-08 jitter |
| `params` | `lives` 3, `bombs` 2, `power` 1, `bulletSpeed` 1, `density` 1, `scroll` 26 (px/s), `shipSpeed` 210, `focusSpeed` 105, `bombDamage` 24, `invuln` 2400 (ms), `magnet` 64 (px), `clouds` `'on'`, `reduced` `'off'` (no shake / flash), `bossTimeout` 110000 (ms) |
| `enemies`, `waves`, `stage` | content merged over (enemies, waves) or replacing (stage) the built-ins; formats below |
| `onHit(ev)` | every HP change: `{kind: 'damage', target: 'hero' \| 'e<n>', enemy, source: 'shot' \| 'bomb' \| 'bullet' \| 'contact', amount, hpBefore, hpAfter, killed, x, y (field px), boss}`. For the ship, HP = ships left |
| `onEvent(ev)` | `start, wave {wave, index}, spawn {id, enemy, wave, formation}, fire, kill {id, enemy, x, y, score, wave}, exit, drop, pickup {item}, power {level}, bomb {converted}, death, respawn, waveClear {wave}, warning, boss, bossPhase {phase}, bossDown, bossEscape, stageClear, won, lost`, and `badGroup` / `badWave` for content that names a missing enemy or wave |
| `onEnd(result, info)` | once: `'win' \| 'lose'`, `{score, kills, coins, bombsUsed, deaths, lives, wavesCleared, bossDown, escaped, time, grazes, power}` |
| `idle` | `true`: scenery only (ground and clouds scroll; no ship, no waves): title screens |
| `skin` | optional `GameDNA_Skin` id or object: its UI font is used for the HUD |

| method | |
|---|---|
| `start({seed, params})` | a new stage (also clears the A-08 bullets) |
| `update(dtMs)` | once per fixed step; `update(0)` (and `pause(true)`, `hitStop(ms)`) freezes everything, bullets included |
| `setInput(x, y, fire, focus)` | held keys: x, y in -1..1; ignored under autoplay |
| `pointer(type, x, y)` | `'down' \| 'move' \| 'up' \| 'cancel'` in **field px**: a drag moves the ship 1:1 and fires while down |
| `bomb(force)` | one bomb (false under autoplay unless `force`) |
| `setAuto(on)` | the autoplayer flies, fires and bombs through the same paths as a player |
| `drawWorld(ctx)` | ground, clouds, shadows, craft, shots, coins, effects, **then the A-08 bullets**; the context is translated to the field's top-left and clipped to 360 x 640 by you |
| `drawFieldUI(ctx)` | same space: pop-up texts, the boss bar, banners (call after your own effects) |
| `drawHUD(ctx, layout)` | your canvas space: `layout = {W, H, field: {x, y, w: 360, h: 640}, mode: 'side' \| 'strips' \| 'overlay', hi, touch, title}`; panels and cards around the field (`side`), strips above and below (`strips`), or a thin overlay |
| `hudHit(x, y)` | `'bomb'` when (x, y) in your canvas space is on the touch bomb button |
| `anchor(id)` | `'hero'` or `'e<n>'` -> `{x, y, cy, top, left, w, h, footY, dead}` in field px (a killed enemy keeps answering with `dead: true`) |
| `unitRects()`, `uiRects()` | `[{id, x, y, w, h}]` craft boxes (field px); `[{name, ...}]` the field UI (field px) and HUD cards (canvas px) of the last draw; `fieldUIRects()` / `hudRects()` separately |
| `enemies()`, `ship()`, `state()`, `stats()`, `hash()` | live enemies `{id, kind, x, y, vx, vy, hp, maxHp, heading, wave, formation, boss}`; the ship object; a JSON snapshot; counters; a determinism hash |
| `addEnemy(id, def)`, `addWave(def, {after \| before})`, `spawn(group)` | content at run time (a new `start()` keeps it) |

Static: `checkContent({enemies, waves, stage})` -> `{ok, errors, warnings}`; `simulate({seed, enemies, waves, stage, params, maxMs})` -> `{survived, deaths, bombsUsed, score, wavesCleared, spawned, bossDown, time, timedOut}` (headless, autoplayer, no DOM); `ENEMIES`, `WAVES`, `STAGE`, `FORMATIONS`, `LOOKS`, `POWER`, `DEFAULTS`, `FIELD`.

## Content is data

```js
// an enemy type
{ name: 'Dart', look: 'dart',            // 'dart' | 'hornet' | 'gunship' | 'pod' (or draw(ctx, {size}) nose UP around 0,0)
  tint: { body: '#3a7bd5', trim: '#ffe066' },   // optional colours over the look
  hp: 4, r: 12, size: 30, score: 100, coins: 1, drop: null,   // drop 'power' | 'bomb' | 'life' when it dies
  fireWhen: 'hold',                     // 'hold': only while holding its spot | 'always'
  fire: [ { pattern: { shape: 'aimed', count: 1, speed: 150, kind: 'shard', size: 4.5 },   // A-08 pattern data or a preset name
            every: 1300, first: 600, jitter: 500, color: 'ember', muzzle: 10 } ] }      // cycled in order
// a wave
{ id: 'w4', name: 'Wave 4', groups: [
  { at: 0, enemy: 'dart', formation: 'line', n: 5, y: 120, spacing: 54, hold: 3000 },   // line | fan | swoop | column | single
  { at: 2500, enemy: 'hornet', formation: 'swoop', n: 6, side: 'right', drop: 'power' } ] }   // drop: when the whole group dies
// the stage
{ name: 'Stage 1', waves: ['w1', 'w2', 'w3'], boss: 'stormkeel' }   // a boss: {boss: true, hp, phases: [{from, every, sway, period, fire}]}
```

Formations (members start outside the field): **line** n craft side by side (`spacing`) drop to row `y`, hold `hold` ms, leave downward (big craft and pods back off upward); **fan** they spread from `x` into an arc; **swoop** they follow one another in a U from `side` and climb out of the far side; **column** they snake down from `x`; **single** one craft to (`x`, `y`). A wave ends when all its groups have spawned and all its craft are shot down or gone.

`checkContent()` rejects unknown enemies, formations and drops, n outside 1-16, invalid A-08 patterns, fire intervals under 300 ms, a boss in a wave and boss phases that do not descend. `checks/content.mjs` adds `GameDNA_Bullets.safeGap()` for every pattern and 20 autoplayer runs (clear rate >= 0.75, flawless rate 0.30-0.95).

## Integration (15 lines)

```js
// <script src="bullet-patterns.js"></script><script src="vertical-shooter.js"></script> before your game script
const stage = GameDNA_VerticalShooter.create({ seed: 7, params: { lives: 3 },
  onHit: ev => { if (ev.target === 'hero') flashScreen(); },             // your feedback
  onEvent: ev => { if (ev.kind === 'boss') playBossMusic(); },
  onEnd: (result, info) => showResults(result, info) });                // your results / game over, once
stage.start({ seed: 7 });
function fixedStep() {                                                    // every 1000/60 ms, fast-forwards included
  stage.setInput(axisX(), axisY(), keyHeld('fire'), keyHeld('focus')); stage.update(paused ? 0 : 1000 / 60); }
function onKeyDown(k) { if (k === 'bomb') stage.bomb(); }
function render(ctx) {
  ctx.save(); ctx.translate(FIELD_X, FIELD_Y); ctx.beginPath(); ctx.rect(0, 0, 360, 640); ctx.clip();
  stage.drawWorld(ctx); /* your effects here */ stage.drawFieldUI(ctx); ctx.restore();
  stage.drawHUD(ctx, { W: VIEW_W, H: VIEW_H, field: { x: FIELD_X, y: FIELD_Y, w: 360, h: 640 }, mode: 'side', hi: best }); }
```

## Keep the rest of the game working

- **One field.** Translate (and scale, if your canvas is not in logical px) to the field before `drawWorld`; never resize the field to the window: the stage would differ by screen.
- **The step.** `update` from your fixed step only, `0` while paused or behind a menu; never from render. Autoplay: `setAuto(true)`; your own autopilot, if any, must not also call `setInput`.
- **Restart and scenes.** `start()` on new game; a title screen can show `create({idle: true})` scenery.
- **Damage is the module's rule for the ship** (ships, not HP); your feedback goes in `onHit`; never write lives or HP elsewhere.
- Find every caller of what you touched: autoplay, `?t=` fast-forward, restart, title, pause, shortcuts. Hook, don't replace.

## Self-check without a browser

- Both module files are byte-identical to the ones given; `bullet-patterns.js` loads first.
- `update` runs once per fixed step, `0` while stopped; `start` runs on every new game.
- `drawWorld` and `drawFieldUI` get a context translated to the field and clipped; `drawHUD` gets your canvas space.
- Walk one volley at power 2: four bolts at 0, 0, -7 and +7 degrees, 760 px/s, every 85 ms; the two centre bolts hit a dart dead ahead for 2 per volley: its 4 HP last two volleys.
- Run `node checks/content.mjs --content your-content.json`: PASS.
