# expedition-crawl.js (A-25 Gothic expedition crawl, module v1.0.0)

One plain script, no imports, one global: `GameDNA_ExpeditionCrawl`. Load **`rank-positions.js` (A-24, `GameDNA_RankPositions`) first**: every
"may this unit use this skill from its rank, whom may it hit, where does everyone stand" question goes through it (one A-24 instance per
fight). Paste both verbatim or load them with `<script src>`. ASCII only; runs in the browser and headless in node (`checkContent`, `simulate`).

It owns an expedition: a seeded room graph (columns of rooms from the entrance to the boss room), corridors of event segments between
rooms, a party of four walking a side-view strip `[current room][corridor][next room]`, supplies (torches, food, keys), light that drains
while walking, hunger, scouting, retreat, curios, traps, ambushes, and a side-view turn battle in speed order with rank-limited skills,
surprise, corpses, flee and a boss. It draws the world, the bars, the turn strip, banners and the HUD (through `GameDNA_Skin.resolve(skin)`,
default `'gothic'`; plain drawing without skin-api). The host keeps its title, menus and results.

## API

| call | what |
|---|---|
| `create(opts)` | `opts = {seed, content, params, skin, hooks, auto, idle}` -> instance. Throws when A-24 is not loaded. |
| `inst.start({seed, supplies: {torch, food, key}, gold, party: [{cls, name}], auto})` | a new expedition in the entrance room (the path list opens) |
| `inst.update(dtMs)` | once per fixed step (16.67); `update(0)` while paused does nothing |
| `inst.setHeld({left, right})` | held walking keys (every step) |
| `inst.press(k)` | `left right up down ok back torch 1 2 3 4 move pass flee`; returns true when used |
| `inst.tap(x, y)` | a tap in canvas logical px on the last drawn frame (HUD buttons, path rows, targets) |
| `inst.setAuto(on)` | the autoplayer: walks, scouts, picks the shortest path to the boss, lights torches, fights (picks shown `autoPickMs`) |
| `inst.useTorch()` | light a torch (also key `torch`) |
| `inst.attachArt({cutout, sprites, meta})` | `cutout` = a loaded L-10 library (`GameDNA_Cutout.load(pack)`) for heroes (`class.art` = its character id); `sprites` = `{id: Image, 'id@left': Image}` painted foes and props (`brazier`); `meta = {id: {facing: 'left' | 'right'}}` (the side the art looks at; a painted `@left` / `@right` variant is used before mirroring). Optional painted extras: `'id~attack'` / `'id~hit'` poses (`meta.poses`), and `'id~fallen'`, the remains a corpse leaves lying across its rank (`meta.remains[id] = {box: [x0, y0, x1, y1] opaque box as fractions, baseH}`: drawn at the idle sprite's scale, at most the foe rank spacing wide, dimmed, with a votive candle). An enemy without `~fallen` art leaves a dark stain and a candle. |
| `inst.layout(W, H)` | `{mode: 'wide' | 'tall', u, view, hud, stage, s, worldW}` for a canvas of W x H logical px |
| `inst.draw(ctx, L)` | all four passes; or `drawWorld(ctx, L)`, `drawDark(ctx, L)`, `drawWorldUI(ctx, L)`, `drawHUD(ctx, L)` with your layers between |
| `inst.state()`, `inst.hash()` | a JSON snapshot (mode, room, light, supplies, heroes, battle with A-24's lines) and its hash (determinism checks) |
| `inst.anchor(id)`, `inst.unitRects()`, `inst.uiRects()`, `inst.barSlot(id)` | where units, bars and UI are drawn (logical px, last frame). `barSlot(id) = {hp, extra}`: `extra` is reserved for a second bar (stress) |
| `inst.heroes()`, `inst.foes()`, `inst.units()`, `inst.battle()`, `inst.fight()` (`.rp` = the A-24 instance), `inst.dungeon()`, `inst.mode()`, `inst.ended()`, `inst.result()`, `inst.events()`, `inst.stats()`, `inst.content()` | reading |
| `inst.setNumbers(on)`, `inst.setHooks(h)` | built-in hit numbers on / off; add hooks later |
| `GameDNA_ExpeditionCrawl.checkContent(content)` | `{ok, errors}`: every reference resolves, ranks 1-4, four skills per class, a skill usable from every rank per class |
| `GameDNA_ExpeditionCrawl.simulate({seed, content, params, hooks})` | one whole expedition with the autoplayer, headless: `{result, survivors, gold, stats, illegal, ranks: {permErrors, illegal, acts, moves}, ...}` |
| `mergeContent(c)`, `SKILLS`, `CLASSES`, `ENEMIES`, `PACKS`, `CURIOS`, `TRAPS`, `EVENTS`, `DUNGEON`, `SHOP`, `PARTY`, `DEFAULTS`, `WORLD` | the built-in tables |

**Hooks** (`opts.hooks`; each guarded, a throwing hook never breaks the module): `onEvent(ev)`, `onHit(ev)` (every HP change: `{kind: 'damage' | 'heal' | 'miss', target, side, source, skill, amount, hpBefore, hpAfter, crit, killed, corpse}`), `onEnd(result, info)` (`'victory' | 'defeat' | 'retreat'`, once), `onStep({dx, inCorridor, light, segs}, api)`, `onLoot(info, api)`, `onBattleStart(b, api)`, `onBattleEnd(info, api)`, `onAction({unit, action, rank}, api)`, `onUpdate(dt, api)`, `drawBar(ctx, {id, side, slot, unit}, api)`, `drawPartyRow(ctx, {id, rect, unit}, api)`, and the value hooks `chooseAction(unit, action, info) -> action`, `modSurprise(chance, info) -> chance`, `modLoot(mult, info) -> mult`, `modCrit(chance, info) -> chance`. An action returned by `chooseAction` is re-checked with A-24; an illegal one becomes a pass (event `illegal`).

**Params:** `walkSpeed` 190, `lightStart` 100, `lightPerSeg` 9, `torchLight` 32, `autoTorchBelow` 38, `mealEvery` 7 (segments), `starve` 0.15, `surprise` 0.22, `surpriseDark` 0.6, `scout` 0.65, `flee` 0.7, `corpses` 'on', `actMs` 1000, `autoPickMs` 750, `speed` 1, `numbers` 'on', `light` 'on' (`'off'`: no drain, no darkness, no light modifiers: an addon owns light through the hooks).

## Content is data

```js
skills:  { thrust: { name: 'Long Thrust', icon: 'spear', from: [2, 3], hits: [1, 2], dmg: [6, 10], acc: 88, crit: 5, anim: 'attack' },
           mend:   { name: 'Mend', icon: 'mend', from: [2, 3, 4], ally: true, hits: [1, 2, 3, 4], heal: [6, 9], anim: 'cast' },
           bash:   { name: 'Shield Bash', from: [1], hits: [1], dmg: [3, 5], stun: 70, push: 1, anim: 'slash' },
           bulwark:{ name: 'Bulwark', from: [1, 2, 3], self: true, guard: 1, anim: 'guard' },
           rustcut:{ name: 'Bone Arrow', from: [1, 2, 3], hits: [1, 2, 3], dmg: [4, 8], acc: 85, w: 3 } },          // w = enemy AI weight
classes: { lancer: { name: 'Lancer', art: 'spear', h: 178, hp: 30, spd: 4, dodge: 8, prot: 0.1, crit: 4, skills: ['thrust', 'sweep', 'hook', 'pin'] } },
enemies: { bones: { name: 'Bone Archer', art: 'skeleton', tint: null, h: 176, hover: 0, hp: 15, spd: 3, dodge: 5, prot: 0.25, skills: ['rustcut', 'shove'], gold: 30 } },
packs:   { 1: [['bones', 'bones'], ...], 2: [...], boss: [['colossus', 'cultist', 'wisp']] },                          // rank 1 first, 1-4 foes
curios:  { reliquary: { name: 'Locked Supply Cache', look: 'crates', needs: 'key', loot: { gold: [150, 260], relic: 0.6 } } },
traps:   { spikes: { name: 'Tripwire', look: 'spikes', dmg: [5, 8], disarm: 0.62 } },
events:  { room: [{ kind: 'battle', tier: 1, w: 40 }, { kind: 'curio', curio: 'reliquary', w: 14 }, { kind: 'none', w: 28 }], room2, corridor, corridor2 },
party:   [{ cls: 'warden', name: 'Brannoc' }, ...]                                                                  // rank 1 first
```

Curio `look`: `crates`, `crystal`, `campfire`, `lamp` or `stone` (painted props passed in `attachArt` sprites); trap `look`: `spikes` (a glinting tripwire) or `censer` (seeping gas).

Skill fields: `from` (ranks the user stands in), `hits` (enemy ranks, or ally ranks with `ally: true`; none with `self: true`), `multi`
(everyone on those ranks), `dmg` / `heal` `[min, max]`, `acc` (before the target's dodge), `crit` (% added to the user's), `stun` (%), `push` /
`pull` (the target moves n ranks back / forward), `move` (the user moves: -n forward, +n back), `guard` (half damage until its next turn),
`anim` (`attack`, `slash`, `cast`, `guard`, `cheer`), `icon` (`mace shield guard rally sword lunge feint retreat spear sweep hook pin ember chill
mend staff`). They map onto A-24 as `use = from`, `hits`, `side = ally | self | foe`, `aoe = multi`, `push`, `pull`, `self = move`; damaging
party skills may hit corpses. Rules: a hit lands when `random < acc - dodge` (5-97 %), damage = roll x 1.5 on a crit x (1 - prot) x 0.5 when
guarding, at least 1. Turn order each round = speed + 0-3 (a surprise gives the foes the first turns and shuffles the party's ranks).

## Integration example (generic)

```js
<script src="rank-positions.js"></script><script src="expedition-crawl.js"></script>
<script>
const crawl = GameDNA_ExpeditionCrawl.create({ seed: 7, skin: 'gothic', content: { classes: MY_CLASSES, skills: MY_SKILLS },
  hooks: { onHit: ev => myHitFeedback(ev), onEnd: (result, info) => showResults(result, info) } });
crawl.attachArt({ cutout: myCutoutLib, sprites: myFoeImages, meta: { skeleton: { facing: 'right' } } });
crawl.start({ seed: 7, supplies: { torch: 6, food: 4, key: 1 }, gold: 70 });
function step() { crawl.setHeld({ left: keys.ArrowLeft, right: keys.ArrowRight }); crawl.update(1000 / 60); }
function onKeyDown(k) { crawl.press(k); }               // 'ok', 'back', 'up', '1', 'torch', ...
function render() { const L = crawl.layout(W, H); crawl.drawWorld(ctx, L); crawl.drawDark(ctx, L); crawl.drawWorldUI(ctx, L); crawl.drawHUD(ctx, L); }
</script>
```

## Determinism

Everything that moves is advanced in `update` (walking, the camera, A-24's slides, attack lunges, hit flashes, numbers, banners, flames by
the module clock); drawing reads state and never changes it, so `?t=<ms>&freeze=1` stills equal play and the same seed is the same game at
any window size. The only random source is the seeded generator in the state.

## Self-check without a browser

- `rank-positions.js` loads before `expedition-crawl.js`; both unchanged.
- `update` runs once per fixed step in every loop (live, fast-forward, autoplay); nothing in a draw function changes state.
- Every class has a skill usable from every rank (`checkContent`); no rank rule is written outside the skill data.
- Worked example: the Warden in rank 1 uses Shield Bash (from 1, hits 1, push 1) on the Bone Archer in rank 1: A-24 slides it to rank 2 and the
  foe behind it to rank 1; the archer takes 3-5 x (1 - 0.25) damage, at least 1, and is stunned with 70 % chance.
