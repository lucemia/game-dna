
  /* ---------- geometry ---------- */
  function inPoly(poly, x, y) {
    var c = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  function bboxOf(pts) {
    var b = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
    for (var i = 0; i < pts.length; i++) { var p = pts[i]; if (p[0] < b.x0) b.x0 = p[0]; if (p[1] < b.y0) b.y0 = p[1]; if (p[0] > b.x1) b.x1 = p[0]; if (p[1] > b.y1) b.y1 = p[1]; }
    return b;
  }
  function segDist(x1, y1, x2, y2, px, py) {
    var dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy, u = l2 > 0 ? ((px - x1) * dx + (py - y1) * dy) / l2 : 0;
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    var qx = x1 + dx * u - px, qy = y1 + dy * u - py; return Math.sqrt(qx * qx + qy * qy);
  }
  function closedSegs(poly, t, out, kind, owner, e) {
    for (var i = 0; i < poly.length; i++) { var a = poly[i], b = poly[(i + 1) % poly.length]; out.push([a[0], a[1], b[0], b[1], t, kind, owner, e]); }
  }
  function openSegs(line, t, out, kind, owner, e) {
    for (var i = 0; i + 1 < line.length; i++) { var a = line[i], b = line[i + 1]; out.push([a[0], a[1], b[0], b[1], t, kind, owner, e]); }
  }

  /* ---------- obstacle types (a registry: built-ins here, more through options.types / GAME.addObstacle) ----------
     A type is plain functions of the obstacle's data o and the hole time t (frames since the hole started, fractional
     inside a frame). Everything must be a pure function of (o, t): no Math.random, no clock, no state.
       solid(o)        -> {segs: [[x1, y1, x2, y2, halfThickness]], circles: [[x, y, r]]}   shapes that never move
       moving(o, t, P) -> {segs: [...], circles: [...]}   shapes at time t (P = live parameters, e.g. P.millSpeed)
       ground(o, x, y) -> null | {decel, ax, ay, water}   optional ground effect at a point (units / s^2)
       bounce (0.2..1.3, default 0.78), kick (extra units / s along the normal on every hit, default 0)
       draw(ctx, o, t, info) under the ball, drawTop(ctx, o, t, info) over it (world units; info.hit = frames since the
       ball last hit it, info.P, info.shadow = a colour for cast shadows); box(o) -> {x, y, w, h} for anchors.
     The module computes a moving shape's surface velocity itself (finite difference over a quarter frame). */
  function millAngle(o, t, P) {
    var period = Math.max(0.6, num(o.period, 3.2)), dir = o.dir === -1 ? -1 : 1;
    return num(o.phase, 0) * TAU + dir * (t / FPS) * TAU / period * num(P && P.millSpeed, 1);
  }
  var TYPES = {
    windmill: {
      name: 'Windmill',
      solid: function (o) {
        var hs = o.house || [o.x - 17, o.y - 40, 34, 42], x = hs[0], y = hs[1], w = hs[2], h = hs[3], segs = [];
        closedSegs([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], 1.2, segs);
        return { segs: segs.map(function (s) { return [s[0], s[1], s[2], s[3], s[4]]; }), circles: [[o.x, o.y, 5]] };
      },
      moving: function (o, t, P) {
        var n = Math.max(2, Math.min(6, o.sails | 0 || 4)), L = num(o.r, 44), a0 = millAngle(o, t, P), segs = [];
        for (var i = 0; i < n; i++) { var a = a0 + i * TAU / n, c = Math.cos(a), s = Math.sin(a); segs.push([o.x + c * 6, o.y + s * 6, o.x + c * L, o.y + s * L, 3]); }
        return { segs: segs, circles: [] };
      },
      bounce: 0.62,
      box: function (o) { var L = num(o.r, 44); return { x: o.x - L, y: o.y - L, w: L * 2, h: L * 2 }; }
    },
    bumper: {
      name: 'Bumper',
      solid: function (o) { return { segs: [], circles: [[o.x, o.y, num(o.r, 8)]] }; },
      bounce: 0.95, kick: 70,
      box: function (o) { var r = num(o.r, 8); return { x: o.x - r, y: o.y - r, w: r * 2, h: r * 2 }; }
    }
  };

  /* ---------- the course: plain JSON, one object per hole (README "Holes are data") ---------- */
  var COURSE = /*@@COURSE@@*/;

  // Problems with a hole definition (empty list = fine). types = the obstacle registry the hole will be played with.
  function validate(hole, types) {
    var P = [], T = types || TYPES;
    function fin(v) { return typeof v === 'number' && isFinite(v); }
    function pt(p) { return p && p.length >= 2 && fin(p[0]) && fin(p[1]); }
    if (!hole || typeof hole !== 'object') return ['not an object'];
    if (!hole.id || typeof hole.id !== 'string') P.push('id missing');
    if (!hole.name) P.push('name missing');
    if (!(hole.par >= 1 && hole.par <= 9 && (hole.par | 0) === hole.par)) P.push('par must be an integer 1-9');
    if (!hole.outline || hole.outline.length < 3 || !hole.outline.every(pt)) { P.push('outline needs 3+ points'); return P; }
    if (!pt(hole.tee)) P.push('tee missing'); if (!pt(hole.cup)) P.push('cup missing');
    var bb = bboxOf(hole.outline);
    if (bb.x1 - bb.x0 > 520 || bb.y1 - bb.y0 > 400) P.push('outline larger than 520 x 400 units');
    (hole.walls || []).forEach(function (w, i) { if (!w || w.length < 2 || !w.every(pt)) P.push('walls[' + i + '] needs 2+ points'); });
    (hole.blocks || []).forEach(function (w, i) { if (!w || w.length < 3 || !w.every(pt)) P.push('blocks[' + i + '] needs 3+ points'); });
    (hole.zones || []).forEach(function (z, i) {
      if (!z || ['sand', 'slope', 'water'].indexOf(z.type) < 0) P.push('zones[' + i + '].type must be sand, slope or water');
      else if (!z.poly || z.poly.length < 3 || !z.poly.every(pt)) P.push('zones[' + i + '].poly needs 3+ points');
      else if (z.type === 'slope' && !pt(z.dir)) P.push('zones[' + i + '].dir missing');
    });
    (hole.obstacles || []).forEach(function (o, i) { if (!o || !T[o.type]) P.push('obstacles[' + i + ']: unknown type ' + (o && o.type)); else if (!fin(o.x) || !fin(o.y)) P.push('obstacles[' + i + ']: x, y missing'); });
    ['tee', 'cup'].forEach(function (k) {
      var p = hole[k]; if (!pt(p)) return;
      if (!inPoly(hole.outline, p[0], p[1])) P.push(k + ' outside the outline');
      (hole.blocks || []).forEach(function (b) { if (b && b.length > 2 && inPoly(b, p[0], p[1])) P.push(k + ' inside a block'); });
      (hole.zones || []).forEach(function (z) { if (z && z.type === 'water' && z.poly && inPoly(z.poly, p[0], p[1])) P.push(k + ' in water'); });
    });
    return P;
  }
