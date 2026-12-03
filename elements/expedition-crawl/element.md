# A-25 Gothic expedition crawl (`expedition-crawl`)

## 1. What it is

A party of four walks right through the candle-lit corridors and rooms of a small seeded room graph. In each room the player picks a passage on the map (East, East-north, ...), may scout ahead once (reveals the next passages' events and rooms) or turns back the way they came; leaving from the entrance ends the expedition as a retreat. Corridors are made of event segments: an ambush (a fight), a trap (spotted with a chance that grows with the light: disarm or walk on; unspotted it springs), a curio (search it; a locked supply cache needs a key; a grave cairn may wake an ambush) or nothing. A room holds a fight, a curio or nothing; the last room holds the boss. Fights start in place: the foes emerge from the dark in front of the party and a side-view turn battle begins. Each round everyone acts in speed order (shown in a turn strip); on a hero's turn its four skills are greyed when its rank does not allow them, only legal targets get a chevron, and shoves, hooks, lunges and swaps slide the units past each other. Every rank question is answered by the **A-24 rank-positions** module. Fallen foes leave corpses that hold their rank until destroyed or crumbled: each foe's painted remains (bones under a torn cloak, an empty robe and a spilled censer, a slumped hound or imp, a guttered wisp puddle) lie dimmed across its slot beside a votive candle, and target chevrons point at them. Torches, food and keys are bought before leaving; light drains as the party walks (darker = more surprise, enemy crits and loot), the party eats every few passages and starves without food. Classes, skills, enemies, packs, curios, traps and room events are plain data; a headless checker validates them and runs the autoplayer on 20 seeds.

## 2. Default parameters

| key | default | meaning |
|---|---|---|
| walkSpeed | 190 | world px / s |
| lightPerSeg | 9 | light lost per corridor segment walked (light 0-100) |
| torchLight | 32 | light per torch |
| surprise | 0.22 | ambush surprise chance in full light (0.6 at zero light, linear) |
| scout | 0.65 | chance a room's Scout reveals what is ahead (+ light / 400) |
| flee | 0.7 | chance to flee a fight |
| corpses | on | fallen foes leave a corpse that holds the rank (A-24 `fallen: 'corpse'`, crumbles after 6 actions) |
| speed | 1 | battle animation speed (results never depend on it) |

Fixed: four ranks a side, rank spacing 118 world px (150 in the boss fight), corridor segment 600 px, room 1100 px, one action 1000 ms, autoplay pick shown 750 ms, a meal every 7 segments, starving costs 15 % max HP.

## 3. Variants

- **Standard expedition** (defaults).
- **Deep dark**: `lightPerSeg` 16, `surprise` 0.3: torches matter.
- **Close ranks**: `corpses` off: the line closes up at once when a foe falls.
- **Brisk**: `walkSpeed` 260, `speed` 1.5.

## 4. Interface

Needs: A-24 `rank-positions.js` loaded first; a fixed 60 Hz step calling `update(dt)`; held left / right and discrete keys or taps; a canvas in logical px (the module lays out the view and the HUD); a results screen for `onEnd`.
Provides: `create / start / update / setHeld / press / tap / setAuto / draw*`, `onHit` for every HP change, an event stream (`start choose path scout room trapSpotted trap disarm curio loot torch meal starve battleStart round turn action moves swap hp miss stun guard kill heroDown crumble flee battleEnd end`), value hooks `chooseAction modSurprise modLoot modCrit` (for stress, light and quirk add-ons), `onStep onLoot onBattleStart onBattleEnd onAction`, anchors, unit rects, bar slots (HP + one reserved slot per unit), UI rects, `state() / hash()`, the autoplayer, `checkContent()` and `simulate()`.

## 5. Screen rules (exact numbers)

- Wide screens: a 1280 x 720 stage scaled to the window; world view 1280 x 470 on top (world y -400..70, feet at 0), HUD 250 below (party 400, actions 500, expedition 344). Tall screens (phones): the view spans the width showing 1000 world px and about 40 % of the height (a tall hall: lancet niches above the beam line), characters drawn 1.15x; in a battle the two lines are drawn closer together around the fight's centre (display only, eased over 0.5 s; world positions never change) so all eight ranks fit; the HUD stacks below at u = width / 430 (0.82-1.3).
- Heroes are drawn 168-178 world px tall, foes 92-216; painted foes switch to their own attack pose while acting and a hit pose when hurt or falling (generated art, `ART-CREDITS.md`), lined up on the idle body's mass centre; the turn strip (chips 17u radius) and banners sit in the top 100 u of the view, above every head.
- Bars: one block per unit under its feet, `barSlot(id)`: HP bar width min(0.78 x rank spacing, 96u), the reserved second bar 3u below; A-24's rank numerals sit between the feet and the bars. Blocks of neighbouring ranks never overlap (spacing 118 x view scale > bar width).
- The darkness (built-in vignette, radius 0.42-0.92 view width by light) is under every bar, marker, banner and HUD panel.
- Walking ends exactly at drawn walls: the left wall of the current room and the right wall of the strip's last room (a sealed door in a lit wall face).
- Text: HUD body 13-15u, titles 10-11u engraved capitals; phone 390 px: body 12+ px.

## 6. Common mistakes (symptom -> fix)

- Every skill greyed after a shove -> the skill set has a rank with no usable skill; `checkContent` reports "no skill usable from rank n".
- A hero acts from an illegal rank -> a rank rule was written outside the data or an addon's `chooseAction` returned an unchecked action; the module refuses it (event `illegal`): pick from `fight().targets`.
- Bars of neighbouring units overlap -> drawing an extra bar outside `barSlot(id).extra` or wider than it.
- The HUD goes dark with the corridor -> the darkness was drawn after `drawWorldUI` / `drawHUD`; draw it between `drawWorld` and `drawWorldUI`.
- `?t=` stills differ from play -> something animated in draw (camera, flames, numbers); advance it in `update`. A reused offscreen layer must be cleared a few px past the box you draw from: a scaled `drawImage` samples one px beyond it.
- The party walks into a wall it cannot see -> the camera or the party was moved by the host; use the module's layout and positions.

## 7. Acceptance moments

Demo (`demo/index.html`; stills at `?t=<ms>&freeze=1`, autoplay on):
1. `?t=4500&freeze=1` - the party walks a candle-lit corridor (walk frames, candles, banner, pillars), the map shows the chosen passage.
2. `?start=battle&t=1700&freeze=1` - a hero's turn: four skills, two greyed by rank, A-24 rings, chevrons on the legal targets, reach pips, the turn strip.
3. `?start=boss&t=2600&freeze=1` - the Stone Colossus and his acolytes in the sunken nave, the boss spacing, bars under every unit.
4. `?start=boss&t=12000&freeze=1` - late in the boss fight: corpses holding ranks, hurt heroes, the light lower.
   Also `?start=boss&t=5250&freeze=1` (the Colossus winds up a ground slam, painted attack pose) and `?start=battle&t=8600&freeze=1` (the Bone Archer looses).
5. `?t=14200&freeze=1` - a room end: the party stands in the Scriptorium, the exit archway in the right wall, the path list open.
Starter: title, the provisions screen, a corridor with a spotted trap, a surprise ambush, the results panel.
