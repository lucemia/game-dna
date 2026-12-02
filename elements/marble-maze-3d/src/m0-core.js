/* GameDNA_MarbleMaze3D v1.0.0 (N-07 marble-maze-3d), Game DNA library.
   A tilting marble maze for three.js 0.149.0 (classic build, window.THREE). One global, no other dependencies, ASCII only.
   Works from file:// and http. The rules, physics, level checker and autoplay route need no THREE (they run in Node).

   What it owns: levels as text maps (walls, floor, holes, open sky, start, checkpoints, gems, the goal cup) plus moving
   platforms as data; the board tilt (eased toward the player's stick, capped); the marble physics in fixed 60 Hz steps
   (a rolling sphere on the tilted plane: gravity along the board, rolling drag, wall bounces, tipping over hole rims and
   edges, falling, respawning at the last checkpoint, riding platforms); gems, the goal that opens when every gem is
   taken, the level clock; an autoplay route (grid search over the map and the platforms, then a steering controller);
   a level checker (static rules + the autoplay run headless). The view part builds the board, the marble, the sky,
   lights, a camera that leans slightly with the board, particles, a 2D HUD helper, anchors and a text state.
   What the game owns: menus, the level list, input devices, the main loop.

   Contact rule: the marble's centre is always at the height of its support: r above the floor or a platform, or
   sqrt(r^2 - e^2) above a rim edge it is tipping over (e = how far the centre has left the support). A check measures the
   gap in world space from the drawn meshes. Determinism: everything that moves is stepped at a fixed 60 Hz; render() only
   draws. API: see module/README.md. */
(function (root) {
  'use strict';
  var VERSION = '1.0.0';
  var TAU = Math.PI * 2, DT = 1 / 60, SUB = 2;

  var DEFAULTS = {
    maxTilt: 14, tiltRate: 90, gravity: 18, drag: 0.35, maxSpeed: 6, bounce: 0.35, radius: 0.3, holeRadius: 0.4,
    fallMs: 950, spawnDrop: 1.3, gemsToOpen: 'all', camLean: 0.2, camDist: 4.0, camHeight: 7.4, fov: 50, palette: 'garden',
    marble: 'glass', shadows: 'soft', maxDpr: 2, botMistake: 'off', botSpeed: 2.6
  };

  // Map characters. '_' and ' ' are open sky (the marble falls), '#' a wall block, 'o' a hole in a floor tile.
  var CH = { wall: '#', floor: '.', hole: 'o', start: 'S', check: 'C', gem: '*', goal: 'G', sky: '_' };
  function floorLike(ch) { return ch === '.' || ch === 'S' || ch === 'C' || ch === '*' || ch === 'G' || ch === 'o'; }

  // ------------------------------------------------------------------ small helpers
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function num(v, d) { return v == null || v === '' || isNaN(+v) ? d : +v; }
  function smooth(f) { f = clamp(f, 0, 1); return f * f * (3 - 2 * f); }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function mergeParams(p) {
    var o = {}, k; for (k in DEFAULTS) o[k] = DEFAULTS[k];
    if (p) for (k in p) if (p[k] != null && p[k] !== '') o[k] = typeof DEFAULTS[k] === 'number' ? num(p[k], DEFAULTS[k]) : p[k];
    return o;
  }
  // quaternion helpers ([x, y, z, w]); the marble's spin is integrated in the step, so ?t= stills match play
  function qmul(a, b) {
    return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
      a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  }
  function qnorm(q) { var l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; }

  // ------------------------------------------------------------------ levels: text map + data -> compiled level
  // def = {id, name, map: [rows], movers: [{path: [[c, r], [c, r]], size: [w, h], period, pause, phase}], palette, par}
  function compile(def) {
    var rows = (def && def.map) || [], H = rows.length, W = 0, r, c;
    for (r = 0; r < H; r++) W = Math.max(W, rows[r].length);
    var g = [], gems = [], checks = [], holes = [], start = null, goal = null, floors = 0;
    for (r = 0; r < H; r++) {
      g.push([]);
      for (c = 0; c < W; c++) {
        var ch = rows[r].charAt(c) || '_'; if (ch === ' ') ch = '_';
        g[r].push(ch);
        if (floorLike(ch)) floors++;
        if (ch === 'S') start = [c, r]; else if (ch === 'G') goal = [c, r]; else if (ch === '*') gems.push([c, r]);
        else if (ch === 'C') checks.push([c, r]); else if (ch === 'o') holes.push([c, r]);
      }
    }
    var L = { def: def, id: def && def.id, name: (def && def.name) || 'Level', W: W, H: H, g: g, gems: gems, checks: checks, holes: holes,
      start: start, goal: goal, floors: floors, movers: [] };
    L.X = function (cc) { return cc + 0.5 - W / 2; };
    L.Z = function (rr) { return rr + 0.5 - H / 2; };
    L.cellOf = function (x, z) { return [Math.floor(x + W / 2), Math.floor(z + H / 2)]; };
    L.at = function (cc, rr) { return rr >= 0 && rr < H && cc >= 0 && cc < W ? g[rr][cc] : '_'; };
    ((def && def.movers) || []).forEach(function (m, i) {
      var p = m.path || [], A = p[0] || [0, 0], B = p[1] || A, sz = m.size || [1, 1];
      var T = Math.max(1, num(m.period, 6)), pause = clamp(num(m.pause, 1.4), 0, T / 2 - 0.2);
      L.movers.push({ i: i, id: m.id || 'mover' + i, A: [L.X(A[0]), L.Z(A[1])], B: [L.X(B[0]), L.Z(B[1])], cA: A.slice(), cB: B.slice(),
        w: num(sz[0], 1), h: num(sz[1], 1), T: T, pause: pause, phase: num(m.phase, 0) });
    });
    return L;
  }
  // a platform's centre and velocity at level time t (s): wait at A, glide to B (smoothstep), wait at B, glide back
  function moverAt(m, t) {
    var T = m.T, tt = (T - 2 * m.pause) / 2, u = ((t + m.phase * T) % T + T) % T, f, df = 0, from = m.A, to = m.B;
    if (u < m.pause) f = 0;
    else if (u < m.pause + tt) { var k = (u - m.pause) / tt; f = smooth(k); df = 6 * k * (1 - k) / tt; }
    else if (u < 2 * m.pause + tt) f = 1;
    else { var k2 = (u - 2 * m.pause - tt) / tt; f = 1 - smooth(k2); df = -6 * k2 * (1 - k2) / tt; }
    var dx = to[0] - from[0], dz = to[1] - from[1];
    return { x: from[0] + dx * f, z: from[1] + dz * f, vx: dx * df, vz: dz * df, f: f, still: df === 0, atA: f === 0, atB: f === 1 };
  }

  // ------------------------------------------------------------------ support: what holds the marble up at (x, z)
  // returns {e, nx, nz, kind, mover, hole}: e = how far the centre has left the supporting surface (0 = fully on it),
  // n = the direction it tips toward (away from the support); kind floor | mover | rim | none
  function rectDist(x, z, cx, cz, hw, hh) {
    var dx = Math.max(Math.abs(x - cx) - hw, 0), dz = Math.max(Math.abs(z - cz) - hh, 0);
    var qx = clamp(x, cx - hw, cx + hw), qz = clamp(z, cz - hh, cz + hh);
    return { d: Math.hypot(dx, dz), qx: qx, qz: qz };
  }
  function supportAt(S, x, z) {
    var L = S.L, P = S.P, i, best = null;
    for (i = 0; i < L.movers.length; i++) {
      var m = L.movers[i], mp = S.mp[i], hw = m.w / 2 - 0.02, hh = m.h / 2 - 0.02;
      var rd = rectDist(x, z, mp.x, mp.z, hw, hh);
      if (rd.d === 0) return { e: 0, kind: 'mover', mover: i, nx: 0, nz: 0, sx: mp.x, sz: mp.z };
      if (!best || rd.d < best.e) best = { e: rd.d, nx: (x - rd.qx) / (rd.d || 1), nz: (z - rd.qz) / (rd.d || 1), kind: 'rim', mover: i, edge: 'mover' };
    }
    var cl = L.cellOf(x, z), ch = L.at(cl[0], cl[1]);
    if (floorLike(ch)) {
      var isGoalOpen = ch === 'G' && S.goalOpen, R = ch === 'G' ? P.holeRadius : P.holeRadius;
      if (ch === 'o' || isGoalOpen) {
        var hx = L.X(cl[0]), hz = L.Z(cl[1]), d = Math.hypot(x - hx, z - hz);
        if (d >= R) return { e: 0, kind: 'floor', nx: 0, nz: 0 };
        var nx = d > 1e-6 ? (hx - x) / d : 1, nz = d > 1e-6 ? (hz - z) / d : 0;
        return { e: R - d, kind: 'rim', nx: nx, nz: nz, hole: ch === 'G' ? 'goal' : cl[0] + ',' + cl[1], hx: hx, hz: hz, R: R, edge: 'hole' };
      }
      return { e: 0, kind: 'floor', nx: 0, nz: 0 };
    }
    // over open sky (or a wall, which collisions keep the marble out of): nearest floor tile or platform edge
    for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
      var c2 = cl[0] + dc, r2 = cl[1] + dr; if (!floorLike(L.at(c2, r2))) continue;
      var rd2 = rectDist(x, z, L.X(c2), L.Z(r2), 0.5, 0.5);
      if (!best || rd2.d < best.e) best = { e: rd2.d, nx: (x - rd2.qx) / (rd2.d || 1), nz: (z - rd2.qz) / (rd2.d || 1), kind: 'rim', edge: 'tile', qx: rd2.qx, qz: rd2.qz };
    }
    return best || { e: 9, kind: 'none', nx: 0, nz: 0 };
  }

  // ------------------------------------------------------------------ the simulation state of one level
  function makeSim(def, params) {
    var P = mergeParams(params), L = compile(def), S = { P: P, L: L };
    S.reset = function () {
      S.t = 0; S.vt = 0; S.frame = 0; S.phase = 'play'; S.gemsGot = []; S.goalOpen = P.gemsToOpen === 'none' || !L.gems.length; S.falls = 0; S.bumps = 0;
      S.tilt = [0, 0]; S.target = [0, 0]; S.cp = L.start ? [L.X(L.start[0]), L.Z(L.start[1])] : [0, 0]; S.cpCell = L.start ? L.start.slice() : [0, 0]; S.cpIds = {};
      S.m = { x: S.cp[0], z: S.cp[1], y: P.radius, vx: 0, vz: 0, vy: 0, mode: 'roll', q: [0, 0, 0, 1], on: 'floor', mover: -1, e: 0, modeT: 0, spin: 0 };
      S.mp = L.movers.map(function (m) { return moverAt(m, 0); });
      S.events = []; S.rides = 0; S.rideMs = 0; S.clearAt = null; S.goalAt = null; S.tunnel = 0; S.maxGap = 0;
    };
    S.reset();
    return S;
  }
  function emit(S, ev) { ev.t = Math.round(S.t * 1000); ev.frame = S.frame; S.events.push(ev); }

  // one fixed step: stick = {x, y} in -1..1 (x: roll right, y: roll toward the camera) or null
  function stepSim(S, stick, dt) {
    dt = dt || DT; var P = S.P, L = S.L, m = S.m, r = P.radius, h = dt / SUB, k;
    var maxT = P.maxTilt * Math.PI / 180, rate = P.tiltRate * Math.PI / 180;
    S.frame++;
    var live = m.mode === 'roll' && S.phase === 'play';
    var sx = live && stick ? clamp(+stick.x || 0, -1, 1) : 0, sy = live && stick ? clamp(+stick.y || 0, -1, 1) : 0;
    var sl = Math.hypot(sx, sy); if (sl > 1) { sx /= sl; sy /= sl; }
    S.target = [sy * maxT, -sx * maxT];            // [about X (pitch), about Z (roll)]
    for (var sub = 0; sub < SUB; sub++) {
      for (k = 0; k < 2; k++) S.tilt[k] += clamp(S.target[k] - S.tilt[k], -rate * h, rate * h);
      S.vt += h;
      if (S.phase === 'ready') continue;
      if (S.phase !== 'clear') S.t += h;
      for (k = 0; k < L.movers.length; k++) S.mp[k] = moverAt(L.movers[k], S.t);
      if (m.mode === 'roll') rollStep(S, h);
      else if (m.mode === 'fall') fallStep(S, h);
      else if (m.mode === 'spawn') spawnStep(S, h);
      else if (m.mode === 'goal') goalStep(S, h);
    }
    if (m.mode === 'roll' && m.on === 'mover') S.rideMs += dt * 1000;
    if (S.phase === 'goal' && S.t - S.goalAt > 1.1) { S.phase = 'clear'; S.clearAt = S.t; S.clearVt = S.vt; emit(S, { type: 'clear', ms: Math.round(S.goalAt * 1000), gems: S.gemsGot.length, falls: S.falls }); }
  }
  function gLocal(S) {   // gravity in board coordinates (board rotation = Rx(pitch) * Rz(roll))
    var g = S.P.gravity, ax = S.tilt[0], az = S.tilt[1];
    return [-g * Math.cos(ax) * Math.sin(az), g * Math.sin(ax)];
  }
  function rollStep(S, h) {
    var P = S.P, L = S.L, m = S.m, r = P.radius, gl = gLocal(S), K = 5 / 7;
    // support before moving: carry on a platform
    var sp = supportAt(S, m.x, m.z);
    if (sp.kind === 'mover') { var mv = S.mp[sp.mover]; m.x += mv.vx * h; m.z += mv.vz * h; }
    var ax = K * gl[0], az = K * gl[1];
    if (sp.kind === 'rim') { var tip = K * P.gravity * (sp.e / r); ax += sp.nx * tip; az += sp.nz * tip; }
    m.vx += ax * h; m.vz += az * h;
    var dr = Math.max(0, 1 - P.drag * h); m.vx *= dr; m.vz *= dr;
    var sp2 = Math.hypot(m.vx, m.vz); if (sp2 > P.maxSpeed) { m.vx *= P.maxSpeed / sp2; m.vz *= P.maxSpeed / sp2; }
    var ox = m.x, oz = m.z;
    m.x += m.vx * h; m.z += m.vz * h;
    collideWalls(S);
    if (m.on === 'mover' && m.mover >= 0) collideDeck(S, m.mover);
    // spin: roll without slipping relative to the support (axis = up x velocity)
    var ddx = m.x - ox, ddz = m.z - oz, dl = Math.hypot(ddx, ddz);
    if (dl > 1e-7) { var ang = dl / r, s = Math.sin(ang / 2) / dl; m.q = qnorm(qmul([ddz * s, 0, -ddx * s, Math.cos(ang / 2)], m.q)); m.spin += ang; }
    // new support: height, transitions, falling
    var s3 = supportAt(S, m.x, m.z), was = m.on;
    m.e = s3.e;
    if (s3.kind === 'mover' || s3.kind === 'floor') { m.y = r; m.on = s3.kind; m.mover = s3.kind === 'mover' ? s3.mover : -1; }
    else if (s3.e < 0.72 * r) { m.y = Math.sqrt(r * r - s3.e * s3.e); m.on = 'rim'; m.rim = s3; }
    else {
      if (s3.hole === 'goal') { enterGoal(S, s3); return; }
      var fsp = Math.hypot(m.vx, m.vz); m.fallSpin = fsp > 1e-4 ? [m.vz / fsp, -m.vx / fsp, fsp / r] : [1, 0, 0];   // keep rolling the way it went
      m.mode = 'fall'; m.modeT = 0; m.vy = 0; m.fallInto = s3.edge === 'hole' ? [s3.hx, s3.hz] : null; m.fallN = [s3.nx, s3.nz]; m.on = 'air';
      S.falls++; emit(S, { type: 'fall', into: s3.edge === 'hole' ? 'hole' : 'edge', hole: s3.hole || null, x: m.x, z: m.z });
      return;
    }
    if (s3.kind === 'rim' && s3.hole === 'goal' && s3.e > 0.42 * r) { enterGoal(S, s3); return; }
    // velocity relative to the support: hop on / off a platform keeps the ground speed
    if (was !== m.on) {
      if (m.on === 'mover' && was !== 'mover') { var a = S.mp[m.mover]; S.rides++; emit(S, { type: 'board', mover: L.movers[m.mover].id }); m.vx -= a.vx; m.vz -= a.vz; m.lastMover = m.mover; }
      else if (was === 'mover' && m.on !== 'mover') { var b = S.mp[m.lastMover] || { vx: 0, vz: 0 }; emit(S, { type: 'alight', mover: L.movers[m.lastMover].id }); m.vx += b.vx; m.vz += b.vz; }
    }
    // pickups
    L.gems.forEach(function (gm, i) {
      if (S.gemsGot.indexOf(i) >= 0) return;
      if (Math.hypot(m.x - L.X(gm[0]), m.z - L.Z(gm[1])) < r + 0.22) {
        S.gemsGot.push(i); emit(S, { type: 'gem', gem: i, got: S.gemsGot.length, total: L.gems.length });
        if (!S.goalOpen && (P.gemsToOpen !== 'all' || S.gemsGot.length === L.gems.length)) { S.goalOpen = true; emit(S, { type: 'open' }); }
      }
    });
    L.checks.forEach(function (cp, i) {
      if (S.cpIds[i]) return;
      if (Math.hypot(m.x - L.X(cp[0]), m.z - L.Z(cp[1])) < 0.45) { S.cpIds[i] = 1; S.cp = [L.X(cp[0]), L.Z(cp[1])]; S.cpCell = cp.slice(); emit(S, { type: 'checkpoint', check: i }); }
    });
  }
  function collideWalls(S) {
    var L = S.L, m = S.m, r = S.P.radius, cl = L.cellOf(m.x, m.z), hit = 0;
    for (var it = 0; it < 2; it++) for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
      var c = cl[0] + dc, rr = cl[1] + dr; if (L.at(c, rr) !== '#') continue;
      var cx = L.X(c), cz = L.Z(rr), qx = clamp(m.x, cx - 0.5, cx + 0.5), qz = clamp(m.z, cz - 0.5, cz + 0.5);
      var dx = m.x - qx, dz = m.z - qz, d = Math.hypot(dx, dz);
      if (d >= r) continue;
      var nx, nz;
      if (d < 1e-9) { var px = m.x - cx, pz = m.z - cz; if (Math.abs(px) > Math.abs(pz)) { nx = px > 0 ? 1 : -1; nz = 0; } else { nx = 0; nz = pz > 0 ? 1 : -1; } d = 0; S.tunnel++; }
      else { nx = dx / d; nz = dz / d; }
      m.x += nx * (r - d); m.z += nz * (r - d);
      var vn = m.vx * nx + m.vz * nz;
      if (vn < 0) { m.vx -= (1 + S.P.bounce) * vn * nx; m.vz -= (1 + S.P.bounce) * vn * nz; if (-vn > hit) hit = -vn; }
    }
    if (hit > 0.6) { S.bumps++; emit(S, { type: 'bump', speed: +hit.toFixed(2), x: m.x, z: m.z }); }
  }
  // a platform deck has a low brass rim on every side; the gate facing the dock opens while it waits at that stop
  function deckGates(L, mv, mp) {
    var ax = mv.B[0] - mv.A[0], az = mv.B[1] - mv.A[1], al = Math.hypot(ax, az) || 1; ax /= al; az /= al;
    var open = mp.still && mp.atA ? [-ax, -az] : mp.still && mp.atB ? [ax, az] : null;
    return { open: open, ax: ax, az: az };
  }
  function collideDeck(S, i) {
    var L = S.L, m = S.m, mv = L.movers[i], mp = S.mp[i], gt = deckGates(L, mv, mp), lim = [mv.w / 2 - 0.2, mv.h / 2 - 0.2];
    var dx = m.x - mp.x, dz = m.z - mp.z, hit = 0;
    [[1, 0, 0], [-1, 0, 0], [0, 1, 1], [0, -1, 1]].forEach(function (sd) {
      if (gt.open && Math.abs(gt.open[0] - sd[0]) < 0.01 && Math.abs(gt.open[1] - sd[1]) < 0.01) return;
      var d = sd[0] ? dx * sd[0] : dz * sd[1], lm = lim[sd[2]];
      if (d <= lm) return;
      if (sd[0]) { m.x -= sd[0] * (d - lm); dx = m.x - mp.x; } else { m.z -= sd[1] * (d - lm); dz = m.z - mp.z; }
      var vn = sd[0] ? m.vx * sd[0] : m.vz * sd[1];
      if (vn > 0) { if (sd[0]) m.vx -= (1 + S.P.bounce) * vn * sd[0]; else m.vz -= (1 + S.P.bounce) * vn * sd[1]; hit = Math.max(hit, vn); }
    });
    if (hit > 0.6) { S.bumps++; emit(S, { type: 'bump', speed: +hit.toFixed(2), x: m.x, z: m.z, deck: mv.id }); }
  }
  function fallStep(S, h) {
    var m = S.m, P = S.P; m.modeT += h; m.vy -= P.gravity * 0.8 * h; m.y += m.vy * h;
    if (m.fallSpin && m.fallSpin[2] > 0) { var ang = m.fallSpin[2] * h, sn = Math.sin(ang / 2); m.q = qnorm(qmul([m.fallSpin[0] * sn, 0, m.fallSpin[1] * sn, Math.cos(ang / 2)], m.q)); m.spin += ang; m.fallSpin[2] *= 0.985; }
    if (m.fallInto) { var k = Math.min(1, 14 * h); m.x += (m.fallInto[0] - m.x) * k; m.z += (m.fallInto[1] - m.z) * k; m.vx *= 0.9; m.vz *= 0.9; }
    else { m.x += (m.vx + m.fallN[0] * 0.8) * h; m.z += (m.vz + m.fallN[1] * 0.8) * h; }
    if (m.modeT * 1000 >= P.fallMs) respawn(S);
  }
  function respawn(S) {
    var m = S.m, P = S.P;
    m.x = S.cp[0]; m.z = S.cp[1]; m.vx = m.vz = 0; m.vy = 0; m.y = P.radius + P.spawnDrop; m.mode = 'spawn'; m.modeT = 0; m.on = 'air'; m.mover = -1;
    S.tilt = [0, 0]; emit(S, { type: 'respawn', x: m.x, z: m.z, check: S.cpCell.slice() });
  }
  function spawnStep(S, h) {
    var m = S.m, P = S.P, r = P.radius; m.modeT += h; m.vy -= P.gravity * 0.8 * h; m.y += m.vy * h;
    if (m.y <= r) { m.y = r; if (m.vy < -1.2) { m.vy = -m.vy * 0.32; emit(S, { type: 'land', speed: +(-m.vy).toFixed(2) }); } else { m.vy = 0; m.mode = 'roll'; m.on = 'floor'; } }
  }
  function enterGoal(S, sp) {
    var m = S.m; m.mode = 'goal'; m.modeT = 0; m.on = 'air'; m.gx = sp.hx; m.gz = sp.hz; m.vy = 0; S.phase = 'goal'; S.goalAt = S.t;
    emit(S, { type: 'goal', ms: Math.round(S.t * 1000), gems: S.gemsGot.length, total: S.L.gems.length, falls: S.falls });
  }
  function goalStep(S, h) {
    var m = S.m, P = S.P, r = P.radius, k = Math.min(1, 10 * h), floorY = -0.42 + r;
    m.modeT += h; m.x += (m.gx - m.x) * k; m.z += (m.gz - m.z) * k;
    if (m.y > floorY) { m.vy -= P.gravity * 0.7 * h; m.y = Math.max(floorY, m.y + m.vy * h); if (m.y === floorY) m.vy = 0; }
  }

  // ------------------------------------------------------------------ the autoplay route: plan on the grid, then steer
  // Nodes: floor cells (holes excluded) and each platform's two stops. Edges: 4-neighbour floor steps; a dock edge from a floor
  // cell next to a stop onto the stop; a ride edge between the two stops of one platform.
  function graph(L) {
    var N = {}, key = function (c, r) { return c + ',' + r; };
    for (var r = 0; r < L.H; r++) for (var c = 0; c < L.W; c++) {
      var ch = L.g[r][c]; if (!floorLike(ch) || ch === 'o') continue;
      var k = key(c, r), adj = [];
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var c2 = c + d[0], r2 = r + d[1], ch2 = L.at(c2, r2); if (floorLike(ch2) && ch2 !== 'o') adj.push({ to: key(c2, r2), cost: 1 }); });
      N[k] = { c: c, r: r, adj: adj };
    }
    L.movers.forEach(function (m, i) {
      [['A', m.cA, m.cB], ['B', m.cB, m.cA]].forEach(function (s) {
        var k = 'm' + i + s[0]; N[k] = { c: s[1][0], r: s[1][1], adj: [{ to: 'm' + i + (s[0] === 'A' ? 'B' : 'A'), cost: 3, ride: i }], stop: s[0], mover: i };
      });
    });
    L.movers.forEach(function (m, i) {
      [['A', m.cA], ['B', m.cB]].forEach(function (s) {
        var hw = Math.floor(m.w / 2) + 1, hh = Math.floor(m.h / 2) + 1;
        [[hw, 0], [-hw, 0], [0, hh], [0, -hh]].forEach(function (d) {
          var c2 = s[1][0] + d[0], r2 = s[1][1] + d[1], k2 = key(c2, r2); if (!N[k2]) return;
          // the dock must face the platform across open sky or touch it directly
          N[k2].adj.push({ to: 'm' + i + s[0], cost: 2, dock: i }); N['m' + i + s[0]].adj.push({ to: k2, cost: 2, undock: i });
        });
      });
    });
    return N;
  }
  function bfs(N, from) {   // Dijkstra on small integer costs
    var dist = {}, prev = {}, open = [from]; dist[from] = 0;
    while (open.length) {
      var bi = 0; for (var i = 1; i < open.length; i++) if (dist[open[i]] < dist[open[bi]]) bi = i;
      var u = open.splice(bi, 1)[0];
      (N[u] ? N[u].adj : []).forEach(function (e) { var nd = dist[u] + e.cost; if (dist[e.to] == null || nd < dist[e.to]) { dist[e.to] = nd; prev[e.to] = u; open.push(e.to); } });
    }
    return { dist: dist, prev: prev };
  }
  function pathTo(res, to) { if (res.dist[to] == null) return null; var p = [to]; while (res.prev[p[0]] != null) p.unshift(res.prev[p[0]]); return p; }
  // gems in the order that makes the whole route shortest (all orders up to 6 gems), then the goal
  function planRoute(L, fromCell, gemsLeft) {
    var N = graph(L), key = function (c) { return c[0] + ',' + c[1]; }, from = key(fromCell);
    if (!N[from]) return { ok: false, why: 'the start is not on a floor tile' };
    var stops = gemsLeft.map(function (i) { return key(L.gems[i]); }), goal = L.goal ? key(L.goal) : null;
    if (!goal) return { ok: false, why: 'no goal' };
    var memo = {}, D = function (a) { return memo[a] || (memo[a] = bfs(N, a)); };
    var bestCost = Infinity, best = null;
    function perm(cur, left, cost, order) {
      if (cost >= bestCost) return;
      if (!left.length) { var dg = D(cur).dist[goal]; if (dg != null && cost + dg < bestCost) { bestCost = cost + dg; best = order.slice(); } return; }
      for (var i = 0; i < left.length; i++) { var d = D(cur).dist[left[i]]; if (d == null) continue; order.push(left[i]); perm(left[i], left.slice(0, i).concat(left.slice(i + 1)), cost + d, order); order.pop(); }
    }
    if (stops.length > 6) { // greedy beyond 6 gems
      var cur = from, left = stops.slice(), order = [], cost = 0;
      while (left.length) { var bj = -1; for (var j = 0; j < left.length; j++) { var dj = D(cur).dist[left[j]]; if (dj != null && (bj < 0 || dj < D(cur).dist[left[bj]])) bj = j; } if (bj < 0) break; cost += D(cur).dist[left[bj]]; cur = left[bj]; order.push(cur); left.splice(bj, 1); }
      if (!left.length && D(cur).dist[goal] != null) { best = order; bestCost = cost + D(cur).dist[goal]; }
    } else perm(from, stops, 0, []);
    if (!best) {
      var unreachable = stops.filter(function (s) { return D(from).dist[s] == null; });
      return { ok: false, why: unreachable.length ? 'gem at ' + unreachable[0] + ' cannot be reached' : 'the goal cannot be reached' };
    }
    var legs = [], at = from;
    best.concat([goal]).forEach(function (tgt) {
      var p = pathTo(D(at), tgt); legs.push(p); at = tgt;
    });
    // flatten into steps: {kind: 'move', cells: [...]}, {kind: 'board', mover}, {kind: 'ride', mover}, ...
    var steps = [], run = [];
    legs.forEach(function (p, li) {
      for (var i = 0; i < p.length; i++) {
        var n = N[p[i]];
        if (n.mover != null) {
          if (run.length) { steps.push({ kind: 'move', cells: run }); run = []; }
          var nxt = N[p[i + 1]];
          if (nxt && nxt.mover === n.mover) { steps.push({ kind: 'board', mover: n.mover, stop: n.stop }); steps.push({ kind: 'ride', mover: n.mover, to: nxt.stop }); i++; }
          continue;
        }
        if (!run.length || run[run.length - 1][0] !== n.c || run[run.length - 1][1] !== n.r) run.push([n.c, n.r]);
      }
      if (run.length) { steps.push({ kind: 'move', cells: run, stopAtEnd: true }); run = [run[run.length - 1]]; }
    });
    steps = steps.filter(function (s) { return s.kind !== 'move' || s.cells.length > 1 || s.stopAtEnd; });
    return { ok: true, cost: bestCost, order: best, steps: steps };
  }
  // corners of a cell path (keep the cells where the direction changes)
  function corners(cells) {
    if (cells.length < 3) return cells.slice();
    var out = [cells[0]];
    for (var i = 1; i < cells.length - 1; i++) {
      var a = cells[i - 1], b = cells[i], c = cells[i + 1];
      if ((b[0] - a[0]) !== (c[0] - b[0]) || (b[1] - a[1]) !== (c[1] - b[1])) out.push(b);
    }
    out.push(cells[cells.length - 1]); return out;
  }
  function makeBot(S) { return { plan: null, si: 0, wi: 0, wait: 0, mistake: S.P.botMistake === 'on' ? 'armed' : 'off', replans: 0 }; }
  function botReplan(S, B) {
    var L = S.L, cell = L.cellOf(S.m.x, S.m.z), left = [];
    for (var i = 0; i < L.gems.length; i++) if (S.gemsGot.indexOf(i) < 0) left.push(i);
    if (S.m.on === 'mover' && S.m.mover >= 0) {   // riding: plan from a floor cell next to the stop the platform waits at
      var mv = L.movers[S.m.mover], mp = S.mp[S.m.mover], st = mp.atA ? mv.cA : mv.cB, best = null;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var c = st[0] + d[0] * (Math.floor(mv.w / 2) + 1), r = st[1] + d[1] * (Math.floor(mv.h / 2) + 1), ch = L.at(c, r); if (!best && floorLike(ch) && ch !== 'o') best = [c, r]; });
      if (best) cell = best;
    }
    if (!floorLike(L.at(cell[0], cell[1])) || L.at(cell[0], cell[1]) === 'o') cell = S.cpCell.slice();
    B.plan = planRoute(L, cell, left); B.si = 0; B.wi = 0; B.replans++;
    if (B.plan.ok) B.plan.steps.forEach(function (s) { if (s.kind === 'move') s.pts = corners(s.cells).map(function (c) { return [L.X(c[0]), L.Z(c[1])]; }); });
  }
  // steer toward point (tx, tz) and arrive there at speed vEnd; returns the stick
  function steer(S, tx, tz, vEnd, vmax, base) {
    var P = S.P, m = S.m, amax = 5 / 7 * P.gravity * Math.sin(P.maxTilt * Math.PI / 180);
    var dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz), ux = d > 1e-6 ? dx / d : 0, uz = d > 1e-6 ? dz / d : 0;
    var bvx = base ? base[0] : 0, bvz = base ? base[1] : 0;
    var vd = Math.min(vmax, Math.sqrt(vEnd * vEnd + 2 * 0.55 * amax * d)); if (d < 0.04) vd = vEnd * d / 0.04;
    var wx = ux * vd + bvx, wz = uz * vd + bvz;
    var ax = 3.2 * (wx - m.vx), az = 3.2 * (wz - m.vz);
    return { x: clamp(ax / amax, -1, 1), y: clamp(az / amax, -1, 1), d: d };
  }
  function botInput(S, B) {
    var L = S.L, m = S.m, P = S.P;
    if (S.phase !== 'play') return { x: 0, y: 0 };
    if (m.mode !== 'roll') { B.plan = null; return { x: 0, y: 0 }; }
    if (!B.plan || B.dirty) {
      if (m.on === 'mover' && m.mover >= 0 && !S.mp[m.mover].still) return steer(S, S.mp[m.mover].x, S.mp[m.mover].z, 0, 0.8);   // ride to the next stop first
      B.dirty = false; botReplan(S, B);
    }
    if (!B.plan.ok) return { x: 0, y: 0 };
    if (B.gems !== S.gemsGot.length) { B.gems = S.gemsGot.length; }
    // the demo's deliberate slip: after the first gem, roll into the nearest hole once (then the route resumes from the checkpoint)
    if (B.mistake === 'armed' && S.gemsGot.length >= 1 && L.holes.length) {
      var bh = null, bd = 1e9; L.holes.forEach(function (hc) { var d = Math.hypot(L.X(hc[0]) - m.x, L.Z(hc[1]) - m.z); if (d < bd) { bd = d; bh = hc; } });
      if (bd < 3.2) { B.mistake = 'going'; B.hole = bh; }
    }
    if (B.mistake === 'going') { if (S.falls > 0) { B.mistake = 'done'; B.dirty = true; } else return steer(S, L.X(B.hole[0]), L.Z(B.hole[1]), 2.0, 2.6); }
    var st = B.plan.steps[B.si];
    if (!st) return steer(S, L.X(L.goal[0]), L.Z(L.goal[1]), 0, 1.2);
    var vmax = P.botSpeed;
    if (st.kind === 'move') {
      var pts = st.pts, last = pts.length - 1;
      if (B.wi === 0) B.wi = Math.min(1, last);
      var p = pts[B.wi], prev = pts[B.wi - 1] || pts[0];
      var isEnd = B.wi === last, vEnd = isEnd ? (st.stopAtEnd && B.si === B.plan.steps.length - 1 ? 0.6 : (B.plan.steps[B.si + 1] && B.plan.steps[B.si + 1].kind !== 'move' ? 0 : 0.5)) : 0.85;
      // cross-track: aim at the line from prev to p
      var lx = p[0] - prev[0], lz = p[1] - prev[1], ll = Math.hypot(lx, lz) || 1; lx /= ll; lz /= ll;
      var ex = m.x - prev[0], ez = m.z - prev[1], along = ex * lx + ez * lz, cross = ex * -lz + ez * lx;
      var aim = Math.min(ll, along + 0.6), tx = prev[0] + lx * aim, tz = prev[1] + lz * aim;
      var dEnd = Math.hypot(p[0] - m.x, p[1] - m.z);
      var o = steer(S, p[0], p[1], vEnd, vmax);
      // blend in cross-track correction
      var amax = 5 / 7 * P.gravity * Math.sin(P.maxTilt * Math.PI / 180), cv = -cross * 2.6 - (m.vx * -lz + m.vz * lx) * 1.4;
      o.x = clamp(o.x + (-lz * cv) / amax * 1.2, -1, 1); o.y = clamp(o.y + (lx * cv) / amax * 1.2, -1, 1);
      var reach = isEnd ? (vEnd === 0 ? 0.12 : 0.3) : 0.28;
      if (dEnd < reach && (!isEnd || vEnd > 0 || Math.hypot(m.vx, m.vz) < 0.35)) { if (isEnd) { B.si++; B.wi = 0; } else B.wi++; }
      void tx; void tz;
      return o;
    }
    var mv = L.movers[st.mover], mp = S.mp[st.mover];
    if (st.kind === 'board') {
      var stopX = st.stop === 'A' ? mv.A : mv.B, here = Math.hypot(mp.x - stopX[0], mp.z - stopX[1]) < 0.03 && mp.still;
      if (m.on === 'mover' && m.mover === st.mover) { B.si++; return steer(S, mp.x, mp.z, 0, 1.0); }
      if (!here) { B.boarding = false; var dock = B.plan.steps[B.si - 1]; var dp = dock && dock.pts ? dock.pts[dock.pts.length - 1] : [m.x, m.z]; return steer(S, dp[0], dp[1], 0, 1.0); }
      // the platform waits at this stop: roll on only if enough of its pause is left
      var u = ((S.t + mv.phase * mv.T) % mv.T + mv.T) % mv.T, tt = (mv.T - 2 * mv.pause) / 2, left = st.stop === 'A' ? mv.pause - u : (2 * mv.pause + tt) - u;
      if (!B.boarding && left < 0.75) { var dk = B.plan.steps[B.si - 1]; var dq = dk && dk.pts ? dk.pts[dk.pts.length - 1] : [m.x, m.z]; return steer(S, dq[0], dq[1], 0, 1.0); }
      B.boarding = true;
      return steer(S, mp.x, mp.z, 0, 1.8);
    }
    if (st.kind === 'ride') {
      var endX = st.to === 'A' ? mv.A : mv.B, arrived = Math.hypot(mp.x - endX[0], mp.z - endX[1]) < 0.03 && mp.still;
      if (m.on !== 'mover') { B.dirty = true; return { x: 0, y: 0 }; }
      if (arrived) { B.si++; B.wi = 0; return steer(S, mp.x, mp.z, 0, 1.0); }
      // hold the centre of the platform (relative velocity 0)
      var o2 = steer(S, mp.x, mp.z, 0, 0.8); return o2;
    }
    return { x: 0, y: 0 };
  }

  // ------------------------------------------------------------------ level checker (static rules + the autoplay run)
  function checkLevel(def, opts) {
    opts = opts || {}; var problems = [], L = compile(def), out = { id: def && def.id, name: def && def.name, problems: problems };
    if (!def || !def.map || !def.map.length) { problems.push('no map'); out.ok = false; return out; }
    var starts = 0, goals = 0; L.g.forEach(function (row) { row.forEach(function (ch) { if (ch === 'S') starts++; if (ch === 'G') goals++; if ('#.oSC*G_'.indexOf(ch) < 0) problems.push('unknown map character "' + ch + '"'); }); });
    if (starts !== 1) problems.push('needs exactly one start S (found ' + starts + ')');
    if (goals !== 1) problems.push('needs exactly one goal G (found ' + goals + ')');
    if (L.W > 24 || L.H > 24) problems.push('map larger than 24 x 24');
    L.movers.forEach(function (m) {
      var span = Math.abs(m.cA[0] - m.cB[0]) + Math.abs(m.cA[1] - m.cB[1]);
      if (m.cA[0] !== m.cB[0] && m.cA[1] !== m.cB[1]) problems.push(m.id + ': a platform moves along one row or one column');
      if (span < 1) problems.push(m.id + ': its two stops are the same cell');
      // the lane it travels must be open sky (a platform never passes through walls or floor)
      var steps = Math.max(1, span), bad = 0;
      for (var s = 0; s <= steps; s++) { var c = Math.round(m.cA[0] + (m.cB[0] - m.cA[0]) * s / steps), r = Math.round(m.cA[1] + (m.cB[1] - m.cA[1]) * s / steps); if (L.at(c, r) !== '_') bad++; }
      if (bad) problems.push(m.id + ': its lane crosses ' + bad + ' cell(s) that are not open sky');
      if ((m.T - 2 * m.pause) / 2 < 0.8) problems.push(m.id + ': too fast (less than 0.8 s per glide)');
    });
    if (!problems.length) {
      var plan = planRoute(L, L.start, L.gems.map(function (g, i) { return i; }));
      out.route = plan.ok ? { cost: plan.cost, gemOrder: plan.order, rides: plan.steps.filter(function (s) { return s.kind === 'ride'; }).length } : null;
      if (!plan.ok) problems.push('route: ' + plan.why);
      else {
        var r1 = simulate(def, { params: opts.params, maxSec: opts.maxSec || 150 }), r2 = simulate(def, { params: opts.params, maxSec: opts.maxSec || 150 });
        out.auto = { finished: r1.finished, ms: r1.ms, falls: r1.falls, gems: r1.gems, total: r1.total, rides: r1.rides, rideMs: r1.rideMs, bumps: r1.bumps, tunnel: r1.tunnel, maxGapMm: r1.maxGapMm, hash: r1.hash };
        if (!r1.finished) problems.push('autoplay did not reach the goal in ' + (opts.maxSec || 150) + ' s (gems ' + r1.gems + '/' + r1.total + ', falls ' + r1.falls + ')');
        if (r1.finished && r1.gems !== r1.total) problems.push('autoplay finished without every gem');
        if (r1.tunnel) problems.push('the marble went inside a wall ' + r1.tunnel + ' time(s)');
        if (r1.maxGapMm > 1) problems.push('the marble left its support by ' + r1.maxGapMm + ' mm');
        if (r1.hash !== r2.hash) problems.push('two runs ended differently (not deterministic)');
        if (opts.maxFalls != null && r1.falls > opts.maxFalls) problems.push('autoplay fell ' + r1.falls + ' times (allowed ' + opts.maxFalls + ')');
        if (def.par != null && r1.finished && r1.ms > def.par * 1000) problems.push('autoplay took ' + (r1.ms / 1000).toFixed(1) + ' s, over the par time ' + def.par + ' s');
      }
    }
    out.ok = !problems.length; return out;
  }
  // headless run of a level under the autoplay route
  function simulate(def, opts) {
    opts = opts || {}; var S = makeSim(def, opts.params), B = makeBot(S), maxF = Math.round((opts.maxSec || 150) * 60), f = 0, trace = opts.trace ? [] : null;
    for (; f < maxF && S.phase !== 'clear'; f++) {
      var inp = botInput(S, B); stepSim(S, inp, DT);
      var g = supportGap(S); if (g > S.maxGap) S.maxGap = g;
      if (trace && f % (opts.trace | 0 || 6) === 0) trace.push([+S.m.x.toFixed(3), +S.m.z.toFixed(3), S.m.mode, S.m.on]);
    }
    var h = 2166136261, str = [S.m.x, S.m.z, S.m.y, S.m.vx, S.m.vz, S.t, S.falls, S.gemsGot.join('.'), S.m.q.join(',')].join('|');
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return { finished: S.phase === 'clear', ms: S.goalAt != null ? Math.round(S.goalAt * 1000) : null, frames: f, falls: S.falls, gems: S.gemsGot.length, total: S.L.gems.length,
      rides: S.rides, rideMs: Math.round(S.rideMs), bumps: S.bumps, tunnel: S.tunnel, maxGapMm: +(S.maxGap * 1000).toFixed(3), hash: (h >>> 0).toString(16), events: opts.events ? S.events : undefined,
      replans: B.replans, trace: trace, plan: B.plan && B.plan.ok ? B.plan.order : null };
  }
  // gap between the marble and what holds it up, from the rule's geometry (the browser check measures the drawn meshes)
  function supportGap(S) {
    var m = S.m, r = S.P.radius; if (m.mode !== 'roll') return 0;
    var sp = supportAt(S, m.x, m.z);
    if (sp.kind === 'floor' || sp.kind === 'mover') return Math.abs(m.y - r);
    if (sp.kind === 'rim') return Math.abs(Math.hypot(sp.e, m.y) - r);
    return 0;
  }
