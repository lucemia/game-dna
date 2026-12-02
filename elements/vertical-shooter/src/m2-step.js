
    /* ================================================================== the fixed step */
    function update(dtMs) {
      var dt = num(dtMs, STEP);
      if (!G) reset();
      if (dt <= 0 || G.paused || G.ended) { S.frozen++; if (bullets) bullets.update(0); ageBanners(0); return; }
      if (G.hitStop > 0) { G.hitStop -= dt; S.frozen++; if (bullets) bullets.update(0); return; }
      S.updates++; G.t += dt; G.frame++;
      G.scroll += P.scroll * dt / 1000;
      if (G.auto) autopilot();
      moveShip(dt); shipFire(dt);
      if (ship.inv > 0) ship.inv -= dt;
      if (G.bombCd > 0) G.bombCd -= dt;
      if (G.bombT >= 0) { G.bombT += dt; if (G.bombT > 900) G.bombT = -1; }
      flowStep(dt);
      var i, j, e;
      /* enemies */
      for (i = 0; i < enemies.length; i++) {
        e = enemies[i];
        if (!e.alive) continue;
        e.age += dt;
        if (e.age < 0) continue;
        if (!e.active) { e.active = true; S.spawned++; G.spawnedKinds[e.kind] = (G.spawnedKinds[e.kind] || 0) + 1; event({ kind: 'spawn', id: e.id, enemy: e.kind, wave: e.grp.wave, formation: e.form }); }
        if (e.flash > -999) e.flash -= dt;
        if (e.boss) {
          if (e.armor && e.age >= e.enter && e.dying < 0 && !e.flee) e.armor = false;
          if (e.flee) e.flee += dt;
          e.phaseT += dt;
          e.shown = e.shown == null ? 1 : Math.max(e.hp / e.maxHp, e.shown - dt * 0.00024);   /* the boss bar's white trail (eased here, never in draw) */
          if (e.dying >= 0) {
            e.dying += dt;
            if (Math.floor(e.dying / 180) !== Math.floor((e.dying - dt) / 180)) { var q = Math.floor(e.dying / 180); explode(e.x + (hash2(q, 3) - 0.5) * 160, e.y + (hash2(3, q) - 0.5) * 70, 30 + hash2(q, 8) * 20, 'big'); G.shake = Math.max(G.shake, 4); }
            if (e.dying > 2600) {
              e.alive = false; G.kills++; S.killed++; G.score += num(e.def.score, 20000);
              explode(e.x, e.y, 120, 'boss'); explode(e.x - 70, e.y - 10, 60, 'big'); explode(e.x + 70, e.y - 10, 60, 'big'); explode(e.x, e.y + 50, 50, 'big'); G.shake = 14; G.flash = 1;
              dropCoins(e.x, e.y, num(e.def.coins, 30), true);
              deadCache[e.id] = { x: e.x, y: e.y, size: e.size, t: G.t };
              event({ kind: 'kill', id: e.id, enemy: e.kind, x: e.x, y: e.y, score: num(e.def.score, 20000), source: 'shot', wave: 'boss', boss: true });
              continue;
            }
          }
          if (e.flee && e.y < -160) { e.alive = false; e.grp.alive--; deadCache[e.id] = { x: e.x, y: e.y, size: e.size, t: G.t }; continue; }
        }
        moveEnemy(e, dt);
        enemyFire(e, dt);
        if (e.age > e.enter + 400 && !onField(e, 70) && !e.boss) { e.alive = false; e.exited = true; e.grp.alive--; S.exited++; event({ kind: 'exit', id: e.id, enemy: e.kind }); continue; }
        /* contact with the ship */
        if (ship.alive && ship.entering <= 0 && e.dying < 0) {
          var cr = e.boss ? 0 : e.r + 7, dx = e.x - ship.x, dy = e.y - ship.y;
          if (e.boss) { if (bossHit(e, ship.x, ship.y, 8)) hitShip('contact'); }
          else if (dx * dx + dy * dy < cr * cr && hitShip('contact')) hurtEnemy(e, 6, 'contact', e.x, e.y);
        }
      }
      /* player shots */
      for (i = shots.length - 1; i >= 0; i--) {
        var s = shots[i]; s.age += dt; s.x += s.vx * dt / 1000; s.y += s.vy * dt / 1000;
        var gone = s.y < -30 || s.x < -20 || s.x > FW + 20;
        if (!gone) for (j = 0; j < enemies.length; j++) {
          e = enemies[j];
          if (!e.alive || !e.active || e.dying >= 0 || e.y < -20) continue;
          var hit = e.boss ? bossHit(e, s.x, s.y, 3) : ((e.x - s.x) * (e.x - s.x) + (e.y - s.y) * (e.y - s.y) < (e.r + 4) * (e.r + 4));
          if (hit) { hurtEnemy(e, s.dmg, 'shot', s.x, s.y); spark(s.x, s.y - 4, e.armor ? 'armor' : 'hit'); gone = true; break; }
        }
        if (gone) shots.splice(i, 1);
      }
      if (bullets) bullets.update(dt);
      /* items */
      for (i = items.length - 1; i >= 0; i--) {
        var it = items[i]; it.age += dt;
        it.vy = Math.min(55, it.vy + 140 * dt / 1000); it.x += it.vx * dt / 1000; it.y += it.vy * dt / 1000;
        if (it.x < 18 || it.x > FW - 18) { it.vx = -it.vx; it.x = clamp(it.x, 18, FW - 18); }
        if (ship.alive && ship.entering <= 0 && Math.abs(it.x - ship.x) < 22 && Math.abs(it.y - ship.y) < 24) { pickup(it); items.splice(i, 1); continue; }
        if (it.y > FH + 30) items.splice(i, 1);
      }
      /* coins */
      for (i = coins.length - 1; i >= 0; i--) {
        var c = coins[i]; c.age += dt; if (c.age < 0) continue;
        var cdx = ship.x - c.x, cdy = ship.y - c.y, d = Math.sqrt(cdx * cdx + cdy * cdy) || 1;
        if (!c.pull && ship.alive && d < P.magnet) c.pull = true;
        if (c.pull && ship.alive) {
          if (c.fromBullet && c.age < 260) { c.vx *= 0.9; c.vy *= 0.9; }
          else { c.sp = Math.min(980, c.sp + 2200 * dt / 1000 + 6); c.vx = cdx / d * c.sp; c.vy = cdy / d * c.sp; }
        } else { c.vx *= 0.96; c.vy = Math.min(70, c.vy + 120 * dt / 1000); }
        c.x += c.vx * dt / 1000; c.y += c.vy * dt / 1000;
        if (ship.alive && d < 14 + c.sp * dt / 1000) { G.score += c.value; G.coins++; coins.splice(i, 1); if (fx.length < 600) fx.push({ k: 'glint', x: ship.x + (c.x - ship.x) * 0.3, y: ship.y + (c.y - ship.y) * 0.3, age: 0, life: 200, r: 4 }); continue; }
        if (c.y > FH + 20 || c.age > 9000) coins.splice(i, 1);
      }
      /* effects */
      for (i = fx.length - 1; i >= 0; i--) {
        var f = fx[i]; f.age += dt;
        if (f.age > f.life) { fx.splice(i, 1); continue; }
        if (f.vx != null) { var fr = f.k === 'puff' ? Math.pow(0.04, dt / 1000) : f.k === 'plate' ? 1 : Math.pow(0.2, dt / 1000); f.vx *= fr; f.vy *= fr; if (f.k === 'plate') f.vy += 380 * dt / 1000; f.x += f.vx * dt / 1000; f.y += (f.vy + (f.k === 'smoke' || f.k === 'puff' ? P.scroll : 0)) * dt / 1000; }
        if (f.k === 'text') f.y -= 22 * dt / 1000;
      }
      ageBanners(dt);
      if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 0.03);
      if (G.flash > 0) G.flash = Math.max(0, G.flash - dt / 260);
      if (G.bossDownT >= 0) G.bossDownT += dt;
    }
    function ageBanners(dt) { for (var i = banners.length - 1; i >= 0; i--) { banners[i].age += dt; if (banners[i].age > banners[i].life && banners[i].life < 99999) banners[i].done = true; } }
    function pickup(it) {
      if (it.kind === 'power') {
        if (ship.power < 3) { ship.power++; popText(it.x, it.y - 16, ship.power === 3 ? 'MAX POWER' : 'POWER UP', '#ffd27a'); event({ kind: 'power', level: ship.power }); }
        else { G.score += 1000; popText(it.x, it.y - 16, '+1,000', '#ffd27a'); }
      } else if (it.kind === 'bomb') { ship.bombs = Math.min(5, ship.bombs + 1); popText(it.x, it.y - 16, 'BOMB +1', '#9fd8ff'); }
      else if (it.kind === 'life') { ship.lives = Math.min(9, ship.lives + 1); popText(it.x, it.y - 16, '1UP', '#a8ffb0'); }
      event({ kind: 'pickup', item: it.kind });
    }
    /* the boss is three circles: hull and two wings (field px, relative to its centre) */
    var BOSS_PARTS = [[0, 0, 52], [-66, -8, 26], [66, -8, 26], [0, 46, 20]];
    function bossHit(e, x, y, r) {
      for (var i = 0; i < BOSS_PARTS.length; i++) { var p = BOSS_PARTS[i], dx = x - (e.x + p[0]), dy = y - (e.y + p[1]), rr = p[2] + r; if (dx * dx + dy * dy < rr * rr) return true; }
      return false;
    }

    /* ================================================================== autopilot
       Picks one of 17 moves (8 directions at full and focus speed, or stay) every step. Each move is checked ALONG ITS PATH:
       the ship's positions every 2 frames for 0.27 s against every nearby bullet and enemy body moved along its own velocity
       (bullet velocity = its last step), then 0.25 s standing at the end. Among the moves that stay clear it takes the one
       closest to its goal (under a target, on an item, in the lower field); with no clear move it takes the clearest and,
       if even that is hit within 0.15 s, bombs. It plays through the same input as a player. */
    var autoInfo = { clear: 0, bombs: 0, choice: 0 };
    var DIRS = [[0, 0, 0]];
    (function () { for (var a = 0; a < 8; a++) { var c = Math.cos(a * Math.PI / 4), s2 = Math.sin(a * Math.PI / 4); DIRS.push([c, s2, 0], [c, s2, 1]); } })();
    function autopilot() {
      input.fire = true; input.focus = false; input.x = 0; input.y = 0;
      var L = bullets ? bullets.list() : [], nb = {}, th = [], i, b;
      for (i = 0; i < L.length; i++) {
        b = L[i]; if (b.state !== 'live') continue;
        var pv = bprev[b.seq], vx = 0, vy = 110;
        if (pv) { vx = (b.x - pv[0]) * 60; vy = (b.y - pv[1]) * 60; }
        nb[b.seq] = [b.x, b.y];
        var ddx = b.x - ship.x, ddy = b.y - ship.y;
        if (ddx * ddx + ddy * ddy < 150 * 150) th.push(b.x, b.y, vx, vy, b.hitR + 3);
      }
      bprev = nb;
      if (!ship.alive || ship.entering > 0) return;
      var goalX = FW / 2, goalY = FH - 96, best = null, e;
      for (i = 0; i < enemies.length; i++) {
        e = enemies[i]; if (!e.alive || !e.active || e.dying >= 0) continue;
        if (e.boss) { for (var q = 0; q < BOSS_PARTS.length; q++) th.push(e.x + BOSS_PARTS[q][0], e.y + BOSS_PARTS[q][1], e.vx, e.vy, BOSS_PARTS[q][2] + 9); }
        else th.push(e.x, e.y, e.vx, e.vy, e.r + 10);
        if (e.y < 0 || e.y > ship.y - 60 || e.x < 0 || e.x > FW) continue;
        var sc = Math.abs(e.x + e.vx * 0.25 - ship.x) - (e.boss ? 400 : 0) - (e.def.drop ? 60 : 0) + e.hp * 0.5;
        if (!best || sc < best.sc) best = { sc: sc, x: e.x + e.vx * 0.25 };
      }
      if (best) goalX = best.x;
      for (i = 0; i < items.length; i++) if (items[i].y > 160 && items[i].y < FH - 30) { goalX = items[i].x; goalY = Math.max(items[i].y + 10, FH * 0.55); break; }
      var bx = bounds(), sp = P.shipSpeed / 1000, fsp = P.focusSpeed / 1000, H = 8, DTK = 2 * STEP, nTh = th.length;
      var bestSafe = null, bestAny = null;
      for (var c = 0; c < DIRS.length; c++) {
        var D = DIRS[c], v = D[2] ? fsp : sp, clear = 1e9, px = ship.x, py = ship.y;
        for (var kk = 1; kk <= H + 3; kk++) {
          var tk = kk * DTK;
          if (kk <= H) { px = clamp(ship.x + D[0] * v * tk, bx.x0, bx.x1); py = clamp(ship.y + D[1] * v * tk, bx.y0, bx.y1); }
          else tk = H * DTK + (kk - H) * 83;
          if (P.autoPath === 'end' && kk < H) continue;   /* the mutant the checks use: only the destination is tested */
          for (var m = 0; m < nTh; m += 5) {
            var qx = th[m] + th[m + 2] * tk / 1000 - px, qy = th[m + 1] + th[m + 3] * tk / 1000 - py;
            var dd = Math.sqrt(qx * qx + qy * qy) - th[m + 4];
            if (dd < clear) clear = dd;
          }
        }
        var edge = (px < 40 ? 40 - px : 0) + (px > FW - 40 ? px - FW + 40 : 0) + (py > FH - 50 ? (py - FH + 50) * 2 : 0);
        var cost = Math.abs(px - goalX) + 0.5 * Math.abs(py - goalY) + edge * 3 + (D[2] ? 6 : 0);
        var cand = { c: c, clear: clear, cost: cost };
        if (clear >= 3 && (!bestSafe || cost < bestSafe.cost)) bestSafe = cand;
        if (!bestAny || clear > bestAny.clear) bestAny = cand;
      }
      var pick = bestSafe || bestAny;
      autoInfo.clear = pick ? pick.clear : 0; autoInfo.choice = pick ? pick.c : 0;
      if (!bestSafe && pick && pick.clear < 0 && ship.bombs > 0 && G.bombCd <= 0 && ship.inv <= 0) {
        var soon = 1e9;
        for (m = 0; m < nTh; m += 5) { var sx = th[m] + th[m + 2] * 0.15 - ship.x, sy = th[m + 1] + th[m + 3] * 0.15 - ship.y; soon = Math.min(soon, Math.sqrt(sx * sx + sy * sy) - th[m + 4]); }
        if (soon < 2 && bomb()) { S.autoBombs++; autoInfo.bombs++; }
      }
      if (pick) { var DD = DIRS[pick.c]; input.x = DD[0]; input.y = DD[1]; input.focus = !!DD[2]; }
    }
