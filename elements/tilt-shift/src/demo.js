/* J-04 tilt-shift demo. A pixel-art market village seen from high up (pixel-kit ground and villagers, K-02 sprite-stacked
   props), drawn on a 2D canvas; GameDNA_TiltShift turns it into a tabletop miniature on the I-08 overlay.
   One clock: fixed 60 Hz steps (focus tour + tilt.update) and a world that is a pure function of the step time, so
   ?t=<ms>&freeze=1 replays the steps and gives the same still at any window size. */
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search), SS = GameDNA_SpriteStack, PXS = GameDNA_PixelScene;
  var T0 = Q.has('t') ? Math.max(0, +Q.get('t') || 0) : null, FREEZE = Q.get('freeze') === '1', MUT = Q.get('mutant') || '';
  var stageEl = document.getElementById('stage');
  var NARROW = Math.min(stageEl.clientWidth || 480, innerWidth || 480) < 560;
  var VW = 480, VH = 270, TILE = 16, COLS = 44, WORLD = COLS * TILE, C = WORLD / 2, STEP = 1000 / 60, LOOP = 30000;
  var cv = document.getElementById('game'), ctx = cv.getContext('2d'); cv.width = VW; cv.height = VH;

  /* ---------- stage size: whole device pixels per native pixel ---------- */
  function fit() {   // the canvas fills the frame; the I-08 overlay magnifies it with crisp ('sharp') pixels at any scale
    cv.style.width = '100%'; cv.style.height = 'auto';
  }
  fit(); addEventListener('resize', fit);

  /* ---------- the village (layout from the K-02 demo, seen from higher up) ---------- */
  var S = SS.create({ voxel: 1, lift: 1, pitch: 0.74, steps: 128, outline: true, shadows: 0.32, light: -0.62, cacheMax: 4000, res: 1 });
  var MAP = [];
  for (var r = 0; r < COLS; r++) {
    var row = '';
    for (var c = 0; c < COLS; c++) {
      var x = (c + 0.5) * TILE - C, y = (r + 0.5) * TILE - C, d = Math.hypot(x, y) / TILE, a = Math.atan2(y, x);
      var ch = '.';
      var spoke = [270, 10, 190, 85].some(function (h) { var dd = Math.abs((((a * 180 / Math.PI) - h) % 360 + 540) % 360 - 180) * Math.PI / 180 * d; return dd < 0.7; });
      if (d < 4.7) ch = 'c';
      else if (Math.abs(d - 7.4) < 0.72) ch = 'p';
      else if (Math.hypot(x + 118, y - 118) < 34) ch = 'w';
      else if (spoke && d < 9.6) ch = 'p';
      else { var n = Math.sin(c * 1.7 + r * 0.6) + Math.cos(r * 1.3 - c * 0.4); if (n > 1.2) ch = ','; else if (n < -1.5) ch = ':'; }
      row += ch;
    }
    MAP.push(row);
  }
  var SC = PXS.scene({ map: MAP, seed: 11 }), GROUND = [];
  for (var fr = 0; fr < 4; fr++) { var gc = document.createElement('canvas'); gc.width = WORLD; gc.height = WORLD; SC.drawGround(gc.getContext('2d'), fr * 334, 0, 0); GROUND.push(gc); }

  var PROPS = [];
  function prop(name, x, y, o) { o = o || {}; o.id = o.id || name + PROPS.length; PROPS.push({ name: name, x: x, y: y, o: o }); return o; }
  function polar(rad, deg) { var a = deg * Math.PI / 180; return [C + Math.cos(a) * rad, C + Math.sin(a) * rad]; }
  function faceCenter(x, y) { var ux = C - x, uy = C - y, L = Math.hypot(ux, uy) || 1; return Math.atan2(-ux / L, uy / L); }
  prop('well', C, C, { id: 'well', model: { size: 15 } });
  [45, 135, 225, 315].forEach(function (deg, i) { var p = polar(80, deg); prop('lamp', p[0], p[1], { id: 'lamp' + i }); });
  [[200, '#c8384a', '#f2e6c8'], [320, '#3a6ac8', '#e8eef8'], [80, '#3a9a5a', '#f4ecc8']].forEach(function (s, i) {
    var p = polar(48, s[0]); prop('stall', p[0], p[1], { id: 'stall' + i, angle: faceCenter(p[0], p[1]), model: { seed: i + 2, cloth: s[1], cloth2: s[2], w: 18, d: 11 } });
    var t = polar(49, s[0] + 24), u = polar(50, s[0] - 25);
    prop(i % 2 ? 'barrel' : 'crate', t[0], t[1], { angle: 0.3 + i, id: 'goodsA' + i }); prop(i % 2 ? 'crate' : 'barrel', u[0], u[1], { angle: 1.1 + i * 0.7, id: 'goodsB' + i });
  });
  [[270, 'red'], [10, 'blue'], [190, 'slate'], [85, 'thatch']].forEach(function (h, i) { var p = polar(170, h[0]); prop('house', p[0], p[1], { id: 'house' + i, angle: faceCenter(p[0], p[1]), model: { w: 44, d: 32, roof: h[1] } }); });
  [[40, 162, 0], [55, 182, 1], [118, 176, 2], [160, 160, 3], [228, 166, 0], [245, 190, 1], [300, 160, 2], [318, 184, 3], [340, 170, 1], [62, 150, 2], [150, 134, 1], [250, 134, 3], [290, 133, 0]].forEach(function (q, k) {
    var p = polar(q[1], q[0]); prop(k % 4 === 3 ? 'pine' : 'tree', p[0], p[1], { id: 'tree' + k, model: { seed: q[2], autumn: k === 4 || k === 8 } });
  });
  for (var k = 0; k < 36; k++) { var p2 = polar(212 + (k % 3) * 18, k * 10 + (k % 2) * 4); prop(k % 3 ? 'pine' : 'tree', p2[0], p2[1], { id: 'edge' + k, model: { seed: k % 3, autumn: k % 7 === 3 } }); }
  for (var k2 = 0; k2 < 30; k2++) { var p3 = polar(272 + (k2 % 3) * 20, k2 * 12 + 5); prop(k2 % 4 ? 'pine' : 'tree', p3[0], p3[1], { id: 'outer' + k2, model: { seed: (k2 + 1) % 3, autumn: k2 % 9 === 4 } }); }
  [[-96, 92, 0.4, 12], [-146, 108, 1.9, 9], [-150, 150, 2.6, 14], [-136, 70, 1.0, 7]].forEach(function (q, i) { prop('rock', C + q[0], C + q[1], { id: 'rock' + i, angle: q[2], model: { seed: i + 1, size: q[3] } }); });
  prop('fence', C - 74, C + 112, { id: 'fence0', angle: -0.75 }); prop('fence', C - 62, C + 126, { id: 'fence1', angle: -0.75 });
  var cp = polar(142, 330); prop('cart', cp[0], cp[1], { id: 'cart', angle: 2.2 });
  var sp = polar(136, 104); prop('sign', sp[0], sp[1], { id: 'sign', angle: faceCenter(sp[0], sp[1]) });
  var chp = polar(140, 232); prop('chest', chp[0], chp[1], { id: 'chest', angle: faceCenter(chp[0], chp[1]) + 0.2 });
  [[138, 30], [140, 300], [138, 160], [136, 64]].forEach(function (b, i) { var q = polar(b[0], b[1]); prop('bush', q[0], q[1], { id: 'bush' + i, model: { seed: i + 4 } }); });

  /* ---------- characters and the buggy: pure functions of t ---------- */
  function circlePath(rad, deg0, speed, dir) {
    return function (t) {
      var a = deg0 * Math.PI / 180 + dir * speed * t / 1000 / rad, x = C + Math.cos(a) * rad, y = C + Math.sin(a) * rad;
      return { x: x, y: y, vx: -Math.sin(a) * dir, vy: Math.cos(a) * dir, dist: speed * t / 1000 };
    };
  }
  var ACTORS = [
    { id: 'hero', pal: 'hero', path: circlePath(21, 90, 22, 1) },
    { id: 'guard', pal: 'guard', path: circlePath(67, 0, 24, -1) },
    { id: 'villager', pal: 'girl', path: circlePath(84, 200, 26, -1) },
    { id: 'elder', pal: 'elder', stand: polar(172, 21.5), look: [C, C] },
    { id: 'merchant', pal: 'merchant', stand: polar(62, 208), look: [C, C] }
  ];
  function buggyAt(t) { var rad = 118, a = -t / 12000 * Math.PI * 2 + 1.2; return { x: C + Math.cos(a) * rad, y: C + Math.sin(a) * rad, angle: a - Math.PI / 2 }; }
  function actorAt(A, t) {
    if (A.path) { var p = A.path(t); p.moving = true; return p; }
    return { x: A.stand[0], y: A.stand[1], vx: 0, vy: 0, dist: 0, moving: false, lookX: A.look[0] - A.stand[0], lookY: A.look[1] - A.stand[1] };
  }
  function dirOf(sx, sy, prev) { if (Math.abs(sx) < 1e-6 && Math.abs(sy) < 1e-6) return prev || 'down'; return Math.abs(sx) > Math.abs(sy) * 1.08 ? (sx > 0 ? 'right' : 'left') : (sy > 0 ? 'down' : 'up'); }
  function camAt(t) { return { x: C + Math.sin(t / 7300) * 10, y: C - 2 + Math.cos(t / 8100) * 8, yaw: 0.35 + Math.sin(t / 9000) * 0.16 }; }
  function setCam(t) { var cm = camAt(t); S.setCamera({ x: cm.x, y: cm.y, yaw: cm.yaw, sx: VW / 2, sy: VH / 2 + 4 }); return cm; }

  /* ---------- focus targets (screen point at time t) and the tour ---------- */
  var TARGETS = {
    well: { name: 'the market well', at: function () { return [C, C - 6]; } },
    buggy: { name: 'the buggy', at: function (t) { var b = buggyAt(t); return [b.x, b.y]; } },
    house: { name: 'the red cottage', at: function () { var p = polar(170, 270); return [p[0], p[1]]; } },
    villager: { name: 'a villager on the ring road', at: function (t) { var p = ACTORS[2].path(t); return [p.x, p.y - 8]; } },
    pond: { name: 'the pond and its fence', at: function () { return [C - 112, C + 112]; } }
  };
  var TOUR = [[0, 'well'], [6000, 'buggy'], [13000, 'house'], [19000, 'villager'], [25000, 'pond']];
  function screenOf(id, t) { setCam(t); var w = TARGETS[id].at(t), p = S.project(w[0], w[1]); return { x: p.x, y: p.y }; }

  /* ---------- tilt-shift ---------- */
  var simT = 0, clockFn = function () { return simT; };
  var HUDR = [];   // HUD rects (canvas px), filled by drawHud
  var uiOn = true;
  var post = GameDNA_Post.create({ canvas: cv, clock: clockFn, params: { passes: 'none', sample: 'sharp' } });
  var tilt = GameDNA_TiltShift.create({ canvas: cv, post: post, clock: clockFn, uiRects: function () { return uiOn ? HUDR : []; }, params: { lag: 380 } });
  window.__tilt = tilt; window.__post = post;
  var tourOn = Q.get('tour') !== '0', segIdx = -1, focusName = TARGETS.well.name, manual = null;
  function tourStep(t) {
    if (!tourOn) return;
    var lt = t % LOOP, idx = 0;
    for (var i = 0; i < TOUR.length; i++) if (lt >= TOUR[i][0]) idx = i;
    if (idx !== segIdx) {
      segIdx = idx; var id = TOUR[idx][1]; focusName = TARGETS[id].name;
      if (MUT === 'nofollow') { tilt.track(null); tilt.focus(screenOf(id, t).y, { ms: 0 }); }
      else tilt.track(function () { return screenOf(id, simT).y; });
    }
  }
  function advance() { simT += STEP; tourStep(simT); tilt.update(STEP); }

  /* ---------- HUD: two pixel panels drawn in code (pixel-font text) ---------- */
  var PF = GameDNA_PixelFont.create({ params: { font: 'regular', shadow: 'drop' } });
  var HS = NARROW ? 2 : 1;
  function panel(x, y, w, h) {
    ctx.fillStyle = '#120d16'; ctx.fillRect(x, y + 1, w, h - 2); ctx.fillRect(x + 1, y, w - 2, h);   // dark outline, cut corners
    ctx.fillStyle = '#3b2a1f'; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);                              // wood rim
    ctx.fillStyle = '#6e4e33'; ctx.fillRect(x + 1, y + 1, w - 2, 1); ctx.fillRect(x + 1, y + 1, 1, h - 2);  // lit edges
    ctx.fillStyle = '#21191f'; ctx.fillRect(x + 2, y + h - 2, w - 3, 1); ctx.fillRect(x + w - 2, y + 2, 1, h - 3);
    ctx.fillStyle = '#1d1a2a'; ctx.fillRect(x + 3, y + 3, w - 6, h - 6);                              // inset plate
    ctx.fillStyle = '#272338'; ctx.fillRect(x + 3, y + 3, w - 6, 1);
    ctx.fillStyle = '#c9a24a'; [[x + 1, y + 1], [x + w - 2, y + 1], [x + 1, y + h - 2], [x + w - 2, y + h - 2]].forEach(function (q) { ctx.fillRect(q[0], q[1], 1, 1); });   // brass studs
  }
  function sunIcon(x, y, t) {
    var ph = Math.floor(t / 400) % 2;
    ctx.fillStyle = '#ffd36a'; ctx.fillRect(x + 2, y + 1, 4, 6); ctx.fillRect(x + 1, y + 2, 6, 4);
    ctx.fillStyle = '#fff0b8'; ctx.fillRect(x + 2, y + 2, 2, 2);
    ctx.fillStyle = ph ? '#ffb347' : '#ffc96a'; ctx.fillRect(x + 3, y - 1, 2, 1); ctx.fillRect(x + 3, y + 8, 2, 1); ctx.fillRect(x - 1, y + 3, 1, 2); ctx.fillRect(x + 8, y + 3, 1, 2);
  }
  function lensIcon(x, y) {
    ctx.fillStyle = '#0d0b12'; ctx.fillRect(x, y + 2, 9, 6); ctx.fillRect(x + 2, y, 4, 2);
    ctx.fillStyle = '#5d6b86'; ctx.fillRect(x + 1, y + 3, 7, 4); ctx.fillStyle = '#8fd8ff'; ctx.fillRect(x + 3, y + 4, 3, 2); ctx.fillStyle = '#e8fbff'; ctx.fillRect(x + 3, y + 4, 1, 1);
    ctx.fillStyle = '#c9a24a'; ctx.fillRect(x + 3, y + 1, 2, 1);
  }
  function drawHud(t) {   // phones: the HUD is drawn at 2x so its text stays readable at CSS size
    HUDR = [];
    var mins = 9 * 60 + 40 + Math.floor(t / 1000), hh = Math.floor(mins / 60) % 24, mm = mins % 60, clock = (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
    var top = NARROW ? clock : 'MARKET DAY  ' + clock, tw = PF.measure(top), w1 = tw + 26, h1 = 18, m = NARROW ? 4 : 6;
    ctx.save(); ctx.translate(m, m); ctx.scale(HS, HS);
    panel(0, 0, w1, h1); sunIcon(5, 4, t); PF.draw(ctx, top, 17, 5, { color: '#f4ead2', clamp: 'off' });
    ctx.restore();
    HUDR.push({ x: m, y: m, w: w1 * HS, h: h1 * HS });
    var lab = 'FOCUS', nm = focusShort, lw = NARROW ? 0 : PF.measure(lab) + 7, w2 = lw + PF.measure(nm) + 28, x2 = VW - w2 * HS - m, y2 = VH - 18 * HS - m;
    ctx.save(); ctx.translate(x2, y2); ctx.scale(HS, HS);
    panel(0, 0, w2, 18); lensIcon(6, 4);
    if (!NARROW) PF.draw(ctx, lab, 19, 5, { color: '#9fb0d0', clamp: 'off' });
    PF.draw(ctx, nm, 19 + lw, 5, { color: '#ffd36a', clamp: 'off' });
    ctx.restore();
    HUDR.push({ x: x2, y: y2, w: w2 * HS, h: 18 * HS });
  }
  var SHORT = { 'the market well': 'WELL', 'the buggy': 'BUGGY', 'the red cottage': 'COTTAGE', 'a villager on the ring road': 'VILLAGER', 'the pond and its fence': 'POND', 'your click': 'CLICK' };
  var focusShort = 'WELL';

  /* ---------- world at time t ---------- */
  var frame = null;
  function buildFrame(t) {
    var cm = setCam(t), items = [], reach = 360;
    PROPS.forEach(function (q) {
      if (Math.hypot(q.x - cm.x, q.y - cm.y) > reach) return;
      items.push(S.item(q.name, q.x, q.y, { angle: q.o.angle || 0, id: q.o.id, model: q.o.model || null }));
    });
    var b = buggyAt(t);
    items.push(S.item('buggy', b.x, b.y, { angle: b.angle, id: 'buggy' }));
    var actors = [];
    ACTORS.forEach(function (A) {
      var s = actorAt(A, t), dv = S.screenDir(s.moving ? s.vx : s.lookX, s.moving ? s.vy : s.lookY);
      var dir = dirOf(dv.x, dv.y, A.lastDir);
      if (MUT === 'face' && A.id === 'hero') dir = { left: 'right', right: 'left', up: 'down', down: 'up' }[dir];
      A.lastDir = dir;
      var fr2 = s.moving ? Math.floor(s.dist / 7) % 2 : 0, a = { id: A.id, pal: A.pal, x: s.x, y: s.y, dir: dir, frame: fr2, moving: s.moving, sx: dv.x };
      actors.push(a);
      items.push({ x: s.x, y: s.y, w: 12, h: 18, id: A.id, draw: function (g) { var p = S.project(a.x, a.y); PXS.actor(g, Math.round(p.x), Math.round(p.y), { pal: a.pal, dir: a.dir, frame: a.frame }); } });
    });
    return { t: t, cam: cm, items: items, actors: actors };
  }
  function render(t) {
    frame = buildFrame(t);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#2c5a30'; ctx.fillRect(0, 0, VW, VH);
    ctx.save(); S.groundTransform(ctx); ctx.drawImage(GROUND[Math.floor(t / 334) % 4], 0, 0); ctx.restore();
    S.drawShadows(ctx, frame.items);
    frame.drawn = S.draw(ctx, frame.items);
    var gr = ctx.createRadialGradient(VW * 0.35, VH * 0.2, 20, VW / 2, VH / 2, VW * 0.72);   // warm key light, soft vignette
    gr.addColorStop(0, 'rgba(255,236,190,0.08)'); gr.addColorStop(0.6, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(10,6,30,0.28)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, VW, VH);
    drawHud(t);
    tilt.render();
  }

  /* ---------- text state for checks and critics ---------- */
  window.__state = function () {
    var acts = frame.actors.map(function (a) {
      var p = S.project(a.x, a.y), o = { id: a.id, x: Math.round(p.x), y: Math.round(p.y), wx: Math.round(a.x * 10) / 10, wy: Math.round(a.y * 10) / 10, dir: a.dir };
      if (a.dir === 'left' || a.dir === 'right') { o.facing = a.dir; o.target = null; o.vx = a.moving ? Math.round(a.sx * 100) / 100 : 0; if (!a.moving) o.target = a.sx > 0 ? o.x + 40 : o.x - 40; }
      else { o.facing = null; o.noFace = 'top-down ' + a.dir + ' frame (' + (a.moving ? 'walking ' + (a.dir === 'up' ? 'away from' : 'toward') + ' the camera' : 'looking at the plaza') + ')'; }
      return o;
    });
    var bd = tilt.band ? tilt.band() : null;
    return { t: Math.round(frame.t), focus: focusName, band: bd ? { center: Math.round(bd.center * 10) / 10, top: Math.round(bd.top * 10) / 10, bottom: Math.round(bd.bottom * 10) / 10, tracking: bd.tracking, pulling: bd.pulling } : null,
      target: segIdx >= 0 && tourOn ? (function () { var s = screenOf(TOUR[segIdx][1], frame.t); setCam(frame.t); return { x: Math.round(s.x), y: Math.round(s.y) }; })() : null,
      hud: HUDR.slice(), view: [VW, VH], actors: acts, stats: tilt.stats() };
  };
  window.__ssCast = { hero: { actor: 'hero' }, guard: { actor: 'guard' }, villager: { actor: 'girl' }, merchant: { actor: 'merchant' }, elder: { actor: 'elder' } };

  /* ---------- controls ---------- */
  var PRESETS = {
    default: { band: 0.2, falloff: 0.3, blur: 6, angle: 0, saturation: 0.18, contrast: 0.08 },
    gentle: { band: 0.3, falloff: 0.4, blur: 3.5, angle: 0, saturation: 0.1, contrast: 0.04 },
    strong: { band: 0.12, falloff: 0.2, blur: 10, angle: 0, saturation: 0.28, contrast: 0.12 },
    tilted: { band: 0.18, falloff: 0.28, blur: 7, angle: -14, saturation: 0.18, contrast: 0.08 },
    natural: { band: 0.2, falloff: 0.3, blur: 6, angle: 0, saturation: 0, contrast: 0 }
  };
  var FMT = { band: function (v) { return Math.round(v * VH) + ' px'; }, falloff: function (v) { return Math.round(v * VH) + ' px'; }, blur: function (v) { return v.toFixed(1); }, angle: function (v) { return v + '\u00b0'; },
    saturation: function (v) { return '+' + Math.round(v * 100) + '%'; }, contrast: function (v) { return '+' + Math.round(v * 100) + '%'; } };
  var sliders = Array.prototype.slice.call(document.querySelectorAll('input[data-k]'));
  function fill(i) { i.style.setProperty('--fill', ((i.value - i.min) / (i.max - i.min) * 100) + '%'); }
  function syncUI() {
    var p = tilt.params();
    sliders.forEach(function (i) { var k = i.dataset.k; i.value = p[k]; fill(i); var o = i.parentNode.querySelector('output'); if (o) o.textContent = FMT[k](+p[k]); });
    document.querySelectorAll('#res button').forEach(function (b) { b.setAttribute('aria-checked', String(String(p.res) === b.dataset.v)); });
  }
  function seg(id, v) { document.querySelectorAll('#' + id + ' button').forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.v === v)); }); }
  sliders.forEach(function (i) { i.addEventListener('input', function () { var o = {}; o[i.dataset.k] = +i.value; tilt.setParams(o); seg('preset', ''); syncUI(); if (!playing) render(simT); }); });
  document.querySelectorAll('#preset button').forEach(function (b) { b.onclick = function () { tilt.setParams(PRESETS[b.dataset.v]); seg('preset', b.dataset.v); syncUI(); if (!playing) render(simT); }; });
  document.querySelectorAll('#res button').forEach(function (b) { b.onclick = function () { tilt.setParams({ res: b.dataset.v }); syncUI(); }; });
  var initPreset = Q.get('preset'); if (initPreset && PRESETS[initPreset]) { tilt.setParams(PRESETS[initPreset]); seg('preset', initPreset); } else seg('preset', 'default');
  ['band', 'falloff', 'blur', 'angle', 'saturation', 'contrast'].forEach(function (k) { if (Q.has(k)) { var o = {}; o[k] = +Q.get(k); tilt.setParams(o); seg('preset', ''); } });
  if (Q.has('res')) tilt.setParams({ res: Q.get('res') });
  var gEl = document.getElementById('guides'); gEl.checked = Q.get('guides') === '1'; tilt.setParams({ showBand: gEl.checked });
  gEl.onchange = function () { tilt.setParams({ showBand: gEl.checked }); };
  var uiEl = document.getElementById('ui'); uiOn = Q.get('ui') !== '0'; uiEl.checked = uiOn;
  uiEl.onchange = function () { uiOn = uiEl.checked; tilt.setUiRects(function () { return uiOn ? HUDR : []; }); };
  var tourEl = document.getElementById('tour'); tourEl.checked = tourOn;
  tourEl.onchange = function () { tourOn = tourEl.checked; segIdx = -1; if (!tourOn) tilt.track(null); };
  var onEl = document.getElementById('on'), glEl = document.getElementById('webgl'), offnote = document.getElementById('offnote');
  function glState() {
    var off = !glEl.checked || !post.active;
    document.querySelectorAll('[data-gl], #onRow, #splitRow').forEach(function (e) { e.classList.toggle('dim', off); });
    offnote.hidden = !off;
  }
  onEl.onchange = function () { tilt.setEnabled(onEl.checked); };
  glEl.onchange = function () { post.setEnabled(glEl.checked); glState(); };
  if (!post.active) { glEl.checked = false; glEl.disabled = true; }
  var splitR = document.getElementById('splitR'), splitEl = document.getElementById('split'), oSplit = document.getElementById('o-split');
  function setSplit(v) {
    tilt.setParams({ split: v }); fill(splitR);
    splitEl.style.display = v > 0.001 ? 'block' : 'none';
    var fr = document.getElementById('frame').getBoundingClientRect(), cr = cv.getBoundingClientRect();
    splitEl.style.left = (cr.left - fr.left + v * cr.width - 1) + 'px'; oSplit.textContent = v > 0.001 ? Math.round(v * 100) + '%' : 'off';
  }
  splitR.oninput = function () { setSplit(+splitR.value); };
  fill(splitR);
  if (Q.has('split')) { splitR.value = Q.get('split'); setSplit(+Q.get('split')); }
  cv.addEventListener('pointerdown', function (e) {
    var b = cv.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * VW, y = (e.clientY - b.top) / b.height * VH;
    tourOn = false; tourEl.checked = false; segIdx = -1; tilt.track(null);
    tilt.focus({ x: x, y: y }, { ms: 700 }); focusName = 'your click';
  });
  syncUI(); glState();

  /* ---------- captions and stats (DOM) ---------- */
  var capEl = document.getElementById('focusCap'), modeEl = document.getElementById('mode'), costEl = document.getElementById('cost'), sizeEl = document.getElementById('size'), statEl = document.getElementById('stat');
  var lastCap = '';
  function captions() {
    focusShort = SHORT[focusName] || 'CLICK';
    var txt = 'Focus on <b>' + focusName + '</b>' + (tourOn ? ' &middot; tour' : '');
    if (txt !== lastCap) { lastCap = txt; capEl.innerHTML = txt; }
    var st = tilt.stats();
    modeEl.textContent = post.active ? (post.mode === 'webgl2' ? 'WebGL2' : 'WebGL') + (glEl.checked ? '' : ' (off)') : 'No WebGL: 2D only';
    modeEl.className = post.active && glEl.checked ? '' : 'off';
    costEl.innerHTML = 'post frame <b>' + (st.avgMs ? st.avgMs.toFixed(2) + ' ms' : '-') + '</b>';
    sizeEl.innerHTML = 'game <b>' + VW + '&times;' + VH + '</b> &rarr; overlay <b>' + (st.w || 0) + '&times;' + (st.h || 0) + '</b>, blur buffer <b>&times;' + (st.scale || '-') + '</b>';
    var bd = tilt.band ? tilt.band() : null;
    statEl.innerHTML = bd ? 'band centre <b>' + bd.center.toFixed(1) + '</b> px, sharp <b>' + Math.max(0, bd.top).toFixed(0) + '&ndash;' + Math.min(VH, bd.bottom).toFixed(0) + '</b>, full blur <b>' + bd.falloff.toFixed(0) + '</b> px beyond<br>passes <b>' + (st.postPasses || []).join(' &rarr; ') + '</b><br>HUD rects <b>' + st.uiRects + '</b> &middot; focus calls <b>' + st.focusCalls + '</b> &middot; ' + (bd.tracking ? '<b>tracking</b>' : bd.pulling ? '<b>pulling</b>' : 'still') : 'tilt-shift off (' + tilt.reason + ')';
  }

  /* ---------- clock ---------- */
  var playing = !FREEZE, bank = 0, last = null;
  function tick(now) {
    if (last == null) last = now;
    bank += Math.min(250, now - last); last = now;
    if (playing) while (bank >= STEP) { advance(); bank -= STEP; } else bank = 0;
    render(simT); captions();
    requestAnimationFrame(tick);
  }
  tourStep(0);
  if (T0 !== null) {
    var n = Math.floor(T0 / STEP); for (var i = 0; i < n; i++) advance();
    captions(); render(simT); captions();
    if (FREEZE) { post.renderNow && post.renderNow(); captions(); window.__frozen = true; } else requestAnimationFrame(tick);
  } else { captions(); render(simT); requestAnimationFrame(tick); }
})();
