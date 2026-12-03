# Add a pick-a-door moment between two scenes of my game

**Required:** `{{when}}` = the moment between two scenes, in your words (e.g. "after each cleared wave, before the next one").
Defaults:
`{{seed}}` = 1 · `{{retry}}` = on · `{{shuffle}}` = on · `{{autoPick}}` = failFirst · `{{look}}` = auto · `{{dim}}` = 0.6 · `{{sets}}` = built-in

---

You get `pick-door.js` (a finished module) and its `README.md`. **Include the module verbatim** (`<script src>` or pasted unchanged). It defines `GameDNA_PickDoor`: two or three doors hiding a reward, a trap or a funny fail; a wrong door is boarded up and the player picks again.

**Show the doors exactly: {{when}}.** Add code; never remove or rename functions.

**First, read my game**: the fixed step and every loop calling it (`?t=&freeze=1`, autoplay); key and pointer handling; draw pass and HUD; **the code that moves on to the next scene at that moment**; the game's own heal, gold / score and damage functions (with death checks); restart.

**Integration points**

1. **Load** the module before the game script.
2. **Door sets**: `{{sets}}` (built-in: omit `sets`). Own sets per README, 2-3 doors, at least one reward. Keep traps small: one trap never ends a healthy run.
3. **Create one instance** once the screen size is known:
```js
const doors = GameDNA_PickDoor.create({
  view: { w: <native width>, h: <native height> },
  params: { seed: {{seed}}, retry: '{{retry}}', shuffle: '{{shuffle}}', autoPick: '{{autoPick}}', look: '{{look}}', dim: {{dim}}, autoplay: <the game's autoplay flag> },
  uiRects: () => [ /* HUD bars, native px */ ], avoid: () => [ /* hero box */ ],
  onOutcome: (o, info) => { /* reward: o.stat 'hp' -> the game's heal(o.amount), 'gold' -> its gold add;
                               trap: its damage(o.amount) with death check; funny: nothing */ },
  onDone: r => { /* what the game did at that moment before: the next scene */ }
});
```
4. **Open**: replace the move-on with `doors.open()`; the move-on runs from `onDone`. Every path that moved on (key, tap, autopilot) reaches `open()` once.
5. **Pause and input**: top of the fixed step, before world and autopilot: `if (doors.busy()) { doors.update(<step ms>); return; }`, else `doors.update(<step ms>)` at the end. First in keydown: `if (doors.key(e)) { e.preventDefault(); return; }`; first in pointerdown: `if (doors.tap(x, y)) return;` (native px). Polled input: `doors.key('left'|'right'|'confirm')` on key-down edges.
6. **Autoplay**: with `autoplay: true` the module picks ({{autoPick}}); the game's autopilot presses nothing while `doors.busy()`.
7. **Draw**: `doors.draw(ctx)` last, HUD transform, outside shake; hide the game's own scene-change banner while busy.
8. **Reset**: `doors.clear()` at new game / title.

**Autoplay must still end** (maybe differently, never stalled).

**Self-check without a browser**
- Module byte-identical, loaded first; `doors` exists before the first step.
- `open(` replaces the move-on at that moment; the move-on runs only in `onDone`.
- `update(` every fixed step, also while busy (freeze loop too).
- `onOutcome` calls the game's own functions.
- Walk one opening: `open()` -> doors rise -> Z -> door swings open -> `onOutcome` -> wrong: boarded, pick again -> right: banner -> fade -> `onDone` -> next scene.

**Acceptance checks**
1. {{when}}: the world pauses, doors rise in a lantern-lit hall; arrows move, Z or a tap opens one.
2. HP / gold change by the outcome's `amount`; a wrong door is boarded up, another can be picked; the right door continues to the next scene.
3. After 3 s without input a hand points at a door.
4. `?t=<ms>&freeze=1` is deterministic; `?auto=1` still ends with no console errors.
