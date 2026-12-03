# A-24 Rank positions & skill reach

## What it is

Each side of a turn battle stands in one line of ranks 1 to 4. Rank 1 is the front, nearest the enemy. Every skill has
two rank sets: the ranks it can be **used** from and the ranks it **hits** on the other side (or on the own side for
heals and swaps). A skill whose user stands on the wrong rank is greyed out; while a skill is chosen, only the fighters
it can reach light up. Shoves push a target one rank back (the fighter behind it steps forward), hooks pull a target
forward, lunges carry the user forward after the blow, rallies swap two allies, and a Step command moves one rank. When
a fighter falls the line closes up, or (option) its remains hold the rank for a few actions.

The game keeps its own damage, hit chance and turn order. The module (`GameDNA_RankPositions`) only decides who may act,
whom they may hit and where everyone stands, and it draws rank rings, rank numerals, target chevrons, push arrows and the
two-row reach pips for menus. Skill rank sets are plain data; `checks/skillset-check.mjs` proves every class has a usable
skill from every rank and that no move ever breaks the ranks.

## Default parameters

| key | default | meaning |
|---|---|---|
| `ranks` | 4 | ranks per side |
| `fallen` | close | `close`: the units behind step forward; `corpse`: remains hold the rank |
| `corpseActs` | 6 | actions (both sides) until remains crumble and the line closes |
| `slideMs` | 320 | time of a one-rank slide (longer moves take 0.75 + 0.25 x ranks of it) |
| `plates` | always | rank rings and numerals: `always`, `aim` (only while a skill is aimed), `off` |
| `retarget` | nearest | a target that moved out of reach before the action resolved is replaced by the nearest legal one |
| `style` | auto | `pixel` (integer rects, 3x5 numerals) or `smooth` (serif numerals, anti-aliased rings); auto follows the skin / canvas |
| `ui` (create param) | 1 | px per UI pixel: 1 on a 256-wide pixel canvas, 2-3 on HD (the demo uses 3 to 5.4 so numerals stay >= 10 CSS px on phones) |

## Variants

- **Crypt line (default)**: close up after a fall.
- **Remains hold the rank**: `fallen: corpse` - a melee skill that hits ranks 1-2 can reach only rank 2 while rank 1 holds remains.
- **Short line of three**: `ranks: 3` (a party of three).
- **Marks only while aiming**: `plates: aim` for a cleaner screen between turns.

## Interface

Needs: fighters with stable ids per side in their order front to back (at each battle / wave start); rank data for every
command (`{use, hits, side, aoe, push, pull, self, swap}` or a preset name); every place a skill or target is chosen and
the moment an action resolves; the game's slot points; a fixed step. Optional: `isAlive(id)`, HUD rects, `onMove`.

Provides: `usable`, `targets`, `canHit`, `plan` (AI and autoplay: a usable skill and target, or a step toward a rank where
one works), `act` / `act(..., {defer: true})` + `commit` (resolved hit list, moves; refused actions move nobody),
`order`, `rank`, `place(id, slotPoints)` (glides during slides), falls and corpses, `aim`, `drawGround`, `draw`,
`drawPips`, `lint`, `state`, `stats`, `lastDrawn`.

## Screen rules

- Rank rings lie flat under the feet (drawn before the fighters); a ring is never wider than half the gap to the next
  fighter of its line minus 3 UI px, so adjacent rings never touch; the radius is fixed at rest and kept while any
  fighter of that line slides, and a ring fades out while another fighter stands on its floor space.
- Rank numerals sit 3 UI px under the feet, centred; at 390 px wide the demo's numerals are >= 10 CSS px tall.
- While two fighters slide past each other, their rings and numerals fade out in the middle of the slide (fully hidden
  from 30 % to 70 % of it) and the demo hides their HP bars the same way, so two fighters' marks never overlap.
- While aiming: the actor's ring is gold; legal targets get a pulsing red (foe) or green (ally) ring and a chevron over the
  head (the chosen target a white one that bobs); fighters out of reach on the aimed side dim their numeral.
- While a fighter slides, its numeral keeps the OLD rank while it fades out and shows the NEW rank only as it fades back
  in, so a numeral never names a neighbour's rank. Remains (corpse mode) keep a dim numeral: they hold the rank.
- A push or pull shows an arrow on the ground layer (under the fighters) in the move direction for the length of the slide.
- Nothing is drawn over `uiRects()`; `draw` never changes state (freeze-safe).
- Demo: painted fighters (no walk frames) never hop: a walker leans into its step and kicks up dust, a shoved or hooked
  fighter takes its recoil pose, a lunge leaps over the fighters it passes, and the fighter making way steps behind
  (9 px further back, darkened); new waves walk in from the edge under the wave banner. A fallen fighter takes its hit
  pose, then tips over backwards and lies on the floor inside its own slot, darkened (tinted, never translucent); in
  corpse mode it stays there with a grave candle and a dim numeral.
- Demo: the caption plate at the top centre (skin `banner` frame) names actor and skill with the reach pips under it; HP
  bars sit under the numerals, one per fighter, 62 px wide on 104 px slot spacing.

## Common mistakes

| symptom | fix |
|---|---|
| Enemies or autoplay hit fighters out of reach | one target chooser still builds its own list: every one uses `rp.targets` or `rp.plan` |
| A skill greyed in the menu still fires | the action resolves without `rp.act`, or ignores `ok: false` |
| Fighters do not move after a shove | positions come from fixed slots: draw at `rp.place(id, slotPoints)` |
| The killed target is shoved while it falls | use `act(..., {defer: true})`, apply damage, then `commit` |
| `?auto=1` stalls | a fighter with no usable skill never acts: `rp.plan` returns `{shift}`; act it with the step skill |
| Two numerals or bars overlap while fighters pass | the slide fade is skipped: keep marks from the module, fade own bars with `rp.moving(id)` |
| Wave 2 starts with the old order or a dead fighter in front | call `rp.line` at every battle / wave start |

## Acceptance moments

1. `?t=2000&freeze=1`: Blade aims Shield Bash: Blade's ring gold, enemy ranks 1-2 lit with chevrons, the caption pips
   show use 1-2 (Blade's rank marked) and hits 1-2.
2. `?t=2560&freeze=1`: the push: the Bone Ghoul slides from rank 1 to rank 2 with a red arrow, the Cultist steps forward.
3. `?t=4000&freeze=1`: the Cultist at rank 1: Drag and Chant greyed in the skill bar (use 2-3 / 2-4), Knife lit; only
   party rank 1 (Blade) lit.
4. `?t=6620&freeze=1`: the Lancer's Hook pulls the Ember Imp from rank 4 to rank 3 (blue arrow), the Wolf makes way.
5. `?t=8420&freeze=1`: the Grave Wolf pounces from rank 4 to rank 2: it runs forward, the Ghoul and the Imp step back
   around it.
6. `?t=10700&freeze=1`: the Archer's Volley (area, use 3-4) lights enemy ranks 3 and 4 together.
7. `?t=20300&freeze=1`: the Cultist fell at rank 1; the Wolf and the Ghoul close up one rank each.
8. `?t=20900&freeze=1&fallen=corpse`: corpse mode: grave-stone remains hold rank 1, the Wolf's Bite still reaches only
   party ranks 1-2.
9. `?t=29500&freeze=1`: victory banner.
