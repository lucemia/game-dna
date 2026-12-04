// P-04 power-tower demo: the module alone, with live parameter controls. ?t=<ms>&freeze=1 for stills, ?level=, ?auto=bait|solve|random|off
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search), PT = window.GameDNA_PowerTower, LEVELS = window.GameDNA_TowerLevels || [];
  var FREEZE = Q.get('freeze') === '1', T_MS = Q.get('t') != null ? Math.max(0, +Q.get('t') || 0) : null, STEP = 1000 / 60;
  var P = { hintMs: 3000, fightMs: 1040, botDragMs: 720, hints: 'on' };
  ['hintMs', 'fightMs', 'botDragMs'].forEach(function (k) { if (Q.get(k)) P[k] = +Q.get(k); }); if (Q.get('hints')) P.hints = Q.get('hints');
  var autoMode = Q.get('auto') || 'bait', li = Math.max(0, Math.min(LEVELS.length - 1, (+Q.get('level') || 1) - 1));
  var cv = document.getElementById('game'), g = cv.getContext('2d'), art = null, inst = null, frame = 0, nextIn = 0, booted = false;
  var $ = function (id) { return document.getElementById(id); };
  LEVELS.forEach(function (l, i) { var o = document.createElement('option'); o.value = i; o.textContent = (i + 1) + '  ' + l.name; $('level').appendChild(o); });
  $('level').value = li; $('auto').value = autoMode; $('hints').value = P.hints;
  ['hintMs', 'fightMs', 'botDragMs'].forEach(function (k) { $(k).value = P[k]; });
  function make() {
    inst = PT.create({ art: art, params: { hintMs: P.hintMs, fightMs: P.fightMs, botDragMs: P.botDragMs, hints: P.hints }, auto: autoMode === 'off' ? false : autoMode, seed: 7, backdrop: false,
      onEvent: function (ev) { if (ev.kind === 'win') nextIn = 2200; if (ev.kind === 'level') proof(null); } });
    inst.load(LEVELS[li]); nextIn = 0;
  }
  function labels() { $('hintMsV').textContent = (P.hintMs / 1000).toFixed(1) + ' s'; $('fightMsV').textContent = (P.fightMs / 1000).toFixed(2) + ' s'; $('botDragMsV').textContent = (P.botDragMs / 1000).toFixed(2) + ' s'; }
  ['hintMs', 'fightMs', 'botDragMs'].forEach(function (k) { $(k).addEventListener('input', function () { P[k] = +this.value; labels(); make(); }); });
  $('hints').addEventListener('change', function () { P.hints = this.value; make(); });
  $('level').addEventListener('change', function () { li = +this.value; make(); });
  $('auto').addEventListener('change', function () { autoMode = this.value; make(); });
  $('retry').addEventListener('click', function () { inst.retry('player'); });
  $('prove').addEventListener('click', function () { proof(PT.check(LEVELS[li])); });
  function proof(c) {
    if (!c) { $('proof').textContent = 'Press "Prove this level": the solver tries every order.'; return; }
    var lv = LEVELS[li];
    $('proof').innerHTML = (c.ok ? '<b style="color:#2f7f62">Proven.</b> ' : '<b style="color:#c0392b">Problem:</b> ' + c.problems.join('; ') + '<br>') +
      c.wins + ' winning and ' + c.losses + ' losing orders. Shortest win: ' + (c.shortest || []).join(' ') + '. Bait ' + (lv.bait || []).join(' ') + ': ' + (c.bait ? c.bait.result : '-') + '. Largest number: ' + c.maxN + '.';
  }
  function fit() {
    var narrow = window.innerWidth < 760, availH = window.innerHeight - 28, availW = narrow ? Math.min(window.innerWidth - 32, 420) : window.innerWidth - 380;
    var k = Math.min(availW / 360, availH / 640, 1.6); if (narrow) k = Math.min((window.innerWidth - 32) / 360, 1.3);
    var dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.style.width = Math.round(360 * k) + 'px'; cv.style.height = Math.round(640 * k) + 'px'; cv.width = Math.round(360 * k * dpr); cv.height = Math.round(640 * k * dpr);
    cv._k = k * dpr; cv._css = k; if (FREEZE && booted) render();
  }
  function step() {
    frame++; inst.update(STEP);
    if (nextIn > 0) { nextIn -= STEP; if (nextIn <= 0) { li = (li + 1) % LEVELS.length; $('level').value = li; if (autoMode === 'bait') { inst.setAuto('solve'); } inst.load(LEVELS[li]); } }
  }
  function render() {
    var k = cv._k; g.setTransform(k, 0, 0, k, 0, 0);
    var im = art.images.backdrop; if (im) { var s = Math.max(360 / im.naturalWidth, 640 / im.naturalHeight); g.drawImage(im, (360 - im.naturalWidth * s) / 2, 640 - im.naturalHeight * s, im.naturalWidth * s, im.naturalHeight * s); }
    inst.drawWorld(g, 0, 0, 1);
    var st = inst.state(), lv = inst.level();
    g.save(); g.fillStyle = '#3a2418'; rr(8, 8, 344, 44, 16); g.fill(); g.fillStyle = '#fbead0'; rr(11, 11, 338, 38, 13); g.fill();
    g.font = '900 16px "Trebuchet MS", system-ui, sans-serif'; g.fillStyle = '#2b1a12'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText((li + 1) + '  ' + lv.name, 24, 30);
    g.textAlign = 'right'; g.fillStyle = '#7a4a2c'; g.font = '800 13px "Trebuchet MS", system-ui, sans-serif'; g.fillText(st.phase === 'won' ? 'Cleared!' : st.phase === 'failed' ? 'Bonk! Retrying...' : st.auto ? 'Autoplay: ' + st.auto : 'Your turn', 338, 30); g.restore();
    $('status').textContent = 'Tinwick has ' + st.hero.n + (st.hero.shield ? ' and a shield' : '') + (st.order.length ? ' after ' + st.order.length + (st.order.length === 1 ? ' move' : ' moves') : '') + (st.phase === 'won' ? '. Tower cleared!' : st.phase === 'failed' ? '. Bonk!' : '.');
    if (FREEZE) { window.__frozen = true; document.documentElement.setAttribute('data-state', JSON.stringify(st)); }
  }
  function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function toWorld(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / cv._css, y: (e.clientY - r.top) / cv._css }; }
  var down = false;
  cv.addEventListener('pointerdown', function (e) { e.preventDefault(); down = true; try { cv.setPointerCapture(e.pointerId); } catch (x) { } var p = toWorld(e); inst.pointer('down', p.x, p.y); if (autoMode !== 'off') { autoMode = 'off'; $('auto').value = 'off'; } });
  cv.addEventListener('pointermove', function (e) { if (!down) return; var p = toWorld(e); inst.pointer('move', p.x, p.y); });
  cv.addEventListener('pointerup', function (e) { if (!down) return; down = false; var p = toWorld(e); inst.pointer('up', p.x, p.y); });
  window.addEventListener('keydown', function (e) { var m = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', z: 'ok', Z: 'ok', Enter: 'ok' }[e.key]; if (m) { e.preventDefault(); inst.press(m); } if (e.key === 'r' || e.key === 'R') inst.retry('player'); });
  window.__state = function () { return { t: Math.round(frame * STEP), actors: inst ? inst.actors().map(function (a) { var o = {}; for (var k2 in a) o[k2] = a[k2]; o.x = a.x * cv._css; o.y = a.y * cv._css; if (a.id === 'hero' && !a.target) o.noFace = 'waits facing the tower; the art faces right, toward the rooms he enters'; return o; }) : [] }; };
  // the sprite sheet tool draws each character alone through this (same images and scale rule as the module)
  window.__towerCast = { draw: function (g2, id, x, footY, h, want, pose) {
    var A = art || window.__towerArt; if (!A) return false; if (pose && typeof pose === 'object') pose = pose.pose; var key = id + '-' + (pose || 'idle'), im = A.images[key], m = A.meta[key], base = A.meta[id + '-idle'];
    if (!im || !m || !base) return false; var nat = id === 'hero' ? 'right' : 'left'; if (want && want !== nat) return false;   // never mirrored
    var sc = h / base.h, w = m.w * sc, hh = m.h * sc; g2.drawImage(im, x - w * (m.cx == null ? 0.5 : m.cx), footY - (m.up || 0) * h - hh, w, hh); return true; } };
  window.addEventListener('resize', fit);
  PT.loadArt(window.GameDNA_TowerArt.images, window.GameDNA_TowerArt.meta, function (a) {
    art = a; window.__towerArt = a; labels(); fit(); make(); booted = true;
    if (T_MS != null) { var n = Math.round(T_MS / STEP); for (var i = 0; i < n; i++) step(); render(); if (!FREEZE) loop(); } else loop();
  });
  var last = 0, acc = 0;
  function loop() { requestAnimationFrame(function fr(ts) { if (!last) last = ts; acc += Math.min(100, ts - last); last = ts; while (acc >= STEP) { acc -= STEP; step(); } render(); requestAnimationFrame(fr); }); }
})();
