/* B-17 demo: the module alone, every parameter live. ?t=<ms>&freeze=1 for stills (autoplay on unless &auto=0),
   ?<param>=<value> overrides (seed, factions, islands, land, regions, edge, aiAttacks, turns, speed, labels, follow),
   ?zoom=<x fit>&at=<region index> start the camera closer, centred on a region. window.__state() lists every region pill. */
(function () {
  'use strict';
  var qs = new URLSearchParams(location.search), STEP = 1000 / 60;
  var FREEZE_AT = qs.has('t') ? Math.max(0, +qs.get('t') || 0) : null, FROZEN = FREEZE_AT !== null && qs.get('freeze') === '1';
  var HX = GameDNA_HexTerritoryWar, canvas = document.getElementById('screen'), g = canvas.getContext('2d');
  var CTRL = [
    { key: 'seed', label: 'Map seed', type: 'number', def: 12, restart: true },
    { key: 'factions', label: 'Factions', type: 'select', options: ['3', '4', '5', '6'], def: '4', restart: true },
    { key: 'islands', label: 'Islands (0 = by seed)', type: 'select', options: ['0', '2', '3', '4'], def: '0', restart: true },
    { key: 'land', label: 'Land hexes', type: 'range', min: 300, max: 900, step: 20, def: 560, restart: true },
    { key: 'regions', label: 'Regions (0 = land / 14)', type: 'range', min: 0, max: 60, step: 2, def: 0, restart: true },
    { key: 'edge', label: 'Defender edge', type: 'range', min: 0.8, max: 2, step: 0.05, def: 1.2, restart: true },
    { key: 'aiAttacks', label: 'Computer attacks per turn', type: 'range', min: 1, max: 10, step: 1, def: 4, restart: true },
    { key: 'turns', label: 'Turn limit', type: 'range', min: 5, max: 60, step: 1, def: 30, restart: true },
    { key: 'speed', label: 'Playback speed', type: 'select', options: ['0.5', '1', '2', '4'], def: '1' },
    { key: 'labels', label: 'Region names', type: 'select', options: ['auto', 'on', 'off'], def: 'auto' },
    { key: 'follow', label: 'Camera follows battles', type: 'select', options: ['on', 'off'], def: 'on' }
  ];
  var P = {}; CTRL.forEach(function (c) { var v = qs.has(c.key) ? qs.get(c.key) : c.def; P[c.key] = c.type === 'select' && isNaN(+v) ? v : +v; });
  var auto = qs.get('auto') === '1' || (FROZEN && qs.get('auto') !== '0'), war = null, W = 640, H = 360, dpr = 1, keyQ = [];
  function params() { return { factions: P.factions, islands: P.islands, land: P.land, regions: P.regions < 24 ? 0 : P.regions, edge: P.edge, aiAttacks: P.aiAttacks, turns: P.turns, speed: P.speed, autoSpeed: 1.6, labels: P.labels, follow: P.follow }; }
  function start() {
    war = HX.create({ view: { x: 0, y: 0, w: W, h: H }, seed: P.seed, params: params(), auto: auto });
    war.start({ seed: P.seed });
    var z = +qs.get('zoom') || 0, at = qs.get('at');
    if (z > 0) { var I = war._internal, c = I.cam; c.z = c.tz = c.fit * z; if (at != null && war.map().regions[+at]) { c.x = c.tx = war.map().regions[+at].ax; c.y = c.ty = war.map().regions[+at].ay; } }
  }
  function fit() {
    var stage = document.getElementById('stage'), w = Math.round(Math.max(300, Math.min(stage.clientWidth || 640, 1280)));
    var h = Math.round(w < 620 ? Math.min(w * 1.45, (window.innerHeight || 800) - 60) : w * 0.58);
    dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    if (W !== w || H !== h) { W = w; H = h; if (war) war.setView({ x: 0, y: 0, w: W, h: H }); }
  }
  function refit() { fit(); if (FROZEN && war) render(); }   // a resize clears the canvas: draw the frozen still again
  addEventListener('resize', refit); addEventListener('orientationchange', refit);
  if (window.visualViewport) visualViewport.addEventListener('resize', refit);
  function tick() {
    var keys = keyQ; keyQ = [];
    keys.forEach(function (k) {
      if (k === 'auto') { auto = !auto; war.setAuto(auto); return; }
      if (k && k.ptr === 'wheel') { war.wheel(k.dy, k.x, k.y); return; }
      if (k && k.ptr) { war.pointer(k.ptr, k.x, k.y, k.id); return; }
      if (auto && k !== 'skip' && k !== 'zoomin' && k !== 'zoomout') { auto = false; war.setAuto(false); }
      war.key(k);
    });
    war.update(STEP);
  }
  function render() { g.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0); g.fillStyle = '#0c1017'; g.fillRect(0, 0, W, H); war.drawScene(g); war.drawUI(g); }
  var KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', z: 'ok', Z: 'ok', Enter: 'ok', x: 'back', X: 'back', Escape: 'back', ' ': 'skip', e: 'end', E: 'end', p: 'auto', P: 'auto', '+': 'zoomin', '=': 'zoomin', '-': 'zoomout', 0: 'home' };
  addEventListener('keydown', function (e) { if (e.target && /INPUT|SELECT/.test(e.target.tagName)) return; var k = KEYS[e.key]; if (!k) return; e.preventDefault(); if (!e.repeat) keyQ.push(k); });
  function local(e) { var r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; }
  ['down', 'move', 'up', 'cancel'].forEach(function (t) { canvas.addEventListener('pointer' + t, function (e) { if (t === 'down') { e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch (x) { } } var p = local(e); keyQ.push({ ptr: t, x: p.x, y: p.y, id: e.pointerId }); }); });
  canvas.addEventListener('wheel', function (e) { e.preventDefault(); var p = local(e); keyQ.push({ ptr: 'wheel', dy: e.deltaY * (e.deltaMode === 1 ? 30 : 1), x: p.x, y: p.y }); }, { passive: false });
  // controls
  var box = document.getElementById('controls');
  CTRL.forEach(function (c) {
    var l = document.createElement('label'), b = document.createElement('b'), el;
    b.textContent = c.label + ': ' + P[c.key]; l.appendChild(b);
    if (c.type === 'select') { el = document.createElement('select'); c.options.forEach(function (o) { var op = document.createElement('option'); op.value = o; op.textContent = o; if (String(P[c.key]) === o) op.selected = true; el.appendChild(op); }); }
    else { el = document.createElement('input'); el.type = c.type; if (c.type === 'range') { el.min = c.min; el.max = c.max; el.step = c.step; } el.value = P[c.key]; }
    el.addEventListener(c.type === 'range' ? 'input' : 'change', function () {
      P[c.key] = c.type === 'select' && isNaN(+el.value) ? el.value : +el.value; b.textContent = c.label + ': ' + P[c.key];
      if (c.restart) start(); else { var pp = war.params(); pp[c.key] = P[c.key]; }
    });
    l.appendChild(el); box.appendChild(l);
  });
  var row = document.createElement('label'), nb = document.createElement('button'), ab = document.createElement('button');
  row.innerHTML = '<b>Actions</b>'; nb.textContent = 'New map'; ab.textContent = 'Toggle autoplay';
  nb.onclick = function () { P.seed = (P.seed * 31 + 7) % 100000; box.querySelector('input[type=number]').value = P.seed; box.querySelector('label b').textContent = 'Map seed: ' + P.seed; start(); };
  ab.onclick = function () { keyQ.push('auto'); };
  var d = document.createElement('div'); d.style.display = 'flex'; d.style.gap = '6px'; d.appendChild(nb); d.appendChild(ab); row.appendChild(d); box.appendChild(row);
  window.__state = function () { return { t: Math.round(war.now()), actors: war.actors(), war: war.state(), note: 'Regions are map areas with a troop pill; nothing has a facing.' }; };
  window.__war = function () { return war; };
  function boot() {
    fit(); start();
    if (FROZEN) {
      var n = Math.floor(FREEZE_AT / STEP); for (var i = 0; i < n; i++) tick();
      render(); document.documentElement.setAttribute('data-state', JSON.stringify(war.state())); window.__frozen = true; requestAnimationFrame(function () { fit(); render(); }); return;
    }
    var last = performance.now(), acc = 0;
    (function loop(now) { acc += Math.min(250, now - last); last = now; while (acc >= STEP) { tick(); acc -= STEP; } render(); requestAnimationFrame(loop); })(last);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else setTimeout(boot, 0);
})();
