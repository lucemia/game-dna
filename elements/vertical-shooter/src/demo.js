/* A-19 demo: the module alone, with live controls. ?t=<ms>&freeze=1 fast-forwards the 60 Hz simulation (autoplay on) and
   draws one frame; ?start=boss skips the waves; ?power=1..3; ?bombAt=<ms> (default 65000) fires one scripted bomb under autoplay;
   ?bulletSpeed, ?density, ?scroll, ?clouds=off override the parameters; ?seed=n (default 7). */
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search), qn = function (k, d) { var v = Q.get(k); return v == null || v === '' || isNaN(+v) ? d : +v; };
  var T_MS = qn('t', -1), FREEZE = Q.get('freeze') === '1', SEED = qn('seed', 7), STEP = 1000 / 60, FW = 360, FH = 640;
  var BOMB_AT = qn('bombAt', 65000), START = Q.get('start') || '';
  var params = { power: qn('power', 1), bulletSpeed: qn('bulletSpeed', 1), density: qn('density', 1), scroll: qn('scroll', 26), clouds: Q.get('clouds') === 'off' ? 'off' : 'on' };
  var cv = document.getElementById('screen'), ctx = cv.getContext('2d'), V = null, frame = 0, ended = 0, auto = Q.get('auto') !== '0', bombed = false, held = {}, W = 760, H = 640, L = null, runT = 0;
  function make() {
    var stage = START === 'boss' ? { name: 'Stage 1', waves: [], boss: 'stormkeel' } : undefined;
    V = GameDNA_VerticalShooter.create({ seed: SEED, params: params, stage: stage, onEnd: function () { ended = 1; } });
    V.start({ seed: SEED }); V.setAuto(auto); ended = 0; bombed = false; runT = 0;
    window.__vs = V;
  }
  function fit() {
    var vw = Math.min(window.innerWidth, document.documentElement.clientWidth || 1e9, window.visualViewport ? window.visualViewport.width : 1e9, screen && screen.width ? screen.width : 1e9);
    var iw = Math.min(vw, 1400), phone = vw < 700;
    if (phone) { W = FW; H = 760; } else { W = 760; H = 640; }
    var cw = phone ? Math.floor(vw) : Math.max(300, Math.min(iw - 360, Math.round((window.innerHeight - 30) * W / H), 1000));
    var ch = Math.round(cw * H / W), dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    L = phone ? { W: W, H: H, mode: 'strips', field: { x: 0, y: 56, w: FW, h: FH }, touch: true, hi: 50000 } : { W: W, H: H, mode: 'side', field: { x: (W - FW) / 2, y: 0, w: FW, h: FH }, touch: false, hi: 50000 };
  }
  function tick() {
    frame++; runT += STEP;
    if (auto && !bombed && BOMB_AT > 0 && runT >= BOMB_AT && !START) { bombed = true; V.bomb(true); }
    if (!auto) { var hx = (held.ArrowRight ? 1 : 0) - (held.ArrowLeft ? 1 : 0), hy = (held.ArrowDown ? 1 : 0) - (held.ArrowUp ? 1 : 0); V.setInput(hx, hy, !!(held.z || held.Z || held[' ']), !!held.Shift); }
    V.update(STEP);
    if (ended && ++ended > 240) make();
  }
  function render() {
    var s = cv.width / W; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0b0e1c'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.setTransform(s, 0, 0, s, 0, 0);
    var F = L.field;
    ctx.save(); ctx.beginPath(); ctx.rect(F.x, F.y, FW, FH); ctx.clip(); ctx.translate(F.x, F.y); V.drawWorld(ctx); V.drawFieldUI(ctx); ctx.restore();
    V.drawHUD(ctx, L);
    var st = V.state(); if (document.activeElement !== pw && pw.value !== String(st.power)) pw.value = String(st.power);
    document.getElementById('read').textContent = 'Score ' + st.score + '   ' + (st.flow === 'boss' ? 'Boss' : st.waveName || 'Ready') + '\nEnemy bullets on screen: ' + st.bullets + '   Enemies: ' + st.enemies + '\nLives ' + st.lives + '   Bombs ' + st.bombs + '   Power ' + st.power;
  }
  /* controls */
  function bind(id, key, f) { var el = document.getElementById(id), out = document.getElementById(id + 'V'); el.value = params[key]; if (out) out.textContent = params[key]; el.addEventListener('input', function () { params[key] = f ? f(el.value) : el.value; if (out) out.textContent = el.value; V.setParams(params); }); }
  bind('bulletSpeed', 'bulletSpeed', Number); bind('density', 'density', Number); bind('scroll', 'scroll', Number); bind('clouds', 'clouds');
  var pw = document.getElementById('power'); pw.value = String(params.power);
  pw.addEventListener('change', function () { params.power = +pw.value; V.ship().power = +pw.value; });
  document.querySelectorAll('[data-f]').forEach(function (b) { b.addEventListener('click', function () {
    var e = document.getElementById('enemy').value, f = b.getAttribute('data-f'), big = e === 'gunship';
    V.spawn({ enemy: e, formation: f, n: big ? (f === 'line' ? 2 : 1) : f === 'fan' ? 7 : f === 'swoop' ? 6 : 5, side: b.getAttribute('data-side') || 'left', x: f === 'column' ? 120 : 180, y: f === 'fan' ? 70 : 130, spacing: big ? 160 : 54, hold: 3500, wave: 'demo' });
  }); });
  document.getElementById('bomb').addEventListener('click', function () { V.bomb(true); });
  var ab = document.getElementById('auto');
  function setAuto(on) { auto = on; V.setAuto(on); ab.textContent = 'Autoplay: ' + (on ? 'on' : 'off'); }
  ab.addEventListener('click', function () { setAuto(!auto); });
  document.getElementById('restart').addEventListener('click', function () { START = ''; make(); });
  document.getElementById('boss').addEventListener('click', function () { START = 'boss'; make(); });
  window.addEventListener('keydown', function (e) {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'z', 'Z', 'x', 'X', 'Shift'].indexOf(e.key) < 0) return;
    e.preventDefault(); if (auto && e.key !== 'Shift') setAuto(false); if ((e.key === 'x' || e.key === 'X') && !held[e.key]) V.bomb(true); held[e.key] = true; });
  window.addEventListener('keyup', function (e) { delete held[e.key]; });
  function toF(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W - L.field.x, y: (e.clientY - r.top) / r.height * H - L.field.y }; }
  cv.addEventListener('pointerdown', function (e) { var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H; if (V.hudHit(x, y) === 'bomb') { V.bomb(true); return; } if (auto) setAuto(false); var p = toF(e); V.pointer('down', p.x, p.y); try { cv.setPointerCapture(e.pointerId); } catch (x2) { } e.preventDefault(); });
  cv.addEventListener('pointermove', function (e) { var p = toF(e); V.pointer('move', p.x, p.y); });
  cv.addEventListener('pointerup', function (e) { var p = toF(e); V.pointer('up', p.x, p.y); });
  window.__state = function () {
    var out = { t: Math.round(frame * STEP), actors: [] }, F = L.field, sh = V.ship();
    if (sh.alive) out.actors.push({ id: 'hero', x: Math.round(sh.x + F.x), y: Math.round(sh.y + F.y), facing: 'up', noFace: 'top-down craft, nose up', target: null });
    V.enemies().forEach(function (e) { out.actors.push({ id: e.id + '-' + e.kind, x: Math.round(e.x + F.x), y: Math.round(e.y + F.y), facing: 'heading ' + Math.round(e.heading * 180 / Math.PI), noFace: 'top-down craft, drawn along its flight heading', target: 'hero' }); });
    out.shooter = V.state(); return out;
  };
  window.__demoState = function () { return V.state(); };
  fit(); make();
  window.addEventListener('resize', function () { fit(); if (FREEZE) render(); });
  if (T_MS >= 0) {
    var n = Math.round(T_MS / STEP); for (var i = 0; i < n; i++) tick();
    render(); window.__frozen = true; document.documentElement.setAttribute('data-state', JSON.stringify(V.state()));
    if (FREEZE) return;
  }
  var acc = 0, last = performance.now();
  (function loop(now) { acc += Math.min(250, now - last); last = now; while (acc >= STEP) { tick(); acc -= STEP; } render(); requestAnimationFrame(loop); })(last);
})();
