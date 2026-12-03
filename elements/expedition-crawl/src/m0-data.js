/* GameDNA A-25 expedition-crawl (module v1.0.0) - Gothic expedition crawl: a party of four walks right through candle-lit corridors
 * and rooms of a small room graph (choose a path, scout, retreat), meets ambushes, traps and curios, and fights in place: a side-view
 * turn battle in speed order with rank-limited skills. Supplies (torches, food, keys) are bought before leaving; hunger when food runs out.
 *
 * Plain script, no imports, one global: GameDNA_ExpeditionCrawl. Needs the A-24 rank-positions module (GameDNA_RankPositions) loaded
 * first: every "may this unit use this skill from its rank, whom may it hit, where does everyone stand" question goes through it.
 * Classes, skills, enemies, encounter packs, curios, traps and room / corridor events are plain data (CONTENT below); checkContent()
 * validates them and simulate() runs the built-in autoplayer headless (no DOM), so content made by anyone can be checked in CI.
 * ASCII only. API: module/README.md. */
(function (root) {
  'use strict';
  var VERSION = '1.0.0';

  /* ======================= 0. Content (data) =======================
   * Ranks are 1..4, rank 1 at the front (nearest the foe). A skill: from = ranks its user may stand in; hits = enemy ranks it may
   * target (or ally ranks with ally: true; self: true = no target); multi = every unit in those ranks; dmg / heal [min, max];
   * acc (hit chance before the target's dodge), crit (% added), stun (% chance), push / pull (target moves n ranks back / forward),
   * move (the user moves: -n forward, +n back), guard (rounds of half damage), anim (cutout motion: attack | slash | cast | guard | cheer).
   * Enemy skills add w (AI weight). */
  var SKILLS = {
    // Warden (mace and buckler)
    smite:    { name: 'Smite', icon: 'mace', from: [1, 2], hits: [1, 2], dmg: [6, 10], acc: 88, crit: 4, anim: 'attack' },
    bash:     { name: 'Shield Bash', icon: 'shield', from: [1], hits: [1], dmg: [3, 5], acc: 92, stun: 70, push: 1, anim: 'slash' },
    bulwark:  { name: 'Bulwark', icon: 'guard', from: [1, 2, 3], self: true, guard: 1, anim: 'guard' },
    rally:    { name: 'Rally', icon: 'rally', from: [2, 3, 4], ally: true, hits: [1, 2, 3, 4], multi: true, heal: [2, 4], move: -1, anim: 'cheer' },
    // Duelist (sword)
    cut:      { name: 'Cutting Edge', icon: 'sword', from: [1, 2], hits: [1, 2], dmg: [5, 9], acc: 90, crit: 9, anim: 'slash' },
    lunge:    { name: 'Lunge', icon: 'lunge', from: [3, 4], hits: [1, 2], dmg: [7, 11], acc: 85, crit: 6, move: -2, anim: 'slash' },
    feint:    { name: 'Feint', icon: 'feint', from: [1, 2, 3], hits: [1, 2, 3], dmg: [2, 4], acc: 95, pull: 1, anim: 'slash' },
    fallback: { name: 'Fall Back', icon: 'retreat', from: [1, 2], hits: [1], dmg: [3, 6], acc: 90, move: 1, anim: 'slash' },
    // Lancer (spear)
    thrust:   { name: 'Long Thrust', icon: 'spear', from: [2, 3], hits: [1, 2], dmg: [6, 10], acc: 88, crit: 5, anim: 'attack' },
    sweep:    { name: 'Sweep', icon: 'sweep', from: [1, 2], hits: [1, 2], multi: true, dmg: [3, 6], acc: 85, anim: 'attack' },
    hook:     { name: 'Gaff Hook', icon: 'hook', from: [2, 3, 4], hits: [2, 3, 4], dmg: [3, 5], acc: 90, pull: 2, anim: 'attack' },
    pin:      { name: 'Pinning Strike', icon: 'pin', from: [2, 3, 4], hits: [3, 4], dmg: [4, 7], acc: 86, stun: 40, anim: 'attack' },
    // Hexbinder (staff)
    emberhex: { name: 'Ember Hex', icon: 'ember', from: [3, 4], hits: [2, 3, 4], dmg: [6, 10], acc: 90, crit: 6, anim: 'cast' },
    chill:    { name: 'Grave Chill', icon: 'chill', from: [2, 3, 4], hits: [3, 4], multi: true, dmg: [3, 6], acc: 88, anim: 'cast' },
    mend:     { name: 'Mend', icon: 'mend', from: [2, 3, 4], ally: true, hits: [1, 2, 3, 4], heal: [6, 9], anim: 'cast' },
    jab:      { name: 'Staff Jab', icon: 'staff', from: [1, 2], hits: [1], dmg: [2, 5], acc: 90, move: 1, anim: 'attack' },
    // enemies
    rustcut:  { name: 'Bone Arrow', from: [1, 2, 3], hits: [1, 2, 3], dmg: [4, 9], acc: 85, crit: 4, w: 3, anim: 'attack' },
    shove:    { name: 'Bow Bash', from: [1], hits: [1], dmg: [1, 3], acc: 90, push: 1, w: 1, anim: 'attack' },
    bite:     { name: 'Grave Bite', from: [1, 2, 3], hits: [1, 2], dmg: [4, 8], acc: 88, crit: 8, w: 3, anim: 'attack' },
    drag:     { name: 'Drag Down', from: [1, 2], hits: [2, 3], dmg: [2, 3], acc: 85, pull: 1, w: 1, anim: 'attack' },
    hexbolt:  { name: 'Ash Bolt', from: [2, 3, 4], hits: [1, 2, 3, 4], dmg: [4, 8], acc: 85, w: 3, anim: 'cast' },
    unction:  { name: 'Dark Unction', from: [2, 3, 4], ally: true, hits: [1, 2, 3, 4], heal: [4, 6], w: 1, anim: 'cast' },
    spit:     { name: 'Cinder Spit', from: [2, 3, 4], hits: [3, 4], dmg: [3, 7], acc: 88, w: 3, anim: 'cast' },
    scratch:  { name: 'Scratch', from: [1, 2], hits: [1], dmg: [2, 5], acc: 92, w: 2, anim: 'attack' },
    wail:     { name: 'Cold Wail', from: [1, 2, 3, 4], hits: [1, 2, 3, 4], dmg: [3, 6], acc: 85, stun: 25, w: 2, anim: 'cast' },
    toll:     { name: 'Ground Slam', from: [1, 2], hits: [1, 2, 3, 4], multi: true, dmg: [3, 6], acc: 85, w: 2, anim: 'cast' },
    scourge:  { name: 'Crushing Fist', from: [1], hits: [1, 2], dmg: [8, 14], acc: 88, crit: 6, w: 3, anim: 'attack' }
  };
  // Heroes. art = L-10 cut-out character id; h = drawn height in world px; hp, spd (turn order), dodge, prot (damage taken x (1 - prot)), crit %.
  var CLASSES = {
    warden:    { name: 'Warden', art: 'warden', h: 176, hp: 36, spd: 2, dodge: 5, prot: 0.2, crit: 3, skills: ['smite', 'bash', 'bulwark', 'rally'], blurb: 'Mace and buckler. Holds the front.' },
    duelist:   { name: 'Duelist', art: 'sword', h: 172, hp: 28, spd: 5, dodge: 14, prot: 0.05, crit: 6, skills: ['cut', 'lunge', 'feint', 'fallback'], blurb: 'Fast blade. Lunges in from the back.' },
    lancer:    { name: 'Lancer', art: 'spear', h: 178, hp: 30, spd: 4, dodge: 8, prot: 0.1, crit: 4, skills: ['thrust', 'sweep', 'hook', 'pin'], blurb: 'Long reach from the second rank.' },
    hexbinder: { name: 'Hexbinder', art: 'mage', h: 168, hp: 24, spd: 3, dodge: 8, prot: 0, crit: 5, skills: ['emberhex', 'chill', 'mend', 'jab'], blurb: 'Hexes the back ranks and mends wounds.' }
  };
  var PARTY = [{ cls: 'warden', name: 'Brannoc' }, { cls: 'duelist', name: 'Isolde' }, { cls: 'lancer', name: 'Corvin' }, { cls: 'hexbinder', name: 'Maelis' }];
  // Enemies. art = sprite id (painted, drawn facing left in battle); h = drawn height; hover = floats (px).
  var ENEMIES = {
    bones:   { name: 'Bone Archer', art: 'skeleton', h: 176, hp: 15, spd: 3, dodge: 5, prot: 0.25, skills: ['rustcut', 'shove'], gold: 30 },
    hound:   { name: 'Crypt Hound', art: 'wolf', h: 100, hp: 13, spd: 6, dodge: 14, prot: 0, skills: ['bite', 'drag'], gold: 20 },
    cultist: { name: 'Ash Cultist', art: 'cultist', h: 176, hp: 14, spd: 4, dodge: 8, prot: 0.05, skills: ['hexbolt', 'unction'], gold: 40 },
    imp:     { name: 'Cinder Imp', art: 'imp', h: 112, hp: 10, spd: 7, dodge: 18, prot: 0, skills: ['spit', 'scratch'], gold: 25 },
    wisp:    { name: 'Grave Wisp', art: 'wisp', h: 92, hover: 64, hp: 9, spd: 5, dodge: 22, prot: 0, skills: ['wail'], gold: 25 },
    colossus:{ name: 'The Stone Colossus', art: 'golem', h: 236, tint: 'colossus', hp: 104, spd: 3, dodge: 6, prot: 0.2, skills: ['toll', 'scourge'], gold: 400, boss: true }
  };
  // Encounter packs (rank 1 first) by tier; the boss pack is fought in the last room.
  var PACKS = {
    1: [['bones', 'bones'], ['hound', 'hound', 'cultist'], ['bones', 'imp'], ['bones', 'cultist'], ['hound', 'wisp']],
    2: [['bones', 'hound', 'cultist', 'imp'], ['bones', 'bones', 'wisp'], ['hound', 'bones', 'cultist', 'cultist'], ['bones', 'imp', 'wisp']],
    boss: [['colossus', 'cultist', 'wisp']]
  };
  // Curios: things to search. needs = a supply spent to open it; loot = {gold: [a, b], food: [a, b], torch: [a, b], relic: chance};
  // ambush = chance that searching wakes a tier-1 pack.
  var CURIOS = {
    reliquary:   { name: 'Locked Supply Cache', look: 'crates', needs: 'key', loot: { gold: [150, 260], relic: 0.6 } },
    satchel:     { name: 'Glimmering Seam', look: 'crystal', loot: { gold: [40, 90], torch: [0, 1] } },
    larder:      { name: 'Cold Campsite', look: 'campfire', loot: { food: [1, 2], gold: [10, 30] } },
    candelabra:  { name: 'Wayside Lantern', look: 'lamp', loot: { torch: [1, 2] } },
    sarcophagus: { name: 'Grave Cairn', look: 'stone', loot: { gold: [90, 160], relic: 0.25 }, ambush: 0.35 }
  };
  // Traps: dmg to the front rank (or every hero with all: true); disarm = the front hero's chance (+ scouted bonus).
  var TRAPS = {
    spikes: { name: 'Tripwire', look: 'spikes', dmg: [5, 8], disarm: 0.62 },
    censer: { name: 'Gas Vent', look: 'censer', dmg: [2, 4], all: true, disarm: 0.55 }
  };
  // Room and corridor-segment events: weighted tables by depth tier. kind: battle (pack tier) | curio (id) | trap (id) | none.
  var EVENTS = {
    room: [{ kind: 'battle', tier: 1, w: 40 }, { kind: 'curio', curio: 'reliquary', w: 14 }, { kind: 'curio', curio: 'sarcophagus', w: 10 }, { kind: 'curio', curio: 'larder', w: 8 }, { kind: 'none', w: 28 }],
    room2: [{ kind: 'battle', tier: 2, w: 46 }, { kind: 'curio', curio: 'reliquary', w: 16 }, { kind: 'curio', curio: 'sarcophagus', w: 10 }, { kind: 'none', w: 28 }],
    corridor: [{ kind: 'none', w: 44 }, { kind: 'battle', tier: 1, w: 22 }, { kind: 'trap', trap: 'spikes', w: 10 }, { kind: 'trap', trap: 'censer', w: 6 },
      { kind: 'curio', curio: 'satchel', w: 10 }, { kind: 'curio', curio: 'candelabra', w: 8 }, { kind: 'curio', curio: 'larder', w: 6 }],
    corridor2: [{ kind: 'none', w: 40 }, { kind: 'battle', tier: 2, w: 24 }, { kind: 'trap', trap: 'spikes', w: 10 }, { kind: 'trap', trap: 'censer', w: 8 },
      { kind: 'curio', curio: 'satchel', w: 10 }, { kind: 'curio', curio: 'candelabra', w: 8 }, { kind: 'curio', curio: 'larder', w: 6 }]
  };
  // The dungeon: a grid of rooms (columns 0..cols-1; the entrance in column 0, the boss room in the last), corridors of segMin..segMax
  // segments between neighbouring columns. tier2From = first column whose rooms and corridors use the tier-2 tables.
  var DUNGEON = { name: 'The Sunken Abbey', cols: 5, rows: 3, segMin: 2, segMax: 3, tier2From: 3, extraLinks: 0.35, start: 'Gatehouse', boss: 'Sunken Nave',
    rooms: ['Ossuary', 'Chapter House', 'Scriptorium', 'Cloister', 'Undercroft', 'Refectory', 'Charnel Crypt', 'Reliquary Hall', 'Sacristy', 'Drowned Nave', 'Bone Chapel', 'Lantern Hall'] };
  // Supplies: bought in town before leaving.
  var SHOP = { gold: 500, items: { torch: { name: 'Torch', price: 30, max: 12 }, food: { name: 'Food', price: 40, max: 8 }, key: { name: 'Key', price: 90, max: 3 } },
    kit: { torch: 6, food: 4, key: 1 } };
  var DEFAULTS = {
    walkSpeed: 190,        // world px / s
    lightStart: 100,       // 0..100
    lightPerSeg: 9,        // light lost per corridor segment walked (either way)
    torchLight: 32,        // light per torch
    autoTorchBelow: 38,    // the autoplayer lights a torch below this
    mealEvery: 7,          // corridor segments walked between meals (one food each)
    starve: 0.15,          // fraction of max HP each hero loses at a meal with no food
    surprise: 0.22,        // ambush surprise chance at full light ...
    surpriseDark: 0.6,     // ... and at zero light (linear between)
    scout: 0.65,           // chance a room's Scout reveals the next corridors
    flee: 0.7,             // chance to flee a battle
    corpses: 'on',         // fallen enemies leave a corpse that holds their rank
    actMs: 880,            // one action's animation
    autoPickMs: 620,       // the autoplayer shows its pick (skill, reach, target) this long before acting
    speed: 1,              // display speed of battle animations (the result never depends on it)
    numbers: 'on',         // built-in hit numbers ('off' when an addon draws its own)
    touch: false,          // hints for touch screens instead of keys
    light: 'on'            // the built-in torchlight ('off' when an addon owns light: no drain, no darkness, no light modifiers)
  };
  var SEG = 600, ROOM_W = 1300, SP = 118, SPB = 132, GAP = 92;    // world layout: corridor segment, room width, rank spacing, half gap between sides
