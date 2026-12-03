
    /* ---------- input ---------- */
    // key: 'left' | 'right' | 'up' | 'down' | 'ok' | 'back' | 'torch' | '1'..'4' | 'move' | 'pass' | 'flee'
    var ACTS = ['s0', 's1', 's2', 's3', 'move', 'pass', 'flee'];
    function press(key) {
      if (!S || S.mode === 'end') return false;
      if (key === 'torch') return useTorch();
      var b = S.battle;
      if (b && b.phase === 'pick' && !S.auto) return pickKey(b, key);
      if (b) return false;
      var pr = S.prompt;
      if (pr) {
        var n = pr.opts.length;
        if (key === 'up' || (key === 'left' && pr.kind !== 'choose')) { pr.sel = (pr.sel + n - 1) % n; return true; }
        if (key === 'down' || (key === 'right' && pr.kind !== 'choose')) { pr.sel = (pr.sel + 1) % n; return true; }
        if (key === 'ok') { resolvePrompt(pr.sel); return true; }
        if (key === 'back' && pr.kind !== 'choose') { resolvePrompt(n - 1); return true; }
        if (key === 'back' && pr.kind === 'choose') { S.prompt = null; return true; }
        if (/^[1-9]$/.test(key) && +key <= n) { pr.sel = +key - 1; resolvePrompt(pr.sel); return true; }
        return false;
      }
      if (key === 'ok' && S.mode === 'room' && inRoomL()) { openChoose(); return true; }
      if (key === 'ok' && S.strip.edge && inRoomL()) { openChoose(); return true; }
      return false;
    }
    function inRoomL() { return S.px - 1.5 * SP < ROOM_W - 120; }
    function pickActs(u) { var b = S.battle, us = usableSkills(u); return ACTS.map(function (a, i) {
      if (i < 4) { var s = u.skills[i]; return { id: a, skill: s, ok: !!s && us.indexOf(s) >= 0 }; }
      if (a === 'move') return { id: a, ok: b.F.moveTargets(u.id).length > 0 };
      if (a === 'flee') return { id: a, ok: !b.boss };
      return { id: a, ok: true }; }); }
    function pickTargets(u, act) { var b = S.battle; if (act.id === 'move') return b.F.moveTargets(u.id); var sk = C.skills[act.skill]; if (sk.self) return [u.id];
      var ts = b.F.targets(u.id, act.skill).slice(); ts.sort(function (x, y) { return b.F.rankOf(x) - b.F.rankOf(y); }); return ts; }
    function deny(b, u, i) {
      var sk = C.skills[u.skills[i]], r = b.F.rankOf(u.id), why = i >= 4 ? (i === 6 ? 'No fleeing from this fight' : 'Nobody to swap with') : sk && sk.from.indexOf(r) < 0 ? 'Rank ' + r + ' cannot use ' + sk.name + ' (from ' + sk.from.join('-') + ')' : (sk ? sk.name : 'It') + ' has nothing in reach';
      b.deny = { i: i, text: why, t: 0 };
    }
    function pickKey(b, key) {
      var u = b.units[b.cur], acts = pickActs(u);
      if (b.stage === 'skill') {
        if (/^[1-4]$/.test(key)) { var i0 = +key - 1; if (!acts[i0].ok) { deny(b, u, i0); return true; } b.sel = i0; key = 'ok'; }
        if (key === 'move' || key === 'pass' || key === 'flee') { b.sel = ACTS.indexOf(key); key = 'ok'; }
        if (key === 'left' || key === 'right') { var d = key === 'left' ? -1 : 1; for (var j = 1; j <= 7; j++) { var c = (b.sel + d * j + 70) % 7; if (acts[c].ok) { b.sel = c; break; } } return true; }
        if (key === 'ok') {
          var a = acts[b.sel]; if (!a || !a.ok) { deny(b, u, b.sel); return true; }
          if (a.id === 'pass') { commit(u, { kind: 'pass' }); return true; }
          if (a.id === 'flee') { commit(u, { kind: 'flee' }); return true; }
          var ts = pickTargets(u, a);
          if (a.id !== 'move' && (C.skills[a.skill].self || C.skills[a.skill].multi)) { commit(u, { kind: 'skill', skill: a.skill, target: ts[0] }); return true; }
          b.stage = 'target'; b.tlist = ts; b.tsel = 0;
          // default target: the weakest legal foe, or the most hurt ally for heals
          var best = 0; ts.forEach(function (id, i) { var t = b.units[id], s = t.hp / t.max - (t.corpse ? 1 : 0) * -0.5; var bs = b.units[ts[best]]; if (s < bs.hp / bs.max) best = i; }); b.tsel = a.id === 'move' ? 0 : best;
          return true;
        }
        return false;
      }
      if (b.stage === 'target') {
        var n = b.tlist.length;
        if (key === 'left' || key === 'up') { b.tsel = (b.tsel + n - 1) % n; return true; }
        if (key === 'right' || key === 'down') { b.tsel = (b.tsel + 1) % n; return true; }
        if (key === 'back') { b.stage = 'skill'; return true; }
        if (key === 'ok') { var a2 = acts[b.sel], tid = b.tlist[b.tsel]; commit(u, a2.id === 'move' ? { kind: 'move', target: tid } : { kind: 'skill', skill: a2.skill, target: tid }); return true; }
        if (/^[1-4]$/.test(key)) { b.stage = 'skill'; return pickKey(b, key); }
        return false;
      }
      return false;
    }
    // a tap / click: zones from the last drawn frame (HUD buttons, units, prompt rows)
    function tap(x, y) {
      if (!S) return false; var zs = S.zones || [];
      for (var i = zs.length - 1; i >= 0; i--) { var z = zs[i]; if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) return tapZone(z); }
      return false;
    }
    function tapZone(z) {
      var b = S.battle;
      if (z.kind === 'act' && b && b.phase === 'pick') { if (b.stage === 'target' && b.sel === z.i) return true; b.stage = 'skill'; b.sel = z.i; return pickKey(b, 'ok'); }
      if (z.kind === 'unit' && b && b.phase === 'pick' && b.stage === 'target') { var ti = b.tlist.indexOf(z.id); if (ti < 0) return false; b.tsel = ti; return pickKey(b, 'ok'); }
      if (z.kind === 'opt' && S.prompt) { S.prompt.sel = z.i; resolvePrompt(z.i); return true; }
      if (z.kind === 'torch') return useTorch();
      if (z.kind === 'path' && !b && !S.prompt) { openChoose(); return true; }
      return false;
    }
    function setHeld(o) { if (!S) return; S.held.left = !!o.left; S.held.right = !!o.right; }
    function setAuto(on) { if (!S) return; S.auto = !!on; if (!on) { S.held.right = false; S.held.left = false; S.autoWait = null; } }

    /* ---------- reading the state ---------- */
    function units() { var a = S.heroes.slice(); if (S.battle) a = a.concat(S.battle.foes); return a; }
    function state() {
      if (!S) return null; var b = S.battle;
      return { seed: S.seed, t: Math.round(S.t), frame: S.frame, mode: S.mode, result: S.result, room: S.room, edge: S.strip ? S.strip.edge : null, px: Math.round(S.px), light: Math.round(S.light * 10) / 10,
        lightTier: lightTier(), supplies: copy(S.supplies), gold: S.gold, loot: S.loot, relics: S.relics, auto: S.auto, prompt: S.prompt ? { kind: S.prompt.kind, sel: S.prompt.sel, opts: S.prompt.opts.map(function (o) { return o.label || o; }) } : null,
        heroes: S.heroes.map(function (h) { return { id: h.id, cls: h.key, name: h.name, hp: h.hp, max: h.max, rank: h.alive ? (b ? b.F.rankOf(h.id) : h.rank) : 0, alive: h.alive, x: Math.round(h.x) }; }),
        battle: b ? { id: b.id, phase: b.phase, round: b.round, cur: b.cur, surprise: b.surprise, boss: b.boss, order: b.order.slice(), stage: b.stage || null,
          foes: b.foes.map(function (f) { return { id: f.id, key: f.key, hp: f.hp, max: f.max, rank: (f.alive || f.corpse) ? b.F.rankOf(f.id) : 0, alive: f.alive, corpse: f.corpse, x: Math.round(f.x) }; }),
          lineA: b.F.line('a'), lineB: b.F.line('b') } : null,
        rooms: S.dg.rooms.filter(function (r) { return r.visited; }).length, roomsTotal: S.dg.rooms.length, stats: copy(S.stats) };
    }
    function hash() { var s = JSON.stringify(state()) + '|' + S.rng.state(); return hashStr(s).toString(16); }

    var api = {
      version: VERSION, idle: !!options.idle, start: start, update: update, press: press, tap: tap, setHeld: setHeld, setAuto: setAuto, useTorch: useTorch,
      state: state, hash: hash, events: function () { return events.slice(); }, stats: function () { var o = copy(stats); o.drawErrors = stats.drawErrors; return o; },
      params: function () { return copy(P); }, content: function () { return C; }, raw: function () { return S; },
      units: units, heroes: function () { return S ? S.heroes : []; }, foes: function () { return S && S.battle ? S.battle.foes : []; }, battle: function () { return S ? S.battle : null; },
      fight: function () { return S && S.battle ? S.battle.F : null; }, dungeon: function () { return S ? S.dg : null; },
      mode: function () { return S ? S.mode : null; }, ended: function () { return !!S && S.mode === 'end'; }, result: function () { return S ? S.result : null; },
      pickActs: function () { var b = S && S.battle; return b && b.phase === 'pick' ? pickActs(b.units[b.cur]) : null; },
      autoAction: function (u) { return S.battle ? (u.side === 'a' ? autoHero(u) : enemyAI(u)) : null; },
      setTouch: function (on) { P.touch = !!on; },
      setNumbers: function (on) { P.numbers = on ? 'on' : 'off'; if (!on) pops = []; },
      setHooks: function (h) { for (var kk in h) hooks[kk] = h[kk]; },
      // drawing (section 5)
      attachArt: function (a) { art = a; actors = {}; }, draw: draw, drawWorld: drawWorld, drawDark: drawDark, drawWorldUI: drawWorldUI, drawHUD: drawHUD,
      layout: layoutOf, anchor: anchor, unitRects: unitRects, uiRects: function () { return uiRects.slice(); }, barSlot: barSlot, toScreen: toScreen, view: function () { return lastView; }
    };
