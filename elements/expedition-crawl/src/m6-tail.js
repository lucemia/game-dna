
    return api;
  }

  /* ======================= 6. Ranks adapter (A-24) ======================= */
  function bindRanks() { if (RK) return RK; var M = root.GameDNA_RankPositions; RK = M ? adaptRanks(M) : null; return RK; }
  // One A-24 instance per fight. Our skill data maps onto A-24's: from -> use, hits, ally / self -> side, multi -> aoe, push, pull,
  // move -> self (+ = back); damaging skills may hit corpses. 'Move' (swap with the ally next to you) is A-24's swap on adjacent ranks.
  function rankSpec(s) { return { use: s.from, hits: s.self ? undefined : s.hits, side: s.self ? 'self' : s.ally ? 'ally' : 'foe', aoe: !!s.multi, push: s.push || 0, pull: s.pull || 0,
    self: s.move || 0, corpse: !!(s.dmg && !s.ally && !s.self), name: s.name }; }
  function adaptRanks(M) {
    return { fight: function (b, corpses, SK) {
      var map = {}, k; for (k in SK) map[k] = rankSpec(SK[k]);
      map.__move = { use: '1234', hits: '1234', side: 'ally', swap: true, name: 'Move' };
      var rp = M.create({ ranks: 4, skills: map, skin: b.skin, anchor: function (id) { return b.anchorFn ? b.anchorFn(id) : null; }, uiRects: function () { return b.uiRectsFn ? b.uiRectsFn() : []; },
        params: { fallen: corpses ? 'corpse' : 'close', corpseActs: 6, plates: 'aim', ui: 2.2, style: 'smooth' } });
      var U = b.units, ids = function (side) { return Object.keys(U).filter(function (id) { return U[id].side === side && U[id].alive; }).sort(function (x, y) { return U[x].rank - U[y].rank; }); };
      rp.line('a', ids('a'), { reset: true }); rp.line('b', ids('b'), { reset: true });
      return { rp: rp, rankOf: function (id) { return rp.rank(id); }, line: function (s) { return rp.order(s); },
        canUse: function (id, s) { return rp.usable(id, s).ok; }, targets: function (id, s) { return rp.targets(id, s); },
        moveTargets: function (id) { var r = rp.rank(id); return rp.targets(id, '__move').filter(function (t) { return Math.abs(rp.rank(t) - r) === 1; }); },
        act: function (id, s, t) { return rp.act(id, s, t); }, swap: function (a, c) { return rp.act(a, '__move', c); },
        fall: function (id) { return rp.fall(id); }, remove: function (id) { return rp.remove(id); }, clearCorpse: function (id) { return rp.clearCorpse(id); }, isCorpse: function (id) { return rp.isCorpse(id); },
        shuffle: function (side, rng) { var l = rp.order(side); for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = l[i]; l[i] = l[j]; l[j] = t; } rp.line(side, l, { reset: true }); },
        update: function (dt) { rp.update(dt); }, place: function (id, spots) { return rp.place(id, spots); }, moving: function (id) { return rp.moving(id); } };
    } };
  }
  /* ======================= 7. checkContent and simulate (headless, no DOM) ======================= */
  function checkContent(content) {
    var C = mergeContent(content), errs = [], warns = [], k;
    function rankList(l, where) { if (!Array.isArray(l) || !l.length) { errs.push(where + ': empty rank list'); return; } l.forEach(function (r) { if (r !== 1 && r !== 2 && r !== 3 && r !== 4) errs.push(where + ': rank ' + r + ' is not 1-4'); }); }
    for (k in C.skills) { var s = C.skills[k], w = 'skill ' + k;
      rankList(s.from, w + ' from'); if (!s.self) rankList(s.hits, w + ' hits');
      if (!s.self && !s.dmg && !s.heal) errs.push(w + ': no dmg, heal or self effect');
      [s.dmg, s.heal].forEach(function (r) { if (r && !(r.length === 2 && r[0] >= 0 && r[1] >= r[0])) errs.push(w + ': bad range ' + JSON.stringify(r)); });
      if (s.acc != null && (s.acc < 1 || s.acc > 100)) errs.push(w + ': acc out of 1-100');
      if (s.anim && ['attack', 'slash', 'cast', 'guard', 'cheer'].indexOf(s.anim) < 0) errs.push(w + ': unknown anim ' + s.anim); }
    for (k in C.classes) { var c = C.classes[k];
      if (!c.skills || c.skills.length !== 4) errs.push('class ' + k + ': needs exactly 4 skills');
      (c.skills || []).forEach(function (sid) { if (!C.skills[sid]) errs.push('class ' + k + ': unknown skill ' + sid); });
      if (!(c.hp > 0)) errs.push('class ' + k + ': hp');
      // every class has a usable skill from every rank (A-24's rule; a skill is usable when its rank is in "from" and it has a target rank)
      for (var r = 1; r <= 4; r++) if (!(c.skills || []).some(function (sid) { var s2 = C.skills[sid]; return s2 && s2.from && s2.from.indexOf(r) >= 0; })) errs.push('class ' + k + ': no skill usable from rank ' + r); }
    for (k in C.enemies) { var e = C.enemies[k]; (e.skills || []).forEach(function (sid) { if (!C.skills[sid]) errs.push('enemy ' + k + ': unknown skill ' + sid); }); if (!e.skills || !e.skills.length) errs.push('enemy ' + k + ': no skills'); if (!(e.hp > 0)) errs.push('enemy ' + k + ': hp'); }
    for (k in C.packs) C.packs[k].forEach(function (p, i) { if (!p.length || p.length > 4) errs.push('pack ' + k + '[' + i + ']: 1-4 enemies'); p.forEach(function (id) { if (!C.enemies[id]) errs.push('pack ' + k + '[' + i + ']: unknown enemy ' + id); }); });
    for (k in C.events) C.events[k].forEach(function (ev, i) { var w2 = 'event ' + k + '[' + i + ']';
      if (ev.kind === 'battle' && !C.packs[ev.tier]) errs.push(w2 + ': no pack tier ' + ev.tier);
      if (ev.kind === 'curio' && !C.curios[ev.curio]) errs.push(w2 + ': unknown curio ' + ev.curio);
      if (ev.kind === 'trap' && !C.traps[ev.trap]) errs.push(w2 + ': unknown trap ' + ev.trap);
      if (['battle', 'curio', 'trap', 'none'].indexOf(ev.kind) < 0) errs.push(w2 + ': unknown kind ' + ev.kind); });
    for (k in C.curios) { var cu = C.curios[k]; if (cu.needs && !C.shop.items[cu.needs]) errs.push('curio ' + k + ': needs unknown supply ' + cu.needs); }
    (C.party || []).forEach(function (p, i) { if (!C.classes[p.cls]) errs.push('party[' + i + ']: unknown class ' + p.cls); });
    if (!C.packs.boss) errs.push('packs: no boss pack');
    if (C.dungeon.cols < 3) errs.push('dungeon: cols < 3');
    return { ok: !errs.length, errors: errs, warnings: warns };
  }
  // Plays one whole expedition with the autoplayer, headless, in fixed 60 Hz steps (the same code path as the game).
  function simulate(o) {
    o = o || {}; bindRanks();
    var rk = { permErrors: 0, illegal: 0, acts: 0, moves: 0, battles: 0 }, hooks = {}, k;
    if (o.hooks) for (k in o.hooks) hooks[k] = o.hooks[k];
    var userEnd = hooks.onBattleEnd;
    hooks.onBattleEnd = function (info, api2) { var F = inst.fight(); if (F) { var st = F.rp.stats(); rk.permErrors += st.permErrors || 0; rk.illegal += st.illegal || 0; rk.acts += st.acts || 0; rk.moves += st.moves || 0; rk.battles++; } if (userEnd) return userEnd(info, api2); };
    var inst = create({ content: o.content, params: o.params, hooks: hooks, seed: o.seed, auto: true });
    inst.start({ seed: o.seed || 1, auto: true, supplies: o.supplies, party: o.party });
    var limit = o.limitMs || 900000, t = 0;
    while (!inst.ended() && t < limit) { inst.update(STEP); t += STEP; }
    var st = inst.state(), ev = inst.events();
    return { seed: o.seed || 1, result: st.result || 'timeout', timedOut: !inst.ended(), ms: Math.round(t), gold: st.gold, loot: st.loot, survivors: st.heroes.filter(function (h) { return h.alive; }).length,
      stats: st.stats, illegal: inst.stats().illegal, ranks: rk, rooms: st.rooms, flawless: st.result === 'victory' && st.heroes.every(function (h) { return h.alive; }),
      classesUsed: st.heroes.map(function (h) { return h.cls; }), enemiesMet: Object.keys(inst.raw().met || {}) };
  }

  var lib = { version: VERSION, create: function (o) { if (!bindRanks()) throw new Error('expedition-crawl: load the A-24 rank-positions module (GameDNA_RankPositions) first'); return create(o); },
    checkContent: checkContent, simulate: simulate, mergeContent: mergeContent,
    SKILLS: SKILLS, CLASSES: CLASSES, ENEMIES: ENEMIES, PACKS: PACKS, CURIOS: CURIOS, TRAPS: TRAPS, EVENTS: EVENTS, DUNGEON: DUNGEON, SHOP: SHOP, PARTY: PARTY, DEFAULTS: DEFAULTS,
    WORLD: { SEG: SEG, ROOM_W: ROOM_W, SP: SP, GAP: GAP } };
  root.GameDNA_ExpeditionCrawl = lib;
})(typeof window !== 'undefined' ? window : this);
