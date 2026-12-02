
  /* ---------- drawing: text and shapes (screen space) ---------- */
  var FONT = '"Trebuchet MS", "Segoe UI", system-ui, -apple-system, sans-serif', SERIF = 'Georgia, "Palatino Linotype", "Book Antiqua", serif';
  function rr(g, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function fontOf(o, size) { return (o.italic ? 'italic ' : '') + (o.weight || 700) + ' ' + size.toFixed(2) + 'px ' + (o.font || FONT); }
  // text(g, s, x, y, {size, weight, align, color, ow (outline px), oc, maxW, alpha, font, base}) -> drawn width.
  // A string wider than maxW first shrinks (down to 75%), then is cut with an ellipsis and counted in _truncated().
  function text(g, s, x, y, o) {
    o = o || {}; s = String(s); var size = o.size || 12; g.font = fontOf(o, size);
    var w = g.measureText(s).width;
    if (o.maxW && w > o.maxW) {
      var k = Math.max(0.75, o.maxW / w); size *= k; g.font = fontOf(o, size); w = g.measureText(s).width;
      if (w > o.maxW + 0.5) { TRUNC.n++; if (TRUNC.list.length < 20 && TRUNC.list.indexOf(s) < 0) TRUNC.list.push(s); while (s.length > 1 && g.measureText(s + '\u2026').width > o.maxW) s = s.slice(0, -1); s += '\u2026'; w = g.measureText(s).width; }
    }
    g.textAlign = o.align || 'left'; g.textBaseline = o.base || 'middle';
    var a = g.globalAlpha; if (o.alpha != null) g.globalAlpha = a * o.alpha;
    if (o.ow) { g.lineJoin = 'round'; g.lineWidth = o.ow; g.strokeStyle = o.oc || 'rgba(10,18,12,0.85)'; g.strokeText(s, x, y); }
    g.fillStyle = o.color || '#f6efd9'; g.fillText(s, x, y);
    g.globalAlpha = a; return w;
  }
  function panel(g, x, y, w, h, o) {
    o = o || {};
    g.save(); g.shadowColor = 'rgba(0,0,0,0.38)'; g.shadowBlur = o.blur == null ? 10 : o.blur; g.shadowOffsetY = 3;
    rr(g, x, y, w, h, o.r || 10);
    var gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, o.top || '#23382a'); gr.addColorStop(1, o.bottom || '#142219'); g.fillStyle = gr; g.fill();
    g.shadowColor = 'transparent'; g.lineWidth = 1.5; g.strokeStyle = o.line || 'rgba(232,201,120,0.9)'; g.stroke();
    rr(g, x + 3, y + 3, w - 6, h - 6, Math.max(2, (o.r || 10) - 3)); g.lineWidth = 1; g.strokeStyle = 'rgba(255,240,200,0.12)'; g.stroke();
    g.restore();
  }
  function button(g, b, label, o) {
    o = o || {}; var hot = o.hot;
    g.save(); g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 6; g.shadowOffsetY = 2;
    rr(g, b.x, b.y, b.w, b.h, 8);
    var gr = g.createLinearGradient(0, b.y, 0, b.y + b.h); gr.addColorStop(0, hot ? '#f4cf6a' : o.top || '#3c6b45'); gr.addColorStop(1, hot ? '#c8932f' : o.bottom || '#244a2e'); g.fillStyle = gr; g.fill();
    g.shadowColor = 'transparent'; g.lineWidth = 1.4; g.strokeStyle = hot ? '#fff0c0' : 'rgba(232,201,120,0.85)'; g.stroke(); g.restore();
    text(g, label, b.x + b.w / 2, b.y + b.h / 2 + 0.5, { size: o.size || 12.5, weight: 800, align: 'center', color: hot ? '#2a1a06' : '#f8efd6', maxW: b.w - 10 });
  }

  /* ---------- world painting (world units; the camera transform is applied by the caller) ---------- */
  function polyPath(g, poly) { g.beginPath(); g.moveTo(poly[0][0], poly[0][1]); for (var i = 1; i < poly.length; i++) g.lineTo(poly[i][0], poly[i][1]); g.closePath(); }
  function linePath(g, line, closed) { g.beginPath(); g.moveTo(line[0][0], line[0][1]); for (var i = 1; i < line.length; i++) g.lineTo(line[i][0], line[i][1]); if (closed) g.closePath(); }
  function blob(g, x, y, r, col) { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  function distToOutline(H, x, y) {
    var d = 1e9, o = H.outline;
    for (var i = 0; i < o.length; i++) { var a = o[i], b = o[(i + 1) % o.length]; d = Math.min(d, segDist(a[0], a[1], b[0], b[1], x, y)); }
    return inPoly(o, x, y) ? -d : d;
  }
  // Garden around the course: hedges, trees, flower beds, stepping stones. World-anchored (cells of 26 units hashed with
  // the hole id), so every window size shows the same garden.
  function decorations(H, wr) {
    var out = [], k = hashStr(H.id) % 9973, cs = 26;
    for (var cy = Math.floor(wr.y0 / cs) - 1; cy <= Math.ceil(wr.y1 / cs) + 1; cy++) for (var cx = Math.floor(wr.x0 / cs) - 1; cx <= Math.ceil(wr.x1 / cs) + 1; cx++) {
      var r1 = h2(cx, cy, k), r2 = h2(cx, cy, k + 1), r3 = h2(cx, cy, k + 2), x = (cx + 0.15 + r2 * 0.7) * cs, y = (cy + 0.15 + r3 * 0.7) * cs, d = distToOutline(H, x, y);
      if (d < 12) continue;
      if (r1 < 0.16 && d > 34) out.push({ t: 'tree', x: x, y: y, r: 15 + h2(cx, cy, k + 3) * 9, s: h2(cx, cy, k + 4) });
      else if (r1 < 0.33 && d > 20) out.push({ t: 'hedge', x: x, y: y, r: 8 + h2(cx, cy, k + 3) * 4, s: h2(cx, cy, k + 4) });
      else if (r1 < 0.58) out.push({ t: 'flowers', x: x, y: y, r: 5 + h2(cx, cy, k + 3) * 4, s: h2(cx, cy, k + 4) });
      else if (r1 < 0.66 && d > 16) out.push({ t: 'stone', x: x, y: y, r: 4 + h2(cx, cy, k + 3) * 3, s: h2(cx, cy, k + 4) });
      else out.push({ t: 'tuft', x: x, y: y, r: 3, s: h2(cx, cy, k + 4) });
    }
    out.sort(function (a, b) { var o = { stone: 0, tuft: 1, flowers: 2, hedge: 3, tree: 4 }; return o[a.t] - o[b.t] || a.y - b.y || a.x - b.x; });
    return out;
  }
  var FLOWER = ['#f49ab8', '#f7d65e', '#fbf6ec', '#b89cf2', '#ff8a66'];
  function drawDecor(g, d) {
    var i, a, s = d.s;
    if (d.t === 'tuft') { g.strokeStyle = 'rgba(40,90,30,0.55)'; g.lineWidth = 0.7; for (i = 0; i < 4; i++) { a = -1.9 + i * 0.35 + s; g.beginPath(); g.moveTo(d.x + i - 1.5, d.y + 1.5); g.lineTo(d.x + i - 1.5 + Math.cos(a) * 3.5, d.y + 1.5 + Math.sin(a) * 3.5); g.stroke(); } return; }
    if (d.t === 'stone') {
      g.fillStyle = 'rgba(30,50,20,0.25)'; g.beginPath(); g.ellipse(d.x + 0.8, d.y + 1.2, d.r * 1.15, d.r * 0.8, s, 0, TAU); g.fill();
      g.fillStyle = '#cdc5b3'; g.beginPath(); g.ellipse(d.x, d.y, d.r * 1.15, d.r * 0.8, s, 0, TAU); g.fill();
      g.fillStyle = '#e6dfcf'; g.beginPath(); g.ellipse(d.x - d.r * 0.2, d.y - d.r * 0.2, d.r * 0.7, d.r * 0.45, s, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(90,80,62,0.6)'; g.lineWidth = 0.5; g.beginPath(); g.ellipse(d.x, d.y, d.r * 1.15, d.r * 0.8, s, 0, TAU); g.stroke(); return;
    }
    if (d.t === 'flowers') {
      g.fillStyle = 'rgba(52,110,40,0.55)'; g.beginPath(); g.ellipse(d.x, d.y + 1, d.r * 1.3, d.r, 0, 0, TAU); g.fill();
      var n = 4 + Math.floor(s * 4), col = FLOWER[Math.floor(s * 5) % 5];
      for (i = 0; i < n; i++) {
        var fx = d.x + Math.cos(i * 2.4 + s * 6) * d.r * (0.3 + 0.6 * ((i * 37 % 10) / 10)), fy = d.y + Math.sin(i * 2.4 + s * 6) * d.r * 0.7 * (0.3 + 0.6 * ((i * 53 % 10) / 10));
        for (var p = 0; p < 5; p++) { a = p * TAU / 5 + i; blob(g, fx + Math.cos(a) * 1.05, fy + Math.sin(a) * 1.05, 0.9, col); }
        blob(g, fx, fy, 0.6, '#f2b632');
      }
      return;
    }
    if (d.t === 'hedge') {
      g.fillStyle = 'rgba(20,45,15,0.32)'; g.beginPath(); g.ellipse(d.x + 2.2, d.y + 3, d.r * 1.25, d.r * 0.95, 0, 0, TAU); g.fill();
      for (i = 0; i < 7; i++) { a = i * 0.9 + s * 3; var q = 0.55 + 0.45 * h2(i, s * 1e4, 3); blob(g, d.x + Math.cos(a) * d.r * 0.55 * q, d.y + Math.sin(a) * d.r * 0.42 * q, d.r * (0.45 + 0.25 * h2(i, s * 1e4, 4)), '#2f6b2b'); }
      for (i = 0; i < 6; i++) { a = i * 1.1 + s * 5; var q2 = 0.4 + 0.5 * h2(i, s * 1e4, 5); blob(g, d.x + Math.cos(a) * d.r * 0.4 * q2 - 1, d.y + Math.sin(a) * d.r * 0.32 * q2 - 1.2, d.r * (0.32 + 0.18 * h2(i, s * 1e4, 6)), '#3f8a36'); }
      for (i = 0; i < 4; i++) { a = i * 1.7 + s * 7; blob(g, d.x + Math.cos(a) * d.r * 0.3 - d.r * 0.25, d.y + Math.sin(a) * d.r * 0.22 - d.r * 0.3, d.r * (0.12 + 0.1 * h2(i, s * 1e4, 7)), '#5eab47'); }
      return;
    }
    // tree: cast shadow, layered canopy, light from the upper left
    g.fillStyle = 'rgba(18,40,14,0.30)'; g.beginPath(); g.ellipse(d.x + d.r * 0.45, d.y + d.r * 0.55, d.r * 1.05, d.r * 0.9, 0.3, 0, TAU); g.fill();
    for (i = 0; i < 7; i++) { a = i * TAU / 7 + s * 2; blob(g, d.x + Math.cos(a) * d.r * 0.5, d.y + Math.sin(a) * d.r * 0.5, d.r * 0.55, '#245a24'); }
    blob(g, d.x, d.y, d.r * 0.7, '#2c6a2a');
    for (i = 0; i < 6; i++) { a = i * TAU / 6 + s * 4; blob(g, d.x + Math.cos(a) * d.r * 0.38 - d.r * 0.12, d.y + Math.sin(a) * d.r * 0.38 - d.r * 0.14, d.r * 0.36, '#3a8434'); }
    for (i = 0; i < 4; i++) { a = i * TAU / 4 + s * 6; blob(g, d.x + Math.cos(a) * d.r * 0.22 - d.r * 0.25, d.y + Math.sin(a) * d.r * 0.22 - d.r * 0.28, d.r * 0.2, '#5aa646'); }
    blob(g, d.x - d.r * 0.32, d.y - d.r * 0.36, d.r * 0.1, '#86c95e');
  }
  function railPath(g, line, closed, w, col, dx, dy) {
    g.save(); g.translate(dx || 0, dy || 0); linePath(g, line, closed); g.lineWidth = w; g.strokeStyle = col; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); g.restore();
  }
  function rails(H) {
    var R = [{ line: H.outline, closed: true }];
    (H.def.walls || []).forEach(function (w) { R.push({ line: w, closed: false }); });
    (H.def.blocks || []).forEach(function (b) { R.push({ line: b, closed: true, block: true }); });
    return R;
  }
  function drawRails(g, H) {
    var R = rails(H);
    R.forEach(function (r) { railPath(g, r.line, r.closed, 8.4, 'rgba(18,38,12,0.38)', 1.6, 2.4); });
    R.forEach(function (r) { railPath(g, r.line, r.closed, 7.6, '#6f4322'); });
    R.forEach(function (r) { railPath(g, r.line, r.closed, 5.6, '#b97a42'); });
    R.forEach(function (r) { railPath(g, r.line, r.closed, 3.2, '#d39a5c', -0.5, -0.6); });
    R.forEach(function (r) { railPath(g, r.line, r.closed, 0.9, 'rgba(255,226,170,0.85)', -1.2, -1.5); });
    R.forEach(function (r) {   // posts at the corners and every 40 units
      var L = r.line, n = L.length, pts = [];
      for (var i = 0; i < (r.closed ? n : n - 1); i++) {
        var a = L[i], b = L[(i + 1) % n], len = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])), m = Math.max(1, Math.round(len / 40));
        for (var k = 0; k < m; k++) pts.push([a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m]);
      }
      if (!r.closed) pts.push(L[n - 1]);
      pts.forEach(function (p) { blob(g, p[0], p[1], 3.3, '#5a3519'); blob(g, p[0] - 0.4, p[1] - 0.5, 2.5, '#a86a36'); blob(g, p[0] - 0.9, p[1] - 1.0, 0.9, '#e7b47a'); });
    });
  }
  function drawPlanter(g, b, seed) {
    g.save(); polyPath(g, b); g.clip();
    var bb = bboxOf(b); g.fillStyle = '#5b3d26'; g.fillRect(bb.x0, bb.y0, bb.x1 - bb.x0, bb.y1 - bb.y0);
    for (var i = 0; i < 40; i++) { var x = bb.x0 + h2(i, seed, 7) * (bb.x1 - bb.x0), y = bb.y0 + h2(i, seed, 8) * (bb.y1 - bb.y0); blob(g, x, y, 0.6, h2(i, seed, 9) < 0.5 ? '#4a301c' : '#73513a'); }
    var n = Math.max(2, Math.round((bb.x1 - bb.x0) * (bb.y1 - bb.y0) / 260));
    for (i = 0; i < n; i++) {
      var px = bb.x0 + 6 + h2(i, seed, 1) * (bb.x1 - bb.x0 - 12), py = bb.y0 + 6 + h2(i, seed, 2) * (bb.y1 - bb.y0 - 12), r = 5 + h2(i, seed, 3) * 4;
      drawDecor(g, { t: h2(i, seed, 4) < 0.55 ? 'hedge' : 'flowers', x: px, y: py, r: r, s: h2(i, seed, 5) });
    }
    g.restore();
  }
  function drawSand(g, z, seed) {
    var bb = z.bb;
    g.save(); polyPath(g, z.poly); g.fillStyle = '#e6cf93'; g.fill(); g.clip();
    var gr = g.createRadialGradient((bb.x0 + bb.x1) / 2 - 6, (bb.y0 + bb.y1) / 2 - 6, 2, (bb.x0 + bb.x1) / 2, (bb.y0 + bb.y1) / 2, Math.max(bb.x1 - bb.x0, bb.y1 - bb.y0) * 0.7);
    gr.addColorStop(0, 'rgba(255,246,214,0.55)'); gr.addColorStop(1, 'rgba(176,138,72,0.35)'); g.fillStyle = gr; g.fillRect(bb.x0, bb.y0, bb.x1 - bb.x0, bb.y1 - bb.y0);
    g.strokeStyle = 'rgba(166,128,66,0.28)'; g.lineWidth = 0.8;
    for (var r = 6; r < 60; r += 4.5) { g.beginPath(); g.arc((bb.x0 + bb.x1) / 2 + 30, (bb.y0 + bb.y1) / 2 + 40, r + 30, -2.6, -1.2); g.stroke(); }
    for (var i = 0; i < 140; i++) { var x = bb.x0 + h2(i, seed, 11) * (bb.x1 - bb.x0), y = bb.y0 + h2(i, seed, 12) * (bb.y1 - bb.y0); blob(g, x, y, 0.35, h2(i, seed, 13) < 0.5 ? 'rgba(150,112,58,0.55)' : 'rgba(255,250,232,0.7)'); }
    polyPath(g, z.poly); g.lineWidth = 5; g.strokeStyle = 'rgba(140,104,50,0.30)'; g.stroke();
    g.restore();
    polyPath(g, z.poly); g.lineWidth = 1.1; g.strokeStyle = '#a7834c'; g.lineJoin = 'round'; g.stroke();
  }
  function drawWaterBase(g, z, seed) {
    var bb = z.bb;
    g.save(); polyPath(g, z.poly); g.clip();
    var gr = g.createLinearGradient(bb.x0, bb.y0, bb.x1, bb.y1); gr.addColorStop(0, '#3d9ad6'); gr.addColorStop(1, '#22629f'); g.fillStyle = gr; g.fillRect(bb.x0, bb.y0, bb.x1 - bb.x0, bb.y1 - bb.y0);
    polyPath(g, z.poly); g.lineWidth = 9; g.strokeStyle = 'rgba(120,200,240,0.35)'; g.stroke();
    polyPath(g, z.poly); g.lineWidth = 4; g.strokeStyle = 'rgba(14,50,90,0.45)'; g.stroke();
    var n = Math.max(2, Math.round((bb.x1 - bb.x0) * (bb.y1 - bb.y0) / 1500));
    for (var i = 0; i < n; i++) {   // lily pads
      var x = bb.x0 + 10 + h2(i, seed, 21) * (bb.x1 - bb.x0 - 20), y = bb.y0 + 10 + h2(i, seed, 22) * (bb.y1 - bb.y0 - 20), r = 4 + h2(i, seed, 23) * 3, a = h2(i, seed, 24) * TAU;
      if (!inPoly(z.poly, x, y)) continue;
      g.fillStyle = 'rgba(10,40,70,0.35)'; g.beginPath(); g.arc(x + 0.8, y + 1, r, 0, TAU); g.fill();
      g.fillStyle = '#4e9a3c'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, a + 0.2, a + TAU - 0.2); g.closePath(); g.fill();
      g.fillStyle = '#6fbf52'; g.beginPath(); g.moveTo(x, y); g.arc(x - 0.5, y - 0.6, r * 0.7, a + 0.3, a + TAU - 0.3); g.closePath(); g.fill();
      if (h2(i, seed, 25) < 0.4) { for (var p = 0; p < 6; p++) blob(g, x + Math.cos(p) * 1.3 + 1, y + Math.sin(p) * 1.3 - 1, 1, '#f7c2d6'); blob(g, x + 1, y - 1, 0.7, '#f5d24e'); }
    }
    g.restore();
    polyPath(g, z.poly); g.lineWidth = 3.2; g.strokeStyle = '#a99f8b'; g.lineJoin = 'round'; g.stroke();
    polyPath(g, z.poly); g.lineWidth = 1.6; g.strokeStyle = '#d8d0bf'; g.stroke();
  }
  function drawSlopeBase(g, z) {
    var bb = z.bb, l = Math.sqrt(z.ax * z.ax + z.ay * z.ay) || 1, ux = z.ax / l, uy = z.ay / l, cx = (bb.x0 + bb.x1) / 2, cy = (bb.y0 + bb.y1) / 2, ext = Math.abs(ux) * (bb.x1 - bb.x0) / 2 + Math.abs(uy) * (bb.y1 - bb.y0) / 2;
    g.save(); polyPath(g, z.poly); g.clip();
    var gr = g.createLinearGradient(cx - ux * ext, cy - uy * ext, cx + ux * ext, cy + uy * ext);
    gr.addColorStop(0, 'rgba(255,255,220,0.16)'); gr.addColorStop(0.5, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(10,50,10,0.22)');
    g.fillStyle = gr; g.fillRect(bb.x0, bb.y0, bb.x1 - bb.x0, bb.y1 - bb.y0); g.restore();
  }
  function drawFelt(g, H, seed) {
    var bb = H.bb;
    // paving kerb around the rails
    linePath(g, H.outline, true); g.lineWidth = 19; g.lineJoin = 'round'; g.strokeStyle = '#b5ab95'; g.stroke();
    linePath(g, H.outline, true); g.lineWidth = 16; g.strokeStyle = '#d8cfba'; g.stroke();
    g.save(); linePath(g, H.outline, true); g.lineWidth = 16; g.setLineDash([0.8, 7.2]); g.strokeStyle = 'rgba(120,108,88,0.55)'; g.stroke(); g.restore();
    g.save(); polyPath(g, H.outline); g.clip();
    g.fillStyle = '#46ad4c'; g.fillRect(bb.x0 - 10, bb.y0 - 10, bb.x1 - bb.x0 + 20, bb.y1 - bb.y0 + 20);
    for (var y = bb.y0 - 20, k = 0; y < bb.y1 + 20; y += 12, k++) if (k % 2) { g.fillStyle = 'rgba(120,214,110,0.20)'; g.fillRect(bb.x0 - 10, y, bb.x1 - bb.x0 + 20, 12); }
    for (var i = 0; i < 900; i++) { var x = bb.x0 + h2(i, seed, 31) * (bb.x1 - bb.x0), yy = bb.y0 + h2(i, seed, 32) * (bb.y1 - bb.y0); blob(g, x, yy, 0.32, h2(i, seed, 33) < 0.5 ? 'rgba(20,90,30,0.35)' : 'rgba(190,255,170,0.25)'); }
    polyPath(g, H.outline); g.lineWidth = 16; g.strokeStyle = 'rgba(10,60,20,0.22)'; g.stroke();
    polyPath(g, H.outline); g.lineWidth = 8; g.strokeStyle = 'rgba(10,60,20,0.18)'; g.stroke();
    g.restore();
  }
  function drawTee(g, H) {
    var t = H.tee, a = Math.atan2(H.cup[1] - t[1], H.cup[0] - t[0]);
    g.save(); g.translate(t[0], t[1]); g.rotate(Math.round(a / (Math.PI / 2)) * Math.PI / 2);
    rr(g, -10.5, -8.5, 21, 17, 3); g.fillStyle = 'rgba(10,40,12,0.35)'; g.fill();
    rr(g, -11, -9, 21, 17, 3); g.fillStyle = '#2b7a39'; g.fill(); g.lineWidth = 0.8; g.strokeStyle = '#1d5427'; g.stroke();
    g.strokeStyle = 'rgba(160,230,150,0.25)'; g.lineWidth = 0.5; for (var x = -9; x < 9; x += 2) { g.beginPath(); g.moveTo(x, -7.5); g.lineTo(x, 6.5); g.stroke(); }
    blob(g, -0.5, -0.5, 1.6, 'rgba(255,255,255,0.8)');
    g.restore();
  }
  function drawCupHole(g, H) {
    var c = H.cup;
    blob(g, c[0], c[1], CUP_R + 1.6, '#eef0e6'); blob(g, c[0] + 0.3, c[1] + 0.3, CUP_R + 0.4, '#b9bdb0');
    var gr = g.createRadialGradient(c[0] + 1.6, c[1] + 2, 0.5, c[0], c[1], CUP_R); gr.addColorStop(0, '#2b402b'); gr.addColorStop(0.7, '#122012'); gr.addColorStop(1, '#070d07');
    g.fillStyle = gr; g.beginPath(); g.arc(c[0], c[1], CUP_R, 0, TAU); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.beginPath(); g.arc(c[0], c[1], CUP_R, Math.PI * 1.05, Math.PI * 1.95); g.arc(c[0] + 1.2, c[1] + 1.6, CUP_R - 0.6, Math.PI * 1.95, Math.PI * 1.05, true); g.fill();
  }
  // the static picture of a hole (cached at device resolution by the instance)
  function paintStatic(g, H, wr, types) {
    var seed = hashStr(H.id) % 997;
    g.fillStyle = '#5d9e46'; g.fillRect(wr.x0, wr.y0, wr.x1 - wr.x0, wr.y1 - wr.y0);
    g.save(); g.translate((wr.x0 + wr.x1) / 2, (wr.y0 + wr.y1) / 2); g.rotate(-0.5);
    var big = Math.max(wr.x1 - wr.x0, wr.y1 - wr.y0);
    for (var k = -Math.ceil(big / 22); k <= Math.ceil(big / 22); k++) if (k % 2) { g.fillStyle = 'rgba(140,200,90,0.16)'; g.fillRect(-big, k * 22, big * 2, 22); }
    g.restore();
    decorations(H, wr).forEach(function (d) { drawDecor(g, d); });
    drawFelt(g, H, seed);
    g.save(); polyPath(g, H.outline); g.clip();   // ground zones never spill over the rails, kerb or garden
    H.zones.forEach(function (z, i) { if (z.type === 'slope') drawSlopeBase(g, z); });
    H.zones.forEach(function (z, i) { if (z.type === 'sand') drawSand(g, z, seed + i * 17); else if (z.type === 'water') drawWaterBase(g, z, seed + i * 13); });
    g.restore();
    (H.def.blocks || []).forEach(function (b, i) { drawPlanter(g, b, seed + i * 7); });
    drawTee(g, H); drawCupHole(g, H);
    drawRails(g, H);
  }

  /* ---------- obstacles ---------- */
  function drawMillHouse(g, o) {
    var hs = o.house || [o.x - 17, o.y - 40, 34, 42], x = hs[0], y = hs[1], w = hs[2], h = hs[3], vert = h >= w;
    // a stone plinth the mill stands on, then the house: plaster walls, a tiled roof in two planes, the ridge, a vent
    rr(g, x - 3.5, y - 3.5, w + 9.5, h + 10, 3); g.fillStyle = 'rgba(14,34,10,0.35)'; g.fill();
    rr(g, x - 5, y - 5, w + 10, h + 10, 3); g.fillStyle = '#a79d88'; g.fill(); g.lineWidth = 0.8; g.strokeStyle = '#6e6553'; g.stroke();
    g.save(); rr(g, x - 5, y - 5, w + 10, h + 10, 3); g.clip(); g.strokeStyle = 'rgba(90,80,62,0.55)'; g.lineWidth = 0.5;
    for (var sy = y - 5; sy < y + h + 5; sy += 4) { g.beginPath(); g.moveTo(x - 5, sy); g.lineTo(x + w + 5, sy); g.stroke(); for (var sx = x - 5 + ((sy - y) / 4 % 2 ? 3 : 0); sx < x + w + 5; sx += 6) { g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx, sy + 4); g.stroke(); } }
    g.fillStyle = 'rgba(255,250,235,0.25)'; g.fillRect(x - 5, y - 5, w + 10, 1.4); g.restore();
    rr(g, x + 2.4, y + 3.4, w, h, 2); g.fillStyle = 'rgba(14,34,10,0.4)'; g.fill();
    rr(g, x - 1, y - 1, w + 2, h + 2, 2.5); g.fillStyle = '#efe3c6'; g.fill(); g.lineWidth = 0.8; g.strokeStyle = '#8f7e5c'; g.stroke();
    g.save(); rr(g, x + 1.5, y + 1.5, w - 3, h - 3, 1.5); g.clip();
    var mid = vert ? x + w / 2 : y + h / 2;
    g.fillStyle = '#cf5d42'; if (vert) g.fillRect(x, y, w / 2, h); else g.fillRect(x, y, w, h / 2);
    g.fillStyle = '#9d3a28'; if (vert) g.fillRect(mid, y, w / 2, h); else g.fillRect(x, mid, w, h / 2);
    g.strokeStyle = 'rgba(80,22,14,0.55)'; g.lineWidth = 0.6;
    for (var k = 1; k < 24; k++) { var p = (vert ? y : x) + k * 3.4; g.beginPath(); if (vert) { g.moveTo(x, p); g.lineTo(x + w, p); } else { g.moveTo(p, y); g.lineTo(p, y + h); } g.stroke(); }
    g.strokeStyle = 'rgba(255,200,170,0.35)'; for (k = 1; k < 24; k++) { p = (vert ? y : x) + k * 3.4 + 0.7; g.beginPath(); if (vert) { g.moveTo(x, p); g.lineTo(mid - 1, p); } else { g.moveTo(p, y); g.lineTo(p, mid - 1); } g.stroke(); }
    g.restore();
    g.lineWidth = 2.2; g.strokeStyle = '#e9d8b4'; g.beginPath(); if (vert) { g.moveTo(mid, y + 1.5); g.lineTo(mid, y + h - 1.5); } else { g.moveTo(x + 1.5, mid); g.lineTo(x + w - 1.5, mid); } g.stroke();
    g.lineWidth = 0.7; g.strokeStyle = '#8e7a55'; g.stroke();
    var vx = vert ? mid + w * 0.18 : x + w * 0.3, vy = vert ? y + h * 0.3 : mid - h * 0.18;
    rr(g, vx - 2.2 + 0.8, vy - 2.2 + 1, 4.4, 4.4, 0.8); g.fillStyle = 'rgba(40,10,5,0.4)'; g.fill(); rr(g, vx - 2.2, vy - 2.2, 4.4, 4.4, 0.8); g.fillStyle = '#7d6a55'; g.fill(); g.fillStyle = '#4a3a2c'; g.fillRect(vx - 1.2, vy - 1.2, 2.4, 2.4);
  }
  function sailShape(g, o, a, L, dx, dy) {
    var c = Math.cos(a), s = Math.sin(a), px = -s, py = c, x0 = o.x + c * 8 + dx, y0 = o.y + s * 8 + dy, x1 = o.x + c * L + dx, y1 = o.y + s * L + dy;
    g.beginPath(); g.moveTo(x0 + px * 2.2, y0 + py * 2.2); g.lineTo(x1 + px * 3.2, y1 + py * 3.2); g.lineTo(x1 - px * 3.2, y1 - py * 3.2); g.lineTo(x0 - px * 2.2, y0 - py * 2.2); g.closePath();
    return { c: c, s: s, px: px, py: py };
  }
  TYPES.windmill.draw = function (g, o, t, info) {
    drawMillHouse(g, o);
    var n = Math.max(2, Math.min(6, o.sails | 0 || 4)), L = num(o.r, 44), a0 = millAngle(o, t, info.P);
    g.fillStyle = 'rgba(14,34,10,0.28)';
    for (var i = 0; i < n; i++) { sailShape(g, o, a0 + i * TAU / n, L, 4, 5.5); g.fill(); }
  };
  TYPES.windmill.drawTop = function (g, o, t, info) {
    var n = Math.max(2, Math.min(6, o.sails | 0 || 4)), L = num(o.r, 44), a0 = millAngle(o, t, info.P), flash = info.hit < 12 ? 1 - info.hit / 12 : 0;
    for (var i = 0; i < n; i++) {
      var a = a0 + i * TAU / n, f = sailShape(g, o, a, L, 0, 0);
      g.fillStyle = flash ? 'rgb(' + Math.round(244 + 11 * flash) + ',' + Math.round(232 + 23 * flash) + ',' + Math.round(204 + 51 * flash) + ')' : '#f2e5c4'; g.fill();
      g.lineWidth = 0.9; g.strokeStyle = '#6b4a26'; g.stroke();
      g.strokeStyle = 'rgba(120,88,48,0.75)'; g.lineWidth = 0.55;
      for (var k = 12; k < L - 1; k += 5) { g.beginPath(); g.moveTo(o.x + f.c * k + f.px * 2.9, o.y + f.s * k + f.py * 2.9); g.lineTo(o.x + f.c * k - f.px * 2.9, o.y + f.s * k - f.py * 2.9); g.stroke(); }
      g.lineWidth = 1.6; g.strokeStyle = '#5b3b1c'; g.beginPath(); g.moveTo(o.x + f.c * 5, o.y + f.s * 5); g.lineTo(o.x + f.c * (L + 1), o.y + f.s * (L + 1)); g.stroke();
      g.lineWidth = 0.6; g.strokeStyle = 'rgba(255,220,160,0.7)'; g.beginPath(); g.moveTo(o.x + f.c * 6 - 0.4, o.y + f.s * 6 - 0.5); g.lineTo(o.x + f.c * L - 0.4, o.y + f.s * L - 0.5); g.stroke();
    }
    blob(g, o.x + 0.8, o.y + 1, 5.6, 'rgba(0,0,0,0.3)'); blob(g, o.x, o.y, 5.4, '#5a3a1d'); blob(g, o.x - 0.5, o.y - 0.6, 4, '#8d5d2f'); blob(g, o.x, o.y, 1.6, '#3a2410'); blob(g, o.x - 1.2, o.y - 1.4, 0.9, '#e2b27a');
  };
  TYPES.bumper.draw = function (g, o, t, info) {
    var r = num(o.r, 8), f = info.hit < 14 ? 1 - info.hit / 14 : 0, k = 1 + 0.16 * f * f;
    blob(g, o.x + 1.6, o.y + 2.2, r * 1.02, 'rgba(14,34,10,0.35)');
    g.save(); g.translate(o.x, o.y); g.scale(k, k);
    blob(g, 0, 0, r + 1.2, '#5d6166'); blob(g, -0.2, -0.3, r + 0.6, '#b9bec4');
    for (var bi = 0; bi < 6; bi++) { var ba = bi * TAU / 6 + 0.3; blob(g, Math.cos(ba) * (r + 0.4), Math.sin(ba) * (r + 0.4), 0.55, '#3f4347'); }
    blob(g, 0.4, 0.6, r * 0.9, '#7c1a12'); blob(g, -0.3, -0.4, r * 0.86, '#e2463a');
    g.lineWidth = r * 0.16; g.strokeStyle = '#fff3e6'; g.beginPath(); g.arc(-0.3, -0.4, r * 0.66, 0, TAU); g.stroke();
    var gr = g.createRadialGradient(-r * 0.35, -r * 0.4, 0.3, 0, 0, r * 0.55); gr.addColorStop(0, '#ffb39f'); gr.addColorStop(1, '#d23a2c'); g.fillStyle = gr; g.beginPath(); g.arc(-0.3, -0.4, r * 0.5, 0, TAU); g.fill();
    blob(g, -r * 0.42, -r * 0.46, r * 0.14, 'rgba(255,255,255,0.85)');
    if (f > 0) { g.globalAlpha = f; g.lineWidth = 1.4; g.strokeStyle = '#fff6c8'; g.beginPath(); g.arc(0, 0, r + 2 + (1 - f) * 5, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    g.restore();
  };
  // an obstacle type without draw functions: its shapes as painted timber (static) and brass-capped bars (moving)
  function drawGeneric(g, ob, t, info, top) {
    var def = ob.def, o = ob.o, sh = null;
    try { sh = top ? (def.moving ? def.moving(o, t, info.P) : null) : (def.solid ? def.solid(o) : null); } catch (e) { sh = null; }
    if (!sh) return;
    (sh.segs || []).forEach(function (q) {
      var th = num(q[4], 2) * 2;
      g.lineCap = 'round'; g.strokeStyle = 'rgba(14,34,10,0.35)'; g.lineWidth = th + 1; g.beginPath(); g.moveTo(q[0] + 1.6, q[1] + 2.2); g.lineTo(q[2] + 1.6, q[3] + 2.2); g.stroke();
      g.strokeStyle = top ? '#3c5f8c' : '#6f4322'; g.lineWidth = th + 1; g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[2], q[3]); g.stroke();
      g.strokeStyle = top ? '#6f9fd6' : '#c48649'; g.lineWidth = th - 0.6; g.stroke();
      g.strokeStyle = top ? 'rgba(220,240,255,0.8)' : 'rgba(255,226,170,0.8)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(q[0] - 0.5, q[1] - 0.6); g.lineTo(q[2] - 0.5, q[3] - 0.6); g.stroke();
    });
    (sh.circles || []).forEach(function (c) { blob(g, c[0] + 1.4, c[1] + 2, c[2], 'rgba(14,34,10,0.35)'); blob(g, c[0], c[1], c[2], top ? '#2f4f78' : '#6f4322'); blob(g, c[0] - 0.4, c[1] - 0.5, c[2] * 0.8, top ? '#6f9fd6' : '#c48649'); blob(g, c[0] - c[2] * 0.35, c[1] - c[2] * 0.4, c[2] * 0.2, 'rgba(255,255,255,0.7)'); });
  }

  /* ---------- the ball, flag and effects ---------- */
  function drawBall(g, x, y, k, alpha) {
    k = k == null ? 1 : k; var r = BALL_R * k;
    g.save(); if (alpha != null) g.globalAlpha = alpha;
    g.fillStyle = 'rgba(8,30,8,0.38)'; g.beginPath(); g.ellipse(x + 1.3 * k, y + 1.8 * k, r * 1.02, r * 0.88, 0.5, 0, TAU); g.fill();
    var gr = g.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.1, x, y, r); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.55, '#f1f2ec'); gr.addColorStop(1, '#b7bcb0');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.lineWidth = 0.45; g.strokeStyle = 'rgba(40,50,40,0.55)'; g.stroke();
    g.fillStyle = 'rgba(150,158,146,0.45)';
    for (var i = 0; i < 5; i++) { var a = i * 1.26 + 0.4; g.beginPath(); g.arc(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, r * 0.09, 0, TAU); g.fill(); }
    blob(g, x - r * 0.4, y - r * 0.45, r * 0.18, 'rgba(255,255,255,0.95)');
    g.restore();
  }
  // the flag at a screen point (always upright on screen, whatever the camera turn); s = px per world unit
  function drawFlag(g, x, y, s, t, lift) {
    var hgt = 30 * s * (1 - (lift || 0) * 0.15), top = y - hgt;
    g.save();
    g.strokeStyle = 'rgba(10,40,10,0.3)'; g.lineWidth = Math.max(1, 1.2 * s); g.beginPath(); g.moveTo(x, y); g.lineTo(x + hgt * 0.55, y + hgt * 0.32); g.stroke();
    g.strokeStyle = '#3c3c38'; g.lineWidth = Math.max(1.2, 1.5 * s); g.beginPath(); g.moveTo(x, y); g.lineTo(x, top); g.stroke();
    g.strokeStyle = '#f4f4ee'; g.lineWidth = Math.max(0.8, 0.9 * s); g.beginPath(); g.moveTo(x - 0.25 * s, y - 1); g.lineTo(x - 0.25 * s, top); g.stroke();
    var fw = 15 * s, fh = 9.5 * s, wv = Math.sin(t * 5.2) * 1.6 * s, wv2 = Math.sin(t * 5.2 + 1.3) * 1.2 * s;
    g.fillStyle = '#c2271f'; g.beginPath(); g.moveTo(x, top); g.quadraticCurveTo(x + fw * 0.5, top + wv + fh * 0.12, x + fw, top + fh * 0.5 + wv2); g.quadraticCurveTo(x + fw * 0.5, top + fh * 0.62 - wv, x, top + fh); g.closePath(); g.fill();
    g.fillStyle = '#ec4a3c'; g.beginPath(); g.moveTo(x, top); g.quadraticCurveTo(x + fw * 0.5, top + wv + fh * 0.12, x + fw, top + fh * 0.5 + wv2); g.quadraticCurveTo(x + fw * 0.45, top + fh * 0.4 - wv * 0.5, x, top + fh * 0.55); g.closePath(); g.fill();
    g.fillStyle = '#ffd34d'; g.beginPath(); g.arc(x, top - 0.6 * s, Math.max(1.2, 1.4 * s), 0, TAU); g.fill();
    g.restore();
  }
  function scoreWord(d, par, strokes) {
    if (strokes === 1) return 'HOLE IN ONE!';
    return d <= -3 ? 'ALBATROSS!' : d === -2 ? 'EAGLE!' : d === -1 ? 'BIRDIE!' : d === 0 ? 'PAR' : d === 1 ? 'BOGEY' : d === 2 ? 'DOUBLE BOGEY' : '+' + d;
  }
  function toParStr(d) { return d === 0 ? 'E' : d > 0 ? '+' + d : String(d); }
