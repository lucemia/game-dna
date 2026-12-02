
  /* ---------- physics: circle vs. segments and circles, fixed 60 Hz frames, speed-based substeps ----------
     A hole is compiled once per (hole, types, parameters). The ball state is {x, y, vx, vy}. stepFrame() advances one
     60 Hz frame at hole time f (frames since the hole started); moving shapes are evaluated at f + s / n inside it. The
     same function drives live play, the preview, the shot search and the checks, so they always agree. */
  function compile(hole, types, P) {
    var T = types || TYPES, raw = [], circles = [], movers = [], groundObs = [], obs = [];
    closedSegs(hole.outline, WALL_T, raw, 'wall', 'wall', null);
    (hole.walls || []).forEach(function (w) { openSegs(w, WALL_T, raw, 'wall', 'wall', null); });
    (hole.blocks || []).forEach(function (b) { closedSegs(b, WALL_T, raw, 'wall', 'block', null); });
    (hole.obstacles || []).forEach(function (o, i) {
      var def = T[o.type]; if (!def) return;
      var id = o.id || (o.type + '-' + i), e = num(def.bounce, 0.78), kick = num(def.kick, 0);
      obs.push({ id: id, o: o, def: def, hit: -999 });
      var s = null; try { s = def.solid ? def.solid(o) : null; } catch (x) { s = null; }
      if (s) {
        (s.segs || []).forEach(function (q) { raw.push([q[0], q[1], q[2], q[3], num(q[4], 2), 'obstacle', id, e, kick]); });
        (s.circles || []).forEach(function (c) { circles.push({ x: c[0], y: c[1], r: c[2], owner: id, e: e, kick: kick }); });
      }
      if (def.moving) { var bx = null; try { bx = def.box ? def.box(o) : null; } catch (x) { bx = null; } movers.push({ id: id, o: o, def: def, e: e, kick: kick, box: bx }); }
      if (def.ground) groundObs.push({ id: id, o: o, def: def });
    });
    var segs = raw.map(function (q) {
      var dx = q[2] - q[0], dy = q[3] - q[1];
      return { x1: q[0], y1: q[1], x2: q[2], y2: q[3], dx: dx, dy: dy, l2: dx * dx + dy * dy, t: q[4], kind: q[5], owner: q[6], e: q[7] == null ? null : q[7], kick: q[8] || 0 };
    });
    var bb = bboxOf(hole.outline);
    var zones = (hole.zones || []).map(function (z, i) {
      var d = z.dir || [0, 0], l = Math.sqrt(d[0] * d[0] + d[1] * d[1]) || 1, f = num(z.force, 1) * 80 * num(P.slopeForce, 1);
      return { type: z.type, id: z.id || z.type + '-' + i, poly: z.poly, bb: bboxOf(z.poly), ax: z.type === 'slope' ? d[0] / l * f : 0, ay: z.type === 'slope' ? d[1] / l * f : 0 };
    });
    // broadphase: a uniform grid of 20-unit cells, each listing the static segments within reach of a ball centre in it
    var CS = 20, gx0 = bb.x0 - 30, gy0 = bb.y0 - 30, gnx = Math.ceil((bb.x1 - bb.x0 + 60) / CS) + 1, gny = Math.ceil((bb.y1 - bb.y0 + 60) / CS) + 1, cells = [];
    for (var c = 0; c < gnx * gny; c++) cells.push([]);
    segs.forEach(function (s, k) {
      var m = s.t + BALL_R + 2, i0 = Math.max(0, Math.floor((Math.min(s.x1, s.x2) - m - gx0) / CS)), i1 = Math.min(gnx - 1, Math.floor((Math.max(s.x1, s.x2) + m - gx0) / CS));
      var j0 = Math.max(0, Math.floor((Math.min(s.y1, s.y2) - m - gy0) / CS)), j1 = Math.min(gny - 1, Math.floor((Math.max(s.y1, s.y2) + m - gy0) / CS));
      for (var j = j0; j <= j1; j++) for (var i = i0; i <= i1; i++) if (segDist(s.x1, s.y1, s.x2, s.y2, gx0 + (i + 0.5) * CS, gy0 + (j + 0.5) * CS) < m + CS * 0.71) cells[j * gnx + i].push(k);
    });
    return {
      def: hole, id: hole.id, name: hole.name, par: hole.par, tee: hole.tee, cup: hole.cup, outline: hole.outline, blocks: hole.blocks || [],
      segs: segs, circles: circles, movers: movers, groundObs: groundObs, obs: obs, zones: zones, bb: bb, P: P,
      grid: { cs: CS, x0: gx0, y0: gy0, nx: gnx, ny: gny, cells: cells },
      decel: 115 / Math.max(0.2, num(P.greenSpeed, 1)), sandDecel: 620 * num(P.sandDrag, 1), wallE: num(P.bounce, 0.78), field: null
    };
  }

  function polyEdgeDist(poly, x, y) { var d = 1e9; for (var i = 0; i < poly.length; i++) { var a = poly[i], b = poly[(i + 1) % poly.length], q = segDist(a[0], a[1], b[0], b[1], x, y); if (q < d) d = q; } return d; }
  // ground under a point: friction (units / s^2), slope push, water
  function ground(H, x, y) {
    var g = { decel: H.decel, ax: 0, ay: 0, water: false, sand: false, slope: false };
    for (var i = 0; i < H.zones.length; i++) {
      var z = H.zones[i], b = z.bb;
      if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1 || !inPoly(z.poly, x, y)) continue;
      if (z.type === 'sand') { g.decel = H.sandDecel; g.sand = true; }
      else if (z.type === 'slope') { g.ax += z.ax; g.ay += z.ay; g.slope = true; }
      else if (z.type === 'water') { if (polyEdgeDist(z.poly, x, y) >= WATER_IN) g.water = true; }   // past the stone rim: the ball is over the water
    }
    for (var k = 0; k < H.groundObs.length; k++) {
      var o = H.groundObs[k], r = null; try { r = o.def.ground(o.o, x, y); } catch (e) { r = null; }
      if (!r) continue;
      if (r.decel != null) g.decel = num(r.decel, g.decel); g.ax += num(r.ax, 0); g.ay += num(r.ay, 0); if (r.water) g.water = true;
    }
    return g;
  }

  function hitSeg(H, b, x1, y1, x2, y2, th, e, vsx, vsy, kick, owner, kind, out) {
    var dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy, u = l2 > 0 ? ((b.x - x1) * dx + (b.y - y1) * dy) / l2 : 0;
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    var qx = x1 + dx * u, qy = y1 + dy * u, nx = b.x - qx, ny = b.y - qy, d2 = nx * nx + ny * ny, R = BALL_R + th;
    if (d2 >= R * R) return -1;
    var d = Math.sqrt(d2);
    if (d < 1e-7) { nx = -dy; ny = dx; d = Math.sqrt(l2) || 1; if (nx * b.vx + ny * b.vy > 0) { nx = -nx; ny = -ny; } }
    nx /= d; ny /= d;
    b.x = qx + nx * R; b.y = qy + ny * R;
    var rvx = b.vx - vsx, rvy = b.vy - vsy, vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      var tx = rvx - vn * nx, ty = rvy - vn * ny, vn2 = -vn * (e == null ? H.wallE : e) + (kick && -vn > 20 ? kick : 0);
      b.vx = nx * vn2 + tx * 0.97 + vsx; b.vy = ny * vn2 + ty * 0.97 + vsy;
      if (out && out.bumps && -vn > 18) out.bumps.push({ owner: owner, kind: kind, x: qx, y: qy, nx: nx, ny: ny, speed: -vn });
    }
    return u;
  }

  function collide(H, b, t, out) {
    var G = H.grid, i = Math.floor((b.x - G.x0) / G.cs), j = Math.floor((b.y - G.y0) / G.cs), k, s;
    for (var pass = 0; pass < 2; pass++) {
      if (i >= 0 && j >= 0 && i < G.nx && j < G.ny) {
        var list = G.cells[j * G.nx + i];
        for (k = 0; k < list.length; k++) { s = H.segs[list[k]]; hitSeg(H, b, s.x1, s.y1, s.x2, s.y2, s.t, s.e, 0, 0, s.kick, s.owner, s.kind, pass ? null : out); }
      }
      for (k = 0; k < H.circles.length; k++) {
        var c = H.circles[k], dx = b.x - c.x, dy = b.y - c.y, R = BALL_R + c.r, d2 = dx * dx + dy * dy;
        if (d2 >= R * R) continue;
        var d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d; b.x = c.x + nx * R; b.y = c.y + ny * R;
        var vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          var tx = b.vx - vn * nx, ty = b.vy - vn * ny, vn2 = -vn * c.e + (c.kick && -vn > 20 ? c.kick : 0);
          b.vx = nx * vn2 + tx * 0.97; b.vy = ny * vn2 + ty * 0.97;
          if (out && out.bumps && !pass && -vn > 18) out.bumps.push({ owner: c.owner, kind: 'obstacle', x: c.x + nx * c.r, y: c.y + ny * c.r, nx: nx, ny: ny, speed: -vn });
        }
      }
      for (k = 0; k < H.movers.length; k++) {
        var m = H.movers[k], bx = m.box;
        if (bx && (b.x < bx.x - 12 || b.y < bx.y - 12 || b.x > bx.x + bx.w + 12 || b.y > bx.y + bx.h + 12)) continue;
        var A = null, B = null; try { A = m.def.moving(m.o, t, H.P); B = m.def.moving(m.o, t + 0.25, H.P); } catch (e) { A = null; }
        if (!A) continue;
        var sa = A.segs || [], sb = (B && B.segs) || sa, ca = A.circles || [], cb = (B && B.circles) || ca, q;
        for (q = 0; q < sa.length; q++) {
          var g = sa[q], g2 = sb[q] || g, th = num(g[4], 2);
          // surface velocity at the contact: the same point of the shape a quarter frame later
          var dx2 = g[2] - g[0], dy2 = g[3] - g[1], l2 = dx2 * dx2 + dy2 * dy2, u = l2 > 0 ? clamp(((b.x - g[0]) * dx2 + (b.y - g[1]) * dy2) / l2, 0, 1) : 0;
          var px = g[0] + dx2 * u, py = g[1] + dy2 * u, p2x = g2[0] + (g2[2] - g2[0]) * u, p2y = g2[1] + (g2[3] - g2[1]) * u;
          var vsx = (p2x - px) * 4 * FPS, vsy = (p2y - py) * 4 * FPS;
          hitSeg(H, b, g[0], g[1], g[2], g[3], th, m.e, vsx, vsy, m.kick, m.id, 'obstacle', pass ? null : out);
        }
        for (q = 0; q < ca.length; q++) {
          var cc = ca[q], cc2 = cb[q] || cc;
          hitSeg(H, b, cc[0], cc[1], cc[0], cc[1], cc[2], m.e, (cc2[0] - cc[0]) * 4 * FPS, (cc2[1] - cc[1]) * 4 * FPS, m.kick, m.id, 'obstacle', pass ? null : out);
        }
      }
      i = Math.floor((b.x - G.x0) / G.cs); j = Math.floor((b.y - G.y0) / G.cs);
    }
  }

  function newBall(x, y, vx, vy) { return { x: x, y: y, vx: vx || 0, vy: vy || 0, still: 0, ax0: x, ay0: y, sand: false, slope: false }; }

  // One 60 Hz frame at hole time f. Returns null (rolling), 'rest', 'holed' or 'water'. out.bumps (if an array) collects contacts.
  function stepFrame(H, b, f, out) {
    var P = H.P, sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    var n = Math.max(1, Math.min(16, Math.ceil(sp / FPS / (BALL_R * 0.4)))), h = 1 / FPS / n, g = null, cx, cy, cd, v;
    for (var s = 0; s < n; s++) {
      var t = f + s / n;
      g = ground(H, b.x, b.y);
      if (g.water) return 'water';
      b.sand = g.sand; b.slope = g.slope;
      b.vx += g.ax * h; b.vy += g.ay * h;
      cx = H.cup[0] - b.x; cy = H.cup[1] - b.y; cd = Math.sqrt(cx * cx + cy * cy);
      if (cd < CUP_R + 2 && cd > 1e-6) { var pull = 360 * (1 - cd / (CUP_R + 2)); b.vx += cx / cd * pull * h; b.vy += cy / cd * pull * h; }
      v = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      var dv = g.decel * h;
      if (v <= dv) { b.vx = 0; b.vy = 0; } else { var k = (v - dv) / v; b.vx *= k; b.vy *= k; }
      b.x += b.vx * h; b.y += b.vy * h;
      collide(H, b, t, out);
      cx = H.cup[0] - b.x; cy = H.cup[1] - b.y; cd = Math.sqrt(cx * cx + cy * cy); v = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      if (cd < CUP_R - 2 && v < num(P.cupSpeed, 200)) return 'holed';
    }
    v = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    var push = g ? Math.sqrt(g.ax * g.ax + g.ay * g.ay) : 0;
    if (push < (g ? g.decel : H.decel) * 0.95) { if (v < 4) { b.vx = 0; b.vy = 0; return 'rest'; } b.still = 0; return null; }
    // a slope steeper than friction: rest when the ball has stayed within 1.2 units for 24 frames (pinned in a corner)
    var mx = b.x - b.ax0, my = b.y - b.ay0;
    if (mx * mx + my * my > 1.44) { b.ax0 = b.x; b.ay0 = b.y; b.still = 0; } else if (++b.still > 24) { b.vx = 0; b.vy = 0; return 'rest'; }
    return null;
  }

  // shot = [angle in half degrees (0 = +x, 180 = +y), power 1-100 (% of maxPower), wait frames]; from = {x, y, frame}
  // -> {x, y, frame, holed, water, timeout, path?, bumps?}. A water ball returns to `from` WATER_DELAY frames later.
  function shotVel(H, shot) { var a = (shot[0] | 0) * Math.PI / 360, p = clamp(shot[1] | 0, 1, 100) / 100 * num(H.P.maxPower, 430); return [Math.cos(a) * p, Math.sin(a) * p]; }
  function simulate(H, from, shot, opts) {
    opts = opts || {};
    var v = shotVel(H, shot), f = from.frame + (shot[2] | 0), b = newBall(from.x, from.y, v[0], v[1]);
    var path = opts.path ? [from.x, from.y] : null, out = { bumps: opts.bumps ? [] : null }, maxF = opts.maxFrames || MAX_FRAMES;
    for (var i = 0; i < maxF; i++) {
      var r = stepFrame(H, b, f, out);
      if (path) path.push(b.x, b.y);
      if (r === 'holed') return { holed: true, x: H.cup[0], y: H.cup[1], frame: f, path: path, bumps: out.bumps, shotFrame: from.frame + (shot[2] | 0) };
      if (r === 'water') return { water: true, x: from.x, y: from.y, wx: b.x, wy: b.y, frame: f + WATER_DELAY, path: path, bumps: out.bumps, shotFrame: from.frame + (shot[2] | 0) };
      if (r === 'rest') return { x: b.x, y: b.y, frame: f, path: path, bumps: out.bumps, shotFrame: from.frame + (shot[2] | 0) };
      if (opts.untilBumps && out.bumps && out.bumps.length >= opts.untilBumps) return { x: b.x, y: b.y, frame: f, path: path, bumps: out.bumps, cut: true };
      f++;
    }
    return { x: b.x, y: b.y, frame: f, timeout: !opts.maxFrames, cut: !!opts.maxFrames, path: path, bumps: out.bumps };
  }

  /* ---------- the shot search: proves a hole can be holed within par ----------
     A distance field (Dijkstra over 4-unit cells around walls, blocks and water; sand costs 3x) ranks resting balls.
     Breadth by strokes: from each kept position try every shot of a grid (3 degree steps x 12 powers) plus a fine fan
     toward the cup (1 degree x 24 powers), at a few waits when the hole has moving obstacles; keep the best `beam`
     distinct positions; the first holed shot ends the search (fewest strokes the search can find). Deterministic. */
  function heapPush(h, k, v) { h.push([k, v]); var i = h.length - 1; while (i > 0) { var p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; var t = h[p]; h[p] = h[i]; h[i] = t; i = p; } }
  function heapPop(h) { var top = h[0], last = h.pop(); if (h.length) { h[0] = last; var i = 0; for (;;) { var l = i * 2 + 1, r = l + 1, m = i; if (l < h.length && h[l][0] < h[m][0]) m = l; if (r < h.length && h[r][0] < h[m][0]) m = r; if (m === i) break; var t = h[m]; h[m] = h[i]; h[i] = t; i = m; } } return top; }
  function field(H) {
    if (H.field) return H.field;
    var cs = 4, bb = H.bb, x0 = bb.x0, y0 = bb.y0, nx = Math.ceil((bb.x1 - x0) / cs) + 1, ny = Math.ceil((bb.y1 - y0) / cs) + 1, N = nx * ny;
    var cost = new Float64Array(N), dist = new Float64Array(N), i, j, k;
    for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) {
      var x = x0 + i * cs, y = y0 + j * cs, c = 1;
      if (!inPoly(H.outline, x, y)) c = 0;
      for (k = 0; c && k < H.blocks.length; k++) if (inPoly(H.blocks[k], x, y)) c = 0;
      for (k = 0; c && k < H.segs.length; k++) { var s = H.segs[k]; if (segDist(s.x1, s.y1, s.x2, s.y2, x, y) < BALL_R + s.t - 0.5) c = 0; }
      for (k = 0; c && k < H.circles.length; k++) { var q = H.circles[k]; if (Math.sqrt((x - q.x) * (x - q.x) + (y - q.y) * (y - q.y)) < BALL_R + q.r - 0.5) c = 0; }
      if (c) { var g = ground(H, x, y); if (g.water) c = 0; else if (g.sand) c = 3; }
      cost[j * nx + i] = c; dist[j * nx + i] = 1e9;
    }
    var ci = clamp(Math.round((H.cup[0] - x0) / cs), 0, nx - 1), cj = clamp(Math.round((H.cup[1] - y0) / cs), 0, ny - 1), hp = [];
    dist[cj * nx + ci] = 0; heapPush(hp, 0, cj * nx + ci);
    var D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
    while (hp.length) {
      var top = heapPop(hp), d = top[0], id = top[1]; if (d > dist[id]) continue;
      var ii = id % nx, jj = (id - ii) / nx;
      for (k = 0; k < 8; k++) {
        var a = ii + D[k][0], bj = jj + D[k][1]; if (a < 0 || bj < 0 || a >= nx || bj >= ny) continue;
        var n2 = bj * nx + a; if (!cost[n2]) continue;
        var nd = d + D[k][2] * cs * (cost[n2] + cost[id]) / 2; if (nd < dist[n2]) { dist[n2] = nd; heapPush(hp, nd, n2); }
      }
    }
    H.field = { cs: cs, x0: x0, y0: y0, nx: nx, ny: ny, dist: dist, cost: cost };
    return H.field;
  }
  function fieldAt(F, x, y) {
    var i = Math.round((x - F.x0) / F.cs), j = Math.round((y - F.y0) / F.cs), best = 1e9;
    for (var r = 0; r <= 3 && best >= 1e9; r++) for (var dj = -r; dj <= r; dj++) for (var di = -r; di <= r; di++) {
      var a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= F.nx || b >= F.ny) continue;
      var d = F.dist[b * F.nx + a] + (Math.abs(di) + Math.abs(dj)) * F.cs; if (d < best) best = d;
    }
    return best;
  }
  var GRID_POWERS = [8, 14, 20, 27, 34, 42, 50, 59, 68, 78, 89, 100];
  function shotList(H, node, waits) {
    var list = [], seen = {}, w, a, p, k;
    var ta = Math.round(Math.atan2(H.cup[1] - node.y, H.cup[0] - node.x) * 360 / Math.PI);
    for (k = 0; k < waits.length; k++) {
      w = waits[k];
      for (a = -20; a <= 20; a += 2) for (p = 6; p <= 100; p += 4) add(((ta + a) % 720 + 720) % 720, p, w);
      for (a = 0; a < 720; a += 6) for (p = 0; p < GRID_POWERS.length; p++) add(a, GRID_POWERS[p], w);
    }
    function add(a, p, w) { var key = a * 1000 + p + w * 100000; if (seen[key]) return; seen[key] = 1; list.push([a, p, w]); }
    return list;
  }
  function solve(H, opts) {
    opts = opts || {};
    var maxS = opts.maxStrokes || H.par, minS = opts.minStrokes || 1, K = opts.beam || 5, F = field(H), sims = 0, P = H.P;
    var waits = opts.waits || (H.movers.length ? [0, 12, 24, 36] : [0]);
    var start = opts.from ? { x: opts.from.x, y: opts.from.y, frame: opts.from.frame, plan: [], trace: [] } : { x: H.tee[0], y: H.tee[1], frame: num(P.intro, 72), plan: [], trace: [] };
    var frontier = [start], budget = opts.budget || 400000, best = { d: fieldAt(F, start.x, start.y), node: start };
    for (var depth = 1; depth <= maxS; depth++) {
      var cands = [];
      for (var n = 0; n < frontier.length; n++) {
        var node = frontier[n], shots = shotList(H, node, waits);
        for (var s = 0; s < shots.length; s++) {
          if (sims >= budget) return { ok: false, strokes: null, plan: null, sims: sims, best: best.d, budget: true };
          var r = simulate(H, node, shots[s]); sims++;
          if (r.holed && depth < minS) continue;
          if (r.holed) {
            var plan = node.plan.concat([shots[s]]);
            return { ok: plan.length <= H.par, strokes: plan.length, plan: plan, trace: node.trace.concat([[r.x, r.y, r.frame]]), sims: sims };
          }
          if (r.water || r.timeout) continue;
          var d = fieldAt(F, r.x, r.y);
          cands.push({ x: r.x, y: r.y, frame: r.frame + num(P.gap, 54), plan: node.plan.concat([shots[s]]), trace: node.trace.concat([[r.x, r.y, r.frame]]), d: d });
        }
      }
      var buckets = {}, keep = [];
      cands.sort(function (a, b) { return a.d - b.d; });
      for (var c = 0; c < cands.length && keep.length < K; c++) { var key = Math.floor(cands[c].x / 14) + ',' + Math.floor(cands[c].y / 14); if (buckets[key]) continue; buckets[key] = 1; keep.push(cands[c]); }
      if (!keep.length) break;
      if (keep[0].d < best.d) best = { d: keep[0].d, node: keep[0] };
      frontier = keep;
    }
    return { ok: false, strokes: null, plan: null, sims: sims, best: best.d };
  }
  // replay a stored plan: -> {holed, strokes, rests}
  function replay(H, plan) {
    var node = { x: H.tee[0], y: H.tee[1], frame: num(H.P.intro, 72) }, rests = [];
    for (var i = 0; i < plan.length; i++) {
      var r = simulate(H, node, plan[i]); rests.push([r.x, r.y, r.frame, r.water ? 'water' : r.holed ? 'holed' : '']);
      if (r.holed) return { holed: true, strokes: i + 1, rests: rests };
      node = { x: r.x, y: r.y, frame: r.frame + num(H.P.gap, 54) };
    }
    return { holed: false, strokes: plan.length, rests: rests };
  }
