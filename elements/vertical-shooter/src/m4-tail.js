
    /* ================================================================== public instance */
    function enemyList() {
      var out = [];
      for (var i = 0; i < enemies.length; i++) { var e = enemies[i]; if (e.alive && e.active) out.push({ id: e.id, kind: e.kind, x: e.x, y: e.y, vx: e.vx, vy: e.vy, hp: e.hp, maxHp: e.maxHp, r: e.r, size: e.size, boss: e.boss, heading: e.heading, wave: e.grp.wave, formation: e.form, dying: e.dying >= 0 }); }
      return out;
    }
    function anchor(id) {
      if (!G) return null;
      if (id === 'hero' || id === 'ship' || id === 'player') return { x: ship.x, y: ship.y, cy: ship.y, top: ship.y - 20, left: ship.x - 17, w: 34, h: 38, footY: ship.y + 18, dead: !ship.alive };
      for (var i = 0; i < enemies.length; i++) { var e = enemies[i]; if (e.id === id && e.active && e.alive) { var w = e.boss ? 200 : e.size * 1.1, h = e.boss ? 140 : e.size; return { x: e.x, y: e.y, cy: e.y, top: e.y - h / 2, left: e.x - w / 2, w: w, h: h, footY: e.y + h / 2, dead: false }; } }
      var d = deadCache[id]; if (d) return { x: d.x, y: d.y, cy: d.y, top: d.y - d.size / 2, left: d.x - d.size / 2, w: d.size, h: d.size, footY: d.y + d.size / 2, dead: true };
      return null;
    }
    function unitRects() {
      var out = [];
      if (!G) return out;
      if (ship.alive) out.push({ id: 'hero', x: ship.x - 17, y: ship.y - 20, w: 34, h: 38 });
      for (var i = 0; i < enemies.length; i++) { var e = enemies[i]; if (!e.alive || !e.active || !onField(e, 20)) continue; var w = e.boss ? 200 : e.size * 1.1, h = e.boss ? 140 : e.size; out.push({ id: e.id, x: e.x - w / 2, y: e.y - h / 2, w: w, h: h }); }
      return out;
    }
    function state() {
      if (!G) reset();
      var b = bossOf(), wv = lib.waves[G.waveId];
      return { flow: G.flow, wave: G.waveId, waveIndex: G.waveIdx, waveName: wv ? wv.name : null, waves: lib.stage.waves.length, t: Math.round(G.t), frame: G.frame,
        score: G.score, lives: ship.lives, bombs: ship.bombs, power: ship.power, kills: G.kills, coins: G.coins, bombsUsed: G.bombsUsed, deaths: G.deaths, grazes: G.grazes,
        enemies: enemies.filter(function (e) { return e.alive && e.active; }).length, bullets: bullets ? bullets.stats().bullets : 0, coinsLive: coins.length, items: items.length,
        boss: b ? { hp: b.hp, maxHp: b.maxHp, phase: b.phase, dying: b.dying >= 0, x: Math.round(b.x), y: Math.round(b.y) } : null,
        ship: { x: Math.round(ship.x * 10) / 10, y: Math.round(ship.y * 10) / 10, alive: ship.alive, inv: ship.inv > 0, firing: ship.firing },
        wavesCleared: G.wavesCleared, cleared: G.cleared.slice(), result: G.result, auto: G.auto, spawnedKinds: copy(G.spawnedKinds), bomb: G.bombT >= 0 };
    }
    function hashState() {
      var h = 2166136261 >>> 0, v = [G.frame, Math.round(ship.x * 100), Math.round(ship.y * 100), G.score, ship.lives, ship.bombs, ship.power, enemies.length, coins.length, shots.length];
      for (var i = 0; i < enemies.length; i++) v.push(Math.round(enemies[i].x * 10), Math.round(enemies[i].y * 10), enemies[i].hp, Math.round(enemies[i].age));
      for (i = 0; i < v.length; i++) { h ^= v[i] & 0xffff; h = Math.imul(h, 16777619) >>> 0; h ^= (v[i] >>> 16) & 0xffff; h = Math.imul(h, 16777619) >>> 0; }
      return (h >>> 0).toString(16) + (bullets ? '/' + bullets.hash() : '');
    }
    reset();
    var inst = {
      version: VERSION, field: { w: FW, h: FH }, lib: lib, bullets: bullets,
      start: function (opt) { opt = opt || {}; if (opt.params) setParams(opt.params); reset(opt.seed != null ? opt.seed : seed); event({ kind: 'start', seed: seed }); return inst; },
      update: update,
      setInput: function (x, y, fire, focus) { if (G.auto) return; input.x = num(x, 0); input.y = num(y, 0); input.fire = !!fire; input.focus = !!focus; },
      pointer: function (type, x, y) {
        if (type === 'down') { ptr.down = true; ptr.lx = x; ptr.ly = y; }
        else if (type === 'move' && ptr.down) { if (!G.auto) { ptr.dx += x - ptr.lx; ptr.dy += y - ptr.ly; } ptr.lx = x; ptr.ly = y; }
        else if (type === 'up' || type === 'cancel') ptr.down = false;
      },
      bomb: function (force) { return G.auto && !force ? false : bomb(); },
      key: function (k) { if (k === 'bomb') return G.auto ? false : bomb(); return false; },
      setAuto: function (on) { G.auto = !!on; if (on) { ptr.down = false; } else { input.x = input.y = 0; input.fire = false; } },
      auto: function () { return G.auto; },
      pause: function (on) { G.paused = !!on; }, paused: function () { return G.paused; },
      hitStop: function (ms) { G.hitStop = Math.max(G.hitStop, num(ms, 0)); },
      setParams: setParams, params: function () { return copy(P); },
      addEnemy: function (id, def) { if (!id || !def) return false; lib.enemies[id] = def; return true; },
      addWave: function (def, where) {
        if (!def || !def.id) return false; lib.waves[def.id] = def;
        var W = lib.stage.waves; if (W.indexOf(def.id) >= 0) return true;
        if (where && where.after && W.indexOf(where.after) >= 0) W.splice(W.indexOf(where.after) + 1, 0, def.id);
        else if (where && where.before && W.indexOf(where.before) >= 0) W.splice(W.indexOf(where.before), 0, def.id);
        else W.push(def.id);
        return true;
      },
      spawn: function (g) { groupSpawn(g, g.wave || 'manual'); },
      ship: function () { return ship; }, hero: function () { return ship; },
      enemies: enemyList, anchor: anchor, unitRects: unitRects, state: state, hash: hashState,
      stats: function () { var o2 = {}; for (var kk in S) o2[kk] = S[kk]; o2.enemies = enemies.length; o2.shots = shots.length; o2.coins = coins.length; o2.fx = fx.length; o2.auto = copy(autoInfo); return o2; },
      ended: function () { return G.ended; }, result: function () { return G.result; },
      _internal: function () { return { G: G, ship: ship, enemies: enemies, shots: shots, items: items, coins: coins, fx: fx, banners: banners, P: P }; }
    };
    if (typeof attachDraw === 'function') attachDraw(inst);
    return inst;
  }

  /* ================================================================== static: content check and headless run */
  function checkContent(spec) {
    spec = spec || {};
    var lib = makeLib(spec), errors = [], warnings = [], k, i;
    function err(m) { errors.push(m); }
    for (k in lib.enemies) {
      var d = lib.enemies[k];
      if (!d || typeof d !== 'object') { err('enemy ' + k + ': not an object'); continue; }
      if (!(num(d.hp, 0) > 0)) err('enemy ' + k + ': hp must be > 0');
      if (!(num(d.r, 0) > 0)) err('enemy ' + k + ': r (hit radius) must be > 0');
      if (LOOKS.indexOf(d.look) < 0 && typeof d.draw !== 'function') err('enemy ' + k + ': look "' + d.look + '" is not one of ' + LOOKS.join(', ') + ' and there is no draw()');
      var fl = d.boss ? [] : (d.fire || []);
      if (d.boss) { if (!d.phases || !d.phases.length) err('boss ' + k + ': no phases'); else d.phases.forEach(function (p, pi) { if (pi && !(num(p.from, 2) < num(d.phases[pi - 1].from, 2))) err('boss ' + k + ': phase ' + pi + ' from must be below the previous'); if (!(num(p.every, 0) >= 300)) err('boss ' + k + ': phase ' + pi + ' every must be >= 300 ms'); fl = fl.concat(p.fire || []); }); }
      fl.forEach(function (f, fi) {
        var B = root.GameDNA_Bullets;
        if (!f || !f.pattern) { err('enemy ' + k + ': fire ' + fi + ' has no pattern'); return; }
        if (B && B.normalize && !B.normalize(f.pattern)) err('enemy ' + k + ': fire ' + fi + ' pattern is not valid A-08 data');
        if (!d.boss && !(num(f.every, 0) >= 300)) err('enemy ' + k + ': fire ' + fi + ' every must be >= 300 ms');
      });
    }
    var st = lib.stage;
    if (!st.waves.length) err('stage: no waves');
    st.waves.forEach(function (id) {
      var w = lib.waves[id];
      if (!w) { err('stage: wave "' + id + '" is not defined'); return; }
      if (!w.groups || !w.groups.length) err('wave ' + id + ': no groups');
      (w.groups || []).forEach(function (g, gi) {
        var where = 'wave ' + id + ' group ' + gi;
        if (!lib.enemies[g.enemy]) err(where + ': unknown enemy "' + g.enemy + '"');
        else if (lib.enemies[g.enemy].boss) err(where + ': a boss cannot be in a wave');
        if (FORMATIONS.indexOf(g.formation) < 0) err(where + ': formation "' + g.formation + '" is not one of ' + FORMATIONS.join(', '));
        if (!(num(g.n, 1) >= 1 && num(g.n, 1) <= 16)) err(where + ': n must be 1-16');
        if (!(num(g.at, 0) >= 0)) err(where + ': at must be >= 0');
        if (g.drop && ['power', 'bomb', 'life'].indexOf(g.drop) < 0) err(where + ': drop must be power, bomb or life');
        if (g.formation === 'swoop' && g.side && ['left', 'right'].indexOf(g.side) < 0) err(where + ': side must be left or right');
        if (g.x != null && !(g.x >= 20 && g.x <= FW - 20)) warnings.push(where + ': x outside 20-' + (FW - 20));
      });
    });
    if (st.boss && !(lib.enemies[st.boss] && lib.enemies[st.boss].boss)) err('stage: boss "' + st.boss + '" is not a boss enemy');
    return { ok: !errors.length, errors: errors, warnings: warnings };
  }
  /* run one stage headless with the autoplayer: {seed, enemies, waves, stage, params, maxMs} -> the end info */
  function simulate(spec) {
    spec = spec || {};
    var end = null, events = { spawn: {}, waveClear: [] };
    var run = create({ seed: spec.seed, enemies: spec.enemies, waves: spec.waves, stage: spec.stage, params: spec.params,
      onEnd: function (r, info) { end = info; },
      onEvent: function (ev) { if (ev.kind === 'spawn') events.spawn[ev.enemy] = (events.spawn[ev.enemy] || 0) + 1; if (ev.kind === 'waveClear') events.waveClear.push(ev.wave); } });
    run.start({ seed: spec.seed }); run.setAuto(true);
    var maxMs = num(spec.maxMs, 400000), t = 0;
    while (!end && t < maxMs) { run.update(STEP); t += STEP; }
    var st = run.state();
    return { seed: spec.seed, end: end, timedOut: !end, survived: !!(end && end.result === 'win'), deaths: st.deaths, lives: st.lives, bombsUsed: st.bombsUsed, score: st.score,
      wavesCleared: events.waveClear, spawned: events.spawn, bossDown: !!(end && end.bossDown), time: Math.round(t), autoBombs: run.stats().autoBombs };
  }

  root.GameDNA_VerticalShooter = { create: create, version: VERSION, checkContent: checkContent, simulate: simulate,
    ENEMIES: ENEMIES, WAVES: WAVES, STAGE: STAGE, FORMATIONS: FORMATIONS.slice(), LOOKS: LOOKS.slice(), POWER: POWER, DEFAULTS: DEFAULTS, FIELD: { w: FW, h: FH } };
})(typeof window !== 'undefined' ? window : this);
