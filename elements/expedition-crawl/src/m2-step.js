
  /* ======================= 4. The expedition instance ======================= */
  var STEP = 1000 / 60;
  function create(options) {
    options = options || {};
    var C = mergeContent(options.content), P = {}, k;
    for (k in DEFAULTS) P[k] = DEFAULTS[k];
    if (options.params) for (k in options.params) if (options.params[k] != null) P[k] = typeof DEFAULTS[k] === 'number' ? num(options.params[k], DEFAULTS[k]) : options.params[k];
    var hooks = options.hooks || {};
    var stats = { cbErrors: 0, drawErrors: 0, actions: 0, illegal: 0 };
    var S = null, events = [], art = null;
    function call(name, a, b, c) { var f = hooks[name] || options[name]; if (typeof f !== 'function') return undefined; try { return f(a, b, c); } catch (e) { stats.cbErrors++; if (root.console && stats.cbErrors < 5) console.error('expedition-crawl hook ' + name + ':', e); return undefined; } }
    function emit(ev) { ev.t = S ? Math.round(S.t) : 0; events.push(ev); if (events.length > 400) events.shift(); call('onEvent', ev); }
    function say(text, kind, ms) { S.banner = { text: text, kind: kind || 'info', t: 0, dur: ms || 1800, id: (S.bannerId = (S.bannerId || 0) + 1) }; }
    function logLine(text) { S.log.push({ text: text, t: S.t }); if (S.log.length > 6) S.log.shift(); }

    /* ---------- start ---------- */
    function start(o) {
      o = o || {};
      var seed = (o.seed == null ? options.seed : o.seed) >>> 0 || 7, rng = mulberry(seed * 2654435761 + 17);
      pops = []; actors = {};
      S = { seed: seed, rng: rng, t: 0, frame: 0, mode: 'room', result: null, log: [], banner: null, prompt: null, battle: null, auto: !!(o.auto != null ? o.auto : options.auto),
        dg: buildDungeon(C, rng), heroes: [], supplies: { torch: 0, food: 0, key: 0 }, gold: 0, relics: 0, loot: 0, light: P.light === 'off' ? 100 : P.lightStart,
        mealAcc: 0, segsWalked: 0, held: { left: false, right: false }, px: 0, vx: 0, face: 1, run: 0, strip: null, room: null, cam: 0, flee: null, fx: [],
        stats: { battles: 0, won: 0, fled: 0, kills: 0, traps: 0, disarmed: 0, curios: 0, torches: 0, meals: 0, starved: 0, surprised: 0, scouts: 0, steps: 0, heroDeaths: 0, actions: 0 } };
      var sup = o.supplies || C.shop.kit; S.supplies = { torch: sup.torch | 0, food: sup.food | 0, key: sup.key | 0 };
      S.gold = o.gold == null ? 0 : o.gold;
      var party = o.party || C.party;
      party.forEach(function (p, i) { var cl = C.classes[p.cls]; if (!cl) { emit({ kind: 'badClass', cls: p.cls }); return; }
        S.heroes.push({ id: 'h' + i, side: 'a', key: p.cls, name: p.name || cl.name, cls: cl.name, hp: cl.hp, max: cl.hp, spd: cl.spd, dodge: cl.dodge, prot: cl.prot, crit: cl.crit || 0,
          skills: cl.skills.slice(), art: cl.art, h: cl.h || 172, alive: true, rank: 0, x: 0, tx: 0, face: 1, stun: 0, guard: 0, act: null, hurt: 0, flash: 0, dead: 0 }); });
      S.heroes.forEach(function (h, i) { h.rank = i + 1; });
      enterRoom(S.dg.start, true);
      S.px = ROOM_W * 0.5 + 1.5 * SP; placeHeroes(true);
      S.cam = camTarget();
      emit({ kind: 'start', seed: seed, rooms: S.dg.rooms.length, edges: S.dg.edges.length, party: S.heroes.map(function (h) { return h.key; }) });
      say(S.dg.name, 'title', 2400);
      openChoose();
      return api;
    }
    function heroAt(rank) { for (var i = 0; i < S.heroes.length; i++) if (S.heroes[i].alive && S.heroes[i].rank === rank) return S.heroes[i]; return null; }
    function living() { return S.heroes.filter(function (h) { return h.alive; }); }
    function placeHeroes(snap) { S.heroes.forEach(function (h) { if (!h.alive) return; h.tx = S.px - (h.rank - 1) * SP; if (snap) h.x = h.tx; }); }

    /* ---------- the strip: [current room][corridor][next room] in world x ---------- */
    function buildStrip(edgeId) {
      var e = edgeId ? edgeById(edgeId) : null, n = e ? e.segs.length : 0, flip = e ? e.b === S.room : false;
      S.strip = { left: S.room, edge: e ? e.id : null, right: e ? (flip ? e.a : e.b) : null, flip: flip, n: n, len: ROOM_W * (e ? 2 : 1) + n * SEG };
    }
    function edgeById(id) { for (var i = 0; i < S.dg.edges.length; i++) if (S.dg.edges[i].id === id) return S.dg.edges[i]; return null; }
    function segAt(i) { var e = edgeById(S.strip.edge); return e ? e.segs[S.strip.flip ? e.segs.length - 1 - i : i] : null; }
    function segX(i) { return ROOM_W + (i + 0.5) * SEG; }
    function rightRoomX() { return ROOM_W + S.strip.n * SEG; }
    function enterRoom(id, first) {
      var r = roomById(S.dg.rooms, id); S.room = id; S.mode = 'room'; r.visited = true;
      buildStrip(null);
      if (!first) emit({ kind: 'room', room: id, ev: r.ev.kind });
    }
    function camTarget() { if (S.battle) return S.battle.bx; return S.px - 1.2 * SP + 140 * S.face; }
    // walking limits: the left wall of the current room, and the right wall of the strip's last room (a closed gate until a path is chosen)
    function minPx() { return 3 * SP + 46; }   // rank 4's back (0.22 h behind its feet) stops just short of the wall face at x = 0
    function maxPx() { return S.strip.edge ? S.strip.len - 96 : ROOM_W - 96; }

    /* ---------- exploration step ---------- */
    function stepExplore(dt) {
      var want = 0;
      if (!S.prompt && !S.flee) { if (S.held.right) want = 1; else if (S.held.left) want = -1; }
      if (S.flee) want = -1.6;
      var v = want * P.walkSpeed, before = S.px;
      S.px = clamp(S.px + v * dt / 1000, minPx(), maxPx());
      var dx = S.px - before; S.vx = dt > 0 ? dx * 1000 / dt : 0;
      if (Math.abs(dx) > 0.01) S.face = dx > 0 ? 1 : -1;
      placeHeroes(true);
      if (Math.abs(dx) > 0) moved(dx);
      // flee run: back into the current room
      if (S.flee && S.px <= ROOM_W * 0.55 + 1.5 * SP) { S.flee = null; S.vx = 0; S.face = 1; openChoose(); return; }
      if (!S.strip.edge) return;
      // corridor events: the front hero reaches a segment's event
      for (var i = 0; i < S.strip.n; i++) {
        var sg = segAt(i), ex = segX(i);
        if (sg.done || dx <= 0) continue;
        if (before < ex - GAP - 30 && S.px >= ex - GAP - 30) { S.px = ex - GAP - 30; placeHeroes(true); triggerSeg(i); return; }
      }
      // arrival in the next room
      var rx = rightRoomX();
      if (dx > 0 && before < rx + 400 && S.px >= rx + 400) { S.px = rx + 400; placeHeroes(true); arrive(); }
    }
    function moved(dx) {
      var inCorr = S.strip.edge && S.px - 1.5 * SP > ROOM_W - 40 && S.px - 1.5 * SP < rightRoomX() + 40, d = Math.abs(dx);
      if (inCorr) {
        if (P.light !== 'off') S.light = clamp(S.light - P.lightPerSeg * d / SEG, 0, 100);
        S.mealAcc += d / SEG; S.segsWalked += d / SEG;
        var e = edgeById(S.strip.edge); if (e) e.walked = true;
        while (S.mealAcc >= P.mealEvery) { S.mealAcc -= P.mealEvery; meal(); }
      }
      call('onStep', { dx: dx, inCorridor: !!inCorr, light: S.light, segs: S.segsWalked }, api);
      if (Math.floor((S.segsWalked + 1e-9) * 4) !== S.stats.steps) { S.stats.steps = Math.floor(S.segsWalked * 4); }
    }
    function meal() {
      if (S.supplies.food > 0) { S.supplies.food--; S.stats.meals++; say('The party eats  (food ' + S.supplies.food + ' left)', 'info', 1600); emit({ kind: 'meal', food: S.supplies.food }); }
      else { S.stats.starved++; say('Starving! No food left', 'bad', 2000); living().forEach(function (h) { var a = Math.max(1, Math.round(h.max * P.starve)); hpChange(h, -Math.min(a, h.hp - 1), 'hunger', null, false); }); emit({ kind: 'starve' }); }
    }
    function useTorch() {
      if (S.supplies.torch <= 0 || S.mode === 'end') return false;
      if (P.light !== 'off' && S.light >= 100) { say('The light is already full', 'info', 1100); return false; }
      S.supplies.torch--; S.stats.torches++;
      if (P.light !== 'off') S.light = clamp(S.light + P.torchLight, 0, 100);
      S.fx.push({ kind: 'torch', t: 0, dur: 700 });
      emit({ kind: 'torch', light: S.light, torches: S.supplies.torch }); logLine('A torch is lit.');
      return true;
    }
    function lightTier() { var l = S.light; return l >= 75 ? 0 : l >= 50 ? 1 : l >= 25 ? 2 : l > 0 ? 3 : 4; }

    function triggerSeg(i) {
      var sg = segAt(i), ev = sg.ev; sg.seen = true;
      if (ev.kind === 'none') { sg.done = true; return; }
      if (ev.kind === 'battle') { startBattle(ev.pack, { where: 'corridor', seg: i, scouted: sg.scouted, ex: segX(i) }); return; }
      if (ev.kind === 'trap') { var tr = C.traps[ev.trap]; if (!tr) { sg.done = true; return; }
        var spotted = sg.scouted || S.rng() < 0.25 + S.light / 200;
        if (spotted) { S.prompt = { kind: 'trap', seg: i, trap: ev.trap, name: tr.name, opts: ['Disarm', 'Walk on'], sel: 0, chance: Math.min(0.95, tr.disarm + (sg.scouted ? 0.2 : 0)) }; emit({ kind: 'trapSpotted', trap: ev.trap }); }
        else springTrap(i, false);
        return; }
      if (ev.kind === 'curio') { var cu = C.curios[ev.curio]; if (!cu) { sg.done = true; return; } S.prompt = { kind: 'curio', seg: i, curio: ev.curio, name: cu.name, opts: [cu.needs ? 'Open (1 ' + cu.needs + ')' : 'Search', 'Leave it'], sel: 0 }; return; }
      sg.done = true;
    }
    function springTrap(i, disarmFail) {
      var sg = segAt(i), tr = C.traps[sg.ev.trap]; sg.done = true; S.stats.traps++;
      say((disarmFail ? 'Disarm failed: ' : 'Trap! ') + tr.name, 'bad', 1800); emit({ kind: 'trap', trap: sg.ev.trap, disarmFail: !!disarmFail });
      var vic = tr.all ? living() : [heroAt(1) || living()[0]];
      vic.forEach(function (h) { if (h) { hpChange(h, -rint(S.rng, tr.dmg[0], tr.dmg[1]), 'trap', null, false); h.hurt = 1; h.flash = 1; } });
      S.fx.push({ kind: 'trap', look: tr.look, x: segX(i), hx: vic.length ? vic.reduce(function (a, h) { return a + (h ? h.x : 0); }, 0) / vic.length : null, t: 0, dur: 1400 });
      checkWipe();
    }
    function resolvePrompt(choice) {
      var pr = S.prompt; if (!pr) return;
      if (pr.kind === 'choose') return chooseOpt(pr.opts[choice]);
      S.prompt = null;
      if (pr.kind === 'trap') {
        if (choice === 0) { if (S.rng() < pr.chance) { segAt(pr.seg).done = true; S.stats.disarmed++; say('Disarmed: ' + pr.name, 'good', 1500); emit({ kind: 'disarm', trap: pr.trap }); S.fx.push({ kind: 'disarm', x: segX(pr.seg), t: 0, dur: 800 }); } else springTrap(pr.seg, true); }
        else springTrap(pr.seg, false);
        return;
      }
      if (pr.kind === 'curio') {
        var target = pr.room ? roomById(S.dg.rooms, pr.room) : segAt(pr.seg);
        if (choice !== 0) { target.done = true; emit({ kind: 'curioLeft', curio: pr.curio }); if (pr.room) openChoose(); return; }
        var cu = C.curios[pr.curio];
        if (cu.needs && S.supplies[cu.needs] <= 0) { S.prompt = pr; say('You need a ' + cu.needs, 'bad', 1400); pr.sel = 1; return; }
        if (cu.needs) S.supplies[cu.needs]--;
        target.done = true; S.stats.curios++;
        loot(cu.loot, cu.name, pr.room ? 'room' : 'curio');
        emit({ kind: 'curio', curio: pr.curio });
        S.fx.push({ kind: 'open', look: cu.look, x: pr.room ? 800 : segX(pr.seg), t: 0, dur: 1000 });
        if (cu.ambush && S.rng() < cu.ambush) { say('Something stirs inside!', 'bad', 1400); startBattle(rollPack(C, 1, S.rng), { where: pr.room ? 'room' : 'corridor', seg: pr.seg, ex: pr.room ? null : segX(pr.seg), fromCurio: true, room: pr.room }); return; }
        if (pr.room) openChoose();
      }
    }
    function loot(L, from, kind) {
      var mult = num(call('modLoot', 1, { from: from, kind: kind, light: S.light, tier: lightTier() }, api), 1), parts = [];
      if (P.light !== 'off') mult *= [1, 1.1, 1.25, 1.4, 1.6][lightTier()];
      if (L.gold) { var g = Math.round(rint(S.rng, L.gold[0], L.gold[1]) * mult); S.gold += g; S.loot += g; parts.push(g + ' gold'); }
      if (L.food) { var f = rint(S.rng, L.food[0], L.food[1]); if (f) { S.supplies.food += f; parts.push(f + ' food'); } }
      if (L.torch) { var tc = rint(S.rng, L.torch[0], L.torch[1]); if (tc) { S.supplies.torch += tc; parts.push(tc + ' torch' + (tc > 1 ? 'es' : '')); } }
      if (L.relic && S.rng() < L.relic) { S.relics++; S.loot += 150; parts.push('a relic'); }
      var txt = parts.length ? parts.join(', ') : 'nothing';
      say(from + ': ' + txt, 'good', 2000); logLine(from + ': ' + txt + '.');
      emit({ kind: 'loot', from: from, what: txt, mult: mult, gold: S.gold });
      call('onLoot', { from: from, what: txt, mult: mult }, api);
    }
    function arrive() {
      var id = S.strip.right, r = roomById(S.dg.rooms, id), shift = ROOM_W + S.strip.n * SEG;
      // the next room becomes the strip's left room (the world shifts; the picture does not move)
      S.px -= shift; S.cam -= shift; S.heroes.forEach(function (h) { h.x -= shift; h.tx -= shift; });
      S.fx.forEach(function (f) { if (f.x != null) f.x -= shift; });
      enterRoom(id, false);
      if (!r.done) {
        if (r.ev.kind === 'battle') { startBattle(r.ev.pack, { where: 'room', room: id, scouted: r.scouted, boss: r.ev.tier === 'boss' }); return; }
        if (r.ev.kind === 'curio') { var cu = C.curios[r.ev.curio]; S.prompt = { kind: 'curio', room: id, curio: r.ev.curio, name: cu.name, opts: [cu.needs ? 'Open (1 ' + cu.needs + ')' : 'Search', 'Leave it'], sel: 0 }; return; }
        r.done = true;
      }
      openChoose();
    }
    function openChoose() {
      if (S.mode === 'end') return;
      var here = S.room, r = roomById(S.dg.rooms, here), opts = [];
      exitsOf(S.dg, here).forEach(function (x) { var to = roomById(S.dg.rooms, x.to); opts.push({ kind: 'path', edge: x.edge, to: x.to, label: pathLabel(r, to) }); });
      if (!r.scoutUsed) opts.push({ kind: 'scout', label: 'Scout ahead' });
      if (here === S.dg.start) opts.push({ kind: 'leave', label: 'Leave the dungeon' });
      S.prompt = { kind: 'choose', opts: opts, sel: 0 };
      S.mode = 'room';
      emit({ kind: 'choose', room: here, exits: opts.length });
    }
    function pathLabel(a, b) {
      var dir = b.c > a.c ? 'East' : 'West', vert = b.r < a.r ? 'north' : b.r > a.r ? 'south' : '';
      var tag = b.id === S.dg.boss ? b.name : b.visited ? b.name + ', ' + (b.done ? 'cleared' : 'visited') : b.scouted ? b.name + ', ' + roomTag(b) : 'unknown room';
      return (vert ? dir + '-' + vert : dir) + ' passage  \u00b7  ' + tag;
    }
    function roomTag(b) { return b.done ? 'cleared' : b.ev.kind === 'battle' ? 'foes' : b.ev.kind === 'curio' ? (C.curios[b.ev.curio] || {}).name || 'a curio' : 'empty'; }
    function chooseOpt(o) {
      if (!o) return;
      if (o.kind === 'scout') {
        var r = roomById(S.dg.rooms, S.room); r.scoutUsed = true; S.stats.scouts++;
        if (S.rng() < P.scout + S.light / 400) {
          exitsOf(S.dg, S.room).forEach(function (x) { var e = edgeById(x.edge); e.segs.forEach(function (s) { s.scouted = true; s.seen = true; }); roomById(S.dg.rooms, x.to).scouted = true; });
          say('Scouting: the passages ahead are revealed', 'good', 1800); emit({ kind: 'scout', ok: true });
        } else { say('Scouting found nothing', 'info', 1500); emit({ kind: 'scout', ok: false }); }
        openChoose(); return;
      }
      if (o.kind === 'leave') { S.prompt = null; endRun('retreat'); return; }
      S.prompt = null; buildStrip(o.edge); S.mode = 'walk';
      emit({ kind: 'path', edge: o.edge, to: o.to });
      say('Hold \u2192 to walk the passage', 'hint', 1600);
    }

    /* ---------- battle ---------- */
    function startBattle(pack, o) {
      var bx = S.px + GAP, b = { id: 'b' + (S.stats.battles + 1), units: {}, foes: [], round: 0, order: [], cur: null, phase: 'intro', timer: 0, where: o.where, seg: o.seg, room: o.room, boss: !!o.boss,
        bx: bx, sel: 0, tsel: 0, surprise: false, picking: false, log: [], ended: null, fromCurio: !!o.fromCurio };
      S.battle = b; S.mode = 'battle'; S.stats.battles++; S.prompt = null; S.met = S.met || {}; pack.forEach(function (k2) { S.met[k2] = 1; });
      pack.forEach(function (key, i) { var d = C.enemies[key]; if (!d) { emit({ kind: 'badEnemy', enemy: key }); return; }
        var u = { id: 'f' + (S.uid = (S.uid || 0) + 1), side: 'b', key: key, name: d.name, hp: d.hp, max: d.hp, spd: d.spd, dodge: d.dodge, prot: d.prot || 0, crit: d.crit || 3,
          skills: d.skills.slice(), art: d.art, h: d.h || 170, hover: d.hover || 0, tint: d.tint || null, boss: !!d.boss, alive: true, corpse: false, rank: i + 1, x: 0, tx: 0, face: -1, stun: 0, guard: 0, act: null, hurt: 0, flash: 0, appear: 0, dead: 0 };
        b.units[u.id] = u; b.foes.push(u); });
      living().forEach(function (h) { b.units[h.id] = h; h.stun = 0; h.guard = 0; });
      b.F = RK.fight(b, P.corpses !== 'off', C.skills);
      var ch = (P.light === 'off' ? P.surprise : P.surprise + (P.surpriseDark - P.surprise) * (1 - S.light / 100));
      ch = num(call('modSurprise', ch, { light: S.light, scouted: !!o.scouted, where: o.where }, api), ch);
      if (o.scouted || o.boss) ch = 0;
      if (S.rng() < ch) { b.surprise = true; S.stats.surprised++; b.F.shuffle('a', S.rng); }
      placeBattle(true); b.foes.forEach(function (u) { u.x = u.tx + 70; });
      emit({ kind: 'battleStart', battle: b.id, pack: pack.slice(), where: o.where, surprise: b.surprise, boss: b.boss });
      say(b.boss ? 'The Stone Colossus' : b.surprise ? 'Ambush! The party is surprised' : o.where === 'corridor' ? 'Ambush!' : 'Foes in the dark', b.boss || b.surprise ? 'bad' : 'warn', 1500);
      call('onBattleStart', b, api);
    }
    function placeBattle(snap) {
      var b = S.battle; if (!b) return;
      // where each unit stands: A-24's place() over our slot points (it glides during push / pull / swap / close-up slides)
      Object.keys(b.units).forEach(function (id) { var u = b.units[id], r = b.F.rankOf(id); if (r) u.rank = r;
        var p = b.F.place(id, function (rr) { return { x: u.side === 'a' ? b.bx - GAP - (rr - 1) * SP : b.bx + GAP + (b.boss ? 44 : 0) + (rr - 1) * (b.boss ? 150 : SPB) + (b.boss && rr > 1 ? 36 : 0), y: 0 }; });
        if (p) { u.tx = p.x; if (snap || b.phase !== 'intro') u.x = p.x; } });
    }
    function unitsAlive(side) { var b = S.battle; return Object.keys(b.units).map(function (id) { return b.units[id]; }).filter(function (u) { return u.side === side && u.alive; }); }
    function buildOrder() {
      var b = S.battle, us = unitsAlive('a').concat(unitsAlive('b'));
      var keyed = us.map(function (u) { return { u: u, v: u.spd + Math.floor(S.rng() * 4) + (b.surprise && b.round === 1 && u.side === 'b' ? 20 : 0) }; });
      keyed.sort(function (x, y) { return y.v - x.v || (x.u.side === y.u.side ? x.u.rank - y.u.rank : x.u.side === 'a' ? -1 : 1); });
      b.order = keyed.map(function (o) { return o.u.id; }); b.roundN = b.order.length;
    }
    function stepBattle(dt) {
      var b = S.battle; b.timer += dt; b.age = (b.age || 0) + dt; b.F.update(dt);
      b.foes.forEach(function (u) { if (u.corpse && !b.F.rankOf(u.id)) { u.corpse = false; u.gone = 0.001; emit({ kind: 'crumble', unit: u.id }); } });
      placeBattle(false);
      b.foes.forEach(function (u) { if (u.appear < 1) u.appear = Math.min(1, u.appear + dt / 700); });
      if (b.phase === 'intro') { if (b.timer >= 1100) { b.phase = 'round'; b.timer = 0; } return; }
      if (b.phase === 'round') { b.round++; buildOrder(); emit({ kind: 'round', battle: b.id, round: b.round, order: b.order.slice() }); b.phase = 'next'; return; }
      if (b.phase === 'next') {
        while (b.order.length && !(b.units[b.order[0]] && b.units[b.order[0]].alive)) b.order.shift();
        if (!b.order.length) { b.phase = 'round'; return; }
        var u = b.units[b.order.shift()]; b.cur = u.id; u.guard = Math.max(0, u.guard - 1);
        emit({ kind: 'turn', battle: b.id, unit: u.id, side: u.side });
        if (u.stun) { u.stun = 0; b.phase = 'post'; b.timer = 0; b.note = { unit: u.id, text: 'Stunned' }; emit({ kind: 'stunned', unit: u.id }); return; }
        if (u.side === 'a') { b.phase = 'pick'; b.picking = true; b.sel = firstUsable(u); b.tsel = 0; b.stage = 'skill'; return; }
        commit(u, u.side === 'a' ? autoHero(u) : enemyAI(u));
        return;
      }
      if (b.phase === 'pick') {
        if (!S.auto) { b.autoPick = null; return; }
        var cu = b.units[b.cur];
        if (!b.autoPick) { b.autoPick = autoHero(cu); b.autoT = 0; showPick(cu, b.autoPick); }
        b.autoT += dt; if (b.autoT >= P.autoPickMs / P.speed) { var ap = b.autoPick; b.autoPick = null; b.picking = false; commit(cu, ap); }
        return; }
      if (b.phase === 'act') { stepAct(dt); return; }
      if (b.phase === 'post') { if (b.timer >= 380 / P.speed) { b.note = null; b.cur = null; if (!checkBattleEnd()) { b.phase = 'next'; b.timer = 0; } } return; }
      if (b.phase === 'outro') { if (b.timer >= 1200) finishBattle(); return; }
    }
    /* An action: {kind: 'skill', skill, target} | {kind: 'move', target (ally id)} | {kind: 'pass'} | {kind: 'flee'} */
    function commit(u, action) {
      var b = S.battle;
      var a2 = call('chooseAction', u, action, { battle: b.id, round: b.round, fight: b.F, api: api });
      if (a2 && typeof a2 === 'object' && a2.kind) action = a2;
      action = action || { kind: 'pass' };
      // the module re-checks rank rules for whatever comes back (an addon may only pick from what A-24 allows)
      if (action.kind === 'skill') {
        var sk = C.skills[action.skill];
        if (!sk || u.skills.indexOf(action.skill) < 0 || !b.F.canUse(u.id, action.skill) || (!sk.self && b.F.targets(u.id, action.skill).indexOf(action.target) < 0)) {
          stats.illegal++; emit({ kind: 'illegal', unit: u.id, skill: action.skill, target: action.target }); action = { kind: 'pass', reason: 'illegal' };
        }
      }
      if (action.kind === 'skill' && C.skills[action.skill].self) action.target = u.id;
      if (action.kind === 'move' && b.F.moveTargets(u.id).indexOf(action.target) < 0) { stats.illegal++; action = { kind: 'pass', reason: 'illegal' }; }
      b.picking = false; b.action = action;
      var tn = action.target && b.units[action.target] ? b.units[action.target].name : '';
      b.lines = (b.lines || []).concat([u.name + ': ' + (action.kind === 'skill' ? C.skills[action.skill].name + (C.skills[action.skill].self || C.skills[action.skill].multi ? '' : ' \u2192 ' + tn) : action.kind === 'move' ? 'moves past ' + tn : action.kind === 'flee' ? 'tries to flee' : 'waits')]).slice(-3); b.phase = 'act'; b.timer = 0; b.applied = false; stats.actions++; S.stats.actions++;
      var anim = action.kind === 'skill' ? (C.skills[action.skill].anim || 'attack') : action.kind === 'move' ? 'walk' : action.kind === 'flee' ? 'walk' : 'guard';
      u.act = { anim: anim, t: 0, dur: P.actMs / P.speed, kind: action.kind };
      emit({ kind: 'action', battle: b.id, unit: u.id, side: u.side, rank: b.F.rankOf(u.id), action: action.kind, skill: action.skill || null, target: action.target || null, reason: action.reason || null });
      call('onAction', { unit: u, action: action, rank: b.F.rankOf(u.id) }, api);
    }
    function stepAct(dt) {
      var b = S.battle, u = b.units[b.cur], a = b.action; u.act.t += dt;
      var k = u.act.t / u.act.dur;
      if (!b.applied && k >= 0.42) { b.applied = true; apply(u, a); }
      if (k >= 1) { u.act = null; b.phase = 'post'; b.timer = 0; }
    }
    function apply(u, a) {
      var b = S.battle, F = b.F;
      if (a.kind === 'pass') { b.note = { unit: u.id, text: a.reason === 'illegal' ? 'Cannot act' : a.reason ? a.reason : 'Waits' }; return; }
      if (a.kind === 'flee') { if (S.rng() < P.flee) { b.ended = 'fled'; b.phase = 'outro'; b.timer = 0; S.stats.fled++; say('The party flees!', 'warn', 1400); emit({ kind: 'flee', ok: true }); } else { b.note = { unit: u.id, text: 'Cannot escape' }; emit({ kind: 'flee', ok: false }); } return; }
      if (a.kind === 'move') { var mr = F.swap(u.id, a.target); if (!mr.ok) { stats.illegal++; b.note = { unit: u.id, text: 'Cannot move' }; return; } emit({ kind: 'swap', a: u.id, b: a.target }); return; }
      // A-24 resolves the reach at this moment (and does the push / pull / swap / self step); the game applies its own effect to r.hit
      var sk = C.skills[a.skill], r = F.act(u.id, a.skill, sk.self ? u.id : a.target);
      if (!r.ok) { stats.illegal++; b.note = { unit: u.id, text: 'Out of reach' }; emit({ kind: 'refused', unit: u.id, skill: a.skill, why: r.why }); return; }
      if (r.moves && r.moves.length) emit({ kind: 'moves', unit: u.id, skill: a.skill, moves: r.moves });
      var targets = r.hit.map(function (id) { return b.units[id]; });
      targets.forEach(function (t) {
        if (!t) return;
        if (sk.guard) { t.guard = sk.guard + 1; b.note = { unit: t.id, text: 'Guarding' }; emit({ kind: 'guard', unit: t.id }); return; }
        if (sk.heal) { var hv = rint(S.rng, sk.heal[0], sk.heal[1]); hpChange(t, Math.min(hv, t.max - t.hp), 'heal', u, false); return; }
        if (!sk.dmg) return;
        var hit = t.corpse ? 1 : clamp((sk.acc || 85) - t.dodge, 5, 97) / 100;
        if (S.rng() >= hit) { t.note = 'Miss'; emit({ kind: 'miss', unit: u.id, target: t.id, skill: a.skill }); call('onHit', { kind: 'miss', target: t.id, source: u.id, skill: a.skill, amount: 0, hpBefore: t.hp, hpAfter: t.hp, crit: false, killed: false }, api); t.hurt = 1; t.missT = 1; return; }
        var cc = (sk.crit || 0) + (u.crit || 0); cc = num(call('modCrit', cc, { attacker: u.id, side: u.side, target: t.id, light: S.light }, api), cc);
        if (P.light !== 'off' && u.side === 'b') cc += [0, 2, 4, 7, 10][lightTier()];
        var crit = !t.corpse && S.rng() * 100 < cc;
        var d = rint(S.rng, sk.dmg[0], sk.dmg[1]) * (crit ? 1.5 : 1) * (1 - (t.prot || 0)) * (t.guard ? 0.5 : 1);
        d = Math.max(1, Math.round(d));
        hpChange(t, -d, a.skill, u, crit);
        if (t.alive && !t.corpse && sk.stun && S.rng() * 100 < sk.stun) { t.stun = 1; emit({ kind: 'stun', unit: t.id }); t.note = 'Stunned'; }
      });
    }
    function hpChange(t, delta, source, by, crit) {
      var before = t.hp; t.hp = clamp(t.hp + delta, 0, t.max); var amount = t.hp - before;
      if (amount < 0) { t.hurt = 1; t.flash = 1; }
      var killed = before > 0 && t.hp <= 0;
      var ev = { kind: amount >= 0 ? 'heal' : 'damage', target: t.id, side: t.side, source: by ? by.id : source, skill: source, amount: Math.abs(amount), hpBefore: before, hpAfter: t.hp, crit: !!crit, killed: killed, corpse: !!t.corpse };
      if (P.numbers !== 'off' && amount !== 0) pops.push({ id: t.id, text: amount < 0 ? String(-amount) : '+' + amount, kind: amount < 0 ? (crit ? 'crit' : 'damage') : 'heal', t: 0, dur: 1100, dx: (pops.length % 3 - 1) * 10 });
      if (killed) fall(t);
      emit(Object.assign({ kind: 'hp' }, ev, { kind: 'hp', change: ev.kind }));
      call('onHit', ev, api);
      return amount;
    }
    function fall(t) {
      var b = S.battle;
      if (t.corpse) { t.corpse = false; t.alive = false; t.gone = 0.001; if (b) b.F.clearCorpse(t.id); emit({ kind: 'corpseGone', unit: t.id }); return; }
      t.alive = false; t.dead = 0.001;
      if (t.side === 'a') { S.stats.heroDeaths++; emit({ kind: 'heroDown', unit: t.id, name: t.name }); logLine(t.name + ' has fallen.'); say(t.name + ' has fallen', 'bad', 1800);
        if (b) b.F.remove(t.id); else rerankHeroes(); }
      else { S.stats.kills++; emit({ kind: 'kill', unit: t.id, enemy: t.key });
        if (b && P.corpses !== 'off' && !t.boss) { t.corpse = true; t.rem = 1; t.alive = false; t.hp = Math.max(2, Math.round(t.max * 0.35)); t.max = t.hp; b.F.fall(t.id); }
        else if (b) b.F.remove(t.id); }
    }
    function rerankHeroes() { var hs = living().sort(function (a, b) { return a.rank - b.rank; }); hs.forEach(function (h, i) { h.rank = i + 1; }); placeHeroes(false); }
    function checkWipe() { if (!living().length) { endRun('defeat'); return true; } return false; }
    function checkBattleEnd() {
      var b = S.battle;
      if (!unitsAlive('a').length) { b.ended = 'lost'; b.phase = 'outro'; b.timer = 0; return true; }
      if (!unitsAlive('b').length) { b.ended = 'won'; b.phase = 'outro'; b.timer = 0; say(b.boss ? 'The Stone Colossus falls' : 'Victory', 'good', 1400); return true; }
      return false;
    }
    function finishBattle() {
      var b = S.battle, won = b.ended === 'won';
      // party ranks after the fight are A-24's final line (closed up)
      var line = b.F.line('a'); S.heroes.forEach(function (h) { if (h.alive) h.rank = line.indexOf(h.id) + 1; h.guard = 0; h.stun = 0; h.act = null; });
      emit({ kind: 'battleEnd', battle: b.id, result: b.ended, round: b.round });
      call('onBattleEnd', { battle: b.id, result: b.ended }, api);
      S.battle = null;
      if (b.ended === 'lost') { endRun('defeat'); return; }
      if (won) {
        S.stats.won++;
        var g = 0; b.foes.forEach(function (f) { g += (C.enemies[f.key] || {}).gold || 0; });
        if (b.where === 'corridor' && !b.fromCurio) segAt(b.seg).done = true;
        if (b.where === 'corridor' && b.fromCurio) segAt(b.seg).done = true;
        if (b.room) roomById(S.dg.rooms, b.room).done = true;
        loot({ gold: [g, g] }, b.boss ? 'The Colossus\'s hoard' : 'Spoils', 'battle');
        S.heroes.forEach(function (h) { h.x = h.tx; });
        if (b.boss) { endRun('victory'); return; }
        S.mode = b.where === 'room' ? 'room' : 'walk';
        placeHeroes(false);
        if (b.where === 'room') openChoose();
        return;
      }
      // fled: the foes stay; the party runs back into the current room
      S.mode = 'walk'; S.flee = { t: 0 }; S.face = -1;
      if (b.room) { // fled from the next room's battle: back to the corridor, the room stays uncleared
        var rr = roomById(S.dg.rooms, b.room); rr.visited = true;
        var e2 = S.dg.edges.filter(function (e) { return (e.a === b.room || e.b === b.room) && e.walked; })[0];
        S.flee = { t: 0 };
        if (e2) { var from = e2.a === b.room ? e2.b : e2.a, n = e2.segs.length, back = ROOM_W + n * SEG;
          S.room = from; buildStrip(e2.id); S.px += back; S.cam += back; S.heroes.forEach(function (h) { h.x += back; h.tx += back; }); }
        else { S.flee = null; openChoose(); }
      }
    }
    function endRun(result) {
      if (S.mode === 'end') return;
      S.mode = 'end'; S.result = result; S.prompt = null; S.battle = null; S.flee = null;
      var survivors = living().length;
      emit({ kind: 'end', result: result, gold: S.gold, loot: S.loot, relics: S.relics, survivors: survivors });
      say(result === 'victory' ? 'Expedition complete' : result === 'defeat' ? 'The party is lost' : 'The party retreats', result === 'victory' ? 'good' : 'bad', 4000);
      call('onEnd', result, { gold: S.gold, loot: S.loot, relics: S.relics, survivors: survivors, stats: copy(S.stats) });
    }
