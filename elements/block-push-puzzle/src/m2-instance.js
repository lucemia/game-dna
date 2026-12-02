
  /* =====================================================================================================
     The instance: one level at a time, input, animation (moves, slides, bumps, the rewind), the bot, drawing.
     ===================================================================================================== */
  var DEFAULTS = { walkMs: 150, slideMs: 70, rewindMs: 120, rewindAccel: 0.85, rewindMin: 0.4, restartMs: 900, holdMs: 170,
    deadHints: 'on', lightMs: 1100, showMin: 'on', botMs: 70, botMistake: 'off', ui: 1 };
  var FONT = '"Trebuchet MS", "Segoe UI", system-ui, -apple-system, sans-serif';

  function create(opt) {
    opt = opt || {};
    var P = {}, k;
    for (k in DEFAULTS) P[k] = DEFAULTS[k];
    if (opt.params) for (k in opt.params) if (opt.params[k] != null && opt.params[k] !== '') P[k] = opt.params[k];
    ['walkMs', 'slideMs', 'rewindMs', 'rewindAccel', 'rewindMin', 'restartMs', 'holdMs', 'lightMs', 'botMs', 'ui'].forEach(function (key) { P[key] = num(P[key], DEFAULTS[key]); });
    P.walkMs = clamp(P.walkMs, 40, 600); P.slideMs = clamp(P.slideMs, 20, 400); P.rewindMs = clamp(P.rewindMs, 20, 400);
    var tiles = tileTable(opt.tiles), onEvent = opt.onEvent, onSolved = opt.onSolved;
    var S = null, clockMs = 0, auto = !!opt.auto, uiFlags = { banner: opt.banner !== false };
    var SK = null; try { SK = root.GameDNA_Skin && opt.skin != null && opt.skin !== false ? root.GameDNA_Skin.resolve(opt.skin) : null; } catch (e) { SK = null; }
    var PAL = { panel: 'rgba(22,14,30,0.86)', edge: '#c9a46a', edge2: '#5a4370', ink: '#f6ecd6', dim: '#c8b8a0', accent: '#7cf0dc', warn: '#ff8a74', gold: '#f2c858' };
    if (SK && SK.palette) { var sp = SK.palette; if (sp.ink) PAL.ink = sp.text || PAL.ink; if (sp.accent) PAL.accent = sp.accent; }

    function emit(ev) { ev.t = Math.round(clockMs); ev.level = S ? S.B.id : null; ev.moves = S ? S.moves : 0; safe(onEvent, [ev], 'onEvent'); return ev; }
    function xy(i) { return [i % S.B.w, (i / S.B.w) | 0]; }
    function cratesCells() { return S.crates.map(function (c) { return c.cell; }).sort(function (a, b) { return a - b; }); }

    /* ---------- level ---------- */
    function load(level, o) {
      var B = parse(level, tiles);
      S = { B: B, hero: B.hero, dir: (level && level.face) || 'down', crates: B.crates.map(function (c, i) { return { id: 'crate' + i, cell: c, vx: 0, vy: 0, lit: 0 }; }),
        hist: [], moves: 0, pushes: 0, undos: 0, restarts: 0, solved: false, solvedT: 0, solvedOrder: null, anim: null, buf: [], held: {}, heldT: {}, undoHeld: false,
        chain: 0, chainShown: 0, rewindT: 0, walk: 0, dead: { dead: false, crates: [] }, deadT: 0, fx: [], route: null, bot: null, botWait: 0, lastPush: -1,
        min: level && level.min != null ? +level.min : null, best: null, idleT: 0, t0: clockMs, lastMove: null };
      S.hv = { x: 0, y: 0 }; placeVisuals();
      if (S.min == null && o && o.computeMin) { var r = solve(B, null, { maxNodes: o.maxNodes || 250000 }); if (r.solvable) S.min = r.moves; }
      S.dead = rules.dead(B, cratesCells());
      emit({ kind: 'level', id: B.id, name: B.name, w: B.w, h: B.h, crates: S.crates.length, targets: B.targets.length, min: S.min });
      return inst;
    }
    function cellXY(i) { return { x: (i % S.B.w) * 16, y: ((i / S.B.w) | 0) * 16 }; }
    function placeVisuals() { var p = cellXY(S.hero); S.hv.x = p.x; S.hv.y = p.y; S.crates.forEach(function (c) { var q = cellXY(c.cell); c.vx = q.x; c.vy = q.y; }); }

    /* ---------- moves, undo, restart ---------- */
    function doMove(dir, src) {
      var r = rules.move(S.B, S.hero, cratesCells(), dir);
      S.dir = dir;
      if (!r.ok) {
        S.anim = { kind: 'bump', t: 0, dur: 150, dir: dir };
        emit({ kind: 'bump', dir: dir, into: r.bump, src: src || 'key' });
        return false;
      }
      var crate = null;
      if (r.push) { for (var i = 0; i < S.crates.length; i++) if (S.crates[i].cell === r.crateFrom) { crate = S.crates[i]; break; } }
      var rec = { dir: dir, heroPath: r.heroPath, crate: crate ? crate.id : null, cratePath: r.cratePath, push: r.push, slid: r.slid, wasSolved: S.solved };
      S.hist.push(rec);
      S.hero = r.hero; if (crate) crate.cell = r.crateTo;
      S.moves++; if (r.push) { S.pushes++; S.lastPush = r.crateTo; }
      S.anim = { kind: 'move', rec: rec, t: 0, dur: timeline(rec, P.walkMs, P.slideMs).total, w: P.walkMs, s: P.slideMs };
      S.chain = 0; S.lastMove = rec;
      emit({ kind: r.push ? 'push' : 'move', dir: dir, from: xy(r.heroPath[0]), to: xy(r.hero), crate: rec.crate, crateFrom: r.push ? xy(r.crateFrom) : null, crateTo: r.push ? xy(r.crateTo) : null, slid: r.slid, src: src || 'key', pushes: S.pushes });
      r.heroPath.slice(1).forEach(function (c) { emit({ kind: 'enter', who: 'hero', cell: xy(c), tile: S.B.cells[c] }); });
      if (r.cratePath) r.cratePath.slice(1).forEach(function (c) { emit({ kind: 'enter', who: 'crate', crate: rec.crate, cell: xy(c), tile: S.B.cells[c] }); });
      if (r.slid) emit({ kind: 'slide', who: r.heroPath.length > 2 ? (r.cratePath && r.cratePath.length > 2 ? 'both' : 'hero') : 'crate', dir: dir });
      if (r.push) {
        var on = rules.onTarget(S.B, r.crateTo), was = rules.onTarget(S.B, r.crateFrom);
        if (on && !was) emit({ kind: 'onTarget', crate: rec.crate, cell: xy(r.crateTo) });
        if (!on && was) emit({ kind: 'offTarget', crate: rec.crate, cell: xy(r.crateFrom) });
        afterChange();
        if (rules.solved(S.B, cratesCells())) {
          S.solved = true; S.solvedT = 0; S.best = S.best == null ? S.moves : Math.min(S.best, S.moves);
          var lp = S.lastPush, order = S.B.targets.slice().sort(function (a, b) { return dist(a, lp) - dist(b, lp) || a - b; });
          S.solvedOrder = order;
          var ev = emit({ kind: 'solved', id: S.B.id, moves: S.moves, pushes: S.pushes, min: S.min, undos: S.undos });
          safe(onSolved, [ev], 'onSolved');
        }
      }
      return true;
    }
    function dist(a, b) { if (b < 0) return 0; var A = xy(a), B2 = xy(b); return Math.abs(A[0] - B2[0]) + Math.abs(A[1] - B2[1]); }
    function afterChange() {
      var was = S.dead.dead;
      S.dead = rules.dead(S.B, cratesCells());
      if (S.dead.dead && !was) { S.deadT = 0; emit({ kind: 'dead', crates: S.dead.crates.map(xy), why: S.dead.why }); }
    }
    // undo the last move: the state goes back at once, the screen plays the move backwards (faster in a held chain)
    function doUndo(src, factor) {
      if (!S.hist.length) { emit({ kind: 'undoEmpty', src: src || 'key' }); return false; }
      var rec = S.hist.pop();
      S.hero = rec.heroPath[0]; S.dir = rec.dir;
      if (rec.crate) { var c = crateById(rec.crate); if (c) c.cell = rec.cratePath[0]; }
      S.moves--; if (rec.push) S.pushes--; S.undos++;
      var f = factor != null ? factor : Math.max(P.rewindMin, Math.pow(P.rewindAccel, S.chain));
      var w = P.rewindMs * f, s = Math.min(P.slideMs, P.rewindMs) * f * 0.7;
      S.anim = { kind: 'undo', rec: rec, t: 0, dur: timeline(rec, w, s).total, w: w, s: s };
      S.chain++; S.chainShown = S.chain; S.rewindT = 0;
      if (S.solved) { S.solved = false; S.solvedT = 0; }
      S.dead = rules.dead(S.B, cratesCells());
      emit({ kind: 'undo', dir: rec.dir, push: rec.push, crate: rec.crate, to: xy(S.hero), chain: S.chain, src: src || 'key' });
      return true;
    }
    function crateById(id) { for (var i = 0; i < S.crates.length; i++) if (S.crates[i].id === id) return S.crates[i]; return null; }
    function doRestart(src) {
      if (!S.hist.length) return false;
      var n = S.hist.length, f = Math.max(0.08, Math.min(1, P.restartMs / Math.max(1, n) / P.rewindMs));
      S.restarting = { left: n, f: f }; S.restarts++;
      emit({ kind: 'restart', steps: n, src: src || 'key' });
      doUndo('restart', f);
      return true;
    }
    // timeline of one move: the first tile takes w ms, every slid tile s ms; hero and crate share the clock
    function timeline(rec, w, s) {
      var hn = rec.heroPath.length - 1, cn = rec.cratePath ? rec.cratePath.length - 1 : 0, n = Math.max(hn, cn);
      return { total: n <= 0 ? 0 : w + (n - 1) * s };
    }
    function posOnPath(path, tms, w, s) {
      var n = path.length - 1; if (n <= 0) return cellXY(path[0]);
      var k, f;
      if (tms < w) { k = 0; f = tms / w; } else { var r = (tms - w) / s; k = 1 + Math.floor(r); f = r - Math.floor(r); }
      if (k >= n) return cellXY(path[n]);
      var a = cellXY(path[k]), b = cellXY(path[k + 1]);
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
    }

    /* ---------- input ---------- */
    function key(a) {
      if (!S) return false;
      if (a === 'undo' || a === 'restart' || DIRS[a]) { if (S.buf.length < 2) S.buf.push(a); S.route = null; return true; }
      return false;
    }
    function setHeld(a, on) {
      if (!S) return;
      if (a === 'undo') { S.undoHeld = !!on; if (!on) S.heldT.undo = 0; return; }
      if (!DIRS[a]) return;
      S.held[a] = !!on; if (!on) S.heldT[a] = 0;
    }
    function busy() { return !!(S && S.anim && S.anim.kind !== 'bump'); }
    function heldDir() { var best = null, bt = -1; for (var d in S.held) if (S.held[d] && S.heldT[d] >= P.holdMs && S.heldT[d] > bt) { best = d; bt = S.heldT[d]; } return best; }
    // tap on a tile: next to the hero -> one step / push; further away -> walk there (no pushes) along the shortest path
    function tapCell(cx, cy) {
      if (!S || cx < 0 || cy < 0 || cx >= S.B.w || cy >= S.B.h) return false;
      var hx = S.hero % S.B.w, hy = (S.hero / S.B.w) | 0, dx = cx - hx, dy = cy - hy;
      if (Math.abs(dx) + Math.abs(dy) === 1) return key(dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up');
      var goal = cy * S.B.w + cx, path = walkPath(S.hero, goal); if (!path) { emit({ kind: 'noPath', cell: [cx, cy] }); return false; }
      S.buf = []; S.route = path; return true;
    }
    function walkPath(from, goal) {
      var occ = {}, i; S.crates.forEach(function (c) { occ[c.cell] = 1; });
      if (goal === from || blocks(S.B, goal, 'hero') || occ[goal]) return null;
      var prev = {}, q = [from]; prev[from] = -1;
      while (q.length) {
        var c = q.shift(); if (c === goal) break;
        for (i = 0; i < 4; i++) { var n = nextCell(S.B, c, DIR_NAMES[i]); if (n < 0 || prev[n] !== undefined || occ[n] || blocks(S.B, n, 'hero') || def(S.B, n).slide) continue; prev[n] = c; q.push(n); }
      }
      if (prev[goal] === undefined) return null;
      var out = [], cur = goal; while (prev[cur] !== -1) { var p = prev[cur], d = cur - p === 1 ? 'right' : cur - p === -1 ? 'left' : cur > p ? 'down' : 'up'; out.unshift(d); cur = p; }
      return out;
    }

    /* ---------- the bot: plays the solver's shortest solution through the key path; with botMistake it first makes a
       wrong push that strands a crate, walks on a little, notices, and rewinds the whole detour with a held undo ---------- */
    function botStep() {
      var b = S.bot || (S.bot = { plan: null, i: 0, mistake: P.botMistake === 'on' || (S.B.level && S.B.level.botMistake) ? 'todo' : 'no', undo: 0, wait: 0 });
      if (S.solved) return;
      if (b.undo > 0) { if (S.anim && S.anim.kind === 'undo') return; b.undo--; S.undoHeld = b.undo > 0; doUndo('bot'); if (!b.undo) { S.undoHeld = false; b.wait = 380; } return; }
      if (b.detour && b.detour.length) { doMove(b.detour.shift(), 'bot'); if (!b.detour.length) { b.wait = 900; b.undo = b.detourN; } return; }
      if ((!b.plan || b.stale) && !S.hist.length && S.B.level && typeof S.B.level.solution === 'string' && S.B.level.solution) { b.plan = S.B.level.solution; b.i = 0; b.stale = false; }
      if (!b.plan || b.stale) {
        var r = solve(S.B, null, { from: { hero: S.hero, crates: cratesCells() }, maxNodes: 400000 });
        if (!r.solvable) { if (S.hist.length) { doUndo('bot'); b.plan = null; } else { b.stuck = true; } return; }
        b.plan = r.path; b.i = 0; b.stale = false;
      }
      if (b.i >= b.plan.length) { b.plan = null; return; }
      var dir = FROM_LETTER[b.plan.charAt(b.i)];
      if (b.mistake === 'todo' && b.i >= Math.floor(b.plan.length * 0.4)) {
        var wrong = findMistake();
        if (wrong) { b.mistake = 'done'; b.detour = wrong; b.detourN = wrong.length; doMove(b.detour.shift(), 'bot'); return; }
      }
      b.i++; doMove(dir, 'bot');
    }
    // a push from here that leaves a crate stuck, then up to four steps on: returns the key list or null
    function findMistake() {
      var cs = cratesCells();
      for (var d = 0; d < 4; d++) {
        var r = rules.move(S.B, S.hero, cs, DIR_NAMES[d]); if (!r.ok || !r.push) continue;
        if (!rules.dead(S.B, r.crates).dead || rules.solved(S.B, r.crates)) continue;
        var keys = [DIR_NAMES[d]], h = r.hero, c2 = r.crates;
        for (var s = 0; s < 4; s++) { var moved = false; for (var e = 0; e < 4 && !moved; e++) { var dn = [DIR_NAMES[d], 'up', 'down', 'left', 'right'][e]; var r2 = rules.move(S.B, h, c2, dn); if (r2.ok && !r2.push) { keys.push(dn); h = r2.hero; moved = true; } } }
        return keys;
      }
      return null;
    }

    /* ---------- update ---------- */
    function update(dt) {
      dt = num(dt, 0); if (!S || dt <= 0) return;
      clockMs += dt;
      for (var d in S.held) if (S.held[d]) S.heldT[d] = (S.heldT[d] || 0) + dt;
      if (S.undoHeld) S.heldT.undo = (S.heldT.undo || 0) + dt;
      if (S.solved) S.solvedT += dt;
      S.deadT += dt; S.idleT += dt; S.rewindT += dt;
      if (S.anim && S.anim.kind === 'undo') S.rwIn = (S.rwIn || 0) + dt; else if (!S.chainShown) S.rwIn = 0;
      // animation
      if (S.anim) {
        var A = S.anim; A.t += dt;
        if (A.kind === 'move' || A.kind === 'undo') {
          var rec = A.rec, tt = A.kind === 'move' ? Math.min(A.t, A.dur) : Math.max(0, A.dur - A.t);
          var hp = posOnPath(rec.heroPath, tt, A.w, A.s), dx = Math.abs(hp.x - S.hv.x) + Math.abs(hp.y - S.hv.y);
          S.walk += A.kind === 'move' ? dx : -dx; S.hv.x = hp.x; S.hv.y = hp.y;
          if (rec.crate) { var c = crateById(rec.crate); if (c) { var cp = posOnPath(rec.cratePath, tt, A.w, A.s); if (A.kind === 'move' && (Math.abs(cp.x - c.vx) + Math.abs(cp.y - c.vy)) > 0 && A.t <= dt) dust(c, rec.dir); c.vx = cp.x; c.vy = cp.y; } }
        }
        if (A.t >= A.dur) {
          S.anim = null; placeVisuals();
          if (A.kind === 'move' && A.rec.push) { var cc = crateById(A.rec.crate); if (cc && rules.onTarget(S.B, cc.cell)) S.fx.push({ k: 'ring', x: cc.vx + 8, y: cc.vy + 8, t: 0, dur: 420 }); }
          if (A.kind === 'undo') S.rewindT = 0;
          if (A.kind === 'undo' && S.restarting) { if (--S.restarting.left > 0 && S.hist.length) doUndo('restart', S.restarting.f); else S.restarting = null; }
        }
      }
      // next action, when idle: buffered key (edge-latched: a 0 ms tap still counts), held undo, held direction, route, bot
      if (!busy() && !S.restarting) {
        if (S.anim && S.anim.kind === 'bump' && S.buf.length === 0) { /* let the bump play */ }
        else {
          var a = S.buf.shift();
          if (a) { if (S.anim && S.anim.kind === 'bump') S.anim = null; act(a, 'key'); }
          else if (S.undoHeld && S.heldT.undo >= P.holdMs * 0.6 && S.hist.length && !auto) doUndo('hold');
          else if (S.route && S.route.length) { var rd = S.route.shift(); if (!S.solved) doMove(rd, 'tap'); if (!S.route.length) S.route = null; }
          else if (!auto && heldDir() && !S.solved) doMove(heldDir(), 'hold');
          else if (auto) { S.botWait += dt; var b = S.bot; var need = b && b.undo > 0 && !b.wait ? 0 : P.botMs + (b && b.wait ? b.wait : 0); if (S.botWait >= need) { S.botWait = 0; if (b) b.wait = 0; botStep(); } }
        }
      }
      if (!S.anim && !S.undoHeld && !S.restarting && S.chain > 0 && S.rewindT > 260) { S.chain = 0; S.chainShown = 0; S.rwIn = 0; }
      // fx
      for (var i = S.fx.length - 1; i >= 0; i--) { var f = S.fx[i]; f.t += dt; if (f.t >= f.dur) S.fx.splice(i, 1); }
      // crate glow follows "resting on a plate"
      S.crates.forEach(function (c) { var on = !busyCrate(c) && rules.onTarget(S.B, c.cell); c.lit = clamp(c.lit + (on ? dt / 220 : -dt / 160), 0, 1); });
    }
    function busyCrate(c) { return S.anim && S.anim.rec && S.anim.rec.crate === c.id && (S.anim.kind === 'move' || S.anim.kind === 'undo'); }
    function act(a, src) {
      if (a === 'undo') { S.bot && (S.bot.stale = true); return doUndo(src); }
      if (a === 'restart') { S.bot && (S.bot.stale = true); return doRestart(src); }
      if (S.solved) return false;
      if (S.bot) S.bot.stale = true;
      return doMove(a, src);
    }
    function dust(c, dir) {
      var v = DIRS[dir]; for (var i = 0; i < 3; i++) S.fx.push({ k: 'dust', x: c.vx + 8 - v[0] * 7 + (i - 1) * (v[1] ? 4 : 0), y: c.vy + 14 - v[1] * 6 + (i - 1) * (v[0] ? 2 : 0), vx: -v[0] * (0.6 + i * 0.2), vy: -v[1] * 0.5 - 0.3, t: 0, dur: 360 + i * 60 });
    }

    /* ---------- drawing: the world (world px, 16 per tile; ox, oy = where cell (0, 0) goes) ---------- */
    // walls with no floor among their 8 neighbours are solid rock: not drawn (the room keeps its own outline)
    function wallVis(B) {
      if (B._vis) return B._vis;
      var v = new Array(B.w * B.h);
      for (var i = 0; i < B.w * B.h; i++) {
        if (B.cells[i] !== 'wall') { v[i] = false; continue; }
        var x = i % B.w, y = (i / B.w) | 0, near = false;
        for (var dy = -1; dy <= 1 && !near; dy++) for (var dx = -1; dx <= 1 && !near; dx++) { var X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= B.w || Y >= B.h) continue; var d2 = B.tiles.byId[B.cells[Y * B.w + X]]; if (d2 && !d2.solid) near = true; }
        v[i] = near;
      }
      B._vis = v; return v;
    }
    // wall lanterns: on front faces (a floor tile below), spaced at least 3 tiles apart; they light after the plates
    function lanterns(B) {
      if (B._lan) return B._lan;
      var V = wallVis(B), out = [];
      for (var i = 0; i < B.w * B.h; i++) {
        if (!V[i]) continue; var dn = nextCell(B, i, 'down'); if (dn < 0 || B.tiles.byId[B.cells[dn]].solid) continue;
        var x = i % B.w, y = (i / B.w) | 0;
        if (hsh(x, y, 31) > 0.55) continue;
        if (out.some(function (j) { return Math.abs(j % B.w - x) + Math.abs(((j / B.w) | 0) - y) < 3; })) continue;
        out.push(i);
      }
      B._lan = out; return out;
    }
    function lanternLit(B, i) {
      if (!S.solved) return 0;
      var L = lanterns(B), k = L.indexOf(i), base = B.targets.length * 110 + 260;
      return clamp((S.solvedT - base - k * 70) / 200, 0, 1);
    }
    function wallMask(i) {
      var B = S.B, V = wallVis(B), x = i % B.w, y = (i / B.w) | 0, w = function (X, Y) { return X >= 0 && Y >= 0 && X < B.w && Y < B.h && V[Y * B.w + X]; };
      return (w(x, y - 1) ? 1 : 0) | (w(x + 1, y) ? 2 : 0) | (w(x, y + 1) ? 4 : 0) | (w(x - 1, y) ? 8 : 0);
    }
    function drawWorld(ctx, ox, oy) {
      if (!S || !ctx) return;
      try { drawWorldInner(ctx, Math.round(num(ox, 0)), Math.round(num(oy, 0))); } catch (e) { warn('drawWorld', e); }
    }
    function plateLit(i) {
      if (!S.solved || !S.solvedOrder) return 0;
      var k = S.solvedOrder.indexOf(i); if (k < 0) return 0;
      return clamp((S.solvedT - k * 110) / 160, 0, 1);
    }
    function drawWorldInner(ctx, ox, oy) {
      var B = S.B, i, x, y, t = clockMs;
      ctx.save(); ctx.imageSmoothingEnabled = false;
      // 1. floors, plates, custom tiles
      for (i = 0; i < B.w * B.h; i++) {
        var id = B.cells[i], d = B.tiles.byId[id]; if (!d || d.void || id === 'wall') continue;
        x = ox + (i % B.w) * 16; y = oy + ((i / B.w) | 0) * 16;
        var v = Math.floor(hsh(i % B.w, (i / B.w) | 0, 5) * 8);
        var fc = floorCanvas(v, d.color || null); if (fc) ctx.drawImage(fc, x, y);
        if (d.target) { var lit = plateLit(i) > 0.5, pc = plateCanvas(lit); if (pc) ctx.drawImage(pc, x, y); }
        if (typeof d.draw === 'function') { var same = {}; DIR_NAMES.forEach(function (dn) { var n = nextCell(B, i, dn); same[dn] = n >= 0 && B.cells[n] === id; }); ctx.save(); safe(d.draw, [ctx, x, y, { cx: i % B.w, cy: (i / B.w) | 0, hash: hsh(i % B.w, (i / B.w) | 0, 9), t: t, same: same, size: 16 }], 'tile ' + id); ctx.restore(); }
        // soft shadows cast by walls (light from the top left): under a wall above, right of a wall on the left
        var up = nextCell(B, i, 'up'), lf = nextCell(B, i, 'left');
        ctx.fillStyle = 'rgba(12,8,20,0.34)';
        if (up >= 0 && B.cells[up] === 'wall') ctx.fillRect(x, y, 16, 3);
        if (lf >= 0 && B.cells[lf] === 'wall') ctx.fillRect(x, y + (up >= 0 && B.cells[up] === 'wall' ? 3 : 0), 3, up >= 0 && B.cells[up] === 'wall' ? 13 : 16);
      }
      // 2. plate glow under crates and on the lit plates
      ctx.globalCompositeOperation = 'lighter';
      B.targets.forEach(function (ti) {
        var L = plateLit(ti), x2 = ox + (ti % B.w) * 16 + 8, y2 = oy + ((ti / B.w) | 0) * 16 + 8, gc = glowCanvas(16, 'rgba(110,240,220,0.55)');
        if (L > 0 && gc) { ctx.globalAlpha = L * (0.75 + 0.25 * Math.sin(t / 160 + ti)); ctx.drawImage(gc, x2 - 16, y2 - 16); }
      });
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      // 3. walls, crates and the hero, sorted by their base line
      var list = [];
      var VIS = wallVis(B);
      for (i = 0; i < B.w * B.h; i++) if (VIS[i]) list.push({ y: ((i / B.w) | 0) * 16 + 16, k: 0, i: i });
      S.crates.forEach(function (c) { list.push({ y: c.vy + 15, k: 1, c: c }); });
      list.push({ y: S.hv.y + 14.5, k: 2 });
      list.sort(function (a, b) { return a.y - b.y || a.k - b.k; });
      var LAN = lanterns(B), sh = shadowCanvas(), deadSet = {}; (S.dead.crates || []).forEach(function (c) { deadSet[c] = 1; });
      list.forEach(function (e) {
        if (e.k === 0) {
          var wc = wallCanvas(wallMask(e.i), Math.floor(hsh(e.i, 3, 7) * 4)), wx = ox + (e.i % B.w) * 16, wy = oy + ((e.i / B.w) | 0) * 16; if (wc) ctx.drawImage(wc, wx, wy);
          if (LAN.indexOf(e.i) >= 0) { var lc = lanternCanvas(lanternLit(B, e.i)); if (lc) ctx.drawImage(lc, wx + 4, wy + 5); }
        }
        else if (e.k === 1) {
          var c = e.c, cx = Math.round(ox + c.vx), cy = Math.round(oy + c.vy), st = c.lit > 0.5 ? 1 : (P.deadHints === 'on' && deadSet[c.cell] && !busyCrate(c) ? 2 : 0);
          if (sh) ctx.drawImage(sh, cx, cy + 11);
          var cc = crateCanvas(st); if (cc) ctx.drawImage(cc, cx, cy);
          if (c.lit > 0) { var g2 = glowCanvas(10, 'rgba(120,250,230,0.7)'); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = c.lit * 0.55; if (g2) ctx.drawImage(g2, cx + 8 - 10, cy + 6 - 10); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
        } else drawHero(ctx, ox, oy);
      });
      // 4. effects: dust, rings, dead-crate brackets, the solved light
      S.fx.forEach(function (f) {
        var q = f.t / f.dur;
        if (f.k === 'dust') { var r = 2 + q * 3; ctx.fillStyle = 'rgba(214,196,170,' + (0.7 * (1 - q)).toFixed(3) + ')'; ctx.fillRect(Math.round(ox + f.x + f.vx * f.t / 30 - r / 2), Math.round(oy + f.y + f.vy * f.t / 30 - r / 2), Math.round(r), Math.round(r)); }
        else if (f.k === 'ring') { ctx.strokeStyle = 'rgba(160,255,236,' + (0.9 * (1 - q)).toFixed(3) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(ox + f.x, oy + f.y, 5 + q * 9, 0, Math.PI * 2); ctx.stroke(); }
      });
      if (P.deadHints === 'on' && S.dead.dead && !busy()) {
        var pulse = 0.55 + 0.45 * Math.abs(Math.sin(S.deadT / 220));
        S.dead.crates.forEach(function (ci) {
          var c = null; S.crates.forEach(function (q) { if (q.cell === ci) c = q; }); if (!c) return;
          var bx = Math.round(ox + c.vx), by = Math.round(oy + c.vy); ctx.fillStyle = 'rgba(255,90,80,' + pulse.toFixed(3) + ')';
          [[-1, -1, 1, 1], [16, -1, -1, 1], [-1, 16, 1, -1], [16, 16, -1, -1]].forEach(function (q) { ctx.fillRect(q[2] > 0 ? bx + q[0] : bx + q[0] - 3, by + q[1], 4, 1); ctx.fillRect(bx + q[0], q[3] > 0 ? by + q[1] : by + q[1] - 3, 1, 4); });
        });
      }
      if (S.solved) drawSolvedLight(ctx, ox, oy);
      // lantern light: a warm pool on the floor below each lit lantern, with a slow flicker
      if (S.solved) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        LAN.forEach(function (li, n) {
          var L = lanternLit(B, li); if (L <= 0) return;
          var lx = ox + (li % B.w) * 16 + 8, ly = oy + ((li / B.w) | 0) * 16 + 10, fl = 0.85 + 0.15 * Math.sin(clockMs / 90 + n * 2.1) * Math.sin(clockMs / 37 + n);
          var g1 = glowCanvas(30, 'rgba(255,170,70,0.42)'), g2 = glowCanvas(8, 'rgba(255,230,160,0.9)');
          ctx.globalAlpha = L * fl; if (g1) ctx.drawImage(g1, lx - 30, ly - 22); if (g2) ctx.drawImage(g2, lx - 8, ly - 8);
        });
        ctx.restore();
      }
      // 5. the rewind look: a cool tint and rolling scan bands over the room while moves play backwards
      var rw = rewindAmount();
      if (rw > 0) {
        // only over the room (floor and the walls drawn), never over the dark outside
        var W = B.w * 16, H = B.h * 16, VV = wallVis(B), band = Math.floor((clockMs / 4) % (H + 24)) - 12, sc = Math.floor(clockMs / 12) % 4;
        for (i = 0; i < B.w * B.h; i++) {
          var dd = B.tiles.byId[B.cells[i]]; if (!(VV[i] || (dd && !dd.solid))) continue;
          var tx = ox + (i % B.w) * 16, ty = oy + ((i / B.w) | 0) * 16;
          ctx.fillStyle = 'rgba(70,110,200,' + (0.22 * rw).toFixed(3) + ')'; ctx.fillRect(tx, ty, 16, 16);
          ctx.fillStyle = 'rgba(200,230,255,' + (0.1 * rw).toFixed(3) + ')'; for (y = (4 - sc) % 4; y < 16; y += 4) ctx.fillRect(tx, ty + y, 16, 1);
          var by2 = oy + H - band; if (by2 + 5 > ty && by2 < ty + 16) { ctx.fillStyle = 'rgba(220,240,255,' + (0.14 * rw).toFixed(3) + ')'; ctx.fillRect(tx, Math.max(ty, by2), 16, Math.min(ty + 16, by2 + 5) - Math.max(ty, by2)); }
        }
      }
      ctx.restore();
    }
    function rewindAmount() { if (!S) return 0; var inA = clamp(S.rwIn / 90, 0, 1); if (S.anim && S.anim.kind === 'undo') return inA; return S.chainShown > 0 ? inA * clamp(1 - S.rewindT / 260, 0, 1) : 0; }
    function drawSolvedLight(ctx, ox, oy) {
      var B = S.B, t = S.solvedT;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      B.targets.forEach(function (ti, n) {
        var L = plateLit(ti); if (L <= 0) return;
        var x = ox + (ti % B.w) * 16 + 8, y = oy + ((ti / B.w) | 0) * 16 + 8, k = S.solvedOrder.indexOf(ti), age = t - k * 110;
        // a light column rising from the plate, brightest when it fires, then settling
        var hgt = Math.min(44, age / 8), a = clamp(1 - (age - 200) / 900, 0.32, 1) * L;
        var gr = ctx.createLinearGradient(0, y - hgt, 0, y); gr.addColorStop(0, 'rgba(120,255,230,0)'); gr.addColorStop(1, 'rgba(150,255,236,' + (0.55 * a).toFixed(3) + ')');
        ctx.fillStyle = gr; ctx.fillRect(x - 5, y - hgt, 10, hgt); ctx.fillStyle = 'rgba(230,255,250,' + (0.6 * a).toFixed(3) + ')'; ctx.fillRect(x - 1, y - hgt, 2, hgt);
        // sparks rising
        for (var s = 0; s < 4; s++) { var ph = ((age / 900) + s * 0.25 + hsh(ti, s, 3)) % 1, sx = x - 5 + Math.round(hsh(ti, s, 5) * 10), sy = y - ph * 34; ctx.fillStyle = 'rgba(220,255,245,' + (0.9 * (1 - ph) * L).toFixed(3) + ')'; ctx.fillRect(Math.round(sx), Math.round(sy), 1, 1 + (s & 1)); }
        // the flash ring when it fires
        if (age < 360) { var q = age / 360; ctx.strokeStyle = 'rgba(200,255,245,' + (1 - q).toFixed(3) + ')'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 6 + q * 14, 0, Math.PI * 2); ctx.stroke(); }
      });
      ctx.restore();
    }
    function heroPose() {
      var A = S.anim;
      if (A && (A.kind === 'move' || A.kind === 'undo')) return { pose: A.rec.push ? 'push' : 'walk', frame: Math.floor(((S.walk % 32) + 32) % 32 / 8) & 3, dir: A.rec.dir };
      return { pose: 'idle', frame: 0, dir: S.dir };
    }
    function drawHero(ctx, ox, oy) {
      var hp = heroPose(), bx = 0, by = 0, A = S.anim;
      if (A && A.kind === 'bump') { var v = DIRS[A.dir], q = Math.sin(Math.PI * clamp(A.t / A.dur, 0, 1)) * 2; bx = v[0] * q; by = v[1] * q; }
      var fx = Math.round(ox + S.hv.x + 8 + bx), fy = Math.round(oy + S.hv.y + 14 + by);
      var sh = shadowCanvas(); if (sh) ctx.drawImage(sh, fx - 8, fy - 3);
      var cv = heroCanvas(hp.dir, hp.pose, hp.frame); if (cv) ctx.drawImage(cv, fx - HERO.cx, fy - HERO.foot);
    }

    /* ---------- drawing: the HUD (CSS px; view = {w, h}) ---------- */
    function layout(view) {
      var W = num(view && view.w, 640), H = num(view && view.h, 360), s = clamp(P.ui, 0.6, 1.6), narrow = W < 560, R = {};
      var pad = Math.round((narrow ? 8 : 14) * s);
      R.title = { x: pad, y: pad, w: Math.min(narrow ? W - pad * 2 : 300 * s, W - pad * 2), h: Math.round((narrow ? 38 : 46) * s) };
      var cw = Math.round((narrow ? Math.min(W - pad * 2, 300) : 252) * s), ch = Math.round((narrow ? 40 : 46) * s);
      R.counts = narrow ? { x: pad, y: R.title.y + R.title.h + 6, w: W - pad * 2, h: ch } : { x: W - pad - cw, y: pad, w: cw, h: ch };
      var bh = Math.round((narrow ? 44 : 46) * s), bw = Math.round((narrow ? (W - pad * 2 - 10) / 2 : 150) * s);
      var by = H - pad - bh;
      R.undo = { x: narrow ? pad : Math.round(W / 2 - bw - 6), y: by, w: narrow ? Math.floor((W - pad * 2 - 10) / 2) : bw, h: bh };
      R.restart = { x: narrow ? W - pad - R.undo.w : Math.round(W / 2 + 6), y: by, w: R.undo.w, h: bh };
      R.hint = { x: Math.round(W / 2 - Math.min(W - pad * 2, 440 * s) / 2), y: by - Math.round(36 * s) - 8, w: Math.min(W - pad * 2, Math.round(440 * s)), h: Math.round(36 * s) };
      R.rewind = { x: Math.round(W / 2 - 86 * s), y: (narrow ? R.counts.y + R.counts.h : R.title.y + R.title.h) + 8, w: Math.round(172 * s), h: Math.round(34 * s) };
      if (!narrow) R.rewind.y = pad + 6;
      // the solved banner never covers the room: top centre between the panels on wide screens, the hint row on phones
      var bw2 = Math.min(W - 24, Math.round(400 * s), narrow ? W : R.counts.x - (R.title.x + R.title.w) - 24);
      R.banner = narrow || bw2 < 280 ? { x: R.hint.x, y: R.hint.y, w: R.hint.w, h: R.hint.h, one: true } : { x: Math.round(W / 2 - bw2 / 2), y: pad, w: bw2, h: Math.round(52 * s) };
      R.field = { x: 0, y: (narrow ? R.counts.y + R.counts.h : R.title.y + R.title.h) + 8, w: W, h: 0 };
      R.field.h = Math.max(40, R.hint.y - 6 - R.field.y);   // the hint row is always kept free: a hint never covers the room
      return R;
    }
    function uiRects(view) {
      if (!S) return [];
      var R = layout(view), out = [{ name: 'title', x: R.title.x, y: R.title.y, w: R.title.w, h: R.title.h }, { name: 'counts', x: R.counts.x, y: R.counts.y, w: R.counts.w, h: R.counts.h },
        { name: 'undo', x: R.undo.x, y: R.undo.y, w: R.undo.w, h: R.undo.h }, { name: 'restart', x: R.restart.x, y: R.restart.y, w: R.restart.w, h: R.restart.h }];
      if (rewindAmount() > 0) out.push({ name: 'rewind', x: R.rewind.x, y: R.rewind.y, w: R.rewind.w, h: R.rewind.h });
      if (hintText()) out.push({ name: 'hint', x: R.hint.x, y: R.hint.y, w: R.hint.w, h: R.hint.h });
      if (S.solved && uiFlags.banner && S.solvedT > 300) out.push({ name: 'banner', x: R.banner.x, y: R.banner.y, w: R.banner.w, h: R.banner.h });
      return out;
    }
    function hintText() {
      if (!S || S.solved) return null;
      if (P.deadHints === 'on' && S.dead.dead && !busy()) return 'A crate is stuck: press Z to undo';
      return null;
    }
    function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath(); }
    function panel(ctx, r, o) {
      o = o || {};
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, r.x + 1, r.y + 3, r.w, r.h, 8); ctx.fill();
      ctx.fillStyle = o.fill || PAL.panel; rr(ctx, r.x, r.y, r.w, r.h, 8); ctx.fill();
      ctx.strokeStyle = o.edge || PAL.edge; ctx.lineWidth = 2; rr(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,210,0.14)'; ctx.lineWidth = 1; rr(ctx, r.x + 4, r.y + 4, r.w - 8, r.h - 8, 5); ctx.stroke();
      ctx.restore();
    }
    function text(ctx, s, x, y, o) {
      o = o || {}; ctx.font = (o.weight || 700) + ' ' + Math.round(o.size || 14) + 'px ' + FONT; ctx.textAlign = o.align || 'left'; ctx.textBaseline = 'alphabetic';
      var max = o.max || 0; if (max) { var size = o.size || 14; while (ctx.measureText(s).width > max && size > (o.size || 14) * 0.72) { size -= 0.5; ctx.font = (o.weight || 700) + ' ' + size + 'px ' + FONT; } }
      if (o.shadow !== false) { ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillText(s, x, y + 1.5); }
      ctx.fillStyle = o.color || PAL.ink; ctx.fillText(s, x, y);
      return ctx.measureText(s).width;
    }
    function keyCap(ctx, x, y, label, h) {
      ctx.font = '800 ' + Math.round(h * 0.58) + 'px ' + FONT; var w = Math.max(h, ctx.measureText(label).width + h * 0.6);
      ctx.fillStyle = '#e8dcc0'; rr(ctx, x, y, w, h, 4); ctx.fill(); ctx.fillStyle = '#a8946e'; ctx.fillRect(x + 2, y + h - 3, w - 4, 2);
      ctx.fillStyle = '#2a1a22'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x + w / 2, y + h / 2); ctx.textBaseline = 'alphabetic';
      return w;
    }
    function icon(ctx, kind, x, y, s, col) {
      ctx.save(); ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, s / 7); ctx.lineCap = 'round';
      if (kind === 'rew') { for (var k = 0; k < 2; k++) { var x0 = x + k * s * 0.48; ctx.beginPath(); ctx.moveTo(x0 + s * 0.5, y); ctx.lineTo(x0, y + s / 2); ctx.lineTo(x0 + s * 0.5, y + s); ctx.closePath(); ctx.fill(); } }
      else if (kind === 'undo') { ctx.beginPath(); ctx.arc(x + s * 0.55, y + s * 0.58, s * 0.34, Math.PI * 1.05, Math.PI * 0.35, false); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x + s * 0.05, y + s * 0.38); ctx.lineTo(x + s * 0.32, y + s * 0.62); ctx.lineTo(x + s * 0.44, y + s * 0.28); ctx.closePath(); ctx.fill(); }
      else if (kind === 'restart') { ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s * 0.34, Math.PI * 0.3, Math.PI * 1.85, false); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x + s * 0.92, y + s * 0.18); ctx.lineTo(x + s * 0.9, y + s * 0.52); ctx.lineTo(x + s * 0.58, y + s * 0.36); ctx.closePath(); ctx.fill(); }
      else if (kind === 'crate') { ctx.fillStyle = '#b47e40'; ctx.fillRect(x, y + s * 0.1, s, s * 0.8); ctx.fillStyle = '#6e4222'; ctx.fillRect(x, y + s * 0.62, s, s * 0.28); ctx.strokeStyle = '#2a1a12'; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.5, y + s * 0.1 + 0.5, s - 1, s * 0.8 - 1); ctx.fillStyle = '#d8a840'; ctx.fillRect(x + 1, y + s * 0.1 + 1, 3, 3); ctx.fillRect(x + s - 4, y + s * 0.1 + 1, 3, 3); }
      else if (kind === 'step') { ctx.beginPath(); ctx.ellipse(x + s * 0.32, y + s * 0.62, s * 0.18, s * 0.28, -0.2, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(x + s * 0.7, y + s * 0.36, s * 0.18, s * 0.28, 0.2, 0, Math.PI * 2); ctx.fill(); }
      else if (kind === 'star') { ctx.beginPath(); for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? s * 0.22 : s * 0.5; ctx.lineTo(x + s / 2 + Math.cos(a) * rr2, y + s / 2 + Math.sin(a) * rr2); } ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
    function drawUI(ctx, view, o) {
      if (!S || !ctx) return;
      try { drawUIInner(ctx, view || { w: 640, h: 360 }, o || {}); } catch (e) { warn('drawUI', e); }
    }
    function drawUIInner(ctx, view, o) {
      var R = layout(view), s = clamp(P.ui, 0.6, 1.6), narrow = view.w < 560, nf = typeof o.num === 'function' ? o.num : function (key, v) { return v; };
      ctx.save();
      // level title
      panel(ctx, R.title);
      var lvl = o.label || ('Level ' + S.B.id);
      text(ctx, lvl.toUpperCase(), R.title.x + 14, R.title.y + R.title.h * (narrow ? 0.64 : 0.44) + 2, { size: (narrow ? 12 : 12) * s, weight: 800, color: PAL.gold, max: narrow ? 90 : R.title.w - 28 });
      if (narrow) text(ctx, S.B.name, R.title.x + 108 * s, R.title.y + R.title.h * 0.66, { size: 15 * s, weight: 800, max: R.title.w - 120 * s });
      else text(ctx, S.B.name, R.title.x + 14, R.title.y + R.title.h * 0.82, { size: 16 * s, weight: 800, max: R.title.w - 28 });
      // counters: moves, pushes, best (minimum from the solver data)
      panel(ctx, R.counts);
      var cols = P.showMin === 'on' && S.min != null ? 3 : 2, cw = R.counts.w / cols, cy = R.counts.y + R.counts.h / 2;
      var items = [['step', 'MOVES', nf('moves', S.moves)], ['crate', 'PUSHES', nf('pushes', S.pushes)]];
      if (cols === 3) items.push(['star', 'BEST', S.min]);
      items.forEach(function (it, n) {
        var x = R.counts.x + n * cw + 12 * s, is = 16 * s;
        icon(ctx, it[0], x, cy - is / 2, is, n === 2 ? PAL.gold : '#e8dcc0');
        text(ctx, it[1], x + is + 6, cy - 3 * s, { size: 11 * s, weight: 800, color: PAL.dim, max: cw - is - 16 });
        text(ctx, String(it[2]), x + is + 6, cy + 13 * s, { size: 16 * s, weight: 800, color: n === 2 ? PAL.gold : PAL.ink });
        if (n) { ctx.fillStyle = 'rgba(255,240,210,0.16)'; ctx.fillRect(R.counts.x + n * cw, R.counts.y + 8, 1, R.counts.h - 16); }
      });
      // Undo / Restart buttons (tap targets)
      if (o.buttons !== false) [['undo', 'Undo', 'Z', R.undo], ['restart', 'Restart', 'R', R.restart]].forEach(function (b) {
        var r = b[3], hot = b[0] === 'undo' && (rewindAmount() > 0 || (S.dead.dead && P.deadHints === 'on' && !S.solved));
        panel(ctx, r, { fill: hot ? 'rgba(40,58,96,0.92)' : PAL.panel, edge: hot ? PAL.accent : PAL.edge });
        var is = 18 * s, cap = narrow ? 0 : 1, tw;
        ctx.font = '800 ' + Math.round(15 * s) + 'px ' + FONT; tw = ctx.measureText(b[1]).width;
        var total = is + 8 + tw + (cap ? 8 + 24 * s : 0), x0 = r.x + (r.w - total) / 2;
        icon(ctx, b[0], x0, r.y + (r.h - is) / 2, is, hot ? PAL.accent : '#e8dcc0');
        text(ctx, b[1], x0 + is + 8, r.y + r.h / 2 + 5.5 * s, { size: 15 * s, weight: 800, color: hot ? '#ffffff' : PAL.ink });
        if (cap) keyCap(ctx, x0 + is + 16 + tw, r.y + (r.h - 22 * s) / 2, b[2], 22 * s);
      });
      // rewind pill
      var rw = rewindAmount();
      if (rw > 0) {
        ctx.globalAlpha = rw; panel(ctx, R.rewind, { fill: 'rgba(28,44,90,0.92)', edge: '#9cc8ff' });
        var pulse = 0.7 + 0.3 * Math.sin(clockMs / 70);
        icon(ctx, 'rew', R.rewind.x + 14 * s, R.rewind.y + (R.rewind.h - 16 * s) / 2, 16 * s, 'rgba(200,230,255,' + pulse.toFixed(3) + ')');
        text(ctx, 'REWIND', R.rewind.x + 44 * s, R.rewind.y + R.rewind.h / 2 + 5 * s, { size: 14 * s, weight: 900, color: '#e8f4ff' });
        text(ctx, '-' + S.chainShown, R.rewind.x + R.rewind.w - 14 * s, R.rewind.y + R.rewind.h / 2 + 5 * s, { size: 14 * s, weight: 900, color: '#9cc8ff', align: 'right' });
        ctx.globalAlpha = 1;
      }
      // hint (a stuck crate)
      var ht = hintText();
      if (ht) {
        var a2 = clamp(S.deadT / 200, 0, 1); ctx.globalAlpha = a2; panel(ctx, R.hint, { fill: 'rgba(70,20,28,0.9)', edge: PAL.warn });
        text(ctx, ht, R.hint.x + R.hint.w / 2, R.hint.y + R.hint.h / 2 + 5 * s, { size: 14 * s, weight: 800, align: 'center', color: '#ffe8e0', max: R.hint.w - 20 }); ctx.globalAlpha = 1;
      }
      // solved banner
      if (S.solved && uiFlags.banner && S.solvedT > 300) {
        var q = clamp((S.solvedT - 300) / 260, 0, 1), e = 1 - Math.pow(1 - q, 3), b = R.banner;
        ctx.globalAlpha = q; ctx.save(); ctx.translate(b.x + b.w / 2, b.y + b.h / 2); ctx.scale(0.9 + 0.1 * e, 0.9 + 0.1 * e); ctx.translate(-(b.x + b.w / 2), -(b.y + b.h / 2));
        panel(ctx, b, { fill: 'rgba(16,40,44,0.92)', edge: PAL.accent });
        if (b.one) { text(ctx, (o.solvedTitle || 'ALL PLATES LIT') + ':  ' + S.moves + ' moves' + (S.min != null && S.moves <= S.min ? ' (best!)' : ''), b.x + b.w / 2, b.y + b.h / 2 + 5 * s, { size: 14 * s, weight: 900, align: 'center', color: '#dffff6', max: b.w - 20 }); ctx.restore(); ctx.globalAlpha = 1; ctx.restore(); return; }
        text(ctx, o.solvedTitle || 'ALL PLATES LIT', b.x + b.w / 2, b.y + b.h * 0.47, { size: 19 * s, weight: 900, align: 'center', color: '#dffff6', max: b.w - 24 });
        var line = S.moves + ' moves, ' + S.pushes + ' pushes' + (S.min != null ? (S.moves <= S.min ? '  (best possible!)' : '  (best ' + S.min + ')') : '');
        text(ctx, line, b.x + b.w / 2, b.y + b.h * 0.47 + 18 * s, { size: 13 * s, weight: 700, align: 'center', color: PAL.gold, max: b.w - 24 });
        ctx.restore(); ctx.globalAlpha = 1;
      }
      ctx.restore();
    }
    // a tap on the HUD (CSS px): Undo / Restart buttons. Returns the action or null (then the host may map it to a tile)
    function tapUI(x, y, view) {
      var R = layout(view), inR = function (r) { return x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h; };
      if (inR(R.undo)) { key('undo'); return 'undo'; }
      if (inR(R.restart)) { key('restart'); return 'restart'; }
      return null;
    }

    /* ---------- read-only views ---------- */
    function state() {
      if (!S) return null;
      return { level: S.B.id, name: S.B.name, w: S.B.w, h: S.B.h, moves: S.moves, pushes: S.pushes, undos: S.undos, restarts: S.restarts, history: S.hist.length,
        solved: S.solved, solvedT: Math.round(S.solvedT), min: S.min, best: S.best, dead: S.dead.dead, deadCrates: S.dead.crates.map(xy),
        hero: { cell: xy(S.hero), x: +(S.hv.x + 8).toFixed(2), y: +(S.hv.y + 14).toFixed(2), dir: S.dir, pose: heroPose().pose, frame: heroPose().frame },
        crates: S.crates.map(function (c) { return { id: c.id, cell: xy(c.cell), x: +c.vx.toFixed(2), y: +c.vy.toFixed(2), onTarget: rules.onTarget(S.B, c.cell) }; }),
        targets: S.B.targets.map(xy), anim: S.anim ? S.anim.kind : null, rewinding: rewindAmount() > 0, chain: S.chainShown, busy: busy(), auto: auto,
        tile: S.B.cells[S.hero], t: Math.round(clockMs) };
    }
    function actors() {
      if (!S) return [];
      var hp = heroPose(), A = S.anim, out = [], tgt = null;
      if (A && A.rec && A.rec.push) tgt = A.rec.crate;
      var side = hp.dir === 'left' || hp.dir === 'right', h = { id: 'hero', x: +(S.hv.x + 8).toFixed(2), y: +(S.hv.y + 14).toFixed(2), facing: side ? hp.dir : hp.dir, target: tgt, pose: hp.pose, frame: hp.frame };
      if (A && A.kind === 'move') { var v = DIRS[A.rec.dir]; h.vx = v[0]; h.vy = v[1]; }
      if (!side) h.noFace = 'top-down ' + hp.dir + ' frame (no left / right side)';
      else if (A && A.kind === 'undo' && !tgt) h.noFace = 'rewind: the move plays backwards, the hero keeps the facing of that move';
      out.push(h);
      S.crates.forEach(function (c) { out.push({ id: c.id, x: +(c.vx + 8).toFixed(2), y: +(c.vy + 15).toFixed(2), facing: 'down', target: null, noFace: 'crate (no facing)' }); });
      return out;
    }
    function anchor(id) {
      if (!S) return null;
      if (id === 'hero') return { x: S.hv.x + 8, y: S.hv.y + 14, top: S.hv.y + 14 - 21, left: S.hv.x, w: 16, h: 22, footY: S.hv.y + 14 };
      var c = crateById(id); if (c) return { x: c.vx + 8, y: c.vy + 8, top: c.vy + 1, left: c.vx + 1, w: 14, h: 14, footY: c.vy + 15 };
      if (Array.isArray(id)) return { x: id[0] * 16 + 8, y: id[1] * 16 + 8, top: id[1] * 16, left: id[0] * 16, w: 16, h: 16, footY: id[1] * 16 + 16 };
      return null;
    }

    var inst = {
      version: VERSION, params: P, tiles: tiles,
      load: load, update: update, key: key, setHeld: setHeld, tapCell: tapCell, tapUI: tapUI,
      undo: function () { return key('undo'); }, restart: function () { return key('restart'); },
      setAuto: function (on) { auto = !!on; if (S) { S.bot = null; S.botWait = 0; if (!on) S.undoHeld = false; } }, auto: function () { return auto; },
      setBanner: function (on) { uiFlags.banner = !!on; },
      busy: busy, solved: function () { return !!(S && S.solved); }, solvedMs: function () { return S ? S.solvedT : 0; },
      drawWorld: drawWorld, drawUI: drawUI, layout: layout, uiRects: uiRects,
      size: function () { return S ? { w: S.B.w * 16, h: S.B.h * 16, cols: S.B.w, rows: S.B.h } : { w: 0, h: 0, cols: 0, rows: 0 }; },
      board: function () { return S ? S.B : null; }, cell: function (cx, cy) { return S && cx >= 0 && cy >= 0 && cx < S.B.w && cy < S.B.h ? S.B.cells[cy * S.B.w + cx] : null; },
      state: state, actors: actors, anchor: anchor, clock: function () { return clockMs; },
      history: function () { return S ? S.hist.map(function (r) { return LETTER[r.dir]; }).join('') : ''; },
      solve: function (o) { return S ? solve(S.B, null, { from: { hero: S.hero, crates: cratesCells() }, maxNodes: o && o.maxNodes }) : null; },
      _S: function () { return S; }
    };
    if (opt.level) load(opt.level, { computeMin: opt.computeMin !== false });
    return inst;
  }
