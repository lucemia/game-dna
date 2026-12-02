
  /* =====================================================================================================
     The instance: map + rules + display state + playback queue + camera + input + UI. */
  var BASE_MS = { turnStart: 950, reinforce: 820, attack: 520, capture: 640, hold: 480, eliminated: 1100, turnEnd: 160, end: 500 };
  function create(opt) {
    opt = opt || {};
    var P = {}, k;
    for (k in DEFAULTS) P[k] = DEFAULTS[k];
    var po = opt.params || {};
    for (k in po) if (po[k] != null && po[k] !== '') P[k] = typeof DEFAULTS[k] === 'number' ? num(po[k], DEFAULTS[k]) : po[k];
    P.factions = clamp(Math.round(P.factions), 3, 6); P.edge = clamp(P.edge, 0.5, 3); P.turns = clamp(Math.round(P.turns), 1, 999);
    P.reinfMin = clamp(Math.round(P.reinfMin), 0, 50); P.reinfDiv = clamp(P.reinfDiv, 1, 20); P.aiAttacks = clamp(Math.round(P.aiAttacks), 0, 50);
    P.autoSpeed = num(po.autoSpeed, 2.6); P.ui = clamp(num(po.ui, 1), 0.6, 2);
    var SK = null; try { SK = root.GameDNA_Skin && opt.skin != null && opt.skin !== false ? root.GameDNA_Skin.resolve(opt.skin) : null; } catch (e) { SK = null; }
    var I = {
      opt: opt, P: P, SK: SK, T: {}, F: [], map: null, S: null, V: null, now: 0, Q: [], show: null, hook: opt.playback || null,
      cam: { x: 0, y: 0, z: 1, tx: 0, ty: 0, tz: 1, fit: 1 }, view: { x: 0, y: 0, w: 640, h: 360 },
      arcs: [], floats: [], flashes: [], sparks: [], rings: [], recolor: {}, pop: {}, labelA: [], banner: null, toast: null,
      sel: null, hover: null, cursor: null, keyboard: false, msg: null, auto: !!opt.auto, ended: null, ptrs: {}, pinch: null,
      cache: null, cacheScale: 3, fills: [], edges: [], regionEdges: [], glints: [], uiScale: P.ui, pillScale: P.ui, skipping: false, lastDrag: -1e9,
      hot: null, counts: { shown: 0, skipped: 0 }
    };
    var allTerr = {}; for (k in TERRAINS) allTerr[k] = TERRAINS[k];
    var extraT = opt.terrains || {}; for (k in extraT) if (extraT[k]) allTerr[k] = extraT[k];
    I.T = allTerr;
    function setView(v) { v = v || {}; I.view = { x: num(v.x, 0), y: num(v.y, 0), w: Math.max(120, num(v.w, 640)), h: Math.max(90, num(v.h, 360)) }; }
    setView(opt.view);
    function factionList() {
      var list = (opt.factions && opt.factions.length ? opt.factions : FACTIONS).slice();
      return list.slice(0, Math.max(3, Math.min(list.length, opt.factions && opt.factions.length ? list.length : P.factions)));
    }

    /* ---------- layout (a pure function of the view) ---------- */
    function layout() {
      var v = I.view, u = I.uiScale, L = { wide: v.w >= 620 };
      if (L.wide) {
        var PW = Math.round(Math.min(210, Math.max(170, v.w * 0.2)) * u), px = v.x + v.w - PW - 10, nF = I.F.length;
        L.panel = { x: px, y: v.y + 10, w: PW, h: Math.round((34 + nF * 36 + 6) * u) };
        L.endBtn = { x: px, y: v.y + v.h - 10 - Math.round(42 * u), w: PW, h: Math.round(42 * u) };
        L.skipBtn = { x: px, y: L.endBtn.y - Math.round(34 * u) - 8, w: PW, h: Math.round(34 * u) };
        L.card = { x: px, y: L.panel.y + L.panel.h + 8, w: PW, h: Math.round(112 * u) };
        var nT = landTerrains().length, LH = Math.round((28 + nT * 19) * u);
        L.legend = { x: px, y: L.skipBtn.y - 8 - LH, w: PW, h: LH };
        if (L.legend.y < L.card.y + L.card.h + 8) L.legend = null;
        if (L.card.y + L.card.h > L.skipBtn.y - 8) L.card.h = Math.max(0, L.skipBtn.y - 8 - L.card.y);
        L.map = { x: v.x, y: v.y, w: px - 10 - v.x, h: v.h };
        L.help = { x: v.x + 10, y: v.y + v.h - 10 - Math.round(24 * u), w: Math.max(80, L.map.w - 20 - Math.round(76 * u)), h: Math.round(24 * u) };
        L.zoomIn = { x: L.map.x + L.map.w - Math.round(34 * u), y: L.help.y - 2 - Math.round(64 * u), w: Math.round(30 * u), h: Math.round(30 * u) };
        L.zoomOut = { x: L.zoomIn.x, y: L.zoomIn.y + L.zoomIn.h + 4, w: L.zoomIn.w, h: L.zoomIn.h };
        L.zoomIn.x = L.help.x + L.help.w + 8; L.zoomOut.x = L.zoomIn.x + L.zoomIn.w + 6; L.zoomIn.y = L.zoomOut.y = L.help.y - 3;
      } else {
        var th = Math.round(48 * u), bh = Math.round(58 * u);
        L.top = { x: v.x + 6, y: v.y + 6, w: v.w - 12, h: th };
        L.bottom = { x: v.x + 6, y: v.y + v.h - 6 - bh, w: v.w - 12, h: bh };
        L.endBtn = { x: L.bottom.x + L.bottom.w - Math.round(100 * u) - 6, y: L.bottom.y + 8, w: Math.round(100 * u), h: bh - 16 };
        L.skipBtn = { x: L.endBtn.x - Math.round(62 * u) - 6, y: L.endBtn.y, w: Math.round(62 * u), h: L.endBtn.h };
        L.help = { x: L.bottom.x + 8, y: L.bottom.y + 6, w: L.skipBtn.x - L.bottom.x - 14, h: bh - 12 };
        L.card = { x: v.x + 6, y: L.bottom.y - Math.round(70 * u) - 6, w: v.w - 12, h: Math.round(70 * u) };
        L.map = { x: v.x, y: L.top.y + L.top.h, w: v.w, h: L.bottom.y - (L.top.y + L.top.h) };
        L.zoomIn = L.zoomOut = null;   // phones zoom with two fingers
      }
      L.banner = { w: Math.min(Math.round(380 * u), L.map.w - 20), h: Math.round(54 * u) };
      L.banner.x = L.map.x + (L.map.w - L.banner.w) / 2; L.banner.y = L.map.y + (L.wide ? 12 : 8);
      return L;
    }
    I.layout = layout;
    function landTerrains() { return Object.keys(I.T).filter(function (id) { return !I.T[id].water; }).sort(function (a, b) { return num(I.T[b].defense, 1) - num(I.T[a].defense, 1) || num(I.T[a].order, 10) - num(I.T[b].order, 10); }); }
    function drawLegend(g, lg) {
      var u = I.uiScale, ids = landTerrains();
      panel(g, lg.x, lg.y, lg.w, lg.h);
      text(g, 'TERRAIN', lg.x + 12, lg.y + 14 * u, { size: 10.5 * u, weight: 800, color: '#c8b98e' });
      text(g, 'defender edge', lg.x + lg.w - 12, lg.y + 14 * u, { size: 10 * u, weight: 700, align: 'right', color: '#9d968a' });
      ids.forEach(function (id, n) {
        var d = I.T[id], y = lg.y + (34 + n * 19) * u, x = lg.x + 22 * u, R = 8 * u;
        g.save(); g.beginPath(); for (var k = 0; k < 6; k++) { var a = (60 * k - 30) * Math.PI / 180; g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); } g.closePath();
        g.fillStyle = d.color || '#999'; g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgba(10,8,6,0.8)'; g.stroke(); g.clip();
        if (typeof d.draw === 'function') { try { d.draw(g, x, y, R, { cell: n, seed: 1, terrain: id, elev: 0.6, hash: 0.7 }); } catch (e) { warn('terrain draw ' + id, e); } }
        else glyph(g, d.glyph || id, x, y, R, 0.7, 0.6, n, 1);
        g.restore();
        text(g, d.name || id, lg.x + 38 * u, y, { size: 11.5 * u, weight: 700, color: '#efe6d2', maxW: lg.w - 38 * u - 54 * u });
        text(g, 'x' + (P.edge * num(d.defense, 1)).toFixed(2), lg.x + lg.w - 12, y, { size: 11.5 * u, weight: 800, align: 'right', color: num(d.defense, 1) > 1 ? '#ffd58a' : '#d8d0bc' });
      });
    }

    /* ---------- camera ---------- */
    function fitZoom() { var L = layout(), B = I.bbox; return Math.min(L.map.w / (B.x1 - B.x0), L.map.h / (B.y1 - B.y0)) * 0.97; }
    I.w2s = function (wx, wy) { var m = layout().map; return { x: m.x + m.w / 2 + (wx - I.cam.x) * I.cam.z, y: m.y + m.h / 2 + (wy - I.cam.y) * I.cam.z }; };
    I.s2w = function (sx, sy) { var m = layout().map; return { x: (sx - m.x - m.w / 2) / I.cam.z + I.cam.x, y: (sy - m.y - m.h / 2) / I.cam.z + I.cam.y }; };
    function zMax() { return I.cam.fit * 3.5; }
    function zMin() { return I.cam.fit * (layout().wide ? 0.8 : 1); }   // phones: never smaller than the whole land
    // keep the view on the land: when the view is smaller than the land box it stays inside it, else it is centred on it
    function clampCam(c) {
      var B = I.bbox, m = layout().map, z = c.z || 1, hw = m.w / 2 / z, hh = m.h / 2 / z;
      c.x = B.x1 - B.x0 > 2 * hw ? clamp(c.x, B.x0 + hw, B.x1 - hw) : (B.x0 + B.x1) / 2;
      c.y = B.y1 - B.y0 > 2 * hh ? clamp(c.y, B.y0 + hh, B.y1 - hh) : (B.y0 + B.y1) / 2;
    }
    function zoomTo(z, sx, sy, instant) {
      var c = I.cam; z = clamp(z, zMin(), zMax());
      var m = layout().map; if (sx == null) { sx = m.x + m.w / 2; sy = m.y + m.h / 2; }
      var w = I.s2w(sx, sy);
      c.tz = z; c.tx = w.x - (sx - m.x - m.w / 2) / z; c.ty = w.y - (sy - m.y - m.h / 2) / z;
      var t = { x: c.tx, y: c.ty, z: z }; clampCam(t); c.tx = t.x; c.ty = t.y;
      if (instant) { c.z = c.tz; c.x = c.tx; c.y = c.ty; }
    }
    function resetCamera() {
      var B = I.bbox, f = fitZoom(), L = layout(), z = f, x = (B.x0 + B.x1) / 2, y = (B.y0 + B.y1) / 2;
      if (!L.wide) {   // phones: closer than the whole map, centred on the player's land (pan and pinch for the rest)
        z = Math.max(f, Math.min(f * 2.6, L.map.h / (B.y1 - B.y0) * 0.98));
        var n = 0, mx = 0, my = 0; I.S.owner.forEach(function (o, i) { if (o === I.S.player) { mx += I.map.regions[i].ax; my += I.map.regions[i].ay; n++; } });
        if (n) { x = mx / n; y = my / n; }
      }
      I.cam = { x: x, y: y, z: z, tx: x, ty: y, tz: z, fit: f }; clampCam(I.cam); I.cam.tx = I.cam.x; I.cam.ty = I.cam.y;
    }
    // keep a world point inside the map area (glide); used for computer battles off screen
    function keepVisible(wx, wy, pad) {
      var m = layout().map, p = I.w2s(wx, wy), c = I.cam; pad = pad || 70;
      var dx = p.x < m.x + pad ? p.x - (m.x + pad) : p.x > m.x + m.w - pad ? p.x - (m.x + m.w - pad) : 0;
      var dy = p.y < m.y + pad ? p.y - (m.y + pad) : p.y > m.y + m.h - pad ? p.y - (m.y + m.h - pad) : 0;
      if (dx || dy) { c.tx = c.x + dx / c.z; c.ty = c.y + dy / c.z; var t = { x: c.tx, y: c.ty, z: c.tz }; clampCam(t); c.tx = t.x; c.ty = t.y; }
    }
    I.pillPos = function (i) { var g = I.map.regions[i]; return g ? I.w2s(g.ax, g.ay) : { x: -999, y: -999 }; };
    I.visibleCells = function () {
      var G = I.map.grid, m = layout().map, a = I.s2w(m.x, m.y), b = I.s2w(m.x + m.w, m.y + m.h), out = [];
      var r0 = Math.max(0, Math.floor((a.y - G.oy) / G.H) - 1), r1 = Math.min(G.rows - 1, Math.ceil((b.y - G.oy) / G.H) + 1);
      var c0 = Math.max(0, Math.floor((a.x - G.ox) / G.W) - 1), c1 = Math.min(G.cols - 1, Math.ceil((b.x - G.ox) / G.W) + 1);
      for (var r = r0; r <= r1; r++) for (var c = c0; c <= c1; c++) out.push(r * G.cols + c);
      return out;
    };
    I.canAct = function () { return !!(I.S && !I.S.over && !I.auto && I.S.cur === I.S.player && !I.Q.length && !I.show && I.ended == null); };

    /* ---------- start a war ---------- */
    function start(o) {
      o = o || {};
      var seed = (num(o.seed, opt.seed == null ? 1 : opt.seed) >>> 0) || 1;
      I.F = factionList();
      I.map = o.map || generate({ seed: seed, islands: P.islands, land: P.land, regions: P.regions, cols: o.cols, rows: o.rows }, I.T);
      I.S = newWar(I.map, I.F, P, seed); I.S.spectate = I.auto;
      I.V = { owner: I.S.owner.slice(), troops: I.S.troops.slice(), turn: 1, cur: P.player };
      I.Q = []; I.show = null; I.arcs = []; I.floats = []; I.flashes = []; I.sparks = []; I.rings = []; I.recolor = {}; I.pop = {}; I.banner = null; I.toast = null;
      I.sel = null; I.hover = null; I.cursor = null; I.msg = null; I.ended = null; I.ptrs = {}; I.pinch = null; I.now = 0;
      I.labelA = I.map.regions.map(function () { return 0; });
      I.cache = null; buildOutlines(I);
      var GG = I.map.grid, bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
      for (var c0 = 0; c0 < GG.size; c0++) if (I.map.island[c0] !== -1) { bx0 = Math.min(bx0, GG.cx(c0)); bx1 = Math.max(bx1, GG.cx(c0)); by0 = Math.min(by0, GG.cy(c0)); by1 = Math.max(by1, GG.cy(c0)); }
      I.bbox = { x0: Math.max(0, bx0 - 3 * GG.R), y0: Math.max(0, by0 - 3 * GG.R), x1: Math.min(GG.worldW, bx1 + 3 * GG.R), y1: Math.min(GG.worldH, by1 + 3 * GG.R) };
      I.glints = []; var G = I.map.grid;
      for (var i = 0; i < G.size; i++) if (I.map.terrain[i] === 'deep' && I.map.dLand[i] >= 3 && I.map.dLand[i] <= 6 && hash01(i, I.map.seed0 + 41) < 0.14) I.glints.push([G.cx(i) + (hash01(i, 3) - 0.5) * 8, G.cy(i), hash01(i, 4)]);
      resetCamera();
      beginTurn(I.S, I.S.player);
      drain();
      updateLabels(0);
      return api;
    }
    // move rules events into the display queue (onEvent fires here, at rules time)
    function drain() {
      var out = I.S.out; I.S.out = [];
      out.forEach(function (ev) { I.Q.push(ev); safe(opt.onEvent, [ev, api], 'onEvent'); });
    }

    /* ---------- playback ---------- */
    function speedNow() { return I.auto ? P.speed * P.autoSpeed : P.speed; }
    function baseDur(ev) {
      var mine = ev.faction === I.S.player && !I.auto;
      if (ev.kind === 'round') return clamp((mine ? 700 : 1000) / Math.max(1, I.curRounds || 1), 36, 150);
      var b = BASE_MS[ev.kind]; if (b == null) b = 200;
      if (mine && (ev.kind === 'attack' || ev.kind === 'capture' || ev.kind === 'hold')) b *= 0.8;
      return b;
    }
    function durOf(ev) {
      var base = baseDur(ev), sp = speedNow();
      if (I.skipping) return 0;
      if (I.hook && typeof I.hook.duration === 'function') { var d = safe(I.hook.duration, [ev, base], 'playback.duration'); if (d != null && !isNaN(+d)) return Math.max(0, +d); }
      return sp > 0 ? base / sp : 0;
    }
    function paused() { return !!(I.hook && typeof I.hook.paused === 'function' && safe(I.hook.paused, [], 'playback.paused')); }
    // a floating tag starts beside its region's pill where it touches no other pill: above, below, then left or right
    function placeFloat(f) {
      var sc = I.pillScale, p = I.pillPos(f.region), w = String(f.text).length * 7.4 + 16, h = 18, rise = 18;
      var rects = uiRectsList(true).concat(I.map.regions.map(function (g, i) { var q = I.pillPos(i), z = pillSize(I.V.troops[i], I.compact); return { x: q.x - z.w * sc / 2 - 3, y: q.y - z.h * sc / 2 - 3, w: z.w * sc + 6, h: z.h * sc + 6 }; }));
      var ph = pillSize(I.V.troops[f.region], I.compact), pw = ph.w * sc;
      var cand = [[0, -(h / 2 + ph.h * sc / 2 + 4)], [0, h / 2 + ph.h * sc / 2 + 4 + rise], [-(pw / 2 + w / 2 + 6), 0], [pw / 2 + w / 2 + 6, 0]];
      f.ox = cand[0][0]; f.oy = cand[0][1];
      for (var k = 0; k < cand.length; k++) {
        var r = { x: p.x + cand[k][0] - w / 2, y: p.y + cand[k][1] - h / 2 - rise, w: w, h: h + rise }, hit = false;
        for (var j = 0; j < rects.length && !hit; j++) { var q = rects[j]; if (r.x < q.x + q.w && r.x + r.w > q.x && r.y < q.y + q.h && r.y + r.h > q.y) hit = true; }
        if (!hit) { f.ox = cand[k][0]; f.oy = cand[k][1]; break; }
      }
      return f;
    }
    function startShow(ev) {
      var V = I.V, now = I.now, dur = durOf(ev), fx = dur > 0, fd = I.F[ev.faction] || {};
      I.show = { ev: ev, t0: now, dur: dur };
      var follow = P.follow !== 'off' && fx && (ev.faction !== I.S.player || I.auto) && now - I.lastDrag > 2500;
      if (ev.kind === 'turnStart') {
        V.turn = ev.turn; V.cur = ev.faction; I.arcs = [];
        if (fx) I.banner = { ev: ev, t0: now, dur: Math.max(900, dur + 450), reinf: reinforceCount(I.S, ev.faction) };
      } else if (ev.kind === 'reinforce') {
        ev.adds.forEach(function (a, n) { V.troops[a.region] = a.troops; if (fx) { I.pop[a.region] = now + n * 45; I.floats.push(placeFloat({ region: a.region, text: '+' + a.n, t0: now + n * 45, dur: 1150 })); } });
        if (I.banner && I.banner.ev.faction === ev.faction) I.banner.reinf = ev.total;
      } else if (ev.kind === 'attack') {
        I.curRounds = ev.rounds || 1; V.troops[ev.from] = ev.a0 + 1;
        I.arcs = I.arcs.filter(function (A) { return A.tEnd == null || now - A.tEnd < 380; });
        if (fx) I.arcs.push({ from: ev.from, to: ev.to, faction: ev.faction, t0: now, grow: Math.max(1, dur), rounds: 0, seq: ev.seq });
        if (follow) { var ra = I.map.regions[ev.from], rb = I.map.regions[ev.to]; keepVisible(ra.ax, ra.ay); keepVisible(rb.ax, rb.ay); }
      } else if (ev.kind === 'round') {
        V.troops[ev.from] = ev.a + 1; if (ev.d > 0) V.troops[ev.to] = ev.d;
        var loser = ev.lost === 'def' ? ev.to : ev.from, before = ev.lost === 'def' ? ev.d + 1 : ev.a + 2, after = before - 1;
        if (fx) { I.pop[loser] = now; I.sparks.push({ region: loser, t0: now, dur: 360, color: ev.lost === 'def' ? '#ffd27a' : '#ff8a7a', seed: ev.i * 0.7 }); }
        var A = I.arcs[I.arcs.length - 1]; if (A && A.seq < ev.seq) A.rounds++;
        var pp = I.pillPos(loser);
        safe(opt.onHit, [{ kind: 'round', target: 'r' + loser, region: loser, side: ev.lost, amount: 1, hpBefore: before, hpAfter: after, from: 'r' + ev.from, to: 'r' + ev.to, attacker: ev.faction, round: ev.i, x: pp.x, y: pp.y, seq: ev.seq }, api], 'onHit');
      } else if (ev.kind === 'capture' || ev.kind === 'hold') {
        var cap = ev.kind === 'capture';
        if (cap) { I.recolor[ev.to] = { from: V.owner[ev.to], t0: now, dur: fx ? Math.max(300, dur * 0.8) : 0 }; V.owner[ev.to] = ev.faction; }
        V.troops[ev.to] = ev.troops; V.troops[ev.from] = 1;
        if (fx) {
          I.pop[ev.to] = now; I.pop[ev.from] = now;
          if (cap) { I.flashes.push({ region: ev.to, t0: now, dur: Math.max(380, dur), color: '#fffbe6' }); I.rings.push({ region: ev.to, t0: now, dur: Math.max(420, dur), color: fd.color }); }
          var ff = I.F[ev.faction] || fd;
          I.floats.push(placeFloat({ region: ev.to, text: cap ? 'Captured' : 'Held', t0: now, dur: Math.max(900, dur + 400), bg: rgba(shade(ff.color || '#777', -0.35), 0.96), edge: shade(ff.color || '#999', 0.45), color: '#fffaf0' }));
        }
        I.arcs.forEach(function (A2) { if (A2.tEnd == null) A2.tEnd = now + (fx ? dur * 0.5 : 0); });
        I.lastBattle = { from: ev.from, to: ev.to, faction: cap ? ev.faction : ev.attacker, def: cap ? ev.prev : ev.faction, won: cap, troops: ev.troops, turn: ev.turn, rounds: ev.rounds };
      } else if (ev.kind === 'eliminated') {
        if (fx) I.toast = { text: (I.F[ev.faction] || {}).name + ' has been driven from the isles', t0: now, dur: Math.max(1400, dur + 700), color: (I.F[ev.faction] || {}).color };
      } else if (ev.kind === 'turnEnd') {
        I.arcs = I.arcs.filter(function (A3) { return A3.tEnd != null && now - A3.tEnd < 380; });
      }
      I.counts.shown++;
      safe(opt.onShow, [ev, api], 'onShow');
    }
    function finishShow() {
      var ev = I.show.ev; I.show = null;
      safe(opt.onShown, [ev, api], 'onShown');
      if (ev.kind === 'end') { I.ended = ev; I.endT = I.now; I.sel = null; safe(opt.onEnd, [ev.result, { reason: ev.reason, place: ev.place, ranking: ev.ranking, turn: ev.turn, player: I.F[I.S.player].id }, api], 'onEnd'); }
    }
    function pump() {
      for (var guard = 0; guard < 20000; guard++) {
        if (!I.show) { if (I.Q.length && (I.skipping || !paused())) startShow(I.Q.shift()); else break; }
        if (I.show && I.now - I.show.t0 >= I.show.dur) finishShow(); else break;
      }
    }
    function skip(toMine) {
      if (!I.S) return 0;
      var n = 0; I.skipping = true;
      if (I.show) { finishShow(); n++; }
      while (I.Q.length) { var ev = I.Q[0]; if (toMine && ev.kind === 'turnStart' && ev.faction === I.S.player) break; startShow(I.Q.shift()); finishShow(); n++; }
      I.skipping = false; I.counts.skipped += n;
      if (n) { I.arcs = []; I.sparks = []; I.rings = []; I.flashes = []; I.floats = I.floats.filter(function (f) { return I.now - f.t0 < 0; }); }
      return n;
    }

    /* ---------- update: the only place time moves ---------- */
    function updateLabels(dt) {
      var M = I.map, z = I.cam.z, sc = I.pillScale, placed = [], pills = [], order = M.regions.map(function (g, i) { return i; }).sort(function (a, b) { return M.regions[b].size - M.regions[a].size || a - b; });
      M.regions.forEach(function (g, i) { var p = I.pillPos(i), s = pillSize(I.V.troops[i], I.compact); pills.push({ x: p.x - s.w * sc / 2 - 2, y: p.y - s.h * sc / 2 - 2, w: s.w * sc + 4, h: s.h * sc + 4 }); });
      var hit = function (r, list, skip) { for (var k = 0; k < list.length; k++) { if (k === skip) continue; var q = list[k]; if (r.x < q.x + q.w && r.x + r.w > q.x && r.y < q.y + q.h && r.y + r.h > q.y) return true; } return false; };
      var ui = uiRectsList(true), show = {};
      order.forEach(function (i) {
        var g = M.regions[i], rs = Math.sqrt(g.size) * M.grid.R * 0.9 * z, want = P.labels === 'on' || (P.labels !== 'off' && rs > 34 * I.uiScale);
        if (!want) return;
        var p = I.pillPos(i), w = g.name.length * 7.2 * sc + 18, r = { x: p.x - w / 2, y: p.y + 17 * sc - 8, w: w, h: 16 }, mr = layout().map;
        if (r.x < mr.x + 2 || r.x + r.w > mr.x + mr.w - 2 || r.y + r.h > mr.y + mr.h) return;
        if (hit(r, placed, -1) || hit(r, pills, i) || hit(r, ui, -1)) return;
        placed.push(r); show[i] = 1;
      });
      var kf = dt > 0 ? Math.min(1, dt / 140) : 1;
      I.labelA = M.regions.map(function (g, i) { var a = I.labelA[i] || 0, t = show[i] ? 1 : 0; return dt > 0 ? a + (t - a) * kf : t; });
    }
    function update(dt) {
      if (!I.S) return;
      dt = num(dt, STEP); if (!(dt > 0)) return;
      I.now += dt;
      var c = I.cam, kk = 1 - Math.exp(-dt / 140);
      c.x += (c.tx - c.x) * kk; c.y += (c.ty - c.y) * kk; c.z += (c.tz - c.z) * kk;
      I.compact = I.cam.z * I.map.grid.R < 7.5;
      I.pillScale = P.ui * clamp(0.92 + 0.3 * (I.cam.z / I.cam.fit - 1), 0.85, layout().wide ? 1.45 : 1.08);   // phones start close: keep pills compact
      pump();
      // computer turns resolve when the screen has caught up: under autoplay one faction at a time
      if (!I.Q.length && !I.show && !I.S.over && I.ended == null && (I.auto || I.S.cur !== I.S.player)) {
        aiTurn(I.S, I.S.cur === I.S.player ? P.autoAttacks : P.aiAttacks); drain(); pump();
        if (I.auto) I.sel = null;
      }
      var now = I.now;
      I.floats = I.floats.filter(function (f) { return now - f.t0 < f.dur; });
      I.sparks = I.sparks.filter(function (f) { return now - f.t0 < f.dur; });
      I.rings = I.rings.filter(function (f) { return now - f.t0 < f.dur; });
      I.flashes = I.flashes.filter(function (f) { return now - f.t0 < f.dur; });
      I.arcs = I.arcs.filter(function (A) { return A.tEnd == null || now - A.tEnd < 400; });
      if (I.banner && now - I.banner.t0 > I.banner.dur) I.banner = null;
      if (I.toast && now - I.toast.t0 > I.toast.dur) I.toast = null;
      if (I.msg && now - I.msg.t0 > 2200) I.msg = null;
      for (var r in I.recolor) if (now - I.recolor[r].t0 > I.recolor[r].dur) delete I.recolor[r];
      updateLabels(dt);
    }

    /* ---------- player commands ---------- */
    function say(t) { I.msg = { text: t, t0: I.now }; }
    function attack(from, to) {
      if (!I.canAct()) return false;
      var why = canAttack(I.S, I.S.player, from, to);
      if (why) { say(why === 'not adjacent' ? 'Only neighbours or regions across a sea route can be attacked.' : why === 'needs 2 troops' ? 'A region needs 2+ troops to attack.' : 'Pick your region first, then a red neighbour.'); return false; }
      var res = battle(I.S, from, to); drain();
      I.sel = res && res.won && I.S.troops[to] > 1 ? to : (I.S.troops[from] > 1 ? from : null);
      return res;
    }
    function endTurn() {
      if (!I.canAct()) return false;
      I.sel = null; endTurnRules(I.S);
      while (!I.S.over && I.S.cur !== I.S.player) aiTurn(I.S, P.aiAttacks);
      drain(); return true;
    }
    function regionAt(sx, sy) { var m = layout().map; if (sx < m.x || sy < m.y || sx > m.x + m.w || sy > m.y + m.h) return null; var w = I.s2w(sx, sy), c = I.map.grid.cellAt(w.x, w.y); if (c < 0) return null; var r = I.map.region[c]; return r >= 0 ? r : null; }
    function pickRegion(r) {
      I.inspect = null;
      if (r == null) { I.sel = null; return; }
      var S = I.S, mine = I.V.owner[r] === S.player;
      I.cursor = r;
      if (!I.canAct()) { I.inspect = r; return; }
      if (I.sel == null) {
        if (mine && S.troops[r] > 1) I.sel = r;
        else if (mine) say('This region has only 1 troop: it cannot attack.');
        else { I.inspect = r; say('Pick your region first, then a red neighbour.'); }
        return;
      }
      if (r === I.sel) { I.sel = null; return; }
      if (mine) { if (S.troops[r] > 1) I.sel = r; else { I.sel = null; say('This region has only 1 troop: it cannot attack.'); } return; }
      attack(I.sel, r);
    }
    function inRect(b, x, y) { return b && x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h; }
    function tap(x, y) {
      var L = layout();
      if (L.zoomIn && inRect(L.zoomIn, x, y)) { zoomTo(I.cam.tz * 1.35); return 'zoom'; }
      if (L.zoomOut && inRect(L.zoomOut, x, y)) { zoomTo(I.cam.tz / 1.35); return 'zoom'; }
      if (inRect(L.endBtn, x, y)) {
        if (I.ended) { safe(opt.onNewWar, [api], 'onNewWar'); return 'new'; }
        if (I.auto) { api.setAuto(false); safe(opt.onAuto, [false, api], 'onAuto'); return 'auto'; }
        endTurn(); return 'end';
      }
      if (I.ended) return 'ended';
      if (inRect(L.skipBtn, x, y)) { skip(); return 'skip'; }
      var ui = uiRectsList(false); for (var k = 0; k < ui.length; k++) if (inRect(ui[k], x, y)) return 'ui';
      I.keyboard = false; pickRegion(regionAt(x, y)); return 'map';
    }
    function moveCursor(dir) {
      var M = I.map, from = I.cursor != null ? I.cursor : I.sel != null ? I.sel : null;
      if (from == null) { for (var i = 0; i < M.regions.length; i++) if (I.V.owner[i] === I.S.player) { from = i; break; } I.cursor = from; return; }
      var ang = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[dir], a = M.regions[from], best = null, bs = 1e18;
      M.regions.forEach(function (b, j) {
        if (j === from) return; var dx = b.ax - a.ax, dy = b.ay - a.ay, d = Math.sqrt(dx * dx + dy * dy); if (d < 1) return;
        var da = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - ang), Math.cos(Math.atan2(dy, dx) - ang))); if (da > 1.2) return;
        var s = d * (1 + da * 1.6) * (a.adj.indexOf(j) >= 0 ? 0.6 : 1); if (s < bs) { bs = s; best = j; }
      });
      if (best != null) { I.cursor = best; keepVisible(M.regions[best].ax, M.regions[best].ay, 90); }
    }
    function key(k) {
      if (!I.S) return false;
      if (k === 'skip') { skip(); return true; }
      if (k === 'zoomin') { zoomTo(I.cam.tz * 1.35); return true; }
      if (k === 'zoomout') { zoomTo(I.cam.tz / 1.35); return true; }
      if (k === 'home') { var f = fitZoom(); I.cam.tz = f; I.cam.tx = (I.bbox.x0 + I.bbox.x1) / 2; I.cam.ty = (I.bbox.y0 + I.bbox.y1) / 2; return true; }
      if (k === 'left' || k === 'right' || k === 'up' || k === 'down') { I.keyboard = true; moveCursor(k); return true; }
      if (k === 'ok') { I.keyboard = true; if (I.cursor == null) { moveCursor('right'); return true; } pickRegion(I.cursor); return true; }
      if (k === 'back') { I.sel = null; return true; }
      if (k === 'end') { return endTurn(); }
      return false;
    }
    function pointer(type, x, y, id) {
      if (!I.S) return;
      id = id == null ? 0 : id; var c = I.cam;
      if (type === 'down') {
        I.ptrs[id] = { x: x, y: y, sx: x, sy: y, moved: false };
        var ids = Object.keys(I.ptrs);
        if (ids.length === 2) { var a = I.ptrs[ids[0]], b = I.ptrs[ids[1]], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; I.pinch = { d0: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), z0: c.z, w: I.s2w(mx, my) }; a.moved = b.moved = true; }
      } else if (type === 'move') {
        var p = I.ptrs[id];
        if (!p) { var h = regionAt(x, y); I.hover = h; if (h != null) I.keyboard = false; return; }
        if (I.pinch) {
          p.x = x; p.y = y; var ks = Object.keys(I.ptrs); if (ks.length < 2) return;
          var A = I.ptrs[ks[0]], B = I.ptrs[ks[1]], d = Math.max(10, Math.hypot(A.x - B.x, A.y - B.y)), mx2 = (A.x + B.x) / 2, my2 = (A.y + B.y) / 2, m = layout().map;
          var z = clamp(I.pinch.z0 * d / I.pinch.d0, zMin(), zMax());
          c.z = c.tz = z; c.x = c.tx = I.pinch.w.x - (mx2 - m.x - m.w / 2) / z; c.y = c.ty = I.pinch.w.y - (my2 - m.y - m.h / 2) / z; clampCam(c); c.tx = c.x; c.ty = c.y; I.lastDrag = I.now;
          return;
        }
        if (!p.moved && Math.hypot(x - p.sx, y - p.sy) > 7) p.moved = true;
        if (p.moved) { c.x -= (x - p.x) / c.z; c.y -= (y - p.y) / c.z; clampCam(c); c.tx = c.x; c.ty = c.y; c.tz = c.z; I.lastDrag = I.now; }
        p.x = x; p.y = y;
      } else if (type === 'up' || type === 'cancel') {
        var q = I.ptrs[id]; delete I.ptrs[id];
        if (Object.keys(I.ptrs).length < 2) { if (I.pinch) Object.keys(I.ptrs).forEach(function (k2) { I.ptrs[k2].moved = true; }); I.pinch = null; }
        if (q && !q.moved && type === 'up') return tap(x, y);
      }
    }
    function wheel(dy, x, y) { if (!I.S) return; zoomTo(I.cam.tz * Math.exp(-clamp(dy, -300, 300) * 0.0016), x, y); I.lastDrag = I.now; }

    /* ---------- UI ---------- */
    function uiRectsList(forLabels) {
      var L = layout(), out = [];
      if (L.wide) { out.push({ name: 'factions', x: L.panel.x, y: L.panel.y, w: L.panel.w, h: L.panel.h }); if (L.card.h > 40) out.push({ name: 'card', x: L.card.x, y: L.card.y, w: L.card.w, h: L.card.h }); out.push({ name: 'help', x: L.help.x, y: L.help.y, w: L.help.w, h: L.help.h }); if (L.legend) out.push({ name: 'legend', x: L.legend.x, y: L.legend.y, w: L.legend.w, h: L.legend.h }); }
      else { out.push({ name: 'top', x: L.top.x, y: L.top.y, w: L.top.w, h: L.top.h }); out.push({ name: 'bottom', x: L.bottom.x, y: L.bottom.y, w: L.bottom.w, h: L.bottom.h }); if (cardRegion() != null) out.push({ name: 'card', x: L.card.x, y: L.card.y, w: L.card.w, h: L.card.h }); }
      out.push({ name: 'endTurn', x: L.endBtn.x, y: L.endBtn.y, w: L.endBtn.w, h: L.endBtn.h });
      if (!I.ended) out.push({ name: 'skip', x: L.skipBtn.x, y: L.skipBtn.y, w: L.skipBtn.w, h: L.skipBtn.h });
      if (L.zoomIn) out.push({ name: 'zoomIn', x: L.zoomIn.x, y: L.zoomIn.y, w: L.zoomIn.w, h: L.zoomIn.h }, { name: 'zoomOut', x: L.zoomOut.x, y: L.zoomOut.y, w: L.zoomOut.w, h: L.zoomOut.h });
      if (I.banner) out.push({ name: 'banner', x: L.banner.x, y: L.banner.y, w: L.banner.w, h: L.banner.h });
      if (!forLabels && I.ended) { var rc = resultRect(L); out.push({ name: 'result', x: rc.x, y: rc.y, w: rc.w, h: rc.h }); }
      if (I.toast || I.msg) { var tr = toastRect(L); out.push({ name: 'toast', x: tr.x, y: tr.y, w: tr.w, h: tr.h }); }
      return out;
    }
    function cardRegion() { return I.sel != null ? I.sel : I.hover != null ? I.hover : I.keyboard && I.cursor != null ? I.cursor : I.inspect != null ? I.inspect : null; }
    function toastRect(L) { var w = Math.min(Math.round(420 * I.uiScale), L.map.w - 24), h = Math.round(40 * I.uiScale); return { x: L.map.x + (L.map.w - w) / 2, y: L.wide ? L.help.y - h - 10 : L.map.y + L.map.h - h - 8 - (cardRegion() != null ? L.card.h + 6 : 0), w: w, h: h }; }
    function resultRect(L) { var n = I.F.length, w = Math.min(Math.round(330 * I.uiScale), L.map.w - 24), h = Math.round((102 + n * 26) * I.uiScale); return { x: L.map.x + (L.map.w - w) / 2, y: L.map.y + Math.max(10, (L.map.h - h) / 2), w: w, h: h }; }
    function factionStats(owner, troops) {
      var out = I.F.map(function () { return { regions: 0, troops: 0 }; });
      for (var i = 0; i < owner.length; i++) { var o = out[owner[i]]; if (o) { o.regions++; o.troops += troops[i]; } }
      return out;
    }
    function drawUIImpl(g) {
      if (!I.S) return;
      var L = layout(), u = I.uiScale, now = I.now, V = I.V, st = factionStats(V.owner, V.troops), nR = I.map.regions.length;
      var curF = I.F[V.cur] || I.F[0], mineTurn = V.cur === I.S.player && !I.auto;
      g.save();
      if (L.wide) {
        // faction panel
        var pn = L.panel; panel(g, pn.x, pn.y, pn.w, pn.h);
        text(g, 'TURN ' + Math.min(V.turn, P.turns) + ' / ' + P.turns, pn.x + 12, pn.y + 17 * u, { size: 13 * u, weight: 700, font: SERIF, color: '#f3dfae', ow: 0 });
        text(g, nR + ' regions', pn.x + pn.w - 12, pn.y + 17 * u, { size: 10.5 * u, weight: 700, align: 'right', color: '#b9b2a2' });
        I.F.forEach(function (fd, f) {
          var y = pn.y + (30 + f * 36) * u, h = 34 * u, s = st[f], dead = !s.regions, cur = f === V.cur && !I.ended;
          if (cur) { g.save(); rr(g, pn.x + 5, y, pn.w - 10, h - 2, 7); g.fillStyle = rgba(fd.color, 0.22 + 0.08 * Math.sin(now / 260)); g.fill(); g.strokeStyle = rgba(shade(fd.color, 0.4), 0.9); g.lineWidth = 1.2; g.stroke(); g.restore(); }
          crest(g, fd, pn.x + 22 * u, y + h / 2 - 1, 11 * u, { dead: dead });
          text(g, fd.name + (f === I.S.player ? ' (you)' : ''), pn.x + 39 * u, y + 11 * u, { size: 12 * u, weight: 800, color: dead ? '#8a8a90' : '#fbf3e2', maxW: pn.w - 39 * u - 46 * u });
          // share bar
          var bw = pn.w - 39 * u - 50 * u, bx = pn.x + 39 * u, by = y + 21 * u;
          g.fillStyle = 'rgba(0,0,0,0.45)'; rr(g, bx, by, bw, 5 * u, 2.5 * u); g.fill();
          if (s.regions) { g.fillStyle = fd.color; rr(g, bx, by, Math.max(4, bw * s.regions / nR), 5 * u, 2.5 * u); g.fill(); }
          text(g, dead ? '-' : s.regions, pn.x + pn.w - 12, y + 10 * u, { size: 14 * u, weight: 900, align: 'right', color: dead ? '#7a7a80' : '#ffffff', ow: 2.5 });
          text(g, dead ? 'gone' : s.troops + ' troops', pn.x + pn.w - 12, y + 24 * u, { size: 9.5 * u, weight: 700, align: 'right', color: '#c9c0ac' });
          if (dead) { g.strokeStyle = 'rgba(200,200,205,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(pn.x + 39 * u, y + 11 * u); g.lineTo(pn.x + 39 * u + measure(g, fd.name, 12 * u, 800), y + 11 * u); g.stroke(); }
        });
        drawCard(g, L, L.card);
        if (L.legend) drawLegend(g, L.legend);
        // help line
        var hp = L.help; g.save(); rr(g, hp.x, hp.y, hp.w, hp.h, hp.h / 2); g.fillStyle = 'rgba(14,18,26,0.72)'; g.fill(); g.restore();
        text(g, helpText(true), hp.x + 12, hp.y + hp.h / 2 + 0.5, { size: 11.5 * u, weight: 700, color: '#efe6d2', maxW: hp.w - 22 });
      } else {
        // phone: top strip with the turn and one chip per faction
        var tp = L.top; panel(g, tp.x, tp.y, tp.w, tp.h, { r: 10 });
        text(g, 'TURN', tp.x + 10, tp.y + 15 * u, { size: 9.5 * u, weight: 800, color: '#c8b98e' });
        text(g, Math.min(V.turn, P.turns) + '/' + P.turns, tp.x + 10, tp.y + 32 * u, { size: 14 * u, weight: 900, color: '#ffe9b8', font: SERIF });
        var cx0 = tp.x + 58 * u, cw = (tp.w - 58 * u - 6) / I.F.length;
        I.F.forEach(function (fd, f) {
          var x = cx0 + f * cw, s = st[f], cur = f === V.cur && !I.ended;
          if (cur) { g.save(); rr(g, x + 1, tp.y + 5, cw - 2, tp.h - 10, 7); g.fillStyle = rgba(fd.color, 0.3); g.fill(); g.strokeStyle = shade(fd.color, 0.4); g.lineWidth = 1.2; g.stroke(); g.restore(); }
          crest(g, fd, x + 14 * u, tp.y + tp.h / 2, 9.5 * u, { dead: !s.regions });
          text(g, s.regions ? s.regions : '-', x + 27 * u, tp.y + tp.h / 2 - 5 * u, { size: 13 * u, weight: 900, color: '#fff', ow: 2.4 });
          text(g, f === I.S.player ? 'you' : s.troops + 't', x + 27 * u, tp.y + tp.h / 2 + 9 * u, { size: 9.5 * u, weight: 700, color: '#d8ceb8' });
        });
        var bt = L.bottom; panel(g, bt.x, bt.y, bt.w, bt.h, { r: 10 });
        var lines = helpText(false).split('\n');
        lines.forEach(function (ln, n) { text(g, ln, L.help.x + 4, L.help.y + 12 * u + n * 16 * u, { size: 12 * u, weight: 700, color: n ? '#cfc6b2' : '#f6eedc', maxW: L.help.w - 6 }); });
        if (cardRegion() != null) drawCard(g, L, L.card);
      }
      // buttons
      var busy = !!(I.Q.length || I.show);
      if (I.ended) button(g, L.endBtn, { label: opt.onNewWar ? 'New war' : 'War over', dis: !opt.onNewWar, color: '#3f8a52', key: L.wide && opt.onNewWar ? 'Z' : null, size: 14 * u });
      else if (I.auto) button(g, L.endBtn, { label: 'Stop autoplay', color: '#7a5a8c', key: L.wide ? 'P' : null, size: 13 * u });
      else button(g, L.endBtn, { label: 'End turn', dis: !I.canAct(), color: '#b8812f', key: L.wide ? 'E' : null, size: 14 * u });
      if (!I.ended) button(g, L.skipBtn, { label: L.wide ? 'Skip animation' : 'Skip', dis: !busy, color: '#4f6f8c', key: L.wide ? 'Space' : null, size: 12 * u });
      if (L.zoomIn) { button(g, L.zoomIn, { label: '+', color: '#4b5568', size: 17 * u }); button(g, L.zoomOut, { label: '\u2212', color: '#4b5568', size: 17 * u }); }
      // turn banner
      if (I.banner) {
        var bn = I.banner, b = L.banner, ub = (now - bn.t0) / bn.dur, a = ub < 0.18 ? ease(ub / 0.18) : ub > 0.8 ? 1 - ease((ub - 0.8) / 0.2) : 1, fdb = I.F[bn.ev.faction] || curF, yo = (1 - a) * -14;
        g.save(); g.globalAlpha = a;
        panel(g, b.x, b.y + yo, b.w, b.h, { top: 'rgba(30,34,44,0.95)', bottom: 'rgba(16,18,26,0.96)', edge: shade(fdb.color, 0.3) });
        g.save(); rr(g, b.x, b.y + yo, 8, b.h, 4); g.fillStyle = fdb.color; g.fill(); g.restore();
        crest(g, fdb, b.x + 34 * u, b.y + yo + b.h / 2, 17 * u);
        var mine2 = bn.ev.faction === I.S.player;
        text(g, 'TURN ' + bn.ev.turn + (mine2 && !I.auto ? ' \u00b7 YOUR MOVE' : ''), b.x + 60 * u, b.y + yo + 16 * u, { size: 10.5 * u, weight: 800, color: '#cdbf98' });
        text(g, fdb.name, b.x + 60 * u, b.y + yo + 35 * u, { size: 19 * u, weight: 700, font: SERIF, color: '#fff6e2', ow: 3, maxW: b.w - 60 * u - 96 * u });
        rr(g, b.x + b.w - 84 * u, b.y + yo + b.h / 2 - 12 * u, 72 * u, 24 * u, 12 * u); g.fillStyle = 'rgba(64,112,52,0.95)'; g.fill(); g.strokeStyle = '#d9f7a8'; g.lineWidth = 1.3; g.stroke();
        text(g, '+' + bn.reinf + ' troops', b.x + b.w - 48 * u, b.y + yo + b.h / 2 + 0.5, { size: 11 * u, weight: 900, align: 'center', color: '#f4ffe0', ow: 2 });
        g.restore();
      }
      // toast (eliminations, rule hints)
      var tt = I.toast || (I.msg ? { text: I.msg.text, t0: I.msg.t0, dur: 2200 } : null);
      if (tt) {
        var trc = toastRect(L), ut = (now - tt.t0) / tt.dur, at = ut < 0.12 ? ut / 0.12 : ut > 0.82 ? (1 - ut) / 0.18 : 1;
        g.save(); g.globalAlpha = clamp(at, 0, 1); rr(g, trc.x, trc.y, trc.w, trc.h, trc.h / 2); g.fillStyle = 'rgba(18,14,10,0.9)'; g.fill(); g.strokeStyle = tt.color || 'rgba(230,200,140,0.8)'; g.lineWidth = 1.4; g.stroke(); g.restore();
        textBox(g, tt.text, trc.x + trc.w / 2, trc.y + trc.h / 2 + 0.5, { size: 12 * u, weight: 800, align: 'center', color: '#fff1d6', maxW: trc.w - 28, maxLines: 2, alpha: clamp(at, 0, 1) });
      }
      if (I.ended) drawResult(g, L);
      g.restore();
    }
    function helpText(wide) {
      if (I.ended) return wide ? 'The war is over.' : 'The war is over.\n ';
      var mine = I.V.cur === I.S.player && !I.auto, busy = !!(I.Q.length || I.show), cf = I.F[I.V.cur] || {};
      if (I.auto) return wide ? 'Autoplay: the computer plays every faction. Drag to pan, wheel or pinch to zoom.' : 'Autoplay is on.\nDrag pans, pinch zooms.';
      if (mine && busy) return wide ? 'Battle under way: troops fall one round at a time. Space skips the animation.' : 'Battle under way.\nSkip shows the result.';
      if (!mine || busy) return wide ? cf.name + ' is moving. Space skips the animation. Drag to pan, wheel to zoom.' : cf.name + ' is moving.\nSkip jumps ahead.';
      if (I.sel != null) return wide ? 'Tap a red neighbour to attack from ' + I.map.regions[I.sel].name + '. X or tap it again to cancel.' : 'Tap a red neighbour.\nTap again to cancel.';
      return wide ? 'Your move: tap one of your regions (2+ troops), then a red neighbour. E ends the turn.' : 'Tap your region,\nthen a red neighbour.';
    }
    function drawCard(g, L, cd) {
      var r = cardRegion(); if (cd.h < 40) return;
      if (r == null) { if (L.wide) drawInfoCard(g, cd); return; }
      var rg = I.map.regions[r], u = I.uiScale, V = I.V, fd = I.F[V.owner[r]] || {}, T = I.T[rg.terrain] || {}, me = V.owner[r] === I.S.player;
      panel(g, cd.x, cd.y, cd.w, cd.h);
      crest(g, fd, cd.x + 20 * u, cd.y + 20 * u, 11 * u);
      text(g, rg.name, cd.x + 38 * u, cd.y + 14 * u, { size: 14 * u, weight: 700, font: SERIF, color: '#fff3d6', maxW: cd.w - 46 * u });
      text(g, (fd.name || '?') + (me ? ' (you)' : ''), cd.x + 38 * u, cd.y + 29 * u, { size: 10.5 * u, weight: 800, color: shade(fd.color || '#aaa', 0.45), maxW: cd.w - 46 * u });
      var wide = L.wide, y2 = cd.y + (wide ? 50 : 48) * u;
      var line1 = (T.name || rg.terrain) + ': defender x' + (P.edge * rg.defense).toFixed(2), line2 = V.troops[r] + (V.troops[r] === 1 ? ' troop' : ' troops') + ' \u00b7 ' + rg.adj.length + (rg.adj.length === 1 ? ' neighbour' : ' neighbours') + (rg.sea.length ? ' (' + rg.sea.length + ' by sea)' : '');
      if (wide) {
        text(g, line1, cd.x + 12, y2, { size: 11.5 * u, weight: 700, color: '#e9dfc8', maxW: cd.w - 22 });
        text(g, line2, cd.x + 12, y2 + 17 * u, { size: 11.5 * u, weight: 700, color: '#e9dfc8', maxW: cd.w - 22 });
        if (cd.h > 92 * u) {
          var hint = I.sel != null && r !== I.sel && I.map.regions[I.sel].adj.indexOf(r) >= 0 && V.owner[r] !== I.S.player ? 'Attack: ' + (V.troops[I.sel] - 1) + ' vs ' + V.troops[r] + ' (odds ' + odds(V.troops[I.sel] - 1, V.troops[r], P.edge * rg.defense) + '%)' : me ? (V.troops[r] > 1 ? 'Can attack its enemy neighbours.' : 'Too few troops to attack.') : 'Enemy region.';
          text(g, hint, cd.x + 12, y2 + 36 * u, { size: 11 * u, weight: 800, color: '#ffd58a', maxW: cd.w - 22 });
        }
      } else {
        text(g, line1 + '  \u00b7  ' + line2, cd.x + 12, y2, { size: 11.5 * u, weight: 700, color: '#e9dfc8', maxW: cd.w - 22 });
      }
    }
    // the card when no region is picked: the last battle shown, or how to play
    function drawInfoCard(g, cd) {
      var u = I.uiScale, B = I.lastBattle; panel(g, cd.x, cd.y, cd.w, cd.h);
      if (!B) {
        text(g, 'HOW TO PLAY', cd.x + 12, cd.y + 15 * u, { size: 10.5 * u, weight: 800, color: '#c8b98e' });
        textBox(g, 'Pick one of your regions with 2+ troops, then a red neighbour. Fresh troops land on your border each turn.', cd.x + 12, cd.y + 26 * u, { size: 11.5 * u, weight: 700, color: '#e9dfc8', maxW: cd.w - 24, maxLines: 4, base: 'top', lh: 15 * u });
        return;
      }
      var fa = I.F[B.faction] || {}, fd = I.F[B.def] || {}, M = I.map.regions;
      text(g, 'LAST BATTLE \u00b7 TURN ' + B.turn, cd.x + 12, cd.y + 15 * u, { size: 10.5 * u, weight: 800, color: '#c8b98e', maxW: cd.w - 24 });
      crest(g, fa, cd.x + 21 * u, cd.y + 39 * u, 9 * u); crest(g, fd, cd.x + 21 * u, cd.y + 64 * u, 9 * u);
      text(g, M[B.from].name + ' attacked', cd.x + 36 * u, cd.y + 39 * u, { size: 12 * u, weight: 800, color: '#fbf3e2', maxW: cd.w - 46 * u });
      text(g, M[B.to].name + (B.won ? ' fell' : ' held'), cd.x + 36 * u, cd.y + 64 * u, { size: 12 * u, weight: 800, color: B.won ? '#ffd58a' : '#bfe3a8', maxW: cd.w - 46 * u });
      text(g, B.rounds + (B.rounds === 1 ? ' round' : ' rounds') + ' \u00b7 ' + B.troops + (B.troops === 1 ? ' troop' : ' troops') + ' left in it', cd.x + 12, cd.y + 88 * u, { size: 11 * u, weight: 700, color: '#d8ceb6', maxW: cd.w - 24 });
    }
    // chance that a attackers beat d defenders with the edge (exact, small table), as a whole percent
    function odds(a, d, e) {
      if (a < 1) return 0; if (d < 1) return 100;
      a = Math.min(a, 60); d = Math.min(d, 60);
      var prev = []; for (var x = 0; x <= a; x++) { prev[x] = []; for (var y = 0; y <= d; y++) prev[x][y] = y === 0 && x > 0 ? 1 : 0; }
      for (x = 1; x <= a; x++) for (y = 1; y <= d; y++) { var p = x / (x + y * e); prev[x][y] = p * prev[x][y - 1] + (1 - p) * prev[x - 1][y]; }
      return Math.round(prev[a][d] * 100);
    }
    function drawResult(g, L) {
      var ev = I.ended, rc = resultRect(L), u = I.uiScale, a = clamp((I.now - (I.endT || 0)) / 400, 0, 1);
      g.save(); g.globalAlpha = 0.5 * a; g.fillStyle = '#05080c'; g.fillRect(L.map.x, L.map.y, L.map.w, L.map.h); g.restore();
      g.save(); g.globalAlpha = a;
      panel(g, rc.x, rc.y, rc.w, rc.h, { edge: ev.result === 'win' ? '#ffd56a' : '#e0786a' });
      var title = ev.result === 'win' ? (ev.reason === 'conquest' ? 'THE ISLES ARE YOURS' : 'VICTORY') : ev.reason === 'eliminated' ? 'DRIVEN FROM THE ISLES' : 'DEFEAT';
      text(g, title, rc.x + rc.w / 2, rc.y + 30 * u, { size: 22 * u, weight: 700, font: SERIF, align: 'center', color: ev.result === 'win' ? '#ffe08a' : '#ff9a8a', ow: 4, maxW: rc.w - 20 });
      var sub = ev.reason === 'turns' ? 'Turn limit: ranked by regions held (you placed ' + ev.place + ')' : ev.reason === 'conquest' ? 'Every region flies your banner (turn ' + ev.turn + ')' : 'Your last region fell on turn ' + ev.turn;
      text(g, sub, rc.x + rc.w / 2, rc.y + 56 * u, { size: 11.5 * u, weight: 700, align: 'center', color: '#e6dcc6', maxW: rc.w - 20 });
      (ev.ranking || []).forEach(function (row, n) {
        var y = rc.y + (80 + n * 26) * u, fd = I.F[row.faction] || {};
        g.save(); rr(g, rc.x + 14, y - 11 * u, rc.w - 28, 22 * u, 6); g.fillStyle = row.faction === I.S.player ? 'rgba(255,220,140,0.16)' : 'rgba(0,0,0,0.25)'; g.fill(); g.restore();
        text(g, (n + 1) + '.', rc.x + 24, y, { size: 12 * u, weight: 900, color: '#d9cba4' });
        crest(g, fd, rc.x + 50 * u, y, 8.5 * u, { dead: !row.regions });
        text(g, fd.name + (row.faction === I.S.player ? ' (you)' : ''), rc.x + 64 * u, y, { size: 12 * u, weight: 800, color: '#fff4dc', maxW: rc.w - 64 * u - 96 * u });
        text(g, row.regions + ' reg \u00b7 ' + row.troops + ' tr', rc.x + rc.w - 24, y, { size: 11 * u, weight: 700, align: 'right', color: '#d8ceb6' });
      });
      g.restore();
    }

    /* ---------- the public instance ---------- */
    var api = {
      version: VERSION,
      start: start,
      update: update,
      drawScene: function (ctx) { if (!I.S || !ctx) return; try { var tr = ctx.getTransform ? ctx.getTransform() : null; if (!I.cache && tr) { I.cacheScale = clamp(Math.ceil(Math.abs(tr.a) * I.cam.fit * 1.6), 2, 4); I.cache = buildCache(I); } drawSceneImpl(ctx, I); } catch (e) { warn('drawScene', e); } },
      drawUI: function (ctx) { if (!ctx) return; try { drawUIImpl(ctx); } catch (e) { warn('drawUI', e); } },
      draw: function (ctx) { api.drawScene(ctx); api.drawUI(ctx); },
      key: key, pointer: pointer, wheel: wheel, tap: tap,
      attack: attack, endTurn: endTurn, skip: skip, canAct: function () { return I.canAct(); },
      setAuto: function (on) { I.auto = !!on; if (I.auto) I.sel = null; if (I.S) { I.S.spectate = I.auto; if (!I.auto && !I.S.over && !regionsOf(I.S, I.S.player).length) { checkOver(I.S); drain(); } } }, auto: function () { return I.auto; },
      setSpeed: function (s) { P.speed = Math.max(0, num(s, 1)); }, speed: function () { return speedNow(); },
      setPlayback: function (h) { I.hook = h || null; }, playback: function () { return I.hook; },
      setView: function (v) { setView(v); if (I.map) { var f = fitZoom(), r = f / (I.cam.fit || f); I.cam.fit = f; I.cam.z *= r; I.cam.tz *= r; } },
      focus: function (t) {
        if (!I.map) return; var ids = [];
        if (t != null && typeof t === 'object') { ['from', 'to', 'region'].forEach(function (k2) { if (t[k2] != null) ids.push(+String(t[k2]).replace('r', '')); }); if (t.adds) t.adds.forEach(function (a) { ids.push(a.region); }); }
        else if (t != null) ids.push(+String(t).replace('r', ''));
        ids = ids.filter(function (i) { return I.map.regions[i]; }); if (!ids.length) return;
        var x = 0, y = 0; ids.forEach(function (i) { x += I.map.regions[i].ax; y += I.map.regions[i].ay; });
        I.cam.tx = x / ids.length; I.cam.ty = y / ids.length; I.cam.tz = Math.max(I.cam.tz, I.cam.fit * 1.6); I.lastDrag = I.now;
      },
      select: function (r) { r = r == null ? null : +String(r).replace('r', ''); pickRegion(r); },
      // reads
      map: function () { return I.map; }, rules: function () { return I.S; }, factions: function () { return I.F; }, terrains: function () { return I.T; },
      params: function () { return P; }, now: function () { return I.now; }, camera: function () { return { x: I.cam.x, y: I.cam.y, z: I.cam.z, fit: I.cam.fit }; },
      pending: function () { return I.Q.slice(); }, showing: function () { return I.show ? I.show.ev : null; },
      shown: function () { return { owner: I.V.owner.slice(), troops: I.V.troops.slice(), turn: I.V.turn, current: I.V.cur }; },
      selected: function () { return I.sel; }, ended: function () { return I.ended; },
      canAttack: function (from, to) { return I.S ? canAttack(I.S, I.S.owner[from], from, to) : 'no war'; },
      reinforceCount: function (f) { return I.S ? reinforceCount(I.S, f == null ? I.S.player : f) : 0; },
      odds: odds,
      fieldRect: function () { var m = layout().map; return { x: m.x, y: m.y, w: m.w, h: m.h }; },
      uiRects: function () { return uiRectsList(false); },
      anchor: function (id) {
        var i = +String(id).replace('r', ''); if (!I.map || !I.map.regions[i]) return null;
        var p = I.pillPos(i), s = pillSize(I.V.troops[i], I.compact), w = s.w * I.pillScale, h = s.h * I.pillScale, m = layout().map;
        return { x: p.x, y: p.y, cy: p.y, left: p.x - w / 2, top: p.y - h / 2, w: w, h: h, footY: p.y + h / 2, visible: p.x >= m.x && p.y >= m.y && p.x <= m.x + m.w && p.y <= m.y + m.h, owner: (I.F[I.V.owner[i]] || {}).id, troops: I.V.troops[i], dead: false };
      },
      unitRects: function () { if (!I.map) return []; return I.map.regions.map(function (g, i) { var a = api.anchor(i); return { id: g.id, kind: 'region', x: a.left, y: a.top, w: a.w, h: a.h }; }); },
      regionAt: regionAt,
      actors: function () {
        if (!I.map) return [];
        return I.map.regions.map(function (g, i) { var a = api.anchor(i); return { id: g.id, kind: 'region', x: Math.round(a.x), y: Math.round(a.y), facing: 'right', noFace: true, owner: a.owner, troops: a.troops, name: g.name }; });
      },
      state: function () {
        if (!I.S) return null;
        var S = I.S, rs = factionStats(S.owner, S.troops), vs = factionStats(I.V.owner, I.V.troops), o = {}, ov = {}, tr = {};
        I.F.forEach(function (fd, f) { o[fd.id] = rs[f].regions; ov[fd.id] = vs[f].regions; tr[fd.id] = vs[f].troops; });
        return { turn: S.turn, shownTurn: I.V.turn, current: (I.F[I.V.cur] || {}).id, rulesCurrent: (I.F[S.cur] || {}).id, player: (I.F[S.player] || {}).id,
          regions: o, shownRegions: ov, troops: tr, pending: I.Q.length + (I.show ? 1 : 0), showing: I.show ? I.show.ev.kind : null,
          over: S.over ? S.over.result + ':' + S.over.reason : null, ended: I.ended ? I.ended.result : null, selected: I.sel == null ? null : 'r' + I.sel,
          battles: S.battles, captures: S.captures, seq: S.seq, auto: I.auto, seed: I.map.seed, regionsTotal: I.map.regions.length, zoom: +(I.cam.z / I.cam.fit).toFixed(3) };
      },
      _internal: I
    };
    return api;
  }
  // endTurn in the rules is called endTurnRules inside the instance (the instance has its own endTurn command)
  var endTurnRules = endTurn;
