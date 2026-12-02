
  /* ================================================================== instance */
  function makeLib(o) {
    var lib = { enemies: {}, waves: {}, stage: null }, k;
    for (k in ENEMIES) lib.enemies[k] = ENEMIES[k];
    if (o.enemies) for (k in o.enemies) lib.enemies[k] = o.enemies[k];
    for (k in WAVES) lib.waves[k] = WAVES[k];
    if (o.waves) for (k in o.waves) lib.waves[k] = o.waves[k];
    var st = o.stage || STAGE;
    lib.stage = { name: st.name || STAGE.name, waves: (st.waves || STAGE.waves).slice(), boss: st.boss === undefined ? STAGE.boss : st.boss };
    return lib;
  }

  function create(options) {
    var o = options || {};
    var B = root.GameDNA_Bullets;
    var P = {}, k;
    for (k in DEFAULTS) P[k] = DEFAULTS[k];
    function setParams(q) {
      if (!q) return;
      for (var kk in q) if (Object.prototype.hasOwnProperty.call(DEFAULTS, kk)) {
        var d = DEFAULTS[kk];
        P[kk] = typeof d === 'number' ? num(q[kk], d) : (q[kk] == null || q[kk] === '' ? d : String(q[kk]));
      }
      P.lives = clamp(Math.round(P.lives), 1, 9); P.bombs = clamp(Math.round(P.bombs), 0, 5); P.power = clamp(Math.round(P.power), 1, 3);
      P.bulletSpeed = clamp(P.bulletSpeed, 0.3, 3); P.density = clamp(P.density, 0.3, 3);
      if (bullets) bullets.setParams({ speed: P.bulletSpeed, density: P.density, reduced: P.reduced === 'on' ? 'on' : 'off' });
    }
    var bullets = null;
    setParams(o.params);
    var lib = makeLib(o);
    var seed = (num(o.seed, 1) >>> 0) || 1, rng = mulberry(seed);
    var cb = { onHit: o.onHit, onEvent: o.onEvent, onEnd: o.onEnd };
    var S = { updates: 0, frozen: 0, draws: 0, cbErrors: 0, spawned: 0, killed: 0, exited: 0, shotsFired: 0, hitsOnEnemies: 0, fires: 0, autoBombs: 0 };
    function call(name, a, b) { var f = cb[name]; if (typeof f !== 'function') return; try { f(a, b); } catch (e) { S.cbErrors++; } }

    /* ---- the A-08 bullets: this module decides when enemies fire, A-08 owns the bullets */
    function makeBullets() {
      if (!B || !B.create) return null;
      return B.create({ seed: seed, scale: P.scale, params: { speed: P.bulletSpeed, density: P.density, palette: 'arcane', hitbox: 0.4, halo: 0.7, clearRadius: 0,
          reduced: P.reduced === 'on' ? 'on' : 'off', graze: 'on', grazeRange: 8, max: 1400 },
        bounds: { x: 0, y: 0, w: FW, h: FH },
        player: function () { return ship.alive && ship.entering <= 0 ? { x: ship.x, y: ship.y + 1, r: 3 } : null; },
        canHit: function () { return ship.inv <= 0; },
        onHit: function () { hitShip('bullet'); },
        onGraze: function () { G.grazes++; G.score += 5; } });
    }
    bullets = makeBullets();

    /* ---- run state (reset by start) */
    var G, ship, shots, enemies, items, coins, fx, banners, groups, deadCache, input, bprev, idN, ptr;
    function reset(sd) {
      if (sd != null) { seed = (num(sd, 1) >>> 0) || 1; }
      rng = mulberry(seed);
      if (bullets) { bullets.clear(); } else bullets = makeBullets();
      G = { t: 0, frame: 0, flow: 'intro', flowT: 0, waveIdx: -1, waveId: null, waveT: 0, score: 0, kills: 0, coins: 0, bombsUsed: 0, deaths: 0,
        grazes: 0, scroll: 0, shake: 0, hitStop: 0, paused: false, result: null, ended: false, bossId: null, bossT: 0, auto: !!(G && G.auto),
        bombT: -1, bombX: 0, bombY: 0, bombCd: 0, wavesCleared: 0, cleared: [], spawnedKinds: {}, flash: 0, escaped: false, bossDownT: -1 };
      ship = { x: FW / 2, y: FH + 40, vx: 0, vy: 0, bank: 0, alive: true, entering: 900, inv: P.invuln, deadT: 0, cd: 0,
        power: P.power, lives: P.lives, bombs: P.bombs, firing: false, focus: false, flame: 0 };
      shots = []; enemies = []; items = []; coins = []; fx = []; banners = []; groups = []; deadCache = {}; bprev = {}; idN = 0;
      input = { x: 0, y: 0, fire: false, focus: false }; ptr = { down: false, dx: 0, dy: 0, lx: 0, ly: 0 };
      if (o.idle) { G.flow = 'idle'; ship.alive = false; ship.deadT = 1e15; return; }   /* scenery only (title screens) */
      banner(lib.stage.name.toUpperCase(), 'TAKE OFF', 2200, 'stage');
    }
    function event(ev) { ev.t = Math.round(G.t); call('onEvent', ev); }
    function banner(text, sub, life, kind) {
      for (var i = 0; i < banners.length; i++) if (banners[i].key === kind + text) return;   // shown once
      banners.push({ text: text, sub: sub || '', age: 0, life: life || 1800, kind: kind || 'info', key: kind + text });
    }

    /* ---- formations: every member follows a path that is a pure function of its age */
    function groupSpawn(g, waveId) {
      var def = lib.enemies[g.enemy];
      if (!def) { event({ kind: 'badGroup', enemy: g.enemy, wave: waveId }); return; }
      var n = Math.max(1, Math.round(num(g.n, 1))), form = FORMATIONS.indexOf(g.formation) >= 0 ? g.formation : 'single';
      var grp = { wave: waveId, enemy: g.enemy, formation: form, n: n, alive: n, killed: 0, drop: g.drop || null, lastX: FW / 2, lastY: 200 };
      groups.push(grp);
      var big = (def.size || 26) > 40, hold = num(g.hold, 3000) + Math.floor(rng() * 500);
      for (var i = 0; i < n; i++) {
        var delay = form === 'line' ? i * 90 : form === 'fan' ? i * 70 : form === 'swoop' ? i * 240 : form === 'column' ? i * 340 : 0;
        var e = { id: 'e' + (++idN), kind: g.enemy, def: def, hp: def.hp, maxHp: def.hp, x: -999, y: -999, vx: 0, vy: 0, heading: Math.PI / 2,
          age: -delay, alive: true, active: false, grp: grp, i: i, n: n, form: form, side: g.side === 'right' ? 1 : -1,
          cx: num(g.x, FW / 2), cy: num(g.y, form === 'fan' ? 70 : 120), sp: num(g.spacing, form === 'line' ? 54 : 50), hold: form === 'column' ? 0 : hold,
          enter: def.boss ? 3600 : big ? 1900 : form === 'fan' ? 1400 : 1200, exitUp: big || def.look === 'pod' || g.exit === 'up',
          jx: (rng() - 0.5) * 8, fireIdx: 0, fireT: 0, flash: -999, boss: !!def.boss, phase: 0, phaseT: 0, armor: !!def.boss, dying: -1, size: def.size || 26, r: num(def.r, 12) };
        var f0 = def.fire && def.fire[0];
        e.fireT = f0 ? num(f0.first, 800) + rng() * num(f0.jitter, 0) : 1e9;
        if (e.boss) { e.fireT = 1200; G.bossId = e.id; }
        enemies.push(e);
      }
    }
    function pathPos(e, a, out) {
      var x, y, u;
      if (e.boss) {
        var ph = (e.def.phases && e.def.phases[e.phase]) || { sway: 70, period: 5000 };
        if (a < e.enter) { u = easeOut(a / e.enter); x = FW / 2; y = lerp(-110, 150, u); }
        else { var tt = a - e.enter; x = FW / 2 + num(ph.sway, 70) * Math.sin(tt / num(ph.period, 5000) * TAU) * Math.min(1, tt / 1500); y = 150 + 10 * Math.sin(tt / 1300); }
        if (e.flee > 0) y -= e.flee * e.flee * 0.00012;
        out.x = x; out.y = y; return out;
      }
      if (e.form === 'swoop') {
        var dur = 3900, s = e.side;
        u = a / dur;
        var X = function (v) { return s < 0 ? v : FW - v; };
        if (u <= 1) { x = X(bez(-40, 120, 250, 410, u)); y = bez(50, 470, 470, 30, u); }
        else { var d = (a - dur) / 1000; x = X(410 + 140 * d); y = 30 - 330 * d; }
        out.x = x; out.y = y; return out;
      }
      if (e.form === 'column') {
        y = -40 + a * 0.1; x = e.cx + 52 * Math.sin(a / 820) + e.jx;
        out.x = x; out.y = y; return out;
      }
      var hx, hy, sx, sy;
      if (e.form === 'fan') {
        var ang = e.n > 1 ? (-58 + 116 * e.i / (e.n - 1)) * D2R : 0;
        hx = e.cx + 150 * Math.sin(ang); hy = e.cy + 70 * Math.cos(ang); sx = e.cx; sy = -40;
      } else if (e.form === 'line') { hx = e.cx + (e.i - (e.n - 1) / 2) * e.sp + e.jx; hy = e.cy + (e.i % 2) * 14; sx = hx; sy = -40 - (e.i % 2) * 16; }
      else { hx = e.cx; hy = e.cy; sx = hx; sy = -60; }
      if (a < e.enter) {
        u = a / e.enter;
        if (e.form === 'fan') { x = lerp(sx, hx, easeOut(u)); y = lerp(sy, hy, Math.pow(easeOut(u), 0.75)); }
        else { x = lerp(sx, hx, easeOut(u)); y = lerp(sy, hy, easeOut(u)); }
      } else {
        var th = a - e.enter, sw = Math.min(1, th / 600);
        x = hx + Math.sin(th / 900 + e.i * 1.3) * 7 * sw; y = hy + Math.sin(th / 700 + e.i) * 3 * sw;
        if (th > e.hold) {
          var te = (th - e.hold) / 1000, ox = hx < FW / 2 ? -1 : 1;
          if (e.exitUp) { y -= 25 * te + 70 * te * te; x += ox * 10 * te * te; }
          else { x += ox * (40 * te + 30 * te * te); y += 45 * te + 110 * te * te; }
        }
      }
      out.x = x; out.y = y; return out;
    }
    var tmpA = { x: 0, y: 0 }, tmpB = { x: 0, y: 0 };
    function moveEnemy(e, dt) {
      pathPos(e, e.age, tmpA); pathPos(e, e.age + 16, tmpB);
      e.vx = (tmpB.x - tmpA.x) * 1000 / 16; e.vy = (tmpB.y - tmpA.y) * 1000 / 16;
      e.x = tmpA.x; e.y = tmpA.y;
      if (e.boss || e.size > 40) e.heading = Math.PI / 2;
      else { var want = Math.atan2(e.vy + 60, e.vx), d = want - e.heading; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; e.heading += d * Math.min(1, dt / 90); }
    }
    function onField(e, m) { m = m || 0; return e.x > -m && e.x < FW + m && e.y > -m && e.y < FH + m; }
    function holding(e) { return e.age >= e.enter && e.age < e.enter + e.hold; }

    /* ---- enemy fire (A-08 patterns) */
    function enemyFire(e, dt) {
      if (!bullets || e.dying >= 0 || G.flow === 'over') return;
      var list = e.boss ? (e.def.phases[e.phase] || {}).fire : e.def.fire;
      if (!list || !list.length) return;
      var can = e.boss ? (e.age >= e.enter + 600 && !e.flee) : (e.def.fireWhen === 'always' ? true : holding(e));
      if (!can || e.y < 8 || e.y > ship.y - 90 || e.x < 4 || e.x > FW - 4) return;
      e.fireT -= dt;
      if (e.fireT > 0) return;
      var f = list[e.fireIdx % list.length];
      var src = (function (en) { return function () { return en.alive && en.dying < 0 ? { x: en.x, y: en.y + (en.boss ? 18 : 4) } : null; }; })(e);
      bullets.fire(f.pattern, { source: src, owner: e.id, color: f.color, muzzle: num(f.muzzle, 10), angle: 90 });
      S.fires++; e.fireIdx++;
      var nxt = e.boss ? num((e.def.phases[e.phase] || {}).every, 2000) : num(f.every, 2000);
      e.fireT = nxt + (e.boss ? 0 : rng() * num(f.jitter, 0));
      event({ kind: 'fire', id: e.id, enemy: e.kind });
    }

    /* ---- player */
    function bounds() { return { x0: 16, x1: FW - 16, y0: 46, y1: FH - 22 }; }
    function moveShip(dt) {
      var s = dt / 1000;
      if (!ship.alive) {
        ship.deadT -= dt;
        if (ship.deadT <= 0 && G.flow !== 'over') { ship.alive = true; ship.entering = 900; ship.x = FW / 2; ship.y = FH + 40; ship.inv = P.invuln; ship.bombs = Math.max(ship.bombs, P.bombs); event({ kind: 'respawn' }); }
        return;
      }
      if (ship.entering > 0) {
        ship.entering -= dt; var u = 1 - Math.max(0, ship.entering) / 900;
        ship.y = lerp(FH + 40, FH - 86, easeOut(u)); ship.bank += (0 - ship.bank) * Math.min(1, s * 8); ship.vx = 0;
        if (ship.entering <= 0) ptr.dx = ptr.dy = 0;
        return;
      }
      var ix = clamp(input.x, -1, 1), iy = clamp(input.y, -1, 1), L = Math.sqrt(ix * ix + iy * iy);
      if (L > 1) { ix /= L; iy /= L; }
      var v = input.focus ? P.focusSpeed : P.shipSpeed, bx = bounds(), ox = ship.x, oy = ship.y;
      ship.x = clamp(ship.x + ix * v * s + clamp(ptr.dx, -40, 40), bx.x0, bx.x1);
      ship.y = clamp(ship.y + iy * v * s + clamp(ptr.dy, -40, 40), bx.y0, bx.y1);
      ptr.dx = 0; ptr.dy = 0;
      ship.vx = (ship.x - ox) / s; ship.vy = (ship.y - oy) / s;
      var want = clamp(ship.vx / P.shipSpeed, -1, 1);
      ship.bank += (want - ship.bank) * Math.min(1, s * 9);
    }
    function shipFire(dt) {
      ship.cd -= dt;
      ship.firing = !!(input.fire || ptr.down) && ship.alive && ship.entering <= 0 && G.flow !== 'clear';
      if (!ship.firing || ship.cd > 0) return;
      var W = POWER[ship.power] || POWER[1];
      for (var i = 0; i < W.bolts.length; i++) {
        var b = W.bolts[i], a = (b[0] - 90) * D2R, sp = 760;
        shots.push({ x: ship.x + b[1], y: ship.y - 14, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg: b[2], w: b[3], age: 0, lv: ship.power });
      }
      S.shotsFired += W.bolts.length;
      ship.cd += W.every; if (ship.cd < 0) ship.cd = 0;
    }
    function hitShip(src) {
      if (!ship.alive || ship.entering > 0 || ship.inv > 0 || G.flow === 'clear' || G.ended) return false;
      var before = ship.lives;
      ship.alive = false; ship.lives--; G.deaths++; ship.deadT = 1300; ship.power = Math.max(1, ship.power - 1);
      explode(ship.x, ship.y, 64, 'big'); explode(ship.x, ship.y - 8, 30, 'small');
      G.shake = Math.max(G.shake, 11); G.flash = Math.max(G.flash, 0.7); G.hitStop = Math.max(G.hitStop, 120);
      if (bullets) bullets.cancel();
      var ev = { kind: 'damage', target: 'hero', enemy: null, source: src, amount: 1, hpBefore: before, hpAfter: ship.lives, killed: ship.lives <= 0, x: ship.x, y: ship.y, boss: false };
      call('onHit', ev);
      event({ kind: 'death', source: src, lives: ship.lives });
      if (ship.lives <= 0) { G.flow = 'over'; G.flowT = 0; if (bullets) bullets.cancel(); }
      return true;
    }

    /* ---- damage to enemies */
    function hurtEnemy(e, dmg, src, hx, hy) {
      if (!e.alive || e.dying >= 0) return;
      if (e.armor) { spark(hx, hy, 'armor'); return; }
      var before = e.hp;
      e.hp = Math.max(0, e.hp - dmg); if (e.flash <= -90) e.flash = 60; S.hitsOnEnemies++;
      var killed = e.hp <= 0;
      call('onHit', { kind: 'damage', target: e.id, enemy: e.kind, source: src, amount: before - e.hp, hpBefore: before, hpAfter: e.hp, killed: killed, x: e.x, y: e.y, boss: e.boss });
      if (e.boss && !killed) bossPhaseCheck(e);
      if (killed) killEnemy(e, src);
    }
    function killEnemy(e, src) {
      if (e.boss) { e.dying = 0; e.armor = true; G.bossDownT = 0; if (bullets) bulletsToCoins(); event({ kind: 'bossDown', id: e.id, enemy: e.kind }); return; }
      e.alive = false; G.kills++; S.killed++; G.score += num(e.def.score, 100);
      explode(e.x, e.y, e.size, e.size > 40 ? 'big' : 'small');
      if (e.size > 40) G.shake = Math.max(G.shake, 5);
      dropCoins(e.x, e.y, num(e.def.coins, 1), false);
      if (e.def.drop) dropItem(e.def.drop, e.x, e.y);
      var g = e.grp; g.alive--; g.killed++; g.lastX = e.x; g.lastY = e.y;
      if (g.killed === g.n && g.drop) { dropItem(g.drop, e.x, e.y); popText(e.x, e.y - 18, 'FORMATION +' + (g.n * 100), '#ffe28a'); G.score += g.n * 100; }
      deadCache[e.id] = { x: e.x, y: e.y, size: e.size, t: G.t };
      event({ kind: 'kill', id: e.id, enemy: e.kind, x: e.x, y: e.y, score: num(e.def.score, 100), source: src, wave: g.wave });
    }
    function bossPhaseCheck(e) {
      var ph = e.def.phases || [], f = e.hp / e.maxHp, p = e.phase;
      while (p + 1 < ph.length && f <= num(ph[p + 1].from, 0)) p++;
      if (p !== e.phase) {
        e.phase = p; e.phaseT = 0; e.fireT = 1400; e.fireIdx = 0;
        if (bullets) bulletsToCoins();
        for (var i = 0; i < 10; i++) fx.push({ k: 'plate', x: e.x + (hash2(p, i) - 0.5) * 140, y: e.y + (hash2(i, p) - 0.5) * 50, vx: (hash2(p * 3, i) - 0.5) * 240, vy: -60 - hash2(i, 9) * 120, age: 0, life: 1100, r: 5 + hash2(i, p + 4) * 6, s: hash2(i, 77) });
        explode(e.x - 40, e.y + 10, 40, 'big'); explode(e.x + 44, e.y - 4, 36, 'big'); G.shake = Math.max(G.shake, 7);
        banner('PHASE ' + (p + 1), p === ph.length - 1 ? 'LAST STAND' : 'ARMOR BREAKS', 1500, 'phase' + p);
        event({ kind: 'bossPhase', id: e.id, phase: p });
      }
    }

    /* ---- items, coins, effects */
    function dropItem(kind, x, y) { items.push({ kind: kind, x: clamp(x, 20, FW - 20), y: y, vx: (x < FW / 2 ? 1 : -1) * 22, vy: -50, age: 0 }); event({ kind: 'drop', item: kind }); }
    function dropCoins(x, y, n, pull) {
      for (var i = 0; i < n && coins.length < 400; i++) {
        var a = rng() * TAU, v = 40 + rng() * 70;
        coins.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, age: 0, pull: !!pull, value: pull ? 20 : 10, sp: 0, ph: rng() * TAU });
      }
    }
    function bulletsToCoins() {
      var L = bullets.list(), n = 0;
      for (var i = 0; i < L.length && coins.length < 400; i++) if (L[i].state === 'live') {
        coins.push({ x: L[i].x, y: L[i].y, vx: 0, vy: 0, age: -Math.floor(i % 12) * 12, pull: true, value: 20, sp: 0, ph: hash1(L[i].seq) * TAU, fromBullet: true }); n++;
      }
      bullets.cancel();
      return n;
    }
    function explode(x, y, size, kind) {
      var n = kind === 'small' ? 7 : kind === 'boss' ? 26 : 14, base = G.frame * 31 + (x | 0) * 7 + (y | 0);
      fx.push({ k: 'flash', x: x, y: y, age: 0, life: kind === 'small' ? 160 : 260, r: size * 0.9 });
      fx.push({ k: 'ring', x: x, y: y, age: 0, life: kind === 'small' ? 320 : 520, r: size * (kind === 'small' ? 1.3 : 1.8) });
      for (var i = 0; i < n; i++) {
        var h1 = hash2(base, i), h2 = hash2(i, base), a = h1 * TAU, v = (0.25 + h2 * 0.75) * size * 1.4;
        fx.push({ k: 'puff', x: x + Math.cos(a) * size * 0.15, y: y + Math.sin(a) * size * 0.15, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: -h2 * 60, life: 420 + h1 * 380, r: size * (0.22 + h2 * 0.22), s: h1 });
      }
      for (i = 0; i < n + 4; i++) {
        var a2 = hash2(base + 5, i) * TAU, v2 = 120 + hash2(i, base + 9) * 220;
        fx.push({ k: 'spark', x: x, y: y, vx: Math.cos(a2) * v2, vy: Math.sin(a2) * v2, age: 0, life: 300 + hash2(i, 3) * 300, r: 1.5 });
      }
      for (i = 0; i < (kind === 'small' ? 4 : kind === 'boss' ? 16 : 8); i++) { var a3 = hash2(base + 17, i) * TAU, v3 = 60 + hash2(i, base + 23) * (kind === 'small' ? 120 : 200); fx.push({ k: 'debris', x: x, y: y, vx: Math.cos(a3) * v3, vy: Math.sin(a3) * v3, age: 0, life: 500 + hash2(i, 31) * 500, r: (kind === 'small' ? 1.5 : 2.5) + hash2(i, 41) * 2, s: hash2(i, 53) }); }
      if (kind !== 'small') for (i = 0; i < 5; i++) fx.push({ k: 'smoke', x: x + (hash2(base, i + 40) - 0.5) * size * 0.6, y: y + (hash2(i + 40, base) - 0.5) * size * 0.4, vx: 0, vy: -10, age: 120 + i * 50, life: 1400, r: size * 0.35, s: hash2(i, 5) });
    }
    function spark(x, y, kind) { if (fx.length > 600) return; fx.push({ k: kind === 'armor' ? 'ding' : 'hit', x: x, y: y, age: 0, life: kind === 'armor' ? 140 : 120, r: 5 }); }
    function popText(x, y, text, color) { fx.push({ k: 'text', x: clamp(x, 60, FW - 60), y: y, age: 0, life: 1100, text: text, color: color || '#fff' }); }

    /* ---- the bomb: enemy bullets on screen turn into coins pulled to the ship */
    function bomb() {
      if (!ship.alive || ship.entering > 0 || ship.bombs <= 0 || G.bombCd > 0 || G.ended || G.flow === 'clear' || G.flow === 'over') return false;
      ship.bombs--; G.bombsUsed++; G.bombT = 0; G.bombX = ship.x; G.bombY = ship.y; G.bombCd = 1600; ship.inv = Math.max(ship.inv, 2400); G.flash = 1;
      var n = bullets ? bulletsToCoins() : 0;
      for (var i = 0; i < enemies.length; i++) { var e = enemies[i]; if (e.alive && e.active && onField(e, -4)) hurtEnemy(e, P.bombDamage, 'bomb', e.x, e.y); }
      G.shake = Math.max(G.shake, 6);
      event({ kind: 'bomb', converted: n, bombs: ship.bombs });
      return true;
    }

    /* ---- the stage flow: intro -> wave (each in order) -> gap -> ... -> warning -> boss -> clear | over */
    function flowStep(dt) {
      G.flowT += dt;
      if (G.flow === 'idle') return;
      var W = lib.stage.waves;
      if (G.flow === 'intro' && G.flowT > 1800) { if (W.length) nextWave(); else { G.flow = 'gap'; G.flowT = 1700; } }
      else if (G.flow === 'wave') {
        G.waveT += dt;
        var wv = lib.waves[G.waveId], gs = (wv && wv.groups) || [], lead = 1000;
        while (G.gi < gs.length && G.waveT - lead >= num(gs[G.gi].at, 0)) { groupSpawn(gs[G.gi], G.waveId); G.gi++; }
        if (G.gi >= gs.length) {
          var left = 0; for (var i = 0; i < enemies.length; i++) if (enemies[i].alive && enemies[i].grp && enemies[i].grp.wave === G.waveId) left++;
          if (!left) {
            G.wavesCleared++; G.cleared.push(G.waveId);
            event({ kind: 'waveClear', wave: G.waveId, index: G.waveIdx });
            G.flow = 'gap'; G.flowT = 0;
            banner((wv && wv.name ? wv.name : 'Wave').toUpperCase() + ' CLEAR', null, 1500, 'clear' + G.waveId);
          }
        }
      } else if (G.flow === 'gap' && G.flowT > 1700) {
        if (G.waveIdx + 1 < W.length) nextWave();
        else if (lib.stage.boss && lib.enemies[lib.stage.boss]) { G.flow = 'warning'; G.flowT = 0; banner('WARNING', 'A HEAVY SIGNAL APPROACHES', 3000, 'warning'); event({ kind: 'warning' }); }
        else finish('win');
      } else if (G.flow === 'warning' && G.flowT > 2600) {
        G.flow = 'boss'; G.flowT = 0; G.bossT = 0;
        groupSpawn({ enemy: lib.stage.boss, formation: 'single', n: 1, x: FW / 2, y: 150, hold: 1e9 }, 'boss');
        event({ kind: 'boss', enemy: lib.stage.boss });
      } else if (G.flow === 'boss') {
        G.bossT += dt;
        var b = bossOf();
        if (b && b.dying < 0 && !b.flee && G.bossT > P.bossTimeout) { b.flee = 1; b.armor = true; G.escaped = true; if (bullets) bulletsToCoins(); banner('IT GOT AWAY', null, 1800, 'escape'); event({ kind: 'bossEscape' }); }
        if (!b || !b.alive) { G.flow = 'clear'; G.flowT = 0; event({ kind: 'stageClear' }); }
      } else if (G.flow === 'clear' && G.flowT > 4400) finish('win');
      else if (G.flow === 'clear' && G.flowT > 1300) banner('STAGE CLEAR', G.escaped ? 'THE HEAVY ONE RETREATED' : 'THE SKY IS YOURS', 99999, 'clear');
      else if (G.flow === 'over' && G.flowT > 3400) finish('lose');
      else if (G.flow === 'over' && G.flowT > 1300) banner('GAME OVER', 'THE SKY IS LOST', 99999, 'over');
    }
    function nextWave() {
      G.waveIdx++; G.waveId = lib.stage.waves[G.waveIdx]; G.waveT = 0; G.gi = 0; G.flow = 'wave'; G.flowT = 0;
      var wv = lib.waves[G.waveId];
      if (!wv) { event({ kind: 'badWave', wave: G.waveId }); G.flow = 'gap'; return; }
      banner((wv.name || 'Wave ' + (G.waveIdx + 1)).toUpperCase(), (G.waveIdx + 1) + ' / ' + lib.stage.waves.length, 1700, 'wave' + G.waveId);
      event({ kind: 'wave', wave: G.waveId, index: G.waveIdx, name: wv.name });
    }
    function bossOf() { for (var i = 0; i < enemies.length; i++) if (enemies[i].id === G.bossId) return enemies[i]; return null; }
    function finish(result) {
      if (G.ended) return; G.ended = true; G.result = result;
      var info = { result: result, score: G.score, kills: G.kills, coins: G.coins, bombsUsed: G.bombsUsed, deaths: G.deaths, lives: ship.lives, wavesCleared: G.wavesCleared,
        bossDown: result === 'win' && !G.escaped && !!G.bossId, escaped: G.escaped, time: Math.round(G.t), grazes: G.grazes, power: ship.power };
      event({ kind: result === 'win' ? 'won' : 'lost' });
      call('onEnd', result, info);
    }
