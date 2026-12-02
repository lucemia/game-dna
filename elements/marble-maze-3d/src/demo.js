/* N-07 demo: the module alone. Modes: showcase (autoplay with one deliberate slip into a hole, so a fall and a respawn
   show; the level restarts after the goal), auto (the plain autoplay route), play (you tilt: arrows / WASD or drag).
   ?t=<ms>&freeze=1 fast-forwards the fixed 60 Hz simulation and draws one frame; ?<param>=<value> overrides a parameter. */
(function () {
  'use strict';
  var PARAMS = /*@@PARAMS@@*/[], VARIANTS = /*@@VARIANTS@@*/[];
  var MZ3 = window.GameDNA_MarbleMaze3D, THREE = window.THREE, Q = new URLSearchParams(location.search), DT = 1 / 60;
  var P = {}; PARAMS.forEach(function (p) { P[p.key] = Q.has(p.key) ? (p.type === 'range' ? +Q.get(p.key) : Q.get(p.key)) : p.default; });
  var OPT = { t: Q.has('t') ? +Q.get('t') : null, freeze: Q.get('freeze') === '1', glcheck: Q.get('glcheck') === '1' };
  var mode = P.mode;
  var glc = document.getElementById('gl'), ui = document.getElementById('ui'), g = ui.getContext('2d'), stage = document.getElementById('stage');
  var mp = {}; PARAMS.forEach(function (p) { if (['mode', 'level', 'palette'].indexOf(p.key) < 0) mp[p.key] = P[p.key]; });
  mp.botMistake = mode === 'showcase' ? 'on' : 'off';
  var captions = [], held = {}, drag = null, clearAt = null, loops = 0;
  var MZ = MZ3.create({ THREE: THREE, canvas: glc, params: mp, preserve: OPT.glcheck, onEvent: onEvent });
  var D = window.DEMO = { MZ: MZ, mode: mode, P: P, time: 0 };
  D.step = function () { step(); };
  function levelDef() { var d = null; LEVELS.forEach(function (l) { if (l.id === P.level) d = l; }); d = JSON.parse(JSON.stringify(d || LEVELS[0])); if (P.palette !== 'level') d.palette = P.palette; return d; }
  var CAP = { gem: 'Gem', open: 'Every gem taken: the goal cup opens', checkpoint: 'Checkpoint reached', fall: 'Into the hole!', respawn: 'Back at the last checkpoint', board: 'Riding the platform', alight: 'Off the platform', goal: 'Into the cup!' };
  function onEvent(ev) {
    var txt = ev.type === 'gem' ? 'Gem ' + ev.got + ' of ' + ev.total : ev.type === 'fall' && ev.into === 'edge' ? 'Over the edge!' : CAP[ev.type];
    if (!txt) return;
    if (ev.type === 'clear') return;
    captions.push({ text: txt, at: D.time, kind: ev.type });
    if (captions.length > 1) captions = captions.slice(-1).concat([]);
  }
  function setup() { if (!MZ.ok) return; MZ.load(levelDef()); MZ.setAuto(mode !== 'play'); clearAt = null; }
  function stick() {
    var x = (held.ArrowRight || held.KeyD ? 1 : 0) - (held.ArrowLeft || held.KeyA ? 1 : 0), y = (held.ArrowDown || held.KeyS ? 1 : 0) - (held.ArrowUp || held.KeyW ? 1 : 0);
    if (drag) { x = Math.max(-1, Math.min(1, (drag.x - drag.x0) / 70)); y = Math.max(-1, Math.min(1, (drag.y - drag.y0) / 70)); }
    return { x: x, y: y };
  }
  function step() {
    D.time += DT;
    if (!MZ.ok) return;
    MZ.step(stick(), DT);
    var S = MZ.sim;
    if (S.phase === 'clear') { if (clearAt == null) clearAt = D.time; if (D.time - clearAt > 2.4 && mode !== 'play') { loops++; MZ.restart(); clearAt = null; captions = []; } }
  }
  function takeOver() { if (MZ.auto) { MZ.setAuto(false); mode = 'play'; } }
  addEventListener('keydown', function (e) {
    held[e.code] = true; if (/Arrow|Space/.test(e.code)) e.preventDefault();
    if (/Arrow|Key[WASD]$/.test(e.code)) takeOver();
    if (e.code === 'KeyP') { MZ.setAuto(!MZ.auto); mode = MZ.auto ? 'auto' : 'play'; }
    if (e.code === 'KeyR') { MZ.restart(); captions = []; }
  });
  addEventListener('keyup', function (e) { held[e.code] = false; });
  stage.addEventListener('pointerdown', function (e) { var r = stage.getBoundingClientRect(); drag = { x0: e.clientX - r.left, y0: e.clientY - r.top, x: e.clientX - r.left, y: e.clientY - r.top }; takeOver(); try { stage.setPointerCapture(e.pointerId); } catch (x) { } });
  stage.addEventListener('pointermove', function (e) { if (!drag) return; var r = stage.getBoundingClientRect(); drag.x = e.clientX - r.left; drag.y = e.clientY - r.top; });
  addEventListener('pointerup', function () { drag = null; });

  // ---------------------------------------------------------------- drawing
  var dpr = 1, W = 1, H = 1, FONT = "'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
  function resize() {
    var r = stage.getBoundingClientRect(); W = Math.max(1, r.width | 0); H = Math.max(1, r.height | 0);
    dpr = Math.min(window.devicePixelRatio || 1, 2); ui.width = Math.round(W * dpr); ui.height = Math.round(H * dpr);
    if (MZ.ok) MZ.resize(W, H);
  }
  addEventListener('resize', resize);
  function caption() {
    var c = captions[captions.length - 1]; if (!c) return; var age = D.time - c.at; if (age > 2.6) return;
    var a = Math.min(1, age / 0.15, (2.6 - age) / 0.35), phone = W < 560, hy = 0; MZ.hudRects().forEach(function (r) { if (r.y < H * 0.3 && r.x < W / 2 + 120 && r.x + r.w > W / 2 - 120) hy = Math.max(hy, r.y + r.h); });
    g.save(); g.globalAlpha = a; g.font = '800 ' + (phone ? 15 : 18) + 'px ' + FONT; var tw = g.measureText(c.text).width + 40, h = phone ? 36 : 42, x = W / 2 - tw / 2, y = hy + 10 - (1 - Math.min(1, age / 0.2)) * 8;
    g.beginPath(); if (g.roundRect) g.roundRect(x, y, tw, h, h / 2); else g.rect(x, y, tw, h);
    var gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(255,252,240,0.97)'); gr.addColorStop(1, 'rgba(236,226,202,0.97)'); g.fillStyle = gr; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(120,88,40,0.55)'; g.stroke();
    g.fillStyle = c.kind === 'fall' ? '#a83a22' : c.kind === 'open' || c.kind === 'goal' ? '#2e7d2e' : '#3a2a14'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(c.text, W / 2, y + h / 2 + 1);
    g.restore();
  }
  function stickRing() {
    if (!drag) return; g.save(); g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 3; g.beginPath(); g.arc(drag.x0, drag.y0, 70, 0, Math.PI * 2); g.stroke();
    var s = stick(); g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(drag.x0 + s.x * 70, drag.y0 + s.y * 70, 20, 0, Math.PI * 2); g.fill(); g.restore();
  }
  function draw() {
    if (!MZ.ok) { MZ.drawFallback && MZ.drawFallback(); return; }
    MZ.render();
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    var lv = LEVELS.map(function (l) { return l.id; }).indexOf(MZ.level.id);
    MZ.drawHud(g, W, H, { levelNo: lv + 1, bottomPad: 0 });
    caption(); stickRing();
  }

  // ---------------------------------------------------------------- panel
  function setParam(k, v) { var q = new URLSearchParams(location.search); q.set(k, v); q.delete('t'); q.delete('freeze'); location.search = q.toString(); }
  function buildPanel() {
    var vb = document.getElementById('variants'), cb = document.getElementById('controls'); if (!vb || !cb) return;
    VARIANTS.forEach(function (v) { var b = document.createElement('button'); b.textContent = v.name; b.onclick = function () { var q = new URLSearchParams(); for (var k in v.params) q.set(k, v.params[k]); location.search = q.toString(); }; vb.appendChild(b); });
    PARAMS.forEach(function (p) {
      var row = document.createElement('div'); row.className = 'row'; var lab = document.createElement('label'); lab.innerHTML = p.label + ' <b>' + P[p.key] + '</b>'; row.appendChild(lab);
      var el;
      if (p.type === 'range') { el = document.createElement('input'); el.type = 'range'; el.min = p.min; el.max = p.max; el.step = p.step; el.value = P[p.key]; el.oninput = function () { lab.querySelector('b').textContent = el.value; }; el.onchange = function () { setParam(p.key, el.value); }; }
      else { el = document.createElement('select'); p.options.forEach(function (o) { var op = document.createElement('option'); op.value = op.textContent = o; if (o === P[p.key]) op.selected = true; el.appendChild(op); }); el.onchange = function () { setParam(p.key, el.value); }; }
      row.appendChild(el); cb.appendChild(row);
    });
  }

  // ---------------------------------------------------------------- boot
  window.__state = function () { var s = MZ.state(); s.mode = mode; s.caption = captions.length && D.time - captions[captions.length - 1].at < 2.6 ? captions[captions.length - 1].text : null; s.loops = loops; return s; };
  window.__advance = function (ms) { var n = Math.round(ms / (DT * 1000)); for (var i = 0; i < n; i++) step(); draw(); return window.__state(); };
  buildPanel(); resize(); setup(); if (MZ.ok) MZ.precompile();
  if (!MZ.ok) { window.__frozen = true; return; }
  if (OPT.t != null) { var n = Math.round(OPT.t / (DT * 1000)); for (var i = 0; i < n; i++) step(); draw(); document.documentElement.setAttribute('data-state', JSON.stringify(window.__state())); if (OPT.freeze) { window.__frozen = true; return; } }
  var acc = 0, last = performance.now();
  (function loop(now) { acc += Math.min(100, now - last); last = now; var k = 0; while (acc >= DT * 1000 && k < 5) { step(); acc -= DT * 1000; k++; } draw(); requestAnimationFrame(loop); })(last);
})();
