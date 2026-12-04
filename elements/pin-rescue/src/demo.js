// P-01 demo: only the module (GameDNA_PinRescue) on a page with parameter controls. ?t=<ms>&freeze=1 for stills,
// ?level=<id>, ?auto=bait|solve|random|off, ?pullMs=, ?foeEvery=, ?collectPerStep=, ?hintMs=, ?w= (canvas css width).
(function () {
  'use strict';
  var PR = window.GameDNA_PinRescue, STEP = PR.STEP, qs = new URLSearchParams(location.search);
  var FREEZE_T = qs.has('t') ? Math.max(0, +qs.get('t') || 0) : -1, FROZEN = FREEZE_T >= 0 && qs.get('freeze') === '1';
  var P = { pullMs: 260, foeEvery: 5, collectPerStep: 3, hintMs: 3000 };
  Object.keys(P).forEach(function (k) { if (qs.has(k)) P[k] = +qs.get(k); });
  var cv = document.getElementById('cv'), g = cv.getContext('2d'), art = null, inst = null, frame = 0, view = { w: 400, h: 640, dpr: 1 };
  var levelId = qs.get('level') || '1', autoMode = qs.get('auto') || 'bait', lastEv = [];
  var $ = function (id) { return document.getElementById(id); };
  LEVELS.levels.forEach(function (l, i) { var o = document.createElement('option'); o.value = l.id; o.textContent = (i + 1) + '. ' + l.name; $('lv').appendChild(o); });
  $('lv').value = levelId; $('auto').value = autoMode;
  Object.keys(P).forEach(function (k) { var el = $(k); el.value = P[k]; el.nextElementSibling.textContent = fmt(k, P[k]);
    el.addEventListener('input', function () { P[k] = +el.value; el.nextElementSibling.textContent = fmt(k, P[k]); start(); }); });
  function fmt(k, v) { return k === 'pullMs' || k === 'hintMs' ? (v / 1000).toFixed(2).replace(/0$/, '') + 's' : k === 'foeEvery' ? (60 / v).toFixed(0) + '/s' : v + '/f'; }
  $('lv').addEventListener('change', function () { levelId = $('lv').value; start(); });
  $('auto').addEventListener('change', function () { autoMode = $('auto').value; start(); });
  $('retry').addEventListener('click', function () { if (inst) { inst.retry('player'); if (autoMode !== 'off') inst.setAuto(autoMode === 'bait' ? 'solve' : autoMode); } });
  $('proofBtn').addEventListener('click', proof);
  function level() { return LEVELS.levels.filter(function (l) { return l.id === levelId; })[0] || LEVELS.levels[0]; }
  function start() {
    inst = PR.create({ level: level(), art: art, params: { pullMs: P.pullMs, foeEvery: P.foeEvery, collectPerStep: P.collectPerStep, hintMs: P.hintMs },
      auto: autoMode === 'off' ? false : autoMode, autoRetry: true, onEvent: function (ev) { if (ev.kind !== 'react' && ev.kind !== 'collect') { lastEv.push(ev); if (lastEv.length > 6) lastEv.shift(); } } });
    lastEv = [];
  }
  function proof() {
    var L = level(), r = PR.check(L, { params: { pullMs: P.pullMs, foeEvery: P.foeEvery, collectPerStep: P.collectPerStep } }), sol = PR.solve(L, { params: { pullMs: P.pullMs, foeEvery: P.foeEvery, collectPerStep: P.collectPerStep } });
    var rows = sol.winOrders.map(function (o) { return '<tr><td>' + o.join(' &rarr; ') + '</td><td class="win">saved</td></tr>'; })
      .concat(sol.failOrders.slice(0, 8).map(function (o) { var s = PR.simulate(L, o, { params: { pullMs: P.pullMs, foeEvery: P.foeEvery, collectPerStep: P.collectPerStep } }); return '<tr><td>' + o.join(' &rarr; ') + '</td><td class="fail">' + ({ lava: 'scorched', foe: 'caught', water: 'went under', lost: 'sunstones melted', short: 'too few sunstones', timeout: 'stuck' }[s.cause || s.result] || s.cause) + '</td></tr>'; }));
    $('proof').innerHTML = '<b>' + (r.ok ? 'Proven' : 'Problem') + ':</b> ' + sol.wins + ' of ' + sol.orders + ' pin orders save her.' + (r.ok ? '' : ' ' + r.problems.join('; ')) + '<table>' + rows.join('') + '</table>';
  }
  function fit() {
    var dpr = Math.min(3, window.devicePixelRatio || 1), side = window.innerWidth > 820, availW = side ? Math.min(window.innerWidth - 380, 640) : window.innerWidth - 16;
    var availH = side ? window.innerHeight - 28 : Math.min(window.innerHeight * 0.78, 760);
    var w = Math.max(260, Math.min(availW, availH * 0.62)); if (qs.has('w')) w = +qs.get('w');
    var h = Math.round(w / 0.62); view = { w: Math.round(w), h: h, dpr: dpr };
    cv.width = Math.round(view.w * dpr); cv.height = Math.round(h * dpr); cv.style.width = view.w + 'px'; cv.style.height = h + 'px';
    if (FROZEN && inst) render();
  }
  window.addEventListener('resize', fit);
  function rrp(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function render() {
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    var b = art && art.backdrop && art.backdrop.img; if (b && b.naturalWidth) { var s0 = Math.max(view.w / b.naturalWidth, view.h / b.naturalHeight); g.drawImage(b, (view.w - b.naturalWidth * s0) / 2, (view.h - b.naturalHeight * s0) / 2, b.naturalWidth * s0, b.naturalHeight * s0); }
    g.fillStyle = 'rgba(30,14,48,0.35)'; g.fillRect(0, 0, view.w, view.h);
    var sz = inst.size(), top = 96, s = Math.min((view.w - 12) / sz.w, (view.h - top - 8) / sz.h), fx = (view.w - sz.w * s) / 2, fy = top + (view.h - top - 8 - sz.h * s) / 2;
    view.field = { x: fx, y: fy, s: s };
    // the tower sits on the page in a soft frame with an ink edge (as in the starter), no lighter inset
    var tw0 = sz.w * s, th0 = sz.h * s; g.save(); g.fillStyle = 'rgba(20,8,30,0.45)'; rrp(fx - 6, fy - 4, tw0 + 12, th0 + 12, 14); g.fill();
    rrp(fx, fy, tw0, th0, 10); g.clip(); inst.drawWorld(g, fx, fy, s); g.restore();
    g.save(); g.lineWidth = 3; g.strokeStyle = '#2e1b33'; rrp(fx, fy, tw0, th0, 10); g.stroke(); g.restore();
    inst.drawUI(g, { w: view.w, h: view.h });
    // a caption of the last event (what just happened), at CSS size, bottom of the canvas
    var st = inst.state(), cap = st.phase === 'won' ? 'Saved! ' + st.collected + ' sunstones' : st.phase === 'failed' ? ({ lava: 'Scorched by the lava', foe: 'Caught by an imp', water: 'The water closed over her', lost: 'The sunstones melted', short: 'Too few sunstones reached her' }[st.cause] || st.cause) + (autoMode !== 'off' ? ': retrying' : '') : (st.hand ? 'Autoplay pulls pin ' + st.hand.pin : st.hint ? 'Hint: pull pin ' + st.hint : (st.pulls.length ? 'Pulled: ' + st.pulls.join(' ') : 'Tap a pin'));
    g.save(); g.font = '800 15px "Trebuchet MS", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; var tw = g.measureText(cap).width + 28;
    g.fillStyle = 'rgba(40,22,48,0.86)'; var x = view.w / 2 - tw / 2, y = 62; g.beginPath(); g.moveTo(x + 14, y); g.arcTo(x + tw, y, x + tw, y + 28, 14); g.arcTo(x + tw, y + 28, x, y + 28, 14); g.arcTo(x, y + 28, x, y, 14); g.arcTo(x, y, x + tw, y, 14); g.fill();
    g.strokeStyle = '#ffd25a'; g.lineWidth = 2; g.stroke(); g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = '#2e1b33'; g.strokeText(cap, view.w / 2, y + 14.5); g.fillStyle = st.phase === 'won' ? '#ffd25a' : '#fff6dc'; g.fillText(cap, view.w / 2, y + 14.5); g.restore();
  }
  cv.addEventListener('pointerdown', function (e) { e.preventDefault(); var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (inst.tapUI(x, y, { w: view.w, h: view.h })) return; var f = view.field, wx = (x - f.x) / f.s, wy = (y - f.y) / f.s;
    if (autoMode !== 'off') { autoMode = 'off'; $('auto').value = 'off'; inst.setAuto(false); }
    inst.pinAt(wx, wy, Math.max(7, 24 / f.s)) != null ? inst.tap(wx, wy) : inst.input(); });
  window.addEventListener('keydown', function (e) { if (e.key === 'r' || e.key === 'R') $('retry').click(); });
  window.__state = function () { var s = inst ? inst.state() : {}; return { t: Math.round(frame * STEP), level: levelId, phase: s.phase, cause: s.cause, pulls: s.pulls, collected: s.collected, need: s.need, attempt: s.attempt, hand: s.hand, hint: s.hint, pins: s.pins, hero: s.hero, foes: s.foes, counts: s.counts, actors: inst ? inst.actors() : [], events: lastEv.map(function (e) { return e.kind + (e.pin ? ':' + e.pin : '') + (e.cause ? ':' + e.cause : '') + '@' + e.t; }) }; };
  // one character alone for tools/sprites/sheet.py: the same images and scale rules the module draws with
  window.__pinCast = { art: function () { return art; }, draw: function (g, id, x, footY, h, want, pose) {
    var grp = id === 'keeper' ? art && art.keeper : art && art.imp; if (!grp) return false; var rec = grp[pose && pose.pose || 'idle'] || grp.idle, ref = grp.idle.h;
    var native = id === 'keeper' ? 'front' : 'right', flip = id === 'imp' && want !== native, s = h / ref;
    g.save(); g.translate(x, footY); if (flip) g.scale(-1, 1); g.drawImage(rec.img, -rec.ax * s, -rec.foot * s, rec.w * s, rec.h * s); g.restore(); return true; } };
  PR.loadArt(window.GameDNA_PinArt, function (a) {
    art = a; fit(); start();
    if (FROZEN) { var n = Math.round(FREEZE_T / STEP); for (var i = 0; i < n; i++) { inst.update(STEP); frame++; } render(); document.documentElement.setAttribute('data-state', JSON.stringify(window.__state())); window.__frozen = true; return; }
    var acc = 0, last = performance.now();
    (function loop(now) { acc += Math.min(250, now - last); last = now; while (acc >= STEP) { inst.update(STEP); frame++; acc -= STEP; } render(); requestAnimationFrame(loop); })(performance.now());
  });
})();
