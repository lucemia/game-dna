// Basket hint for B-17 hex-territory-war: how to wire the module into an UNKNOWN game, by role, and the starter's extension points.
// Never name a host's functions here. {{key}} = parameter value chosen for this combo.
// (Coordinator: copy to tools/basket/hex-territory-war.mjs.)
export default {
  stage: 'systems',
  does: 'Adds a turn-based territory war on a seeded hex archipelago: 2-4 fictional islands with terrain, rivers and lakes split into 24-60 regions joined by land borders and sea routes, shared by 3-6 factions; frontline reinforcement each turn, attacks on adjacent enemy regions fought in rounds with a terrain defender edge, computer factions in a fixed order (best odds first), conquest / elimination / turn limit. The rules resolve at once into an event stream that the screen plays back (attack arcs, counts ticking down, +N pills, capture flash, turn banner); pan, zoom, pinch, a phone layout and its own UI.',
  params: {
    factions: 'create `params.factions` (3-6)', edge: 'create `params.edge`', reinfMin: 'create `params.reinfMin`', reinfDiv: 'create `params.reinfDiv`',
    aiAttacks: 'create `params.aiAttacks`', turns: 'create `params.turns` (turn limit)', islands: 'create `params.islands` (0 = by seed)', land: 'create `params.land`',
    regions: 'create `params.regions` (0 = land / 14)', speed: 'create `params.speed` (playback)', labels: 'create `params.labels`', follow: 'create `params.follow`'
  },
  steps: [
    ['Where the strategy mode starts',
      '`war = GameDNA_HexTerritoryWar.create({view: {x: 0, y: 0, w, h} (your logical canvas; best when logical px = CSS px), seed, params: {factions: {{factions}}, edge: {{edge}}, reinfMin: {{reinfMin}}, reinfDiv: {{reinfDiv}}, aiAttacks: {{aiAttacks}}, turns: {{turns}}, islands: {{islands}}, land: {{land}}, regions: {{regions}}, speed: {{speed}}, labels: \'{{labels}}\', follow: \'{{follow}}\'}, auto: <your autoplay flag>, onHit: ev => <your hit feedback at ev.x, ev.y>, onEnd: (result, info) => <your win / lose code, once>})`, then `war.start({seed})`.'],
    ['Your fixed step (every loop that steps the game, fast-forwards included)',
      '`war.update(stepMs)` once per step while the mode runs, `0` only while your game is paused; never behind a menu or animation check.'],
    ['Where the mode is drawn',
      '`war.drawScene(ctx)`, then your effects, then `war.drawUI(ctx)`; your own top UI after it.'],
    ['Your input while the mode runs',
      'Keys -> `war.key(\'left\' | \'right\' | \'up\' | \'down\' | \'ok\' | \'back\' | \'end\' | \'skip\' | \'zoomin\' | \'zoomout\')`; pointer down / move / up / cancel -> `war.pointer(type, x, y, pointerId)` in logical px; wheel -> `war.wheel(deltaY, x, y)`; your autoplay -> `war.setAuto(true)`; window resize -> `war.setView({x, y, w, h})`.'],
    ['Where the mode ends',
      'In `onEnd(result, info)` (`\'win\'` | `\'lose\'`, `info.reason`): run your existing win / lose code exactly once.']
  ],
  gotchas: [
    'A tap selects the wrong region -> pass logical px (canvas css px scaled to your logical size) and a pointer id per finger.',
    'A different war at another window size -> never derive the seed from the view; resize with `war.setView`.',
    'A `?t=` still differs from live play -> nothing may animate from a wall clock; only `war.update` moves time (camera included).',
    'Rules and screen disagree -> your code wrote troops or owners; change them only through `attack()` / `endTurn()` and content data.',
    'Panels too big on a tiny pixel canvas -> pass `params.ui: 0.75`; too small on a phone -> make logical px equal CSS px.'
  ],
  checks: [
    'Tapping your region (2+ troops) pulses its red neighbours; tapping one flies an arc, counts tick down round by round, then "Captured" or "Held".',
    'End turn: every computer faction shows a banner and +N pills, then attacks; Skip shows the rest at once.',
    'Your autoplay plays the war to a result card with no console errors.'
  ],
  selfcheck: [
    'Trace one war: start -> update each step -> pointer tap from / to -> onHit per round -> End turn -> onEnd once -> your next screen.',
    'Walk one battle round: 4 attackers against 3 defenders on plains, edge {{edge}}: the defender loses this round with chance 4 / (4 + 3 x {{edge}}).',
    'Walk one reinforcement: 10 regions held -> max({{reinfMin}}, ceil(10 / {{reinfDiv}})) troops onto the frontline.'
  ],
  // Starter basket (FORMAT v1.2): the documented extension points of starter/index.html (see starter/README.md).
  starter: {
    name: 'The Tidebreak Isles',
    modules: 'in the ADDONS SLOT `<script>` (pasted unchanged) or as `<script src>` tags right above it',
    register: 'push it onto `GAME.addons` in the ADDONS SLOT `<script>` of `index.html` (it runs before the game boots, so addons see the title map, the first war and every `?t=` frame) (hooks: `onHit(ev, game)`, `onKey(key, game)`, `update(game, info)`, `draw(g, layer, game)`, `drawUI(g, game)`, `onEvent(ev, game)` (rules time), `onShow(ev, game)` / `onShown(ev, game)` (display time), `onTurn`, `onWarStart(game)`, `onWarEnd(result, info, game)`, `onScene`, `onNewGame`). New houses and terrains go in the same slot through `GAME.addFaction({id, name, color, crest})` and `GAME.addTerrain(id, def)`; a playback add-on registers with `GAME.setPlayback({duration(ev, baseMs), paused()})`. **Positions:** an addon that places anything on a region must use the live `GAME.anchor(\'r12\')` (the troop pill, it follows pan and zoom) and avoid `GAME.unitRects()` and `GAME.uiRects()`, staying inside `GAME.fieldRect()`',
    hit: '`onHit(ev, game)` runs each battle round as it is shown: `ev = {kind: \'round\', target (\'r12\', the region that lost a troop), side (\'atk\' | \'def\'), amount (1), hpBefore, hpAfter, from, to, attacker (faction index), round, x, y (the pill centre, logical px), seq}`. Read-only. Several rounds land each second: merge numbers per region. Feedback helpers: `GAME.shake(px, frames)`, `GAME.flash(color, frames, alpha)`, `GAME.hitStopMs(ms)` (pauses the playback)',
    draw: '`draw(g, layer, game)` with `layer === \'fx\'`: the logical context (logical px = CSS px, already scaled to the backing store), during a war, inside the shake, after the map, borders, sea routes, arcs, pills and names, before the panels and the banner',
    rects: '`GAME.uiRects()` (the faction panel or the phone\'s top strip and bottom bar, the region card, the terrain legend, help line, End turn / Skip / zoom buttons, the banner, toast and result card while shown; logical px) and `GAME.unitRects()` (every region\'s troop pill, with `id` \'r12\')',
    field: '`GAME.fieldRect()` (the map area: left of the side panel on wide screens, between the top strip and bottom bar on phones; it changes with the window, read it, never hard-code it)',
    anchor: '`GAME.anchor(\'r12\')` -> `{x, y, cy, left, top, w, h, footY, visible, owner, troops}` where the region\'s troop pill is drawn now; regions are `GAME.C.map().regions` (ids `r0`..`rN`)',
    clock: '`update(game, info)` runs every frame of every scene; `info.dt` is 16.67 ms, or 0 while frozen (`GAME.pause(true)`, hit-stop). The war only moves inside `GAME.C.update`',
    reset: '`onWarStart(game)`',
    builtins: { numbers: 'the module draws no damage numbers (only the troop pills tick down and "Captured" / "Held" tags), nothing to turn off' },
    keep: '`?auto=1`, `?t=<ms>&freeze=1`, `?seed=`, `?turns=` and the other rule overrides, keys arrows / Z / X / E / Space / + / - / 0 / P, tap, drag, wheel and two-finger pinch, the Autoplay button, `GAME.held`',
    traceFrom: 'the hit site (`onHit` of an autoplay war: an attack across a sea route, a battle on hills, a capture)',
    autoCheck: '`?auto=1` still plays the war to the result card (seed 7: the turn limit, about 240 s)'
  },
  offers: {
    'hit-site': 'Every battle round goes through `onHit(ev)` as it is shown: `{target (\'r12\'), side, amount, hpBefore, hpAfter, from, to, attacker, round, x, y}`.',
    'freeze': '`war.update(0)` (or not calling it) freezes the playback, the camera glide and the computer turns; it only delays them.',
    'ui-rects': '`war.uiRects()` lists the panels, buttons, banner, toast and result card; `war.fieldRect()` is the map area.',
    'anchor': '`war.anchor(\'r12\')` -> `{x, y, top, left, w, h, footY, visible}` where the region\'s troop pill is drawn now; `war.unitRects()` = every pill with its id.',
    'battle-start': 'A war starts at `war.start({seed})`; each attack shows as an `attack` event (`onShow`).'
  }
};
