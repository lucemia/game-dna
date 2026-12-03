/* A-25 demo: the expedition-crawl module alone (no title or town), with controls. ?seed= ?start=entrance|battle|boss ?light= ?corpses=
   ?speed= ?auto=0|1 ?t=<ms>&freeze=1 (fast-forward the 60 Hz simulation and draw one frame; autoplay on unless &auto=0). */
(function () {
  'use strict';
  var X = window.GameDNA_ExpeditionCrawl, STEP = 1000 / 60, Q = new URLSearchParams(location.search);
  function qs(k, d) { var v = Q.get(k); return v == null || v === '' ? d : v; }
  var opt = { seed: +qs('seed', 13), start: qs('start', 'entrance'), light: qs('light', 'on'), corpses: qs('corpses', 'on'), speed: +qs('speed', 1) };
  var T_MS = Q.has('t') ? +Q.get('t') : -1, FREEZE = Q.get('freeze') === '1', AUTO = Q.get('auto') ? Q.get('auto') === '1' : true;
  var cv = document.getElementById('screen'), ctx = cv.getContext('2d'), W = 300, H = 300, dpr = 1, I = null, ART = null, held = {}, keyQ = [], frame = 0;
  var KEYMAP = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down', z: 'ok', Z: 'ok', Enter: 'ok', ' ': 'ok',
    x: 'back', X: 'back', t: 'torch', T: 'torch', '1': '1', '2': '2', '3': '3', '4': '4', m: 'move', f: 'flee', p: 'auto', P: 'auto' };
  function make() {
    I = window.__vs = X.create({ seed: opt.seed, skin: 'gothic', params: { light: opt.light, corpses: opt.corpses, speed: opt.speed } });
    I.attachArt(ART); I.setTouch(('ontouchstart' in window) || navigator.maxTouchPoints > 0); I.start({ seed: opt.seed, auto: true });
    // fast-forward to the chosen start (headless steps, same rules): the first fight's first pick, or the Colossus's arrival
    if (opt.start !== 'entrance') { for (var i = 0; i < 60 * 900; i++) { var b = I.battle(); if (b && (opt.start === 'battle' || b.boss)) break; I.update(STEP); } }
    I.setAuto(AUTO); frame = 0;
  }
  function fit() {
    var st = document.getElementById('stage'); cv.style.width = '0px'; W = Math.max(240, st.clientWidth); H = Math.max(240, st.clientHeight); dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  }
  function tick() {
    frame++;
    while (keyQ.length) { var k = keyQ.shift(); if (k === 'auto') { AUTO = !AUTO; I.setAuto(AUTO); syncUI(); continue; } if (AUTO && k !== 'torch') { AUTO = false; I.setAuto(false); syncUI(); } I.press(k); }
    if (!AUTO) I.setHeld({ left: !!(held.ArrowLeft || held.a), right: !!(held.ArrowRight || held.d) || touchHold === 'right', });
    if (touchHold === 'left' && !AUTO) I.setHeld({ left: true, right: false });
    I.update(STEP);
  }
  function render() { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#050304'; ctx.fillRect(0, 0, W, H); I.draw(ctx, I.layout(W, H)); }
  var touchHold = null;
  window.addEventListener('keydown', function (e) { if (KEYMAP[e.key] == null) return; e.preventDefault(); if (!held[e.key]) keyQ.push(KEYMAP[e.key]); held[e.key] = true; });
  window.addEventListener('keyup', function (e) { delete held[e.key]; });
  cv.addEventListener('pointerdown', function (e) { var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (AUTO) { AUTO = false; I.setAuto(false); syncUI(); }
    if (I.tap(x, y)) return; var V = I.view(); if (V && y < V.y + V.h && !I.battle()) touchHold = x < V.x + V.w / 2 ? 'left' : 'right'; });
  window.addEventListener('pointerup', function () { touchHold = null; });
  /* controls */
  var sel = document.getElementById('seed'); for (var s = 1; s <= 20; s++) { var o = document.createElement('option'); o.value = s; o.textContent = s; sel.appendChild(o); }
  function syncUI() { sel.value = opt.seed; document.getElementById('start').value = opt.start; document.getElementById('light').value = opt.light; document.getElementById('corpses').value = opt.corpses;
    document.getElementById('speed').value = opt.speed; document.getElementById('auto').textContent = 'Autoplay: ' + (AUTO ? 'on' : 'off'); }
  ['seed', 'start', 'light', 'corpses', 'speed'].forEach(function (id) { document.getElementById(id).addEventListener('change', function (e) { opt[id] = id === 'seed' || id === 'speed' ? +e.target.value : e.target.value; make(); cv.focus(); }); });
  document.getElementById('auto').addEventListener('click', function () { keyQ.push('auto'); });
  document.getElementById('restart').addEventListener('click', function () { make(); });
  /* boot after the art loads */
  var A = window.GameDNA_CrawlArt, n = 1, out = { sprites: {}, scenes: {}, meta: A.meta };
  function one() { if (--n) return; boot(); }
  n++; var CUT = GameDNA_Cutout.load(window.GameDNA_CrawlPack, { base: '' }); CUT.onReady(function () { out.cutout = CUT; one(); });
  Object.keys(A.sprites).forEach(function (k) { n++; var im = new Image(); im.onload = one; im.onerror = one; im.src = A.sprites[k].src; out.sprites[k] = im; });
  one();
  function boot() {
    ART = out; fit(); window.addEventListener('resize', function () { fit(); if (FREEZE) render(); });
    make(); syncUI();
    window.__vs = I; window.__art = ART;
    window.__remake = function () { make(); };
    window.__state = function () { var b = I.battle(), heroes = I.heroes().filter(function (h) { return h.alive; }), foes = I.foes().filter(function (f) { return f.alive; }), outA = [];
      heroes.forEach(function (h) { var a = I.anchor(h.id); if (a) outA.push({ id: h.id + '-' + h.key, x: Math.round(a.x), y: Math.round(a.footY), facing: h.face > 0 ? 'right' : 'left', target: b && foes.length ? foes[0].id + '-' + foes[0].key : null, vx: b ? 0 : Math.round(I.raw().vx), art: h.art }); });
      foes.forEach(function (f) { var a = I.anchor(f.id); if (a) outA.push({ id: f.id + '-' + f.key, x: Math.round(a.x), y: Math.round(a.footY), facing: f.face > 0 ? 'right' : 'left', target: heroes.length ? heroes[0].id + '-' + heroes[0].key : null, art: f.art }); });
      return { t: Math.round(frame * STEP), mode: I.mode(), phase: b ? b.phase : null, event: lastEvent(), actors: outA }; };
    if (T_MS >= 0) { var k = Math.round(T_MS / STEP); for (var i = 0; i < k; i++) tick(); render(); window.__frozen = true; document.documentElement.setAttribute('data-state', JSON.stringify(I.state())); if (FREEZE) return; }
    var acc = 0, last = performance.now();
    (function loop(now) { acc += Math.min(250, now - last); last = now; while (acc >= STEP) { tick(); acc -= STEP; } render(); requestAnimationFrame(loop); })(last);
  }
  function lastEvent() { var ev = I.events(); return ev.length ? ev[ev.length - 1].kind : null; }
})();
