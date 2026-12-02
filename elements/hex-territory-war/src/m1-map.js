
  /* =====================================================================================================
     Hex grid: pointy-top, "odd-r" offset rows (odd rows shifted half a hex right). World px, y down.
     Directions: 0 E, 1 SE, 2 SW, 3 W, 4 NW, 5 NE. Edge d runs from corner d to corner d + 1. */
  var NB = [
    [[1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]],   // even rows
    [[1, 0], [1, 1], [0, 1], [-1, 0], [0, -1], [1, -1]]      // odd rows
  ];
  function makeGrid(cols, rows, R) {
    var W = SQRT3 * R, H = 1.5 * R, ox = W / 2 + 2, oy = R + 2, corners = [];
    for (var k = 0; k < 6; k++) { var a = (60 * k - 30) * Math.PI / 180; corners.push([R * Math.cos(a), R * Math.sin(a)]); }
    return {
      R: R, W: W, H: H, cols: cols, rows: rows, size: cols * rows, corners: corners, ox: ox, oy: oy,
      worldW: W * (cols + 0.5) + 4, worldH: H * (rows - 1) + 2 * R + 4,
      cx: function (i) { var r = (i / cols) | 0; return ox + W * ((i % cols) + 0.5 * (r & 1)); },
      cy: function (i) { return oy + H * ((i / cols) | 0); },
      col: function (i) { return i % cols; }, row: function (i) { return (i / cols) | 0; },
      neighbour: function (i, d) {
        var c = i % cols, r = (i / cols) | 0, s = NB[r & 1][d], nc = c + s[0], nr = r + s[1];
        return nc < 0 || nr < 0 || nc >= cols || nr >= rows ? -1 : nr * cols + nc;
      },
      // pixel -> hex: axial fractional coordinates, cube rounding, back to odd-r offset
      cellAt: function (x, y) {
        x -= ox; y -= oy;
        var q = (SQRT3 / 3 * x - y / 3) / R, r = (2 / 3 * y) / R;
        var rx = Math.round(q), rz = Math.round(r), ry = Math.round(-q - r);
        var dx = Math.abs(rx - q), dy = Math.abs(ry - (-q - r)), dz = Math.abs(rz - r);
        if (dx > dy && dx > dz) rx = -ry - rz; else if (dy <= dz) rz = -rx - ry;
        var row = rz, col = rx + ((row - (row & 1)) >> 1);
        return col < 0 || row < 0 || col >= cols || row >= rows ? -1 : row * cols + col;
      }
    };
  }

  /* =====================================================================================================
     Terrain table. Land terrains carry a placement rule checked in `order` (lowest first; the first match wins, plains is
     the fallback): elevMin / elevMax / moistMin / moistMax are percentiles (0..1) among the land cells, coast true = only
     cells touching the sea, false = only inland cells. defense multiplies the defender edge of a region whose main terrain
     it is; cost slows the region flood fill (borders follow ridges and woods). A custom terrain may give draw(ctx, x, y,
     r, info) for its glyph; info = {cell, t, seed, terrain}. */
  var TERRAINS = {
    deep: { name: 'Deep sea', water: true, color: '#1b4566' },
    shallow: { name: 'Shallows', water: true, color: '#2c7898' },
    lake: { name: 'Lake', water: true, color: '#3a87ac' },
    mountain: { name: 'Mountains', color: '#8f8579', defense: 1.55, cost: 2.6, glyph: 'mountain', order: 30, rule: { elevMin: 0.88 } },
    hills: { name: 'Hills', color: '#b59c66', defense: 1.3, cost: 1.5, glyph: 'hills', order: 40, rule: { elevMin: 0.68 } },
    beach: { name: 'Beach', color: '#e2cf96', defense: 0.95, cost: 1, glyph: 'beach', order: 60, rule: { coast: true, elevMax: 0.3, moistMax: 0.6 } },
    forest: { name: 'Forest', color: '#5d8c44', defense: 1.15, cost: 1.3, glyph: 'forest', order: 70, rule: { moistMin: 0.62 } },
    grass: { name: 'Grassland', color: '#94b862', defense: 1, cost: 1, glyph: 'grass', order: 80, rule: { moistMin: 0.36 } },
    plains: { name: 'Plains', color: '#c7c07c', defense: 1, cost: 1, glyph: 'plains', order: 99, rule: {} }
  };

  // a small binary heap of [priority, value]
  function Heap() { this.a = []; }
  Heap.prototype.push = function (p, v) { var a = this.a; a.push([p, v]); var i = a.length - 1; while (i > 0) { var j = (i - 1) >> 1; if (a[j][0] <= a[i][0]) break; var t = a[i]; a[i] = a[j]; a[j] = t; i = j; } };
  Heap.prototype.pop = function () {
    var a = this.a, top = a[0], last = a.pop();
    if (a.length) { a[0] = last; var i = 0; for (;;) { var l = 2 * i + 1, r = l + 1, m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; var t = a[i]; a[i] = a[m]; a[m] = t; i = m; } }
    return top;
  };
  Heap.prototype.size = function () { return this.a.length; };

  /* ---------- names: invented syllables (checked against nothing real; regenerate with another seed if one clashes) ---------- */
  var SYL_A = ['Ash', 'Bryn', 'Cael', 'Dor', 'Eld', 'Fen', 'Gal', 'Hal', 'Isk', 'Kel', 'Lor', 'Mar', 'Nor', 'Orm', 'Pel', 'Quel', 'Ros', 'Sel', 'Tor', 'Ul', 'Ver', 'Wyn', 'Yar', 'Zel', 'Thal', 'Brae', 'Cor', 'Dra', 'Esk', 'Fal'];
  var SYL_B = ['', '', 'a', 'e', 'i', 'o', 'an', 'en', 'ar', 'il', 'or', 'ul'];
  var SUF = {
    mountain: ['crag', 'fell', 'spire', 'peak', 'horn'], hills: ['tor', 'knoll', 'rise', 'down', 'brae'], forest: ['holt', 'wood', 'grove', 'thorn', 'shaw'],
    beach: ['strand', 'haven', 'cove', 'sands', 'point'], grass: ['mead', 'vale', 'field', 'lea', 'dale'], plains: ['reach', 'stead', 'moor', 'flat', 'run'],
    other: ['mark', 'hold', 'gate', 'ward', 'end']
  };
  function regionName(seed, k, terrain, used) {
    for (var tries = 0; tries < 40; tries++) {
      var h = function (s) { return hash01(k * 131 + tries * 977, seed + s); };
      var suf = SUF[terrain] || SUF.other;
      var pre = SYL_A[(h(1) * SYL_A.length) | 0], sx = suf[(h(3) * suf.length) | 0];
      if (pre.toLowerCase() === sx) continue;
      var n = pre + SYL_B[(h(2) * SYL_B.length) | 0] + sx;
      var low = n.toLowerCase();
      if (!used[n] && n.length <= 11 && n.length >= 5 && low.slice(0, 3) !== low.slice(-3) && !/(.)\1\1/.test(low) && !/[aeiou]{3}/.test(low) && !/([aeiou])\1/.test(pre.toLowerCase().slice(-1) + n.slice(pre.length, pre.length + 1))) { used[n] = 1; return n; }
    }
    var f = 'Region ' + (k + 1); used[f] = 1; return f;
  }

  /* =====================================================================================================
     The generator. o = {seed, cols (46), rows (34), R (10), islands (0 = 2-4 by seed), land (560, 300-900),
     regions (0 = land / 14, kept in 24-60)}. Returns the map, or the best try with ok false (never throws). */
  function generate(o, terrains) {
    o = o || {}; terrains = terrains || TERRAINS;
    var seed = (num(o.seed, 1) >>> 0) || 1, last = null;
    for (var attempt = 0; attempt < 12; attempt++) {
      var m = tryGenerate(o, terrains, (seed + attempt * 7919) >>> 0);
      if (m) { m.seed = seed; m.attempt = attempt; if (m.ok) return m; last = m; }
    }
    return last;
  }
  function tryGenerate(o, terrains, seed) {
    var cols = clamp(num(o.cols, 46) | 0, 16, 120), rows = clamp(num(o.rows, 34) | 0, 12, 90), R = num(o.R, 10);
    var G = makeGrid(cols, rows, R), N = G.size, r = rng(seed);
    var nIs = o.islands ? clamp(o.islands | 0, 2, 4) : 2 + Math.floor(r() * 3);
    var L = clamp(num(o.land, 560) | 0, 300, 900);
    // island shares: one main island, the others smaller
    var shares = [0.42 + r() * 0.16], rest = 1 - shares[0], raw = [], sum = 0, i, j, k;
    for (i = 1; i < nIs; i++) { raw.push(0.6 + r()); sum += raw[i - 1]; }
    for (i = 1; i < nIs; i++) shares.push(rest * raw[i - 1] / sum);
    var hexArea = 2.598 * R * R, centres = [], rads = [];
    for (i = 0; i < nIs; i++) {
      var rad = Math.sqrt(shares[i] * L * hexArea / Math.PI), placed = false;
      for (var tries = 0; tries < 300 && !placed; tries++) {
        var x = rad * 0.8 + 3 * G.W + r() * Math.max(1, G.worldW - 2 * (rad * 0.8 + 3 * G.W));
        var y = rad * 0.8 + 3 * G.H + r() * Math.max(1, G.worldH - 2 * (rad * 0.8 + 3 * G.H));
        var okp = true;
        for (j = 0; j < centres.length; j++) { var dx = x - centres[j][0], dy = y - centres[j][1]; if (Math.sqrt(dx * dx + dy * dy) < (rad + rads[j]) * 0.82 + 2.6 * G.W) { okp = false; break; } }
        if (okp) { centres.push([x, y]); rads.push(rad); placed = true; }
      }
      if (!placed) return null;
    }
    // grow each island best-first from its centre (organic coast from noise), keeping a sea gap of 2 hexes and a margin
    var isl = new Int16Array(N).fill(-1), landCount = 0, isSize = [];
    function nearOther(c, id) {
      for (var d = 0; d < 6; d++) { var a = G.neighbour(c, d); if (a < 0) return true; if (isl[a] >= 0 && isl[a] !== id) return true;
        for (var e = 0; e < 6; e++) { var b = G.neighbour(a, e); if (b < 0) return true; if (isl[b] >= 0 && isl[b] !== id) return true; } }
      return false;
    }
    for (i = 0; i < nIs; i++) {
      var target = Math.round(shares[i] * L), cx0 = centres[i][0], cy0 = centres[i][1], c0 = G.cellAt(cx0, cy0);
      if (c0 < 0) return null;
      var heap = new Heap(), seen = {}, got = 0, salt = (seed % 9973) + i * 101;
      var score = function (c) {
        var x = G.cx(c), y = G.cy(c), dx = x - cx0, dy = y - cy0, d = Math.sqrt(dx * dx + dy * dy) / (rads[i] * 1.7);
        return d - 0.62 * (fbm(x / 70, y / 70, salt) - 0.5) - 0.3 * (fbm(x / 24, y / 24, salt + 7) - 0.5);
      };
      heap.push(score(c0), c0); seen[c0] = 1;
      while (heap.size() && got < target) {
        var c = heap.pop()[1];
        if (isl[c] >= 0 || nearOther(c, i)) continue;
        isl[c] = i; got++;
        for (var d = 0; d < 6; d++) { var nb = G.neighbour(c, d); if (nb >= 0 && !seen[nb]) { seen[nb] = 1; heap.push(score(nb), nb); } }
      }
      isSize.push(got); landCount += got;
    }
    // fill enclosed sea pockets (they become lakes below if small, or land if a single hex)
    var outer = new Uint8Array(N), stack = [];
    for (i = 0; i < N; i++) { var cc = i % cols, rr = (i / cols) | 0; if ((cc === 0 || rr === 0 || cc === cols - 1 || rr === rows - 1) && isl[i] < 0) { outer[i] = 1; stack.push(i); } }
    while (stack.length) { var s0 = stack.pop(); for (k = 0; k < 6; k++) { var t0 = G.neighbour(s0, k); if (t0 >= 0 && !outer[t0] && isl[t0] < 0) { outer[t0] = 1; stack.push(t0); } } }
    var terrain = new Array(N), lake = new Uint8Array(N);
    for (i = 0; i < N; i++) if (isl[i] < 0 && !outer[i]) {
      var owner = -1; for (k = 0; k < 6; k++) { var q0 = G.neighbour(i, k); if (q0 >= 0 && isl[q0] >= 0) owner = isl[q0]; }
      lake[i] = 1; isl[i] = -2 - Math.max(0, owner);   // lake cells: not land, not open sea
    }
    // distance to open sea (land) and to land (water), by BFS
    var dSea = new Int16Array(N).fill(-1), dLand = new Int16Array(N).fill(-1), q = [];
    for (i = 0; i < N; i++) if (isl[i] === -1) { for (k = 0; k < 6; k++) { var n1 = G.neighbour(i, k); if (n1 >= 0 && isl[n1] >= 0) { dLand[i] = 1; q.push(i); break; } } }
    for (var qi = 0; qi < q.length; qi++) { var a1 = q[qi]; for (k = 0; k < 6; k++) { var b1 = G.neighbour(a1, k); if (b1 >= 0 && isl[b1] === -1 && dLand[b1] < 0) { dLand[b1] = dLand[a1] + 1; q.push(b1); } } }
    q = [];
    for (i = 0; i < N; i++) if (isl[i] >= 0) { for (k = 0; k < 6; k++) { var n2 = G.neighbour(i, k); if (n2 < 0 || isl[n2] === -1) { dSea[i] = 1; q.push(i); break; } } }
    for (qi = 0; qi < q.length; qi++) { var a2 = q[qi]; for (k = 0; k < 6; k++) { var b2 = G.neighbour(a2, k); if (b2 >= 0 && isl[b2] >= 0 && dSea[b2] < 0) { dSea[b2] = dSea[a2] + 1; q.push(b2); } } }
    // a planned lake on each big island: an inland hex and one or two neighbours, only if the island stays in one piece
    var lakesMade = 0;
    for (i = 0; i < nIs && lakesMade < 2; i++) {
      if (isSize[i] < 110) continue;
      var cand = []; for (j = 0; j < N; j++) if (isl[j] === i && dSea[j] >= 4) cand.push(j);
      if (!cand.length) continue;
      var lc = cand[Math.floor(r() * cand.length)], cells = [lc];
      for (k = 0; k < 6 && cells.length < 1 + (r() < 0.6 ? 2 : 1); k++) { var nb2 = G.neighbour(lc, (k + Math.floor(r() * 6)) % 6); if (nb2 >= 0 && isl[nb2] === i && dSea[nb2] >= 3 && cells.indexOf(nb2) < 0) cells.push(nb2); }
      cells.forEach(function (c) { isl[c] = -2 - i; lake[c] = 1; });
      if (!islandWhole(G, isl, i)) { cells.forEach(function (c) { isl[c] = i; lake[c] = 0; }); continue; }
      lakesMade++; isSize[i] -= cells.length; landCount -= cells.length;
    }
    // elevation and moisture as percentiles among land cells
    var land = []; for (i = 0; i < N; i++) if (isl[i] >= 0) land.push(i);
    var eraw = new Float32Array(N), mraw = new Float32Array(N), elev = new Float32Array(N), moist = new Float32Array(N);
    land.forEach(function (c) {
      var x = G.cx(c), y = G.cy(c);
      eraw[c] = dSea[c] * 0.55 + 2.4 * fbm(x / 46, y / 46, seed % 7919 + 3) + 0.5 * fbm(x / 15, y / 15, seed % 7919 + 9);
      var nearLake = 0; for (var d = 0; d < 6; d++) { var nb = G.neighbour(c, d); if (nb >= 0 && lake[nb]) nearLake = 1; }
      mraw[c] = fbm(x / 64, y / 64, seed % 7919 + 5) + 0.25 * nearLake + (dSea[c] === 1 ? 0.04 : 0);
    });
    rankInto(land, eraw, elev); rankInto(land, mraw, moist);
    // rivers: from a high hex downhill to the sea or a lake (visual, and they make their banks greener)
    var rivers = [], river = new Uint8Array(N), tops = land.filter(function (c) { return elev[c] > 0.8 && dSea[c] >= 3; });
    for (i = 0; i < 4 && tops.length; i++) {
      var st = tops[Math.floor(r() * tops.length)], path = [st], cur = st, guard = 0;
      if (river[st]) continue;
      while (guard++ < 60) {
        var best = -1, bv = 1e9, end = -1;
        for (k = 0; k < 6; k++) { var nb3 = G.neighbour(cur, k); if (nb3 < 0) continue; if (isl[nb3] < 0) { end = nb3; break; } var v = dSea[nb3] * 10 + eraw[nb3]; if (v < bv && path.indexOf(nb3) < 0) { bv = v; best = nb3; } }
        if (end >= 0) { path.push(end); break; }
        if (best < 0 || (dSea[best] * 10 + eraw[best]) > dSea[cur] * 10 + eraw[cur] + 2) { path = null; break; }
        path.push(best); cur = best;
      }
      if (path && path.length >= 5 && isl[path[path.length - 1]] < 0) { rivers.push(path); path.forEach(function (c, n) { if (n < path.length - 1) { river[c] = 1; moist[c] = Math.min(1, moist[c] + 0.25); } }); }
    }
    // terrain: water first, then each land hex takes the first rule that matches
    var rules = Object.keys(terrains).filter(function (id) { return !terrains[id].water && terrains[id].rule; })
      .sort(function (a, b) { return num(terrains[a].order, 10) - num(terrains[b].order, 10) || (a < b ? -1 : 1); });
    for (i = 0; i < N; i++) {
      if (lake[i]) { terrain[i] = 'lake'; continue; }
      if (isl[i] === -1) { terrain[i] = dLand[i] > 0 && dLand[i] <= 2 ? 'shallow' : 'deep'; continue; }
      var coast = dSea[i] === 1, pick = 'plains';
      for (k = 0; k < rules.length; k++) {
        var ru = terrains[rules[k]].rule;
        if (ru.elevMin != null && elev[i] < ru.elevMin) continue; if (ru.elevMax != null && elev[i] > ru.elevMax) continue;
        if (ru.moistMin != null && moist[i] < ru.moistMin) continue; if (ru.moistMax != null && moist[i] > ru.moistMax) continue;
        if (ru.coast === true && !coast) continue; if (ru.coast === false && coast) continue;
        if (river[i] && (rules[k] === 'mountain')) continue;
        pick = rules[k]; break;
      }
      terrain[i] = pick;
    }
    // regions: seeds by farthest point per island, two relaxation rounds, then a weighted flood fill (Dijkstra)
    var nReg = o.regions ? clamp(o.regions | 0, 24, 60) : clamp(Math.round(landCount / 14), 24, 60), alloc = [], tot = 0;
    for (i = 0; i < nIs; i++) { alloc.push(Math.max(1, Math.round(nReg * isSize[i] / landCount))); tot += alloc[i]; }
    while (tot > nReg) { var big = alloc.indexOf(Math.max.apply(null, alloc)); alloc[big]--; tot--; }
    while (tot < nReg) { var bi = 0; for (i = 1; i < nIs; i++) if (isSize[i] / alloc[i] > isSize[bi] / alloc[bi]) bi = i; alloc[bi]++; tot++; }
    var seeds = [];
    for (i = 0; i < nIs; i++) {
      var cells2 = land.filter(function (c) { return isl[c] === i; });
      if (!cells2.length) return null;
      var sd = [cells2[Math.floor(r() * cells2.length)]];
      while (sd.length < alloc[i]) {
        var bc = -1, bd = -1;
        cells2.forEach(function (c) { var md = 1e9; sd.forEach(function (s) { var dx = G.cx(c) - G.cx(s), dy = G.cy(c) - G.cy(s), dd = dx * dx + dy * dy; if (dd < md) md = dd; }); md *= dSea[c] > 1 ? 1 : 0.55; if (md > bd) { bd = md; bc = c; } });
        sd.push(bc);
      }
      seeds = seeds.concat(sd);
    }
    var cost = function (c) { var t = terrains[terrain[c]] || {}; return num(t.cost, 1) * (0.8 + 0.4 * hash01(c, seed)); };
    var region = null;
    for (var pass = 0; pass < 3; pass++) {
      region = flood(G, isl, seeds, cost);
      if (pass < 2) seeds = seeds.map(function (s, n) {   // move each seed to the hex nearest its region's centroid
        var mx = 0, my = 0, cnt = 0; for (var c = 0; c < N; c++) if (region[c] === n) { mx += G.cx(c); my += G.cy(c); cnt++; }
        if (!cnt) return s; mx /= cnt; my /= cnt; var b = s, bd2 = 1e18;
        for (c = 0; c < N; c++) if (region[c] === n) { var dx = G.cx(c) - mx, dy = G.cy(c) - my, dd = dx * dx + dy * dy; if (dd < bd2) { bd2 = dd; b = c; } }
        return b;
      });
    }
    var regions = [], used = {};
    for (k = 0; k < seeds.length; k++) regions.push({ i: k, id: 'r' + k, cells: [], island: isl[seeds[k]], adj: [], sea: [], counts: {} });
    for (i = 0; i < N; i++) if (region[i] >= 0) { var R0 = regions[region[i]]; R0.cells.push(i); R0.counts[terrain[i]] = (R0.counts[terrain[i]] || 0) + 1; }
    regions = regions.filter(function (g) { return g.cells.length; });
    if (regions.length !== seeds.length) return null;
    regions.forEach(function (g) {
      var mx = 0, my = 0; g.cells.forEach(function (c) { mx += G.cx(c); my += G.cy(c); }); mx /= g.cells.length; my /= g.cells.length;
      var b = g.cells[0], bd3 = 1e18; g.cells.forEach(function (c) { var dx = G.cx(c) - mx, dy = G.cy(c) - my, dd = dx * dx + dy * dy; if (dd < bd3) { bd3 = dd; b = c; } });
      g.anchor = b; g.ax = G.cx(b); g.ay = G.cy(b); g.mx = mx; g.my = my;
      var dom = 'plains', dn = -1; Object.keys(g.counts).sort(function (a, b2) { return num((terrains[a] || {}).order, 10) - num((terrains[b2] || {}).order, 10); })
        .forEach(function (t) { if (g.counts[t] > dn) { dn = g.counts[t]; dom = t; } });
      g.terrain = dom; g.defense = num((terrains[dom] || {}).defense, 1);
      g.coast = g.cells.some(function (c) { return dSea[c] === 1; });
      g.name = regionName(seed, g.i, dom, used);
      g.size = g.cells.length;
    });
    // adjacency over hex neighbours (symmetric by construction)
    var adjSet = regions.map(function () { return {}; });
    for (i = 0; i < N; i++) { var ra = region[i]; if (ra < 0) continue;
      for (k = 0; k < 6; k++) { var nb4 = G.neighbour(i, k); if (nb4 < 0) continue; var rb = region[nb4]; if (rb >= 0 && rb !== ra) { adjSet[ra][rb] = 1; adjSet[rb][ra] = 1; } } }
    // sea links: join every island group to the nearest region of the groups already joined (largest first); big groups get a second
    var comp = groupsOf(regions.length, adjSet), groups = comp.groups.slice().sort(function (a, b) { return b.length - a.length || a[0] - b[0]; });
    var links = [], joined = groups[0].slice();
    var coastCells = regions.map(function (g) { return g.cells.filter(function (c) { return dSea[c] === 1; }); });
    function bestPair(grp, avoid) {
      var best = null;
      grp.forEach(function (a) { joined.forEach(function (b) {
        if (avoid && (avoid.a === a || avoid.b === b)) return;
        coastCells[a].forEach(function (ca) { coastCells[b].forEach(function (cb) {
          var dx = G.cx(ca) - G.cx(cb), dy = G.cy(ca) - G.cy(cb), d = Math.sqrt(dx * dx + dy * dy);
          if (avoid) { var ex = G.cx(ca) - G.cx(avoid.ca), ey = G.cy(ca) - G.cy(avoid.ca); if (Math.sqrt(ex * ex + ey * ey) < 7 * G.W) return; }
          if (!best || d < best.d - 1e-9) best = { a: a, b: b, ca: ca, cb: cb, d: d };
        }); });
      }); });
      return best;
    }
    for (k = 1; k < groups.length; k++) {
      var p = bestPair(groups[k], null); if (!p) return null;
      links.push(p);
      if (groups[k].length >= 5) { var p2 = bestPair(groups[k], p); if (p2 && p2.d < p.d * 1.7 + 4 * G.W) links.push(p2); }
      joined = joined.concat(groups[k]);
    }
    links.forEach(function (l) { adjSet[l.a][l.b] = 2; adjSet[l.b][l.a] = 2; });
    regions.forEach(function (g, n) {
      g.adj = Object.keys(adjSet[n]).map(Number).sort(function (a, b) { return a - b; });
      g.sea = g.adj.filter(function (b) { return adjSet[n][b] === 2; });
    });
    var water = 0; for (i = 0; i < N; i++) if (isl[i] < 0) water++;
    var map = {
      grid: G, cols: cols, rows: rows, R: R, seed0: seed, terrain: terrain, island: isl, region: region, elev: elev, moist: moist, dSea: dSea, dLand: dLand,
      river: river, rivers: rivers, regions: regions, links: links, islands: nIs, islandSizes: isSize, land: landCount, lakes: lakesMade
    };
    var reach = groupsOf(regions.length, adjSet).groups.length === 1;
    map.ok = reach && landCount >= 300 && landCount <= 900 && regions.length >= 24 && regions.length <= 60 && nIs >= 2 && nIs <= 4 && isSize.every(function (s) { return s >= 14; });
    return map;
  }
  function rankInto(cells, raw, out) {
    var s = cells.slice().sort(function (a, b) { return raw[a] - raw[b] || a - b; }), n = Math.max(1, s.length - 1);
    s.forEach(function (c, k) { out[c] = k / n; });
  }
  function islandWhole(G, isl, id) {
    var cells = []; for (var i = 0; i < G.size; i++) if (isl[i] === id) cells.push(i);
    if (!cells.length) return true;
    var seen = {}, st = [cells[0]], n = 0; seen[cells[0]] = 1;
    while (st.length) { var c = st.pop(); n++; for (var d = 0; d < 6; d++) { var b = G.neighbour(c, d); if (b >= 0 && isl[b] === id && !seen[b]) { seen[b] = 1; st.push(b); } } }
    return n === cells.length;
  }
  function flood(G, isl, seeds, cost) {
    var N = G.size, reg = new Int16Array(N).fill(-1), dist = new Float64Array(N).fill(Infinity), h = new Heap();
    seeds.forEach(function (s, n) { dist[s] = 0; h.push(n * 1e-9, [s, n]); });
    while (h.size()) {
      var e = h.pop(), d0 = e[0], c = e[1][0], n = e[1][1];
      if (reg[c] >= 0) continue;
      reg[c] = n;
      for (var d = 0; d < 6; d++) { var b = G.neighbour(c, d); if (b < 0 || isl[b] < 0 || reg[b] >= 0) continue; var nd = d0 + cost(b); if (nd < dist[b] - 1e-12) { dist[b] = nd; h.push(nd + n * 1e-9, [b, n]); } }
    }
    return reg;
  }
  function groupsOf(n, adjSet) {
    var comp = new Int16Array(n).fill(-1), groups = [];
    for (var i = 0; i < n; i++) {
      if (comp[i] >= 0) continue;
      var g = [], st = [i]; comp[i] = groups.length;
      while (st.length) { var x = st.pop(); g.push(x); Object.keys(adjSet[x]).forEach(function (y) { y = +y; if (comp[y] < 0) { comp[y] = groups.length; st.push(y); } }); }
      groups.push(g.sort(function (a, b) { return a - b; }));
    }
    return { comp: comp, groups: groups };
  }
