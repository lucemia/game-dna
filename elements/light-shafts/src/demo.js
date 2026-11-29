/* J-05 light-shafts demo. Three painted scenes from the shared demo kit, each lit a different way:
 *   dusk  - the setting sun behind an old oak: bright sky pixels near the sun are the source (source 'luma'); a harpy
 *           gliding across the sun cuts a moving dark streak; the light follows the sun as the camera drifts.
 *   hall  - a stone hall at dusk: the three window openings are drawn into the light layer (source 'layer'); the sun
 *           sits off-screen above the windows and sweeps slowly, so the beams on the floor turn; dust in the beams.
 *   ruins - a wisp at night: the light follows the wisp (a host object); its glow is drawn into the light layer and the
 *           column it hides behind is cut out of the layer, so the light is fully occluded while it hides.
 * Fixed 60 Hz step; everything derives from the step counter (?t=<ms>&freeze=1 is the same picture every run, at any
 * viewport size). Coordinates: a 640x360 view; the canvas backing store follows the CSS size x devicePixelRatio. */
(function () {
  'use strict';
  var VW = 640, VH = 360, STEP = 1000 / 60;
  var qs = new URLSearchParams(location.search);
  var Kit = window.GameDNA_DemoKit, ART = window.GameDNA_DemoKitArt;
  var cv = document.getElementById('game'), g = cv.getContext('2d');
  var $ = function (s) { return document.querySelector(s); };

  // ------------------------------------------------------------------ scenes
  var SCENES = {
    dusk: { bg: 'meadow-dusk', title: 'Dusk Meadow', sub: 'Light: the setting sun (bright sky pixels)', light: 'sun',
      params: { source: 'luma', threshold: 0.82, knee: 0.3, reach: 0.45, intensity: 1.8, decay: 0.96, density: 1, contrast: 1.8, haze: 0.4, veil: 0.8, wrap: 0.2, tint: '#ffd49a', dust: 0.7, blend: 'add' } },
    hall: { bg: 'forge-hall', title: 'Window Hall', sub: 'Light: the low sun outside the windows (light layer)', light: 'window',
      params: { source: 'layer', threshold: 0.8, knee: 0.35, reach: 1.7, intensity: 1.5, decay: 0.97, density: 1, contrast: 1.5, haze: 0.4, wrap: 0, tint: '#ffe2b8', dust: 0.7, blend: 'add' } },
    ruins: { bg: 'ruins-night', title: 'Moonlit Ruins', sub: 'Light: follows the wisp (light layer, ruins cut out)', light: 'wisp',
      params: { source: 'layer', threshold: 0.8, knee: 0.35, reach: 0.9, intensity: 1.9, decay: 0.975, density: 1, contrast: 1.5, haze: 0.4, veil: 0.75, wrap: 0.8, tint: '#bfe6ff', dust: 0.8, blend: 'add' } }
  };
  var SUN = { x: 270, y: 283 };                         // the sun disc in meadow-dusk source px
  var COLUMN = { x0: 826, x1: 940, y0: 132, y1: 452, cx: 883 };   // ruins-night: the centre column (source px) the wisp hides behind
  var BROKEN = { x0: 985, x1: 1075, y0: 300, y1: 462, cx: 1029 };  // ... and the broken column right of it
  var WINDOWS = { x0: 505, x1: 1170, y0: 140, y1: 478 }; // forge-hall: the three window openings (source px)
  var RUINS_TOP = 384;                                   // ruins-night: top of the low wall (source px)

  var sceneId = SCENES[qs.get('scene')] ? qs.get('scene') : 'dusk';
  var lightMode = qs.get('light') || 'scene';           // 'scene' | 'pointer' | 'x,y'
  var pointer = null;

  // ------------------------------------------------------------------ images from the kit's data URIs (no canvas taint)
  var IMG = {}, MASK = {}, pending = 0, booted = false;
  function load(id, cb) {
    var A = ART.scenes[id]; if (!A) return;
    pending++; var im = new Image();
    im.onload = function () { IMG[id] = im; try { cb && cb(im); } catch (e) { } if (--pending === 0) Kit.ready(boot); };
    im.onerror = function () { if (--pending === 0) Kit.ready(boot); };
    im.src = A.src;
  }
  // a mask canvas (source px of the bbox) where keep(r, g, b) is true; alpha softened over 1 px by a 3x3 average
  function keyMask(im, box, keep, rgb) {
    var w = box.x1 - box.x0, h = box.y1 - box.y0, c = document.createElement('canvas'); c.width = w; c.height = h;
    var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, -box.x0, -box.y0);
    var d = x.getImageData(0, 0, w, h), p = d.data, a = new Float32Array(w * h), i, yy, xx;
    for (i = 0; i < w * h; i++) a[i] = keep(p[i * 4], p[i * 4 + 1], p[i * 4 + 2], i % w, (i / w) | 0) ? 1 : 0;
    for (yy = 0; yy < h; yy++) for (xx = 0; xx < w; xx++) {
      var s = 0, n = 0;
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { var X = xx + dx, Y = yy + dy; if (X >= 0 && Y >= 0 && X < w && Y < h) { s += a[Y * w + X]; n++; } }
      var k = (yy * w + xx) * 4, al = s / n;
      if (rgb) { p[k] = rgb[0]; p[k + 1] = rgb[1]; p[k + 2] = rgb[2]; }
      p[k + 3] = Math.round(al * 255);
    }
    x.putImageData(d, 0, 0); return c;
  }
  load('meadow-dusk');
  load('forge-hall', function (im) {   // window openings: the cool sky (blue over red) inside the arch bbox
    MASK.windows = keyMask(im, WINDOWS, function (r, gg, b, x, y) { return b > r + 6 && b > 70 && y < 330; }, [255, 244, 224]);
  });
  function columnMask(im, B) {   // per row, the run of non-sky pixels around the column's axis (sky and hills are blue-violet: b - r >= 18)
    var w = B.x1 - B.x0, h = B.y1 - B.y0, cx = B.cx - B.x0;
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, -B.x0, -B.y0);
    var d = x.getImageData(0, 0, w, h), p = d.data, m = document.createElement('canvas'); m.width = w; m.height = h;
    var mg = m.getContext('2d'); mg.fillStyle = '#fff';
    var solid = function (i) { var r = p[i * 4], gg = p[i * 4 + 1], b = p[i * 4 + 2]; return b - r < 18 || gg > b + 4; };
    var lastHalf = -1, started = false;
    for (var y = 0; y < h; y++) {
      var l = cx, r2 = cx, gap = 0;
      if (!solid(y * w + cx) && !solid(y * w + cx - 6) && !solid(y * w + cx + 6)) { if (started && lastHalf > 0) mg.fillRect(cx - lastHalf, y, 2 * lastHalf + 1, 1); continue; }   // a dark crack: keep the row above's span
      for (var xx = cx; xx > 0; xx--) { if (solid(y * w + xx)) { l = xx; gap = 0; } else if (++gap > 2) break; }
      gap = 0;
      for (xx = cx; xx < w - 1; xx++) { if (solid(y * w + xx)) { r2 = xx; gap = 0; } else if (++gap > 2) break; }
      var half = Math.max(cx - l, r2 - cx);   // the lit side keys cleanly; the moon-shadowed side is as blue as the sky: mirror the span
      if (lastHalf > 0 && half < lastHalf - 6 && y > 70) half = lastHalf;   // below the capital the shaft never narrows suddenly
      mg.fillRect(cx - half, y, 2 * half + 1, 1); lastHalf = half; started = true;
    }
    var art = document.createElement('canvas'); art.width = w; art.height = h;
    var ax = art.getContext('2d'); ax.drawImage(im, -B.x0, -B.y0); ax.globalCompositeOperation = 'destination-in'; ax.drawImage(m, 0, 0);
    return { mask: m, art: art, box: B };
  }
  // the rest of the ruins (wall, floor, the arch on the left, the column on the right): solid (non-sky) pixels, so a light placed
  // behind them by hand is hidden too; the hills and the sky are blue-violet and stay open
  function ruinsMask(im) {
    return keyMask(im, { x0: 0, y0: 0, x1: im.width, y1: im.height }, function (r, gg, b, px, py) {
      var solid = b - r < 18 || gg > b + 4;
      return solid && (py >= RUINS_TOP || ((px < 360 || px > 1318) && py >= 120));
    }, [255, 255, 255]);
  }
  load('ruins-night', function (im) { MASK.cols = [columnMask(im, COLUMN), columnMask(im, BROKEN)]; MASK.ruins = ruinsMask(im); });

  // backdrop transform: scale s, offset (ox, oy) in view units
  function bgXf(t) {
    var A = ART.scenes[SCENES[sceneId].bg], zoom = 1, pan = 0;
    if (sceneId === 'dusk') { zoom = 1.08; pan = 14 * Math.sin(t / 5200); }
    var s = Math.max(VW / A.w, VH / A.h) * zoom, dw = A.w * s, dh = A.h * s;
    return { s: s, ox: (VW - dw) / 2 + pan, oy: (VH - dh) * 0.4, dw: dw, dh: dh };
  }
  function toView(X, px, py) { return { x: X.ox + px * X.s, y: X.oy + py * X.s }; }

  // ------------------------------------------------------------------ cast
  var knight = Kit.actor('knight', { h: 100 }), keeper = Kit.actor('keeper', { h: 98 });
  var ease = function (u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
  // the harpy glides in, hovers in front of the sun with its wings spread (an eclipse: shafts fan around it), glides off (11 s)
  function harpyAt(t) {
    var k = ((t - 500) % 11000 + 11000) % 11000, sx = 117, x, vx;
    if (k < 4000) { var u = k / 4000; x = 700 + (sx + 14 - 700) * (1 - (1 - u) * (1 - u)); vx = -(700 - sx - 14) * 2 * (1 - u) / 4; }
    else if (k < 6500) { x = sx + 14 - (k - 4000) * 0.0112; vx = -11; }
    else { var u2 = (k - 6500) / 4500; x = sx - 14 - 260 * u2 * u2; vx = -520 * u2 / 4.5 - 11; }
    return { x: x, y: 128 + 5 * Math.sin(t / 420), vx: Math.round(vx), on: x > -90 && x < 720, tilt: 0.04 * Math.sin(t / 520) };
  }
  // the wisp: hides behind the column, peeks out, circles back in front of it (12 s loop)
  var WK = [[0, 300, 118, 1], [2500, 392, 128, 1], [4000, 392, 128, 1], [6000, 457, 176, 1], [7200, 457, 176, 1], [9500, 540, 122, 1], [12000, 300, 118, 1]];
  function wispAt(t) {
    var k = ((t % 12000) + 12000) % 12000, i = 0;
    while (i < WK.length - 2 && k >= WK[i + 1][0]) i++;
    var a = WK[i], b = WK[i + 1], u = ease((k - a[0]) / (b[0] - a[0]));
    var x = a[1] + (b[1] - a[1]) * u, y = a[2] + (b[2] - a[2]) * u + 4 * Math.sin(t / 380);
    var k2 = k + 40, j = 0; while (j < WK.length - 2 && (k2 % 12000) >= WK[j + 1][0]) j++;
    var a2 = WK[j], b2 = WK[j + 1], u2 = ease(((k2 % 12000) - a2[0]) / (b2[0] - a2[0])), x2 = a2[1] + (b2[1] - a2[1]) * u2;
    var behind = 1;   // the wisp always floats behind the ruins
    return { x: x, y: y, vx: (x2 - x) * 25, behind: behind };
  }

  // ------------------------------------------------------------------ state
  var frame = 0, frozen = false, splitAt = Number(qs.get('split') || 0);
  function T() { return frame * STEP; }
  var facingMem = { wisp: 'left' };
  function lightPos(t) {
    if (lightMode === 'pointer' && pointer) return pointer;
    var m = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(lightMode);
    if (m) return { x: +m[1], y: +m[2] };
    var X = bgXf(t);
    if (sceneId === 'dusk') return toView(X, SUN.x, SUN.y);
    if (sceneId === 'hall') return { x: 376 + 46 * Math.sin(t / 6500), y: -60 };   // the sun outside, just above the top edge: beams fall through the windows
    var w = wispAt(t); return { x: w.x, y: w.y - 6 };
  }
  // the wisp's light is hidden when nothing of its disc is left on the light layer after the column is cut out
  // (read back from the layer itself, this frame); the geometric test is the fallback without WebGL
  var lastLayerCtx = null;
  function wispHidden(t) {
    var w = wispAt(t);
    if (!w.behind) return false;
    try {
      var L = lastLayerCtx, c = L && L.canvas;
      if (c && c.width > 1) {
        var k = c.width / VW, x0 = Math.max(0, Math.floor((w.x - 30) * k)), y0 = Math.max(0, Math.floor((w.y - 36) * k)), n = Math.ceil(60 * k);
        var d = L.getImageData(x0, y0, Math.min(n, c.width - x0), Math.min(n, c.height - y0)).data, mx = 0;
        for (var i = 3; i < d.length; i += 4) if (d[i] > mx) mx = d[i];
        return mx <= 2;
      }
    } catch (e) { }
    return false;
  }
  // ------------------------------------------------------------------ post + shafts
  var post = GameDNA_Post.create({ canvas: cv, clock: T, params: { passes: 'none', dpr: 2 } });
  var shafts = GameDNA_LightShafts.create({ post: post, canvas: cv, clock: T, view: { w: VW, h: VH }, light: function () { return lightPos(T()); },
    params: Object.assign({}, SCENES[sceneId].params), uiRects: function () { return hudRects(); } });
  // demo-only compare pass: left of the split shows the frame without shafts
  if (post.active) post.addPass({ name: 'demo-split', order: 990, params: { at: splitAt },
    skip: function (s, p) { return !(p.at > 0); }, uniforms: function (s, p) { return { uAt: p.at }; },
    frag: 'uniform float uAt; void main() { gl_FragColor = vec4(vUv.x < uAt ? texture2D(uFrame, vUv).rgb : texture2D(uPrev, vUv).rgb, 1.0); }' });
  window.__shafts = shafts; window.__post = post;

  // URL overrides of module params (?intensity=0.5&quality=cheap ...)
  var over = {};
  Object.keys(GameDNA_LightShafts.defaults).forEach(function (k) { if (qs.has(k)) over[k] = qs.get(k); });
  function applyScene() { var p = Object.assign({}, SCENES[sceneId].params, over); shafts.setParams(p); syncUi(); }

  // ------------------------------------------------------------------ HUD (CSS-constant size: readable on a phone)
  var hudCache = null;
  function hudK() { var r = cv.getBoundingClientRect(); return r.width > 0 ? Math.max(0.6, Math.min(2.2, VW / r.width)) : 0.75; }
  function hudLayout() {
    var k = hudK(), S = SCENES[sceneId];
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    g.font = '700 ' + 13 + 'px ' + FONT; var w1 = g.measureText(S.title).width;
    g.font = '500 ' + 10.5 + 'px ' + FONT; var w2 = g.measureText(S.sub).width;
    g.restore();
    var pw = (Math.max(w1, w2) + 46) * k, ph = 40 * k;
    return { k: k, plate: { x: 10, y: 10, w: pw, h: ph, r: 7 * k } };
  }
  var FONT = 'ui-sans-serif, -apple-system, "Segoe UI", Roboto, sans-serif';
  function hudRects() { var L = hudCache || hudLayout(); return $('#ui') && !$('#ui').checked ? [] : [L.plate]; }
  function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function drawHud() {
    var L = hudCache = hudLayout(), k = L.k, P = L.plate, S = SCENES[sceneId];
    g.save();
    var gr = g.createLinearGradient(0, P.y, 0, P.y + P.h); gr.addColorStop(0, 'rgba(26,22,40,0.92)'); gr.addColorStop(1, 'rgba(12,10,22,0.92)');
    rr(P.x, P.y, P.w, P.h, P.r); g.fillStyle = gr; g.fill();
    g.lineWidth = 1.2 * k; g.strokeStyle = 'rgba(232,200,140,0.75)'; rr(P.x + 0.6 * k, P.y + 0.6 * k, P.w - 1.2 * k, P.h - 1.2 * k, P.r - 0.6 * k); g.stroke();
    g.lineWidth = 1 * k; g.strokeStyle = 'rgba(255,255,255,0.08)'; rr(P.x + 2.6 * k, P.y + 2.6 * k, P.w - 5.2 * k, P.h - 5.2 * k, Math.max(1, P.r - 2.6 * k)); g.stroke();
    // sun / window / wisp glyph
    var cx = P.x + 18 * k, cy = P.y + P.h / 2, R = 7 * k;
    var ig = g.createRadialGradient(cx - R * 0.3, cy - R * 0.3, 0, cx, cy, R);
    var col = sceneId === 'ruins' ? ['#e8fbff', '#7fd6e8', '#2b6f86'] : ['#fff6dc', '#ffc56e', '#b0601e'];
    ig.addColorStop(0, col[0]); ig.addColorStop(0.55, col[1]); ig.addColorStop(1, col[2]);
    g.fillStyle = ig; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
    g.strokeStyle = col[1]; g.lineWidth = 1.3 * k; g.lineCap = 'round';
    for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4 + 0.2; g.beginPath(); g.moveTo(cx + Math.cos(a) * R * 1.35, cy + Math.sin(a) * R * 1.35); g.lineTo(cx + Math.cos(a) * R * 1.75, cy + Math.sin(a) * R * 1.75); g.stroke(); }
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.font = '700 ' + (13 * k) + 'px ' + FONT; g.fillStyle = '#fff3dc'; g.fillText(S.title, P.x + 34 * k, P.y + 17.5 * k);
    g.font = '500 ' + (10.5 * k) + 'px ' + FONT; g.fillStyle = '#c9bfdc'; g.fillText(S.sub, P.x + 34 * k, P.y + 31 * k);
    g.restore();
  }

  // ------------------------------------------------------------------ draw
  function fit() {
    var r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.max(VW, Math.round((r.width || VW) * dpr)), h = Math.round(w * VH / VW);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  }
  function glowDot(x, y, r, c0, a) {
    var gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(' + c0 + ',' + a + ')'); gr.addColorStop(0.4, 'rgba(' + c0 + ',' + a * 0.4 + ')'); gr.addColorStop(1, 'rgba(' + c0 + ',0)');
    g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore();
  }
  var actorsNow = [];
  function draw() {
    fit();
    var t = T(), X = bgXf(t), S = SCENES[sceneId], im = IMG[S.bg];
    g.setTransform(cv.width / VW, 0, 0, cv.height / VH, 0, 0);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.fillStyle = '#000'; g.fillRect(0, 0, VW, VH);
    if (im) g.drawImage(im, X.ox, X.oy, X.dw, X.dh);
    actorsNow = [];
    var L = shafts.layer();   // cleared once per frame; draw what IS a light
    if (sceneId === 'dusk') {
      var h = harpyAt(t);
      if (h.on) {
        Kit.sprite(g, 'harpy', h.x, h.y + 34, { h: 76, facing: 'left', shadow: false, rot: h.tilt });
        actorsNow.push({ id: 'harpy', x: Math.round(h.x), y: Math.round(h.y + 34), facing: 'left', target: null, vx: h.vx, asset: 'harpy' });
      }
      var sun = toView(X, SUN.x, SUN.y);
      knight.update(0, {}); knight.draw(g, 452, 306, { h: 100, facing: 'left' });
      actorsNow.push({ id: 'knight', x: 452, y: 306, facing: 'left', target: Math.round(sun.x), asset: 'knight', note: 'looks at the setting sun' });
    } else if (sceneId === 'hall') {
      if (MASK.windows) { var p0 = toView(X, WINDOWS.x0, WINDOWS.y0); L.drawImage(MASK.windows, p0.x, p0.y, (WINDOWS.x1 - WINDOWS.x0) * X.s, (WINDOWS.y1 - WINDOWS.y0) * X.s); }
      keeper.update(0, {}); keeper.draw(g, 214, 318, { h: 104, facing: 'right' });
      knight.update(0, {}); knight.draw(g, 372, 322, { h: 108, facing: 'left' });
      actorsNow.push({ id: 'keeper', x: 214, y: 318, facing: 'right', target: 'knight', asset: 'keeper' });
      actorsNow.push({ id: 'knight', x: 372, y: 322, facing: 'left', target: 'keeper', asset: 'knight' });
    } else {
      var w = wispAt(t), wf = Math.abs(w.vx) > 4 ? (w.vx > 0 ? 'right' : 'left') : facingMem.wisp; facingMem.wisp = wf;
      glowDot(w.x, w.y - 6, 22, '150,235,255', 0.22);
      Kit.sprite(g, 'wisp', w.x, w.y + 12, { h: 30, facing: wf, shadow: false });
      (MASK.cols || []).forEach(function (C) { var c0 = toView(X, C.box.x0, C.box.y0); g.drawImage(C.art, c0.x, c0.y, (C.box.x1 - C.box.x0) * X.s, (C.box.y1 - C.box.y0) * X.s); });
      // light layer: the wisp's glow, then the ruins in front of it cut out
      // a small bright core and a wide soft halo: the sprite itself stays readable on top of its own light
      shafts.disc(w.x, w.y - 6, 96, '#9fdcff', 0.75); shafts.disc(w.x, w.y - 6, 16, '#e4f8ff', 1); lastLayerCtx = L;
      if (lightMode === 'pointer' && pointer) shafts.disc(pointer.x, pointer.y, 18, '#fff4dc', 1);   // a hand-placed light is hidden by the ruins too
      L.save(); L.globalCompositeOperation = 'destination-out';
      // the cut-out is 4 source px narrower than the column on each side: no dark band in the air beside it, and a thin rim of
      // light shows around its edge when the wisp is right behind it
      (MASK.cols || []).forEach(function (C) { var c1 = toView(X, C.box.x0 + 4, C.box.y0 + 3); L.drawImage(C.mask, c1.x, c1.y, (C.box.x1 - C.box.x0 - 8) * X.s, (C.box.y1 - C.box.y0 - 3) * X.s); });
      if (MASK.ruins) L.drawImage(MASK.ruins, X.ox, X.oy, X.dw, X.dh);
      L.restore();
      knight.update(0, {}); knight.draw(g, 548, 320, { h: 102, facing: 'left' });
      actorsNow.push({ id: 'wisp', x: Math.round(w.x), y: Math.round(w.y + 12), facing: wf, target: null, vx: Math.round(w.vx), asset: 'wisp' });
      actorsNow.push({ id: 'knight', x: 548, y: 320, facing: 'left', target: 'wisp', asset: 'knight' });
    }
    if (lightMode === 'pointer' && pointer && S.params.source === 'layer' && sceneId !== 'ruins') shafts.disc(pointer.x, pointer.y, 18, '#fff4dc', 1);
    drawHud();
    shafts.render();
    stat();
  }

  // ------------------------------------------------------------------ text state for the checks and critics
  window.__state = function () {
    var t = T(), Lp = lightPos(t);
    var ev = [];
    if (sceneId === 'dusk') { var h = harpyAt(t), sun = toView(bgXf(t), SUN.x, SUN.y); if (h.on && Math.abs(h.x - sun.x) < 30) ev.push('harpy-crosses-sun'); ev.push('sun-shafts'); }
    if (sceneId === 'hall') ev.push('window-beams');
    if (sceneId === 'ruins') {
      var w = wispAt(t), X0 = bgXf(t), cc = toView(X0, (COLUMN.x0 + COLUMN.x1) / 2, 0).x;
      var cb = toView(X0, BROKEN.cx, 0).x;
      ev.push(wispHidden(t) ? 'wisp-hidden' : Math.abs(w.x - cc) < 6 ? 'wisp-eclipse' : Math.abs(w.x - cb) < 6 ? 'wisp-behind-broken-column' : 'wisp-behind-visible');
    }
    return { t: Math.round(t), scene: sceneId, events: ev, light: { x: Math.round(Lp.x), y: Math.round(Lp.y), onScreen: Lp.x >= 0 && Lp.y >= 0 && Lp.x <= VW && Lp.y <= VH, hidden: sceneId === 'ruins' && wispHidden(t) },
      shafts: shafts.stats ? (function (s) { return { active: s.active, quality: s.quality, layerOn: s.layerOn, light: s.light }; })(shafts.stats()) : null,
      hud: hudRects(), actors: actorsNow.map(function (a) { return Object.assign({}, a); }) };
  };

  // ------------------------------------------------------------------ loop
  function step() { frame++; }
  var acc = 0, prev = null;
  function loop(now) {
    if (frozen) return;
    if (prev === null) prev = now;
    acc += Math.min(250, now - prev); prev = now;
    while (acc >= STEP) { step(); acc -= STEP; }
    draw();
    requestAnimationFrame(loop);
  }
  function boot() {
    if (booted) return; booted = true;
    applyScene();
    var t0 = qs.has('t') ? Math.max(0, Number(qs.get('t')) || 0) : null;
    if (t0 !== null) {
      frame = Math.floor(t0 / STEP);
      draw();
      if (qs.get('freeze') === '1') { frozen = true; post.renderNow(); window.__frozen = true; return; }
    }
    draw(); requestAnimationFrame(loop);
  }
  if (pending === 0) Kit.ready(boot);

  // ------------------------------------------------------------------ controls
  
  function fmt(k, v) { return k === 'samples' ? String(Math.round(v)) : (+v).toFixed(k === 'decay' ? 3 : 2); }
  function syncUi() {
    var P = shafts.params();
    document.querySelectorAll('input[data-k]').forEach(function (el) {
      var k = el.dataset.k; el.value = P[k]; var o = el.parentNode.querySelector('output'); if (o) o.textContent = fmt(k, P[k]);
      el.style.setProperty('--fill', ((P[k] - el.min) / (el.max - el.min) * 100) + '%');
    });
    seg('#scene', sceneId); seg('#source', P.source); seg('#quality', P.quality); seg('#blend', P.blend); seg('#lightmode', lightMode === 'pointer' ? 'pointer' : 'scene');
    document.querySelectorAll('#tint button').forEach(function (b) { b.setAttribute('aria-checked', b.dataset.v === P.tint ? 'true' : 'false'); });
    var st = shafts.stats(), m = $('#mode');
    if (m) { m.textContent = st.active ? (st.mode === 'webgl2' ? 'WebGL2' : 'WebGL') + ' - shafts on' : 'WebGL off - plain 2D canvas'; m.className = st.active ? '' : 'off'; }
    var on = $('#offnote'); if (on) on.hidden = !!st.active;
    document.querySelectorAll('[data-gl]').forEach(function (el) { el.classList.toggle('dim', !st.active); });
  }
  function seg(sel, v) { document.querySelectorAll(sel + ' button').forEach(function (b) { b.setAttribute('aria-checked', b.dataset.v === v ? 'true' : 'false'); }); }
  function onSeg(sel, fn) { document.querySelectorAll(sel + ' button').forEach(function (b) { b.addEventListener('click', function () { fn(b.dataset.v); syncUi(); }); }); }
  onSeg('#scene', function (v) { sceneId = v; over = {}; applyScene(); });
  onSeg('#source', function (v) { over.source = v; shafts.setParams({ source: v }); });
  onSeg('#quality', function (v) { over.quality = v; shafts.setParams({ quality: v }); });
  onSeg('#blend', function (v) { over.blend = v; shafts.setParams({ blend: v }); });
  onSeg('#lightmode', function (v) { lightMode = v; pointer = null; });
  document.querySelectorAll('#tint button').forEach(function (b) { b.addEventListener('click', function () { over.tint = b.dataset.v; shafts.setParams({ tint: b.dataset.v }); syncUi(); }); });
  document.querySelectorAll('input[data-k]').forEach(function (el) {
    el.addEventListener('input', function () { var o = {}; o[el.dataset.k] = +el.value; over[el.dataset.k] = +el.value; shafts.setParams(o); syncUi(); });
  });
  var onEl = $('#on'); if (onEl) onEl.addEventListener('change', function () { shafts.setEnabled(onEl.checked); });
  var uiEl = $('#ui'); if (uiEl) uiEl.addEventListener('change', function () { shafts.setUiRects(function () { return hudRects(); }); });
  var gl = $('#webgl'); if (gl) { gl.checked = qs.get('webgl') !== '0'; gl.addEventListener('change', function () { var q = new URLSearchParams(location.search); if (gl.checked) q.delete('webgl'); else q.set('webgl', '0'); location.search = q.toString(); }); }
  var sp = $('#splitR'), line = $('#split');
  function setSplit(v) { splitAt = v; if (post.active) post.set('demo-split', { at: v }); if (line) { line.style.display = v > 0 ? 'block' : 'none'; line.style.left = (v * 100) + '%'; } var o = $('#o-split'); if (o) o.textContent = v > 0 ? Math.round(v * 100) + '%' : 'off'; if (sp) sp.style.setProperty('--fill', (v * 100) + '%'); }
  if (sp) { sp.value = splitAt; sp.addEventListener('input', function () { setSplit(+sp.value); }); }
  setSplit(splitAt);
  function toViewPt(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * VW, y: (e.clientY - r.top) / r.height * VH }; }
  cv.addEventListener('pointermove', function (e) { if (lightMode === 'pointer') pointer = toViewPt(e); });
  cv.addEventListener('pointerdown', function (e) { if (lightMode === 'pointer') pointer = toViewPt(e); });
  var lastStat = -1;
  function stat() {
    if (frame - lastStat < 15) return; lastStat = frame;
    var el = $('#stat'); if (!el) return;
    var s = shafts.stats(), Lp = s.light;
    el.innerHTML = 'quality <b>' + (s.quality || '-') + '</b> &middot; ray samples <b>' + (s.samples || 0) + '</b> at <b>1/' + Math.round(1 / (s.scale || 1)) + '</b> res<br>' +
      'light <b>' + (Lp ? Lp.x + ', ' + Lp.y : '-') + '</b> ' + (Lp && !Lp.onScreen ? '(off-screen)' : '') + ' &middot; layer frames <b>' + (s.layerFrames || 0) + '</b><br>' +
      'overlay <b>' + (s.w || 0) + '&times;' + (s.h || 0) + '</b> &middot; submit <b>' + (s.avgMs ? s.avgMs.toFixed(2) : '-') + ' ms</b>';
  }
  window.addEventListener('resize', function () { if (frozen) { draw(); post.renderNow(); } });
})();
