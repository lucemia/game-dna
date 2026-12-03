(function () {
  'use strict';
  var Q = new URLSearchParams(location.search), FREEZE = Q.get('freeze') === '1', T = Q.get('t') != null ? +Q.get('t') || 0 : null;
  var STEP = 1000 / 60, FW = 360, FH = 640, cv = document.getElementById('screen'), g = cv.getContext('2d');
  var $ = function (id) { return document.getElementById(id); };
  var cfg = { skin: Q.get('skin') || 'market', player: Q.get('player') || 'demo', fall: +(Q.get('fall') || 1), roundSec: +(Q.get('roundSec') || 40), strikes: Q.get('strikes') != null ? +Q.get('strikes') : 3, seed: +(Q.get('seed') || 7) };
  var IM = {}, inst = null, frame = 0, ended = 0;
  ['skin', 'player'].forEach(function (k) { $(k).value = cfg[k]; });
  ['fall', 'roundSec', 'strikes'].forEach(function (k) { $(k).value = cfg[k]; $(k + 'V').textContent = cfg[k]; $(k).addEventListener('input', function () { cfg[k] = +$(k).value; $(k + 'V').textContent = cfg[k]; restart(); }); });
  $('skin').addEventListener('change', function () { cfg.skin = $('skin').value; restart(); });
  $('player').addEventListener('change', function () { cfg.player = $('player').value; restart(); });
  $('restart').addEventListener('click', restart); $('reseed').addEventListener('click', function () { cfg.seed++; restart(); });
  function skinData() { var S = window.GameDNA_DropSortSkins || {}; return S[cfg.skin] || GameDNA_DropSort.FALLBACK_SKIN; }
  function restart() {
    frame = 0; ended = 0;
    inst = GameDNA_DropSort.create({ seed: cfg.seed, skin: skinData(), art: IM, params: { speed: cfg.fall, roundSec: cfg.roundSec, strikes: cfg.strikes } });
    inst.start({ seed: cfg.seed }); inst.setAuto(cfg.player === 'you' ? null : cfg.player);
  }
  function fit() {
    var dpr = Math.min(3, window.devicePixelRatio || 1), avail = Math.min(window.innerWidth <= 700 ? window.innerWidth : 420, (window.innerHeight - 28) * FW / FH);
    var w = Math.max(240, Math.min(avail, window.innerWidth)), h = w * FH / FW;
    cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    if (FREEZE && inst) render();
  }
  function step() {
    frame++; inst.update(STEP);
    if (inst.ended()) { ended++; if (ended > 60 * 6 && !FREEZE) { cfg.seed++; restart(); } }
  }
  function render() {
    var k = cv.width / FW; g.setTransform(k, 0, 0, k, 0, 0); g.imageSmoothingQuality = 'high';
    inst.draw(g);
    var s = inst.state(), sp = inst.rules.speed, row = sp[0]; sp.forEach(function (r) { if (s.streak >= r.streak) row = r; });
    $('read').textContent = 'Score ' + s.score + '   stars ' + s.stars + '   ' + (s.phase === 'card' ? (s.result === 'win' ? 'WIN' : 'FAIL') : s.phase) +
      '\nSorted ' + s.sorted + '  right ' + s.correct + '  wrong ' + s.wrong + '  streak ' + s.streak +
      '\nSpeed level ' + (s.level + 1) + ': fall ' + Math.round(row.fall * cfg.fall) + ' px/s, an item every ' + Math.round(row.gap / cfg.fall) + ' ms';
  }
  function toField(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * FW / r.width, y: (e.clientY - r.top) * FH / r.height }; }
  function takeOver() { if (cfg.player !== 'you') { cfg.player = 'you'; $('player').value = 'you'; inst.setAuto(null); } }
  cv.addEventListener('pointerdown', function (e) { var p = toField(e); if (inst.state().phase === 'card') return; takeOver(); inst.pointer('down', p.x, p.y); e.preventDefault(); });
  cv.addEventListener('pointerup', function (e) { var p = toField(e); if (inst.hit(p.x, p.y) === 'again') { restart(); return; } inst.pointer('up', p.x, p.y); });
  addEventListener('keydown', function (e) {
    var m = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'drop', ' ': 'drop', '1': 'bin0', '2': 'bin1', '3': 'bin2', '4': 'bin3' }[e.key];
    if (m) { e.preventDefault(); takeOver(); inst.press(m); } else if ((e.key === 'z' || e.key === 'Enter') && inst.state().phase === 'card') restart();
  });
  window.__state = function () {
    var s = inst.state(); s.frame = frame; s.config = cfg;
    s.actors = s.items.map(function (it) { return { id: it.id, x: it.x, y: it.y, asset: it.item, noFace: 'a sticker item seen face on: no facing' }; })
      .concat(s.bins.map(function (b) { var a = inst.anchor('bin-' + b); return { id: 'bin-' + b, x: a.x, y: a.footY, asset: b, noFace: 'a bin seen from the front: no facing' }; }));
    return s;
  };
  window.__demo = { inst: function () { return inst; }, restart: restart, step: step, render: render };
  function boot() {
    restart(); fit();
    if (T != null) { var n = Math.floor(T / STEP); for (var i = 0; i < n; i++) step(); render(); window.__frozen = true; if (FREEZE) return; }
    var acc = 0, last = 0;
    requestAnimationFrame(function fr(ts) { if (!last) last = ts; acc += Math.min(250, ts - last); last = ts; while (acc >= STEP - 1e-6) { step(); acc -= STEP; } render(); requestAnimationFrame(fr); });
  }
  addEventListener('resize', fit);
  var A = window.GameDNA_DropSortArt || {}, list = [];
  Object.keys(A).forEach(function (sk) { Object.keys(A[sk]).forEach(function (k) { list.push([k, A[sk][k]]); }); });
  var left = list.length; if (!left) boot();
  list.forEach(function (kv) { var im = new Image(); IM[kv[0]] = im; var d = function () { if (--left === 0) boot(); }; im.onload = function () { (im.decode ? im.decode() : Promise.resolve()).then(d, d); }; im.onerror = d; im.src = kv[1]; });
})();
