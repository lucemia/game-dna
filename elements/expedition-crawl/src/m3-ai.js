
    /* ---------- battle choices: enemies (data weights) and the autoplayer's heroes ---------- */
    function usableSkills(u) { var F = S.battle.F; return u.skills.filter(function (s) { var sk = C.skills[s]; return sk && F.canUse(u.id, s); }); }
    function showPick(u, a) {   // put the autoplayer's choice on the pick UI (the same screen a player sees)
      var b = S.battle, list = u.skills; b.stage = 'target';
      if (a.kind === 'skill') b.sel = list.indexOf(a.skill); else b.sel = ['move', 'pass', 'flee'].indexOf(a.kind) + 4;
      if (b.sel < 0) b.sel = 5;
      b.tlist = a.target ? [a.target] : []; b.tsel = 0;
      if (a.kind === 'pass' || (a.kind === 'skill' && (C.skills[a.skill].self || C.skills[a.skill].multi))) b.stage = 'skill';
    }
    function firstUsable(u) { var list = u.skills, us = usableSkills(u); for (var i = 0; i < list.length; i++) if (us.indexOf(list[i]) >= 0) return i; return 4; }
    function enemyAI(u) {
      var b = S.battle, us = usableSkills(u);
      if (!us.length) { var mt = b.F.moveTargets(u.id).filter(function (id) { return b.units[id].corpse || b.F.rankOf(id) < b.F.rankOf(u.id); }); return mt.length ? { kind: 'move', target: mt[0] } : { kind: 'pass' }; }
      var sId = pickW(us.map(function (s) { return { s: s, w: C.skills[s].w || 1 }; }), S.rng()).s, sk = C.skills[sId];
      if (sk.self || sk.multi) return { kind: 'skill', skill: sId, target: sk.self ? u.id : b.F.targets(u.id, sId)[0] };
      var ts = b.F.targets(u.id, sId).map(function (id) { return b.units[id]; });
      if (sk.heal) { ts.sort(function (x, y) { return x.hp / x.max - y.hp / y.max; }); return { kind: 'skill', skill: sId, target: ts[0].id }; }
      var pick = pickW(ts.map(function (t) { return { t: t, w: 1 + 2 * (1 - t.hp / t.max) + (t.corpse ? -0.7 : 0) }; }), S.rng()).t;
      return { kind: 'skill', skill: sId, target: pick.id };
    }
    function autoHero(u) {
      var b = S.battle, F = b.F, us = usableSkills(u), best = null, bestV = -1;
      function consider(v, act) { if (v > bestV) { bestV = v; best = act; } }
      us.forEach(function (sId) {
        var sk = C.skills[sId];
        if (sk.self) { if (sk.guard) consider(u.hp / u.max < 0.5 && F.rankOf(u.id) === 1 ? 4 : 0.5, { kind: 'skill', skill: sId, target: u.id }); return; }
        var ts = F.targets(u.id, sId).map(function (id) { return b.units[id]; });
        if (!ts.length) return;
        if (sk.heal) { ts.forEach(function (t) { var miss = t.max - t.hp; var v = miss >= (sk.heal[0] + sk.heal[1]) / 2 && t.hp / t.max < 0.55 ? 8 + miss / 4 : sk.multi ? living().reduce(function (a, h) { return a + Math.min(h.max - h.hp, sk.heal[1]); }, 0) / 6 : 0; if (sk.move && F.rankOf(u.id) <= 1) v -= 2; consider(v, { kind: 'skill', skill: sId, target: t.id }); }); return; }
        var avg = (sk.dmg[0] + sk.dmg[1]) / 2;
        ts.forEach(function (t) {
          var hit = t.corpse ? 1 : clamp((sk.acc || 85) - t.dodge, 5, 97) / 100, dmg = avg * (1 - (t.prot || 0));
          var v = sk.multi ? ts.reduce(function (a, x) { return a + (x.corpse ? 0.3 : 1) * dmg * hit; }, 0) : hit * Math.min(dmg, t.hp) * (t.corpse ? 0.3 : 1);
          if (!t.corpse && t.hp <= sk.dmg[1] * (1 - (t.prot || 0))) v += 3;
          if (sk.stun && !t.corpse) v += 2 * sk.stun / 100;
          if (sk.move && sk.move > 0 && F.rankOf(u.id) === 1 && living().length > 1) v -= 1;
          consider(v, { kind: 'skill', skill: sId, target: t.id });
        });
      });
      if (best) return best;
      // nothing usable from here: step toward a rank that has a skill (swap with the neighbour on that side)
      var mt = F.moveTargets(u.id); if (mt.length) { var home = C.party.map(function (p) { return p.cls; }).indexOf(u.key) + 1, r = F.rankOf(u.id), want = home > r ? r + 1 : r - 1;
        var t = mt.filter(function (id) { return F.rankOf(id) === want; })[0] || mt[0]; return { kind: 'move', target: t }; }
      return { kind: 'pass' };
    }

    /* ---------- exploration autoplayer ---------- */
    function autoExplore() {
      if (S.mode === 'end' || S.battle) return;
      if (P.light !== 'off' && S.light < P.autoTorchBelow && S.supplies.torch > 0) useTorch();
      var pr = S.prompt;
      if (pr) {
        if (S.autoWait == null) { S.autoWait = 30; return; }   // half a second so a viewer can read the prompt
        if (--S.autoWait > 0) return; S.autoWait = null;
        if (pr.kind === 'trap') return resolvePrompt(0);
        if (pr.kind === 'curio') { var cu = C.curios[pr.curio]; return resolvePrompt(cu.needs && S.supplies[cu.needs] <= 0 ? 1 : 0); }
        if (pr.kind === 'choose') {
          var idx = autoChoose(pr.opts); pr.sel = idx; return resolvePrompt(idx);
        }
        return;
      }
      if (!S.flee && !S.strip.edge) { openChoose(); return; }   // the path list was closed (X): autoplay reopens it rather than wait
      S.held.right = !S.flee; S.held.left = false;
    }
    function autoChoose(opts) {
      var si = -1, i; for (i = 0; i < opts.length; i++) if (opts[i].kind === 'scout') si = i;
      if (si >= 0) return si;
      var best = -1, bestV = 1e9;
      opts.forEach(function (o, j) {
        if (o.kind !== 'path') return;
        var p = pathTo(S.dg, o.to, S.dg.boss); if (!p) return;
        var r = roomById(S.dg.rooms, o.to), v = p.length * 10 + (r.visited ? 6 : 0);
        if (r.scouted && !r.done && r.ev.kind === 'curio') { var cu = C.curios[r.ev.curio]; if (!cu.needs || S.supplies[cu.needs] > 0) v -= 4; }
        if (v < bestV) { bestV = v; best = j; } });
      return best >= 0 ? best : 0;
    }

    // A-24's aim markers follow the pick UI (set in the step so a ?t= still shows them)
    function syncAim() {
      var b = S.battle; if (!b) return;
      if (b.phase !== 'pick') { b.F.rp.aim(null); return; }
      var cu = b.units[b.cur], acts = pickActs(cu), sel = acts[b.sel], tgt = b.stage === 'target' && b.tlist ? b.tlist[b.tsel] : null;
      if (sel && sel.skill && sel.ok) b.F.rp.aim(cu.id, sel.skill, tgt); else if (sel && sel.id === 'move' && sel.ok) b.F.rp.aim(cu.id, '__move', tgt); else b.F.rp.aim(null);
    }
    /* ---------- update (one fixed step) ---------- */
    function update(dt) {
      if (!S) return;
      dt = dt > 0 ? Math.min(dt, 50) : 0;
      if (dt <= 0) { syncArt(0); return; }
      S.t += dt; S.frame++;
      if (S.banner) { S.banner.t += dt; if (S.banner.t >= S.banner.dur) S.banner = null; }
      S.fx = S.fx.filter(function (f) { f.t += dt; return f.t < f.dur; });
      pops = pops.filter(function (p) { p.t += dt; return p.t < p.dur; });
      if (S.battle && S.battle.deny) { S.battle.deny.t += dt; if (S.battle.deny.t > 1100) S.battle.deny = null; }
      if (S.mode !== 'end') {
        if (S.auto) { if (!S.battle) autoExplore(); }
        if (S.battle) stepBattle(dt); else if (S.mode !== 'end') stepExplore(dt);
      }
      // unit motion (eased slides to their rank slots, hurt recoil, fall), all in the step so ?t= stills equal play
      var all = S.heroes.slice(); if (S.battle) S.battle.foes.forEach(function (f) { all.push(f); });
      all.forEach(function (u) {
        if (u.x !== u.tx) { var d = u.tx - u.x, mv = 520 * dt / 1000; u.x = Math.abs(d) <= mv ? u.tx : u.x + Math.sign(d) * mv; u.sliding = Math.abs(d) > 2; } else u.sliding = false;
        if (u.hurt > 0) u.hurt = Math.max(0, u.hurt - dt / 420);
        if (u.flash > 0) u.flash = Math.max(0, u.flash - dt / 180);
        if (u.missT > 0) u.missT = Math.max(0, u.missT - dt / 700);
        // a fall: 0.65 s sinking into a low dark heap at its own slot; corpses stay as heaps, everyone else then fades out (0.55 s)
        if (!u.alive && u.dead > 0 && u.dead < 1) u.dead = Math.min(1, u.dead + dt / 650);
        if (!u.alive && !u.corpse && u.dead >= 1 && (u.gone || 0) < 1) u.gone = Math.min(1, (u.gone || 0) + dt / 550);
      });
      if (S.battle) { var bb = S.battle; S.heroes.forEach(function (h) { if (h.alive) h.face = 1; }); bb.foes.forEach(function (f) { f.face = -1; }); }
      else S.heroes.forEach(function (h) { h.face = S.face; });
      var ct = camTarget(); S.cam += (ct - S.cam) * Math.min(1, dt / 260);
      syncAim();
      syncArt(dt);
      call('onUpdate', dt, api);
    }
