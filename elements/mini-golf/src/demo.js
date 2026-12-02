/* G-12 mini-golf demo: the module alone. A showcase reel of four holes (the windmill, the pond, the bunker, the bumpers)
   whose first shot is scripted to show an event (a sail hit, a splash, a run into the sand, a bumper chain); the shot
   search then finishes each hole. Or the full course. Controls change the module's parameters live. */
(function () {
  'use strict';
  var qs = new URLSearchParams(location.search), STEP = 1000 / 60, MG = GameDNA_MiniGolf;
  var FREEZE_AT = qs.has('t') ? Math.max(0, +qs.get('t') || 0) : null, FROZEN = FREEZE_AT !== null && qs.get('freeze') === '1';
  var AUTO = qs.get('auto') !== '0';
  var REEL = ['mill-lane', 'lily-pond', 'bunker-run', 'bumper-garden'];
  var PLANS = { 'mill-lane': [[0, 80, 10]], 'lily-pond': [[650, 45, 0]], 'bunker-run': [[4, 100, 0]], 'bumper-garden': [[16, 95, 0]] };
  var CONTROLS = [
    { key: 'reel', label: 'Holes', type: 'select', options: [['reel', 'Showcase reel (4)'], ['course', 'Full course (9)']], value: qs.get('reel') || 'reel' },
    { key: 'greenSpeed', label: 'Green speed', min: 0.6, max: 1.6, step: 0.05, value: 1 },
    { key: 'bounce', label: 'Rail bounce', min: 0.4, max: 0.95, step: 0.01, value: 0.78 },
    { key: 'millSpeed', label: 'Windmill speed', min: 0.4, max: 2, step: 0.05, value: 1 },
    { key: 'slopeForce', label: 'Slope push', min: 0.4, max: 1.6, step: 0.05, value: 1 },
    { key: 'sandDrag', label: 'Sand drag', min: 0.5, max: 2, step: 0.05, value: 1 },
    { key: 'preview', label: 'Preview length', type: 'select', options: [['0', 'Off'], ['1', 'Normal'], ['2', 'Long']], value: '1' },
    { key: 'maxStrokes', label: 'Pick up after', min: 4, max: 10, step: 1, value: 7 }
  ];
  CONTROLS.forEach(function (c) { if (qs.has(c.key)) c.value = c.type === 'select' ? qs.get(c.key) : +qs.get(c.key); });
  function val(k) { for (var i = 0; i < CONTROLS.length; i++) if (CONTROLS[i].key === k) return CONTROLS[i].value; }
  function params() { var o = {}; CONTROLS.forEach(function (c) { if (c.key !== 'reel') o[c.key] = +c.value; }); return o; }
  function course() { return val('reel') === 'course' ? MG.COURSE : REEL.map(function (id) { return MG.COURSE.filter(function (h) { return h.id === id; })[0]; }); }

  var LOG = []; window.__log = LOG;
  var canvas = document.getElementById('screen'), g = canvas.getContext('2d'), W = 960, H = 540, C = null, auto = AUTO, frame = 0, endAt = -1, keyQ = [];
  function make() {
    C = MG.create({ view: { x: 0, y: 0, w: W, h: H }, seed: 3, params: params(), course: course(), auto: auto, plans: val('reel') === 'course' ? null : PLANS,
      courseName: 'Fernbrook Green', finalHint: 'The reel starts again soon', onAuto: function (on) { setAuto(on); }, onEvent: function (ev) { if (LOG.length < 600) LOG.push({ k: ev.kind, tg: ev.target || ev.word || '', hole: ev.holeId, t: Math.round(frame * STEP) }); }, onEnd: function () { endAt = frame; } });
    C.start({ seed: 3 }); endAt = -1;
  }
  function setAuto(on) { auto = !!on; if (C) C.setAuto(auto); document.getElementById('autoBtn').textContent = 'Autoplay: ' + (auto ? 'on' : 'off'); }
  function tick() {
    frame++;
    var q = keyQ; keyQ = [];
    q.forEach(function (k) {
      if (k.hold) { C.hold(k.hold, k.on); return; }
      if (k === 'auto') { setAuto(!auto); return; }
      if (k.ptr) { if (k.ptr === 'down' && auto && !overBtn(k.x, k.y)) setAuto(false); C.pointer(k.ptr, k.x, k.y, k.id); return; }
      if (auto && k !== 'card') setAuto(false);
      C.key(k);
    });
    C.update(STEP);
    if (endAt >= 0 && frame - endAt > 420) make();
  }
  function overBtn(x, y) { return C.uiRects().some(function (b) { return (b.name === 'cardButton' || b.name === 'autoButton') && x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h; }); }
  function render() {
    g.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0); g.fillStyle = '#4f8f3c'; g.fillRect(0, 0, W, H);
    C.drawScene(g); C.drawUI(g);
  }
  function live() {
    var s = C.state(), el = document.getElementById('live');
    el.innerHTML = '<b>Hole ' + (s.hole + 1) + ' of ' + s.holes + ': ' + s.name + '</b> (par ' + s.par + ') <span class="dim">\u00b7</span> stroke ' + s.strokes + (s.penalties ? ' (' + s.penalties + ' penalty)' : '') +
      ' <span class="dim">\u00b7</span> ' + s.phase + (s.result ? ' <span class="dim">\u00b7</span> <b>' + s.result + '</b>' : '') + ' <span class="dim">\u00b7</span> total ' + s.total + ' (' + (s.toPar > 0 ? '+' : '') + s.toPar + ')' +
      (s.plan ? ' <span class="dim">\u00b7 autoplay: ' + (s.plan === 'script' ? 'scripted showcase shot' : s.plan === 'stored' ? 'stored solution' : 'shot search') + '</span>' : '');
  }
  function fit() {
    var st = document.getElementById('stage'), w = Math.max(300, Math.min(st.clientWidth || 960, 1280)), narrow = w < 620;
    var h = Math.round(narrow ? Math.min(w * 1.7, (window.innerHeight || 800) - 40) : Math.max(380, Math.min(w * 0.5625, (window.innerHeight || 800) - 92))), dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    var bw = Math.round(w * dpr), bh = Math.round(h * dpr); if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
    if (W !== w || H !== h) { W = w; H = h; if (C) C.setView({ x: 0, y: 0, w: W, h: H }); }
  }
  function refit() { fit(); if (FROZEN && C) render(); }
  addEventListener('resize', refit); if (window.visualViewport) visualViewport.addEventListener('resize', refit);
  // controls
  var box = document.getElementById('controls');
  CONTROLS.forEach(function (c) {
    var lab = document.createElement('label'), sp = document.createElement('span'), inp;
    sp.innerHTML = c.label + ': <b>' + (c.type === 'select' ? c.options.filter(function (o) { return o[0] === String(c.value); })[0][1] : c.value) + '</b>';
    if (c.type === 'select') { inp = document.createElement('select'); c.options.forEach(function (o) { var op = document.createElement('option'); op.value = o[0]; op.textContent = o[1]; inp.appendChild(op); }); inp.value = String(c.value); }
    else { inp = document.createElement('input'); inp.type = 'range'; inp.min = c.min; inp.max = c.max; inp.step = c.step; inp.value = c.value; }
    inp.addEventListener('input', function () {
      c.value = c.type === 'select' ? inp.value : +inp.value; sp.innerHTML = c.label + ': <b>' + (c.type === 'select' ? inp.options[inp.selectedIndex].textContent : c.value) + '</b>';
      if (c.key === 'reel') make(); else C.setParams(params());
    });
    lab.appendChild(sp); lab.appendChild(inp); box.appendChild(lab);
  });
  document.getElementById('restart').addEventListener('click', function () { make(); });
  document.getElementById('autoBtn').addEventListener('click', function () { setAuto(!auto); });
  document.getElementById('cardBtn').addEventListener('click', function () { keyQ.push('card'); });
  var KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', z: 'ok', Z: 'ok', Enter: 'ok', ' ': 'ok', x: 'back', X: 'back', Escape: 'back', c: 'card', C: 'card', p: 'auto', P: 'auto' };
  var HOLD = { left: 1, right: 1, up: 1, down: 1 };
  addEventListener('keydown', function (e) { var k = KEYS[e.key]; if (!k || /INPUT|SELECT/.test((e.target || {}).tagName || '')) return; e.preventDefault(); if (!e.repeat) { keyQ.push(k); if (HOLD[k]) keyQ.push({ hold: k, on: true }); } });
  addEventListener('keyup', function (e) { var k = KEYS[e.key]; if (k && HOLD[k]) keyQ.push({ hold: k, on: false }); });
  function local(e) { var r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; }
  ['down', 'move', 'up', 'cancel'].forEach(function (t) { canvas.addEventListener('pointer' + t, function (e) { if (t === 'down') { e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch (x) { } } var p = local(e); keyQ.push({ ptr: t, x: p.x, y: p.y, id: e.pointerId }); }); });
  // text state and event log for checks
  window.__state = function () { return { t: Math.round(frame * STEP), actors: C ? C.actors() : [], golf: C ? C.state() : null, note: 'A ball, a cup and obstacles: nothing has a facing.' }; };
  window.__golf = function () { return C; };
  function boot() {
    fit(); make(); setAuto(auto);
    if (FROZEN) {
      var n = Math.floor(FREEZE_AT / STEP); for (var i = 0; i < n; i++) tick();
      render(); live(); document.documentElement.setAttribute('data-state', JSON.stringify(C.state())); window.__frozen = true;
      requestAnimationFrame(function () { fit(); render(); }); return;
    }
    var last = performance.now(), acc = 0;
    (function loop(now) { acc += Math.min(250, now - last); last = now; while (acc >= STEP) { tick(); acc -= STEP; } render(); if (frame % 6 === 0) live(); requestAnimationFrame(loop); })(last);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else setTimeout(boot, 0);
})();
