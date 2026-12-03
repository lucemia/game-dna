// Basket hint for P-03 pick-door: how to wire the module into an UNKNOWN game, by role.
// (The coordinator copies this file to tools/basket/pick-door.mjs.)
// The module never changes the game's numbers: it shows the doors and reports each outcome; the game applies it.
export default {
  stage: 'systems',
  lead: 'Show the doors exactly: {{when}}.',
  does: 'A playable ad hook between two scenes: `open()` pauses the world and raises a lantern-lit stone hall with two or three doors; each hides an outcome from plain data (a reward: chest of gold, tonic, gem, the way out; a trap: spikes, flame jet, falling rocks; a funny fail: boxing glove, bucket of water, broom closet). One tap or arrows + Z opens a door; the outcome plays out and the game applies it with its OWN heal, gold and damage functions in `onOutcome(outcome, info)`. A wrong door is boarded up and the player picks again; the right door ends the choice and `onDone(result)` runs the game\'s old move-on. After 3 s without input a hand points at a door; with `autoplay: true` the module fails once in a funny way, then picks the right door.',
  params: {
    when: 'when the doors show (shown at the top)',
    sets: 'door sets: `built-in` = omit `sets`; else the game\'s own sets as data (README "Door set data")',
    seed: 'create `params.seed`', retry: 'create `params.retry`', shuffle: 'create `params.shuffle`',
    autoPick: 'create `params.autoPick`', look: 'create `params.look` (auto = pixel below 300 px tall)', dim: 'create `params.dim`'
  },
  steps: [
    ['Once, after the screen size and HUD layout exist (one instance for the whole run)',
      '`doors = GameDNA_PickDoor.create({view: {w: <native width>, h: <native height>}, /* sets: <the game\'s own door sets> only when the sets are not built-in ({{sets}}) */ params: {seed: {{seed}}, retry: \'{{retry}}\', shuffle: \'{{shuffle}}\', autoPick: \'{{autoPick}}\', look: \'{{look}}\', dim: {{dim}}, autoplay: <the game\'s autoplay flag>}, uiRects: () => [<HUD bars, native px>], avoid: () => [<hero box>], onOutcome: (o, info) => { <reward with o.stat \'hp\': the game\'s heal(o.amount); \'gold\': its gold / score add; trap: its damage(o.amount) with its death check; funny: a flinch or nothing> }, onDone: r => { <exactly what the game did at that moment before: the next scene> }})`.'],
    ['The ONE place where the game moves on to the next stage ({{when}}). Grep every path that reaches it (key, tap, autopilot)',
      'Replace the move-on with `doors.open()` (an id or a set object picks the set; nothing = the next set in turn); the old move-on code goes into `onDone`. Hide the game\'s own "next scene" banner while `doors.busy()`.'],
    ['Top of your fixed update step (the one the animation loop, the `?t=&freeze=1` fast-forward and autoplay all call), before the world and the autopilot',
      '`if (doors.busy()) { doors.update(<step ms>); return; }` (keep reading / clearing the game\'s own buffered taps first); when not busy, `doors.update(<step ms>)` once per step. Never clear held movement keys.'],
    ['Key handler; pointer handler',
      'First line of keydown: `if (doors.key(e)) { e.preventDefault(); return; }` (false for every key when nothing is open). Games that poll an input object: `doors.key(\'left\' | \'right\' | \'confirm\')` on key-down edges inside the step. First line of pointerdown: `if (doors.tap(x, y)) return;` with x, y in native canvas px.'],
    ['Your draw pass', '`doors.draw(ctx)` last, after the HUD, under the HUD\'s canvas transform, outside any shake translate.'],
    ['New game / restart / title', '`doors.clear()`.']
  ],
  gotchas: [
    'The game moves on while the doors are open -> the old move-on still runs next to `open()`; it belongs in `onDone` only.',
    'HP or gold never change -> `onOutcome` is empty or writes a copy; call the game\'s own heal / gold / damage functions with `o.amount`.',
    'A trap ends a healthy run -> trap amounts too big for this game\'s HP; keep them small, and keep the game\'s death check in the damage path.',
    'The hall stops mid-swing or `?auto=1` stalls -> `update()` is skipped while busy, or the autopilot waits for the scene change; call `update` every step and pass `autoplay`.',
    'The hero walks behind the hall -> `key()` / `tap()` are not first in the handlers, or the busy gate sits after the world update.',
    'The hall covers the HUD -> return the HUD bars from `uiRects()` in native px.'
  ],
  checks: [
    'At these moments ({{when}}): the world pauses, two or three doors rise in a lantern-lit hall; arrows move the glow, Z or a tap opens a door.',
    'The outcome plays out and the game\'s own HP / gold change by its amount; a wrong door is boarded up and another can be picked; the right door goes on to the next scene. After 3 s without input a hand points at a door.',
    '`?t=<ms>&freeze=1` gives the same frame every time; `?auto=1` still ends (maybe differently, never stalled), no console errors.'
  ],
  selfcheck: [
    'Grep `open(`: it replaces the move-on at each of these moments ({{when}}) on every path; the move-on runs only from `onDone`. Grep `create(`: once.',
    'Grep `update(`: every fixed step including while busy; the freeze loop calls that step; the busy gate sits before the autopilot.',
    'Walk one opening: `open()` -> doors rise 0.4 s -> Z -> door opens 0.7 s -> `onOutcome` -> wrong: boarded 0.5 s, pick again -> right: WELL PICKED! 1 s -> fade 0.4 s -> `onDone` -> the next scene.'
  ],
  offers: {
    'ui-rects': { title: 'door hall', text: '`doors.layout()` gives the hall and door rects while it is open; other overlays should wait while `doors.busy()`.' },
    'events': { title: 'outcome events', text: '`onOutcome(o, info)` (reward, trap, funny with its amount) and `onDone(result)` (right door, tries): put toasts, damage numbers or an ad end card next to the game\'s own code there.' }
  },
  wants: {
    'ui-rects': { title: 'UI rects', text: 'Return them from `uiRects()` so the hall stays clear of them.', check: 'The hall never covers the HUD.' },
    'battle-start': { title: 'reset', text: 'Call `doors.clear()` at a new game, not at every scene change.' }
  }
};
