
  /* =====================================================================================================
     Drawing. World px are map px (hex radius R); the camera maps them into the map area of the view. Widths of lines and
     sizes of pills and text are in screen px (divide by the zoom when drawing in world space). Nothing here reads a clock:
     every animation is a function of I.now, which only update() advances. */
  var FONT = '"Trebuchet MS", "Segoe UI", system-ui, -apple-system, sans-serif';
  var SERIF = 'Georgia, "Palatino Linotype", "Book Antiqua", serif';
  var INK = '#14110d';
  var TRUNC = { n: 0, list: [] };   // strings that did not fit even at 75% size (a layout check reads this; must stay 0)
  // word-wrapped text in a box: up to maxLines lines of maxW, shrinking the font (down to 75%) before it ever cuts a word
  function textBox(g, s, x, y, o) {
    var size = o.size || 12, lines = null, lh;
    for (var sz = size; sz >= size * 0.75 - 1e-9; sz -= 0.5) {
      g.save(); g.font = (o.weight || 700) + ' ' + sz + 'px ' + (o.font || FONT);
      var words = String(s).split(' '), cur = '', out = [], fits = true;
      words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (g.measureText(t).width <= o.maxW || !cur) cur = t; else { out.push(cur); cur = w; } });
      if (cur) out.push(cur);
      out.forEach(function (l) { if (g.measureText(l).width > o.maxW) fits = false; });
      g.restore();
      if (fits && out.length <= (o.maxLines || 2)) { lines = out; size = sz; break; }
    }
    if (!lines) { lines = [String(s)]; }
    lh = o.lh || size * 1.32;
    var y0 = o.base === 'top' ? y : y - (lines.length - 1) * lh / 2;
    lines.forEach(function (l, k) { var oo = {}; for (var q in o) oo[q] = o[q]; oo.size = size; delete oo.base; text(g, l, x, y0 + k * lh, oo); });
    return lines.length;
  }
  function text(g, s, x, y, o) {
    o = o || {}; s = String(s);
    g.save();
    g.font = (o.weight || 700) + ' ' + (o.size || 12) + 'px ' + (o.font || FONT);
    g.textAlign = o.align || 'left'; g.textBaseline = o.base || 'middle';
    if (o.alpha != null) g.globalAlpha *= o.alpha;
    if (o.maxW && g.measureText(s).width > o.maxW) {   // shrink to fit (down to 75%); an ellipsis is the last resort and is counted
      var sz = o.size || 12, min = sz * 0.75;
      while (sz > min && g.measureText(s).width > o.maxW) { sz -= 0.5; g.font = (o.weight || 700) + ' ' + sz + 'px ' + (o.font || FONT); }
      if (g.measureText(s).width > o.maxW) { TRUNC.n++; if (TRUNC.list.length < 20 && TRUNC.list.indexOf(s) < 0) TRUNC.list.push(s); while (s.length > 3 && g.measureText(s).width > o.maxW) s = s.slice(0, -2) + '\u2026'; }
    }
    if (o.ow) { g.lineJoin = 'round'; g.miterLimit = 2; g.lineWidth = o.ow; g.strokeStyle = o.oc || 'rgba(10,8,6,0.88)'; g.strokeText(s, x, y); }
    if (o.shadow) { g.fillStyle = o.shadow; g.fillText(s, x + 0.8, y + 1.2); }
    g.fillStyle = o.color || '#f6efe0'; g.fillText(s, x, y);
    g.restore();
  }
  function measure(g, s, size, weight, font) { g.save(); g.font = (weight || 700) + ' ' + size + 'px ' + (font || FONT); var w = g.measureText(String(s)).width; g.restore(); return w; }
  function rr(g, x, y, w, h, r) { g.beginPath(); r = Math.min(r, w / 2, h / 2); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function hexPath(g, G, i, grow) {
    var x = G.cx(i), y = G.cy(i), k = (G.R + (grow || 0)) / G.R, c = G.corners;
    g.moveTo(x + c[0][0] * k, y + c[0][1] * k); for (var d = 1; d < 6; d++) g.lineTo(x + c[d][0] * k, y + c[d][1] * k); g.closePath();
  }
  // a panel: dark slate glass with a brass rim
  function panel(g, x, y, w, h, o) {
    o = o || {};
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 10; g.shadowOffsetY = 3;
    rr(g, x, y, w, h, o.r || 9);
    var gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, o.top || 'rgba(40,46,58,0.94)'); gr.addColorStop(1, o.bottom || 'rgba(20,23,31,0.95)');
    g.fillStyle = gr; g.fill(); g.shadowColor = 'transparent';
    g.lineWidth = 1.4; g.strokeStyle = o.edge || 'rgba(214,180,112,0.85)'; g.stroke();
    rr(g, x + 2.5, y + 2.5, w - 5, h - 5, Math.max(2, (o.r || 9) - 2)); g.lineWidth = 1; g.strokeStyle = 'rgba(255,240,210,0.08)'; g.stroke();
    g.restore();
  }
  function button(g, b, o) {
    o = o || {};
    var on = o.on, hot = o.hot, col = o.color || '#c99a45';
    g.save();
    rr(g, b.x, b.y, b.w, b.h, 8);
    var gr = g.createLinearGradient(0, b.y, 0, b.y + b.h);
    if (o.dis) { gr.addColorStop(0, '#3a3c44'); gr.addColorStop(1, '#25262d'); }
    else { gr.addColorStop(0, shade(col, hot ? 0.28 : 0.12)); gr.addColorStop(0.55, col); gr.addColorStop(1, shade(col, -0.35)); }
    g.fillStyle = gr; g.fill();
    g.lineWidth = 1.4; g.strokeStyle = o.dis ? 'rgba(150,150,160,0.5)' : on ? '#fff2c8' : 'rgba(30,20,8,0.9)'; g.stroke();
    if (!o.dis) { g.beginPath(); g.moveTo(b.x + 8, b.y + 1.8); g.lineTo(b.x + b.w - 8, b.y + 1.8); g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1; g.stroke(); }
    g.restore();
    text(g, o.label, b.x + b.w / 2, b.y + b.h / 2 + 0.5, { size: o.size || 13, weight: 800, align: 'center', maxW: b.w - 12, color: o.dis ? '#9a9aa4' : '#fffaf0', ow: o.dis ? 0 : 3, oc: 'rgba(40,24,8,0.75)' });
    if (o.key) text(g, o.key, b.x + b.w - 6, b.y + 7, { size: 8.5, weight: 800, align: 'right', color: o.dis ? '#8a8a92' : 'rgba(255,245,220,0.85)' });
  }

  /* ---------- faction crests (a small emblem in a disc) ---------- */
  function crest(g, fd, x, y, r, o) {
    o = o || {};
    g.save();
    var col = fd.color || '#888';
    var gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    gr.addColorStop(0, shade(col, 0.35)); gr.addColorStop(0.7, col); gr.addColorStop(1, shade(col, -0.35));
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = o.dead ? '#4a4a50' : gr; g.fill();
    g.lineWidth = Math.max(1, r * 0.16); g.strokeStyle = 'rgba(20,14,8,0.9)'; g.stroke();
    g.beginPath(); g.arc(x, y, r * 0.78, 0, TAU); g.lineWidth = Math.max(0.6, r * 0.07); g.strokeStyle = 'rgba(255,246,220,0.45)'; g.stroke();
    g.fillStyle = 'rgba(255,250,236,0.95)'; g.strokeStyle = 'rgba(255,250,236,0.95)'; g.lineWidth = Math.max(0.8, r * 0.14); g.lineCap = 'round';
    var s = r * 0.5, k;
    if (typeof fd.drawCrest === 'function') { try { fd.drawCrest(g, x, y, r); } catch (e) { warn('drawCrest', e); } }
    else if (fd.crest === 'sun') { g.beginPath(); g.arc(x, y, s * 0.55, 0, TAU); g.fill(); for (k = 0; k < 8; k++) { var a = k * TAU / 8; g.beginPath(); g.moveTo(x + Math.cos(a) * s * 0.8, y + Math.sin(a) * s * 0.8); g.lineTo(x + Math.cos(a) * s * 1.15, y + Math.sin(a) * s * 1.15); g.stroke(); } }
    else if (fd.crest === 'wave') { for (k = 0; k < 2; k++) { g.beginPath(); var yy = y - s * 0.3 + k * s * 0.65; g.moveTo(x - s, yy); g.quadraticCurveTo(x - s * 0.5, yy - s * 0.5, x, yy); g.quadraticCurveTo(x + s * 0.5, yy + s * 0.5, x + s, yy); g.stroke(); } }
    else if (fd.crest === 'star') { g.beginPath(); for (k = 0; k < 10; k++) { var a2 = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? s * 0.45 : s * 1.05; if (k) g.lineTo(x + Math.cos(a2) * q, y + Math.sin(a2) * q); else g.moveTo(x + Math.cos(a2) * q, y + Math.sin(a2) * q); } g.closePath(); g.fill(); }
    else if (fd.crest === 'leaf') { g.beginPath(); g.moveTo(x - s * 0.9, y + s * 0.6); g.quadraticCurveTo(x - s * 0.8, y - s * 0.9, x + s * 0.9, y - s * 0.8); g.quadraticCurveTo(x + s * 0.7, y + s * 0.8, x - s * 0.9, y + s * 0.6); g.fill(); g.strokeStyle = shade(col, -0.2); g.lineWidth = Math.max(0.6, r * 0.08); g.beginPath(); g.moveTo(x - s * 0.7, y + s * 0.45); g.lineTo(x + s * 0.6, y - s * 0.55); g.stroke(); }
    else if (fd.crest === 'tower') { g.fillRect(x - s * 0.55, y - s * 0.4, s * 1.1, s * 1.3); for (k = 0; k < 3; k++) g.fillRect(x - s * 0.55 + k * s * 0.42, y - s * 0.8, s * 0.26, s * 0.42); g.fillStyle = shade(col, -0.3); g.fillRect(x - s * 0.15, y + s * 0.35, s * 0.3, s * 0.55); }
    else if (fd.crest === 'moon') { g.beginPath(); g.arc(x, y, s * 0.85, 0, TAU); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(x + s * 0.42, y - s * 0.22, s * 0.72, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; }
    else { g.beginPath(); g.arc(x, y, s * 0.5, 0, TAU); g.fill(); }
    g.restore();
  }

  /* ---------- terrain: one hex, drawn in world px (used for the cache and for close zoom) ---------- */
  function drawCell(g, I, i) {
    var M = I.map, G = M.grid, T = I.T, t = M.terrain[i], d = T[t] || T.plains, x = G.cx(i), y = G.cy(i), R = G.R, h = hash01(i, M.seed0);
    if (d.water) {
      if (t === 'deep') return;   // the sea itself is the background
      var wc = t === 'lake' ? d.color : M.dLand[i] <= 1 ? '#3b90ad' : d.color;
      g.beginPath(); hexPath(g, G, i, 0.55); g.fillStyle = mix(wc, h > 0.5 ? '#ffffff' : '#0a2030', 0.03 + 0.03 * h); g.fill();
      if (t === 'lake') { g.beginPath(); hexPath(g, G, i, -2.4); g.strokeStyle = 'rgba(200,236,250,0.35)'; g.lineWidth = 1; g.stroke(); }
      return;
    }
    var base = d.color || '#c7c07c', e = M.elev[i] || 0;
    var col = shade(base, (e - 0.5) * 0.16 + (h - 0.5) * 0.06);
    g.beginPath(); hexPath(g, G, i, 0.55); g.fillStyle = col; g.fill();
    // relief bevel: light on the upper-left edges, shade on the lower-right ones
    var c = G.corners, ins = 0.8 / R, k0 = 1 - ins;
    g.lineWidth = 1.3; g.lineCap = 'round';
    for (var e2 = 0; e2 < 6; e2++) {
      var a = c[e2], b = c[(e2 + 1) % 6];
      g.beginPath(); g.moveTo(x + a[0] * k0, y + a[1] * k0); g.lineTo(x + b[0] * k0, y + b[1] * k0);
      g.strokeStyle = e2 >= 3 ? 'rgba(255,248,225,' + (0.16 + e * 0.12) + ')' : 'rgba(30,22,10,' + (0.14 + e * 0.12) + ')'; g.stroke();
    }
    var info = { cell: i, seed: M.seed0, terrain: t, elev: e, hash: h };
    if (typeof d.draw === 'function') { try { g.save(); d.draw(g, x, y, R, info); g.restore(); } catch (ex) { warn('terrain draw ' + t, ex); } return; }
    glyph(g, d.glyph || t, x, y, R, h, e, i, M.seed0);
  }
  function glyph(g, kind, x, y, R, h, e, i, seed) {
    var h2 = hash01(i, seed + 17), h3 = hash01(i, seed + 29);
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    if (kind === 'forest') {
      var n = 3, pts = [[-0.38, 0.12], [0.3, 0.2], [-0.02, -0.28], [0.36, -0.3], [-0.42, -0.36]];
      for (var k = 0; k < n + (h > 0.6 ? 1 : 0); k++) {
        var px = x + (pts[k][0] + (h2 - 0.5) * 0.12) * R, py = y + (pts[k][1] + (h3 - 0.5) * 0.1) * R, s = R * (0.27 + 0.05 * ((k + h * 3) % 2));
        g.fillStyle = 'rgba(16,30,10,0.35)'; g.beginPath(); g.ellipse(px + s * 0.25, py + s * 0.85, s * 0.8, s * 0.32, 0, 0, TAU); g.fill();
        if ((k + Math.floor(h * 4)) % 3 === 0) {   // a conifer
          g.fillStyle = '#5a3c22'; g.fillRect(px - s * 0.1, py + s * 0.3, s * 0.2, s * 0.5);
          g.beginPath(); g.moveTo(px, py - s * 1.15); g.lineTo(px + s * 0.72, py + s * 0.45); g.lineTo(px - s * 0.72, py + s * 0.45); g.closePath(); g.fillStyle = '#2f5a2c'; g.fill();
          g.beginPath(); g.moveTo(px, py - s * 1.15); g.lineTo(px - s * 0.72, py + s * 0.45); g.lineTo(px - s * 0.05, py + s * 0.45); g.closePath(); g.fillStyle = '#4b7d3c'; g.fill();
          g.strokeStyle = 'rgba(12,24,8,0.7)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(px, py - s * 1.15); g.lineTo(px + s * 0.72, py + s * 0.45); g.lineTo(px - s * 0.72, py + s * 0.45); g.closePath(); g.stroke();
        } else {                                   // a broadleaf
          g.fillStyle = '#5a3c22'; g.fillRect(px - s * 0.1, py + s * 0.2, s * 0.2, s * 0.6);
          g.beginPath(); g.arc(px, py - s * 0.1, s * 0.72, 0, TAU); g.fillStyle = '#356a2e'; g.fill();
          g.beginPath(); g.arc(px - s * 0.22, py - s * 0.32, s * 0.42, 0, TAU); g.fillStyle = '#5c9445'; g.fill();
          g.beginPath(); g.arc(px - s * 0.3, py - s * 0.42, s * 0.16, 0, TAU); g.fillStyle = 'rgba(200,230,140,0.55)'; g.fill();
          g.beginPath(); g.arc(px, py - s * 0.1, s * 0.72, 0, TAU); g.strokeStyle = 'rgba(12,24,8,0.7)'; g.lineWidth = 0.7; g.stroke();
        }
      }
    } else if (kind === 'mountain') {
      var peaks = h > 0.45 ? [[-0.3, 0.15, 0.7], [0.22, 0.05, 0.95]] : [[0, 0.1, 1]];
      peaks.forEach(function (p) {
        var bx = x + p[0] * R, by = y + (p[1] + 0.38) * R, w = R * 0.62 * p[2], ht = R * 0.95 * p[2], tx = bx + (h2 - 0.5) * R * 0.12, ty = by - ht;
        g.fillStyle = 'rgba(20,14,8,0.3)'; g.beginPath(); g.ellipse(bx + w * 0.2, by + 1, w * 1.05, R * 0.14, 0, 0, TAU); g.fill();
        g.beginPath(); g.moveTo(bx - w, by); g.lineTo(tx, ty); g.lineTo(bx + w, by); g.closePath(); g.fillStyle = '#6e655b'; g.fill();
        g.beginPath(); g.moveTo(bx - w, by); g.lineTo(tx, ty); g.lineTo(tx + w * 0.12, by); g.closePath(); g.fillStyle = '#a89e90'; g.fill();
        if (e > 0.9 || p[2] > 0.9) { g.beginPath(); g.moveTo(tx - w * 0.36, ty + ht * 0.36); g.lineTo(tx, ty); g.lineTo(tx + w * 0.36, ty + ht * 0.36); g.lineTo(tx + w * 0.12, ty + ht * 0.3); g.lineTo(tx - w * 0.05, ty + ht * 0.42); g.lineTo(tx - w * 0.2, ty + ht * 0.3); g.closePath(); g.fillStyle = '#f4f2ec'; g.fill(); }
        g.beginPath(); g.moveTo(bx - w, by); g.lineTo(tx, ty); g.lineTo(bx + w, by); g.strokeStyle = 'rgba(28,20,14,0.85)'; g.lineWidth = 0.9; g.stroke();
      });
    } else if (kind === 'hills') {
      g.strokeStyle = 'rgba(70,90,30,0.45)'; g.lineWidth = 0.7;
      for (var ht = 0; ht < 2; ht++) { var hx = x + (hash01(i * 3 + ht, seed + 15) - 0.5) * R, hy = y + R * 0.45; g.beginPath(); g.moveTo(hx - 1.2, hy); g.lineTo(hx - 0.4, hy - 2); g.moveTo(hx + 0.6, hy); g.lineTo(hx + 0.6, hy - 2.2); g.stroke(); }
      [[-0.32, 0.2, 0.85], [0.28, 0.02, 0.7], [0.05, -0.32, 0.55]].forEach(function (p, k) {
        if (k === 2 && h < 0.5) return;
        var bx = x + p[0] * R, by = y + (p[1] + 0.25) * R, w = R * 0.45 * p[2];
        g.beginPath(); g.moveTo(bx - w, by); g.quadraticCurveTo(bx - w * 0.2, by - w * 1.25, bx + w, by); g.closePath(); g.fillStyle = '#9a8150'; g.fill();
        g.beginPath(); g.moveTo(bx - w, by); g.quadraticCurveTo(bx - w * 0.5, by - w * 1.1, bx - w * 0.05, by - w * 0.55); g.quadraticCurveTo(bx - w * 0.3, by - w * 0.2, bx - w * 0.2, by); g.closePath(); g.fillStyle = 'rgba(255,236,190,0.35)'; g.fill();
        g.beginPath(); g.moveTo(bx - w, by); g.quadraticCurveTo(bx - w * 0.2, by - w * 1.25, bx + w, by); g.strokeStyle = 'rgba(50,36,16,0.8)'; g.lineWidth = 0.9; g.stroke();
      });
    } else if (kind === 'grass') {
      g.strokeStyle = 'rgba(50,90,30,0.55)'; g.lineWidth = 0.8;
      for (var t2 = 0; t2 < 4; t2++) { var gx = x + (hash01(i * 3 + t2, seed + 5) - 0.5) * R * 1.1, gy = y + (hash01(i * 3 + t2, seed + 6) - 0.5) * R * 0.9; g.beginPath(); g.moveTo(gx - 1.6, gy); g.lineTo(gx - 0.6, gy - 2.6); g.moveTo(gx, gy); g.lineTo(gx + 0.2, gy - 3.2); g.moveTo(gx + 1.6, gy); g.lineTo(gx + 1.1, gy - 2.4); g.stroke(); }
    } else if (kind === 'plains') {
      // ploughed strips (alternating light and dark) and a few wheat tufts
      var ang = (h - 0.5) * 0.5;
      g.save(); g.translate(x, y); g.rotate(ang);
      for (var f = -2; f <= 2; f++) { g.strokeStyle = f % 2 ? 'rgba(120,96,36,0.26)' : 'rgba(255,240,170,0.22)'; g.lineWidth = R * 0.13; g.beginPath(); g.moveTo(-R * 0.55, f * R * 0.2); g.lineTo(R * 0.55, f * R * 0.2); g.stroke(); }
      g.restore();
      g.strokeStyle = 'rgba(150,120,40,0.6)'; g.lineWidth = 0.7;
      for (var wq = 0; wq < 2; wq++) { var wx = x + (hash01(i * 7 + wq, seed + 11) - 0.5) * R * 0.9, wy = y + (hash01(i * 7 + wq, seed + 12) - 0.5) * R * 0.7; g.beginPath(); g.moveTo(wx, wy + 1.6); g.lineTo(wx, wy - 1.8); g.moveTo(wx - 1.1, wy - 0.6); g.lineTo(wx, wy - 1.8); g.lineTo(wx + 1.1, wy - 0.6); g.stroke(); }
    } else if (kind === 'beach') {
      g.fillStyle = 'rgba(150,120,70,0.4)'; for (var b = 0; b < 8; b++) { g.beginPath(); g.arc(x + (hash01(i * 9 + b, seed + 8) - 0.5) * R * 1.2, y + (hash01(i * 9 + b, seed + 9) - 0.5) * R, 0.55 + 0.4 * hash01(b, i), 0, TAU); g.fill(); }
      g.strokeStyle = 'rgba(255,250,230,0.5)'; g.lineWidth = 0.7; g.beginPath(); g.arc(x - R * 0.15, y + R * 0.1, R * 0.5, 0.2, 1.3); g.stroke();
      if (h > 0.6) { g.fillStyle = '#f3e9d6'; g.beginPath(); g.arc(x + R * 0.25, y - R * 0.2, 1.1, 0, TAU); g.fill(); g.strokeStyle = 'rgba(120,90,50,0.6)'; g.lineWidth = 0.4; g.stroke(); }
    }
    g.restore();
  }
  // coast foam, shore line and rivers over the cells
  function drawShores(g, I, cells) {
    var M = I.map, G = M.grid, c = G.corners, isLand = function (j) { return j >= 0 && M.island[j] >= 0; };
    g.save(); g.lineCap = 'round';
    var p1 = [];
    cells.forEach(function (i) {
      if (!isLand(i)) return;
      var x = G.cx(i), y = G.cy(i);
      for (var d = 0; d < 6; d++) {
        var j = G.neighbour(i, d); if (isLand(j)) continue;
        var a = c[d], b = c[(d + 1) % 6], nx = (a[0] + b[0]) / 2 / G.R, ny = (a[1] + b[1]) / 2 / G.R;
        p1.push([x + a[0], y + a[1], x + b[0], y + b[1], nx, ny]);
      }
    });
    // wet sand line, then two foam lines offset into the water
    g.strokeStyle = 'rgba(70,56,30,0.55)'; g.lineWidth = 1.2; g.beginPath(); p1.forEach(function (s) { g.moveTo(s[0] - s[4] * 0.6, s[1] - s[5] * 0.6); g.lineTo(s[2] - s[4] * 0.6, s[3] - s[5] * 0.6); }); g.stroke();
    g.strokeStyle = 'rgba(236,250,255,0.85)'; g.lineWidth = 1.5; g.beginPath(); p1.forEach(function (s) { g.moveTo(s[0] + s[4] * 0.9, s[1] + s[5] * 0.9); g.lineTo(s[2] + s[4] * 0.9, s[3] + s[5] * 0.9); }); g.stroke();
    g.strokeStyle = 'rgba(220,244,255,0.35)'; g.lineWidth = 1.1; g.setLineDash([3, 2.5]); g.beginPath(); p1.forEach(function (s) { g.moveTo(s[0] + s[4] * 3.4, s[1] + s[5] * 3.4); g.lineTo(s[2] + s[4] * 3.4, s[3] + s[5] * 3.4); }); g.stroke(); g.setLineDash([]);
    // rivers: smooth curves through the hex centres, widening downstream
    M.rivers.forEach(function (rv) {
      var pts = rv.map(function (j) { return [G.cx(j), G.cy(j)]; }), last = pts[pts.length - 1], prev = pts[pts.length - 2];
      pts[pts.length - 1] = [prev[0] + (last[0] - prev[0]) * 0.54, prev[1] + (last[1] - prev[1]) * 0.54];
      for (var pass = 0; pass < 2; pass++) {
        for (var k = 1; k < pts.length; k++) {
          var w = 1.2 + 2.2 * k / pts.length;
          g.beginPath();
          var m0 = k === 1 ? pts[0] : [(pts[k - 2][0] + pts[k - 1][0]) / 2, (pts[k - 2][1] + pts[k - 1][1]) / 2], m1 = [(pts[k - 1][0] + pts[k][0]) / 2, (pts[k - 1][1] + pts[k][1]) / 2];
          if (k === pts.length - 1) m1 = pts[k];
          g.moveTo(m0[0], m0[1]); g.quadraticCurveTo(pts[k - 1][0], pts[k - 1][1], m1[0], m1[1]);
          g.strokeStyle = pass ? '#5fb0d4' : 'rgba(46,70,40,0.75)'; g.lineWidth = pass ? w : w + 1.8; g.stroke();
          if (pass) { g.strokeStyle = 'rgba(210,240,255,0.45)'; g.lineWidth = Math.max(0.5, w * 0.3); g.stroke(); }
        }
      }
      var mth = pts[pts.length - 1], mg = g.createRadialGradient(mth[0], mth[1], 0, mth[0], mth[1], 6); mg.addColorStop(0, 'rgba(95,176,212,0.85)'); mg.addColorStop(1, 'rgba(95,176,212,0)');
      g.fillStyle = mg; g.beginPath(); g.arc(mth[0], mth[1], 6, 0, TAU); g.fill();
    });
    g.restore();
  }
  function buildCache(I) {
    var M = I.map, G = M.grid;
    if (typeof document === 'undefined') return null;
    var CS = I.cacheScale, cv = document.createElement('canvas');
    cv.width = Math.ceil(G.worldW * CS); cv.height = Math.ceil(G.worldH * CS);
    var g = cv.getContext('2d'); g.setTransform(CS, 0, 0, CS, 0, 0);
    var all = []; for (var i = 0; i < G.size; i++) all.push(i);
    paintTerrain(g, I, all);
    return cv;
  }
  function paintTerrain(g, I, cells) {
    var M = I.map;
    cells.forEach(function (i) { if (M.terrain[i] !== 'deep' && (I.T[M.terrain[i]] || {}).water) drawCell(g, I, i); });
    cells.forEach(function (i) { if (M.island[i] >= 0) drawCell(g, I, i); });
    drawShores(g, I, cells);
  }

  /* ---------- region outlines (built once per map) ---------- */
  function buildOutlines(I) {
    var M = I.map, G = M.grid, c = G.corners, nR = M.regions.length;
    I.edges = [];     // [regionA, regionB (-1 = water), x0, y0, x1, y1]
    I.fills = [];
    if (typeof Path2D === 'undefined') return;
    M.regions.forEach(function (rg) {
      var p = new Path2D();
      rg.cells.forEach(function (i) { var x = G.cx(i), y = G.cy(i), k = (G.R + 0.5) / G.R; p.moveTo(x + c[0][0] * k, y + c[0][1] * k); for (var d = 1; d < 6; d++) p.lineTo(x + c[d][0] * k, y + c[d][1] * k); p.closePath(); });
      I.fills.push(p);
    });
    for (var i = 0; i < G.size; i++) {
      var a = M.region[i]; if (a < 0) continue;
      var x = G.cx(i), y = G.cy(i);
      for (var d = 0; d < 6; d++) {
        var j = G.neighbour(i, d), b = j >= 0 ? M.region[j] : -1;
        if (b === a || (b >= 0 && b < a)) continue;     // each shared edge once
        I.edges.push([a, b, x + c[d][0], y + c[d][1], x + c[(d + 1) % 6][0], y + c[(d + 1) % 6][1]]);
      }
    }
    I.regionEdges = M.regions.map(function () { return []; });
    I.edges.forEach(function (e, k) { I.regionEdges[e[0]].push(k); if (e[1] >= 0) I.regionEdges[e[1]].push(k); });
    void nR;
  }

  /* ---------- the scene ---------- */
  function drawSceneImpl(g, I) {
    var v = I.view, M = I.map, G = M.grid, z = I.cam.z, now = I.now;
    g.save();
    g.beginPath(); g.rect(v.x, v.y, v.w, v.h); g.clip();
    // the open sea
    var sg = g.createLinearGradient(v.x, v.y, v.x + v.w * 0.3, v.y + v.h);
    sg.addColorStop(0, '#20506f'); sg.addColorStop(1, '#173d58'); g.fillStyle = sg; g.fillRect(v.x, v.y, v.w, v.h);
    var tr = g.getTransform ? g.getTransform() : { a: 1 }, dev = Math.abs(tr.a || 1) * z;
    var o = I.w2s(0, 0);
    g.save(); g.translate(o.x, o.y); g.scale(z, z);
    // sea texture: long soft swell lines (world space, slow drift)
    g.strokeStyle = 'rgba(160,210,235,0.07)'; g.lineWidth = 1.2 / z * 1.4;
    for (var k = 0; k < 26; k++) {
      var wy = (k + 0.5) * G.worldH / 26, ph = now / 2600 + k * 1.7;
      g.beginPath(); for (var wx = -40; wx <= G.worldW + 40; wx += 20) { var yy = wy + Math.sin(wx / 46 + ph) * 3 + Math.sin(wx / 17 + k) * 1.2; if (wx === -40) g.moveTo(wx, yy); else g.lineTo(wx, yy); } g.stroke();
    }
    // terrain: cached bitmap, or cells drawn directly when zoomed in beyond the cache resolution
    var vis = I.visibleCells();
    if (dev > I.cacheScale * 1.3 || !I.cache) { paintTerrain(g, I, vis); }
    else g.drawImage(I.cache, 0, 0, G.worldW, G.worldH);
    // glints on the deep water near the coast (animated from I.now)
    for (k = 0; k < I.glints.length; k++) {
      var gi = I.glints[k], ga = 0.5 + 0.5 * Math.sin(now / 700 + gi[2] * 9);
      if (ga < 0.55) continue;
      g.strokeStyle = 'rgba(220,245,255,' + ((ga - 0.55) * 0.9).toFixed(3) + ')'; g.lineWidth = 1 / Math.max(0.6, z) * 1.2;
      g.beginPath(); g.moveTo(gi[0] - 3, gi[1]); g.quadraticCurveTo(gi[0], gi[1] - 2, gi[0] + 3, gi[1]); g.stroke();
    }
    // faction tint and inner glow along faction borders
    var V = I.V, nR = M.regions.length, i;
    if (I.fills.length) {
      for (i = 0; i < nR; i++) {
        var fo = V.owner[i], fd = I.F[fo]; if (!fd) continue;
        var rc = I.recolor[i], a = 0.3;
        if (rc && now - rc.t0 < rc.dur) {
          var u = ease((now - rc.t0) / rc.dur), pf = I.F[rc.from];
          if (pf) { g.globalAlpha = a * (1 - u); g.fillStyle = pf.color; g.fill(I.fills[i]); }
          g.globalAlpha = a * u; g.fillStyle = fd.color; g.fill(I.fills[i]);
        } else { g.globalAlpha = a; g.fillStyle = fd.color; g.fill(I.fills[i]); }
      }
      g.globalAlpha = 1;
      // inner glow band: each region strokes its outer edges (other faction or water) clipped to itself
      for (i = 0; i < nR; i++) {
        var f1 = I.F[V.owner[i]]; if (!f1) continue;
        g.save(); g.clip(I.fills[i]);
        g.beginPath();
        I.regionEdges[i].forEach(function (k2) { var e = I.edges[k2], other = e[0] === i ? e[1] : e[0]; if (other >= 0 && V.owner[other] === V.owner[i]) return; g.moveTo(e[2], e[3]); g.lineTo(e[4], e[5]); });
        g.strokeStyle = rgba(f1.color, 0.55); g.lineWidth = 7 / z; g.lineCap = 'round'; g.stroke();
        g.strokeStyle = rgba(shade(f1.color, 0.25), 0.8); g.lineWidth = 2.2 / z; g.stroke();
        g.restore();
      }
      // borders: thin dashed between regions of one faction, thick dark between factions
      g.lineCap = 'round';
      g.beginPath();
      I.edges.forEach(function (e) { if (e[1] >= 0 && V.owner[e[0]] === V.owner[e[1]]) { g.moveTo(e[2], e[3]); g.lineTo(e[4], e[5]); } });
      g.strokeStyle = 'rgba(30,22,12,0.42)'; g.lineWidth = 1.1 / z; g.setLineDash([2.4 / z, 2.2 / z]); g.stroke(); g.setLineDash([]);
      g.beginPath();
      I.edges.forEach(function (e) { if (e[1] >= 0 && V.owner[e[0]] !== V.owner[e[1]]) { g.moveTo(e[2], e[3]); g.lineTo(e[4], e[5]); } });
      g.strokeStyle = 'rgba(18,12,8,0.92)'; g.lineWidth = 2.6 / z; g.stroke();
      g.strokeStyle = 'rgba(255,240,210,0.22)'; g.lineWidth = 0.8 / z; g.stroke();
    }
    // highlight: capture flashes, valid targets, hover, selection
    I.flashes.forEach(function (fl) {
      var u = (now - fl.t0) / fl.dur; if (u < 0 || u > 1 || !I.fills[fl.region]) return;
      g.globalAlpha = (1 - u) * 0.55; g.fillStyle = fl.color || '#ffffff'; g.fill(I.fills[fl.region]); g.globalAlpha = 1;
    });
    var pulse = 0.5 + 0.5 * Math.sin(now / 180);
    if (I.sel != null && I.canAct()) {
      M.regions[I.sel].adj.forEach(function (b) {
        if (V.owner[b] === V.owner[I.sel]) return;
        g.globalAlpha = 0.14 + 0.14 * pulse; g.fillStyle = '#ff3b2f'; g.fill(I.fills[b]); g.globalAlpha = 1;
        outline(g, I, b, 'rgba(255,90,70,' + (0.65 + 0.35 * pulse).toFixed(3) + ')', 2.4 / z, [5 / z, 3.5 / z], -now / 60 / z);
      });
    }
    if (I.hover != null && I.hover !== I.sel) outline(g, I, I.hover, 'rgba(255,250,230,0.75)', 2 / z);
    if (I.cursor != null && I.keyboard && I.cursor !== I.sel) outline(g, I, I.cursor, 'rgba(255,255,255,' + (0.6 + 0.4 * pulse).toFixed(3) + ')', 2.2 / z, [4 / z, 3 / z], now / 80 / z);
    if (I.sel != null) { outline(g, I, I.sel, 'rgba(255,226,120,0.35)', 7 / z); outline(g, I, I.sel, '#ffe27a', 2.6 / z); }
    g.restore();
    // sea links (screen px widths)
    drawLinks(g, I);
    // attack arcs, impacts, pills, labels, floats
    drawArcs(g, I, false);
    drawPills(g, I);
    drawArcs(g, I, true);
    drawFloats(g, I);
    // vignette
    var vg = g.createRadialGradient(v.x + v.w / 2, v.y + v.h / 2, Math.min(v.w, v.h) * 0.45, v.x + v.w / 2, v.y + v.h / 2, Math.max(v.w, v.h) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(4,10,18,0.38)'); g.fillStyle = vg; g.fillRect(v.x, v.y, v.w, v.h);
    g.restore();
    void dev;
  }
  function outline(g, I, r, color, lw, dash, off) {
    g.save(); g.beginPath();
    I.regionEdges[r].forEach(function (k) { var e = I.edges[k]; if (e[1] === e[0]) return; g.moveTo(e[2], e[3]); g.lineTo(e[4], e[5]); });
    g.strokeStyle = color; g.lineWidth = lw; g.lineCap = 'round'; if (dash) { g.setLineDash(dash); g.lineDashOffset = off || 0; } g.stroke(); g.restore();
  }
  function linkCurve(I, l) {
    var G = I.map.grid, a = I.w2s(G.cx(l.ca), G.cy(l.ca)), b = I.w2s(G.cx(l.cb), G.cy(l.cb)), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    var bend = 0.18 * d * (hash01(l.a * 61 + l.b, 3) > 0.5 ? 1 : -1);
    return { a: a, b: b, c: { x: mx - dy / d * bend, y: my + dx / d * bend } };
  }
  function drawLinks(g, I) {
    var V = I.V, now = I.now;
    I.map.links.forEach(function (l) {
      var q = linkCurve(I, l), hot = V.owner[l.a] !== V.owner[l.b], used = I.arcs.some(function (A) { return (A.from === l.a && A.to === l.b) || (A.from === l.b && A.to === l.a); });
      g.save(); g.lineCap = 'round'; if (used) g.globalAlpha = 0.35;
      g.beginPath(); g.moveTo(q.a.x, q.a.y); g.quadraticCurveTo(q.c.x, q.c.y, q.b.x, q.b.y);
      g.strokeStyle = 'rgba(8,20,30,0.55)'; g.lineWidth = 4.2; g.stroke();
      g.setLineDash([7, 5]); g.lineDashOffset = -now / 90;
      g.strokeStyle = hot ? 'rgba(255,232,180,0.95)' : 'rgba(225,240,250,0.8)'; g.lineWidth = 2; g.stroke(); g.setLineDash([]);
      [q.a, q.b].forEach(function (p) { g.beginPath(); g.arc(p.x, p.y, 3.4, 0, TAU); g.fillStyle = '#f4ead2'; g.fill(); g.lineWidth = 1.3; g.strokeStyle = 'rgba(20,14,8,0.9)'; g.stroke(); });
      // a small boat glyph at the middle
      var bx = 0.25 * q.a.x + 0.5 * q.c.x + 0.25 * q.b.x, by = 0.25 * q.a.y + 0.5 * q.c.y + 0.25 * q.b.y + Math.sin(now / 500 + l.a) * 1.2;
      g.beginPath(); g.moveTo(bx - 6, by); g.lineTo(bx + 6, by); g.lineTo(bx + 4, by + 3.2); g.lineTo(bx - 4, by + 3.2); g.closePath(); g.fillStyle = '#7a5532'; g.fill(); g.strokeStyle = 'rgba(20,12,6,0.9)'; g.lineWidth = 1; g.stroke();
      g.beginPath(); g.moveTo(bx, by - 0.5); g.lineTo(bx, by - 9); g.lineTo(bx + 5, by - 2); g.closePath(); g.fillStyle = '#f2ead8'; g.fill(); g.stroke();
      g.restore();
    });
  }
  // quadratic arc between two screen points, bulging upward
  function arcPts(a, b) {
    var dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / d, uy = dy / d, nx = uy, ny = -ux;
    if (ny > 0 || (Math.abs(ny) < 0.2 && nx < 0)) { nx = -nx; ny = -ny; }          // bulge upward, or to the right on a vertical line
    var h = clamp(0.3 * d + 8, 22, 90), s0 = d > 50 ? 12 : 0, s1 = d > 50 ? 15 : 0;
    var A = { x: a.x + ux * s0, y: a.y + uy * s0 }, Bp = { x: b.x - ux * s1, y: b.y - uy * s1 };
    return { a: A, b: Bp, c: { x: (A.x + Bp.x) / 2 + nx * h, y: (A.y + Bp.y) / 2 + ny * h }, d: d };
  }
  function qAt(q, u) { var m = 1 - u; return { x: m * m * q.a.x + 2 * m * u * q.c.x + u * u * q.b.x, y: m * m * q.a.y + 2 * m * u * q.c.y + u * u * q.b.y }; }
  function drawArcs(g, I, top) {
    var now = I.now;
    I.arcs.forEach(function (A) {
      var fd = I.F[A.faction] || { color: '#fff' }, a = I.pillPos(A.from), b = I.pillPos(A.to), q = arcPts(a, b);
      var grow = easeOut((now - A.t0) / Math.max(1, A.grow)), fade = A.tEnd != null ? 1 - clamp((now - A.tEnd) / 380, 0, 1) : 1;
      if (fade <= 0) return;
      if (!top) {
        g.save(); g.globalAlpha = fade; g.lineCap = 'round';
        var n = 28, end = Math.max(1, Math.round(n * grow));
        var path = function () { g.beginPath(); for (var k = 0; k <= end; k++) { var p = qAt(q, k / n); if (k) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); } };
        path(); g.strokeStyle = 'rgba(10,6,4,0.55)'; g.lineWidth = 7; g.stroke();
        path(); g.strokeStyle = shade(fd.color, -0.15); g.lineWidth = 4.6; g.stroke();
        path(); g.setLineDash([9, 7]); g.lineDashOffset = -now / 22; g.strokeStyle = 'rgba(255,248,226,0.95)'; g.lineWidth = 2; g.stroke(); g.setLineDash([]);
        // arrow head at the leading end
        var tip = qAt(q, end / n), pre = qAt(q, Math.max(0, end / n - 0.04)), ang = Math.atan2(tip.y - pre.y, tip.x - pre.x);
        g.save(); g.translate(tip.x, tip.y); g.rotate(ang);
        g.beginPath(); g.moveTo(5, 0); g.lineTo(-7, -6.5); g.lineTo(-4, 0); g.lineTo(-7, 6.5); g.closePath(); g.fillStyle = shade(fd.color, 0.3); g.fill(); g.lineWidth = 1.6; g.strokeStyle = INK; g.stroke();
        g.restore();
        g.restore();
      } else {
        // the travelling marker: a small banner disc riding the arc, then planted on the target while rounds are fought
        var u = grow, p = qAt(q, Math.min(1, u * 0.98 + 0.02)), clash = A.rounds > 0 && grow >= 1;
        g.save(); g.globalAlpha = fade;
        if (!clash && u < 0.85) { g.beginPath(); g.arc(p.x, p.y, 9, 0, TAU); g.fillStyle = 'rgba(10,6,4,0.5)'; g.fill(); crest(g, fd, p.x, p.y, 7.5); }
        else if (clash && A.tEnd == null) {   // crossed blades over the target while the battle runs
          var sw = Math.sin(now / 70) * 0.25;
          g.save(); g.translate(b.x, b.y - 21); g.beginPath(); g.arc(0, -3, 10, 0, TAU); g.fillStyle = rgba(shade(fd.color, -0.4), 0.85); g.fill(); g.lineWidth = 1.2; g.strokeStyle = shade(fd.color, 0.4); g.stroke();
          [-1, 1].forEach(function (s) { g.save(); g.rotate(s * (0.7 + sw)); g.fillStyle = '#e8e6e0'; g.strokeStyle = INK; g.lineWidth = 1.1; g.beginPath(); g.moveTo(-1.4, -9); g.lineTo(0, -12); g.lineTo(1.4, -9); g.lineTo(1.4, 4); g.lineTo(-1.4, 4); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#b8862e'; g.fillRect(-4, 4, 8, 2); g.strokeRect(-4, 4, 8, 2); g.fillRect(-1, 6, 2, 4); g.restore(); });
          g.restore();
        }
        g.restore();
      }
    });
    if (!top) {   // impact: a ring around the pill that lost a troop and sparks flying out (under the pills: the count stays clear)
      I.sparks.forEach(function (sp) {
        var u = (now - sp.t0) / sp.dur; if (u < 0 || u > 1) return;
        var p = I.pillPos(sp.region), col = sp.color, z = pillSize(I.V.troops[sp.region], I.compact), rx = z.w * I.pillScale / 2 + 3, ry = z.h * I.pillScale / 2 + 3;
        g.save(); g.globalAlpha = 1 - u;
        g.beginPath(); g.ellipse(p.x, p.y, rx + u * 12, ry + u * 9, 0, 0, TAU); g.strokeStyle = col; g.lineWidth = 2.6 * (1 - u) + 0.6; g.stroke();
        for (var k = 0; k < 8; k++) { var an = k * TAU / 8 + sp.seed, r0 = 1 + u * 0.5, r1 = r0 + 0.35 * (1 - u); g.beginPath(); g.moveTo(p.x + Math.cos(an) * rx * r0, p.y + Math.sin(an) * ry * r0); g.lineTo(p.x + Math.cos(an) * rx * r1, p.y + Math.sin(an) * ry * r1); g.strokeStyle = '#fff3c8'; g.lineWidth = 1.6; g.stroke(); }
        g.restore();
      });
      return;
    }
    // capture rings
    I.rings.forEach(function (rg) {
      var u = (now - rg.t0) / rg.dur; if (u < 0 || u > 1) return;
      var p = I.pillPos(rg.region);
      g.save(); g.globalAlpha = (1 - u) * 0.9; g.beginPath(); g.arc(p.x, p.y, 12 + easeOut(u) * 22, 0, TAU); g.strokeStyle = '#fffbe8'; g.lineWidth = 3 * (1 - u) + 0.6; g.stroke();
      g.beginPath(); g.arc(p.x, p.y, 8 + easeOut(u) * 16, 0, TAU); g.strokeStyle = rg.color; g.lineWidth = 2.5 * (1 - u) + 0.5; g.stroke(); g.restore();
    });
  }
  function pillSize(n, compact) { var s = String(n); return compact ? { w: 9 + s.length * 7, h: 16 } : { w: 22 + s.length * 7.2, h: 18 }; }
  function drawPills(g, I) {
    var M = I.map, V = I.V, now = I.now, sc = I.pillScale;
    // names first (under the pills), then pills
    var nameSize = 11 * sc;
    M.regions.forEach(function (rg, i) {
      var la = I.labelA[i]; if (la <= 0.02) return;
      var p = I.pillPos(i);
      text(g, rg.name, p.x, p.y + 17 * sc, { size: nameSize, weight: 700, align: 'center', color: '#fff8e8', ow: 3.2, oc: 'rgba(16,12,8,0.85)', alpha: la, font: SERIF });
    });
    M.regions.forEach(function (rg, i) {
      var p = I.pillPos(i), fd = I.F[V.owner[i]] || { color: '#777' }, n = V.troops[i], sz = pillSize(n, I.compact), w = sz.w * sc, h = sz.h * sc;
      var pt = I.pop[i], s = 1;
      if (pt != null && now - pt < 260) s = 1 + 0.22 * Math.sin(clamp((now - pt) / 260, 0, 1) * Math.PI);
      var x = p.x - w / 2 * s, y = p.y - h / 2 * s, ww = w * s, hh = h * s;
      if (x > I.view.x + I.view.w + 40 || x + ww < I.view.x - 40 || y > I.view.y + I.view.h + 40 || y + hh < I.view.y - 40) return;
      g.save();
      g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 4; g.shadowOffsetY = 1.5;
      rr(g, x, y, ww, hh, hh / 2);
      var gr = g.createLinearGradient(0, y, 0, y + hh); gr.addColorStop(0, shade(fd.color, 0.22)); gr.addColorStop(1, shade(fd.color, -0.3));
      g.fillStyle = gr; g.fill(); g.shadowColor = 'transparent';
      g.lineWidth = 1.5; g.strokeStyle = i === I.sel ? '#fff2a8' : 'rgba(16,10,6,0.95)'; g.stroke();
      g.restore();
      if (!I.compact) crest(g, fd, x + hh / 2, y + hh / 2, hh / 2 - 1.2);
      text(g, n, I.compact ? x + ww / 2 : x + hh + (ww - hh) / 2 - 1, y + hh / 2 + 0.5, { size: 12.5 * sc * s, weight: 900, align: 'center', color: '#ffffff', ow: 2.6, oc: 'rgba(20,12,6,0.85)' });
    });
  }
  function drawFloats(g, I) {
    var now = I.now;
    I.floats.forEach(function (f) {
      var u = (now - f.t0) / f.dur; if (u < 0 || u > 1) return;
      var p0 = I.pillPos(f.region), mr = I.layout().map, p = { x: p0.x + (f.ox || 0), y: p0.y }, a = u < 0.15 ? u / 0.15 : u > 0.75 ? (1 - u) / 0.25 : 1, y = p0.y + (f.oy == null ? -24 : f.oy) - easeOut(u) * 18;
      var s = String(f.text), w = measure(g, s, 12, 900) + 14;
      p.x = clamp(p.x, mr.x + w / 2 + 4, mr.x + mr.w - w / 2 - 4); y = Math.max(y, mr.y + 12);
      g.save(); g.globalAlpha = a;
      rr(g, p.x - w / 2, y - 9, w, 18, 9); g.fillStyle = f.bg || 'rgba(44,92,40,0.95)'; g.fill(); g.lineWidth = 1.4; g.strokeStyle = f.edge || '#d9f7a8'; g.stroke();
      g.restore();
      text(g, s, p.x, y + 0.5, { size: 12, weight: 900, align: 'center', color: f.color || '#f4ffe0', ow: 2.4, alpha: a });
    });
  }
